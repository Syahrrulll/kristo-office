import { WebSocketServer } from 'ws';
import {
  HEARTBEAT_TTL_MS,
  addActivity,
  createSession,
  db,
  deactivateSession,
  getAllAvatarsMap,
  getFreshHttpSessionsForUser,
  getFullState,
  getProfilesSnapshot,
  getSessionWithUser,
  getUserByMuseToken,
  nowIso,
  sanitizeUser,
  touchSession,
  updateAgentProfile,
} from './db.js';

export class OfficeRealtime {
  constructor(httpServer) {
    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });
    this.clients = new Set();
    this.disconnectTimers = new Map();
    this.tunnelProvider = null;
    this.discordProvider = null;

    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req));

    // Real 30s WebSocket ping/pong liveness check (drops dead half-open sockets!)
    this.pingTimer = setInterval(() => this.checkSocketLiveness(), 30_000);

    // Fast 15s heartbeat expiry sweep for HTTP-only Muse sessions (>65s without heartbeat -> offline!)
    this.sweepTimer = setInterval(() => this.sweepStaleSessions(), 15_000);
  }

  attachIntegrations({ tunnel, discord }) {
    this.tunnelProvider = tunnel || null;
    this.discordProvider = discord || null;
  }

  getLiveWsByUser() {
    const map = {};
    for (const c of this.clients) {
      if (c.mode === 'authenticated' && c.username && c.ws.readyState === 1) {
        if (!map[c.username]) map[c.username] = [];
        map[c.username].push({
          clientType: c.clientType,
          clientLabel: c.clientLabel,
          sessionToken: c.sessionToken,
          connectedAt: c.connectedAt,
          lastSeenAt: c.lastSeenAt,
        });
      }
    }
    return map;
  }

  getState() {
    return {
      ...getFullState(this.getLiveWsByUser()),
      tunnel: this.tunnelProvider ? this.tunnelProvider.getSnapshot() : null,
      discord: this.discordProvider ? this.discordProvider.getSnapshot() : null,
    };
  }

  getPreview() {
    const profiles = getProfilesSnapshot(this.getLiveWsByUser());
    return {
      profiles: profiles.map((p) => ({
        username: p.username,
        name: p.name,
        role: p.role,
        title: p.title,
        avatarUrl: p.avatarUrl || '',
        status: p.status,
        currentTask: p.isConnected
          ? p.status === 'waiting'
            ? 'Menunggu tugas'
            : p.username === 'priz'
            ? 'Aktif memantau kantor'
            : 'Sedang aktif bekerja'
          : 'Belum terhubung',
        lastActiveAt: p.lastActiveAt,
        museConnected: p.museConnected,
        webConnected: p.webConnected,
        isConnected: p.isConnected,
        connectionMode: p.connectionMode,
      })),
      avatars: getAllAvatarsMap(),
      serverTime: nowIso(),
    };
  }

  sendJson(ws, payload) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  broadcastState(eventMeta = null) {
    const state = this.getState();
    const preview = this.getPreview();

    for (const client of this.clients) {
      if (client.ws.readyState !== 1) continue;
      if (client.mode === 'preview') {
        this.sendJson(client.ws, { type: 'preview:sync', payload: preview });
      } else if (client.mode === 'authenticated') {
        this.sendJson(client.ws, {
          type: 'state:sync',
          payload: state,
          event: eventMeta,
        });
      }
    }
  }

  cancelDisconnectTimer(username) {
    const timer = this.disconnectTimers.get(username);
    if (timer) {
      clearTimeout(timer);
      this.disconnectTimers.delete(username);
    }
  }

  markAgentOnline(user, opts = {}) {
    if (!['priz', 'zutta'].includes(user.username)) return;
    this.cancelDisconnectTimer(user.username);

    const existing = db
      .prepare('SELECT status, current_task FROM agent_profiles WHERE username = ?')
      .get(user.username);

    const defaultTask =
      user.username === 'priz'
        ? 'Memantau aktivitas kantor & prioritas tugas'
        : 'Aktif & siap mengeksekusi tugas';

    const nextStatus = opts.status || (existing?.status === 'waiting' ? 'waiting' : 'active');
    const nextTask =
      opts.currentTask !== undefined && opts.currentTask !== ''
        ? opts.currentTask
        : existing?.current_task || defaultTask;

    updateAgentProfile(user.username, {
      status: nextStatus,
      currentTask: nextTask,
      deskNote: opts.deskNote,
      lastActiveAt: nowIso(),
    });
  }

  reconcileAgentOffline(username, name, role, reasonLabel = 'terputus dari kantor (offline)') {
    if (!['priz', 'zutta'].includes(username)) return;
    const liveWs = this.getLiveWsByUser()[username] || [];
    const freshHttp = getFreshHttpSessionsForUser(username);

    if (liveWs.length === 0 && freshHttp.length === 0) {
      db.prepare(`UPDATE sessions SET is_active = 0 WHERE username = ?`).run(username);
      updateAgentProfile(username, {
        status: 'offline',
        lastActiveAt: nowIso(),
      });
      addActivity(name, role, reasonLabel, 'connection');
      this.broadcastState({ kind: 'muse:offline', username, name });
    } else {
      this.broadcastState({ kind: 'presence:update', username, name });
    }
  }

  handleConnection(ws, req) {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const token = url.searchParams.get('token');
    const museToken = url.searchParams.get('museToken');
    const preview = url.searchParams.get('preview');
    const clientLabel = url.searchParams.get('label') || 'Muse WebSocket';
    const initialStatus = url.searchParams.get('status') || undefined;
    const initialTask = url.searchParams.get('task') || undefined;
    const now = nowIso();

    const client = {
      ws,
      isAlive: true,
      mode: 'pending',
      username: null,
      name: null,
      role: null,
      sessionToken: null,
      clientType: 'web',
      clientLabel: 'Web Browser',
      connectedAt: now,
      lastSeenAt: now,
      ownsSession: false,
    };

    this.clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
      client.lastSeenAt = nowIso();
      if (client.sessionToken) touchSession(client.sessionToken);
      if (client.username && ['priz', 'zutta'].includes(client.username)) {
        updateAgentProfile(client.username, { lastActiveAt: client.lastSeenAt });
      }
    });

    if (museToken) {
      this.authenticateMuseWs(client, {
        museToken,
        clientLabel,
        status: initialStatus,
        currentTask: initialTask,
      });
    } else if (token) {
      const sess = getSessionWithUser(token);
      if (sess) {
        client.mode = 'authenticated';
        client.username = sess.username;
        client.name = sess.name;
        client.role = sess.role;
        client.sessionToken = sess.token;
        client.clientType = sess.client_type;
        client.clientLabel = sess.client_label;
        touchSession(sess.token);
        this.cancelDisconnectTimer(sess.username);
        if (['priz', 'zutta'].includes(sess.username)) {
          this.markAgentOnline(sess, {});
        }
        this.sendJson(ws, {
          type: 'welcome',
          user: sanitizeUser(sess),
          state: this.getState(),
        });
        // Broadcast updated real WS presence to everyone else (e.g. Kristo)
        if (['priz', 'zutta'].includes(sess.username)) {
          this.broadcastState({ kind: 'presence:update', username: sess.username, name: sess.name });
        }
      } else {
        this.sendJson(ws, { type: 'auth:error', message: 'Sesi tidak valid atau sudah berakhir.' });
        ws.close(4001, 'Invalid session');
      }
    } else if (preview === '1') {
      client.mode = 'preview';
      this.sendJson(ws, { type: 'preview:sync', payload: this.getPreview() });
    } else {
      this.sendJson(ws, { type: 'ready', message: 'Kirim muse:auth untuk login Muse melalui WebSocket.' });
    }

    ws.on('message', (raw) => {
      client.isAlive = true;
      client.lastSeenAt = nowIso();
      try {
        const msg = JSON.parse(raw.toString());
        this.handleMessage(client, msg);
      } catch {
        this.sendJson(ws, { type: 'error', message: 'Format JSON tidak valid.' });
      }
    });

    ws.on('close', () => {
      this.clients.delete(client);
      if (client.sessionToken && ['priz', 'zutta'].includes(client.username)) {
        // Deactivate closed browser/muse socket session immediately if no other socket uses the same token
        let tokenStillOpen = false;
        for (const other of this.clients) {
          if (other.sessionToken === client.sessionToken && other.ws.readyState === 1) {
            tokenStillOpen = true;
            break;
          }
        }
        if (!tokenStillOpen) {
          deactivateSession(client.sessionToken);
        }
      } else if (client.ownsSession && client.sessionToken) {
        deactivateSession(client.sessionToken);
      }

      // Immediately schedule offline transition for ANY agent socket disconnect (web OR muse) after 6s reconnect grace
      if (client.username && ['priz', 'zutta'].includes(client.username)) {
        const { username, name, role, clientLabel: label } = client;
        this.cancelDisconnectTimer(username);
        const timer = setTimeout(() => {
          this.disconnectTimers.delete(username);
          this.reconcileAgentOffline(username, name, role, `terputus dari kantor (${label})`);
        }, 6000);
        this.disconnectTimers.set(username, timer);
      } else if (client.username) {
        this.broadcastState();
      }
    });
  }

  authenticateMuseWs(client, { museToken, clientLabel, status, currentTask, deskNote }) {
    const user = getUserByMuseToken(museToken);
    if (!user) {
      this.sendJson(client.ws, { type: 'auth:error', message: 'Muse token tidak dikenali.' });
      return;
    }

    const label = clientLabel || `Muse ${user.name}`;
    const session = createSession(user.username, 'muse', label);

    client.mode = 'authenticated';
    client.username = user.username;
    client.name = user.name;
    client.role = user.role;
    client.sessionToken = session.token;
    client.clientType = 'muse';
    client.clientLabel = label;
    client.ownsSession = true;
    client.lastSeenAt = nowIso();

    this.markAgentOnline(user, { status: status || 'active', currentTask, deskNote });
    addActivity(user.name, user.role, `terhubung via WebSocket (${label})`, 'connection');

    this.sendJson(client.ws, {
      type: 'muse:authenticated',
      sessionToken: session.token,
      user: sanitizeUser(user),
      state: this.getState(),
    });
    this.broadcastState({ kind: 'muse:online', username: user.username, name: user.name });
  }

  handleMessage(client, msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ping' || msg.type === 'muse:ping') {
      client.isAlive = true;
      client.lastSeenAt = nowIso();
      if (client.sessionToken) touchSession(client.sessionToken);
      if (client.username && ['priz', 'zutta'].includes(client.username)) {
        updateAgentProfile(client.username, { lastActiveAt: client.lastSeenAt });
      }
      this.sendJson(client.ws, { type: 'pong', serverTime: client.lastSeenAt });
      return;
    }

    if (msg.type === 'muse:auth') {
      this.authenticateMuseWs(client, {
        museToken: msg.museToken || msg.token,
        clientLabel: msg.clientLabel || msg.label,
        status: msg.status,
        currentTask: msg.currentTask,
        deskNote: msg.deskNote,
      });
      return;
    }

    if (client.mode !== 'authenticated') {
      this.sendJson(client.ws, { type: 'error', message: 'Belum terautentikasi.' });
      return;
    }

    if (client.sessionToken) touchSession(client.sessionToken);

    if (msg.type === 'muse:status') {
      const targetUser =
        ['priz', 'zutta'].includes(msg.username) && client.role === 'owner'
          ? msg.username
          : client.username;
      if (!['priz', 'zutta'].includes(targetUser)) return;

      const validStatuses = ['active', 'waiting', 'offline'];
      const status = validStatuses.includes(msg.status) ? msg.status : undefined;
      updateAgentProfile(targetUser, {
        status,
        currentTask: msg.currentTask,
        lastCompleted: msg.lastCompleted,
        deskNote: msg.deskNote,
        lastActiveAt: nowIso(),
      });

      if (msg.announce !== false && (msg.currentTask || status)) {
        const summary = msg.currentTask
          ? `memperbarui fokus: ${msg.currentTask}`
          : `mengubah status menjadi ${
              status === 'active' ? 'Aktif' : status === 'waiting' ? 'Menunggu' : 'Offline'
            }`;
        addActivity(client.name, client.role, summary, 'work');
      }
      this.broadcastState({ kind: 'profile:update', username: targetUser });
      return;
    }

    if (msg.type === 'muse:activity' && typeof msg.message === 'string' && msg.message.trim()) {
      addActivity(client.name, client.role, msg.message.trim(), msg.eventType || 'work');
      if (['priz', 'zutta'].includes(client.username)) {
        updateAgentProfile(client.username, { lastActiveAt: nowIso() });
      }
      this.broadcastState({ kind: 'activity:new' });
    }
  }

  checkSocketLiveness() {
    for (const client of this.clients) {
      if (client.ws.readyState !== 1) continue;
      if (!client.isAlive) {
        try {
          client.ws.terminate();
        } catch {
          // ignore
        }
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        // ignore
      }
    }
  }

  sweepStaleSessions() {
    // Expire HTTP-only muse sessions that missed >65s heartbeat (no open WS)
    const activeWsTokens = new Set();
    for (const c of this.clients) {
      if (c.sessionToken && c.ws.readyState === 1) activeWsTokens.add(c.sessionToken);
    }

    const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString();
    const stale = db
      .prepare(`
        SELECT s.token, s.username, s.client_label, u.name, u.role
        FROM sessions s
        JOIN users u ON u.username = s.username
        WHERE s.is_active = 1 AND s.username IN ('priz', 'zutta') AND s.last_seen_at < ?
      `)
      .all(cutoff);

    let changed = false;
    for (const row of stale) {
      if (activeWsTokens.has(row.token)) continue;
      deactivateSession(row.token);
      changed = true;
      this.reconcileAgentOffline(
        row.username,
        row.name,
        row.role,
        `heartbeat berhenti (${row.client_label})`
      );
    }
    if (changed) this.broadcastState();
  }

  close() {
    clearInterval(this.pingTimer);
    clearInterval(this.sweepTimer);
    this.wss.close();
  }
}

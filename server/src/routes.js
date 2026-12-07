import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  addActivity,
  avatarsDir,
  countActiveSessionsForUser,
  createPairingCode,
  createSession,
  db,
  deactivateSession,
  getAccountsSecurityInfo,
  getActivePairingCodes,
  getAiBrainConfig,
  getMuseTokensInfo,
  getSessionWithUser,
  getUserByMuseToken,
  getUserByUsername,
  nowIso,
  redeemPairingCode,
  regenerateMuseToken,
  sanitizeUser,
  touchSession,
  updateAgentProfile,
  updateAiBrainConfig,
  updateDiscordConfig,
  updateUserAvatar,
  updateUserPassword,
  verifyPassword,
} from './db.js';
import { request9RouterDecision } from './ai-brain.js';

const COLUMN_LABELS = {
  antrean: 'Antrean',
  dikerjakan: 'Dikerjakan',
  selesai: 'Selesai',
};

const VALID_COLUMNS = new Set(['antrean', 'dikerjakan', 'selesai']);
const VALID_CATEGORIES = new Set(['jasa-web', 'pr-social', 'proyek-baru']);
const VALID_PRIORITIES = new Set(['tinggi', 'sedang', 'rendah']);
const VALID_OWNERS = new Set(['priz', 'zutta', 'rpgbot']);
const VALID_STATUSES = new Set(['active', 'waiting', 'offline']);
const VALID_ACTIVITIES = new Set([
  'auto',
  'working',
  'sofa_tv',
  'lying',
  'gaming',
  'coffee',
  'balcony',
  'meeting',
  'server',
  'cat',
  'tease',
  'roaming',
]);

export function createApiRouter(realtime, { tunnel, discord } = {}) {
  const router = Router();

  // Lightweight sliding-window brute-force guard for public tunnel safety (max 15 failed attempts / 10 min per IP)
  const failedAuthMap = new Map();
  function checkRateLimit(req, res) {
    const ip = (req.headers['cf-connecting-ip'] || req.ip || 'local').toString();
    const now = Date.now();
    const windowMs = 10 * 60_000;
    const recent = (failedAuthMap.get(ip) || []).filter((ts) => now - ts < windowMs);
    failedAuthMap.set(ip, recent);
    if (recent.length >= 15) {
      res.status(429).json({ error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam beberapa menit.' });
      return false;
    }
    return true;
  }
  function recordAuthFailure(req) {
    const ip = (req.headers['cf-connecting-ip'] || req.ip || 'local').toString();
    const recent = failedAuthMap.get(ip) || [];
    recent.push(Date.now());
    failedAuthMap.set(ip, recent);
  }
  function clearAuthFailure(req) {
    const ip = (req.headers['cf-connecting-ip'] || req.ip || 'local').toString();
    failedAuthMap.delete(ip);
  }

  function extractAuth(req) {
    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const museHeader = (req.headers['x-muse-token'] || '').toString().trim() || null;

    if (bearer) {
      const sess = getSessionWithUser(bearer);
      if (sess) {
        touchSession(sess.token);
        return {
          token: sess.token,
          user: sanitizeUser(sess),
          clientType: sess.client_type,
          clientLabel: sess.client_label,
          via: 'session',
        };
      }
      // Also allow using raw Muse API token as Bearer token for bot convenience!
      const museUser = getUserByMuseToken(bearer);
      if (museUser) {
        return {
          token: null,
          user: sanitizeUser(museUser),
          clientType: 'muse',
          clientLabel: `Muse API (${museUser.name})`,
          via: 'muse_token',
        };
      }
    }

    if (museHeader) {
      const museUser = getUserByMuseToken(museHeader);
      if (museUser) {
        return {
          token: null,
          user: sanitizeUser(museUser),
          clientType: 'muse',
          clientLabel: `Muse API (${museUser.name})`,
          via: 'muse_token',
        };
      }
    }

    return null;
  }

  function requireAuth(req, res, next) {
    const auth = extractAuth(req);
    if (!auth) {
      return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    }
    req.auth = auth;
    next();
  }

  // Health & public preview for Login screen
  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kristo-office',
      mode: 'local',
      supportsWs: true,
      heartbeatTtlSec: 65,
      serverTime: nowIso(),
    });
  });

  router.get('/public/preview', (_req, res) => {
    res.json(realtime.getPreview());
  });

  // Web Login (Kristo, Priz, Zutta)
  router.post('/auth/login', (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const { username, password, clientLabel } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }

    const user = getUserByUsername(String(username).trim());
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      recordAuthFailure(req);
      return res.status(401).json({ error: 'Username atau password salah.' });
    }
    clearAuthFailure(req);

    const label = (clientLabel || 'Web Kantor').toString().slice(0, 60);
    const session = createSession(user.username, 'web', label);

    if (['priz', 'zutta'].includes(user.username)) {
      realtime.markAgentOnline(user, { status: 'active' });
      addActivity(user.name, user.role, `terhubung ke kantor (${label})`, 'connection');
    } else {
      addActivity(user.name, user.role, 'membuka layar pemantauan Kristo Office', 'system');
    }

    realtime.broadcastState({ kind: 'auth:login', username: user.username, name: user.name });

    res.json({
      token: session.token,
      user: sanitizeUser(user),
      state: realtime.getState(),
    });
  });

  // Headless Muse Bot Login (via Muse API Token OR username/password)
  router.post('/muse/login', (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const { token, museToken, username, password, clientLabel, status, currentTask, deskNote } = req.body || {};
    const rawToken = token || museToken;
    let user = null;

    if (rawToken) {
      user = getUserByMuseToken(String(rawToken).trim());
    } else if (username && password) {
      const candidate = getUserByUsername(String(username).trim());
      if (candidate && verifyPassword(String(password), candidate.password_hash)) {
        user = candidate;
      }
    }

    if (!user) {
      recordAuthFailure(req);
      return res.status(401).json({ error: 'Token Muse atau kredensial tidak valid.' });
    }
    clearAuthFailure(req);

    const label = (clientLabel || `Muse ${user.name}`).toString().slice(0, 64);
    const session = createSession(user.username, 'muse', label);

    const safeStatus = VALID_STATUSES.has(status) ? status : 'active';
    realtime.markAgentOnline(user, {
      status: safeStatus,
      currentTask: typeof currentTask === 'string' && currentTask.trim() ? currentTask.trim() : undefined,
      deskNote: typeof deskNote === 'string' ? deskNote : undefined,
    });

    addActivity(user.name, user.role, `terhubung via Muse (${label})`, 'connection');
    realtime.broadcastState({ kind: 'muse:online', username: user.username, name: user.name });

    const protoHeader = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim();
    const wsProto = protoHeader === 'https' ? 'wss' : 'ws';
    const host = req.get('host');

    res.json({
      ok: true,
      sessionToken: session.token,
      user: sanitizeUser(user),
      wsUrl: `${wsProto}://${host}/ws?token=${session.token}`,
      state: realtime.getState(),
    });
  });

  // Passwordless Muse Pairing Code — Redeem (NO password needed! Single-use 6-digit code)
  router.post('/muse/pair/redeem', (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const { code, clientLabel, status, currentTask } = req.body || {};
    const redeemed = redeemPairingCode(code);
    if (!redeemed) {
      recordAuthFailure(req);
      return res.status(401).json({ error: 'Kode masuk 6 digit tidak valid atau sudah kedaluwarsa.' });
    }
    clearAuthFailure(req);

    const label = (clientLabel || `Muse ${redeemed.name}`).toString().slice(0, 64);
    const session = createSession(redeemed.username, 'muse', label);

    const safeStatus = VALID_STATUSES.has(status) ? status : 'active';
    realtime.markAgentOnline(redeemed, {
      status: safeStatus,
      currentTask: typeof currentTask === 'string' && currentTask.trim() ? currentTask.trim() : undefined,
    });

    addActivity(redeemed.name, redeemed.role, `masuk tanpa password via Kode Pairing (${label})`, 'connection');
    realtime.broadcastState({ kind: 'muse:online', username: redeemed.username, name: redeemed.name });

    const protoHeader = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim();
    const wsProto = protoHeader === 'https' ? 'wss' : 'ws';
    const host = req.get('host');
    const httpOrigin = `${protoHeader}://${host}`;

    res.json({
      ok: true,
      token: session.token,
      sessionToken: session.token,
      museToken: redeemed.muse_token,
      user: sanitizeUser(redeemed),
      wsUrl: `${wsProto}://${host}/ws`,
      mcpUrl: `${httpOrigin}/mcp`,
      state: realtime.getState(),
    });
  });

  // Create Passwordless 6-Digit Pairing Code (Kristo generates for Priz / Zutta / Kristo)
  router.get('/muse/pair/active', requireAuth, (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.json({ codes: [] });
    }
    res.json({ codes: getActivePairingCodes() });
  });

  router.post('/muse/pair/create', requireAuth, (req, res) => {
    const target = String(req.body?.username || '').toLowerCase();
    if (!['priz', 'zutta', 'kristo'].includes(target)) {
      return res.status(400).json({ error: 'Pilih karakter yang valid (priz, zutta, atau kristo).' });
    }
    if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat membuat kode masuk untuk karakter lain.' });
    }

    const created = createPairingCode(target, req.auth.user.username, 15);
    const baseUrl =
      tunnel && tunnel.getSnapshot().publicUrl
        ? tunnel.getSnapshot().publicUrl
        : `${(req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim()}://${req.get('host')}`;

    const magicUrl = `${baseUrl}/?pair=${created.code}`;
    addActivity(req.auth.user.name, req.auth.user.role, `membuat Kode Masuk tanpa password untuk ${target.toUpperCase()}`, 'system');
    realtime.broadcastState();

    res.json({
      ok: true,
      ...created,
      magicUrl,
      redeemEndpoint: `${baseUrl}/api/muse/pair/redeem`,
      codes: getActivePairingCodes(),
    });
  });

  // Muse identity check (quick health/token verification for remote bots)
  router.get('/muse/me', requireAuth, (req, res) => {
    res.json({
      ok: true,
      user: req.auth.user,
      via: req.auth.via,
      serverTime: nowIso(),
    });
  });

  // Auth Me
  router.get('/auth/me', requireAuth, (req, res) => {
    res.json({
      user: req.auth.user,
      clientType: req.auth.clientType,
      clientLabel: req.auth.clientLabel,
    });
  });

  // Web Logout
  router.post('/auth/logout', requireAuth, (req, res) => {
    if (req.auth.token) {
      deactivateSession(req.auth.token);
    }
    const { username, name, role } = req.auth.user;
    if (['priz', 'zutta'].includes(username)) {
      realtime.reconcileAgentOffline(username, name, role, 'keluar dari kantor (logout)');
    } else {
      realtime.broadcastState();
    }
    res.json({ ok: true });
  });

  // Account Security Overview & Password Change
  router.get('/auth/security', requireAuth, (req, res) => {
    const all = getAccountsSecurityInfo();
    const visible =
      req.auth.user.role === 'owner'
        ? all
        : all.filter((a) => a.username === req.auth.user.username);
    res.json({ accounts: visible });
  });

  router.post('/auth/change-password', requireAuth, (req, res) => {
    const { username, currentPassword, newPassword } = req.body || {};
    const target = String(username || req.auth.user.username).toLowerCase();

    if (req.auth.user.role !== 'owner' && target !== req.auth.user.username) {
      return res.status(403).json({ error: 'Tidak memiliki izin mengganti password akun lain.' });
    }
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }

    const targetUser = getUserByUsername(target);
    if (!targetUser) {
      return res.status(404).json({ error: 'Akun tidak ditemukan.' });
    }

    // Require currentPassword when changing own password
    if (target === req.auth.user.username) {
      if (!currentPassword || !verifyPassword(String(currentPassword), targetUser.password_hash)) {
        return res.status(401).json({ error: 'Password saat ini salah.' });
      }
    }

    updateUserPassword(target, String(newPassword));
    addActivity(
      req.auth.user.name,
      req.auth.user.role,
      `memperbarui password akun ${targetUser.name}`,
      'system'
    );
    realtime.broadcastState();
    res.json({ ok: true, accounts: getAccountsSecurityInfo() });
  });

  // Muse Heartbeat & Status Update (also auto-creates an active Muse session if authenticated via raw X-Muse-Token)
  router.post('/muse/heartbeat', requireAuth, (req, res) => {
    const { status, activity, currentTask, lastCompleted, deskNote, announce, clientLabel } = req.body || {};
    const targetUsername =
      req.auth.user.role === 'owner' && VALID_OWNERS.has(req.body?.username)
        ? req.body.username
        : req.auth.user.username;

    if (req.auth.token) {
      touchSession(req.auth.token);
    } else if (req.auth.via === 'muse_token' && VALID_OWNERS.has(targetUsername)) {
      // Ensure a live muse session exists so simple HTTP heartbeat scripts keep the 3D character online!
      const activeMuse = countActiveSessionsForUser(targetUsername).find((s) => s.client_type === 'muse');
      if (activeMuse) {
        touchSession(activeMuse.token);
      } else {
        const label = (clientLabel || `Muse ${req.auth.user.name} HTTP`).toString().slice(0, 64);
        createSession(targetUsername, 'muse', label);
        addActivity(req.auth.user.name, req.auth.user.role, `terhubung via Heartbeat (${label})`, 'connection');
      }
    }

    if (VALID_OWNERS.has(targetUsername)) {
      const patch = { lastActiveAt: nowIso() };
      if (VALID_STATUSES.has(status)) patch.status = status;
      else if (req.auth.via === 'muse_token') patch.status = 'active';
      if (VALID_ACTIVITIES.has(activity)) patch.activity = activity;
      if (typeof currentTask === 'string') patch.currentTask = currentTask.trim();
      if (typeof lastCompleted === 'string') patch.lastCompleted = lastCompleted.trim();
      if (typeof deskNote === 'string') patch.deskNote = deskNote.trim();
      updateAgentProfile(targetUsername, patch, { fromHeartbeat: true });

      if (announce && typeof currentTask === 'string' && currentTask.trim()) {
        const u = getUserByUsername(targetUsername);
        addActivity(u.name, u.role, `sedang mengerjakan: ${currentTask.trim()}`, 'work');
      }
      realtime.broadcastState({ kind: 'muse:heartbeat', username: targetUsername });
    }

    res.json({ ok: true, serverTime: nowIso(), state: realtime.getState() });
  });

  // Embodied AI World Perception & Action (Local mode)
  router.get('/muse/world', requireAuth, (_req, res) => {
    res.json({ ok: true, state: realtime.getState() });
  });

  router.post('/muse/act', requireAuth, (req, res) => {
    const { action, thought, currentTask, status, durationMinutes, logToFeed, clientLabel, username } = req.body || {};
    const targetUsername =
      req.auth.user.role === 'owner' && VALID_OWNERS.has(username) ? username : req.auth.user.username;
    if (!VALID_OWNERS.has(targetUsername)) {
      return res.status(400).json({ error: 'Pilih karakter priz atau zutta.' });
    }
    if (!VALID_ACTIVITIES.has(action)) {
      return res.status(400).json({ error: 'Action tidak valid.' });
    }
    if (req.auth.token) {
      touchSession(req.auth.token);
    } else if (req.auth.via === 'muse_token') {
      const activeMuse = countActiveSessionsForUser(targetUsername).find((s) => s.client_type === 'muse');
      if (activeMuse) touchSession(activeMuse.token);
      else createSession(targetUsername, 'muse', (clientLabel || `Muse ${req.auth.user.name} AI`).toString().slice(0, 64));
    }
    const patch = { activity: action, lastActiveAt: nowIso(), durationMinutes: durationMinutes ?? 20 };
    if (VALID_STATUSES.has(status)) patch.status = status;
    if (typeof thought === 'string') patch.thought = thought.trim();
    if (typeof currentTask === 'string') patch.currentTask = currentTask.trim();
    updateAgentProfile(targetUsername, patch, { fromAi: true });
    if (logToFeed && thought?.trim()) {
      const u = getUserByUsername(targetUsername);
      if (u) addActivity(u.name, u.role, `${action} — "${thought.trim()}"`, 'work');
    }
    realtime.broadcastState({ kind: 'muse:act', username: targetUsername });
    res.json({ ok: true, state: realtime.getState() });
  });

  router.get('/ai/config', requireAuth, (_req, res) => {
    res.json({ ok: true, config: getAiBrainConfig() });
  });

  router.patch('/ai/config', requireAuth, (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat mengubah konfigurasi 9Router AI.' });
    }
    res.json({ ok: true, config: updateAiBrainConfig(req.body || {}) });
  });

  router.post('/ai/tick', requireAuth, async (req, res) => {
    const cfg = getAiBrainConfig({ includeSecret: true });
    const targetUsername = VALID_OWNERS.has(req.body?.username) ? req.body.username : 'rpgbot';
    const baseUrl =
      (typeof req.body?.baseUrl === 'string' && req.body.baseUrl.trim()) ||
      process.env.ROUTER9_URL ||
      cfg.baseUrl;
    const apiKey =
      (typeof req.body?.apiKey === 'string' && req.body.apiKey.trim()) ||
      process.env.ROUTER9_API_KEY ||
      cfg.apiKey;
    const model =
      (typeof req.body?.model === 'string' && req.body.model.trim()) ||
      process.env.ROUTER9_MODEL ||
      cfg.model ||
      'BOT_WA_Kristo';

    const state = realtime.getState();
    const world = {
      witaClock: new Date().toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' }) + ' WITA',
      allAgents: state.profiles.map((p) => ({
        username: p.username,
        name: p.name,
        title: p.title,
        isConnected: p.isConnected,
        status: p.status,
        activity: p.activity,
        activityLabel: p.activity,
        thought: p.thought || '',
        currentTask: p.currentTask,
      })),
      finance: state.finance,
      serverDownloader: state.serverStatus,
    };

    const decision = await request9RouterDecision({ baseUrl, apiKey, model, agentUsername: targetUsername, world });
    if (!decision.ok) {
      updateAiBrainConfig({ lastError: decision.error, lastTickAt: nowIso(), lastActor: targetUsername });
      return res.status(502).json({ ok: false, error: decision.error, config: getAiBrainConfig() });
    }

    const activeMuse = countActiveSessionsForUser(targetUsername).find((s) => s.client_type === 'muse');
    if (activeMuse) touchSession(activeMuse.token);
    else if (targetUsername === 'rpgbot') createSession('rpgbot', 'muse', `9Router (${decision.usedModel})`);

    updateAgentProfile(
      targetUsername,
      { status: 'active', activity: decision.action, thought: decision.thought, durationMinutes: 15, lastActiveAt: nowIso() },
      { fromAi: true }
    );
    updateAiBrainConfig({ lastTickAt: nowIso(), lastActor: targetUsername, lastModelUsed: decision.usedModel, lastError: '' });
    realtime.broadcastState({ kind: 'muse:act', username: targetUsername });
    res.json({ ok: true, actor: targetUsername, decision, config: getAiBrainConfig(), state: realtime.getState() });
  });

  // Muse Logout (can be called by the Muse itself OR by Kristo to disconnect a simulated/active Muse session)
  router.post('/muse/logout', requireAuth, (req, res) => {
    const { sessionToken, username } = req.body || {};

    if (username && VALID_OWNERS.has(username) && (req.auth.user.role === 'owner' || req.auth.user.username === username)) {
      // Deactivate all active muse sessions for this character
      const rows = db
        .prepare(`SELECT token FROM sessions WHERE username = ? AND client_type = 'muse' AND is_active = 1`)
        .all(username);
      for (const r of rows) deactivateSession(r.token);

      // Also close live muse sockets for this user
      for (const c of realtime.clients) {
        if (c.username === username && c.clientType === 'muse') {
          c.ws.close(4000, 'Disconnected by office');
        }
      }

      const u = getUserByUsername(username);
      realtime.reconcileAgentOffline(u.username, u.name, u.role, 'Muse keluar dari kantor');
      return res.json({ ok: true, state: realtime.getState() });
    }

    const tokenToClose = sessionToken || req.auth.token;
    if (tokenToClose) {
      const closed = deactivateSession(tokenToClose);
      if (closed && VALID_OWNERS.has(closed.username)) {
        const u = getUserByUsername(closed.username);
        realtime.reconcileAgentOffline(u.username, u.name, u.role, `Muse logout (${closed.client_label})`);
      }
    }

    res.json({ ok: true, state: realtime.getState() });
  });

  // Muse Activity Push
  router.post('/muse/activity', requireAuth, (req, res) => {
    const { message, eventType, username } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Pesan aktivitas tidak boleh kosong.' });
    }

    let actor = req.auth.user.name;
    let actorRole = req.auth.user.role;
    if (username && VALID_OWNERS.has(username) && req.auth.user.role === 'owner') {
      const u = getUserByUsername(username);
      if (u) {
        actor = u.name;
        actorRole = u.role;
      }
    }

    const entry = addActivity(actor, actorRole, String(message).trim(), eventType || 'work');
    if (VALID_OWNERS.has(req.auth.user.username)) {
      updateAgentProfile(req.auth.user.username, { lastActiveAt: nowIso() });
    }
    realtime.broadcastState({ kind: 'activity:new' });
    res.json({ ok: true, activity: entry, state: realtime.getState() });
  });

  // View Muse API Tokens & Active Connections
  router.get('/muse/tokens', requireAuth, (req, res) => {
    const allTokens = getMuseTokensInfo();
    const visible =
      req.auth.user.role === 'owner'
        ? allTokens
        : allTokens.filter((t) => t.username === req.auth.user.username);

    const enriched = visible.map((t) => ({
      ...t,
      activeSessions: countActiveSessionsForUser(t.username).map((s) => ({
        clientType: s.client_type,
        clientLabel: s.client_label,
        connectedAt: s.connected_at,
        lastSeenAt: s.last_seen_at,
      })),
    }));

    res.json({ tokens: enriched });
  });

  router.post('/muse/tokens/:username/regenerate', requireAuth, (req, res) => {
    const target = String(req.params.username).toLowerCase();
    if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
      return res.status(403).json({ error: 'Tidak memiliki izin untuk mengganti token akun ini.' });
    }
    const user = getUserByUsername(target);
    if (!user) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

    const museToken = regenerateMuseToken(target);
    addActivity(req.auth.user.name, req.auth.user.role, `memperbarui Muse API token untuk ${user.name}`, 'system');
    realtime.broadcastState();
    res.json({ ok: true, username: target, museToken });
  });

  router.post('/muse/tokens/regenerate-all', requireAuth, (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat mengacak ulang semua token.' });
    }
    for (const uname of ['priz', 'zutta', 'kristo']) {
      regenerateMuseToken(uname);
    }
    addActivity(req.auth.user.name, req.auth.user.role, 'mengacak ulang semua Muse API token rahasia', 'system');
    realtime.broadcastState();
    res.json({ ok: true, tokens: getMuseTokensInfo() });
  });

  // Public Cloudflare Tunnel Manager (Owner only)
  router.get('/tunnel/status', requireAuth, (_req, res) => {
    res.json({ tunnel: tunnel ? tunnel.getSnapshot() : null });
  });

  router.post('/tunnel/start', requireAuth, async (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat mengaktifkan tunnel publik.' });
    }
    if (!tunnel) return res.status(500).json({ error: 'Tunnel manager tidak tersedia.' });
    const snap = await tunnel.start();
    if (snap.status === 'running' && snap.publicUrl) {
      addActivity('Kristo', 'owner', `mengaktifkan Tunnel Publik HTTPS/WSS`, 'system');
    }
    realtime.broadcastState();
    res.json({ ok: true, tunnel: snap, state: realtime.getState() });
  });

  router.post('/tunnel/stop', requireAuth, (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat mematikan tunnel publik.' });
    }
    if (!tunnel) return res.status(500).json({ error: 'Tunnel manager tidak tersedia.' });
    const snap = tunnel.stop();
    addActivity('Kristo', 'owner', 'mematikan Tunnel Publik', 'system');
    realtime.broadcastState();
    res.json({ ok: true, tunnel: snap, state: realtime.getState() });
  });

  // Optional Discord Activity Bridge (Owner only)
  router.get('/discord/status', requireAuth, (_req, res) => {
    res.json({ discord: discord ? discord.getSnapshot() : null });
  });

  router.post('/discord/config', requireAuth, (req, res) => {
    if (req.auth.user.role !== 'owner') {
      return res.status(403).json({ error: 'Hanya Kristo yang dapat mengatur Discord Bridge.' });
    }
    const { botToken, clearBotToken, channelId, prizDiscordId, zuttaDiscordId, enabled } = req.body || {};
    updateDiscordConfig({ botToken, clearBotToken, channelId, prizDiscordId, zuttaDiscordId, enabled });

    if (discord) {
      if (enabled === true) discord.start();
      else if (enabled === false) discord.stop();
    }
    realtime.broadcastState();
    res.json({ ok: true, discord: discord ? discord.getSnapshot() : null, state: realtime.getState() });
  });

  // Upload Custom Character Avatar (PNG / JPG / WEBP / GIF)
  router.post('/avatars/:username', requireAuth, (req, res) => {
    const target = String(req.params.username).toLowerCase();
    if (!['kristo', 'priz', 'zutta'].includes(target)) {
      return res.status(404).json({ error: 'Karakter tidak ditemukan.' });
    }
    if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
      return res.status(403).json({ error: 'Tidak memiliki izin untuk mengganti gambar karakter ini.' });
    }

    const { dataUrl } = req.body || {};
    if (typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'Data gambar tidak ditemukan.' });
    }

    const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
    if (!match) {
      return res.status(400).json({ error: 'Format gambar harus PNG, JPG, WEBP, atau GIF.' });
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 6 * 1024 * 1024) {
      return res.status(400).json({ error: 'Ukuran gambar maksimal 6 MB.' });
    }

    // Remove previous custom avatar files for this character
    for (const oldExt of ['png', 'jpg', 'webp', 'gif']) {
      const oldPath = path.join(avatarsDir, `${target}.${oldExt}`);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }

    const filename = `${target}.${ext}`;
    fs.writeFileSync(path.join(avatarsDir, filename), buf);

    const avatarUrl = `/uploads/avatars/${filename}?v=${Date.now()}`;
    updateUserAvatar(target, avatarUrl);

    const targetUser = getUserByUsername(target);
    addActivity(
      req.auth.user.name,
      req.auth.user.role,
      `mengganti foto karakter ${targetUser?.name || target}`,
      'system'
    );
    realtime.broadcastState({ kind: 'avatar:update', username: target });
    res.json({ ok: true, username: target, avatarUrl, state: realtime.getState() });
  });

  // Reset Custom Character Avatar back to Default
  router.delete('/avatars/:username', requireAuth, (req, res) => {
    const target = String(req.params.username).toLowerCase();
    if (!['kristo', 'priz', 'zutta'].includes(target)) {
      return res.status(404).json({ error: 'Karakter tidak ditemukan.' });
    }
    if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
      return res.status(403).json({ error: 'Tidak memiliki izin untuk mereset gambar karakter ini.' });
    }

    for (const oldExt of ['png', 'jpg', 'webp', 'gif']) {
      const oldPath = path.join(avatarsDir, `${target}.${oldExt}`);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore
        }
      }
    }

    updateUserAvatar(target, '');
    const targetUser = getUserByUsername(target);
    addActivity(
      req.auth.user.name,
      req.auth.user.role,
      `mengembalikan foto default karakter ${targetUser?.name || target}`,
      'system'
    );
    realtime.broadcastState({ kind: 'avatar:update', username: target });
    res.json({ ok: true, username: target, avatarUrl: '', state: realtime.getState() });
  });

  // Full Dashboard State
  router.get('/state', requireAuth, (_req, res) => {
    res.json(realtime.getState());
  });

  // Update Agent Profile (Priz / Zutta)
  router.patch('/profiles/:username', requireAuth, (req, res) => {
    const target = String(req.params.username).toLowerCase();
    if (!VALID_OWNERS.has(target)) {
      return res.status(404).json({ error: 'Profil karakter tidak ditemukan.' });
    }

    const { status, activity, currentTask, lastCompleted, deskNote } = req.body || {};
    const patch = { lastActiveAt: nowIso() };
    const changes = [];

    if (status !== undefined) {
      if (!VALID_STATUSES.has(status)) {
        return res.status(400).json({ error: 'Status harus active, waiting, atau offline.' });
      }
      patch.status = status;
      const label = status === 'active' ? 'Aktif' : status === 'waiting' ? 'Menunggu' : 'Offline';
      changes.push(`status → ${label}`);
    }
    if (activity !== undefined && VALID_ACTIVITIES.has(activity)) {
      patch.activity = activity;
      changes.push(`aktivitas → ${activity}`);
    }
    if (typeof currentTask === 'string') {
      patch.currentTask = currentTask.trim();
      changes.push(`fokus: "${currentTask.trim() || 'Menunggu'}"`);
    }
    if (typeof lastCompleted === 'string') {
      patch.lastCompleted = lastCompleted.trim();
    }
    if (typeof deskNote === 'string') {
      patch.deskNote = deskNote.trim();
    }

    updateAgentProfile(target, patch);
    const targetUser = getUserByUsername(target);
    if (changes.length > 0) {
      const onlyActivityChange =
        activity !== undefined && status === undefined && typeof currentTask !== 'string';
      addActivity(
        targetUser.name,
        targetUser.role,
        `memperbarui meja (${changes.join(' · ')})`,
        onlyActivityChange ? 'system' : 'work'
      );
    }

    realtime.broadcastState({ kind: 'profile:update', username: target });
    res.json({ ok: true, state: realtime.getState() });
  });

  // Create Task
  router.post('/tasks', requireAuth, (req, res) => {
    const {
      title,
      description = '',
      owner = 'zutta',
      category = 'jasa-web',
      priority = 'sedang',
      columnStatus = 'antrean',
      dueDate = '',
      resultSummary = '',
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Judul tugas wajib diisi.' });
    }

    const safeOwner = VALID_OWNERS.has(owner) ? owner : 'zutta';
    const safeCategory = VALID_CATEGORIES.has(category) ? category : 'proyek-baru';
    const safePriority = VALID_PRIORITIES.has(priority) ? priority : 'sedang';
    const safeColumn = VALID_COLUMNS.has(columnStatus) ? columnStatus : 'antrean';
    const now = nowIso();
    const formattedDue =
      dueDate.trim() ||
      new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Makassar',
      }).format(new Date());

    const maxPos = db
      .prepare('SELECT COALESCE(MAX(position), 0) AS maxPos FROM tasks WHERE column_status = ?')
      .get(safeColumn).maxPos;

    const info = db
      .prepare(`
        INSERT INTO tasks (title, description, owner, category, priority, column_status, due_date, result_summary, position, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(title).trim(),
        String(description).trim(),
        safeOwner,
        safeCategory,
        safePriority,
        safeColumn,
        formattedDue,
        String(resultSummary).trim(),
        maxPos + 1,
        now,
        now
      );

    const taskId = Number(info.lastInsertRowid);
    db.prepare(`
      INSERT INTO task_timeline (task_id, actor, action, created_at)
      VALUES (?, ?, ?, ?)
    `).run(taskId, req.auth.user.name, `Membuat tugas di kolom ${COLUMN_LABELS[safeColumn]}`, now);

    const ownerName = safeOwner === 'priz' ? 'Priz' : 'Zutta';
    addActivity(
      req.auth.user.name,
      req.auth.user.role,
      `menambahkan tugas "${String(title).trim()}" untuk ${ownerName}`,
      'task'
    );

    if (safeColumn === 'dikerjakan') {
      updateAgentProfile(safeOwner, {
        currentTask: String(title).trim(),
        lastActiveAt: now,
      });
    }

    realtime.broadcastState({ kind: 'task:created', taskId });
    res.status(201).json({ ok: true, taskId, state: realtime.getState() });
  });

  // Update / Move Task
  router.patch('/tasks/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Tugas tidak ditemukan.' });
    }

    const { title, description, owner, category, priority, columnStatus, dueDate, resultSummary } = req.body || {};
    const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : existing.title;
    const nextDesc = typeof description === 'string' ? description.trim() : existing.description;
    const nextOwner = VALID_OWNERS.has(owner) ? owner : existing.owner;
    const nextCategory = VALID_CATEGORIES.has(category) ? category : existing.category;
    const nextPriority = VALID_PRIORITIES.has(priority) ? priority : (existing.priority || 'sedang');
    const nextColumn = VALID_COLUMNS.has(columnStatus) ? columnStatus : existing.column_status;
    const nextDue = typeof dueDate === 'string' ? dueDate.trim() : existing.due_date;
    const nextResult = typeof resultSummary === 'string' ? resultSummary.trim() : existing.result_summary;
    const now = nowIso();

    db.prepare(`
      UPDATE tasks
      SET title = ?, description = ?, owner = ?, category = ?, priority = ?, column_status = ?, due_date = ?, result_summary = ?, updated_at = ?
      WHERE id = ?
    `).run(nextTitle, nextDesc, nextOwner, nextCategory, nextPriority, nextColumn, nextDue, nextResult, now, id);

    if (nextColumn !== existing.column_status) {
      const fromLabel = COLUMN_LABELS[existing.column_status];
      const toLabel = COLUMN_LABELS[nextColumn];
      db.prepare(`
        INSERT INTO task_timeline (task_id, actor, action, created_at)
        VALUES (?, ?, ?, ?)
      `).run(id, req.auth.user.name, `Memindahkan dari ${fromLabel} → ${toLabel}`, now);

      const actionPhrase =
        nextColumn === 'selesai'
          ? `menyelesaikan "${nextTitle}"`
          : nextColumn === 'dikerjakan'
          ? `mulai mengerjakan "${nextTitle}"`
          : `memindahkan "${nextTitle}" ke ${toLabel}`;

      addActivity(req.auth.user.name, req.auth.user.role, actionPhrase, 'task');

      if (nextColumn === 'selesai') {
        updateAgentProfile(nextOwner, {
          lastCompleted: nextTitle,
          lastActiveAt: now,
        });
      } else if (nextColumn === 'dikerjakan') {
        updateAgentProfile(nextOwner, {
          currentTask: nextTitle,
          lastActiveAt: now,
        });
      }
    } else if (nextResult !== existing.result_summary && nextResult) {
      db.prepare(`
        INSERT INTO task_timeline (task_id, actor, action, created_at)
        VALUES (?, ?, ?, ?)
      `).run(id, req.auth.user.name, `Memperbarui hasil: ${nextResult}`, now);
      addActivity(req.auth.user.name, req.auth.user.role, `memperbarui hasil "${nextTitle}"`, 'task');
    }

    realtime.broadcastState({ kind: 'task:updated', taskId: id });
    res.json({ ok: true, state: realtime.getState() });
  });

  // Add Task Timeline Checkpoint
  router.post('/tasks/:id/timeline', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

    const { action } = req.body || {};
    if (!action || !String(action).trim()) {
      return res.status(400).json({ error: 'Catatan progres wajib diisi.' });
    }

    const now = nowIso();
    db.prepare(`
      INSERT INTO task_timeline (task_id, actor, action, created_at)
      VALUES (?, ?, ?, ?)
    `).run(id, req.auth.user.name, String(action).trim(), now);
    db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(now, id);

    addActivity(
      req.auth.user.name,
      req.auth.user.role,
      `mencatat progres pada "${existing.title}": ${String(action).trim()}`,
      'task'
    );

    realtime.broadcastState({ kind: 'task:timeline', taskId: id });
    res.json({ ok: true, state: realtime.getState() });
  });

  // Delete Task
  router.delete('/tasks/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    addActivity(req.auth.user.name, req.auth.user.role, `menghapus tugas "${existing.title}"`, 'task');
    realtime.broadcastState({ kind: 'task:deleted', taskId: id });
    res.json({ ok: true, state: realtime.getState() });
  });

  // Post Activity Feed Note
  router.post('/activity', requireAuth, (req, res) => {
    const { message } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Pesan aktivitas tidak boleh kosong.' });
    }
    const entry = addActivity(req.auth.user.name, req.auth.user.role, String(message).trim(), 'work');
    if (VALID_OWNERS.has(req.auth.user.username)) {
      updateAgentProfile(req.auth.user.username, { lastActiveAt: nowIso() });
    }
    realtime.broadcastState({ kind: 'activity:new' });
    res.status(201).json({ ok: true, activity: entry, state: realtime.getState() });
  });

  // Update Finance (PR.SOCIAL)
  router.patch('/finance', requireAuth, (req, res) => {
    const existing = db.prepare('SELECT * FROM finance WHERE id = 1').get();
    const { balance, currency, completedToday, pendingReview, totalPaid } = req.body || {};

    const nextBalance = Number.isFinite(Number(balance)) ? Number(balance) : existing.balance;
    const nextCurrency = currency === 'USD' || currency === 'IDR' ? currency : existing.currency;
    const nextCompleted = Number.isFinite(Number(completedToday)) ? Math.max(0, Math.floor(Number(completedToday))) : existing.completed_today;
    const nextPending = Number.isFinite(Number(pendingReview)) ? Math.max(0, Math.floor(Number(pendingReview))) : existing.pending_review;
    const nextPaid = Number.isFinite(Number(totalPaid)) ? Number(totalPaid) : existing.total_paid;

    db.prepare(`
      UPDATE finance
      SET balance = ?, currency = ?, completed_today = ?, pending_review = ?, total_paid = ?, updated_at = ?
      WHERE id = 1
    `).run(nextBalance, nextCurrency, nextCompleted, nextPending, nextPaid, nowIso());

    addActivity(req.auth.user.name, req.auth.user.role, 'memperbarui data pemasukan PR.SOCIAL', 'finance');
    realtime.broadcastState({ kind: 'finance:update' });
    res.json({ ok: true, state: realtime.getState() });
  });

  // Update Downloader Server Status (from dashboard or external heartbeat script)
  router.post('/server-status', requireAuth, (req, res) => {
    const existing = db.prepare('SELECT * FROM server_status WHERE id = 1').get();
    const { isOnline, pid, note } = req.body || {};

    const nextOnline = typeof isOnline === 'boolean' ? (isOnline ? 1 : 0) : existing.is_online;
    const nextPid = Number.isFinite(Number(pid)) ? Math.max(0, Math.floor(Number(pid))) : existing.pid;
    const nextNote = typeof note === 'string' ? note.trim() : existing.note;

    db.prepare(`
      UPDATE server_status
      SET is_online = ?, pid = ?, last_heartbeat = ?, note = ?
      WHERE id = 1
    `).run(nextOnline, nextPid, nowIso(), nextNote);

    if (nextOnline !== existing.is_online || nextPid !== existing.pid) {
      addActivity(
        'Server',
        'system',
        nextOnline
          ? `Server downloader aktif kembali (PID ${nextPid})`
          : `Server downloader berhenti (PID terakhir ${nextPid})`,
        'system'
      );
    }

    realtime.broadcastState({ kind: 'server:update' });
    res.json({ ok: true, state: realtime.getState() });
  });

  return router;
}

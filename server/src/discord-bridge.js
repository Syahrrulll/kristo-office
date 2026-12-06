import { addActivity, getUserByUsername, nowIso, updateAgentProfile } from './db.js';

/**
 * Optional zero-dependency Discord Gateway v10 listener.
 * Listens for messages/reactions in #diskusi from Priz & Zutta so their 3D characters
 * can also light up automatically from Discord activity.
 */
export class DiscordBridge {
  constructor(realtime, getConfig, onStatusChange) {
    this.realtime = realtime;
    this.getConfig = getConfig;
    this.onStatusChange = onStatusChange;

    this.ws = null;
    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.seq = null;
    this.status = 'stopped'; // 'stopped' | 'connecting' | 'connected' | 'error'
    this.botTag = '';
    this.lastError = '';
    this.shouldRun = false;
  }

  getSnapshot() {
    const cfg = this.getConfig();
    return {
      status: this.status,
      botTag: this.botTag,
      lastError: this.lastError,
      enabled: Boolean(cfg?.enabled),
      hasBotToken: Boolean(cfg?.botToken),
      channelId: cfg?.channelId || '',
      prizDiscordId: cfg?.prizDiscordId || '',
      zuttaDiscordId: cfg?.zuttaDiscordId || '',
    };
  }

  notify() {
    if (typeof this.onStatusChange === 'function') {
      this.onStatusChange(this.getSnapshot());
    }
  }

  start() {
    const cfg = this.getConfig();
    if (!cfg?.botToken) {
      this.status = 'error';
      this.lastError = 'Bot Token Discord belum diisi.';
      this.notify();
      return this.getSnapshot();
    }

    this.stop(false);
    this.shouldRun = true;
    this.connect(cfg);
    return this.getSnapshot();
  }

  connect(cfg) {
    if (!this.shouldRun) return;
    this.status = 'connecting';
    this.lastError = '';
    this.notify();

    try {
      const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');
      this.ws = ws;

      ws.addEventListener('message', (ev) => {
        try {
          const payload = JSON.parse(ev.data.toString());
          if (payload.s !== null && payload.s !== undefined) this.seq = payload.s;

          if (payload.op === 10) {
            // HELLO -> start heartbeat + IDENTIFY
            const interval = Number(payload.d?.heartbeat_interval || 41250);
            if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 1, d: this.seq }));
              }
            }, interval);

            // Intents: GUILDS (1) + GUILD_MESSAGES (512) + GUILD_MESSAGE_REACTIONS (1024) + MESSAGE_CONTENT (32768)
            ws.send(
              JSON.stringify({
                op: 2,
                d: {
                  token: cfg.botToken,
                  intents: 1 | 512 | 1024 | 32768,
                  properties: { os: 'windows', browser: 'kristo-office', device: 'kristo-office' },
                },
              })
            );
          } else if (payload.op === 0) {
            this.handleDispatch(payload.t, payload.d, cfg);
          }
        } catch {
          // ignore malformed gateway frames
        }
      });

      ws.addEventListener('close', (ev) => {
        if (this.heartbeatTimer) {
          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        if (!this.shouldRun) return;

        if (ev.code === 4004) {
          this.status = 'error';
          this.lastError = 'Bot Token Discord tidak valid (4004).';
          this.shouldRun = false;
          this.notify();
          return;
        }
        if (ev.code === 4014) {
          this.status = 'error';
          this.lastError = 'Aktifkan "Message Content Intent" di Discord Developer Portal (4014).';
          this.shouldRun = false;
          this.notify();
          return;
        }

        this.status = 'connecting';
        this.notify();
        this.reconnectTimer = setTimeout(() => this.connect(this.getConfig()), 5000);
      });

      ws.addEventListener('error', () => {
        this.lastError = 'Gagal tersambung ke Discord Gateway.';
      });
    } catch (err) {
      this.status = 'error';
      this.lastError = err instanceof Error ? err.message : String(err);
      this.notify();
    }
  }

  handleDispatch(eventName, data, cfg) {
    if (eventName === 'READY') {
      this.status = 'connected';
      this.botTag = data?.user?.username ? `${data.user.username}` : 'Discord Bot';
      this.lastError = '';
      addActivity('Discord', 'system', `Jembatan Discord terhubung (${this.botTag})`, 'system');
      this.notify();
      this.realtime.broadcastState();
      return;
    }

    const filterChannel = (cfg.channelId || '').trim();
    if (filterChannel && data?.channel_id && data.channel_id !== filterChannel) {
      return;
    }

    const matchAgent = (discordUserId) => {
      if (!discordUserId) return null;
      if (cfg.prizDiscordId && discordUserId === cfg.prizDiscordId.trim()) return 'priz';
      if (cfg.zuttaDiscordId && discordUserId === cfg.zuttaDiscordId.trim()) return 'zutta';
      return null;
    };

    if (eventName === 'MESSAGE_CREATE') {
      const agent = matchAgent(data?.author?.id);
      if (!agent) return;
      const user = getUserByUsername(agent);
      if (!user) return;
      const snippet = String(data?.content || '').trim().slice(0, 90);
      const taskText = snippet ? `Discord: ${snippet}` : 'Aktif berdiskusi di Discord';

      updateAgentProfile(agent, {
        status: 'active',
        currentTask: taskText,
        lastActiveAt: nowIso(),
      });
      addActivity(user.name, user.role, snippet ? `di Discord: "${snippet}"` : 'aktif mengirim pesan di Discord', 'muse');
      this.realtime.broadcastState({ kind: 'muse:online', username: user.username, name: user.name });
    } else if (eventName === 'MESSAGE_REACTION_ADD') {
      const agent = matchAgent(data?.user_id);
      if (!agent) return;
      const user = getUserByUsername(agent);
      if (!user) return;
      const emoji = data?.emoji?.name || '✨';

      updateAgentProfile(agent, {
        status: 'active',
        lastActiveAt: nowIso(),
      });
      addActivity(user.name, user.role, `memberi reaksi ${emoji} di Discord`, 'muse');
      this.realtime.broadcastState({ kind: 'profile:update', username: user.username });
    }
  }

  stop(emitNotify = true) {
    this.shouldRun = false;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.status = 'stopped';
    this.botTag = '';
    if (emitNotify) this.notify();
    return this.getSnapshot();
  }
}

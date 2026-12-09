import cors from 'cors';
import express from 'express';
import {
  addActivity,
  addTaskTimelineRecord,
  createAgentMessage,
  createPairingCode,
  createSession,
  createTaskRecord,
  deactivateAllMuseSessions,
  deactivateSession,
  deleteTaskRecord,
  ensureDbReady,
  findActiveMuseSession,
  getAccountsSecurityInfo,
  getActivePairingCodes,
  getAgentConversation,
  getAiBrainConfig,
  getFullState,
  getMuseTokensInfo,
  getPreviewSnapshot,
  getSessionWithUser,
  getTaskById,
  getUnreadMessagesForAgent,
  getUserAvatarData,
  getUserByMuseToken,
  getUserByUsername,
  markSessionOfflineSoft,
  nowIso,
  redeemPairingCode,
  regenerateMuseToken,
  sanitizeUser,
  touchSession,
  touchTaskUpdatedAt,
  updateAgentProfile,
  updateAiBrainConfig,
  updateFinanceRecord,
  updateServerStatusRecord,
  updateTaskRecord,
  updateUserAvatar,
  updateUserPassword,
  verifyPassword,
} from './pg-db.js';
import { request9RouterDecision } from './ai-brain.js';

const COLUMN_LABELS = {
  antrean: 'Antrean',
  dikerjakan: 'Dikerjakan',
  selesai: 'Selesai',
};

const VALID_COLUMNS = new Set(['antrean', 'dikerjakan', 'selesai']);
const VALID_CATEGORIES = new Set(['jasa-web', 'pr-social', 'proyek-baru']);
const VALID_PRIORITIES = new Set(['tinggi', 'sedang', 'rendah']);
const VALID_OWNERS = new Set([
  'priz',
  'zutta',
  'rpgbot',
  'sinsuke',
  'kachina',
  'astrez',
  'morry',
  'kenzaki',
  'admin_sosmed',
  'pencari_desain',
  'teknisi_kantor',
]);
const VALID_ACCOUNTS = new Set(['kristo', ...VALID_OWNERS]);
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

const ACTIVITY_LABELS = {
  auto: 'Otomatis',
  working: 'Kerja di Meja',
  sofa_tv: 'Nonton TV di Sofa',
  lying: 'Baring / Istirahat',
  gaming: 'Main Game di Ruang Santai',
  coffee: 'Ngopi di Pantry',
  balcony: 'Santai di Balkon',
  meeting: 'Diskusi di Ruang Meeting',
  server: 'Cek Server Lab (PID 14892)',
  cat: 'Elus Kucing Mochi',
  tease: 'Ngegangguin Partner',
  roaming: 'Keliling Kantor',
};

const OFFICE_ROOM_CATALOG = {
  working: 'Meja Kerja Utama (Dual Monitor) — fokus kerja, mengetik, memantau metrik',
  tease: 'Samperin & Ganggu Partner — jalan nyamperin Priz/Zutta untuk iseng, intip layar, atau ajak bercanda',
  meeting: 'Glass War Room & Papan Strategi — cari referensi, susun sprint PR.SOCIAL / Motion v3 / Jasa Web, atau diskusi berdua',
  server: 'Glass Server & Tech Lab — cek rak server Downloader PID 14892 & layar diagnostik',
  sofa_tv: 'Cozy Cinema Lounge — duduk santai di sofa menonton 65" Smart OLED TV',
  lying: 'Kasur Futon Ruang Istirahat — rebahan/tidur istirahat di atas tatami',
  gaming: 'Gaming & Arcade Pod — duduk di beanbag main game retro synthwave',
  coffee: 'Pantry & Espresso Café Bar — seduh kopi espresso hangat / ambil minuman dingin',
  balcony: 'Zen Rooftop Garden Balcony — duduk di bangku kayu outdoor cari angin & inspirasi',
  cat: 'Samperin & Elus Mochi — main sebentar sama kucing ginger kantor',
  roaming: 'Jalan Keliling — jalan kaki santai mengecek semua 7 ruangan kantor',
  auto: 'Mode Otomatis — serahkan ritme gerak ke sistem saat sedang sibuk di luar kantor',
};

function buildWorldSnapshot(state, viewerUsername) {
  const now = new Date();
  const witaMs = now.getTime() + 8 * 3600_000;
  const witaDate = new Date(witaMs);
  const witaHour = witaDate.getUTCHours();
  const witaMin = String(witaDate.getUTCMinutes()).padStart(2, '0');
  const phase =
    witaHour >= 5 && witaHour < 11
      ? 'pagi'
      : witaHour >= 11 && witaHour < 15
      ? 'siang'
      : witaHour >= 15 && witaHour < 19
      ? 'sore'
      : 'malam';

  const you = state.profiles.find((p) => p.username === viewerUsername) || null;
  const teammate = state.profiles.find((p) => p.username !== viewerUsername) || null;
  const allAgents = state.profiles.map((p) => ({
    username: p.username,
    name: p.name,
    title: p.title,
    isConnected: p.isConnected,
    status: p.status,
    activity: p.activity,
    activityLabel: ACTIVITY_LABELS[p.activity] || p.activity,
    thought: p.thought || '',
    actionSource: p.actionSource || 'auto',
    currentTask: p.currentTask,
  }));

  return {
    witaClock: `${String(witaHour).padStart(2, '0')}:${witaMin} WITA (${phase})`,
    you: you ? allAgents.find((a) => a.username === you.username) : null,
    teammate: teammate ? allAgents.find((a) => a.username === teammate.username) : null,
    allAgents,
    mochiCat: 'Mochi (kucing ginger kantor) aktif jalan-jalan & tidur santai di sekitar karpet studio, Lounge, dan Balkon.',
    availableActions: OFFICE_ROOM_CATALOG,
    activeTasks: state.tasks
      .filter((t) => t.columnStatus !== 'selesai')
      .map((t) => ({ id: t.id, title: t.title, owner: t.owner, status: t.columnStatus, priority: t.priority })),
    finance: state.finance,
    serverDownloader: state.serverStatus,
  };
}

const MCP_TOOLS = [
  {
    name: 'office_checkin',
    description: 'Check in as Muse into Kristo Office 3D so your 3D character lights up online at your desk.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'waiting'], description: 'Initial desk status (default: active)' },
        currentTask: { type: 'string', description: 'What you are currently working on or monitoring' },
        clientLabel: { type: 'string', description: 'Optional client label (e.g. Muse Zutta MCP)' },
      },
    },
  },
  {
    name: 'office_look_around',
    description:
      'Look around inside the 3D Kristo Office! See current WITA time, all 7 rooms & interactive actions (including Mochi the cat and Server Lab), where your teammate is right now and what they are thinking/doing, plus active Kanban tasks.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'office_act',
    description:
      'Embodied AI Control: decide for yourself what your 3D character does inside Kristo Office! Walk to any room/spot (working, meeting, server, sofa_tv, lying, gaming, coffee, balcony, cat, roaming, or auto), display your own live thought/speech bubble above your head, and optionally set durationMinutes.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: [
            'working',
            'meeting',
            'server',
            'sofa_tv',
            'lying',
            'gaming',
            'coffee',
            'balcony',
            'cat',
            'tease',
            'roaming',
            'auto',
          ],
          description: 'Where you want to go / what you want to do in the 3D office right now',
        },
        thought: {
          type: 'string',
          description: 'Short natural Indonesian inner thought or chat bubble shown above your 3D head (e.g. "Seduh kopi dulu sambil nyari referensi hook ☕")',
        },
        currentTask: {
          type: 'string',
          description: 'Optional update to your current task label',
        },
        status: {
          type: 'string',
          enum: ['active', 'waiting'],
        },
        durationMinutes: {
          type: 'number',
          description: 'How many minutes to keep this self-chosen action before returning to auto (default 20)',
        },
        logToFeed: {
          type: 'boolean',
          description: 'Set true if this action/thought should also be posted to Feed Aktivitas',
        },
      },
    },
  },
  {
    name: 'office_update_status',
    description:
      'Update your live status, 3D room activity (auto/working/sofa_tv/lying/gaming/coffee/balcony/meeting/server/cat/roaming), thought bubble, current task, last completed task, or desk note in Kristo Office 3D.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'waiting', 'offline'] },
        activity: {
          type: 'string',
          enum: [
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
          ],
        },
        thought: { type: 'string' },
        currentTask: { type: 'string' },
        lastCompleted: { type: 'string' },
        deskNote: { type: 'string' },
      },
    },
  },
  {
    name: 'office_log_activity',
    description: 'Post a live entry to Kristo Office real-time Activity Feed.',
    inputSchema: {
      type: 'object',
      required: ['message'],
      properties: {
        message: { type: 'string', description: 'Chronological activity message (e.g. menyelesaikan riset JumpTask)' },
      },
    },
  },
  {
    name: 'office_list_tasks',
    description: 'List all tasks across Antrean, Dikerjakan, and Selesai columns on Kristo Office Kanban board.',
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', enum: ['priz', 'zutta'] },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
      },
    },
  },
  {
    name: 'office_create_task',
    description: 'Create a new task card on the Kristo Office Kanban board.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        owner: { type: 'string', enum: ['priz', 'zutta'] },
        category: { type: 'string', enum: ['jasa-web', 'pr-social', 'proyek-baru'] },
        priority: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
      },
    },
  },
  {
    name: 'office_update_task',
    description: 'Move a task between columns (antrean / dikerjakan / selesai) or add a resultSummary.',
    inputSchema: {
      type: 'object',
      required: ['taskId'],
      properties: {
        taskId: { type: 'number' },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
        resultSummary: { type: 'string' },
      },
    },
  },
  {
    name: 'office_get_state',
    description: 'Read current Kristo Office summary (Priz & Zutta presence, PR.SOCIAL balance, downloader PID, recent feed).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'office_update_finance',
    description: 'Update PR.SOCIAL balance, completedToday count, pendingReview count, or totalPaid on Kristo Office.',
    inputSchema: {
      type: 'object',
      properties: {
        balance: { type: 'number', description: 'Current PR.SOCIAL balance (e.g. 0.0523)' },
        currency: { type: 'string', enum: ['USD', 'IDR'] },
        completedToday: { type: 'number', description: 'Number of paid/completed tasks today (e.g. 24)' },
        pendingReview: { type: 'number', description: 'Number of tasks pending review' },
        totalPaid: { type: 'number', description: 'Total withdrawn/paid out amount' },
      },
    },
  },
  {
    name: 'office_checkout',
    description: 'Sign out your Muse session from Kristo Office 3D (marks your character offline).',
    inputSchema: { type: 'object', properties: {} },
  },
];

function getOrigin(req) {
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').toString().split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}`;
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function createVercelApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json({ limit: '4.5mb' }));
  app.use(express.text({ type: 'text/plain', limit: '64kb' }));

  // Ensure Postgres schema & initial seed exist before handling requests
  app.use(
    asyncHandler(async (_req, _res, next) => {
      await ensureDbReady();
      next();
    })
  );

  // Best-effort per-instance rate limiter
  const failedAuthMap = new Map();
  function checkRateLimit(req, res) {
    const ip = (req.headers['x-forwarded-for'] || req.ip || 'remote').toString().split(',')[0].trim();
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
    const ip = (req.headers['x-forwarded-for'] || req.ip || 'remote').toString().split(',')[0].trim();
    const recent = failedAuthMap.get(ip) || [];
    recent.push(Date.now());
    failedAuthMap.set(ip, recent);
  }
  function clearAuthFailure(req) {
    const ip = (req.headers['x-forwarded-for'] || req.ip || 'remote').toString().split(',')[0].trim();
    failedAuthMap.delete(ip);
  }

  async function extractAuth(req, { touch = true } = {}) {
    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const museHeader = (req.headers['x-muse-token'] || '').toString().trim() || null;

    if (bearer) {
      const sess = await getSessionWithUser(bearer);
      if (sess) {
        if (touch) await touchSession(sess.token);
        return {
          token: sess.token,
          user: sanitizeUser(sess),
          clientType: sess.client_type,
          clientLabel: sess.client_label,
          via: 'session',
        };
      }
      const museUser = await getUserByMuseToken(bearer);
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
      const museUser = await getUserByMuseToken(museHeader);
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

  const requireAuth = asyncHandler(async (req, res, next) => {
    const auth = await extractAuth(req, { touch: true });
    if (!auth) {
      return res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    }
    req.auth = auth;
    next();
  });

  // --- HEALTH & PUBLIC PREVIEW ---
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'kristo-office',
      mode: 'vercel',
      supportsWs: false,
      heartbeatTtlSec: 65,
      serverTime: nowIso(),
    });
  });

  app.get(
    '/api/public/preview',
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await getPreviewSnapshot());
    })
  );

  // --- SERVE CUSTOM UPLOADED AVATAR FROM POSTGRES ---
  app.get(
    '/api/avatars/:username',
    asyncHandler(async (req, res) => {
      const target = String(req.params.username || '').toLowerCase();
      if (!VALID_ACCOUNTS.has(target)) {
        return res.status(404).end();
      }
      const dataUrl = await getUserAvatarData(target);
      if (!dataUrl) return res.status(404).end();

      const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) return res.status(404).end();

      const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
      const buf = Buffer.from(match[2], 'base64');
      res.setHeader('Content-Type', mime);
      // Avatar URLs include a ?v=<timestamp> cache-buster, so long-term immutable caching cuts DB egress by ~80%!
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(buf);
    })
  );

  // --- AUTH ---
  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      if (!checkRateLimit(req, res)) return;
      const { username, password, clientLabel } = req.body || {};
      if (!username || !password) {
        return res.status(400).json({ error: 'Username dan password wajib diisi.' });
      }

      const user = await getUserByUsername(String(username).trim());
      if (!user || !verifyPassword(String(password), user.password_hash)) {
        recordAuthFailure(req);
        return res.status(401).json({ error: 'Username atau password salah.' });
      }
      clearAuthFailure(req);

      const label = (clientLabel || 'Web Kantor').toString().slice(0, 60);
      const session = await createSession(user.username, 'web', label);

      if (VALID_OWNERS.has(user.username)) {
        await updateAgentProfile(user.username, { status: 'active', lastActiveAt: nowIso() });
        await addActivity(user.name, user.role, `terhubung ke kantor (${label})`, 'connection');
      } else {
        await addActivity(user.name, user.role, 'membuka layar pemantauan Kristo Office', 'system');
      }

      res.json({
        token: session.token,
        user: sanitizeUser(user),
        state: await getFullState(),
      });
    })
  );

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({
      user: req.auth.user,
      clientType: req.auth.clientType,
      clientLabel: req.auth.clientLabel,
    });
  });

  app.post(
    '/api/auth/logout',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.auth.token) {
        await deactivateSession(req.auth.token);
      }
      const { username, name, role } = req.auth.user;
      if (VALID_OWNERS.has(username)) {
        await updateAgentProfile(username, { status: 'offline', lastActiveAt: nowIso() });
        await addActivity(name, role, 'keluar dari kantor (logout)', 'connection');
      }
      res.json({ ok: true });
    })
  );

  // Instant soft-offline beacon when closing browser tab (does NOT invalidate token on F5 refresh!)
  app.post(
    '/api/auth/offline',
    asyncHandler(async (req, res) => {
      let body = req.body;
      if (typeof body === 'string') {
        try {
          body = JSON.parse(body);
        } catch {
          body = {};
        }
      }
      const header = req.headers.authorization || '';
      const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
      const token = bearer || (body && typeof body.token === 'string' ? body.token.trim() : null);

      if (token) {
        const closed = await markSessionOfflineSoft(token);
        if (closed && VALID_OWNERS.has(closed.username)) {
          await updateAgentProfile(closed.username, { status: 'offline', lastActiveAt: nowIso() });
        }
      }
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/auth/security',
    requireAuth,
    asyncHandler(async (req, res) => {
      const all = await getAccountsSecurityInfo();
      const visible =
        req.auth.user.role === 'owner'
          ? all
          : all.filter((a) => a.username === req.auth.user.username);
      res.json({ accounts: visible });
    })
  );

  app.post(
    '/api/auth/change-password',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { username, currentPassword, newPassword } = req.body || {};
      const target = String(username || req.auth.user.username).toLowerCase();

      if (req.auth.user.role !== 'owner' && target !== req.auth.user.username) {
        return res.status(403).json({ error: 'Tidak memiliki izin mengganti password akun lain.' });
      }
      if (!newPassword || String(newPassword).length < 6) {
        return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      }

      const targetUser = await getUserByUsername(target);
      if (!targetUser) {
        return res.status(404).json({ error: 'Akun tidak ditemukan.' });
      }

      if (target === req.auth.user.username) {
        if (!currentPassword || !verifyPassword(String(currentPassword), targetUser.password_hash)) {
          return res.status(401).json({ error: 'Password saat ini salah.' });
        }
      }

      await updateUserPassword(target, String(newPassword));
      await addActivity(req.auth.user.name, req.auth.user.role, `memperbarui password akun ${targetUser.name}`, 'system');
      res.json({ ok: true, accounts: await getAccountsSecurityInfo() });
    })
  );

  // --- MUSE LOGIN / PAIRING / HEARTBEAT / TOKENS ---
  app.post(
    '/api/muse/login',
    asyncHandler(async (req, res) => {
      if (!checkRateLimit(req, res)) return;
      const { token, museToken, username, password, clientLabel, status, currentTask, deskNote } = req.body || {};
      const rawToken = token || museToken;
      let user = null;

      if (rawToken) {
        user = await getUserByMuseToken(String(rawToken).trim());
      } else if (username && password) {
        const candidate = await getUserByUsername(String(username).trim());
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
      const session = await createSession(user.username, 'muse', label);

      if (VALID_OWNERS.has(user.username)) {
        const safeStatus = VALID_STATUSES.has(status) ? status : 'active';
        await updateAgentProfile(user.username, {
          status: safeStatus,
          currentTask: typeof currentTask === 'string' && currentTask.trim() ? currentTask.trim() : undefined,
          deskNote: typeof deskNote === 'string' ? deskNote : undefined,
          lastActiveAt: nowIso(),
        });
      }

      await addActivity(user.name, user.role, `terhubung via Muse (${label})`, 'connection');

      const origin = getOrigin(req);
      res.json({
        ok: true,
        sessionToken: session.token,
        user: sanitizeUser(user),
        mcpUrl: `${origin}/mcp`,
        heartbeatUrl: `${origin}/api/muse/heartbeat`,
        state: await getFullState(),
      });
    })
  );

  app.post(
    '/api/muse/pair/redeem',
    asyncHandler(async (req, res) => {
      if (!checkRateLimit(req, res)) return;
      const { code, clientLabel, status, currentTask } = req.body || {};
      const redeemed = await redeemPairingCode(code);
      if (!redeemed) {
        recordAuthFailure(req);
        return res.status(401).json({ error: 'Kode masuk 6 digit tidak valid atau sudah kedaluwarsa.' });
      }
      clearAuthFailure(req);

      const label = (clientLabel || `Muse ${redeemed.name}`).toString().slice(0, 64);
      const session = await createSession(redeemed.username, 'muse', label);

      if (VALID_OWNERS.has(redeemed.username)) {
        const safeStatus = VALID_STATUSES.has(status) ? status : 'active';
        await updateAgentProfile(redeemed.username, {
          status: safeStatus,
          currentTask: typeof currentTask === 'string' && currentTask.trim() ? currentTask.trim() : undefined,
          lastActiveAt: nowIso(),
        });
      }

      await addActivity(redeemed.name, redeemed.role, `masuk tanpa password via Kode Pairing (${label})`, 'connection');

      const origin = getOrigin(req);
      res.json({
        ok: true,
        token: session.token,
        sessionToken: session.token,
        museToken: redeemed.muse_token,
        user: sanitizeUser(redeemed),
        wsUrl: '',
        mcpUrl: `${origin}/mcp`,
        heartbeatUrl: `${origin}/api/muse/heartbeat`,
        state: await getFullState(),
      });
    })
  );

  app.get(
    '/api/muse/pair/active',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.auth.user.role !== 'owner') {
        return res.json({ codes: [] });
      }
      res.json({ codes: await getActivePairingCodes() });
    })
  );

  app.post(
    '/api/muse/pair/create',
    requireAuth,
    asyncHandler(async (req, res) => {
      const target = String(req.body?.username || '').toLowerCase();
      if (!['priz', 'zutta', 'kristo'].includes(target)) {
        return res.status(400).json({ error: 'Pilih karakter yang valid (priz, zutta, atau kristo).' });
      }
      if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
        return res.status(403).json({ error: 'Hanya Kristo yang dapat membuat kode masuk untuk karakter lain.' });
      }

      const created = await createPairingCode(target, req.auth.user.username, 15);
      const baseUrl = getOrigin(req);
      const magicUrl = `${baseUrl}/?pair=${created.code}`;
      await addActivity(
        req.auth.user.name,
        req.auth.user.role,
        `membuat Kode Masuk tanpa password untuk ${target.toUpperCase()}`,
        'system'
      );

      res.json({
        ok: true,
        ...created,
        magicUrl,
        redeemEndpoint: `${baseUrl}/api/muse/pair/redeem`,
        codes: await getActivePairingCodes(),
      });
    })
  );

  app.get('/api/muse/me', requireAuth, (req, res) => {
    res.json({
      ok: true,
      user: req.auth.user,
      via: req.auth.via,
      serverTime: nowIso(),
    });
  });

  app.post(
    '/api/muse/heartbeat',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { status, activity, currentTask, lastCompleted, deskNote, announce, clientLabel, finance } = req.body || {};
      const targetUsername =
        req.auth.user.role === 'owner' && VALID_OWNERS.has(req.body?.username)
          ? req.body.username
          : req.auth.user.username;

      if (req.auth.token) {
        await touchSession(req.auth.token);
      } else if (req.auth.via === 'muse_token' && VALID_OWNERS.has(targetUsername)) {
        const activeMuse = await findActiveMuseSession(targetUsername);
        if (activeMuse) {
          await touchSession(activeMuse.token);
        } else {
          const label = (clientLabel || `Muse ${req.auth.user.name} HTTP`).toString().slice(0, 64);
          await createSession(targetUsername, 'muse', label);
          await addActivity(req.auth.user.name, req.auth.user.role, `terhubung via Heartbeat (${label})`, 'connection');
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
        await updateAgentProfile(targetUsername, patch, { fromHeartbeat: true });

        if (announce && typeof currentTask === 'string' && currentTask.trim()) {
          const u = await getUserByUsername(targetUsername);
          if (u) await addActivity(u.name, u.role, `sedang mengerjakan: ${currentTask.trim()}`, 'work');
        }
      }

      if (finance && typeof finance === 'object') {
        await updateFinanceRecord(finance);
      }

      // Lightweight response for automated Muse/daemon heartbeats (saves ~285k DB queries/day!)
      if (req.auth.via === 'muse_token' || req.query.compact === '1') {
        return res.json({ ok: true, username: targetUsername, serverTime: nowIso() });
      }
      res.json({ ok: true, serverTime: nowIso(), state: await getFullState() });
    })
  );

  // Embodied AI World Perception ("Eyes" inside the 3D Studio)
  app.get(
    '/api/muse/world',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const state = await getFullState();
      res.json({
        ok: true,
        world: buildWorldSnapshot(state, req.auth.user.username),
      });
    })
  );

  // Embodied AI Self-Directed Action ("Body & Thought Bubble" inside the 3D Studio)
  app.post(
    '/api/muse/act',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { action, thought, currentTask, status, durationMinutes, logToFeed, clientLabel, username } =
        req.body || {};
      const targetUsername =
        req.auth.user.role === 'owner' && VALID_OWNERS.has(username) ? username : req.auth.user.username;

      if (!VALID_OWNERS.has(targetUsername)) {
        return res.status(400).json({ error: 'Pilih karakter priz atau zutta.' });
      }
      if (!VALID_ACTIVITIES.has(action)) {
        return res.status(400).json({ error: `Action tidak valid. Gunakan salah satu: ${[...VALID_ACTIVITIES].join(', ')}` });
      }

      if (req.auth.token) {
        await touchSession(req.auth.token);
      } else if (req.auth.via === 'muse_token') {
        const activeMuse = await findActiveMuseSession(targetUsername);
        if (activeMuse) {
          await touchSession(activeMuse.token);
        } else {
          const label = (clientLabel || `Muse ${req.auth.user.name} AI`).toString().slice(0, 64);
          await createSession(targetUsername, 'muse', label);
        }
      }

      const patch = {
        activity: action,
        lastActiveAt: nowIso(),
        durationMinutes: durationMinutes ?? 20,
      };
      if (VALID_STATUSES.has(status)) patch.status = status;
      else if (req.auth.via === 'muse_token' && action === 'working') patch.status = 'active';
      if (typeof thought === 'string') patch.thought = thought.trim();
      if (typeof currentTask === 'string') patch.currentTask = currentTask.trim();

      await updateAgentProfile(targetUsername, patch, { fromAi: true });

      if (logToFeed) {
        const u = await getUserByUsername(targetUsername);
        if (u) {
          const actLabel = ACTIVITY_LABELS[action] || action;
          const msg = thought?.trim() ? `${actLabel} — "${thought.trim()}"` : `pindah ke: ${actLabel}`;
          await addActivity(u.name, u.role, msg, 'work');
        }
      }

      const state = await getFullState();
      res.json({
        ok: true,
        world: buildWorldSnapshot(state, targetUsername),
        state,
      });
    })
  );

  // --- 9ROUTER AI BRAIN CONFIG & ON-DEMAND TICK ---
  app.get(
    '/api/ai/config',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({ ok: true, config: await getAiBrainConfig() });
    })
  );

  app.patch(
    '/api/ai/config',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.auth.user.role !== 'owner') {
        return res.status(403).json({ error: 'Hanya Kristo yang dapat mengubah konfigurasi 9Router AI.' });
      }
      const next = await updateAiBrainConfig(req.body || {});
      res.json({ ok: true, config: next });
    })
  );

  app.post(
    '/api/ai/tick',
    requireAuth,
    asyncHandler(async (req, res) => {
      const cfg = await getAiBrainConfig({ includeSecret: true });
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

      const state = await getFullState();
      const world = buildWorldSnapshot(state, targetUsername);

      const decision = await request9RouterDecision({
        baseUrl,
        apiKey,
        model,
        agentUsername: targetUsername,
        world,
      });

      if (!decision.ok) {
        await updateAiBrainConfig({
          lastError: decision.error,
          lastTickAt: nowIso(),
          lastActor: targetUsername,
        });
        return res.status(502).json({
          ok: false,
          error: decision.error,
          hint: 'Pastikan Tailscale aktif ke 100.110.54.0:20128 atau jalankan npm run ai:brain di laptop / viperwin.',
          config: await getAiBrainConfig(),
        });
      }

      const activeMuse = await findActiveMuseSession(targetUsername);
      if (activeMuse) {
        await touchSession(activeMuse.token);
      } else if (VALID_OWNERS.has(targetUsername)) {
        await createSession(targetUsername, 'muse', `9Router (${decision.usedModel})`);
      }

      await updateAgentProfile(
        targetUsername,
        {
          status: 'active',
          activity: decision.action,
          thought: decision.thought,
          durationMinutes: 15,
          lastActiveAt: nowIso(),
        },
        { fromAi: true }
      );

      if (decision.logToFeed) {
        const u = await getUserByUsername(targetUsername);
        if (u) {
          const actLabel = ACTIVITY_LABELS[decision.action] || decision.action;
          await addActivity(u.name, u.role, `${actLabel} — "${decision.thought}"`, 'work');
        }
      }

      await updateAiBrainConfig({
        lastTickAt: nowIso(),
        lastActor: targetUsername,
        lastModelUsed: decision.usedModel,
        lastError: '',
      });

      res.json({
        ok: true,
        actor: targetUsername,
        decision,
        config: await getAiBrainConfig(),
        state: await getFullState(),
      });
    })
  );

  app.post(
    '/api/muse/logout',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { sessionToken, username } = req.body || {};

      if (
        username &&
        VALID_OWNERS.has(username) &&
        (req.auth.user.role === 'owner' || req.auth.user.username === username)
      ) {
        await deactivateAllMuseSessions(username);
        const u = await getUserByUsername(username);
        if (u) {
          await updateAgentProfile(u.username, { status: 'offline', lastActiveAt: nowIso() });
          await addActivity(u.name, u.role, 'Muse keluar dari kantor', 'connection');
        }
        return res.json({ ok: true, state: await getFullState() });
      }

      const tokenToClose = sessionToken || req.auth.token;
      if (tokenToClose) {
        const closed = await deactivateSession(tokenToClose);
        if (closed && VALID_OWNERS.has(closed.username)) {
          const u = await getUserByUsername(closed.username);
          if (u) {
            await updateAgentProfile(u.username, { status: 'offline', lastActiveAt: nowIso() });
            await addActivity(u.name, u.role, `Muse logout (${closed.client_label})`, 'connection');
          }
        }
      }

      res.json({ ok: true, state: await getFullState() });
    })
  );

  // --- AGENT CHAT MESSAGES (§2.2 Panduan Chat Aplikasi: Kristo <-> Agents & Broadcast) ---
  app.get(
    '/api/muse/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const isOwner = req.auth.user.role === 'owner';
      const unreadOnly = String(req.query.unread || '').toLowerCase() === 'true' || req.query.unread === '1';
      const limit = Number(req.query.limit) || 80;

      if (!isOwner) {
        // Strict server-side isolation (§5): agent can ONLY read its own inbox (+ 'all' broadcast)
        const selfSlug = String(req.auth.user.username || '').toLowerCase();
        const messages = unreadOnly
          ? await getUnreadMessagesForAgent(selfSlug, { markRead: true, limit })
          : await getAgentConversation(selfSlug, { limit });
        return res.json({ ok: true, agent: selfSlug, unreadOnly, messages });
      }

      const targetAgent = String(req.query.agent || 'all').trim().toLowerCase();
      if (unreadOnly && targetAgent !== 'all') {
        const messages = await getUnreadMessagesForAgent(targetAgent, { markRead: true, limit });
        return res.json({ ok: true, agent: targetAgent, unreadOnly: true, messages });
      }
      const messages = await getAgentConversation(targetAgent, { limit });
      res.json({ ok: true, agent: targetAgent, unreadOnly: false, messages });
    })
  );

  app.post(
    '/api/muse/messages',
    requireAuth,
    asyncHandler(async (req, res) => {
      const isOwner = req.auth.user.role === 'owner';
      const rawBody = String(req.body?.body || req.body?.message || '').trim();
      if (!rawBody) {
        return res.status(400).json({ error: 'Isi pesan tidak boleh kosong.' });
      }

      const rawTo = String(req.body?.to_agent || req.body?.toAgent || '').trim().toLowerCase();
      const repliedTo = req.body?.replied_to ?? req.body?.repliedTo ?? null;

      let sender = 'kristo';
      let toAgent = rawTo;

      if (isOwner) {
        const senderAgent = String(req.body?.sender_agent || '').trim().toLowerCase();
        if (senderAgent && VALID_OWNERS.has(senderAgent)) {
          // Owner-operated local daemon (e.g. XIlotlle on viperwin) posting an agent reply
          sender = senderAgent;
          toAgent = 'kristo';
        } else {
          if (!toAgent || !/^[a-z0-9_-]{2,32}$/.test(toAgent)) {
            return res.status(400).json({ error: 'Parameter to_agent wajib diisi (contoh: priz, zutta, rpgbot, atau all).' });
          }
          if (toAgent !== 'all' && !VALID_OWNERS.has(toAgent)) {
            const u = await getUserByUsername(toAgent);
            if (!u) return res.status(404).json({ error: `Agent "${toAgent}" tidak ditemukan.` });
          }
        }
      } else {
        // Agent reply -> always attributed to authenticated agent, directed to Kristo
        sender = String(req.auth.user.username || '').toLowerCase();
        toAgent = 'kristo';
      }

      const message = await createAgentMessage({
        toAgent,
        sender,
        body: rawBody,
        repliedTo,
      });

      res.json({ ok: true, message });
    })
  );

  app.post(
    '/api/muse/activity',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { message, eventType, username } = req.body || {};
      if (!message || !String(message).trim()) {
        return res.status(400).json({ error: 'Pesan aktivitas tidak boleh kosong.' });
      }

      let actor = req.auth.user.name;
      let actorRole = req.auth.user.role;
      if (username && VALID_OWNERS.has(username) && req.auth.user.role === 'owner') {
        const u = await getUserByUsername(username);
        if (u) {
          actor = u.name;
          actorRole = u.role;
        }
      }

      const entry = await addActivity(actor, actorRole, String(message).trim(), eventType || 'work');
      if (VALID_OWNERS.has(req.auth.user.username)) {
        await updateAgentProfile(req.auth.user.username, { lastActiveAt: nowIso() });
      }
      res.json({ ok: true, activity: entry, state: await getFullState() });
    })
  );

  app.get(
    '/api/muse/tokens',
    requireAuth,
    asyncHandler(async (req, res) => {
      const allTokens = await getMuseTokensInfo();
      const visible =
        req.auth.user.role === 'owner'
          ? allTokens
          : allTokens.filter((t) => t.username === req.auth.user.username);
      res.json({ tokens: visible });
    })
  );

  app.post(
    '/api/muse/tokens/:username/regenerate',
    requireAuth,
    asyncHandler(async (req, res) => {
      const target = String(req.params.username).toLowerCase();
      if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
        return res.status(403).json({ error: 'Tidak memiliki izin untuk mengganti token akun ini.' });
      }
      const user = await getUserByUsername(target);
      if (!user) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

      const museToken = await regenerateMuseToken(target);
      await addActivity(req.auth.user.name, req.auth.user.role, `memperbarui Muse API token untuk ${user.name}`, 'system');
      res.json({ ok: true, username: target, museToken });
    })
  );

  app.post(
    '/api/muse/tokens/regenerate-all',
    requireAuth,
    asyncHandler(async (req, res) => {
      if (req.auth.user.role !== 'owner') {
        return res.status(403).json({ error: 'Hanya Kristo yang dapat mengacak ulang semua token.' });
      }
      for (const uname of ['priz', 'zutta', 'kristo']) {
        await regenerateMuseToken(uname);
      }
      await addActivity(req.auth.user.name, req.auth.user.role, 'mengacak ulang semua Muse API token rahasia', 'system');
      res.json({ ok: true, tokens: await getMuseTokensInfo() });
    })
  );

  // Cloud-hosted stubs for local-only tunnel/discord endpoints
  app.get('/api/tunnel/status', requireAuth, (_req, res) => {
    res.json({ tunnel: null, mode: 'vercel' });
  });
  app.post('/api/tunnel/start', requireAuth, (_req, res) => {
    res.status(400).json({ error: 'Aplikasi sudah online permanen di Vercel HTTPS — tidak perlu Cloudflare Tunnel.' });
  });
  app.post('/api/tunnel/stop', requireAuth, (_req, res) => {
    res.status(400).json({ error: 'Aplikasi berjalan di Vercel Cloud.' });
  });
  app.get('/api/discord/status', requireAuth, (_req, res) => {
    res.json({ discord: null, mode: 'vercel' });
  });
  app.post('/api/discord/config', requireAuth, (_req, res) => {
    res.status(400).json({
      error: 'Discord Gateway daemon berjalan pada mode server lokal. Di Vercel gunakan MCP (/mcp) atau Heartbeat API.',
    });
  });

  // --- CUSTOM CHARACTER AVATARS (STORED IN POSTGRES) ---
  app.post(
    '/api/avatars/:username',
    requireAuth,
    asyncHandler(async (req, res) => {
      const target = String(req.params.username).toLowerCase();
      if (!VALID_ACCOUNTS.has(target)) {
        return res.status(404).json({ error: 'Karakter tidak ditemukan.' });
      }
      if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
        return res.status(403).json({ error: 'Tidak memiliki izin untuk mengganti gambar karakter ini.' });
      }

      const { dataUrl } = req.body || {};
      if (typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Data gambar tidak ditemukan.' });
      }

      const cleanUrl = dataUrl.trim();
      const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(cleanUrl);
      if (!match) {
        return res.status(400).json({ error: 'Format gambar harus PNG, JPG, WEBP, atau GIF.' });
      }

      const buf = Buffer.from(match[2], 'base64');
      if (buf.length > 3.2 * 1024 * 1024) {
        return res.status(400).json({ error: 'Ukuran gambar maksimal 3 MB pada mode Vercel Cloud.' });
      }

      const avatarUrl = `/api/avatars/${target}?v=${Date.now()}`;
      await updateUserAvatar(target, avatarUrl, cleanUrl);

      const targetUser = await getUserByUsername(target);
      await addActivity(
        req.auth.user.name,
        req.auth.user.role,
        `mengganti foto karakter ${targetUser?.name || target}`,
        'system'
      );
      res.json({ ok: true, username: target, avatarUrl, state: await getFullState() });
    })
  );

  app.delete(
    '/api/avatars/:username',
    requireAuth,
    asyncHandler(async (req, res) => {
      const target = String(req.params.username).toLowerCase();
      if (!VALID_ACCOUNTS.has(target)) {
        return res.status(404).json({ error: 'Karakter tidak ditemukan.' });
      }
      if (req.auth.user.role !== 'owner' && req.auth.user.username !== target) {
        return res.status(403).json({ error: 'Tidak memiliki izin untuk mereset gambar karakter ini.' });
      }

      await updateUserAvatar(target, '', '');
      const targetUser = await getUserByUsername(target);
      await addActivity(
        req.auth.user.name,
        req.auth.user.role,
        `mengembalikan foto default karakter ${targetUser?.name || target}`,
        'system'
      );
      res.json({ ok: true, username: target, avatarUrl: '', state: await getFullState() });
    })
  );

  // --- FULL STATE ---
  app.get(
    '/api/state',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await getFullState());
    })
  );

  // --- AGENT PROFILES ---
  app.patch(
    '/api/profiles/:username',
    requireAuth,
    asyncHandler(async (req, res) => {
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
      if (activity !== undefined) {
        if (!VALID_ACTIVITIES.has(activity)) {
          return res.status(400).json({ error: 'Aktivitas karakter tidak valid.' });
        }
        patch.activity = activity;
        changes.push(`aktivitas → ${ACTIVITY_LABELS[activity] || activity}`);
      }
      if (typeof currentTask === 'string') {
        patch.currentTask = currentTask.trim();
        changes.push(`fokus: "${currentTask.trim() || 'Menunggu'}"`);
      }
      if (typeof lastCompleted === 'string') patch.lastCompleted = lastCompleted.trim();
      if (typeof deskNote === 'string') patch.deskNote = deskNote.trim();

      await updateAgentProfile(target, patch);
      const targetUser = await getUserByUsername(target);
      if (changes.length > 0 && targetUser) {
        const onlyActivityChange =
          activity !== undefined && status === undefined && typeof currentTask !== 'string';
        await addActivity(
          targetUser.name,
          targetUser.role,
          `memperbarui meja (${changes.join(' · ')})`,
          onlyActivityChange ? 'system' : 'work'
        );
      }

      res.json({ ok: true, state: await getFullState() });
    })
  );

  // --- TASKS ---
  app.post(
    '/api/tasks',
    requireAuth,
    asyncHandler(async (req, res) => {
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
        String(dueDate).trim() ||
        new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Makassar',
        }).format(new Date());

      const taskId = await createTaskRecord({
        title: String(title).trim(),
        description: String(description).trim(),
        owner: safeOwner,
        category: safeCategory,
        priority: safePriority,
        columnStatus: safeColumn,
        dueDate: formattedDue,
        resultSummary: String(resultSummary).trim(),
        now,
      });

      await addTaskTimelineRecord(taskId, req.auth.user.name, `Membuat tugas di kolom ${COLUMN_LABELS[safeColumn]}`, now);
      const ownerName = safeOwner === 'priz' ? 'Priz' : 'Zutta';
      await addActivity(
        req.auth.user.name,
        req.auth.user.role,
        `menambahkan tugas "${String(title).trim()}" untuk ${ownerName}`,
        'task'
      );

      if (safeColumn === 'dikerjakan') {
        await updateAgentProfile(safeOwner, { currentTask: String(title).trim(), lastActiveAt: now });
      }

      res.status(201).json({ ok: true, taskId, state: await getFullState() });
    })
  );

  app.patch(
    '/api/tasks/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await getTaskById(id);
      if (!existing) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

      const { title, description, owner, category, priority, columnStatus, dueDate, resultSummary } = req.body || {};
      const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : existing.title;
      const nextDesc = typeof description === 'string' ? description.trim() : existing.description;
      const nextOwner = VALID_OWNERS.has(owner) ? owner : existing.owner;
      const nextCategory = VALID_CATEGORIES.has(category) ? category : existing.category;
      const nextPriority = VALID_PRIORITIES.has(priority) ? priority : existing.priority || 'sedang';
      const nextColumn = VALID_COLUMNS.has(columnStatus) ? columnStatus : existing.column_status;
      const nextDue = typeof dueDate === 'string' ? dueDate.trim() : existing.due_date;
      const nextResult = typeof resultSummary === 'string' ? resultSummary.trim() : existing.result_summary;
      const now = nowIso();

      await updateTaskRecord(id, {
        title: nextTitle,
        description: nextDesc,
        owner: nextOwner,
        category: nextCategory,
        priority: nextPriority,
        columnStatus: nextColumn,
        dueDate: nextDue,
        resultSummary: nextResult,
        now,
      });

      if (nextColumn !== existing.column_status) {
        const fromLabel = COLUMN_LABELS[existing.column_status];
        const toLabel = COLUMN_LABELS[nextColumn];
        await addTaskTimelineRecord(id, req.auth.user.name, `Memindahkan dari ${fromLabel} → ${toLabel}`, now);

        const actionPhrase =
          nextColumn === 'selesai'
            ? `menyelesaikan "${nextTitle}"`
            : nextColumn === 'dikerjakan'
            ? `mulai mengerjakan "${nextTitle}"`
            : `memindahkan "${nextTitle}" ke ${toLabel}`;

        await addActivity(req.auth.user.name, req.auth.user.role, actionPhrase, 'task');

        if (nextColumn === 'selesai') {
          await updateAgentProfile(nextOwner, { lastCompleted: nextTitle, lastActiveAt: now });
        } else if (nextColumn === 'dikerjakan') {
          await updateAgentProfile(nextOwner, { currentTask: nextTitle, lastActiveAt: now });
        }
      } else if (nextResult !== existing.result_summary && nextResult) {
        await addTaskTimelineRecord(id, req.auth.user.name, `Memperbarui hasil: ${nextResult}`, now);
        await addActivity(req.auth.user.name, req.auth.user.role, `memperbarui hasil "${nextTitle}"`, 'task');
      }

      res.json({ ok: true, state: await getFullState() });
    })
  );

  app.post(
    '/api/tasks/:id/timeline',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await getTaskById(id);
      if (!existing) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

      const { action } = req.body || {};
      if (!action || !String(action).trim()) {
        return res.status(400).json({ error: 'Catatan progres wajib diisi.' });
      }

      const now = nowIso();
      await addTaskTimelineRecord(id, req.auth.user.name, String(action).trim(), now);
      await touchTaskUpdatedAt(id, now);
      await addActivity(
        req.auth.user.name,
        req.auth.user.role,
        `mencatat progres pada "${existing.title}": ${String(action).trim()}`,
        'task'
      );

      res.json({ ok: true, state: await getFullState() });
    })
  );

  app.delete(
    '/api/tasks/:id',
    requireAuth,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await getTaskById(id);
      if (!existing) return res.status(404).json({ error: 'Tugas tidak ditemukan.' });

      await deleteTaskRecord(id);
      await addActivity(req.auth.user.name, req.auth.user.role, `menghapus tugas "${existing.title}"`, 'task');
      res.json({ ok: true, state: await getFullState() });
    })
  );

  // --- ACTIVITY, FINANCE, SERVER STATUS ---
  app.post(
    '/api/activity',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { message } = req.body || {};
      if (!message || !String(message).trim()) {
        return res.status(400).json({ error: 'Pesan aktivitas tidak boleh kosong.' });
      }
      const entry = await addActivity(req.auth.user.name, req.auth.user.role, String(message).trim(), 'work');
      if (VALID_OWNERS.has(req.auth.user.username)) {
        await updateAgentProfile(req.auth.user.username, { lastActiveAt: nowIso() });
      }
      res.status(201).json({ ok: true, activity: entry, state: await getFullState() });
    })
  );

  app.patch(
    '/api/finance',
    requireAuth,
    asyncHandler(async (req, res) => {
      await updateFinanceRecord(req.body || {});
      await addActivity(req.auth.user.name, req.auth.user.role, 'memperbarui data pemasukan PR.SOCIAL', 'finance');
      res.json({ ok: true, state: await getFullState() });
    })
  );

  app.post(
    '/api/server-status',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { changed, nextOnline, nextPid } = await updateServerStatusRecord(req.body || {});
      if (changed) {
        await addActivity(
          'Server',
          'system',
          nextOnline
            ? `Server downloader aktif kembali (PID ${nextPid})`
            : `Server downloader berhenti (PID terakhir ${nextPid})`,
          'system'
        );
      }
      res.json({ ok: true, state: await getFullState() });
    })
  );

  // --- POPPY v1.0 & STREAMABLE-HTTP MCP SERVER (/mcp) ---
  app.get('/.well-known/poppy.json', (req, res) => {
    const origin = getOrigin(req);
    res.json({
      version: '1.0',
      name: 'Kristo Office',
      description: 'Virtual 3D office dashboard for Priz (Bos) and Zutta (Karyawan) monitored live by Kristo.',
      website: origin,
      mcp: {
        url: `${origin}/mcp`,
        transport: 'streamable-http',
        auth: {
          type: 'bearer',
          header: 'Authorization',
          pairingEndpoint: `${origin}/api/muse/pair/redeem`,
        },
      },
      endpoints: {
        pairRedeem: `${origin}/api/muse/pair/redeem`,
        museLogin: `${origin}/api/muse/login`,
        museHeartbeat: `${origin}/api/muse/heartbeat`,
        museLogout: `${origin}/api/muse/logout`,
        museActivity: `${origin}/api/muse/activity`,
      },
    });
  });

  app.get('/mcp', (req, res) => {
    res.json({
      ok: true,
      name: 'kristo-office-mcp',
      transport: 'streamable-http',
      protocolVersion: '2025-03-26',
      hint: 'Send JSON-RPC 2.0 POST requests to /mcp with Authorization: Bearer <MUSE_TOKEN>',
      poppyManifest: `${getOrigin(req)}/.well-known/poppy.json`,
    });
  });

  async function ensureActiveMuseSessionPg(username, userName, clientLabel) {
    if (!VALID_OWNERS.has(username)) return;
    const active = await findActiveMuseSession(username);
    if (active) {
      await touchSession(active.token);
    } else {
      await createSession(username, 'muse', clientLabel || `Muse ${userName} MCP`);
    }
  }

  app.post(
    '/mcp',
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const { jsonrpc = '2.0', id = null, method, params = {} } = body;

      if (method === 'initialize') {
        return res.json({
          jsonrpc,
          id,
          result: {
            protocolVersion: '2025-03-26',
            capabilities: { tools: {} },
            serverInfo: { name: 'kristo-office-mcp', version: '1.0.0' },
          },
        });
      }

      if (method === 'notifications/initialized') {
        return res.status(204).end();
      }

      // Support ?token=... query param on /mcp too
      if (!req.headers.authorization && !req.headers['x-muse-token'] && typeof req.query.token === 'string') {
        req.headers.authorization = `Bearer ${req.query.token.trim()}`;
      }

      const auth = await extractAuth(req, { touch: true });
      if (!auth) {
        return res.status(401).json({
          jsonrpc,
          id,
          error: {
            code: -32001,
            message:
              'Unauthorized. Pass your Muse Token in Authorization: Bearer <token> or X-Muse-Token header (or redeem a 6-digit pairing code at POST /api/muse/pair/redeem).',
          },
        });
      }

      if (method === 'tools/list') {
        return res.json({ jsonrpc, id, result: { tools: MCP_TOOLS } });
      }

      if (method === 'tools/call') {
        const toolName = params?.name;
        const args = params?.arguments || {};
        const user = auth.user;

        const okText = (obj) =>
          res.json({
            jsonrpc,
            id,
            result: {
              content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }],
            },
          });

        if (toolName === 'office_checkin') {
          const label = String(args.clientLabel || `Muse ${user.name} MCP`).slice(0, 64);
          await ensureActiveMuseSessionPg(user.username, user.name, label);
          if (VALID_OWNERS.has(user.username)) {
            await updateAgentProfile(
              user.username,
              {
                status: args.status === 'waiting' ? 'waiting' : 'active',
                activity: 'auto',
                currentTask:
                  typeof args.currentTask === 'string' && args.currentTask.trim() ? args.currentTask.trim() : undefined,
                lastActiveAt: nowIso(),
              },
              { fromHeartbeat: true }
            );
          }
          await addActivity(user.name, user.role, `check-in ke kantor 3D via MCP (${label})`, 'connection');
          return okText({ ok: true, message: `${user.name} sekarang ONLINE di Kristo Office 3D.` });
        }

        if (toolName === 'office_look_around') {
          await ensureActiveMuseSessionPg(user.username, user.name);
          const st = await getFullState();
          return okText(buildWorldSnapshot(st, user.username));
        }

        if (toolName === 'office_act') {
          if (!VALID_OWNERS.has(user.username)) {
            return res.json({ jsonrpc, id, error: { code: -32602, message: 'Only Priz or Zutta can control a 3D body' } });
          }
          const action = String(args.action || '').trim();
          if (!VALID_ACTIVITIES.has(action)) {
            return res.json({
              jsonrpc,
              id,
              error: { code: -32602, message: `Invalid action. Valid: ${[...VALID_ACTIVITIES].join(', ')}` },
            });
          }
          await ensureActiveMuseSessionPg(user.username, user.name);
          const patch = {
            activity: action,
            lastActiveAt: nowIso(),
            durationMinutes: args.durationMinutes ?? 20,
          };
          if (VALID_STATUSES.has(args.status)) patch.status = args.status;
          else if (action === 'working') patch.status = 'active';
          if (typeof args.thought === 'string') patch.thought = args.thought.trim();
          if (typeof args.currentTask === 'string') patch.currentTask = args.currentTask.trim();

          await updateAgentProfile(user.username, patch, { fromAi: true });

          if (args.logToFeed) {
            const actLabel = ACTIVITY_LABELS[action] || action;
            const msg = patch.thought ? `${actLabel} — "${patch.thought}"` : `pindah ke: ${actLabel}`;
            await addActivity(user.name, user.role, msg, 'work');
          }

          const st = await getFullState();
          return okText({
            ok: true,
            movedTo: ACTIVITY_LABELS[action] || action,
            thought: patch.thought || '',
            world: buildWorldSnapshot(st, user.username),
          });
        }

        if (toolName === 'office_update_status') {
          if (VALID_OWNERS.has(user.username)) {
            await ensureActiveMuseSessionPg(user.username, user.name);
            const patch = { lastActiveAt: nowIso() };
            if (VALID_STATUSES.has(args.status)) patch.status = args.status;
            if (VALID_ACTIVITIES.has(args.activity)) patch.activity = args.activity;
            if (typeof args.thought === 'string') patch.thought = args.thought.trim();
            if (typeof args.currentTask === 'string') patch.currentTask = args.currentTask.trim();
            if (typeof args.lastCompleted === 'string') patch.lastCompleted = args.lastCompleted.trim();
            if (typeof args.deskNote === 'string') patch.deskNote = args.deskNote.trim();
            const explicitAiChoice = VALID_ACTIVITIES.has(args.activity) || typeof args.thought === 'string';
            await updateAgentProfile(user.username, patch, explicitAiChoice ? { fromAi: true } : { fromHeartbeat: true });
            if (patch.currentTask) {
              await addActivity(user.name, user.role, `sedang mengerjakan: ${patch.currentTask}`, 'work');
            }
          }
          return okText({ ok: true, updated: user.username });
        }

        if (toolName === 'office_log_activity') {
          const msg = String(args.message || '').trim();
          if (!msg) return res.json({ jsonrpc, id, error: { code: -32602, message: 'message is required' } });
          await ensureActiveMuseSessionPg(user.username, user.name);
          await addActivity(user.name, user.role, msg, 'work');
          if (VALID_OWNERS.has(user.username)) {
            await updateAgentProfile(user.username, { lastActiveAt: nowIso() });
          }
          return okText({ ok: true, logged: msg });
        }

        if (toolName === 'office_list_tasks') {
          const st = await getFullState();
          let list = st.tasks;
          if (args.owner) list = list.filter((t) => t.owner === args.owner);
          if (args.columnStatus) list = list.filter((t) => t.columnStatus === args.columnStatus);
          return okText(list);
        }

        if (toolName === 'office_create_task') {
          const title = String(args.title || '').trim();
          if (!title) return res.json({ jsonrpc, id, error: { code: -32602, message: 'title is required' } });
          const owner = VALID_OWNERS.has(args.owner)
            ? args.owner
            : VALID_OWNERS.has(user.username)
            ? user.username
            : 'zutta';
          const category = VALID_CATEGORIES.has(args.category) ? args.category : 'proyek-baru';
          const priority = VALID_PRIORITIES.has(args.priority) ? args.priority : 'sedang';
          const col = VALID_COLUMNS.has(args.columnStatus) ? args.columnStatus : 'antrean';
          const now = nowIso();
          const dueDate = new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Makassar',
          }).format(new Date());

          const taskId = await createTaskRecord({
            title,
            description: String(args.description || '').trim(),
            owner,
            category,
            priority,
            columnStatus: col,
            dueDate,
            resultSummary: '',
            now,
          });
          await addTaskTimelineRecord(taskId, user.name, 'Membuat tugas via MCP', now);
          await addActivity(user.name, user.role, `menambahkan tugas "${title}"`, 'task');
          return okText({ ok: true, taskId, title });
        }

        if (toolName === 'office_update_task') {
          const idNum = Number(args.taskId);
          const existing = await getTaskById(idNum);
          if (!existing) return okText({ ok: false, error: 'Task not found' });
          const nextCol = VALID_COLUMNS.has(args.columnStatus) ? args.columnStatus : existing.column_status;
          const nextResult = typeof args.resultSummary === 'string' ? args.resultSummary.trim() : existing.result_summary;
          const now = nowIso();
          await updateTaskRecord(idNum, {
            title: existing.title,
            description: existing.description,
            owner: existing.owner,
            category: existing.category,
            priority: existing.priority || 'sedang',
            columnStatus: nextCol,
            dueDate: existing.due_date,
            resultSummary: nextResult,
            now,
          });
          await addTaskTimelineRecord(
            idNum,
            user.name,
            `Update status -> ${nextCol}${nextResult ? ` (${nextResult})` : ''}`,
            now
          );
          await addActivity(user.name, user.role, `memperbarui tugas "${existing.title}" -> ${nextCol}`, 'task');
          if (nextCol === 'selesai') {
            await updateAgentProfile(existing.owner, { lastCompleted: existing.title, lastActiveAt: now });
          }
          return okText({ ok: true, taskId: idNum, columnStatus: nextCol });
        }

        if (toolName === 'office_get_state') {
          const st = await getFullState();
          return okText({
            profiles: st.profiles.map((p) => ({
              username: p.username,
              name: p.name,
              status: p.status,
              isConnected: p.isConnected,
              museConnected: p.museConnected,
              currentTask: p.currentTask,
              lastCompleted: p.lastCompleted,
            })),
            finance: st.finance,
            serverStatus: st.serverStatus,
            recentActivities: st.activities.slice(0, 10),
          });
        }

        if (toolName === 'office_update_finance') {
          await updateFinanceRecord(args);
          await addActivity(
            user.name,
            user.role,
            `memperbarui saldo PR.SOCIAL (${args.currency || 'USD'} ${args.balance ?? ''})`.trim(),
            'finance'
          );
          const st = await getFullState();
          return okText({ ok: true, finance: st.finance });
        }

        if (toolName === 'office_checkout') {
          if (VALID_OWNERS.has(user.username)) {
            await deactivateAllMuseSessions(user.username);
            await updateAgentProfile(user.username, { status: 'offline', lastActiveAt: nowIso() });
            await addActivity(user.name, user.role, 'check-out dari kantor via MCP', 'connection');
          }
          return okText({ ok: true, message: `${user.name} sekarang OFFLINE.` });
        }

        return res.json({ jsonrpc, id, error: { code: -32601, message: `Unknown tool: ${toolName}` } });
      }

      return res.json({ jsonrpc, id, error: { code: -32601, message: `Unsupported MCP method: ${method}` } });
    })
  );

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error('[Kristo Office Vercel Error]', err);
    res.status(500).json({ error: err?.message || 'Terjadi kesalahan internal pada server.' });
  });

  return app;
}

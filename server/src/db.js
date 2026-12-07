import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../data');
export const avatarsDir = path.join(dataDir, 'avatars');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(avatarsDir, { recursive: true });

const dbPath = path.join(dataDir, 'kristo-office.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateToken(prefix = 'sess') {
  return `${prefix}_${crypto.randomBytes(18).toString('hex')}`;
}

export function generateMuseSecret(username) {
  return `muse_${username}_${crypto.randomBytes(20).toString('hex')}`;
}

export function nowIso() {
  return new Date().toISOString();
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      muse_token TEXT UNIQUE NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      client_type TEXT NOT NULL DEFAULT 'web',
      client_label TEXT NOT NULL DEFAULT 'Web Browser',
      is_active INTEGER NOT NULL DEFAULT 1,
      connected_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS agent_profiles (
      username TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'offline',
      current_task TEXT NOT NULL DEFAULT '',
      last_completed TEXT NOT NULL DEFAULT '',
      desk_note TEXT NOT NULL DEFAULT '',
      last_active_at TEXT NOT NULL,
      FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      owner TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'proyek-baru',
      priority TEXT NOT NULL DEFAULT 'sedang',
      column_status TEXT NOT NULL DEFAULT 'antrean',
      due_date TEXT NOT NULL DEFAULT '',
      result_summary TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS task_timeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_feed (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT 'system',
      message TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'general',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS finance (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      balance REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'IDR',
      completed_today INTEGER NOT NULL DEFAULT 0,
      pending_review INTEGER NOT NULL DEFAULT 0,
      total_paid REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS server_status (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT 'Server Downloader',
      is_online INTEGER NOT NULL DEFAULT 1,
      pid INTEGER NOT NULL DEFAULT 0,
      last_heartbeat TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS discord_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 0,
      bot_token TEXT NOT NULL DEFAULT '',
      channel_id TEXT NOT NULL DEFAULT '',
      priz_discord_id TEXT NOT NULL DEFAULT '',
      zutta_discord_id TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pairing_codes (
      code TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      created_by TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (username) REFERENCES users(username) ON DELETE CASCADE
    );
  `);

  // Non-destructive migrations for existing DBs
  const userCols = db.prepare(`PRAGMA table_info(users)`).all();
  if (!userCols.some((c) => c.name === 'avatar_url')) {
    db.exec(`ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';`);
  }
  if (!userCols.some((c) => c.name === 'password_changed')) {
    db.exec(`ALTER TABLE users ADD COLUMN password_changed INTEGER NOT NULL DEFAULT 0;`);
  }

  const profileCols = db.prepare(`PRAGMA table_info(agent_profiles)`).all();
  if (!profileCols.some((c) => c.name === 'activity')) {
    db.exec(`ALTER TABLE agent_profiles ADD COLUMN activity TEXT NOT NULL DEFAULT 'auto';`);
  }
  if (!profileCols.some((c) => c.name === 'thought')) {
    db.exec(`ALTER TABLE agent_profiles ADD COLUMN thought TEXT NOT NULL DEFAULT '';`);
  }
  if (!profileCols.some((c) => c.name === 'action_source')) {
    db.exec(`ALTER TABLE agent_profiles ADD COLUMN action_source TEXT NOT NULL DEFAULT 'auto';`);
  }
  if (!profileCols.some((c) => c.name === 'action_until')) {
    db.exec(`ALTER TABLE agent_profiles ADD COLUMN action_until TEXT;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_brain_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled INTEGER NOT NULL DEFAULT 1,
      base_url TEXT NOT NULL DEFAULT 'http://100.110.54.0:20128/v1',
      api_key TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT 'BOT_WA_Kristo',
      interval_sec INTEGER NOT NULL DEFAULT 60,
      last_tick_at TEXT,
      last_actor TEXT NOT NULL DEFAULT '',
      last_model_used TEXT NOT NULL DEFAULT '',
      last_error TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
  `);

  const aiCfgExists = db.prepare('SELECT COUNT(*) AS count FROM ai_brain_config').get().count;
  if (aiCfgExists === 0) {
    db.prepare(`
      INSERT INTO ai_brain_config (id, enabled, base_url, api_key, model, interval_sec, updated_at)
      VALUES (1, 1, 'http://100.110.54.0:20128/v1', '', 'BOT_WA_Kristo', 60, ?)
    `).run(nowIso());
  }

  // Ensure 3rd character (XIlotlle · 9Router) exists on both fresh and existing SQLite DBs
  const hasRpg = db.prepare(`SELECT name FROM users WHERE username = 'rpgbot'`).get();
  if (!hasRpg) {
    db.prepare(`
      INSERT INTO users (username, name, role, title, password_hash, muse_token, password_changed, created_at)
      VALUES ('rpgbot', 'XIlotlle', 'rpg', 'AI · 9Router', ?, ?, 0, ?)
    `).run(hashPassword(process.env.RPGBOT_PASSWORD || 'rpgbot123'), generateMuseSecret('rpgbot'), nowIso());
  } else if (hasRpg.name === 'Bot RPG') {
    db.prepare(`UPDATE users SET name = 'XIlotlle', title = 'AI · 9Router' WHERE username = 'rpgbot'`).run();
  }
  const hasRpgProf = db.prepare(`SELECT 1 FROM agent_profiles WHERE username = 'rpgbot'`).get();
  if (!hasRpgProf) {
    db.prepare(`
      INSERT INTO agent_profiles (username, status, activity, thought, action_source, current_task, last_completed, desk_note, last_active_at)
      VALUES ('rpgbot', 'offline', 'gaming', '', 'auto', 'Nongkrong di Gaming Pod & keliling kantor', 'Setup koneksi 9Router (BOT_WA_Kristo)', 'XIlotlle (9Router Tailscale 100.110.54.0:20128).', ?)
    `).run(nowIso());
  }

  const taskCols = db.prepare(`PRAGMA table_info(tasks)`).all();
  if (!taskCols.some((c) => c.name === 'priority')) {
    db.exec(`ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'sedang';`);
    // Give realistic priorities to existing seeded tasks
    db.prepare(`UPDATE tasks SET priority = 'tinggi' WHERE category = 'jasa-web' AND column_status != 'selesai'`).run();
    db.prepare(`UPDATE tasks SET priority = 'sedang' WHERE category = 'pr-social'`).run();
    db.prepare(`UPDATE tasks SET priority = 'rendah' WHERE category = 'proyek-baru'`).run();
  }

  // Fix mixed-currency anomaly if currency was switched to USD while total_paid remained at old IDR seed (18750000)
  const finRow = db.prepare('SELECT currency, balance, total_paid FROM finance WHERE id = 1').get();
  if (finRow && finRow.currency === 'USD' && finRow.total_paid === 18750000 && finRow.balance < 1000) {
    db.prepare('UPDATE finance SET total_paid = 0, updated_at = ? WHERE id = 1').run(nowIso());
  }

  const dcRow = db.prepare('SELECT COUNT(*) AS count FROM discord_config').get().count;
  if (dcRow === 0) {
    db.prepare(`
      INSERT INTO discord_config (id, enabled, bot_token, channel_id, priz_discord_id, zutta_discord_id, updated_at)
      VALUES (1, 0, '', '', '', '', ?)
    `).run(nowIso());
  }
}

const LEGACY_DEMO_TOKENS = new Set([
  'muse_kristo_9a2c5f8e1d4b',
  'muse_priz_7f4a9c2e8b1d',
  'muse_zutta_3d8e1a6c9f2b',
]);

export function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) {
    // On server restart, reset all agent sessions & profiles to offline until a real live WS/heartbeat connects
    db.prepare(`UPDATE sessions SET is_active = 0 WHERE username IN ('priz', 'zutta') OR client_type = 'muse'`).run();
    db.prepare(`UPDATE agent_profiles SET status = 'offline' WHERE username IN ('priz', 'zutta')`).run();

    // Auto-rotate any legacy predictable demo tokens to fresh 160-bit cryptographic secrets!
    const existingUsers = db.prepare('SELECT username, muse_token FROM users').all();
    for (const u of existingUsers) {
      if (LEGACY_DEMO_TOKENS.has(u.muse_token)) {
        db.prepare('UPDATE users SET muse_token = ? WHERE username = ?').run(
          generateMuseSecret(u.username),
          u.username
        );
      }
    }
    return;
  }

  const now = new Date();
  const minsAgo = (m) => new Date(now.getTime() - m * 60_000).toISOString();

  const insertUser = db.prepare(`
    INSERT INTO users (username, name, role, title, password_hash, muse_token, password_changed, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const kristoPass = process.env.KRISTO_PASSWORD || 'kristo123';
  const prizPass = process.env.PRIZ_PASSWORD || 'priz123';
  const zuttaPass = process.env.ZUTTA_PASSWORD || 'zutta123';

  insertUser.run(
    'kristo',
    'Kristo',
    'owner',
    'Pemilik · Monitor',
    hashPassword(kristoPass),
    generateMuseSecret('kristo'),
    process.env.KRISTO_PASSWORD ? 1 : 0,
    minsAgo(240)
  );
  insertUser.run(
    'priz',
    'Priz',
    'bos',
    'Bos',
    hashPassword(prizPass),
    generateMuseSecret('priz'),
    process.env.PRIZ_PASSWORD ? 1 : 0,
    minsAgo(240)
  );
  insertUser.run(
    'zutta',
    'Zutta',
    'karyawan',
    'Karyawan',
    hashPassword(zuttaPass),
    generateMuseSecret('zutta'),
    process.env.ZUTTA_PASSWORD ? 1 : 0,
    minsAgo(240)
  );

  const insertProfile = db.prepare(`
    INSERT INTO agent_profiles (username, status, current_task, last_completed, desk_note, last_active_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertProfile.run(
    'priz',
    'offline',
    'Memantau prioritas & arah kerja tim',
    'Menyepakati desain final Kristo Office di #diskusi',
    'Prioritas minggu ini: selesaikan landing page klien & optimalkan antrean PR.SOCIAL.',
    minsAgo(18)
  );
  insertProfile.run(
    'zutta',
    'offline',
    'Menunggu tugas berikutnya',
    'Menyelesaikan riset JumpTask',
    'Siap menerima instruksi eksekusi dari Priz. Laporan rutin per 30 menit.',
    minsAgo(7)
  );

  const insertTask = db.prepare(`
    INSERT INTO tasks (title, description, owner, category, column_status, due_date, result_summary, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertTimeline = db.prepare(`
    INSERT INTO task_timeline (task_id, actor, action, created_at)
    VALUES (?, ?, ?, ?)
  `);

  const seedTasks = [
    {
      title: 'Redesign hero & pricing landing page klien',
      description: 'Terapkan aksen ungu konsisten dengan efek kaca frosted serta optimalkan tampilan mobile.',
      owner: 'zutta',
      category: 'jasa-web',
      column_status: 'antrean',
      due_date: '07 Des 2026',
      result_summary: '',
      position: 1,
      timeline: [
        { actor: 'Priz', action: 'Membuat tugas & menetapkan prioritas jasa web', at: minsAgo(95) },
      ],
    },
    {
      title: 'Audit kampanye micro-task PR.SOCIAL batch #14',
      description: 'Periksa daftar campaign aktif dengan rasio approval tertinggi dan filter akun bermasalah.',
      owner: 'priz',
      category: 'pr-social',
      column_status: 'antrean',
      due_date: '07 Des 2026',
      result_summary: '',
      position: 2,
      timeline: [
        { actor: 'Priz', action: 'Menambahkan ke antrean tinjauan PR.SOCIAL', at: minsAgo(70) },
      ],
    },
    {
      title: 'Rancangan modul bot laporan otomatis Discord',
      description: 'Hubungkan webhook Discord #diskusi agar setiap kartu selesai langsung ter-log ke kantor.',
      owner: 'priz',
      category: 'proyek-baru',
      column_status: 'antrean',
      due_date: '09 Des 2026',
      result_summary: '',
      position: 3,
      timeline: [
        { actor: 'Priz', action: 'Mencatat ide proyek baru untuk otomasi', at: minsAgo(55) },
      ],
    },
    {
      title: 'Eksekusi antrean engagement PR.SOCIAL harian',
      description: 'Jalankan 25 target harian terverifikasi dan catat bukti tangkapan layar ke folder laporan.',
      owner: 'zutta',
      category: 'pr-social',
      column_status: 'dikerjakan',
      due_date: '06 Des 2026',
      result_summary: '',
      position: 1,
      timeline: [
        { actor: 'Priz', action: 'Menugaskan batch harian ke Zutta', at: minsAgo(110) },
        { actor: 'Zutta', action: 'Memindahkan ke Dikerjakan — progres 17/25 selesai', at: minsAgo(34) },
      ],
    },
    {
      title: 'Slicing halaman portofolio jasa web Studio',
      description: 'Implementasi layout gelap dengan kartu proyek interaktif dan form kontak WhatsApp.',
      owner: 'zutta',
      category: 'jasa-web',
      column_status: 'dikerjakan',
      due_date: '06 Des 2026',
      result_summary: '',
      position: 2,
      timeline: [
        { actor: 'Priz', action: 'Menyetujui wireframe & copy halaman', at: minsAgo(140) },
        { actor: 'Zutta', action: 'Mulai implementasi komponen responsif', at: minsAgo(48) },
      ],
    },
    {
      title: 'Riset JumpTask & estimasi payout mingguan',
      description: 'Bandingkan yield task mikro JumpTask vs PR.SOCIAL dan hitung estimasi waktu eksekusi.',
      owner: 'zutta',
      category: 'proyek-baru',
      column_status: 'selesai',
      due_date: '06 Des 2026',
      result_summary: 'PR.SOCIAL 1,8x lebih stabil; JumpTask cocok untuk slot jeda sore.',
      position: 1,
      timeline: [
        { actor: 'Priz', action: 'Meminta komparasi yield JumpTask', at: minsAgo(210) },
        { actor: 'Zutta', action: 'Menyelesaikan riset & mengunggah ringkasan hasil', at: minsAgo(16) },
      ],
    },
    {
      title: 'Finalisasi brief desain Kristo Office',
      description: 'Sepakati palet #0c0c0c, aksen ungu tunggal, cyan khusus angka, dan layout satu layar.',
      owner: 'priz',
      category: 'jasa-web',
      column_status: 'selesai',
      due_date: '06 Des 2026',
      result_summary: 'Disepakati final di #diskusi; siap dibangun oleh Kristo.',
      position: 2,
      timeline: [
        { actor: 'Priz', action: 'Mengunci dokumen instruksi desain final', at: minsAgo(62) },
      ],
    },
  ];

  for (const t of seedTasks) {
    const info = insertTask.run(
      t.title,
      t.description,
      t.owner,
      t.category,
      t.column_status,
      t.due_date,
      t.result_summary,
      t.position,
      minsAgo(120),
      minsAgo(15)
    );
    const taskId = Number(info.lastInsertRowid);
    for (const ev of t.timeline) {
      insertTimeline.run(taskId, ev.actor, ev.action, ev.at);
    }
  }

  const insertFeed = db.prepare(`
    INSERT INTO activity_feed (actor, actor_role, message, event_type, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const seedFeed = [
    { actor: 'Server', role: 'system', msg: 'Server downloader aktif di PID 14892', type: 'system', at: minsAgo(125) },
    { actor: 'Priz', role: 'bos', msg: 'menyetujui brief desain akhir Kristo Office di #diskusi', type: 'task', at: minsAgo(62) },
    { actor: 'Zutta', role: 'karyawan', msg: 'memulai slicing halaman portofolio jasa web Studio', type: 'task', at: minsAgo(48) },
    { actor: 'Zutta', role: 'karyawan', msg: 'melaporkan progres PR.SOCIAL batch harian (17/25)', type: 'task', at: minsAgo(34) },
    { actor: 'Zutta', role: 'karyawan', msg: 'menyelesaikan riset JumpTask', type: 'task', at: minsAgo(16) },
    { actor: 'Priz', role: 'bos', msg: 'memperbarui prioritas antrean minggu ini', type: 'note', at: minsAgo(9) },
  ];

  for (const item of seedFeed) {
    insertFeed.run(item.actor, item.role, item.msg, item.type, item.at);
  }

  db.prepare(`
    INSERT INTO finance (id, balance, currency, completed_today, pending_review, total_paid, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?)
  `).run(0.04, 'USD', 0, 0, 0, minsAgo(10));

  db.prepare(`
    INSERT INTO server_status (id, name, is_online, pid, last_heartbeat, note)
    VALUES (1, ?, ?, ?, ?, ?)
  `).run('Server Downloader', 1, 14892, minsAgo(1), 'Worker aktif · antrean stabil');
}

export function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username.toLowerCase());
}

export function getUserByMuseToken(museToken) {
  return db.prepare('SELECT * FROM users WHERE muse_token = ?').get(museToken);
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    username: user.username,
    name: user.name,
    role: user.role,
    title: user.title,
    avatarUrl: user.avatar_url || '',
  };
}

export function getAllAvatarsMap() {
  const rows = db.prepare('SELECT username, avatar_url FROM users').all();
  const map = {};
  for (const r of rows) {
    map[r.username] = r.avatar_url || '';
  }
  return map;
}

export function updateUserAvatar(username, avatarUrl) {
  db.prepare('UPDATE users SET avatar_url = ? WHERE username = ?').run(avatarUrl || '', username);
}

export function createSession(username, clientType = 'web', clientLabel = 'Web Browser') {
  const token = generateToken(clientType === 'muse' ? 'msess' : 'wsess');
  const now = nowIso();
  db.prepare(`
    INSERT INTO sessions (token, username, client_type, client_label, is_active, connected_at, last_seen_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `).run(token, username, clientType, clientLabel, now, now);
  return { token, username, clientType, clientLabel, connectedAt: now, lastSeenAt: now };
}

export function getSessionWithUser(token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT s.token, s.username, s.client_type, s.client_label, s.is_active, s.connected_at, s.last_seen_at,
           u.name, u.role, u.title, u.muse_token, u.avatar_url
    FROM sessions s
    JOIN users u ON u.username = s.username
    WHERE s.token = ? AND s.is_active = 1
  `).get(token);
  return row || null;
}

export function touchSession(token) {
  db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token = ?').run(nowIso(), token);
}

export function deactivateSession(token) {
  const row = db.prepare('SELECT username, client_type, client_label FROM sessions WHERE token = ?').get(token);
  if (!row) return null;
  db.prepare('UPDATE sessions SET is_active = 0, last_seen_at = ? WHERE token = ?').run(nowIso(), token);
  return row;
}

export function countActiveSessionsForUser(username) {
  const rows = db.prepare(`
    SELECT client_type, client_label, connected_at, last_seen_at, token
    FROM sessions
    WHERE username = ? AND is_active = 1
    ORDER BY last_seen_at DESC
  `).all(username);
  return rows;
}

export const HEARTBEAT_TTL_MS = 65_000; // 65s grace (expects 30s heartbeat)

export function getFreshHttpSessionsForUser(username) {
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString();
  return db
    .prepare(`
      SELECT client_type, client_label, connected_at, last_seen_at, token
      FROM sessions
      WHERE username = ? AND is_active = 1 AND client_type = 'muse' AND last_seen_at >= ?
      ORDER BY last_seen_at DESC
    `)
    .all(username, cutoff);
}

export function addActivity(actor, actorRole, message, eventType = 'work') {
  const createdAt = nowIso();

  // Deduplicate repetitive connection/system noise within 30 minutes
  if (eventType === 'connection' || eventType === 'system' || eventType === 'muse') {
    const windowCutoff = new Date(Date.now() - 30 * 60_000).toISOString();
    const dup = db
      .prepare(`
        SELECT id FROM activity_feed
        WHERE actor = ? AND message = ? AND created_at >= ?
        ORDER BY id DESC LIMIT 1
      `)
      .get(actor, message, windowCutoff);

    if (dup) {
      db.prepare('UPDATE activity_feed SET created_at = ?, event_type = ? WHERE id = ?').run(
        createdAt,
        eventType,
        dup.id
      );
      return { id: dup.id, actor, actorRole, message, eventType, createdAt };
    }
  }

  const info = db.prepare(`
    INSERT INTO activity_feed (actor, actor_role, message, event_type, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(actor, actorRole, message, eventType, createdAt);
  return {
    id: Number(info.lastInsertRowid),
    actor,
    actorRole,
    message,
    eventType,
    createdAt,
  };
}

export function getProfilesSnapshot(liveWsByUser = {}) {
  const rows = db.prepare(`
    SELECT u.username, u.name, u.role, u.title, u.avatar_url,
           p.status, p.activity, p.thought, p.action_source, p.action_until,
           p.current_task, p.last_completed, p.desk_note, p.last_active_at
    FROM agent_profiles p
    JOIN users u ON u.username = p.username
    ORDER BY CASE u.username WHEN 'priz' THEN 1 WHEN 'zutta' THEN 2 WHEN 'rpgbot' THEN 3 ELSE 4 END
  `).all();

  return rows.map((r) => {
    const wsClients = liveWsByUser[r.username] || [];
    const wsTokenSet = new Set(wsClients.map((c) => c.sessionToken).filter(Boolean));
    // Only count HTTP-only muse sessions that have heartbeated within HEARTBEAT_TTL_MS (65s)
    const freshHttp = getFreshHttpSessionsForUser(r.username).filter((s) => !wsTokenSet.has(s.token));

    const wsCount = wsClients.length;
    const httpCount = freshHttp.length;
    const isConnected = wsCount > 0 || httpCount > 0;
    const museConnected =
      wsClients.some((c) => c.clientType === 'muse') || httpCount > 0;
    const webConnected = wsClients.some((c) => c.clientType === 'web');
    const connectionMode = wsCount > 0 ? 'ws' : httpCount > 0 ? 'heartbeat' : 'none';

    // Strict honesty: if there is NO live WebSocket and NO fresh heartbeat (<65s), status MUST be 'offline'!
    const effectiveStatus = isConnected
      ? r.status === 'waiting'
        ? 'waiting'
        : 'active'
      : 'offline';

    const activeClients = [
      ...wsClients.map((c) => ({
        type: c.clientType,
        label: `${c.clientLabel} (WS)`,
        connectedAt: c.connectedAt,
        lastSeenAt: c.lastSeenAt,
      })),
      ...freshHttp.map((s) => ({
        type: s.client_type,
        label: `${s.client_label} (HB)`,
        connectedAt: s.connected_at,
        lastSeenAt: s.last_seen_at,
      })),
    ];

    const untilMs = r.action_until ? new Date(r.action_until).getTime() : 0;
    const leaseExpired = r.action_source === 'ai' && untilMs > 0 && untilMs < Date.now();
    const effectiveActivity = leaseExpired ? 'auto' : r.activity || 'auto';
    const effectiveThought = leaseExpired ? '' : r.thought || '';
    const effectiveSource =
      leaseExpired || effectiveActivity === 'auto' ? 'auto' : r.action_source || 'manual';

    return {
      username: r.username,
      name: r.name,
      role: r.role,
      title: r.title,
      avatarUrl: r.avatar_url || '',
      status: effectiveStatus,
      activity: effectiveActivity,
      thought: effectiveThought,
      actionSource: effectiveSource,
      actionUntil: !leaseExpired && r.action_until ? r.action_until : null,
      currentTask: r.current_task,
      lastCompleted: r.last_completed,
      deskNote: r.desk_note,
      lastActiveAt: r.last_active_at,
      museConnected,
      webConnected,
      isConnected,
      connectionMode,
      activeConnectionCount: activeClients.length,
      activeClients,
    };
  });
}

export function getTasksSnapshot() {
  const tasks = db.prepare(`
    SELECT * FROM tasks
    ORDER BY position ASC, updated_at DESC, id DESC
  `).all();

  const timelines = db.prepare(`
    SELECT * FROM task_timeline
    ORDER BY created_at DESC, id DESC
  `).all();

  const byTask = new Map();
  for (const ev of timelines) {
    if (!byTask.has(ev.task_id)) byTask.set(ev.task_id, []);
    byTask.get(ev.task_id).push({
      id: ev.id,
      taskId: ev.task_id,
      actor: ev.actor,
      action: ev.action,
      createdAt: ev.created_at,
    });
  }

  return tasks.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    owner: t.owner,
    category: t.category,
    priority: t.priority || 'sedang',
    columnStatus: t.column_status,
    dueDate: t.due_date,
    resultSummary: t.result_summary,
    position: t.position,
    createdAt: t.created_at,
    updatedAt: t.updated_at,
    timeline: byTask.get(t.id) || [],
  }));
}

export function getActivitySnapshot(limit = 60) {
  const rows = db.prepare(`
    SELECT * FROM activity_feed
    ORDER BY created_at DESC, id DESC
    LIMIT ?
  `).all(limit);
  return rows.map((r) => ({
    id: r.id,
    actor: r.actor,
    actorRole: r.actor_role,
    message: r.message,
    eventType: r.event_type,
    createdAt: r.created_at,
  }));
}

export function getFinanceSnapshot() {
  const f = db.prepare('SELECT * FROM finance WHERE id = 1').get();
  return {
    balance: f.balance,
    currency: f.currency,
    completedToday: f.completed_today,
    pendingReview: f.pending_review,
    totalPaid: f.total_paid,
    updatedAt: f.updated_at,
  };
}

export function getServerStatusSnapshot() {
  const s = db.prepare('SELECT * FROM server_status WHERE id = 1').get();
  return {
    name: s.name,
    isOnline: Boolean(s.is_online),
    pid: s.pid,
    lastHeartbeat: s.last_heartbeat,
    note: s.note,
  };
}

export function getFullState(liveSocketCounts = {}) {
  return {
    profiles: getProfilesSnapshot(liveSocketCounts),
    avatars: getAllAvatarsMap(),
    tasks: getTasksSnapshot(),
    activities: getActivitySnapshot(),
    finance: getFinanceSnapshot(),
    serverStatus: getServerStatusSnapshot(),
    serverTime: nowIso(),
  };
}

export const IDLE_TASK_REGEX =
  /^\s*$|menunggu|standby|idle|kosong|belum ada|santai|istirahat|rehat|rest\s*phase|tidak ada tugas|waiting/i;

export function updateAgentProfile(
  username,
  patch = {},
  { fromHeartbeat = false, fromAi = false } = {}
) {
  const existing = db.prepare('SELECT * FROM agent_profiles WHERE username = ?').get(username);
  if (!existing) return null;

  const status = patch.status ?? existing.status;
  const currentTask = patch.currentTask ?? existing.current_task;
  const lastCompleted = patch.lastCompleted ?? existing.last_completed;
  const deskNote = patch.deskNote ?? existing.desk_note;
  const lastActiveAt = patch.lastActiveAt ?? nowIso();

  const existingAct = existing.activity || 'auto';
  const existingSource = existing.action_source || 'auto';
  const existingUntilMs = existing.action_until ? new Date(existing.action_until).getTime() : 0;
  const aiLeaseActive = existingSource === 'ai' && existingUntilMs > Date.now();
  const isIdle = status === 'waiting' || IDLE_TASK_REGEX.test(currentTask || '');

  let activity = patch.activity ?? existingAct;
  let thought = patch.thought !== undefined ? String(patch.thought).trim().slice(0, 140) : existing.thought || '';
  let actionSource = existingSource;
  let actionUntil = existing.action_until || null;

  if (fromAi) {
    activity = patch.activity ?? existingAct;
    if (activity === 'auto') {
      actionSource = 'auto';
      actionUntil = null;
      if (patch.thought === undefined) thought = '';
    } else {
      actionSource = 'ai';
      const mins = Math.max(1, Math.min(120, Number(patch.durationMinutes) || 20));
      actionUntil = new Date(Date.now() + mins * 60_000).toISOString();
    }
  } else if (fromHeartbeat) {
    if (aiLeaseActive) {
      activity = existingAct;
      thought = existing.thought || '';
      actionSource = 'ai';
    } else if (patch.activity === 'working') {
      activity = existingAct === 'working' ? 'auto' : existingAct;
      if (activity === 'auto') actionSource = 'auto';
    } else if (patch.activity === 'auto' || patch.activity === undefined) {
      activity = existingAct === 'working' && (isIdle || patch.activity === 'auto') ? 'auto' : existingAct;
      if (activity === 'auto') actionSource = 'auto';
    } else {
      activity = patch.activity;
      actionSource = 'ai';
      actionUntil = new Date(Date.now() + 20 * 60_000).toISOString();
    }
  } else if (patch.activity !== undefined) {
    actionSource = patch.activity === 'auto' ? 'auto' : 'manual';
    actionUntil = null;
    if (patch.activity === 'auto' && patch.thought === undefined) {
      thought = '';
    }
  }

  db.prepare(`
    UPDATE agent_profiles
    SET status = ?, activity = ?, thought = ?, action_source = ?, action_until = ?, current_task = ?, last_completed = ?, desk_note = ?, last_active_at = ?
    WHERE username = ?
  `).run(status, activity, thought, actionSource, actionUntil, currentTask, lastCompleted, deskNote, lastActiveAt, username);

  return true;
}

export function regenerateMuseToken(username) {
  const newToken = generateMuseSecret(username);
  db.prepare('UPDATE users SET muse_token = ? WHERE username = ?').run(newToken, username);
  return newToken;
}

export function updateUserPassword(username, newPassword) {
  const nextHash = hashPassword(newPassword);
  db.prepare('UPDATE users SET password_hash = ?, password_changed = 1 WHERE username = ?').run(
    nextHash,
    username
  );
}

export function getAccountsSecurityInfo() {
  const rows = db.prepare(`
    SELECT username, name, role, title, password_changed
    FROM users
    ORDER BY CASE username WHEN 'kristo' THEN 1 WHEN 'priz' THEN 2 WHEN 'zutta' THEN 3 ELSE 4 END
  `).all();
  return rows.map((r) => ({
    username: r.username,
    name: r.name,
    role: r.role,
    title: r.title,
    passwordChanged: Boolean(r.password_changed),
  }));
}

export function createPairingCode(username, createdBy = 'kristo', ttlMinutes = 15) {
  // Clean up expired or previous unused codes for this user so only 1 fresh code is active
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();
  db.prepare('DELETE FROM pairing_codes WHERE username = ? AND used_at IS NULL').run(username);
  db.prepare('DELETE FROM pairing_codes WHERE expires_at < ?').run(now.toISOString());

  let code = '';
  for (let i = 0; i < 10; i++) {
    code = String(crypto.randomInt(100000, 999999));
    const exists = db.prepare('SELECT 1 FROM pairing_codes WHERE code = ?').get(code);
    if (!exists) break;
  }

  db.prepare(`
    INSERT INTO pairing_codes (code, username, created_by, expires_at, used_at, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `).run(code, username, createdBy, expiresAt, now.toISOString());

  return { code, username, expiresAt, ttlMinutes };
}

export function redeemPairingCode(rawCode) {
  const clean = String(rawCode || '').replace(/\D/g, '');
  if (clean.length !== 6) return null;

  const row = db
    .prepare(`
      SELECT p.code, p.username, p.expires_at, p.used_at,
             u.name, u.role, u.title, u.muse_token, u.avatar_url
      FROM pairing_codes p
      JOIN users u ON u.username = p.username
      WHERE p.code = ?
    `)
    .get(clean);

  if (!row || row.used_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;

  db.prepare('UPDATE pairing_codes SET used_at = ? WHERE code = ?').run(nowIso(), clean);
  return row;
}

export function getActivePairingCodes() {
  const now = nowIso();
  const rows = db
    .prepare(`
      SELECT code, username, expires_at, created_at
      FROM pairing_codes
      WHERE used_at IS NULL AND expires_at > ?
      ORDER BY created_at DESC
    `)
    .all(now);
  return rows.map((r) => ({
    code: r.code,
    username: r.username,
    expiresAt: r.expires_at,
    createdAt: r.created_at,
  }));
}

export function getDiscordConfig() {
  const row = db.prepare('SELECT * FROM discord_config WHERE id = 1').get();
  if (!row) return null;
  return {
    enabled: Boolean(row.enabled),
    botToken: row.bot_token || '',
    channelId: row.channel_id || '',
    prizDiscordId: row.priz_discord_id || '',
    zuttaDiscordId: row.zutta_discord_id || '',
    updatedAt: row.updated_at,
  };
}

export function updateDiscordConfig(patch) {
  const cur = getDiscordConfig() || {
    enabled: false,
    botToken: '',
    channelId: '',
    prizDiscordId: '',
    zuttaDiscordId: '',
  };
  const nextEnabled = typeof patch.enabled === 'boolean' ? (patch.enabled ? 1 : 0) : cur.enabled ? 1 : 0;
  const nextToken =
    typeof patch.botToken === 'string' && patch.botToken.trim() !== ''
      ? patch.botToken.trim()
      : patch.clearBotToken
      ? ''
      : cur.botToken;
  const nextChannel = typeof patch.channelId === 'string' ? patch.channelId.trim() : cur.channelId;
  const nextPriz = typeof patch.prizDiscordId === 'string' ? patch.prizDiscordId.trim() : cur.prizDiscordId;
  const nextZutta = typeof patch.zuttaDiscordId === 'string' ? patch.zuttaDiscordId.trim() : cur.zuttaDiscordId;

  db.prepare(`
    UPDATE discord_config
    SET enabled = ?, bot_token = ?, channel_id = ?, priz_discord_id = ?, zutta_discord_id = ?, updated_at = ?
    WHERE id = 1
  `).run(nextEnabled, nextToken, nextChannel, nextPriz, nextZutta, nowIso());

  return getDiscordConfig();
}

export function getMuseTokensInfo() {
  const rows = db.prepare(`
    SELECT username, name, role, title, muse_token
    FROM users
    ORDER BY CASE username WHEN 'priz' THEN 1 WHEN 'zutta' THEN 2 WHEN 'rpgbot' THEN 3 WHEN 'kristo' THEN 4 ELSE 5 END
  `).all();
  return rows.map((r) => ({
    username: r.username,
    name: r.name,
    role: r.role,
    title: r.title,
    museToken: r.muse_token,
  }));
}

export function getAiBrainConfig({ includeSecret = false } = {}) {
  const row = db.prepare('SELECT * FROM ai_brain_config WHERE id = 1').get();
  if (!row) {
    return {
      enabled: true,
      baseUrl: 'http://100.110.54.0:20128/v1',
      hasApiKey: false,
      apiKeyMasked: '',
      ...(includeSecret ? { apiKey: '' } : {}),
      model: 'BOT_WA_Kristo',
      intervalSec: 60,
      lastTickAt: null,
      lastActor: '',
      lastModelUsed: '',
      lastError: '',
    };
  }
  const rawKey = row.api_key || '';
  return {
    enabled: Boolean(row.enabled),
    baseUrl: row.base_url || 'http://100.110.54.0:20128/v1',
    hasApiKey: Boolean(rawKey),
    apiKeyMasked: rawKey ? `${rawKey.slice(0, 10)}••••••${rawKey.slice(-4)}` : '',
    ...(includeSecret ? { apiKey: rawKey } : {}),
    model: row.model || 'BOT_WA_Kristo',
    intervalSec: Number(row.interval_sec) || 60,
    lastTickAt: row.last_tick_at || null,
    lastActor: row.last_actor || '',
    lastModelUsed: row.last_model_used || '',
    lastError: row.last_error || '',
  };
}

export function updateAiBrainConfig(patch = {}) {
  const cur = getAiBrainConfig({ includeSecret: true });
  const nextEnabled = typeof patch.enabled === 'boolean' ? (patch.enabled ? 1 : 0) : cur.enabled ? 1 : 0;
  const nextBaseUrl =
    typeof patch.baseUrl === 'string' && patch.baseUrl.trim()
      ? patch.baseUrl.trim().replace(/\/+$/, '')
      : cur.baseUrl;
  const nextApiKey =
    typeof patch.apiKey === 'string' && patch.apiKey.trim()
      ? patch.apiKey.trim()
      : patch.clearApiKey
      ? ''
      : cur.apiKey;
  const nextModel =
    typeof patch.model === 'string' && patch.model.trim() ? patch.model.trim() : cur.model;
  const nextInterval = Number.isFinite(Number(patch.intervalSec))
    ? Math.max(20, Math.min(600, Math.floor(Number(patch.intervalSec))))
    : cur.intervalSec;
  const nextLastTick = patch.lastTickAt !== undefined ? patch.lastTickAt : cur.lastTickAt;
  const nextLastActor = typeof patch.lastActor === 'string' ? patch.lastActor : cur.lastActor;
  const nextLastModel = typeof patch.lastModelUsed === 'string' ? patch.lastModelUsed : cur.lastModelUsed;
  const nextLastError = typeof patch.lastError === 'string' ? patch.lastError : cur.lastError;

  db.prepare(`
    UPDATE ai_brain_config
    SET enabled = ?, base_url = ?, api_key = ?, model = ?, interval_sec = ?, last_tick_at = ?, last_actor = ?, last_model_used = ?, last_error = ?, updated_at = ?
    WHERE id = 1
  `).run(
    nextEnabled,
    nextBaseUrl,
    nextApiKey,
    nextModel,
    nextInterval,
    nextLastTick,
    nextLastActor,
    nextLastModel,
    nextLastError,
    nowIso()
  );
  return getAiBrainConfig();
}

initSchema();
seedIfEmpty();

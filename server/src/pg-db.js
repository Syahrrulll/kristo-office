import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import pg from 'pg';

export const HEARTBEAT_TTL_MS = 65_000; // 65s honest presence TTL

let cachedSql = null;
let cachedPool = null;
function getSql() {
  if (cachedSql) return cachedSql;
  const conn =
    process.env.SUPABASE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL;
  if (!conn) {
    throw new Error('DATABASE_URL belum dikonfigurasi pada environment Vercel.');
  }

  const isNeonHttp = /\.neon\.tech/i.test(conn) && process.env.USE_PG_POOL !== '1';
  if (isNeonHttp) {
    cachedSql = neon(conn);
    return cachedSql;
  }

  // Universal Postgres TCP Pool adapter (supports Supabase, Aiven, Railway, Render, self-hosted Postgres)
  const isLocal = /localhost|127\.0\.0\.1/i.test(conn);
  cachedPool = new pg.Pool({
    connectionString: conn,
    max: 3,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });

  cachedSql = async (strings, ...values) => {
    let text = '';
    for (let i = 0; i < strings.length; i++) {
      text += strings[i];
      if (i < values.length) text += `$${i + 1}`;
    }
    const result = await cachedPool.query(text, values);
    return result.rows;
  };
  return cachedSql;
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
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

function toIso(val) {
  if (!val) return nowIso();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

let initPromise = null;

export async function ensureDbReady() {
  if (!initPromise) {
    initPromise = initAndSeed().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function initAndSeed() {
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      muse_token TEXT UNIQUE NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      avatar_data TEXT NOT NULL DEFAULT '',
      password_changed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
      client_type TEXT NOT NULL DEFAULT 'web',
      client_label TEXT NOT NULL DEFAULT 'Web Browser',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS agent_profiles (
      username TEXT PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'offline',
      activity TEXT NOT NULL DEFAULT 'auto',
      current_task TEXT NOT NULL DEFAULT '',
      last_completed TEXT NOT NULL DEFAULT '',
      desk_note TEXT NOT NULL DEFAULT '',
      last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE agent_profiles
    ADD COLUMN IF NOT EXISTS activity TEXT NOT NULL DEFAULT 'auto'
  `;

  await sql`
    ALTER TABLE agent_profiles
    ADD COLUMN IF NOT EXISTS thought TEXT NOT NULL DEFAULT ''
  `;

  await sql`
    ALTER TABLE agent_profiles
    ADD COLUMN IF NOT EXISTS action_source TEXT NOT NULL DEFAULT 'auto'
  `;

  await sql`
    ALTER TABLE agent_profiles
    ADD COLUMN IF NOT EXISTS action_until TIMESTAMPTZ
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      owner TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'proyek-baru',
      priority TEXT NOT NULL DEFAULT 'sedang',
      column_status TEXT NOT NULL DEFAULT 'antrean',
      due_date TEXT NOT NULL DEFAULT '',
      result_summary TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS task_timeline (
      id SERIAL PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS activity_feed (
      id SERIAL PRIMARY KEY,
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL DEFAULT 'system',
      message TEXT NOT NULL,
      event_type TEXT NOT NULL DEFAULT 'work',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS agent_messages (
      id SERIAL PRIMARY KEY,
      to_agent TEXT NOT NULL,
      sender TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      read_at TIMESTAMPTZ,
      read_by TEXT NOT NULL DEFAULT '',
      replied_to INTEGER
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_agent_messages_to_created ON agent_messages (to_agent, created_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_agent_messages_sender_created ON agent_messages (sender, created_at DESC)`;

  await sql`
    CREATE TABLE IF NOT EXISTS finance (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      balance DOUBLE PRECISION NOT NULL DEFAULT 0.04,
      currency TEXT NOT NULL DEFAULT 'USD',
      completed_today INTEGER NOT NULL DEFAULT 0,
      pending_review INTEGER NOT NULL DEFAULT 0,
      total_paid DOUBLE PRECISION NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS server_status (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT 'Server Downloader',
      is_online BOOLEAN NOT NULL DEFAULT TRUE,
      pid INTEGER NOT NULL DEFAULT 14892,
      last_heartbeat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      note TEXT NOT NULL DEFAULT 'Worker aktif · antrean stabil'
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS pairing_codes (
      code TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
      created_by TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS ai_brain_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      base_url TEXT NOT NULL DEFAULT 'http://100.110.54.0:20128/v1',
      api_key TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT 'BOT_WA_Kristo',
      interval_sec INTEGER NOT NULL DEFAULT 60,
      last_tick_at TIMESTAMPTZ,
      last_actor TEXT NOT NULL DEFAULT '',
      last_model_used TEXT NOT NULL DEFAULT '',
      last_error TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    INSERT INTO ai_brain_config (id, enabled, base_url, api_key, model, interval_sec, updated_at)
    VALUES (1, TRUE, 'http://100.110.54.0:20128/v1', '', 'BOT_WA_Kristo', 60, NOW())
    ON CONFLICT (id) DO NOTHING
  `;

  // Ensure 3rd character (XIlotlle · 9Router) always exists on both fresh and existing DBs
  const rpgPass = process.env.RPGBOT_PASSWORD || 'rpgbot123';
  await sql`
    INSERT INTO users (username, name, role, title, password_hash, muse_token, password_changed, created_at)
    VALUES ('rpgbot', 'XIlotlle', 'rpg', 'AI · 9Router', ${hashPassword(rpgPass)}, ${generateMuseSecret('rpgbot')}, FALSE, NOW())
    ON CONFLICT (username) DO UPDATE
      SET name = CASE WHEN users.name = 'Bot RPG' THEN 'XIlotlle' ELSE users.name END,
          title = CASE WHEN users.title = 'AI Guild · 9Router' THEN 'AI · 9Router' ELSE users.title END
  `;

  await sql`
    INSERT INTO agent_profiles (username, status, activity, thought, action_source, current_task, last_completed, desk_note, last_active_at)
    VALUES (
      'rpgbot',
      'offline',
      'gaming',
      '',
      'auto',
      'Nongkrong di Gaming Pod & keliling kantor',
      'Setup koneksi 9Router (BOT_WA_Kristo)',
      'XIlotlle (9Router Tailscale 100.110.54.0:20128). Jalankan npm run ai:brain di laptop/viperwin agar hidup 24/7!',
      NOW()
    )
    ON CONFLICT (username) DO NOTHING
  `;

  // Ensure the 8 expanded team agents exist on both fresh and existing DBs
  const extraAgents = [
    { username: 'sinsuke', name: 'Sinsuke', title: 'Penulis Naskah', task: 'Menulis naskah konten & skrip harian' },
    { username: 'kachina', name: 'Kachina', title: 'Desainer Thumbnail', task: 'Mendesain thumbnail & visual menarik' },
    { username: 'astrez', name: 'Astrez', title: 'Penjaga Tunnel & Server', task: 'Memantau tunnel, server & uptime 24/7' },
    { username: 'morry', name: 'Morry', title: 'Pengelola Aset', task: 'Mengelola aset visual, file & arsip proyek' },
    { username: 'kenzaki', name: 'Kenzaki', title: 'Riset AI & Skill', task: 'Riset AI terbaru, skill & peluang otomasi' },
    { username: 'admin_sosmed', name: 'Amane', title: 'Admin Sosmed', task: 'Menyiapkan konten & jadwal sosmed (tanpa posting)' },
    { username: 'pencari_desain', name: 'Sayu', title: 'Pencari Desain', task: 'Mencari referensi desain, tren & inspirasi UI' },
    { username: 'teknisi_kantor', name: 'Sumire', title: 'Teknisi Kantor', task: 'Pemeliharaan sistem & perbaikan teknis kantor' },
  ];

  for (const ag of extraAgents) {
    const defaultPw = process.env[`${ag.username.toUpperCase()}_PASSWORD`] || `${ag.username}123`;
    await sql`
      INSERT INTO users (username, name, role, title, password_hash, muse_token, password_changed, created_at)
      VALUES (${ag.username}, ${ag.name}, 'karyawan', ${ag.title}, ${hashPassword(defaultPw)}, ${generateMuseSecret(ag.username)}, FALSE, NOW())
      ON CONFLICT (username) DO UPDATE SET name = EXCLUDED.name
      WHERE users.name IN ('Admin Sosmed', 'Pencari Desain', 'Teknisi Kantor')
    `;
    await sql`
      INSERT INTO agent_profiles (username, status, activity, thought, action_source, current_task, last_completed, desk_note, last_active_at)
      VALUES (${ag.username}, 'offline', 'auto', '', 'auto', ${ag.task}, 'Bergabung di tim Kristo Office', ${`Agen ${ag.name} (${ag.title}). Hubungkan heartbeat 30 detik dengan X-Muse-Token untuk tampil LIVE.`}, NOW())
      ON CONFLICT (username) DO NOTHING
    `;
  }

  const [{ count }] = await sql`SELECT COUNT(*)::int AS count FROM users WHERE username IN ('kristo', 'priz', 'zutta')`;
  if (count >= 3) return;

  const now = new Date();
  const minsAgo = (m) => new Date(now.getTime() - m * 60_000).toISOString();

  const kristoPass = process.env.KRISTO_PASSWORD || 'kristo123';
  const prizPass = process.env.PRIZ_PASSWORD || 'priz123';
  const zuttaPass = process.env.ZUTTA_PASSWORD || 'zutta123';

  await sql`
    INSERT INTO users (username, name, role, title, password_hash, muse_token, password_changed, created_at)
    VALUES
      ('kristo', 'Kristo', 'owner', 'Pemilik · Monitor', ${hashPassword(kristoPass)}, ${generateMuseSecret('kristo')}, ${Boolean(process.env.KRISTO_PASSWORD)}, ${minsAgo(240)}),
      ('priz', 'Priz', 'bos', 'Bos', ${hashPassword(prizPass)}, ${generateMuseSecret('priz')}, ${Boolean(process.env.PRIZ_PASSWORD)}, ${minsAgo(240)}),
      ('zutta', 'Zutta', 'karyawan', 'Karyawan', ${hashPassword(zuttaPass)}, ${generateMuseSecret('zutta')}, ${Boolean(process.env.ZUTTA_PASSWORD)}, ${minsAgo(240)})
    ON CONFLICT (username) DO NOTHING
  `;

  await sql`
    INSERT INTO agent_profiles (username, status, current_task, last_completed, desk_note, last_active_at)
    VALUES
      ('priz', 'offline', 'Memantau prioritas & arah kerja tim', 'Menyepakati desain final Kristo Office di #diskusi', 'Prioritas minggu ini: selesaikan landing page klien & optimalkan antrean PR.SOCIAL.', ${minsAgo(18)}),
      ('zutta', 'offline', 'Menunggu tugas berikutnya', 'Menyelesaikan riset JumpTask', 'Siap menerima instruksi eksekusi dari Priz. Laporan rutin per 30 menit.', ${minsAgo(7)})
    ON CONFLICT (username) DO NOTHING
  `;

  const seedTasks = [
    {
      title: 'Redesign hero & pricing landing page klien',
      description: 'Terapkan aksen ungu konsisten dengan efek kaca frosted serta optimalkan tampilan mobile.',
      owner: 'zutta',
      category: 'jasa-web',
      priority: 'tinggi',
      column_status: 'antrean',
      due_date: '07 Des 2026',
      result_summary: '',
      position: 1,
      timeline: [{ actor: 'Priz', action: 'Membuat tugas & menetapkan prioritas jasa web', at: minsAgo(95) }],
    },
    {
      title: 'Audit kampanye micro-task PR.SOCIAL batch #14',
      description: 'Periksa daftar campaign aktif dengan rasio approval tertinggi dan filter akun bermasalah.',
      owner: 'priz',
      category: 'pr-social',
      priority: 'sedang',
      column_status: 'antrean',
      due_date: '07 Des 2026',
      result_summary: '',
      position: 2,
      timeline: [{ actor: 'Priz', action: 'Menambahkan ke antrean tinjauan PR.SOCIAL', at: minsAgo(70) }],
    },
    {
      title: 'Rancangan modul bot laporan otomatis Discord',
      description: 'Hubungkan webhook Discord #diskusi agar setiap kartu selesai langsung ter-log ke kantor.',
      owner: 'priz',
      category: 'proyek-baru',
      priority: 'rendah',
      column_status: 'antrean',
      due_date: '09 Des 2026',
      result_summary: '',
      position: 3,
      timeline: [{ actor: 'Priz', action: 'Mencatat ide proyek baru untuk otomasi', at: minsAgo(55) }],
    },
    {
      title: 'Eksekusi antrean engagement PR.SOCIAL harian',
      description: 'Jalankan 25 target harian terverifikasi dan catat bukti tangkapan layar ke folder laporan.',
      owner: 'zutta',
      category: 'pr-social',
      priority: 'sedang',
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
      priority: 'tinggi',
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
      priority: 'rendah',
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
      priority: 'tinggi',
      column_status: 'selesai',
      due_date: '06 Des 2026',
      result_summary: 'Disepakati final di #diskusi; siap dibangun oleh Kristo.',
      position: 2,
      timeline: [{ actor: 'Priz', action: 'Mengunci dokumen instruksi desain final', at: minsAgo(62) }],
    },
  ];

  for (const t of seedTasks) {
    const [inserted] = await sql`
      INSERT INTO tasks (title, description, owner, category, priority, column_status, due_date, result_summary, position, created_at, updated_at)
      VALUES (${t.title}, ${t.description}, ${t.owner}, ${t.category}, ${t.priority}, ${t.column_status}, ${t.due_date}, ${t.result_summary}, ${t.position}, ${minsAgo(120)}, ${minsAgo(15)})
      RETURNING id
    `;
    for (const ev of t.timeline) {
      await sql`
        INSERT INTO task_timeline (task_id, actor, action, created_at)
        VALUES (${inserted.id}, ${ev.actor}, ${ev.action}, ${ev.at})
      `;
    }
  }

  const seedFeed = [
    { actor: 'Server', role: 'system', msg: 'Server downloader aktif di PID 14892', type: 'system', at: minsAgo(125) },
    { actor: 'Priz', role: 'bos', msg: 'menyetujui brief desain akhir Kristo Office di #diskusi', type: 'task', at: minsAgo(62) },
    { actor: 'Zutta', role: 'karyawan', msg: 'memulai slicing halaman portofolio jasa web Studio', type: 'task', at: minsAgo(48) },
    { actor: 'Zutta', role: 'karyawan', msg: 'melaporkan progres PR.SOCIAL batch harian (17/25)', type: 'task', at: minsAgo(34) },
    { actor: 'Zutta', role: 'karyawan', msg: 'menyelesaikan riset JumpTask', type: 'task', at: minsAgo(16) },
    { actor: 'Priz', role: 'bos', msg: 'memperbarui prioritas antrean minggu ini', type: 'note', at: minsAgo(9) },
  ];

  for (const item of seedFeed) {
    await sql`
      INSERT INTO activity_feed (actor, actor_role, message, event_type, created_at)
      VALUES (${item.actor}, ${item.role}, ${item.msg}, ${item.type}, ${item.at})
    `;
  }

  await sql`
    INSERT INTO finance (id, balance, currency, completed_today, pending_review, total_paid, updated_at)
    VALUES (1, 0.04, 'USD', 0, 0, 0, ${minsAgo(10)})
    ON CONFLICT (id) DO NOTHING
  `;

  await sql`
    INSERT INTO server_status (id, name, is_online, pid, last_heartbeat, note)
    VALUES (1, 'Server Downloader', TRUE, 14892, ${minsAgo(1)}, 'Worker aktif · antrean stabil')
    ON CONFLICT (id) DO NOTHING
  `;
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

export async function getUserByUsername(username) {
  const sql = getSql();
  const [row] = await sql`SELECT * FROM users WHERE username = ${String(username || '').toLowerCase()} LIMIT 1`;
  return row || null;
}

export async function getUserByMuseToken(museToken) {
  const sql = getSql();
  const [row] = await sql`SELECT * FROM users WHERE muse_token = ${museToken} LIMIT 1`;
  return row || null;
}

export async function getUserAvatarData(username) {
  const sql = getSql();
  const [row] = await sql`SELECT avatar_data FROM users WHERE username = ${String(username || '').toLowerCase()} LIMIT 1`;
  return row?.avatar_data || '';
}

export async function updateUserAvatar(username, avatarUrl, avatarData = '') {
  const sql = getSql();
  await sql`
    UPDATE users
    SET avatar_url = ${avatarUrl || ''}, avatar_data = ${avatarData || ''}
    WHERE username = ${username}
  `;
}

export async function createSession(username, clientType = 'web', clientLabel = 'Web Browser') {
  const sql = getSql();
  const token = generateToken(clientType === 'muse' ? 'msess' : 'wsess');
  const now = nowIso();
  await sql`
    INSERT INTO sessions (token, username, client_type, client_label, is_active, connected_at, last_seen_at)
    VALUES (${token}, ${username}, ${clientType}, ${clientLabel}, TRUE, ${now}, ${now})
  `;
  return { token, username, clientType, clientLabel, connectedAt: now, lastSeenAt: now };
}

export async function getSessionWithUser(token) {
  if (!token) return null;
  const sql = getSql();
  const [row] = await sql`
    SELECT s.token, s.username, s.client_type, s.client_label, s.is_active, s.connected_at, s.last_seen_at,
           u.name, u.role, u.title, u.muse_token, u.avatar_url
    FROM sessions s
    JOIN users u ON u.username = s.username
    WHERE s.token = ${token} AND s.is_active = TRUE
    LIMIT 1
  `;
  return row || null;
}

export async function touchSession(token) {
  const sql = getSql();
  await sql`UPDATE sessions SET last_seen_at = ${nowIso()} WHERE token = ${token}`;
}

export async function markSessionOfflineSoft(token) {
  // Keep is_active = TRUE so F5 page refresh doesn't log the user out,
  // while immediately marking presence offline until the next heartbeat!
  const sql = getSql();
  const [row] = await sql`SELECT username, client_type, client_label FROM sessions WHERE token = ${token} LIMIT 1`;
  if (!row) return null;
  await sql`UPDATE sessions SET last_seen_at = '1970-01-01T00:00:00.000Z' WHERE token = ${token}`;
  return row;
}

export async function deactivateSession(token) {
  const sql = getSql();
  const [row] = await sql`SELECT username, client_type, client_label FROM sessions WHERE token = ${token} LIMIT 1`;
  if (!row) return null;
  await sql`UPDATE sessions SET is_active = FALSE, last_seen_at = ${nowIso()} WHERE token = ${token}`;
  return row;
}

export async function deactivateAllMuseSessions(username) {
  const sql = getSql();
  await sql`
    UPDATE sessions
    SET is_active = FALSE, last_seen_at = ${nowIso()}
    WHERE username = ${username} AND client_type = 'muse' AND is_active = TRUE
  `;
}

export async function getActiveFreshSessionsForUser(username) {
  const sql = getSql();
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString();
  return sql`
    SELECT client_type, client_label, connected_at, last_seen_at, token
    FROM sessions
    WHERE username = ${username} AND is_active = TRUE AND last_seen_at >= ${cutoff}
    ORDER BY last_seen_at DESC
  `;
}

export async function findActiveMuseSession(username) {
  const sql = getSql();
  const [row] = await sql`
    SELECT token, client_type, client_label, connected_at, last_seen_at
    FROM sessions
    WHERE username = ${username} AND client_type = 'muse' AND is_active = TRUE
    ORDER BY last_seen_at DESC
    LIMIT 1
  `;
  return row || null;
}

export async function addActivity(actor, actorRole, message, eventType = 'work') {
  const sql = getSql();
  const createdAt = nowIso();

  // Strongly deduplicate repetitive connection/system entries within 30 minutes
  if (eventType === 'connection' || eventType === 'system' || eventType === 'muse') {
    const windowCutoff = new Date(Date.now() - 30 * 60_000).toISOString();
    const [dup] = await sql`
      SELECT id FROM activity_feed
      WHERE actor = ${actor} AND message = ${message} AND created_at >= ${windowCutoff}
      ORDER BY id DESC
      LIMIT 1
    `;
    if (dup) {
      await sql`
        UPDATE activity_feed
        SET created_at = ${createdAt}, event_type = ${eventType}
        WHERE id = ${dup.id}
      `;
      return { id: dup.id, actor, actorRole, message, eventType, createdAt };
    }
  }

  const [inserted] = await sql`
    INSERT INTO activity_feed (actor, actor_role, message, event_type, created_at)
    VALUES (${actor}, ${actorRole}, ${message}, ${eventType}, ${createdAt})
    RETURNING id
  `;

  return {
    id: inserted.id,
    actor,
    actorRole,
    message,
    eventType,
    createdAt,
  };
}

export const IDLE_TASK_REGEX =
  /^\s*$|menunggu|standby|idle|kosong|belum ada|santai|istirahat|rehat|rest\s*phase|tidak ada tugas|waiting/i;

export async function updateAgentProfile(
  username,
  patch = {},
  { fromHeartbeat = false, fromAi = false } = {}
) {
  const sql = getSql();
  const [existing] = await sql`SELECT * FROM agent_profiles WHERE username = ${username} LIMIT 1`;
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
  let actionUntil = existing.action_until ? toIso(existing.action_until) : null;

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
      // Preserve the AI's own self-chosen room & thought while its lease is active!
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
    // Manual override from dashboard UI
    actionSource = patch.activity === 'auto' ? 'auto' : 'manual';
    actionUntil = null;
    if (patch.activity === 'auto' && patch.thought === undefined) {
      thought = '';
    }
  }

  await sql`
    UPDATE agent_profiles
    SET status = ${status},
        activity = ${activity},
        thought = ${thought},
        action_source = ${actionSource},
        action_until = ${actionUntil},
        current_task = ${currentTask},
        last_completed = ${lastCompleted},
        desk_note = ${deskNote},
        last_active_at = ${lastActiveAt}
    WHERE username = ${username}
  `;
  return true;
}

export async function getProfilesSnapshot() {
  const sql = getSql();
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString();

  const [rows, freshSessions] = await Promise.all([
    sql`
      SELECT u.username, u.name, u.role, u.title, u.avatar_url,
             p.status, p.activity, p.thought, p.action_source, p.action_until,
             p.current_task, p.last_completed, p.desk_note, p.last_active_at
      FROM agent_profiles p
      JOIN users u ON u.username = p.username
      ORDER BY CASE u.username
        WHEN 'priz' THEN 1
        WHEN 'zutta' THEN 2
        WHEN 'rpgbot' THEN 3
        WHEN 'sinsuke' THEN 4
        WHEN 'kachina' THEN 5
        WHEN 'astrez' THEN 6
        WHEN 'morry' THEN 7
        WHEN 'kenzaki' THEN 8
        WHEN 'admin_sosmed' THEN 9
        WHEN 'pencari_desain' THEN 10
        WHEN 'teknisi_kantor' THEN 11
        ELSE 99 END
    `,
    sql`
      SELECT username, client_type, client_label, connected_at, last_seen_at, token
      FROM sessions
      WHERE is_active = TRUE AND last_seen_at >= ${cutoff}
      ORDER BY last_seen_at DESC
    `,
  ]);

  const byUser = new Map();
  for (const s of freshSessions) {
    if (!byUser.has(s.username)) byUser.set(s.username, []);
    byUser.get(s.username).push(s);
  }

  return rows.map((r) => {
    const active = byUser.get(r.username) || [];
    const isConnected = active.length > 0;
    const museConnected = active.some((s) => s.client_type === 'muse');
    const webConnected = active.some((s) => s.client_type === 'web');
    const connectionMode = isConnected ? 'heartbeat' : 'none';

    const effectiveStatus = isConnected
      ? r.status === 'waiting'
        ? 'waiting'
        : 'active'
      : 'offline';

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
      actionUntil: !leaseExpired && r.action_until ? toIso(r.action_until) : null,
      currentTask: r.current_task,
      lastCompleted: r.last_completed,
      deskNote: r.desk_note,
      lastActiveAt: toIso(r.last_active_at),
      museConnected,
      webConnected,
      isConnected,
      connectionMode,
      activeConnectionCount: active.length,
      activeClients: active.map((s) => ({
        type: s.client_type,
        label: `${s.client_label} (HB)`,
        connectedAt: toIso(s.connected_at),
        lastSeenAt: toIso(s.last_seen_at),
      })),
    };
  });
}

export async function getAllAvatarsMap() {
  const sql = getSql();
  const rows = await sql`SELECT username, avatar_url FROM users`;
  const map = {};
  for (const r of rows) map[r.username] = r.avatar_url || '';
  return map;
}

export async function getPreviewSnapshot() {
  const [profiles, avatars] = await Promise.all([getProfilesSnapshot(), getAllAvatarsMap()]);
  return {
    profiles: profiles.map((p) => ({
      username: p.username,
      name: p.name,
      role: p.role,
      title: p.title,
      avatarUrl: p.avatarUrl,
      status: p.status,
      activity: p.activity || 'auto',
      thought: p.thought || '',
      actionSource: p.actionSource || 'auto',
      actionUntil: p.actionUntil || null,
      currentTask: p.isConnected ? p.currentTask : 'Belum terhubung',
      lastActiveAt: p.lastActiveAt,
      museConnected: p.museConnected,
      webConnected: p.webConnected,
      isConnected: p.isConnected,
      connectionMode: p.connectionMode,
    })),
    avatars,
    serverTime: nowIso(),
  };
}

let fullStateCache = null;
let fullStateCacheAt = 0;
let fullStateInFlight = null;
const FULL_STATE_CACHE_TTL_MS = 4_000;

export function invalidateStateCache() {
  fullStateCache = null;
  fullStateCacheAt = 0;
}

export async function getFullState({ fresh = false } = {}) {
  const now = Date.now();
  if (!fresh && fullStateCache && now - fullStateCacheAt < FULL_STATE_CACHE_TTL_MS) {
    return fullStateCache;
  }
  if (!fresh && fullStateInFlight) {
    return fullStateInFlight;
  }

  const run = (async () => {
    const sql = getSql();
    const [profiles, avatars, tasksRows, timelineRows, feedRows, [fin], [srv]] = await Promise.all([
      getProfilesSnapshot(),
      getAllAvatarsMap(),
      sql`SELECT * FROM tasks ORDER BY position ASC, updated_at DESC, id DESC`,
      sql`SELECT * FROM task_timeline ORDER BY created_at DESC, id DESC`,
      sql`SELECT * FROM activity_feed ORDER BY created_at DESC, id DESC LIMIT 60`,
      sql`SELECT * FROM finance WHERE id = 1 LIMIT 1`,
      sql`SELECT * FROM server_status WHERE id = 1 LIMIT 1`,
    ]);

    const byTask = new Map();
    for (const ev of timelineRows) {
      if (!byTask.has(ev.task_id)) byTask.set(ev.task_id, []);
      byTask.get(ev.task_id).push({
        id: ev.id,
        taskId: ev.task_id,
        actor: ev.actor,
        action: ev.action,
        createdAt: toIso(ev.created_at),
      });
    }

    const built = {
      profiles,
      avatars,
      tasks: tasksRows.map((t) => ({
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
        createdAt: toIso(t.created_at),
        updatedAt: toIso(t.updated_at),
        timeline: byTask.get(t.id) || [],
      })),
      activities: feedRows.map((r) => ({
        id: r.id,
        actor: r.actor,
        actorRole: r.actor_role,
        message: r.message,
        eventType: r.event_type,
        createdAt: toIso(r.created_at),
      })),
      finance: fin
        ? {
          balance: Number(fin.balance),
          currency: fin.currency,
          completedToday: Number(fin.completed_today),
          pendingReview: Number(fin.pending_review),
          totalPaid: Number(fin.total_paid),
          updatedAt: toIso(fin.updated_at),
        }
      : {
          balance: 0.04,
          currency: 'USD',
          completedToday: 0,
          pendingReview: 0,
          totalPaid: 0,
          updatedAt: nowIso(),
        },
    serverStatus: srv
      ? {
          name: srv.name,
          isOnline: Boolean(srv.is_online),
          pid: Number(srv.pid),
          lastHeartbeat: toIso(srv.last_heartbeat),
          note: srv.note,
        }
      : {
          name: 'Server Downloader',
          isOnline: true,
          pid: 14892,
          lastHeartbeat: nowIso(),
          note: 'Worker aktif · antrean stabil',
        },
      tunnel: null,
      discord: null,
      serverTime: nowIso(),
    };
    fullStateCache = built;
    fullStateCacheAt = Date.now();
    return built;
  })();

  fullStateInFlight = run;
  try {
    return await run;
  } finally {
    if (fullStateInFlight === run) fullStateInFlight = null;
  }
}

export async function getMuseTokensInfo() {
  const sql = getSql();
  const cutoff = new Date(Date.now() - HEARTBEAT_TTL_MS).toISOString();
  const [users, activeSessions] = await Promise.all([
    sql`
      SELECT username, name, role, title, muse_token
      FROM users
      ORDER BY CASE username
        WHEN 'priz' THEN 1
        WHEN 'zutta' THEN 2
        WHEN 'rpgbot' THEN 3
        WHEN 'sinsuke' THEN 4
        WHEN 'kachina' THEN 5
        WHEN 'astrez' THEN 6
        WHEN 'morry' THEN 7
        WHEN 'kenzaki' THEN 8
        WHEN 'admin_sosmed' THEN 9
        WHEN 'pencari_desain' THEN 10
        WHEN 'teknisi_kantor' THEN 11
        WHEN 'kristo' THEN 98
        ELSE 99 END
    `,
    sql`
      SELECT username, client_type, client_label, connected_at, last_seen_at
      FROM sessions
      WHERE is_active = TRUE AND last_seen_at >= ${cutoff}
      ORDER BY last_seen_at DESC
    `,
  ]);

  const byUser = new Map();
  for (const s of activeSessions) {
    if (!byUser.has(s.username)) byUser.set(s.username, []);
    byUser.get(s.username).push({
      clientType: s.client_type,
      clientLabel: s.client_label,
      connectedAt: toIso(s.connected_at),
      lastSeenAt: toIso(s.last_seen_at),
    });
  }

  return users.map((u) => ({
    username: u.username,
    name: u.name,
    role: u.role,
    title: u.title,
    museToken: u.muse_token,
    activeSessions: byUser.get(u.username) || [],
  }));
}

export async function regenerateMuseToken(username) {
  const sql = getSql();
  const newToken = generateMuseSecret(username);
  await sql`UPDATE users SET muse_token = ${newToken} WHERE username = ${username}`;
  return newToken;
}

export async function updateUserPassword(username, newPassword) {
  const sql = getSql();
  const nextHash = hashPassword(newPassword);
  await sql`UPDATE users SET password_hash = ${nextHash}, password_changed = TRUE WHERE username = ${username}`;
}

export async function getAccountsSecurityInfo() {
  const sql = getSql();
  const rows = await sql`
    SELECT username, name, role, title, password_changed
    FROM users
    ORDER BY CASE username WHEN 'kristo' THEN 1 WHEN 'priz' THEN 2 WHEN 'zutta' THEN 3 WHEN 'rpgbot' THEN 4 ELSE 5 END
  `;
  return rows.map((r) => ({
    username: r.username,
    name: r.name,
    role: r.role,
    title: r.title,
    passwordChanged: Boolean(r.password_changed),
  }));
}

export async function createPairingCode(username, createdBy = 'kristo', ttlMinutes = 15) {
  const sql = getSql();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();

  await sql`DELETE FROM pairing_codes WHERE username = ${username} AND used_at IS NULL`;
  await sql`DELETE FROM pairing_codes WHERE expires_at < ${now.toISOString()}`;

  let code = '';
  for (let i = 0; i < 10; i++) {
    code = String(crypto.randomInt(100000, 999999));
    const [exists] = await sql`SELECT 1 FROM pairing_codes WHERE code = ${code} LIMIT 1`;
    if (!exists) break;
  }

  await sql`
    INSERT INTO pairing_codes (code, username, created_by, expires_at, used_at, created_at)
    VALUES (${code}, ${username}, ${createdBy}, ${expiresAt}, NULL, ${now.toISOString()})
  `;

  return { code, username, expiresAt, ttlMinutes };
}

export async function redeemPairingCode(rawCode) {
  const clean = String(rawCode || '').replace(/\D/g, '');
  if (clean.length !== 6) return null;

  const sql = getSql();
  const [row] = await sql`
    SELECT p.code, p.username, p.expires_at, p.used_at,
           u.name, u.role, u.title, u.muse_token, u.avatar_url
    FROM pairing_codes p
    JOIN users u ON u.username = p.username
    WHERE p.code = ${clean}
    LIMIT 1
  `;

  if (!row || row.used_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;

  await sql`UPDATE pairing_codes SET used_at = ${nowIso()} WHERE code = ${clean}`;
  return row;
}

export async function getActivePairingCodes() {
  const sql = getSql();
  const now = nowIso();
  const rows = await sql`
    SELECT code, username, expires_at, created_at
    FROM pairing_codes
    WHERE used_at IS NULL AND expires_at > ${now}
    ORDER BY created_at DESC
  `;
  return rows.map((r) => ({
    code: r.code,
    username: r.username,
    expiresAt: toIso(r.expires_at),
    createdAt: toIso(r.created_at),
  }));
}

export async function createTaskRecord(data) {
  const sql = getSql();
  const [{ max_pos }] = await sql`
    SELECT COALESCE(MAX(position), 0)::int AS max_pos
    FROM tasks
    WHERE column_status = ${data.columnStatus}
  `;
  const [inserted] = await sql`
    INSERT INTO tasks (title, description, owner, category, priority, column_status, due_date, result_summary, position, created_at, updated_at)
    VALUES (${data.title}, ${data.description}, ${data.owner}, ${data.category}, ${data.priority}, ${data.columnStatus}, ${data.dueDate}, ${data.resultSummary}, ${max_pos + 1}, ${data.now}, ${data.now})
    RETURNING id
  `;
  return inserted.id;
}

export async function getTaskById(id) {
  const sql = getSql();
  const [row] = await sql`SELECT * FROM tasks WHERE id = ${id} LIMIT 1`;
  return row || null;
}

export async function updateTaskRecord(id, data) {
  const sql = getSql();
  await sql`
    UPDATE tasks
    SET title = ${data.title},
        description = ${data.description},
        owner = ${data.owner},
        category = ${data.category},
        priority = ${data.priority},
        column_status = ${data.columnStatus},
        due_date = ${data.dueDate},
        result_summary = ${data.resultSummary},
        updated_at = ${data.now}
    WHERE id = ${id}
  `;
}

export async function touchTaskUpdatedAt(id, now) {
  const sql = getSql();
  await sql`UPDATE tasks SET updated_at = ${now} WHERE id = ${id}`;
}

export async function addTaskTimelineRecord(taskId, actor, action, now) {
  const sql = getSql();
  await sql`
    INSERT INTO task_timeline (task_id, actor, action, created_at)
    VALUES (${taskId}, ${actor}, ${action}, ${now})
  `;
}

export async function deleteTaskRecord(id) {
  const sql = getSql();
  await sql`DELETE FROM tasks WHERE id = ${id}`;
}

export async function updateFinanceRecord(patch) {
  const sql = getSql();
  const [existing] = await sql`SELECT * FROM finance WHERE id = 1 LIMIT 1`;
  const nextBalance = Number.isFinite(Number(patch.balance)) ? Number(patch.balance) : Number(existing.balance);
  const nextCurrency = patch.currency === 'USD' || patch.currency === 'IDR' ? patch.currency : existing.currency;
  const nextCompleted = Number.isFinite(Number(patch.completedToday))
    ? Math.max(0, Math.floor(Number(patch.completedToday)))
    : Number(existing.completed_today);
  const nextPending = Number.isFinite(Number(patch.pendingReview))
    ? Math.max(0, Math.floor(Number(patch.pendingReview)))
    : Number(existing.pending_review);
  const nextPaid = Number.isFinite(Number(patch.totalPaid)) ? Number(patch.totalPaid) : Number(existing.total_paid);

  await sql`
    UPDATE finance
    SET balance = ${nextBalance},
        currency = ${nextCurrency},
        completed_today = ${nextCompleted},
        pending_review = ${nextPending},
        total_paid = ${nextPaid},
        updated_at = ${nowIso()}
    WHERE id = 1
  `;
}

export async function updateServerStatusRecord(patch) {
  const sql = getSql();
  const [existing] = await sql`SELECT * FROM server_status WHERE id = 1 LIMIT 1`;
  const nextOnline = typeof patch.isOnline === 'boolean' ? patch.isOnline : Boolean(existing.is_online);
  const nextPid = Number.isFinite(Number(patch.pid))
    ? Math.max(0, Math.floor(Number(patch.pid)))
    : Number(existing.pid);
  const nextNote = typeof patch.note === 'string' ? patch.note.trim() : existing.note;

  await sql`
    UPDATE server_status
    SET is_online = ${nextOnline},
        pid = ${nextPid},
        last_heartbeat = ${nowIso()},
        note = ${nextNote}
    WHERE id = 1
  `;

  return {
    changed: nextOnline !== Boolean(existing.is_online) || nextPid !== Number(existing.pid),
    nextOnline,
    nextPid,
  };
}

export async function getAiBrainConfig({ includeSecret = false } = {}) {
  const sql = getSql();
  const [row] = await sql`SELECT * FROM ai_brain_config WHERE id = 1 LIMIT 1`;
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
    lastTickAt: row.last_tick_at ? toIso(row.last_tick_at) : null,
    lastActor: row.last_actor || '',
    lastModelUsed: row.last_model_used || '',
    lastError: row.last_error || '',
  };
}

export async function updateAiBrainConfig(patch = {}) {
  const sql = getSql();
  const cur = await getAiBrainConfig({ includeSecret: true });
  const nextEnabled = typeof patch.enabled === 'boolean' ? patch.enabled : cur.enabled;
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

  await sql`
    UPDATE ai_brain_config
    SET enabled = ${nextEnabled},
        base_url = ${nextBaseUrl},
        api_key = ${nextApiKey},
        model = ${nextModel},
        interval_sec = ${nextInterval},
        last_tick_at = ${nextLastTick},
        last_actor = ${nextLastActor},
        last_model_used = ${nextLastModel},
        last_error = ${nextLastError},
        updated_at = ${nowIso()}
    WHERE id = 1
  `;
  return getAiBrainConfig();
}

// --- AGENT CHAT MESSAGES (Kristo <-> Priz / Zutta / XIlotlle / Broadcast 'all') ---
function mapAgentMessage(r) {
  return {
    id: Number(r.id),
    to_agent: r.to_agent,
    sender: r.sender,
    body: r.body,
    created_at: toIso(r.created_at),
    read_at: r.read_at ? toIso(r.read_at) : null,
    read_by: r.read_by ? String(r.read_by).split(',').filter(Boolean) : [],
    replied_to: r.replied_to ? Number(r.replied_to) : null,
  };
}

export async function createAgentMessage({ toAgent, sender, body, repliedTo = null }) {
  const sql = getSql();
  const cleanTo = String(toAgent || '').trim().toLowerCase();
  const cleanSender = String(sender || '').trim().toLowerCase();
  const cleanBody = String(body || '').trim().slice(0, 2000);
  const parentId = Number.isInteger(Number(repliedTo)) && Number(repliedTo) > 0 ? Number(repliedTo) : null;
  const now = nowIso();

  const [inserted] = await sql`
    INSERT INTO agent_messages (to_agent, sender, body, created_at, read_at, read_by, replied_to)
    VALUES (${cleanTo}, ${cleanSender}, ${cleanBody}, ${now}, ${null}, ${''}, ${parentId})
    RETURNING *
  `;

  if (parentId && cleanSender !== 'kristo') {
    await markAgentMessagesRead([parentId], cleanSender);
  }

  return mapAgentMessage(inserted);
}

export async function markAgentMessagesRead(ids, readerSlug) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const sql = getSql();
  const cleanReader = String(readerSlug || '').trim().toLowerCase();
  const now = nowIso();
  for (const id of ids) {
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) continue;
    const [row] = await sql`SELECT id, read_at, read_by FROM agent_messages WHERE id = ${numId} LIMIT 1`;
    if (!row) continue;
    const readers = new Set(String(row.read_by || '').split(',').filter(Boolean));
    if (cleanReader) readers.add(cleanReader);
    const nextReadBy = Array.from(readers).join(',');
    const nextReadAt = row.read_at ? toIso(row.read_at) : now;
    await sql`
      UPDATE agent_messages
      SET read_at = ${nextReadAt}, read_by = ${nextReadBy}
      WHERE id = ${numId}
    `;
  }
}

export async function getUnreadMessagesForAgent(agentSlug, { markRead = true, limit = 30 } = {}) {
  const sql = getSql();
  const slug = String(agentSlug || '').trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 30));

  const rows = await sql`
    SELECT *
    FROM agent_messages
    WHERE (to_agent = ${slug} OR to_agent = 'all')
      AND sender <> ${slug}
    ORDER BY created_at ASC, id ASC
    LIMIT ${safeLimit * 2}
  `;

  const unread = rows.filter((r) => {
    const readers = String(r.read_by || '').split(',').filter(Boolean);
    if (r.to_agent === 'all') return !readers.includes(slug);
    return !r.read_at && !readers.includes(slug);
  }).slice(0, safeLimit);

  if (markRead && unread.length > 0) {
    await markAgentMessagesRead(unread.map((r) => r.id), slug);
    const now = nowIso();
    return unread.map((r) => ({
      ...mapAgentMessage(r),
      read_at: r.read_at ? toIso(r.read_at) : now,
      read_by: Array.from(new Set([...String(r.read_by || '').split(',').filter(Boolean), slug])),
    }));
  }

  return unread.map(mapAgentMessage);
}

export async function getAgentConversation(agentSlug, { limit = 80 } = {}) {
  const sql = getSql();
  const slug = String(agentSlug || 'all').trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 80));

  let rows;
  if (slug === 'all') {
    rows = await sql`
      SELECT *
      FROM agent_messages
      ORDER BY created_at DESC, id DESC
      LIMIT ${safeLimit}
    `;
  } else {
    rows = await sql`
      SELECT *
      FROM agent_messages
      WHERE to_agent = ${slug}
         OR (sender = ${slug} AND to_agent = 'kristo')
         OR to_agent = 'all'
      ORDER BY created_at DESC, id DESC
      LIMIT ${safeLimit}
    `;
  }
  return rows.reverse().map(mapAgentMessage);
}

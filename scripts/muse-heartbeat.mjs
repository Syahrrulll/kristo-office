#!/usr/bin/env node
/**
 * Kristo Office — Zero-Dependency HTTP Heartbeat & Office Sync Client (Vercel Cloud & Local)
 * Cocok untuk VM Linux Priz & Zutta (Node 18+ / 20+ / 24+, tanpa npm install).
 *
 * Contoh pakai:
 *   node scripts/muse-heartbeat.mjs \
 *     --url https://kristo-office.vercel.app \
 *     --token <MUSE_TOKEN> \
 *     --label "Muse Zutta VM" \
 *     --task "Tes 3 skill batch-3 & supergateway"
 *
 * Atau lewat env:
 *   KRISTO_OFFICE_URL="https://kristo-office.vercel.app" MUSE_TOKEN="..." node scripts/muse-heartbeat.mjs
 *
 * Perintah interaktif saat berjalan:
 *   /task <judul tugas asli>      -> update tugas sedang dikerjakan (karakter duduk di meja)
 *   /idle                         -> set status waiting / bersantai (karakter pindah ke sofa/pantry)
 *   /activity <auto|working|sofa_tv|lying|coffee|roaming>
 *   /finance <balance> [completedToday] [pendingReview]
 *   /log <pesan kerja>            -> kirim ke Feed Aktivitas (tab Kerja)
 *   /quit                         -> logout bersih & langsung offline
 */

import readline from 'node:readline';

const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) return args[idx + 1];
  return fallback;
}

const baseUrl = getArg('--url', process.env.KRISTO_OFFICE_URL || 'https://kristo-office.vercel.app').replace(/\/+$/, '');
const museToken = getArg('--token', process.env.MUSE_TOKEN || '').trim();
const clientLabel = getArg('--label', process.env.MUSE_LABEL || 'Muse VM Heartbeat').trim();
const intervalSec = Math.max(10, Math.min(50, Number(getArg('--interval', process.env.HEARTBEAT_INTERVAL || '30')) || 30));

let currentStatus = getArg('--status', process.env.MUSE_STATUS || 'waiting').trim();
let currentTask = getArg('--task', process.env.MUSE_TASK || 'Menunggu tugas berikutnya').trim();
let currentActivity = getArg('--activity', process.env.MUSE_ACTIVITY || 'auto').trim();

if (!museToken) {
  console.error('Error: --token atau env MUSE_TOKEN wajib diisi!');
  console.error('Contoh: node scripts/muse-heartbeat.mjs --url https://kristo-office.vercel.app --token <MUSE_TOKEN> --task "Mengerjakan tugas X"');
  process.exit(1);
}

async function postJson(path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Muse-Token': museToken,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${path} HTTP ${res.status}: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

async function sendHeartbeat(extra = {}) {
  const payload = {
    status: currentStatus,
    activity: currentActivity,
    clientLabel,
    ...(currentTask ? { currentTask } : {}),
    ...extra,
  };
  const res = await postJson('/api/muse/heartbeat', payload);
  return res;
}

async function checkoutAndExit(code = 0) {
  try {
    await postJson('/api/muse/logout', {});
    console.log('[Muse Heartbeat] Check-out bersih (OFFLINE).');
  } catch (err) {
    console.error('[Muse Heartbeat] Gagal check-out:', err.message);
  }
  process.exit(code);
}

// Verify identity & send initial heartbeat
try {
  const meRes = await fetch(`${baseUrl}/api/muse/me`, {
    headers: { 'X-Muse-Token': museToken },
  });
  const me = await meRes.json();
  if (!meRes.ok) throw new Error(me.error || `HTTP ${meRes.status}`);

  await sendHeartbeat({ announce: Boolean(currentTask) });
  console.log(`[Muse Heartbeat] LIVE sebagai ${me.user.name} (${me.user.title}) -> ${baseUrl} (tiap ${intervalSec}s)`);
  if (currentTask) console.log(`[Muse Heartbeat] Tugas aktif: "${currentTask}"`);
  console.log('Perintah: /task <teks> | /idle | /activity <mode> | /finance <saldo> [selesaiHariIni] | /log <pesan> | /quit');
} catch (err) {
  console.error('[Muse Heartbeat] Gagal konek awal:', err.message);
  process.exit(1);
}

const timer = setInterval(async () => {
  try {
    await sendHeartbeat();
  } catch (err) {
    console.error('[Muse Heartbeat] Heartbeat gagal (akan dicoba lagi):', err.message);
  }
}, intervalSec * 1000);

process.on('SIGINT', () => {
  clearInterval(timer);
  void checkoutAndExit(0);
});
process.on('SIGTERM', () => {
  clearInterval(timer);
  void checkoutAndExit(0);
});

if (process.stdin.isTTY) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.on('line', async (line) => {
    const t = line.trim();
    if (!t) return;
    try {
      if (t === '/quit') {
        clearInterval(timer);
        rl.close();
        await checkoutAndExit(0);
        return;
      }
      if (t === '/idle') {
        currentStatus = 'waiting';
        currentTask = 'Menunggu tugas berikutnya';
        currentActivity = 'auto';
        await sendHeartbeat();
        console.log('[Muse Heartbeat] Mode santai/waiting aktif.');
        return;
      }
      if (t.startsWith('/task ')) {
        currentStatus = 'active';
        currentTask = t.slice(6).trim();
        currentActivity = 'auto';
        await sendHeartbeat({ announce: true });
        console.log(`[Muse Heartbeat] Tugas diperbarui: "${currentTask}"`);
        return;
      }
      if (t.startsWith('/activity ')) {
        currentActivity = t.slice(10).trim();
        await sendHeartbeat();
        console.log(`[Muse Heartbeat] Aktivitas 3D: ${currentActivity}`);
        return;
      }
      if (t.startsWith('/finance ')) {
        const parts = t.slice(9).trim().split(/\s+/);
        const balance = Number(parts[0]);
        const completedToday = parts[1] !== undefined ? Number(parts[1]) : undefined;
        const pendingReview = parts[2] !== undefined ? Number(parts[2]) : undefined;
        await sendHeartbeat({
          finance: {
            currency: 'USD',
            ...(Number.isFinite(balance) ? { balance } : {}),
            ...(Number.isFinite(completedToday) ? { completedToday } : {}),
            ...(Number.isFinite(pendingReview) ? { pendingReview } : {}),
          },
        });
        console.log(`[Muse Heartbeat] Saldo PR.SOCIAL diperbarui -> $${balance}`);
        return;
      }
      if (t.startsWith('/log ')) {
        await postJson('/api/muse/activity', { message: t.slice(5).trim(), eventType: 'work' });
        console.log('[Muse Heartbeat] Log kerja terkirim ke Feed.');
        return;
      }
      await postJson('/api/muse/activity', { message: t, eventType: 'work' });
      console.log('[Muse Heartbeat] Log kerja terkirim ke Feed.');
    } catch (err) {
      console.error('[Muse Heartbeat] Error:', err.message);
    }
  });
}

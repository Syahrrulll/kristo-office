#!/usr/bin/env node
/**
 * Kristo Office — Standalone Muse WebSocket Connector (untuk VM Priz / Zutta atau lokal)
 *
 * Cara pakai:
 *   node scripts/muse-client.mjs --url wss://<tunnel>.trycloudflare.com/ws --token <MUSE_TOKEN> --label "Muse Zutta VM" --task "Riset JumpTask"
 *
 * Atau lewat environment variables:
 *   KRISTO_OFFICE_WS="wss://<tunnel>.trycloudflare.com/ws" MUSE_TOKEN="muse_zutta_..." node scripts/muse-client.mjs
 */

import readline from 'node:readline';

const args = process.argv.slice(2);

function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  return fallback;
}

const museToken = getArg('--token', process.env.MUSE_TOKEN || '').trim();
const wsEndpoint = getArg('--url', process.env.KRISTO_OFFICE_WS || 'ws://localhost:3001/ws').trim();
const label = getArg('--label', process.env.MUSE_LABEL || 'Muse Remote Client').trim();
const initialTask = getArg('--task', process.env.MUSE_TASK || 'Aktif & terhubung ke Kristo Office').trim();

if (!museToken) {
  console.error('Error: MUSE_TOKEN wajib diisi!');
  console.error('Contoh: node scripts/muse-client.mjs --url wss://<alamat-tunnel>/ws --token <TOKEN_RAHASIA> --label "Muse Zutta"');
  process.exit(1);
}

console.log(`[Muse Client] Menghubungkan ke ${wsEndpoint} (${label})...`);

let ws = null;
let pingTimer = null;
let reconnectTimer = null;
let manualClose = false;

function connect() {
  ws = new WebSocket(wsEndpoint);

  ws.addEventListener('open', () => {
    // Authenticate via JSON frame so the secret token is NEVER exposed in URL query logs
    ws.send(
      JSON.stringify({
        type: 'muse:auth',
        token: museToken,
        clientLabel: label,
        status: 'active',
        currentTask: initialTask,
      })
    );

    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'muse:ping' }));
      }
    }, 20_000);
  });

  ws.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(event.data.toString());
      if (msg.type === 'muse:authenticated') {
        console.log(`[Muse Client] LOGIN BERHASIL sebagai ${msg.user.name} (${msg.user.title})!`);
        console.log('Perintah: /task <teks> | /status <active|waiting|offline> | /log <pesan> | /quit');
      } else if (msg.type === 'auth:error') {
        console.error(`[Muse Client] Autentikasi ditolak: ${msg.message}`);
        manualClose = true;
        ws.close();
        process.exit(1);
      }
    } catch {
      // ignore
    }
  });

  ws.addEventListener('close', () => {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
    if (manualClose) {
      console.log('[Muse Client] Koneksi ditutup.');
      process.exit(0);
    }
    console.log('[Muse Client] Terputus, menyambung ulang dalam 4 detik...');
    reconnectTimer = setTimeout(connect, 4000);
  });

  ws.addEventListener('error', (err) => {
    console.error('[Muse Client] Error koneksi:', err.message || err);
  });
}

connect();

process.on('SIGINT', () => {
  manualClose = true;
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (ws) ws.close();
  process.exit(0);
});

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed || !ws || ws.readyState !== WebSocket.OPEN) return;

  if (trimmed === '/quit') {
    manualClose = true;
    ws.close();
    rl.close();
    return;
  }
  if (trimmed.startsWith('/task ')) {
    const currentTask = trimmed.slice(6).trim();
    ws.send(JSON.stringify({ type: 'muse:status', status: 'active', currentTask }));
    return;
  }
  if (trimmed.startsWith('/status ')) {
    const status = trimmed.slice(8).trim();
    ws.send(JSON.stringify({ type: 'muse:status', status }));
    return;
  }
  if (trimmed.startsWith('/log ')) {
    const message = trimmed.slice(5).trim();
    ws.send(JSON.stringify({ type: 'muse:activity', message }));
    return;
  }

  ws.send(JSON.stringify({ type: 'muse:activity', message: trimmed }));
});

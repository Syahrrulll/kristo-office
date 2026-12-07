#!/usr/bin/env node
/**
 * Kristo Office — 9Router Tailscale / Local Embodied AI Brain Daemon
 *
 * Menghubungkan 9Router kamu (via Tailscale http://100.110.54.0:20128/v1 dari laptop
 * atau lokal http://127.0.0.1:20128/v1 jika dijalankan di viperwin via PM2!)
 * langsung ke Kristo Office Cloud (https://kristo-office.vercel.app) TANPA perlu buka firewall!
 *
 * Cara jalan di Laptop (Tailscale aktif):
 *   npm run ai:brain -- --token <MUSE_TOKEN_KRISTO_ATAU_RPGBOT> --key <9ROUTER_API_KEY>
 *
 * Cara jalan 24/7 di server viperwin (PM2, 0ms latency):
 *   node scripts/9router-office-brain.mjs \
 *     --office https://kristo-office.vercel.app \
 *     --token <MUSE_TOKEN_KRISTO_ATAU_RPGBOT> \
 *     --router http://127.0.0.1:20128/v1 \
 *     --key sk-774e3907ff5c75e9-z9o4ly-f7fc22da \
 *     --model BOT_WA_Kristo
 *
 * Env alternatif:
 *   KRISTO_OFFICE_URL, KRISTO_OFFICE_TOKEN, ROUTER9_URL, ROUTER9_API_KEY, ROUTER9_MODEL, AI_INTERVAL_SEC, AI_AGENTS
 */

import { request9RouterDecision } from '../server/src/ai-brain.js';

const args = process.argv.slice(2);
function getArg(flag, fallback = '') {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) return args[idx + 1];
  return fallback;
}

const officeUrl = getArg('--office', process.env.KRISTO_OFFICE_URL || 'https://kristo-office.vercel.app').replace(/\/+$/, '');
const officeToken = getArg('--token', process.env.KRISTO_OFFICE_TOKEN || '').trim();
const router9Url = getArg('--router', process.env.ROUTER9_URL || 'http://100.110.54.0:20128/v1').replace(/\/+$/, '');
const router9Key = getArg(
  '--key',
  process.env.ROUTER9_API_KEY || 'sk-774e3907ff5c75e9-z9o4ly-f7fc22da'
).trim();
const router9Model = getArg('--model', process.env.ROUTER9_MODEL || 'BOT_WA_Kristo').trim();
const intervalSec = Math.max(25, Math.min(300, Number(getArg('--interval', process.env.AI_INTERVAL_SEC || '55')) || 55));
const agents = getArg('--agents', process.env.AI_AGENTS || 'rpgbot,priz,zutta')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s) => ['rpgbot', 'priz', 'zutta'].includes(s));

if (!officeToken) {
  console.error('[9Router Brain] Error: --token (atau env KRISTO_OFFICE_TOKEN) wajib diisi!');
  console.error('Ambil token dari dashboard Kristo Office -> tombol "Muse" -> tab "9Router AI".');
  process.exit(1);
}

console.log('================================================================');
console.log('  KRISTO OFFICE — 9ROUTER AUTONOMOUS AI BRAIN DAEMON');
console.log(`  Office  : ${officeUrl}`);
console.log(`  9Router : ${router9Url} (model: ${router9Model})`);
console.log(`  Agents  : ${agents.join(', ')} (tiap ${intervalSec} detik)`);
console.log('================================================================');

async function officeGet(path) {
  const res = await fetch(`${officeUrl}${path}`, {
    headers: { 'X-Muse-Token': officeToken },
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${data.error || 'failed'}`);
  return data;
}

async function officePost(path, body) {
  const res = await fetch(`${officeUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Muse-Token': officeToken,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${data.error || 'failed'}`);
  return data;
}

// Keep Bot RPG's LIVE heartbeat active every 30s so it never drops offline between thoughts
async function keepRpgBotAlive() {
  if (!agents.includes('rpgbot')) return;
  try {
    await officePost('/api/muse/heartbeat', {
      username: 'rpgbot',
      status: 'active',
      clientLabel: `9Router (${router9Model})`,
    });
  } catch (err) {
    console.warn('[9Router Brain] Heartbeat rpgbot gagal:', err.message);
  }
}

let turnIdx = 0;

async function runBrainTick() {
  const target = agents[turnIdx % agents.length];
  turnIdx += 1;

  try {
    const { world } = await officeGet('/api/muse/world');
    const me = (world?.allAgents || []).find((a) => a.username === target);

    // Respect Priz/Zutta if they already have an active AI decision from their own Meta Muse VM
    if (target !== 'rpgbot' && me?.actionSource === 'ai' && me?.thought) {
      console.log(`[9Router Brain] Skip ${target} (sedang menjalankan keputusan AI sendiri: "${me.thought}")`);
      return;
    }

    const decision = await request9RouterDecision({
      baseUrl: router9Url,
      apiKey: router9Key,
      model: router9Model,
      agentUsername: target,
      world,
    });

    if (!decision.ok) {
      console.error(`[9Router Brain] ${target} gagal mikir -> ${decision.error}`);
      return;
    }

    await officePost('/api/muse/act', {
      username: target,
      action: decision.action,
      thought: decision.thought,
      durationMinutes: target === 'rpgbot' ? 12 : 8,
      logToFeed: decision.logToFeed,
      clientLabel: `9Router (${decision.usedModel})`,
    });

    console.log(
      `[9Router Brain] ${target.toUpperCase()} (${decision.usedModel}) -> [${decision.action}] "${decision.thought}"`
    );
  } catch (err) {
    console.error(`[9Router Brain] Tick error (${target}):`, err.message);
  }
}

await keepRpgBotAlive();
await runBrainTick();

const hbTimer = setInterval(keepRpgBotAlive, 30_000);
const brainTimer = setInterval(runBrainTick, intervalSec * 1000);

process.on('SIGINT', () => {
  clearInterval(hbTimer);
  clearInterval(brainTimer);
  console.log('\n[9Router Brain] Berhenti bersih.');
  process.exit(0);
});

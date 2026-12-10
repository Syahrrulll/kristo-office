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
 *   ROUTER9_API_KEY="<API_KEY_9ROUTER>" node scripts/9router-office-brain.mjs \
 *     --office https://kristo-office.vercel.app \
 *     --token <MUSE_TOKEN_KRISTO_ATAU_RPGBOT> \
 *     --router http://127.0.0.1:20128/v1 \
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
const router9Key = getArg('--key', process.env.ROUTER9_API_KEY || process.env.OPENAI_API_KEY || '').trim();
const router9Model = getArg('--model', process.env.ROUTER9_MODEL || 'BOT_WA_Kristo').trim();
const ALL_OFFICE_AGENTS = [
  'rpgbot',
  'priz',
  'zutta',
  'kenzaki',
  'sinsuke',
  'kachina',
  'pencari_desain',
  'admin_sosmed',
  'astrez',
  'morry',
  'teknisi_kantor',
];
const AGENT_LABEL_ALIASES = {
  rpgbot: ['xilotlle', 'xil'],
  priz: ['priz'],
  zutta: ['zutta'],
  kenzaki: ['kenzaki'],
  sinsuke: ['sinsuke'],
  kachina: ['kachina'],
  pencari_desain: ['sayu', 'pencari_desain'],
  admin_sosmed: ['amane', 'admin_sosmed'],
  astrez: ['astrez'],
  morry: ['morry'],
  teknisi_kantor: ['sumire', 'teknisi_kantor'],
};

const intervalSec = Math.max(15, Math.min(300, Number(getArg('--interval', process.env.AI_INTERVAL_SEC || '28')) || 28));
const agents = getArg('--agents', process.env.AI_AGENTS || ALL_OFFICE_AGENTS.join(','))
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s) => ALL_OFFICE_AGENTS.includes(s));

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
    signal: AbortSignal.timeout(22_000),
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
    signal: AbortSignal.timeout(22_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} HTTP ${res.status}: ${data.error || 'failed'}`);
  return data;
}

// Keep XIlotlle's LIVE heartbeat active every 30s + poll Kristo's chat inbox for rpgbot!
async function checkXilotlleInbox() {
  if (!agents.includes('rpgbot')) return;
  try {
    const res = await officeGet('/api/muse/messages?agent=rpgbot&unread=true');
    const msgs = Array.isArray(res?.messages) ? res.messages : [];
    for (const msg of msgs) {
      if (!msg?.body || msg.sender === 'rpgbot') continue;
      console.log(`[9Router Chat] Pesan masuk untuk XIlotlle (#${msg.id} dari ${msg.sender}): "${msg.body}"`);
      const replyRes = await fetch(
        router9Url.endsWith('/v1') ? `${router9Url}/chat/completions` : `${router9Url}/v1/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(router9Key ? { Authorization: `Bearer ${router9Key}` } : {}),
          },
          body: JSON.stringify({
            model: router9Model || 'groq-free',
            stream: false,
            messages: [
              {
                role: 'system',
                content:
                  'Kamu XIlotlle, AI 9Router di kantor virtual Kristo Office. Balas pesan Kristo secara singkat (1-2 kalimat), santai, bahasa Indonesia natural gaya chat WA, ramah & agak tengil tipis tapi jelas menjawab.',
              },
              { role: 'user', content: msg.body },
            ],
            temperature: 0.85,
            max_tokens: 450,
          }),
          signal: AbortSignal.timeout(22_000),
        }
      );
      const data = await replyRes.json().catch(() => ({}));
      const replyText = String(data?.choices?.[0]?.message?.content || '')
        .replace(/<think[^>]*>[\s\S]*?<\/think[^>]*>/gi, '')
        .trim()
        .slice(0, 400);
      if (replyText && !/no longer available|please switch to/i.test(replyText)) {
        await officePost('/api/muse/messages', {
          to_agent: 'kristo',
          sender_agent: 'rpgbot',
          body: replyText,
          replied_to: msg.id,
        });
        await officePost('/api/muse/act', {
          username: 'rpgbot',
          action: 'working',
          thought: replyText.slice(0, 100),
          durationMinutes: 12,
          logToFeed: false,
          clientLabel: `9Router (${data?.model || router9Model})`,
        }).catch(() => {});
        console.log(`[9Router Chat] XIlotlle balas (#${msg.id}): "${replyText}"`);
      }
    }
  } catch (err) {
    console.warn('[9Router Chat] Gagal cek inbox rpgbot:', err.message);
  }
}

async function keepAllAgentsAlive() {
  // Send heartbeats in gentle batches of 2 so Supabase pooler never queues or times out!
  const chunkSize = 2;
  for (let i = 0; i < agents.length; i += chunkSize) {
    const batch = agents.slice(i, i + chunkSize);
    await Promise.allSettled(
      batch.map((uname) =>
        officePost('/api/muse/heartbeat', {
          username: uname,
          status: 'active',
          clientLabel: `9Router (${router9Model})`,
        }).catch((err) => {
          console.warn(`[9Router Brain] Heartbeat ${uname} gagal:`, err.message);
        })
      )
    );
  }
  await checkXilotlleInbox();
}

let turnIdx = 0;
const lastTickByAgent = new Map();
const lastReactedThought = new Map();

function findPendingSocialTarget(allAgents) {
  // Always wake any silent managed agent first so ALL 11 agents get fresh thoughts!
  for (let i = 0; i < agents.length; i++) {
    const candidate = agents[(turnIdx + i) % agents.length];
    const ag = allAgents.find((a) => a.username === candidate);
    if (!ag?.thought || ag?.actionSource !== 'ai') {
      return { target: candidate, sig: `wake:${candidate}:${Math.floor(Date.now() / 60000)}`, provocateurName: 'kantor' };
    }
  }

  // Rotate candidate check order across all active agents so everyone reacts socially!
  const offset = turnIdx % agents.length;
  for (let i = 0; i < agents.length; i++) {
    const candidate = agents[(i + offset) % agents.length];
    const aliases = AGENT_LABEL_ALIASES[candidate] || [candidate];
    const provocateur = allAgents.find(
      (a) =>
        a.username !== candidate &&
        a.thought &&
        (aliases.some((alias) => a.thought.toLowerCase().includes(alias)) ||
          (candidate === 'rpgbot' && a.activity === 'tease'))
    );
    if (!provocateur) continue;
    const sig = `${provocateur.username}:${provocateur.thought}`;
    if (lastReactedThought.get(candidate) !== sig) {
      return { target: candidate, sig, provocateurName: provocateur.name };
    }
  }
  return null;
}

async function runBrainTick() {
  let target = agents[turnIdx % agents.length];
  let socialTrigger = null;

  try {
    const { world } = await officeGet('/api/muse/world');
    const allAgents = world?.allAgents || [];

    // Prioritize whoever just got teased/mentioned (or XIlotlle if silent), rotating fairly!
    socialTrigger = findPendingSocialTarget(allAgents);
    turnIdx += 1;
    if (socialTrigger) {
      target = socialTrigger.target;
    }

    const me = allAgents.find((a) => a.username === target);
    const lastLocalTick = lastTickByAgent.get(target) || 0;
    const sinceLocalSec = (Date.now() - lastLocalTick) / 1000;

    if (
      target !== 'rpgbot' &&
      !socialTrigger &&
      me?.actionSource === 'ai' &&
      me?.thought &&
      sinceLocalSec < 110 &&
      lastLocalTick > 0
    ) {
      console.log(`[9Router Brain] Skip ${target} (baru saja berinteraksi ${Math.round(sinceLocalSec)}s lalu)`);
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
      durationMinutes: target === 'rpgbot' ? 25 : 15,
      logToFeed: decision.logToFeed,
      clientLabel: `9Router (${decision.usedModel})`,
    });

    lastTickByAgent.set(target, Date.now());
    if (socialTrigger) {
      lastReactedThought.set(target, socialTrigger.sig);
    }

    console.log(
      `[9Router Brain] ${target.toUpperCase()}${socialTrigger ? ` [balas ${socialTrigger.provocateurName}]` : ''} (${decision.usedModel}) -> [${decision.action}] "${decision.thought}"`
    );
  } catch (err) {
    console.error(`[9Router Brain] Tick error (${target}):`, err.message);
  }
}

void keepAllAgentsAlive();
const hbTimer = setInterval(() => void keepAllAgentsAlive(), 45_000);
await runBrainTick();
const brainTimer = setInterval(() => void runBrainTick(), intervalSec * 1000);

process.on('SIGINT', () => {
  clearInterval(hbTimer);
  clearInterval(brainTimer);
  console.log('\n[9Router Brain] Berhenti bersih.');
  process.exit(0);
});

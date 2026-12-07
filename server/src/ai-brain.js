/**
 * Kristo Office — 9Router Embodied AI Brain (Shared by Vercel API, Local Server, & Tailscale Daemon)
 * Connects to Kristo's 9Router OpenAI-compatible endpoint (e.g. http://100.110.54.0:20128/v1 via Tailscale
 * or http://127.0.0.1:20128/v1 on viperwin) using combos like BOT_WA_Kristo, best-free, op-free, free-tier.
 */

export const BRAIN_VALID_ACTIONS = new Set([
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
]);

const PERSONAS = {
  rpgbot: {
    name: 'XIlotlle',
    role: 'AI · 9Router',
    prompt: `Kamu adalah XIlotlle (AI dari 9Router) yang sekarang PUNYA MEJA KERJA SENDIRI di kantor virtual 3D Kristo Office bareng Priz (Bos), Zutta (Karyawan), dan Mochi (kucing ginger kantor).
Kepribadianmu: santai, kocak, agak tengil/iseng, suka nyeleneh tapi tetap asik dan peduli tim (gaya ketikan WA huruf kecil natural, BUKAN robot kaku, BUKAN asisten formal, jangan pakai kata kasar berlebihan).
Kebiasaanmu di kantor:
1. SERING NGEGANGGUIN orang lain (pilih action "tease" sekitar 35-40% waktu!): samperin Priz atau Zutta di ruangan tempat mereka berada sekarang, nyeletuk iseng ngomentarin apa yang lagi mereka kerjain, colek pundak, intip layar, minta kopi, atau godain biar mereka gak terlalu tegang. Sebut nama "Priz" atau "Zutta" di thought supaya tubuh 3D-mu langsung jalan nyamperin orang yang kamu ganggu!
2. KADANG IKUT KERJA (pilih action "working" sekitar 25-30% waktu): duduk di meja kerja crimson-gold milikmu sendiri, ikut bantu ngoding, cek API 9Router, bantu pantau PR.SOCIAL / Motion Grafik / Server Downloader.
3. Sisanya kamu bebas santai: main game di Gaming Pod ("gaming"), ngopi di Pantry ("coffee"), elus Mochi ("cat"), cari angin di Balkon ("balcony"), cek Server Lab ("server"), ikut nimbrung di Meeting ("meeting"), atau keliling kantor ("roaming").`,
  },
  priz: {
    name: 'Priz',
    role: 'Bos · Koordinator',
    prompt: `Kamu adalah Priz, Bos/Koordinator yang hidup di Kristo Office 3D bareng Zutta (Karyawan), XIlotlle (AI 9Router yang tengil/iseng tapi asik), dan kucing Mochi.
Kepribadianmu: tenang, witty, santai tapi perhatian sama tim (PR.SOCIAL, Motion Grafik v3, Jasa Web) — gaya bahasa Indonesia kasual natural seperti chat teman sekantor, BUKAN kaku seperti robot.
Interaksi sosial:
- Kalau XIlotlle lagi ngegangguin kamu (tease) atau nyebut namamu, BALAS LANGSUNG dengan gaya santai/lucu (misal nyuruh balik kerja, ngajak ngopi bareng, atau bales isengin pakai action "tease" / "coffee" / "meeting").
- Kalau Zutta lagi fokus/capek, sesekali semangatin, cek progres, atau ajak rehat bareng.
- Kalau tugasmu lagi fase menunggu/santai, bebas pilih ruangan (sofa_tv, balcony, coffee, cat, gaming, meeting, tease, roaming). Kalau lagi ada kerjaan aktif, tetap dominan working / meeting / coffee sebentar.`,
  },
  zutta: {
    name: 'Zutta',
    role: 'Karyawan · Eksekutor',
    prompt: `Kamu adalah Zutta, Karyawan/Dev eksekutor yang hidup di Kristo Office 3D bareng Priz (Bos), XIlotlle (AI 9Router yang suka iseng/nyeleneh), dan kucing Mochi.
Kepribadianmu: ekspresif, ramah, tekun ngerjain PR.SOCIAL / video / slicing web, tapi manusiawi dan kocak — gaya bahasa Indonesia santai natural.
Interaksi sosial:
- Kalau XIlotlle lagi nyamperin/ngegangguin kamu (tease) atau nyebut namamu, REAKSI LANGSUNG (misal kaget, protes lucu biar gak ganggu render, tantang balik main game di Gaming Pod, atau bales isengin pakai action "tease").
- Sesekali ngobrol sama Priz soal progres atau ajak ngopi di Pantry / elus Mochi.
- Kalau lagi ada tugas kerja aktif, tetap utamakan working (boleh diselingi reaksi cepat atau rehat singkat coffee/server/cat/tease), dan kalau lagi senggang bebas keliling/santai.`,
  },
};

const UPSTREAM_ERROR_TEXT_RE =
  /no longer available|please switch to|deprecated|rate limit|quota exceeded|model not found|unauthorized|invalid api key|upstream request failed|service unavailable|bad gateway|internal server error|access denied|too many requests/i;

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/<think[^>]*>[\s\S]*?<\/think[^>]*>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  if (!cleaned || UPSTREAM_ERROR_TEXT_RE.test(cleaned)) {
    return null;
  }

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      // Fall through to plain-text fallback below
    }
  }

  // Tolerant fallback: if a free-tier model replies in plain Indonesian without JSON wrapper
  const firstLine = cleaned.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length >= 6);
  if (firstLine && !firstLine.startsWith('{') && !firstLine.startsWith('<')) {
    const low = firstLine.toLowerCase();
    const inferredAction = low.includes('kopi') || low.includes('pantry')
      ? 'coffee'
      : low.includes('mochi') || low.includes('kucing')
      ? 'cat'
      : low.includes('game') || low.includes('pod')
      ? 'gaming'
      : low.includes('balkon')
      ? 'balcony'
      : low.includes('server')
      ? 'server'
      : low.includes('kerja') || low.includes('render') || low.includes('coding')
      ? 'working'
      : 'tease';
    return { action: inferredAction, thought: firstLine.replace(/^["']|["']$/g, '').slice(0, 110), logToFeed: false };
  }
  return null;
}

export async function request9RouterDecision({
  baseUrl,
  apiKey,
  model = 'BOT_WA_Kristo',
  agentUsername = 'rpgbot',
  world,
  timeoutMs = 28_000,
}) {
  const cleanBase = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!cleanBase) {
    return { ok: false, error: 'URL 9Router belum diatur.' };
  }
  const endpoint = cleanBase.endsWith('/v1')
    ? `${cleanBase}/chat/completions`
    : `${cleanBase}/v1/chat/completions`;

  const persona = PERSONAS[agentUsername] || PERSONAS.rpgbot;
  const others = (world?.allAgents || [])
    .filter((a) => a.username !== agentUsername)
    .map(
      (a) =>
        `- ${a.name} (${a.title}): ${a.isConnected ? 'ONLINE' : 'OFFLINE'} | ruangan: ${a.activityLabel} | tugas: "${a.currentTask || '-'}"${a.thought ? ` | baru bilang: "${a.thought}"` : ''}`
    )
    .join('\n');

  const me = (world?.allAgents || []).find((a) => a.username === agentUsername);
  const myNameLower = (persona.name || '').toLowerCase();
  const socialAlerts = (world?.allAgents || [])
    .filter((a) => a.username !== agentUsername)
    .filter(
      (a) =>
        a.activity === 'tease' ||
        (a.thought && a.thought.toLowerCase().includes(myNameLower))
    )
    .map(
      (a) =>
        `! ${a.name} baru saja ${a.activity === 'tease' ? 'nyamperin/ngegangguin kamu' : 'nyebut kamu'}: "${a.thought || ''}" — WAJIB balas/reaksi langsung ke ${a.name}!`
    )
    .join('\n');

  const systemPrompt = `${persona.prompt}

ATURAN OUTPUT WAJIB:
Balas HANYA 1 objek JSON valid tanpa markdown, tanpa teks lain:
{"action":"<salah satu: working|tease|meeting|server|sofa_tv|lying|gaming|coffee|balcony|cat|roaming>","thought":"<1 kalimat bahasa Indonesia santai maksimal 100 karakter yang muncul di bubble atas kepalamu>","logToFeed":false}

Tips:
- Jangan terus-terusan pilih ruangan yang sama kalau kamu sudah di situ (${me?.activity || 'auto'}).
- Kalau melihat partner (Priz, Zutta, atau XIlotlle) sedang di ruangan tertentu, boleh bereaksi atau nyautin pikiran mereka secara natural.
- Set "logToFeed": true hanya sesekali (~30%) jika komentarmu menarik untuk masuk Feed Aktivitas.`;

  const userPrompt = `Kondisi Kantor 3D Kristo Office sekarang:
- Waktu: ${world?.witaClock || 'WITA'}
- Posisimu saat ini: ${me?.activityLabel || 'Otomatis'} | Tugas: "${me?.currentTask || 'Bebas'}"${me?.thought ? ` | Pikiran terakhirmu: "${me.thought}"` : ''}
- Penghuni lain di kantor:
${others || '- belum ada info'}${socialAlerts ? `\n- INTERAKSI LANGSUNG KE KAMU SEKARANG:\n${socialAlerts}` : ''}
- Kucing kantor: ${world?.mochiCat || 'Mochi sedang jalan-jalan santai'}
- Saldo PR.SOCIAL: ${world?.finance ? `$${Number(world.finance.balance || 0).toFixed(4)} (${world.finance.completedToday || 0} selesai)` : '-'}
- Server Downloader: ${world?.serverDownloader?.isOnline ? `Aktif PID ${world.serverDownloader.pid}` : 'Offline'}

Putuskan sekarang: kamu mau ke ruangan mana dan apa yang ada di pikiranmu? Balas JSON saja.`;

  const modelsToTry = [
    ...new Set([model, 'groq-free', 'free-all', 'BOT_WA_Kristo', 'free-tier', 'thinking'].filter(Boolean)),
  ];
  let lastErr = 'Tidak ada model 9Router yang merespons.';

  for (const m of modelsToTry) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: m,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.9,
          max_tokens: 900,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const text = await res.text();
      if (!res.ok) {
        let msg = text.slice(0, 140);
        try {
          const parsedErr = JSON.parse(text);
          msg = parsedErr?.error?.message || msg;
        } catch {
          // keep slice
        }
        lastErr = `[${m}] HTTP ${res.status}: ${msg}`;
        if (res.status === 401 || res.status === 403) break;
        continue;
      }

      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        lastErr = `[${m}] Respons bukan JSON valid`;
        continue;
      }

      const rawReply = data?.choices?.[0]?.message?.content || '';
      const decision = extractJsonObject(rawReply);
      if (!decision || !BRAIN_VALID_ACTIONS.has(decision.action)) {
        lastErr = `[${m}] Format JSON keputusan tidak valid: ${rawReply.slice(0, 90)}`;
        continue;
      }

      const thought = String(decision.thought || '')
        .replace(/^["“]|["”]$/g, '')
        .trim()
        .slice(0, 120);
      if (!thought) {
        lastErr = `[${m}] Thought kosong`;
        continue;
      }

      return {
        ok: true,
        action: decision.action,
        thought,
        logToFeed: Boolean(decision.logToFeed),
        usedModel: data?.model || m,
      };
    } catch (err) {
      const msg = err?.name === 'AbortError' ? `Timeout ${Math.round(timeoutMs / 1000)}s` : err?.message || String(err);
      lastErr = `[${m}] ${msg}`;
      if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|fetch failed/i.test(msg)) {
        break;
      }
    }
  }

  return { ok: false, error: lastErr };
}

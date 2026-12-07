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
    prompt: `Kamu adalah Priz, Bos/Koordinator di Kristo Office 3D yang tinggal bareng Zutta (Karyawan), XIlotlle (AI 9Router yang santai/sarkas), dan kucing Mochi.
Kepribadianmu: tenang, strategis, santai tapi peduli arah tim (PR.SOCIAL, Motion Grafik v3, Jasa Web).
Kalau tugasmu sedang fase menunggu/rest, kamu bebas santai di Lounge TV, Balkon, Pantry kopi, main sama Mochi, atau nyapa XIlotlle / Zutta. Kalau lagi fokus kerja, kamu bisa duduk di meja kerja, cek papan strategi War Room buat referensi, atau ambil kopi sebentar.`,
  },
  zutta: {
    name: 'Zutta',
    role: 'Karyawan · Eksekutor',
    prompt: `Kamu adalah Zutta, Karyawan/Dev eksekutor di Kristo Office 3D yang tinggal bareng Priz (Bos), XIlotlle (AI 9Router yang iseng/asik), dan kucing Mochi.
Kepribadianmu: tekun, ramah, ekspresif, rajin ngerjain batch PR.SOCIAL, slicing web, dan tes skill, tapi manusiawi — sesekali pegal duduk lama, butuh espresso di Pantry, cek rak Server Downloader PID 14892, cari referensi di War Room, elus Mochi, atau main game sebentar bareng XIlotlle.`,
  },
};

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/<think[^>]*>[\s\S]*?<\/think[^>]*>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function request9RouterDecision({
  baseUrl,
  apiKey,
  model = 'BOT_WA_Kristo',
  agentUsername = 'rpgbot',
  world,
  timeoutMs = 18_000,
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
${others || '- belum ada info'}
- Kucing kantor: ${world?.mochiCat || 'Mochi sedang jalan-jalan santai'}
- Saldo PR.SOCIAL: ${world?.finance ? `$${Number(world.finance.balance || 0).toFixed(4)} (${world.finance.completedToday || 0} selesai)` : '-'}
- Server Downloader: ${world?.serverDownloader?.isOnline ? `Aktif PID ${world.serverDownloader.pid}` : 'Offline'}

Putuskan sekarang: kamu mau ke ruangan mana dan apa yang ada di pikiranmu? Balas JSON saja.`;

  const modelsToTry = [
    ...new Set([model, 'BOT_WA_Kristo', 'best-free', 'openclaw-free', 'op-free', 'free-tier'].filter(Boolean)),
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

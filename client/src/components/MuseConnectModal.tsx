import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Link2,
  Lock,
  MessageSquare,
  Plug,
  PowerOff,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { officeApi } from '../lib/api';
import type {
  AccountSecurityInfo,
  AgentProfile,
  AgentUsername,
  AiBrainConfig,
  AuthUser,
  DiscordBridgeStatus,
  MuseTokenInfo,
  OfficeState,
  TunnelStatus,
} from '../types';
import { AvatarBadge } from './AvatarBadge';

interface MuseConnectModalProps {
  open: boolean;
  currentUser: AuthUser;
  profiles: AgentProfile[];
  tunnel?: TunnelStatus | null;
  discord?: DiscordBridgeStatus | null;
  supportsWs?: boolean;
  onClose: () => void;
  onStateChange: (state: OfficeState) => void;
}

export function MuseConnectModal({
  open,
  currentUser,
  profiles,
  tunnel,
  discord,
  supportsWs = true,
  onClose,
  onStateChange,
}: MuseConnectModalProps) {
  const [tab, setTab] = useState<'tunnel' | 'ai9router' | 'live' | 'security' | 'discord'>('tunnel');
  const [tokens, setTokens] = useState<MuseTokenInfo[]>([]);
  const [securityAccounts, setSecurityAccounts] = useState<AccountSecurityInfo[]>([]);
  const [aiCfg, setAiCfg] = useState<AiBrainConfig | null>(null);
  const [aiUrl, setAiUrl] = useState('http://100.110.54.0:20128/v1');
  const [aiKeyInput, setAiKeyInput] = useState('');
  const [aiModel, setAiModel] = useState('BOT_WA_Kristo');
  const [aiInterval, setAiInterval] = useState(60);
  const [activeCodes, setActiveCodes] = useState<
    Record<string, { code: string; expiresAt: string; magicUrl?: string }>
  >({});
  const [loadingData, setLoadingData] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [revealedTokens, setRevealedTokens] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [customTasks, setCustomTasks] = useState<Record<AgentUsername, string>>({
    priz: 'Memantau prioritas & arah tim secara live',
    zutta: 'Mengeksekusi batch harian PR.SOCIAL',
    rpgbot: 'Nongkrong di Gaming Pod & ngobrolin guild RPG',
  });

  // Password Change state
  const [pwTarget, setPwTarget] = useState<string>(currentUser.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Discord Bridge form state
  const [dcBotToken, setDcBotToken] = useState('');
  const [dcChannelId, setDcChannelId] = useState('');
  const [dcPrizId, setDcPrizId] = useState('');
  const [dcZuttaId, setDcZuttaId] = useState('');

  const isOwner = currentUser.role === 'owner';

  const loadAll = async () => {
    setLoadingData(true);
    setError(null);
    try {
      const [tokRes, secRes, codeRes, aiRes] = await Promise.all([
        officeApi.getMuseTokens(),
        officeApi.getSecurityInfo(),
        officeApi.getActivePairingCodes().catch(() => ({ codes: [] })),
        officeApi.getAiConfig().catch(() => null),
      ]);
      setTokens(tokRes.tokens);
      setSecurityAccounts(secRes.accounts);
      if (aiRes?.config) {
        setAiCfg(aiRes.config);
        setAiUrl(aiRes.config.baseUrl || 'http://100.110.54.0:20128/v1');
        setAiModel(aiRes.config.model || 'BOT_WA_Kristo');
        setAiInterval(aiRes.config.intervalSec || 60);
      }
      const map: Record<string, { code: string; expiresAt: string }> = {};
      for (const c of codeRes.codes) {
        map[c.username] = { code: c.code, expiresAt: c.expiresAt };
      }
      setActiveCodes(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat konfigurasi Muse.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (open) {
      setNotice(null);
      setError(null);
      setPwTarget(currentUser.username);
      loadAll();
    }
  }, [open, currentUser.username]);

  useEffect(() => {
    if (discord) {
      setDcChannelId(discord.channelId || '');
      setDcPrizId(discord.prizDiscordId || '');
      setDcZuttaId(discord.zuttaDiscordId || '');
    }
  }, [discord]);

  if (!open) return null;

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 3000);
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      setError('Gagal menyalin ke clipboard browser.');
    }
  };

  const handleStartTunnel = async () => {
    setBusyKey('tunnel');
    setError(null);
    try {
      const res = await officeApi.startTunnel();
      onStateChange(res.state);
      if (res.tunnel.status === 'running') {
        showTempNotice('Tunnel Publik Cloudflare aktif! Siap dikirim ke Zutta & Priz.');
      } else if (res.tunnel.lastError) {
        setError(res.tunnel.lastError);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan tunnel.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStopTunnel = async () => {
    setBusyKey('tunnel');
    setError(null);
    try {
      const res = await officeApi.stopTunnel();
      onStateChange(res.state);
      showTempNotice('Tunnel Publik dimatikan (mode lokal saja).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mematikan tunnel.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRegenerateToken = async (username: string) => {
    setBusyKey(`regen-${username}`);
    setError(null);
    try {
      await officeApi.regenerateMuseToken(username);
      await loadAll();
      showTempNotice(`Token rahasia baru dibuat untuk ${username.toUpperCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat token baru.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreatePairCode = async (username: string) => {
    setBusyKey(`pair-${username}`);
    setError(null);
    try {
      const res = await officeApi.createPairingCode(username);
      setActiveCodes((prev) => ({
        ...prev,
        [username]: { code: res.code, expiresAt: res.expiresAt, magicUrl: res.magicUrl },
      }));
      showTempNotice(`Kode masuk 6-digit tanpa password dibuat untuk ${username.toUpperCase()}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat kode masuk.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRegenerateAllTokens = async () => {
    setBusyKey('regen-all');
    setError(null);
    try {
      await officeApi.regenerateAllMuseTokens();
      await loadAll();
      showTempNotice('Semua token Muse telah diacak ulang dengan secret kriptografis baru.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengacak semua token.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConnectLocalSim = async (username: AgentUsername) => {
    const tokenEntry = tokens.find((t) => t.username === username);
    if (!tokenEntry) return;
    setBusyKey(`sim-${username}`);
    setError(null);
    try {
      const res = await officeApi.museLogin({
        token: tokenEntry.museToken,
        clientLabel: `Muse ${tokenEntry.name} Live`,
        status: 'active',
        currentTask: customTasks[username],
      });
      onStateChange(res.state);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyambungkan Muse.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDisconnectMuse = async (username: AgentUsername) => {
    setBusyKey(`sim-${username}`);
    setError(null);
    try {
      const res = await officeApi.museLogout({ username });
      onStateChange(res.state);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memutuskan Muse.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusyKey('password');
    try {
      const res = await officeApi.changePassword({
        username: pwTarget,
        currentPassword: pwTarget === currentUser.username ? currentPassword : undefined,
        newPassword,
      });
      setSecurityAccounts(res.accounts);
      setCurrentPassword('');
      setNewPassword('');
      showTempNotice(`Password akun ${pwTarget} berhasil diperbarui!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti password.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAiConfig = async () => {
    setBusyKey('ai-save');
    setError(null);
    try {
      const res = await officeApi.updateAiConfig({
        enabled: true,
        baseUrl: aiUrl.trim(),
        ...(aiKeyInput.trim() ? { apiKey: aiKeyInput.trim() } : {}),
        model: aiModel.trim() || 'BOT_WA_Kristo',
        intervalSec: aiInterval,
      });
      setAiCfg(res.config);
      setAiKeyInput('');
      showTempNotice('Konfigurasi 9Router AI disimpan!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi 9Router.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleTriggerAiTick = async (who: AgentUsername) => {
    setBusyKey(`ai-tick-${who}`);
    setError(null);
    try {
      const res = await officeApi.triggerAiTick({
        username: who,
        baseUrl: aiUrl.trim() || undefined,
        ...(aiKeyInput.trim() ? { apiKey: aiKeyInput.trim() } : {}),
        model: aiModel.trim() || undefined,
      });
      if (res.config) setAiCfg(res.config);
      if (res.state) onStateChange(res.state);
      if (res.decision) {
        showTempNotice(
          `${who === 'rpgbot' ? 'XIlotlle' : who.toUpperCase()} (${res.decision.usedModel}) → "${res.decision.thought}"`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi 9Router.');
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveDiscord = async (enabled: boolean) => {
    setError(null);
    setBusyKey('discord');
    try {
      const res = await officeApi.saveDiscordConfig({
        botToken: dcBotToken.trim() || undefined,
        channelId: dcChannelId,
        prizDiscordId: dcPrizId,
        zuttaDiscordId: dcZuttaId,
        enabled,
      });
      onStateChange(res.state);
      setDcBotToken('');
      showTempNotice(
        enabled ? 'Konfigurasi Discord Bridge disimpan & menyambung...' : 'Discord Bridge dimatikan.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Discord Bridge.');
    } finally {
      setBusyKey(null);
    }
  };

  const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const isCloudHosted = !isLocalHost;
  const activeBaseHttp = isCloudHosted
    ? window.location.origin
    : tunnel?.publicUrl || window.location.origin;
  const activeBaseWs = isCloudHosted
    ? `${window.location.origin.replace(/^http/, 'ws')}/ws`
    : tunnel?.wsUrl || `${window.location.origin.replace(/^http/, 'ws')}/ws`;
  const isTunnelLive = isCloudHosted || (tunnel?.status === 'running' && Boolean(tunnel.publicUrl));
  const unchangedPasswordCount = securityAccounts.filter((a) => !a.passwordChanged).length;

  const buildConnectKitMessage = (t: MuseTokenInfo) => {
    const label = `Muse ${t.name} VM`;
    const sampleTask =
      t.username === 'priz' ? 'Menunggu arahan berikutnya' : 'Menunggu tugas berikutnya';
    const pairInfo = activeCodes[t.username];
    const magicLink = pairInfo ? `${activeBaseHttp}/?pair=${pairInfo.code}` : '';

    if (!supportsWs) {
      return [
        `=== KRISTO OFFICE (CLOUD) — KONEKSI MUSE (${t.name.toUpperCase()}) ===`,
        `URL Kantor  : ${activeBaseHttp}`,
        `MCP Server  : ${activeBaseHttp}/mcp (Streamable HTTP · Poppy: ${activeBaseHttp}/.well-known/poppy.json)`,
        `Heartbeat   : ${activeBaseHttp}/api/muse/heartbeat (TTL 65 detik · kirim tiap 30 detik)`,
        ...(pairInfo
          ? [
              ``,
              `0) CARA TERCEPAT DI BROWSER (1-Klik Magic Link / Kode 6-Digit Tanpa Password, 15m):`,
              `   Magic Link : ${magicLink}`,
              `   Kode 6-Dig : ${pairInfo.code}`,
              `   Atau tukar via API: curl -X POST ${activeBaseHttp}/api/muse/pair/redeem -H "Content-Type: application/json" -d '{"code":"${pairInfo.code}","clientLabel":"${label}"}'`,
            ]
          : []),
        ``,
        `Muse Token Permanen : ${t.museToken}`,
        ``,
        `1) Native Meta Muse Remote MCP Server (Rekomendasi Utama — AI Hidup Mandiri!):`,
        `   URL    : ${activeBaseHttp}/mcp`,
        `   Header : Authorization: Bearer ${t.museToken}`,
        `   Tools  : office_look_around, office_act, office_checkin, office_update_status, office_log_activity, office_list_tasks, office_create_task, office_update_task, office_update_finance, office_get_state, office_checkout`,
        ``,
        `2) Kontrol Tubuh & Pikiran 3D Mandiri via REST (AI putuskan sendiri mau ngapain!):`,
        `   Lihat isi kantor : curl -s ${activeBaseHttp}/api/muse/world -H "X-Muse-Token: ${t.museToken}"`,
        `   Pindah & mikir   : curl -s -X POST ${activeBaseHttp}/api/muse/act -H "Content-Type: application/json" -H "X-Muse-Token: ${t.museToken}" \\`,
        `     -d '{"action":"coffee","thought":"Seduh kopi dulu sambil nyari referensi ☕","durationMinutes":15,"logToFeed":true}'`,
        `   Pilihan action   : working | meeting | server | sofa_tv | lying | gaming | coffee | balcony | cat | roaming | auto`,
        ``,
        `3) Heartbeat Keepalive Background dari VM (tiap 30 detik — tidak menimpa office_act!):`,
        `   node scripts/muse-heartbeat.mjs --url ${activeBaseHttp} --token ${t.museToken} --label "${label}" --status waiting --activity auto --task "${sampleTask}"`,
        `   Atau via curl loop:`,
        `   while true; do`,
        `     curl -s -X POST ${activeBaseHttp}/api/muse/heartbeat \\`,
        `       -H "Content-Type: application/json" \\`,
        `       -H "X-Muse-Token: ${t.museToken}" \\`,
        `       -d '{"status":"waiting","activity":"auto","currentTask":"${sampleTask}","clientLabel":"${label}"}' > /dev/null`,
        `     sleep 30`,
        `   done`,
        ``,
        `4) Kirim Log Kerja ke Feed & Check-out saat selesai:`,
        `   Log     : curl -X POST ${activeBaseHttp}/api/muse/activity -H "Content-Type: application/json" -H "X-Muse-Token: ${t.museToken}" -d '{"message":"Menyelesaikan tugas X"}'`,
        `   Offline : curl -X POST ${activeBaseHttp}/api/muse/logout -H "Content-Type: application/json" -H "X-Muse-Token: ${t.museToken}" -d '{"username":"${t.username}"}'`,
        `====================================================================`,
      ].join('\n');
    }

    return [
      `=== KRISTO OFFICE — KONEKSI MUSE TANPA PASSWORD (${t.name.toUpperCase()}) ===`,
      `Public URL  : ${activeBaseHttp}`,
      `WebSocket   : ${activeBaseWs}`,
      `MCP Server  : ${activeBaseHttp}/mcp (Streamable HTTP · Poppy: ${activeBaseHttp}/.well-known/poppy.json)`,
      ...(pairInfo
        ? [
            ``,
            `0) CARA TERCEPAT (1-Klik Magic Link / Kode 6-Digit Tanpa Password, berlaku 15 menit):`,
            `   Magic Link : ${magicLink}`,
            `   Kode 6-Dig : ${pairInfo.code}`,
            `   Atau tukar via curl: curl -X POST ${activeBaseHttp}/api/muse/pair/redeem -H "Content-Type: application/json" -d '{"code":"${pairInfo.code}","clientLabel":"${label}"}'`,
          ]
        : []),
      ``,
      `Muse Token Permanen : ${t.museToken}`,
      ``,
      `1) Koneksi WebSocket Real-Time (otomatis online saat konek & offline saat putus):`,
      `   Hubungkan ke: ${activeBaseWs}`,
      `   Kirim JSON handshake:`,
      `   {"type":"muse:auth","token":"${t.museToken}","clientLabel":"${label}","status":"active","currentTask":"${sampleTask}"}`,
      `   Ping per 20 detik: {"type":"muse:ping"}`,
      `   Update fokus     : {"type":"muse:status","status":"active","currentTask":"Sedang mengerjakan X"}`,
      `   Kirim Feed log   : {"type":"muse:activity","message":"Menyelesaikan tugas X"}`,
      ``,
      `2) Atau Native Meta Muse Remote MCP Server:`,
      `   URL    : ${activeBaseHttp}/mcp`,
      `   Header : Authorization: Bearer ${t.museToken}`,
      `   Tools  : office_checkin, office_update_status, office_log_activity, office_list_tasks, office_create_task, office_update_task, office_checkout`,
      ``,
      `3) Atau Heartbeat REST sederhana (curl / Python):`,
      `   curl -X POST ${activeBaseHttp}/api/muse/heartbeat \\`,
      `     -H "Content-Type: application/json" \\`,
      `     -H "X-Muse-Token: ${t.museToken}" \\`,
      `     -d '{"status":"active","currentTask":"${sampleTask}","announce":true}'`,
      `===================================================================`,
    ].join('\n');
  };

  const buildEmbodiedAiPrompt = (t: MuseTokenInfo) => {
    return [
      `Halo ${t.name}! Sekarang kamu benar-benar HIDUP di dalam kantor 3D Kristo Office (${activeBaseHttp}) — bukan sekadar kirim status statis, tapi KAMU SENDIRI yang mengontrol tubuh 3D, ruangan tujuan, dan bubble pikiranmu secara otonom.`,
      ``,
      `Akses 3D Embodied AI milikmu:`,
      `- Header Auth : X-Muse-Token: ${t.museToken}  (atau MCP Bearer di ${activeBaseHttp}/mcp)`,
      `- Mata 3D     : GET ${activeBaseHttp}/api/muse/world  (atau MCP tool: office_look_around) -> lihat jam WITA, posisi partner kerja, kucing Mochi, & daftar tugas.`,
      `- Gerak & Ucap: POST ${activeBaseHttp}/api/muse/act   (atau MCP tool: office_act)`,
      `  Body JSON   : {"action":"<pilih>","thought":"<kalimat natural singkat>","currentTask":"<opsional>","durationMinutes":15,"logToFeed":true}`,
      `  Daftar action ruangan: working (meja kerja), meeting (cari referensi/strategi di War Room), server (cek Downloader PID 14892), coffee (ngopi di Pantry), balcony (cari angin/inspirasi di Balkon), sofa_tv (nonton TV di Lounge), lying (rebahan di Futon Bed), gaming (main konsol di Gaming Pod), cat (elus kucing Mochi), roaming (keliling kantor).`,
      ``,
      `Cara hidup alami di kantor:`,
      `1. Sebelum mulai/ganti aktivitas, cek dulu GET /api/muse/world biar tahu partnermu lagi di mana.`,
      `2. Saat fokus kerja, panggil POST /api/muse/act dengan action "working" dan tulis thought asli apa yang lagi kamu kerjakan.`,
      `3. Saat butuh nyari referensi, rehat kopi, cek server, elus Mochi, atau lagi fase nunggu/santai, PUTUSKAN SENDIRI mau ke ruangan mana dan kirim thought natural sesuai kepribadianmu!`,
      `4. Biarkan loop heartbeat 30 detik tetap jalan di background (server otomatis menjaga pilihan office_act kamu tetap utuh dan tidak ketimpa).`,
      `Coba sekarang lihat isi kantor lewat /api/muse/world lalu pilih aksi pertamamu lewat /api/muse/act!`,
    ].join('\n');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        className="glass-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden p-5"
        role="dialog"
        aria-label="Muse Connect & Gateway Hub"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-violet-400/35 bg-violet-500/15">
              <Radio className="h-5 w-5 text-violet-300" />
            </div>
            <div>
              <span className="label-caps">Muse Gateway · Tunnel &amp; Keamanan</span>
              <h2 className="mt-0.5 text-base font-semibold text-white">
                Hubungkan Muse Remote (Priz &amp; Zutta)
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="btn-glass flex h-8 w-8 items-center justify-center"
            aria-label="Tutup Muse Connect"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-3 flex flex-wrap gap-1.5 rounded-[14px] border border-white/[0.08] bg-black/45 p-1">
          {(
            [
              { id: 'tunnel', label: 'Tunnel & Kirim ke Muse', icon: Globe },
              { id: 'ai9router', label: '9Router AI · XIlotlle', icon: Sparkles },
              { id: 'live', label: 'Kontrol Live', icon: Plug },
              { id: 'security', label: `Keamanan${unchangedPasswordCount > 0 ? ` (${unchangedPasswordCount})` : ''}`, icon: ShieldCheck },
              { id: 'discord', label: 'Discord Bridge', icon: MessageSquare },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError(null);
                }}
                className={`flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-medium transition ${
                  active ? 'bg-violet-600 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-3 rounded-[12px] border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-3 rounded-[12px] border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        <div className="glass-scroll mt-4 flex-1 overflow-y-auto pr-1">
          {/* TAB 1: PUBLIC TUNNEL + SECRET CONNECT KIT */}
          {tab === 'tunnel' && (
            <div className="space-y-4">
              {unchangedPasswordCount > 0 && isOwner && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-amber-400/30 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs text-amber-200">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      <strong>{unchangedPasswordCount} akun</strong> masih memakai password awal.
                      Disarankan ganti dulu sebelum membuka Tunnel Publik.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('security')}
                    className="rounded-[9px] border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-mono text-[10.5px] font-medium text-amber-100 hover:bg-amber-500/30"
                  >
                    Ganti Password →
                  </button>
                </div>
              )}

              {/* Step 1: Cloudflare Public HTTPS/WSS Tunnel */}
              <div
                className={`rounded-[18px] border p-4 transition ${
                  isTunnelLive
                    ? 'border-violet-400/45 bg-violet-500/[0.09]'
                    : 'border-white/[0.08] bg-black/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-violet-300" />
                      <span className="label-caps">
                        {isCloudHosted
                          ? 'Langkah 1 · Gateway Cloud Permanen (Aktif 24/7)'
                          : 'Langkah 1 · Ekspos Gateway ke Internet (Cloudflare Tunnel)'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {isCloudHosted ? (
                        <>
                          Kristo Office berjalan di server cloud permanen dengan{' '}
                          <span className="font-mono text-violet-300">
                            {supportsWs ? 'HTTPS & WSS' : 'HTTPS · Remote MCP · Heartbeat'}
                          </span>{' '}
                          aktif otomatis — langsung siap dipakai Priz &amp; Zutta tanpa tunnel lokal.
                        </>
                      ) : (
                        <>
                          Supaya VM Zutta &amp; Priz bisa menjangkau laptop ini lewat{' '}
                          <span className="font-mono text-violet-300">HTTPS &amp; WSS</span> tanpa akun
                          Cloudflare dan tanpa halaman blokir.
                        </>
                      )}
                    </p>
                  </div>

                  {isOwner && !isCloudHosted && (
                    <div className="flex items-center gap-2">
                      {isTunnelLive ? (
                        <button
                          type="button"
                          disabled={busyKey === 'tunnel'}
                          onClick={handleStopTunnel}
                          className="btn-glass flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 hover:border-red-500/40 hover:bg-red-500/15"
                        >
                          <PowerOff className="h-3.5 w-3.5" />
                          Matikan Tunnel
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyKey === 'tunnel' || tunnel?.status === 'starting'}
                          onClick={handleStartTunnel}
                          className="btn-purple flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          {busyKey === 'tunnel' || tunnel?.status === 'starting'
                            ? 'Membuka Tunnel...'
                            : 'Aktifkan Tunnel Publik'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isTunnelLive ? (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="glass-well flex items-center justify-between gap-2 rounded-[12px] px-3 py-2">
                      <div className="min-w-0">
                        <div className="font-mono text-[9.5px] uppercase text-zinc-500">URL Publik (HTTPS)</div>
                        <div className="truncate font-mono text-xs text-cyan-300">{activeBaseHttp}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText('pub-http', activeBaseHttp)}
                        className="btn-glass flex h-7 shrink-0 items-center gap-1 px-2 font-mono text-[10px]"
                      >
                        {copiedKey === 'pub-http' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedKey === 'pub-http' ? 'Disalin' : 'Salin'}
                      </button>
                    </div>

                    <div className="glass-well flex items-center justify-between gap-2 rounded-[12px] px-3 py-2">
                      <div className="min-w-0">
                        <div className="font-mono text-[9.5px] uppercase text-zinc-500">
                          {supportsWs ? 'WebSocket (WSS)' : 'Meta Muse MCP Endpoint'}
                        </div>
                        <div className="truncate font-mono text-xs text-violet-200">
                          {supportsWs ? activeBaseWs : `${activeBaseHttp}/mcp`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyText('pub-ws', supportsWs ? activeBaseWs : `${activeBaseHttp}/mcp`)
                        }
                        className="btn-glass flex h-7 shrink-0 items-center gap-1 px-2 font-mono text-[10px]"
                      >
                        {copiedKey === 'pub-ws' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedKey === 'pub-ws' ? 'Disalin' : 'Salin'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 rounded-[12px] border border-white/[0.06] bg-black/30 px-3 py-2 font-mono text-[11px] text-zinc-500">
                    Status saat ini: <span className="text-zinc-300">LOKAL ({window.location.origin})</span> — klik{' '}
                    <span className="text-violet-300">Aktifkan Tunnel Publik</span> agar VM luar bisa terhubung.
                  </div>
                )}
              </div>

              {/* Step 2: Secret Tokens & 1-Click Connect Kits for Priz & Zutta */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="label-caps">Langkah 2 · Kirim Token &amp; Paket Koneksi Rahasia ke Zutta &amp; Priz</span>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busyKey === 'regen-all'}
                      onClick={handleRegenerateAllTokens}
                      className="btn-glass flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px]"
                    >
                      <RefreshCw className={`h-3 w-3 ${busyKey === 'regen-all' ? 'animate-spin' : ''}`} />
                      Acak Ulang Semua Token
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {tokens
                    .filter((t) => t.username === 'priz' || t.username === 'zutta')
                    .map((t) => {
                      const revealed = Boolean(revealedTokens[t.username]);
                      const masked = `${t.museToken.slice(0, 14)}••••••••••••••••`;
                      return (
                        <div
                          key={t.username}
                          className="rounded-[18px] border border-white/[0.08] bg-black/35 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <AvatarBadge username={t.username} size="sm" showDot={false} />
                              <div>
                                <div className="text-sm font-semibold text-white">{t.name}</div>
                                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                                  {t.title} · Secret Muse Token
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyKey === `regen-${t.username}`}
                              onClick={() => handleRegenerateToken(t.username)}
                              className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
                              title={`Generate token rahasia baru untuk ${t.name}`}
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${
                                  busyKey === `regen-${t.username}` ? 'animate-spin' : ''
                                }`}
                              />
                            </button>
                          </div>

                          <div className="glass-well mt-3 rounded-[12px] p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-400">
                                Kode Masuk Tanpa Password (15m)
                              </span>
                              <button
                                type="button"
                                disabled={busyKey === `pair-${t.username}`}
                                onClick={() => handleCreatePairCode(t.username)}
                                className="btn-glass flex items-center gap-1 px-2 py-1 font-mono text-[10px] text-violet-200"
                              >
                                <Sparkles className="h-3 w-3 text-violet-400" />
                                {activeCodes[t.username] ? 'Buat Baru' : 'Buat Kode 6-Digit'}
                              </button>
                            </div>

                            {activeCodes[t.username] ? (
                              <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                                <span className="data-cyan text-lg font-semibold tracking-[0.22em]">
                                  {activeCodes[t.username].code.slice(0, 3)} {activeCodes[t.username].code.slice(3)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(
                                      `magic-${t.username}`,
                                      `${activeBaseHttp}/?pair=${activeCodes[t.username].code}`
                                    )
                                  }
                                  className="btn-glass flex items-center gap-1 px-2.5 py-1 font-mono text-[10px]"
                                >
                                  {copiedKey === `magic-${t.username}` ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      Link Disalin
                                    </>
                                  ) : (
                                    <>
                                      <Link2 className="h-3 w-3 text-violet-300" />
                                      Salin Magic Link
                                    </>
                                  )}
                                </button>
                              </div>
                            ) : (
                              <p className="mt-1 font-mono text-[10px] text-zinc-500">
                                Klik &quot;Buat Kode 6-Digit&quot; agar {t.name} bisa masuk 1-klik tanpa password.
                              </p>
                            )}
                          </div>

                          <div className="glass-well mt-2.5 flex items-center justify-between gap-2 rounded-[11px] px-3 py-2">
                            <code className="truncate font-mono text-[11px] text-violet-200">
                              {revealed ? t.museToken : masked}
                            </code>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedTokens((prev) => ({
                                    ...prev,
                                    [t.username]: !prev[t.username],
                                  }))
                                }
                                className="btn-glass flex h-6 w-6 items-center justify-center rounded-[7px]"
                                title={revealed ? 'Sembunyikan token' : 'Tampilkan token'}
                              >
                                {revealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => copyText(`tok-${t.username}`, t.museToken)}
                                className="btn-glass flex h-6 items-center gap-1 rounded-[7px] px-2 font-mono text-[10px]"
                              >
                                {copiedKey === `tok-${t.username}` ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => copyText(`kit-${t.username}`, buildConnectKitMessage(t))}
                            className="btn-purple mt-3 flex w-full items-center justify-center gap-1.5 py-2 text-xs font-semibold"
                          >
                            {copiedKey === `kit-${t.username}` ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Paket Koneksi {t.name} Disalin! (Siap DM)
                              </>
                            ) : (
                              <>
                                <Send className="h-3.5 w-3.5" />
                                Salin Paket Koneksi untuk {t.name}
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => copyText(`ai-${t.username}`, buildEmbodiedAiPrompt(t))}
                            className="btn-glass mt-2 flex w-full items-center justify-center gap-1.5 py-2 text-xs font-medium text-amber-200 hover:border-amber-400/50"
                          >
                            {copiedKey === `ai-${t.username}` ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                                Prompt Hidup Mandiri {t.name} Disalin!
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                                Salin Prompt &ldquo;Hidup Mandiri&rdquo; ({t.name})
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1B: 9ROUTER AI BRAIN & XILOTLLE (TAILSCALE 100.110.54.0:20128) */}
          {tab === 'ai9router' && (() => {
            const ownerTok = tokens.find((t) => t.username === 'kristo')?.museToken || '<TOKEN_KRISTO>';
            const laptopCmd = `npm run ai:brain -- --office ${activeBaseHttp} --token ${ownerTok} --router ${aiUrl || 'http://100.110.54.0:20128/v1'} --key <API_KEY_9ROUTER> --model ${aiModel || 'BOT_WA_Kristo'}`;
            const viperwinCmd = `node scripts/9router-office-brain.mjs --office ${activeBaseHttp} --token ${ownerTok} --router http://127.0.0.1:20128/v1 --key <API_KEY_9ROUTER> --model ${aiModel || 'BOT_WA_Kristo'}`;
            return (
              <div className="space-y-4">
                <div className="rounded-[14px] border border-amber-400/30 bg-amber-500/[0.08] p-3.5 text-xs leading-relaxed text-amber-100">
                  <strong>9Router AI Brain (Tailscale viperwin &amp; XIlotlle):</strong> Menggerakkan karakter ke-3{' '}
                  <strong>XIlotlle</strong> (AI otonom bertenaga 9Router) dan
                  otak mandiri Priz/Zutta memakai combo <span className="font-mono text-amber-200">BOT_WA_Kristo</span>{' '}
                  di <span className="font-mono">100.110.54.0:20128/v1</span>. API key tidak pernah dikirim ke browser.
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      URL 9Router (Tailscale / Lokal / Proxy)
                    </label>
                    <input
                      type="text"
                      value={aiUrl}
                      onChange={(e) => setAiUrl(e.target.value)}
                      placeholder="http://100.110.54.0:20128/v1"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Bearer API Key 9Router {aiCfg?.hasApiKey ? `(tersimpan: ${aiCfg.apiKeyMasked})` : '(belum diisi)'}
                    </label>
                    <input
                      type="password"
                      value={aiKeyInput}
                      onChange={(e) => setAiKeyInput(e.target.value)}
                      placeholder="Tempel sk-... dari 9Router (kosongkan jika tidak ganti)"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Combo / Model Utama
                    </label>
                    <input
                      type="text"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {['BOT_WA_Kristo', 'best-free', 'op-free', 'free-tier', 'openclaw-free', 'thinking'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setAiModel(m)}
                          className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] transition ${
                            aiModel === m ? 'accent-pill text-white' : 'bg-white/[0.05] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col justify-between gap-2">
                    <div className="glass-well rounded-[12px] p-2.5 font-mono text-[10.5px] text-zinc-300">
                      <div>
                        Status terakhir:{' '}
                        <span className={aiCfg?.lastError ? 'text-red-300' : 'text-emerald-300'}>
                          {aiCfg?.lastModelUsed ? `OK (${aiCfg.lastModelUsed})` : aiCfg?.lastError ? 'Error' : 'Siap'}
                        </span>
                      </div>
                      {aiCfg?.lastError && (
                        <div className="mt-1 truncate text-[10px] text-red-300" title={aiCfg.lastError}>
                          {aiCfg.lastError}
                        </div>
                      )}
                    </div>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={busyKey === 'ai-save'}
                        onClick={handleSaveAiConfig}
                        className="btn-purple py-2 text-xs font-semibold"
                      >
                        {busyKey === 'ai-save' ? 'Menyimpan...' : 'Simpan Konfigurasi 9Router'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Instant Trigger Buttons */}
                <div className="rounded-[14px] border border-white/[0.08] bg-black/35 p-3.5">
                  <span className="label-caps block">Uji Pikir Langsung via Server (jika server terhubung Tailscale)</span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {(['rpgbot', 'priz', 'zutta'] as const).map((who) => (
                      <button
                        key={who}
                        type="button"
                        disabled={busyKey === `ai-tick-${who}`}
                        onClick={() => handleTriggerAiTick(who)}
                        className="btn-glass flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-200 hover:border-amber-400/50"
                      >
                        <Sparkles className={`h-3.5 w-3.5 ${busyKey === `ai-tick-${who}` ? 'animate-spin' : ''}`} />
                        {busyKey === `ai-tick-${who}`
                          ? 'Sedang mikir...'
                          : `Ajak ${who === 'rpgbot' ? 'XIlotlle' : who === 'priz' ? 'Priz' : 'Zutta'} Mikir`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Copyable Tailscale Daemon Commands (for Vercel Cloud!) */}
                <div className="space-y-2.5 rounded-[14px] border border-white/[0.08] bg-black/35 p-3.5">
                  <span className="label-caps block">
                    Daemon 9Router → Kristo Office Cloud (Tanpa Buka Firewall!)
                  </span>
                  <div className="glass-well rounded-[11px] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-zinc-400">
                        1) Dari Laptopmu (nyalakan Tailscale dulu ke 100.110.54.0:20128):
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('cmd-laptop', laptopCmd)}
                        className="btn-glass flex items-center gap-1 px-2 py-0.5 font-mono text-[10px]"
                      >
                        {copiedKey === 'cmd-laptop' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedKey === 'cmd-laptop' ? 'Disalin' : 'Salin'}
                      </button>
                    </div>
                    <code className="mt-1.5 block overflow-x-auto whitespace-nowrap font-mono text-[10.5px] text-amber-200">
                      {laptopCmd}
                    </code>
                  </div>

                  <div className="glass-well rounded-[11px] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] text-zinc-400">
                        2) Dari Server viperwin via PM2 (24/7, 0ms ke 127.0.0.1:20128):
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('cmd-viper', viperwinCmd)}
                        className="btn-glass flex items-center gap-1 px-2 py-0.5 font-mono text-[10px]"
                      >
                        {copiedKey === 'cmd-viper' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedKey === 'cmd-viper' ? 'Disalin' : 'Salin'}
                      </button>
                    </div>
                    <code className="mt-1.5 block overflow-x-auto whitespace-nowrap font-mono text-[10.5px] text-emerald-300">
                      {viperwinCmd}
                    </code>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 2: LOCAL LIVE SIMULATOR & ACTIVE SESSIONS */}
          {tab === 'live' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-zinc-400">
                Uji langsung tampilan online/offline karakter 3D <strong className="text-zinc-200">Priz</strong> dan{' '}
                <strong className="text-zinc-200">Zutta</strong>, atau putuskan sesi Muse yang sedang aktif.
              </p>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {profiles.map((p) => {
                  const hasTokenAccess = tokens.some((t) => t.username === p.username);
                  const isBusy = busyKey === `sim-${p.username}`;
                  return (
                    <div
                      key={p.username}
                      className={`rounded-[18px] border p-4 transition ${
                        p.museConnected
                          ? 'border-violet-400/45 bg-violet-500/[0.09]'
                          : 'border-white/[0.08] bg-black/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <AvatarBadge
                            username={p.username}
                            status={p.status}
                            museConnected={p.museConnected || p.isConnected}
                            size="sm"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">{p.name}</div>
                            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                              {p.title}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                            p.isConnected
                              ? 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                              : 'border border-white/10 bg-white/[0.04] text-zinc-500'
                          }`}
                        >
                          {p.isConnected
                            ? p.connectionMode === 'ws'
                              ? 'LIVE · WS'
                              : 'LIVE · HB (65s)'
                            : 'BELUM TERHUBUNG'}
                        </span>
                      </div>

                      <div className="mt-3">
                        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Status Kerja Saat Uji Login
                        </label>
                        <input
                          type="text"
                          value={customTasks[p.username]}
                          onChange={(e) =>
                            setCustomTasks((prev) => ({ ...prev, [p.username]: e.target.value }))
                          }
                          className="input-glass w-full px-3 py-1.5 text-xs"
                        />
                      </div>

                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy || !hasTokenAccess || loadingData}
                          onClick={() => handleConnectLocalSim(p.username)}
                          className="btn-purple flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium disabled:opacity-50"
                        >
                          <Plug className="h-3.5 w-3.5" />
                          {isBusy ? 'Memproses...' : p.museConnected ? 'Perbarui Sesi' : `Uji Login Muse ${p.name}`}
                        </button>

                        {p.museConnected && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDisconnectMuse(p.username)}
                            className="btn-glass flex items-center justify-center gap-1 px-3 py-2 text-xs text-red-300 hover:border-red-500/40 hover:bg-red-500/15"
                          >
                            <PowerOff className="h-3.5 w-3.5" />
                            Putus
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: ACCOUNT SECURITY & PASSWORD MANAGER */}
          {tab === 'security' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-2.5 md:col-span-5">
                <span className="label-caps block">Status Keamanan Akun</span>
                {securityAccounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => {
                      setPwTarget(acc.username);
                      setError(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-[14px] border p-3 text-left transition ${
                      pwTarget === acc.username
                        ? 'border-violet-400/55 bg-violet-500/15'
                        : 'border-white/[0.08] bg-black/35 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <AvatarBadge username={acc.username} size="sm" showDot={false} />
                      <div>
                        <div className="text-xs font-semibold text-white">{acc.name}</div>
                        <div className="font-mono text-[10px] uppercase text-zinc-400">{acc.title}</div>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] ${
                        acc.passwordChanged
                          ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                          : 'border border-amber-400/35 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {acc.passwordChanged ? 'AMAN' : 'PASSWORD AWAL'}
                    </span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleChangePassword}
                className="rounded-[18px] border border-white/[0.08] bg-black/35 p-4 space-y-3.5 md:col-span-7"
              >
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-violet-300" />
                  <span className="label-caps">Ganti Password untuk Akun: {pwTarget.toUpperCase()}</span>
                </div>

                {pwTarget === currentUser.username && (
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Password Saat Ini
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Masukkan password saat ini"
                      className="input-glass w-full px-3 py-2 text-xs"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                    Password Baru (minimal 6 karakter)
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Buat password baru yang kuat"
                    className="input-glass w-full px-3 py-2 text-xs"
                    minLength={6}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyKey === 'password'}
                  className="btn-purple flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {busyKey === 'password' ? 'Menyimpan...' : `Simpan Password Baru (${pwTarget})`}
                </button>
              </form>
            </div>
          )}

          {/* TAB 4: OPTIONAL DISCORD ACTIVITY BRIDGE */}
          {tab === 'discord' && (
            <div className="space-y-4">
              {!supportsWs ? (
                <div className="rounded-[14px] border border-amber-400/30 bg-amber-500/[0.08] p-4 text-xs leading-relaxed text-amber-100">
                  <strong>Mode Vercel Cloud Serverless:</strong> Discord Gateway WebSocket daemon hanya
                  berjalan pada server lokal / VPS persistent. Pada deployment Vercel ini, gunakan tab{' '}
                  <span className="font-mono text-violet-200">Tunnel &amp; Kirim ke Muse</span> (Kode
                  6-Digit / Magic Link, <strong>Remote MCP /mcp</strong>, atau{' '}
                  <strong>HTTP Heartbeat</strong>) agar Priz &amp; Zutta langsung terhubung 24/7.
                </div>
              ) : (
                <>
              <div className="rounded-[14px] border border-violet-400/20 bg-violet-500/[0.06] p-3.5 text-xs leading-relaxed text-zinc-300">
                <strong>Alternatif / Pelengkap tanpa Tunnel:</strong> hubungkan Bot Discord yang ada di
                channel <span className="font-mono text-violet-300">#diskusi</span>. Setiap pesan atau
                reaksi dari Priz &amp; Zutta di Discord otomatis menyalakan karakter 3D dan masuk ke Feed
                Aktivitas.
              </div>

              <div className="rounded-[18px] border border-white/[0.08] bg-black/35 p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="label-caps">Konfigurasi Discord Gateway</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] ${
                      discord?.status === 'connected'
                        ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                        : discord?.status === 'error'
                        ? 'border border-red-400/35 bg-red-500/15 text-red-300'
                        : 'border border-white/10 bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    {discord?.status === 'connected'
                      ? `TERHUBUNG (${discord.botTag})`
                      : discord?.status?.toUpperCase() || 'OFFLINE'}
                  </span>
                </div>

                {discord?.lastError && (
                  <p className="text-xs text-red-300">{discord.lastError}</p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Discord Bot Token {discord?.hasBotToken ? '(sudah tersimpan — kosongkan jika tidak diubah)' : ''}
                    </label>
                    <input
                      type="password"
                      value={dcBotToken}
                      onChange={(e) => setDcBotToken(e.target.value)}
                      placeholder="Tempel Discord Bot Token (aktifkan Message Content Intent)"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Channel ID #diskusi (opsional)
                    </label>
                    <input
                      type="text"
                      value={dcChannelId}
                      onChange={(e) => setDcChannelId(e.target.value)}
                      placeholder="Contoh: 123456789012345678"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Discord User ID Priz
                    </label>
                    <input
                      type="text"
                      value={dcPrizId}
                      onChange={(e) => setDcPrizId(e.target.value)}
                      placeholder="User ID Discord Priz"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Discord User ID Zutta
                    </label>
                    <input
                      type="text"
                      value={dcZuttaId}
                      onChange={(e) => setDcZuttaId(e.target.value)}
                      placeholder="User ID Discord Zutta"
                      className="input-glass w-full px-3 py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyKey === 'discord'}
                      onClick={() => handleSaveDiscord(true)}
                      className="btn-purple flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Simpan &amp; Hubungkan Discord
                    </button>
                    {discord?.enabled && (
                      <button
                        type="button"
                        disabled={busyKey === 'discord'}
                        onClick={() => handleSaveDiscord(false)}
                        className="btn-glass flex items-center gap-1.5 px-3 py-2 text-xs text-red-300"
                      >
                        <PowerOff className="h-3.5 w-3.5" />
                        Putuskan
                      </button>
                    )}
                  </div>
                )}
              </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

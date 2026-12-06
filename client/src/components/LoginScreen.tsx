import { useEffect, useState } from 'react';
import { KeyRound, Lock, LogIn, Radio, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { officeApi } from '../lib/api';
import { AvatarProvider } from '../lib/avatars';
import { formatRelativeWita, formatWitaClock } from '../lib/time';
import { usePreviewSocket } from '../hooks/useOfficeSocket';
import type { AuthUser, OfficeState, PreviewProfile } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface LoginScreenProps {
  onSuccess: (token: string, user: AuthUser, state: OfficeState) => void;
}

const ACCOUNTS = [
  {
    username: 'kristo',
    label: 'Kristo',
    role: 'Pemilik · Monitor',
    desc: 'Pantau ruang kantor 3D, buat kode masuk Muse & kelola tunnel',
  },
  {
    username: 'priz',
    label: 'Priz',
    role: 'Bos',
    desc: 'Login sebagai Bos — karakter Priz aktif di meja 3D',
  },
  {
    username: 'zutta',
    label: 'Zutta',
    role: 'Karyawan',
    desc: 'Login sebagai Karyawan — langsung tampil bekerja di 3D',
  },
] as const;

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [mode, setMode] = useState<'muse-code' | 'account' | 'muse-token'>('account');
  const [username, setUsername] = useState('kristo');
  const [password, setPassword] = useState('');
  const [pairCode, setPairCode] = useState('');
  const [museToken, setMuseToken] = useState('');
  const [museLabel, setMuseLabel] = useState('Muse Browser');
  const [museTask, setMuseTask] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [autoPairing, setAutoPairing] = useState(false);
  const [initialPreview, setInitialPreview] = useState<PreviewProfile[]>([]);
  const [initialAvatars, setInitialAvatars] = useState<Record<string, string>>({});
  const [clock, setClock] = useState(() => formatWitaClock(new Date()));

  const { profiles: livePreview, avatars: liveAvatars } = usePreviewSocket(true);
  const profiles = livePreview.length > 0 ? livePreview : initialPreview;
  const mergedAvatars = Object.keys(liveAvatars).length > 0 ? liveAvatars : initialAvatars;

  useEffect(() => {
    officeApi
      .getPreview()
      .then((res) => {
        setInitialPreview(res.profiles);
        if (res.avatars) setInitialAvatars(res.avatars);
      })
      .catch(() => {});

    const timer = window.setInterval(() => {
      setClock(formatWitaClock(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-redeem ?pair=XXXXXX Magic Link (ZERO password needed for Muse!)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get('pair');
    if (!urlCode) return;

    const clean = urlCode.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) return;

    // Clean ?pair from browser address bar immediately
    window.history.replaceState({}, '', window.location.pathname);
    setMode('muse-code');
    setPairCode(clean);
    setAutoPairing(true);
    setError(null);

    officeApi
      .redeemPairingCode({ code: clean, clientLabel: 'Muse Magic Link', status: 'active' })
      .then((res) => {
        onSuccess(res.token, res.user, res.state);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Magic Link sudah kedaluwarsa atau telah dipakai.');
      })
      .finally(() => {
        setAutoPairing(false);
      });
  }, [onSuccess]);

  const handleSelectAccount = (selectedUsername: string) => {
    setUsername(selectedUsername);
    setPassword('');
    setError(null);
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError('Masukkan password akun Anda.');
      return;
    }
    setLoading(true);
    try {
      const res = await officeApi.login(username.trim(), password, 'Web Kantor');
      onSuccess(res.token, res.user, res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke kantor.');
    } finally {
      setLoading(false);
    }
  };

  const handlePairCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = pairCode.replace(/\D/g, '');
    if (digits.length !== 6) {
      setError('Masukkan kode masuk 6 digit dari Kristo.');
      return;
    }
    setLoading(true);
    try {
      const res = await officeApi.redeemPairingCode({
        code: digits,
        clientLabel: museLabel.trim() || 'Muse Browser',
        status: 'active',
        currentTask: museTask.trim() || undefined,
      });
      onSuccess(res.token, res.user, res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode 6 digit tidak valid atau kedaluwarsa.');
    } finally {
      setLoading(false);
    }
  };

  const handleMuseTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!museToken.trim()) {
      setError('Masukkan Muse API Token rahasia dari Kristo terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const res = await officeApi.museLogin({
        token: museToken.trim(),
        clientLabel: museLabel.trim() || 'Muse Client',
        status: 'active',
        currentTask: museTask.trim() || undefined,
      });
      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${res.sessionToken}` },
      }).then((r) => r.json());
      onSuccess(res.sessionToken, meRes.user, res.state);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Token Muse tidak valid.');
    } finally {
      setLoading(false);
    }
  };

  const onlineCount = profiles.filter((p) => p.isConnected).length;

  return (
    <AvatarProvider avatars={mergedAvatars}>
      <div className="office-backdrop flex min-h-screen w-full max-w-[100vw] flex-col justify-between overflow-x-hidden p-3.5 sm:p-8">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-violet-400/35 bg-violet-500/15 shadow-[0_0_24px_rgba(139,92,246,0.28)]">
              <Sparkles className="h-5 w-5 text-violet-300" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">Kristo Office</h1>
              <p className="font-mono text-[11px] text-zinc-400">3D VIRTUAL OFFICE · MUSE GATEWAY</p>
            </div>
          </div>
          <div className="glass-well flex items-center gap-3 rounded-[12px] px-3.5 py-2">
            <span className="data-cyan text-xs font-medium">{clock.time}</span>
            <span className="font-mono text-[10px] tracking-wider text-zinc-500">WITA</span>
          </div>
        </header>

        <main className="mx-auto my-8 grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Live Presence Overview */}
          <section className="glass-card flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="label-caps">Status Koneksi Kantor</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                  <Radio
                    className={`h-3 w-3 ${onlineCount > 0 ? 'text-emerald-400' : 'text-zinc-500'}`}
                  />
                  <span className="data-cyan">{onlineCount}</span>/2 terhubung
                </span>
              </div>

              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">
                Masuk Kantor 3D — Muse Tanpa Password.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Untuk <strong>Priz</strong> &amp; <strong>Zutta</strong> (Meta Muse), cukup pakai{' '}
                <span className="font-mono text-xs text-violet-300">Kode Masuk 6-Digit</span>,{' '}
                <span className="font-mono text-xs text-violet-300">Magic Link</span>, atau{' '}
                <span className="font-mono text-xs text-violet-300">Remote MCP (/mcp)</span> tanpa
                perlu password sama sekali.
              </p>

              <div className="mt-6 space-y-3">
                {profiles.map((p) => {
                  const isLive = p.isConnected;
                  return (
                    <div
                      key={p.username}
                      className={`rounded-[16px] border p-3.5 transition-all ${
                        isLive
                          ? 'border-violet-400/40 bg-violet-500/[0.09]'
                          : 'border-white/[0.07] bg-white/[0.025]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <AvatarBadge
                          username={p.username}
                          status={isLive ? p.status : 'offline'}
                          museConnected={isLive}
                          size="md"
                          dimWhenOffline
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-white">{p.name}</span>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                                {p.title}
                              </span>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                                isLive
                                  ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                  : 'border border-white/10 bg-white/[0.04] text-zinc-500'
                              }`}
                            >
                              {isLive
                                ? p.connectionMode === 'ws'
                                  ? 'LIVE · WS'
                                  : 'LIVE · HB'
                                : 'BELUM TERHUBUNG'}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-zinc-400">
                            {isLive ? p.currentTask : 'Belum terhubung'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2 font-mono text-[10px] text-zinc-500">
                        <span>TERAKHIR AKTIF</span>
                        <span className="data-cyan">{formatRelativeWita(p.lastActiveAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-well mt-6 rounded-[14px] p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                <ShieldCheck className="h-4 w-4 text-violet-400" />
                <span>Mendukung Meta Muse MCP &amp; Poppy v1.0</span>
              </div>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-zinc-500">
                /mcp · /.well-known/poppy.json · /api/muse/pair/redeem
              </p>
            </div>
          </section>

          {/* Right: Login Panel */}
          <section className="glass-card p-6 sm:p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="label-caps">Autentikasi Kantor</span>
                <h2 className="mt-1 text-xl font-semibold text-white">Pilih Cara Masuk</h2>
              </div>

              <div className="grid w-full grid-cols-3 gap-1 rounded-[12px] border border-white/[0.08] bg-black/45 p-1 sm:flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setMode('muse-code');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1 rounded-[9px] px-2 py-1.5 text-[11px] font-medium transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    mode === 'muse-code'
                      ? 'accent-pill text-white shadow'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Kode Muse</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('account');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1 rounded-[9px] px-2 py-1.5 text-[11px] font-medium transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    mode === 'account'
                      ? 'accent-pill text-white shadow'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Akun Web</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('muse-token');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1 rounded-[9px] px-2 py-1.5 text-[11px] font-medium transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    mode === 'muse-token'
                      ? 'accent-pill text-white shadow'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Token</span>
                </button>
              </div>
            </div>

            {autoPairing ? (
              <div className="mt-10 flex flex-col items-center justify-center gap-3 py-12 text-center">
                <span className="h-3 w-3 animate-ping rounded-full bg-violet-400" />
                <p className="text-sm font-medium text-white">
                  Memverifikasi Magic Link &amp; menyalakan karakter 3D...
                </p>
              </div>
            ) : mode === 'muse-code' ? (
              <form onSubmit={handlePairCodeSubmit} className="mt-6 space-y-4">
                <div className="rounded-[14px] border border-violet-400/25 bg-violet-500/[0.08] p-3.5 text-xs leading-relaxed text-zinc-300">
                  <strong>Masuk Muse Tanpa Password:</strong> minta <strong>Kode 6-Digit</strong>{' '}
                  (atau <strong>Magic Link</strong>) dari Kristo di menu <em>Muse Connect</em>. Kode
                  berlaku 15 menit dan hanya bisa dipakai 1 kali.
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Kode Masuk 6-Digit
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    value={pairCode}
                    onChange={(e) => setPairCode(e.target.value.replace(/[^\d\s-]/g, ''))}
                    placeholder="Contoh: 482915"
                    className="input-glass data-cyan w-full px-4 py-3 text-center text-2xl font-semibold tracking-[0.35em]"
                    autoComplete="one-time-code"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Label Client Muse
                    </label>
                    <input
                      type="text"
                      value={museLabel}
                      onChange={(e) => setMuseLabel(e.target.value)}
                      placeholder="Muse Zutta Browser"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Sedang Mengerjakan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={museTask}
                      onChange={(e) => setMuseTask(e.target.value)}
                      placeholder="Contoh: Riset JumpTask"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-[12px] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-purple flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {loading ? 'Menghubungkan Muse...' : 'Masuk Kantor Tanpa Password'}
                </button>
              </form>
            ) : mode === 'account' ? (
              <form onSubmit={handleAccountSubmit} className="mt-6 space-y-5">
                <div>
                  <span className="mb-2.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Pilih Akun
                  </span>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {ACCOUNTS.map((acc) => {
                      const selected = username === acc.username;
                      return (
                        <button
                          key={acc.username}
                          type="button"
                          onClick={() => handleSelectAccount(acc.username)}
                          className={`rounded-[15px] border p-3 text-left transition ${
                            selected
                              ? 'border-violet-400/60 bg-violet-500/15 shadow-[0_0_24px_rgba(139,92,246,0.2)]'
                              : 'border-white/[0.08] bg-white/[0.025] hover:border-white/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <AvatarBadge username={acc.username} size="sm" showDot={false} />
                              <div>
                                <span className="block text-sm font-semibold text-white">
                                  {acc.label}
                                </span>
                                <span className="block font-mono text-[9.5px] uppercase tracking-wider text-violet-300/90">
                                  {acc.role}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`h-2 w-2 rounded-full ${
                                selected ? 'bg-violet-400' : 'bg-zinc-600'
                              }`}
                            />
                          </div>
                          <p className="mt-2 text-[11px] leading-snug text-zinc-400">{acc.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Username
                    </label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="kristo / priz / zutta"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                      autoComplete="username"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password akun"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-[12px] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-purple flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  {loading ? 'Memverifikasi...' : `Masuk sebagai ${username || 'Akun'}`}
                </button>

                <div className="flex items-center justify-center gap-1.5 font-mono text-[11px] text-zinc-500">
                  <Lock className="h-3 w-3 text-violet-400" />
                  <span>Untuk Muse (Priz/Zutta), gunakan tab Kode Muse (Tanpa Password)</span>
                </div>
              </form>
            ) : (
              <form onSubmit={handleMuseTokenSubmit} className="mt-6 space-y-4">
                <div className="rounded-[14px] border border-violet-400/20 bg-violet-500/[0.06] p-3.5 text-xs leading-relaxed text-zinc-300">
                  Masukkan <span className="font-mono text-violet-300">Muse API Token</span> rahasia
                  yang dibuat oleh Kristo untuk masuk langsung tanpa password.
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                    Muse API Token Rahasia
                  </label>
                  <input
                    type="password"
                    value={museToken}
                    onChange={(e) => setMuseToken(e.target.value)}
                    placeholder="Tempel token muse_priz_... atau muse_zutta_..."
                    className="input-glass w-full px-3.5 py-2.5 font-mono text-xs"
                    autoComplete="off"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Label Client Muse
                    </label>
                    <input
                      type="text"
                      value={museLabel}
                      onChange={(e) => setMuseLabel(e.target.value)}
                      placeholder="Muse Zutta VM"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                      Sedang Mengerjakan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={museTask}
                      onChange={(e) => setMuseTask(e.target.value)}
                      placeholder="Contoh: Riset JumpTask"
                      className="input-glass w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-[12px] border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-purple flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  {loading ? 'Menyambungkan Muse...' : 'Login dengan Muse Token'}
                </button>
              </form>
            )}
          </section>
        </main>

        <footer className="mx-auto w-full max-w-5xl text-center font-mono text-[11px] text-zinc-600">
          KRISTO OFFICE · 3D VIRTUAL OFFICE · PASSWORDLESS MUSE &amp; MCP GATEWAY
        </footer>
      </div>
    </AvatarProvider>
  );
}

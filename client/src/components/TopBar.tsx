import { useEffect, useState } from 'react';
import { Box, Download, Globe, ImagePlus, LogOut, Palette, PlugZap, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { SocketStatus, SyncTransport } from '../hooks/useOfficeSocket';
import { formatWitaClock } from '../lib/time';
import type { AgentProfile, AuthUser, TunnelStatus } from '../types';
import { AvatarBadge } from './AvatarBadge';

export type Studio3DMode = 'collapsed' | 'compact' | 'expanded';
export type OfficeTheme = 'amber' | 'emerald' | 'sky';

const THEME_LABELS: Record<OfficeTheme, string> = {
  amber: 'Warm Gold',
  emerald: 'Emerald',
  sky: 'Obsidian Sky',
};

interface TopBarProps {
  user: AuthUser;
  profiles: AgentProfile[];
  socketStatus: SocketStatus;
  syncTransport?: SyncTransport;
  tunnel?: TunnelStatus | null;
  studio3DMode: Studio3DMode;
  theme: OfficeTheme;
  onCycleTheme: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onToggle3DMode: () => void;
  onOpenMuseConnect: () => void;
  onOpenCustomAvatars: () => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  profiles,
  socketStatus,
  syncTransport = 'ws',
  tunnel,
  studio3DMode,
  theme,
  onCycleTheme,
  canInstallApp = false,
  onInstallApp,
  onToggle3DMode,
  onOpenMuseConnect,
  onOpenCustomAvatars,
  onLogout,
}: TopBarProps) {
  const [clock, setClock] = useState(() => formatWitaClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatWitaClock(new Date())), 1000);
    return () => clearInterval(id);
  }, []);

  const isConnected = socketStatus === 'connected';
  const liveConnectedCount = profiles.filter((p) => p.isConnected).length;
  const isCloudHosted = !['localhost', '127.0.0.1'].includes(window.location.hostname);

  return (
    <header className="glass-card flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
      {/* Left: Brand & Honest Live Presence Chip */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <div className="accent-pill-soft relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] border sm:h-9 sm:w-9 sm:rounded-[12px]">
          <Sparkles className="h-4 w-4 text-amber-200" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <h1 className="shrink-0 text-[13.5px] font-semibold tracking-tight text-white sm:text-[15px]">
              Kristo<span className="hidden sm:inline"> Office</span>
            </h1>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] sm:gap-1.5 sm:px-2.5 sm:text-[10px] ${
                liveConnectedCount > 0
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400'
              }`}
              title="Hanya menghitung koneksi aktif atau heartbeat < 65 detik"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  liveConnectedCount > 0 ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              <span className="hidden sm:inline">TERHUBUNG</span>
              <span className="data-cyan">{liveConnectedCount}</span>/{Math.max(2, profiles.length)}
            </span>
          </div>
          <p className="hidden font-mono text-[9.5px] uppercase tracking-[0.14em] text-zinc-500 sm:block">
            Dashboard Kantor Virtual · Real-Time Monitor
          </p>
        </div>

        {/* Ultra-wide 2xl+ mini presence pills (max 3 core/live agents to prevent header overflow) */}
        <div className="ml-1 hidden min-w-0 items-center gap-1.5 overflow-hidden 2xl:flex">
          {profiles
            .filter((p) => p.isConnected || p.username === 'priz' || p.username === 'zutta' || p.username === 'rpgbot')
            .slice(0, 4)
            .map((p) => (
              <div
                key={p.username}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-0.5 font-mono text-[10px] transition ${
                  p.isConnected
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-zinc-100'
                    : 'border-white/[0.07] bg-white/[0.02] text-zinc-500'
                }`}
              >
                <AvatarBadge
                  username={p.username}
                  status={p.isConnected ? p.status : 'offline'}
                  museConnected={p.isConnected}
                  size="xs"
                  dimWhenOffline
                />
                <span className="whitespace-nowrap">{p.name}</span>
                <span className={`whitespace-nowrap ${p.isConnected ? 'text-emerald-300' : 'text-zinc-600'}`}>
                  · {p.isConnected ? (p.connectionMode === 'ws' ? 'LIVE WS' : 'LIVE HB') : 'OFF'}
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Right: Compact Mobile Single-Row Controls + Full Desktop Controls */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {/* Desktop 3D Studio Toggle */}
        <button
          type="button"
          onClick={onToggle3DMode}
          className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[12px] border px-2.5 py-1.5 text-xs font-medium transition lg:flex ${
            studio3DMode !== 'collapsed'
              ? 'accent-pill-soft'
              : 'border-white/[0.09] bg-white/[0.04] text-zinc-400 hover:text-white'
          }`}
          title="Buka atau ciutkan panel 3D Studio"
        >
          <Box className="h-3.5 w-3.5" />
          <span className="hidden md:inline">
            {studio3DMode === 'collapsed' ? 'Buka 3D' : '3D Studio'}
          </span>
        </button>

        {/* Color Theme Switcher (Warm Gold / Emerald / Obsidian Sky) */}
        <button
          type="button"
          onClick={onCycleTheme}
          className="btn-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] sm:w-auto sm:gap-1.5 sm:px-2.5"
          title={`Ganti warna tema (aktif: ${THEME_LABELS[theme]})`}
          aria-label="Ganti warna tema"
        >
          <Palette className="h-3.5 w-3.5 text-amber-300" />
          <span className="hidden text-xs font-medium xl:inline">{THEME_LABELS[theme]}</span>
        </button>

        {/* Install Mobile/Desktop PWA App Button */}
        {canInstallApp && onInstallApp && (
          <button
            type="button"
            onClick={onInstallApp}
            className="btn-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] sm:w-auto sm:gap-1.5 sm:px-2.5"
            title="Install Kristo Office ke layar utama HP / PC"
            aria-label="Install Aplikasi"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span className="hidden text-xs font-medium md:inline">Install App</span>
          </button>
        )}

        {/* WITA Clock (Tablet/Desktop) */}
        <div className="glass-well hidden items-center gap-2 rounded-[12px] px-3 py-1.5 md:flex">
          <span className="data-cyan text-xs font-medium tracking-tight">{clock.time}</span>
          <span className="font-mono text-[10px] text-zinc-500">WITA</span>
          <span className="hidden border-l border-white/10 pl-2 font-mono text-[10px] text-zinc-400 xl:inline">
            {clock.dateStr}
          </span>
        </div>

        {/* Sync Connection Status (Hidden on tiny phones since header already shows live dot) */}
        <div
          className={`hidden items-center gap-1.5 rounded-[12px] border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider sm:flex ${
            isConnected
              ? 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-300'
              : 'border-amber-500/25 bg-amber-500/[0.08] text-amber-300'
          }`}
          title={
            syncTransport === 'poll'
              ? `Sinkronisasi Cloud real-time: ${socketStatus}`
              : `WebSocket layar ini: ${socketStatus}`
          }
        >
          {isConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          <span className="hidden lg:inline">{isConnected ? 'Terhubung' : 'Menyambung'}</span>
        </div>

        {/* Custom Character Photos Button (hidden on < sm since accessible in Tim -> Meja -> Ganti Foto) */}
        <button
          type="button"
          onClick={onOpenCustomAvatars}
          className="btn-glass hidden h-8 w-8 shrink-0 items-center justify-center rounded-[10px] sm:flex sm:w-auto sm:gap-1.5 sm:px-2.5"
          title="Upload / Custom Gambar Karakter"
          aria-label="Foto Karakter"
        >
          <ImagePlus className="h-3.5 w-3.5 shrink-0 text-zinc-200" />
          <span className="hidden text-xs font-medium md:inline">Foto</span>
        </button>

        {/* Muse Connect Button */}
        <button
          type="button"
          onClick={onOpenMuseConnect}
          className="btn-purple flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-[10px] px-2.5 text-xs font-medium sm:h-auto sm:gap-1.5 sm:rounded-[12px] sm:px-3 sm:py-1.5"
        >
          {tunnel?.status === 'running' || isCloudHosted ? (
            <Globe className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <PlugZap className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="sm:hidden">Muse</span>
          <span className="hidden sm:inline">
            {isCloudHosted
              ? 'Muse · Cloud'
              : tunnel?.status === 'running'
              ? 'Muse · Publik'
              : 'Muse Connect'}
          </span>
        </button>

        {/* Active User & Logout (Always fits cleanly inside 360px mobile!) */}
        <div className="flex items-center gap-1.5 rounded-[10px] border border-white/[0.09] bg-white/[0.03] p-0.5 sm:gap-2 sm:rounded-[12px] sm:p-1">
          <div className="hidden sm:block">
            <AvatarBadge username={user.username} status="active" size="xs" showDot={false} />
          </div>
          <div className="hidden text-right lg:block">
            <div className="text-xs font-medium leading-tight text-white">{user.name}</div>
            <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-400">
              {user.title}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="btn-glass flex h-7 w-7 items-center justify-center rounded-[8px] text-zinc-300 hover:text-white"
            title="Keluar / Ganti Akun"
            aria-label="Keluar atau ganti akun"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}

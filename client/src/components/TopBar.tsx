import { useEffect, useState } from 'react';
import { Box, Download, Globe, ImagePlus, LogOut, PlugZap, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { SocketStatus, SyncTransport } from '../hooks/useOfficeSocket';
import { formatWitaClock } from '../lib/time';
import type { AgentProfile, AuthUser, TunnelStatus } from '../types';
import { AvatarBadge } from './AvatarBadge';

export type Studio3DMode = 'collapsed' | 'compact' | 'expanded';

interface TopBarProps {
  user: AuthUser;
  profiles: AgentProfile[];
  socketStatus: SocketStatus;
  syncTransport?: SyncTransport;
  tunnel?: TunnelStatus | null;
  studio3DMode: Studio3DMode;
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
    <header className="glass-card flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
      {/* Left: Brand & Honest Live Presence Chips */}
      <div className="flex items-center gap-3">
        <div className="relative flex h-9 w-9 items-center justify-center rounded-[12px] border border-violet-400/40 bg-gradient-to-br from-violet-500/30 to-violet-900/20 shadow-[0_0_24px_rgba(139,92,246,0.32)]">
          <Sparkles className="h-4 w-4 text-violet-200" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[15px] font-semibold tracking-tight text-white">Kristo Office</h1>
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] sm:inline-flex ${
                liveConnectedCount > 0
                  ? 'border-violet-400/35 bg-violet-500/15 text-violet-200'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400'
              }`}
              title="Hanya menghitung koneksi WebSocket aktif atau heartbeat < 65 detik"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  liveConnectedCount > 0 ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              TERHUBUNG <span className="data-cyan">{liveConnectedCount}</span>/2
            </span>
          </div>
          <p className="hidden font-mono text-[9.5px] uppercase tracking-[0.14em] text-zinc-500 sm:block">
            Dashboard Kantor Virtual · Real-Time Monitor
          </p>
        </div>

        {/* Honest mini presence pills (only on ultra-wide 2xl+ since Baris 1 already displays Priz & Zutta side by side) */}
        <div className="ml-1 hidden items-center gap-1.5 2xl:flex">
          {profiles.map((p) => (
            <div
              key={p.username}
              className={`flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-0.5 font-mono text-[10px] transition ${
                p.isConnected
                  ? 'border-violet-400/35 bg-violet-500/12 text-zinc-100'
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
              <span>{p.name}</span>
              <span className={p.isConnected ? 'text-emerald-300' : 'text-zinc-600'}>
                · {p.isConnected ? (p.connectionMode === 'ws' ? 'LIVE WS' : 'LIVE HB') : 'OFF'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right: 3D Studio Toggle + WITA Clock + WS Status + Foto + Muse Connect + User */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
        {/* Quick 3D Studio Collapse / Expand Toggle (Desktop) */}
        <button
          type="button"
          onClick={onToggle3DMode}
          className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[12px] border px-2.5 py-1.5 text-xs font-medium transition lg:flex ${
            studio3DMode !== 'collapsed'
              ? 'border-violet-400/40 bg-violet-500/15 text-violet-100'
              : 'border-white/[0.09] bg-white/[0.04] text-zinc-400 hover:border-violet-400/35 hover:text-white'
          }`}
          title="Buka atau ciutkan panel 3D Studio"
        >
          <Box className="h-3.5 w-3.5 text-violet-300" />
          <span className="hidden md:inline">
            {studio3DMode === 'collapsed' ? 'Buka 3D' : '3D Studio'}
          </span>
        </button>

        {/* Install Mobile/Desktop PWA App Button */}
        {canInstallApp && onInstallApp && (
          <button
            type="button"
            onClick={onInstallApp}
            className="btn-glass flex shrink-0 items-center gap-1.5 whitespace-nowrap border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-medium text-violet-100 hover:bg-violet-500/25"
            title="Install Kristo Office ke layar utama HP / PC"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-violet-300" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        )}

        {/* WITA Clock */}
        <div className="glass-well hidden items-center gap-2 rounded-[12px] px-3 py-1.5 sm:flex">
          <span className="data-cyan text-xs font-medium tracking-tight">{clock.time}</span>
          <span className="font-mono text-[10px] text-zinc-500">WITA</span>
          <span className="hidden border-l border-white/10 pl-2 font-mono text-[10px] text-zinc-400 lg:inline">
            {clock.dateStr}
          </span>
        </div>

        {/* Dashboard Sync Status */}
        <div
          className={`flex items-center gap-1.5 rounded-[12px] border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider ${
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
          <span className="hidden sm:inline">{isConnected ? 'Terhubung' : 'Menyambung'}</span>
        </div>

        {/* Custom Character Photos Button */}
        <button
          type="button"
          onClick={onOpenCustomAvatars}
          className="btn-glass flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-xs font-medium"
          title="Upload / Custom Gambar Karakter"
        >
          <ImagePlus className="h-3.5 w-3.5 shrink-0 text-violet-300" />
          <span className="hidden md:inline">Foto</span>
        </button>

        {/* Muse Connect / Tunnel / Security Button */}
        <button
          type="button"
          onClick={onOpenMuseConnect}
          className="btn-purple flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-xs font-medium sm:px-3"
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

        {/* Active User & Logout */}
        <div className="flex items-center gap-2 rounded-[12px] border border-white/[0.09] bg-white/[0.03] pl-1.5 pr-1.5 py-1">
          <AvatarBadge username={user.username} status="active" size="xs" showDot={false} />
          <div className="hidden text-right sm:block">
            <div className="text-xs font-medium leading-tight text-white">{user.name}</div>
            <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-400">
              {user.title}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px] text-zinc-400 hover:text-white"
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

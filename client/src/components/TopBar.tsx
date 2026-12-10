import { useEffect, useState } from 'react';
import {
  Activity,
  Box,
  Download,
  Globe,
  ImagePlus,
  KanbanSquare,
  LogOut,
  Palette,
  PlugZap,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { SocketStatus, SyncTransport } from '../hooks/useOfficeSocket';
import { formatWitaClock } from '../lib/time';
import type { AgentProfile, AuthUser, TunnelStatus } from '../types';
import { AvatarBadge } from './AvatarBadge';

export type Studio3DMode = 'collapsed' | 'compact' | 'expanded';
export type OfficeTheme = 'sky' | 'amber' | 'emerald';
export type DesktopView = 'studio' | 'tasks' | 'team' | 'ops';

const THEME_LABELS: Record<OfficeTheme, string> = {
  sky: 'ArtStation Cyan',
  amber: 'Warm Gold',
  emerald: 'Emerald',
};

interface TopBarProps {
  user: AuthUser;
  profiles: AgentProfile[];
  taskCount?: number;
  socketStatus: SocketStatus;
  syncTransport?: SyncTransport;
  tunnel?: TunnelStatus | null;
  activeView: DesktopView;
  onChangeView: (view: DesktopView) => void;
  theme: OfficeTheme;
  onCycleTheme: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onOpenMuseConnect: () => void;
  onOpenCustomAvatars: () => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  profiles,
  taskCount = 0,
  socketStatus,
  syncTransport = 'ws',
  tunnel,
  activeView,
  onChangeView,
  theme,
  onCycleTheme,
  canInstallApp = false,
  onInstallApp,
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

  const navItems: Array<{ id: DesktopView; label: string; icon: typeof Box; badge?: string }> = [
    { id: 'studio', label: '3D Studio', icon: Box },
    { id: 'tasks', label: 'Papan Tugas', icon: KanbanSquare, badge: taskCount > 0 ? String(taskCount) : undefined },
    { id: 'team', label: 'Tim', icon: Users, badge: `${liveConnectedCount}/${profiles.length}` },
    { id: 'ops', label: 'Operasional', icon: Activity },
  ];

  return (
    <header className="art-nav-bar flex h-12 shrink-0 items-center justify-between gap-3 px-3 sm:h-13 sm:px-5">
      {/* Left: Geometric ArtStation-Style Prism Brand Mark + Live Indicator */}
      <button
        type="button"
        onClick={() => onChangeView('studio')}
        className="group flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 28 24"
            className="h-6 w-6 drop-shadow-[0_0_10px_rgba(19,175,240,0.65)] transition-transform duration-300 group-hover:scale-105"
            aria-hidden="true"
          >
            <path d="M2.2 18.2L5.6 23.4H21.2L17.9 18.2H2.2Z" fill="#13aff0" />
            <path d="M25.6 18.2L16.3 2.1C15.8 1.2 14.9 0.7 13.8 0.7H9.6L21.6 21.6L25.1 15.6C25.8 16.4 26.0 17.4 25.6 18.2Z" fill="#38d2ff" />
            <path d="M8.6 6.2L3.3 15.4H13.9L8.6 6.2Z" fill="#0ea5e9" />
          </svg>
        </div>
        <div className="flex items-center gap-2">
          <span className="art-display whitespace-nowrap text-[13px] font-extrabold text-white sm:text-[14px]">
            KRISTO<span className="font-light text-slate-400">OFFICE</span>
          </span>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
              liveConnectedCount > 0
                ? 'border-[#13aff0]/40 bg-[#13aff0]/12 text-sky-300'
                : 'border-white/10 bg-white/[0.03] text-slate-400'
            }`}
            title="Jumlah AI & anggota yang terhubung real-time"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                liveConnectedCount > 0
                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                  : 'bg-slate-500'
              }`}
            />
            <span>{liveConnectedCount}/{Math.max(2, profiles.length)}</span>
          </span>
        </div>
      </button>

      {/* Center: Minimalist Floating Navigation Tabs (ArtStation Featured / Categories / Search / My Page vibe) */}
      <nav aria-label="Navigasi Utama" className="hidden h-full items-center gap-1 lg:flex">
        {navItems.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeView(item.id)}
              className={`relative flex h-full items-center gap-1.5 px-4 text-[12.5px] font-medium tracking-wide transition ${
                active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className={`rounded-sm px-1.5 py-0.2 font-mono text-[9.5px] ${
                    active
                      ? 'bg-[#13aff0]/20 text-sky-300'
                      : 'bg-white/[0.05] text-slate-500'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {active && (
                <span className="absolute inset-x-3 bottom-0 h-[2px] bg-gradient-to-r from-[#13aff0] via-[#38d2ff] to-[#13aff0] shadow-[0_0_10px_rgba(19,175,240,0.9)]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Sleek Minimal Utility Controls */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* WITA Clock */}
        <div className="hidden items-center gap-1.5 border-r border-white/10 pr-2.5 font-mono text-[10.5px] text-slate-400 xl:flex">
          <span className="font-semibold text-sky-300">{clock.time}</span>
          <span className="text-[9.5px] text-slate-500">WITA</span>
        </div>

        {/* Sync Dot */}
        <div
          className={`hidden h-7 items-center gap-1 rounded border px-2 font-mono text-[9.5px] uppercase tracking-wider sm:flex ${
            isConnected
              ? 'border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-300'
              : 'border-amber-400/25 bg-amber-500/[0.08] text-amber-300'
          }`}
          title={
            syncTransport === 'poll'
              ? `Sinkronisasi Cloud real-time: ${socketStatus}`
              : `WebSocket: ${socketStatus}`
          }
        >
          {isConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
          <span className="hidden 2xl:inline">{isConnected ? 'Live' : 'Sync'}</span>
        </div>

        {/* Theme Switcher */}
        <button
          type="button"
          onClick={onCycleTheme}
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-white/[0.03] text-sky-300 transition hover:border-[#13aff0]/50 hover:bg-[#13aff0]/10"
          title={`Tema aktif: ${THEME_LABELS[theme]} (klik untuk ganti)`}
          aria-label="Ganti tema warna"
        >
          <Palette className="h-3.5 w-3.5" />
        </button>

        {/* Install PWA */}
        {canInstallApp && onInstallApp && (
          <button
            type="button"
            onClick={onInstallApp}
            className="flex h-7 items-center gap-1 rounded border border-white/10 bg-white/[0.03] px-2 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-400/45"
            title="Install Kristo Office sebagai Aplikasi"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">App</span>
          </button>
        )}

        {/* Custom Avatars */}
        <button
          type="button"
          onClick={onOpenCustomAvatars}
          className="hidden h-7 items-center gap-1 rounded border border-white/10 bg-white/[0.03] px-2 text-[11px] font-medium text-slate-300 transition hover:border-[#13aff0]/45 hover:text-white sm:flex"
          title="Upload / Custom Foto Karakter"
        >
          <ImagePlus className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Foto</span>
        </button>

        {/* Muse Connect */}
        <button
          type="button"
          onClick={onOpenMuseConnect}
          className="flex h-7 items-center gap-1.5 rounded bg-[#13aff0] px-2.5 text-[11px] font-semibold text-white shadow-[0_0_16px_-4px_rgba(19,175,240,0.85)] transition hover:bg-[#23bdfc]"
        >
          {tunnel?.status === 'running' || isCloudHosted ? (
            <Globe className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <PlugZap className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="sm:hidden">Muse</span>
          <span className="hidden sm:inline">
            {isCloudHosted ? 'Muse · Cloud' : tunnel?.status === 'running' ? 'Muse · Publik' : 'Muse'}
          </span>
        </button>

        {/* User Avatar + Logout */}
        <div className="flex items-center gap-1.5 border-l border-white/10 pl-2">
          <div className="hidden sm:block">
            <AvatarBadge username={user.username} status="active" size="xs" showDot={false} />
          </div>
          <span className="hidden text-xs font-medium text-slate-200 xl:inline">{user.name}</span>
          <button
            type="button"
            onClick={onLogout}
            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-rose-400/45 hover:text-rose-200"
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

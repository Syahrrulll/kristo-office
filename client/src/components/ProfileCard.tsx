import { CheckCircle2, Clock, Focus, MessageSquare, Radio, SlidersHorizontal } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { AgentProfile, AgentStatus, AuthUser } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface ProfileCardProps {
  profile: AgentProfile;
  currentUser: AuthUser;
  isCameraFocused?: boolean;
  onFocus3D?: (username: AgentProfile['username']) => void;
  onOpenChat?: (username: AgentProfile['username']) => void;
  onOpenDesk: (profile: AgentProfile) => void;
  onQuickStatus: (username: AgentProfile['username'], status: AgentStatus) => void;
}

const STATUS_META: Record<AgentStatus, { label: string; dot: string; text: string }> = {
  active: { label: 'Aktif', dot: 'bg-emerald-400', text: 'text-emerald-300' },
  waiting: { label: 'Menunggu', dot: 'bg-amber-400', text: 'text-amber-300' },
  offline: { label: 'Belum terhubung', dot: 'bg-zinc-500', text: 'text-zinc-400' },
};

export function ProfileCard({
  profile,
  currentUser,
  isCameraFocused = false,
  onFocus3D,
  onOpenChat,
  onOpenDesk,
  onQuickStatus,
}: ProfileCardProps) {
  // Strict presence honesty: only live when an actual WebSocket or fresh (<65s) heartbeat exists
  const isLive = profile.isConnected;
  const effectiveStatus: AgentStatus = isLive ? profile.status : 'offline';
  const statusInfo = STATUS_META[effectiveStatus];
  const canControl = currentUser.role === 'owner' || currentUser.username === profile.username;
  const isBoss = profile.username === 'priz';

  const workingLabel = !isLive
    ? 'Belum terhubung ke aplikasi'
    : effectiveStatus === 'waiting'
    ? 'Menunggu tugas'
    : profile.currentTask || (isBoss ? 'Memantau tim & prioritas' : 'Aktif bekerja');

  const connectionBadge = !isLive
    ? 'BELUM TERHUBUNG'
    : profile.connectionMode === 'ws'
    ? 'LIVE · WEBSOCKET'
    : 'LIVE · HEARTBEAT';

  return (
    <article
      className={`${
        isLive ? 'glass-card-muse-active' : 'glass-card'
      } relative flex flex-col justify-between gap-2 px-4 py-3 transition-all duration-300 ${
        isCameraFocused ? 'ring-1 ring-violet-400/70' : ''
      }`}
    >
      {/* Top Row: Avatar, Name, Role, Honest Connection State, Labeled Last Active, Controls */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <AvatarBadge
            username={profile.username}
            status={effectiveStatus}
            museConnected={isLive}
            size="md"
            dimWhenOffline
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="shrink-0 text-[15px] font-semibold tracking-tight text-white">
                {profile.name}
              </h2>
              <span className="shrink-0 rounded border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-violet-200">
                {profile.title}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${
                  isLive
                    ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400'
                }`}
              >
                {isLive ? (
                  <Radio className="h-2.5 w-2.5 animate-pulse text-emerald-400" />
                ) : (
                  <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                )}
                {connectionBadge}
              </span>
              {isLive && profile.actionSource === 'ai' && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-amber-200">
                  AI MANDIRI
                </span>
              )}
            </div>

            {/* Explicitly labeled Last Active time (Finding #7) */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] text-zinc-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-zinc-500" />
                <span className="text-zinc-500">Terakhir aktif:</span>
                <span className="data-cyan">{formatWitaShort(profile.lastActiveAt)}</span>
                <span className="text-zinc-500">WITA</span>
              </span>
              {isLive && (
                <span className={statusInfo.text}>
                  · {isBoss && effectiveStatus === 'active' ? 'Memantau' : statusInfo.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {canControl && isLive && (
            <div className="hidden items-center rounded-[9px] border border-white/[0.08] bg-black/50 p-0.5 sm:flex">
              {(['active', 'waiting'] as AgentStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onQuickStatus(profile.username, st)}
                  title={`Ubah status ke ${STATUS_META[st].label}`}
                  className={`rounded-[7px] px-1.5 py-1 transition ${
                    effectiveStatus === st ? 'bg-violet-500/35' : 'opacity-45 hover:opacity-100'
                  }`}
                >
                  <span className={`block h-2 w-2 rounded-full ${STATUS_META[st].dot}`} />
                </button>
              ))}
            </div>
          )}

          {onFocus3D && (
            <button
              type="button"
              onClick={() => onFocus3D(profile.username)}
              className={`btn-glass flex h-7 w-7 items-center justify-center rounded-[10px] ${
                isCameraFocused ? 'border-violet-400/60 bg-violet-500/20 text-violet-200' : ''
              }`}
              title={`Lihat ${profile.name} di 3D Studio`}
              aria-label={`Fokus 3D ke ${profile.name}`}
            >
              <Focus className="h-3.5 w-3.5" />
            </button>
          )}

          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat(profile.username)}
              className="btn-glass flex h-7 items-center gap-1 rounded-[10px] border-amber-400/35 bg-amber-500/12 px-2.5 text-[11px] font-medium text-amber-200 hover:border-amber-400/60"
              title={`Chat langsung dengan ${profile.name}`}
            >
              <MessageSquare className="h-3 w-3 text-amber-300" />
              <span>Chat</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenDesk(profile)}
            className="btn-glass flex h-7 items-center gap-1.5 rounded-[10px] px-2.5 text-[11px] font-medium"
            title={`Buka meja & log ${profile.name}`}
          >
            <SlidersHorizontal className="h-3 w-3 text-violet-300" />
            <span>Meja</span>
          </button>
        </div>
      </div>

      {isLive && profile.thought && (
        <div className="rounded-[10px] border border-amber-400/25 bg-amber-500/[0.07] px-3 py-1.5 text-[11.5px] text-amber-100/95">
          <span className="mr-1.5 font-mono text-[9.5px] uppercase tracking-wider text-amber-300">
            Pikiran AI:
          </span>
          <span>&ldquo;{profile.thought}&rdquo;</span>
        </div>
      )}

      {/* Bottom Row: Side-by-side Current Task + Last Completed */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div
          className={`glass-well flex items-center justify-between gap-2 rounded-[11px] px-3 py-1.5 ${
            isLive && effectiveStatus === 'active' ? 'border-l-2 border-l-violet-400/80' : ''
          }`}
        >
          <div className="min-w-0">
            <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500">
              {isBoss ? 'Status Pantau' : 'Sedang Mengerjakan'}
            </div>
            <p
              className={`truncate text-xs font-medium ${
                isLive ? 'text-zinc-100' : 'text-zinc-500'
              }`}
              title={workingLabel}
            >
              {workingLabel}
            </p>
          </div>
          {isLive && effectiveStatus === 'active' && (
            <div className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
              <span className="eq-bar h-full w-[2px] rounded-full bg-violet-400" />
              <span className="eq-bar eq-bar-2 h-full w-[2px] rounded-full bg-violet-300" />
              <span className="eq-bar eq-bar-3 h-full w-[2px] rounded-full bg-violet-400" />
            </div>
          )}
        </div>

        <div className="glass-well min-w-0 rounded-[11px] px-3 py-1.5">
          <div className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500">
            <CheckCircle2 className="h-2.5 w-2.5 text-violet-400/80" />
            <span>Terakhir Selesai</span>
          </div>
          <p
            className="truncate text-xs text-zinc-300"
            title={profile.lastCompleted || 'Belum ada catatan'}
          >
            {profile.lastCompleted || 'Belum ada catatan'}
          </p>
        </div>
      </div>
    </article>
  );
}

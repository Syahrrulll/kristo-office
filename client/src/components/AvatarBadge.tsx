import { hasDefaultCharacter, useCharacterImage } from '../lib/avatars';
import type { AgentStatus } from '../types';

interface AvatarBadgeProps {
  username: string;
  status?: AgentStatus;
  museConnected?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showDot?: boolean;
  dimWhenOffline?: boolean;
}

const STATUS_DOT_CLASS: Record<AgentStatus, string> = {
  active: 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]',
  waiting: 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]',
  offline: 'bg-zinc-500',
};

const FALLBACK_GRADIENT: Record<string, string> = {
  sinsuke: 'from-amber-500/35 to-orange-600/35 text-amber-200',
  kachina: 'from-rose-500/35 to-pink-600/35 text-rose-200',
  astrez: 'from-emerald-500/35 to-teal-600/35 text-emerald-200',
  morry: 'from-sky-500/35 to-blue-600/35 text-sky-200',
  kenzaki: 'from-violet-500/35 to-indigo-600/35 text-violet-200',
  admin_sosmed: 'from-orange-500/35 to-amber-600/35 text-orange-200',
  pencari_desain: 'from-cyan-500/35 to-sky-600/35 text-cyan-200',
  teknisi_kantor: 'from-zinc-500/40 to-slate-600/40 text-zinc-200',
};

export function getCharacterImage(username: string): string | null {
  return hasDefaultCharacter(username) ? `/characters/${username.toLowerCase()}.jpg` : null;
}

export function AvatarBadge({
  username,
  status = 'offline',
  museConnected = false,
  size = 'md',
  showDot = true,
  dimWhenOffline = false,
}: AvatarBadgeProps) {
  const imgSrc = useCharacterImage(username);

  const dims =
    size === 'xs'
      ? 'h-5 w-5 rounded-[6px]'
      : size === 'sm'
      ? 'h-8 w-8 rounded-[10px]'
      : size === 'lg'
      ? 'h-14 w-14 rounded-[16px]'
      : 'h-11 w-11 rounded-[13px]';

  const dotDims =
    size === 'xs'
      ? 'h-2 w-2 -bottom-0.5 -right-0.5 border'
      : size === 'sm'
      ? 'h-2.5 w-2.5 -bottom-0.5 -right-0.5 border-2'
      : 'h-3.5 w-3.5 -bottom-0.5 -right-0.5 border-2';

  const isOfflineDim = dimWhenOffline && status === 'offline' && !museConnected;

  return (
    <div className="relative shrink-0">
      <div
        className={`${dims} relative flex items-center justify-center overflow-hidden border transition-all duration-300 ${
          museConnected
            ? 'border-violet-400/70 bg-violet-500/20 muse-aura-ring'
            : 'border-white/15 bg-zinc-900'
        }`}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={username}
            className={`h-full w-full object-cover object-top transition-all duration-500 ${
              isOfflineDim ? 'grayscale-[80%] brightness-[0.65]' : 'brightness-105'
            }`}
            loading="eager"
          />
        ) : (
          <div
            className={`flex h-full w-full items-center justify-center bg-gradient-to-br font-mono text-xs font-bold uppercase ${
              FALLBACK_GRADIENT[username.toLowerCase()] || 'from-violet-500/30 to-indigo-600/30 text-violet-200'
            }`}
          >
            {username
              .split('_')
              .map((w) => w[0] || '')
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </div>
        )}
      </div>

      {showDot && (
        <span
          className={`absolute ${dotDims} rounded-full border-[#0c0c0c] ${STATUS_DOT_CLASS[status]}`}
          title={status === 'active' ? 'Aktif' : status === 'waiting' ? 'Menunggu' : 'Offline'}
        />
      )}
    </div>
  );
}

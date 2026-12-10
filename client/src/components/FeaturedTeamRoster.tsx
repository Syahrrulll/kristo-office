import { useState } from 'react';
import { Focus, MessageSquare, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useCharacterImage } from '../lib/avatars';
import type { AgentProfile, AgentUsername } from '../types';

interface FeaturedTeamRosterProps {
  profiles: AgentProfile[];
  featuredUsername: AgentUsername;
  onSelectFeatured: (username: AgentUsername) => void;
  onOpenChat: (username: AgentUsername) => void;
  onOpenDesk: (username: AgentUsername) => void;
  onResetOverview: () => void;
}

const AGENT_BACKDROP_THEMES: Record<string, { grad: string; floor: 'L1' | 'L2'; accent: string }> = {
  priz: { grad: 'from-rose-600/45 via-sky-900/60 to-[#111622]', floor: 'L1', accent: '#38bdf8' },
  zutta: { grad: 'from-violet-600/45 via-indigo-900/60 to-[#111622]', floor: 'L1', accent: '#a78bfa' },
  rpgbot: { grad: 'from-cyan-500/45 via-sky-900/60 to-[#111622]', floor: 'L1', accent: '#22d3ee' },
  teknisi_kantor: { grad: 'from-amber-500/40 via-slate-800/70 to-[#111622]', floor: 'L1', accent: '#facc15' },
  kenzaki: { grad: 'from-indigo-500/45 via-violet-950/70 to-[#111622]', floor: 'L2', accent: '#818cf8' },
  sinsuke: { grad: 'from-orange-500/45 via-amber-950/70 to-[#111622]', floor: 'L2', accent: '#fbbf24' },
  kachina: { grad: 'from-pink-500/45 via-rose-950/70 to-[#111622]', floor: 'L2', accent: '#f472b6' },
  pencari_desain: { grad: 'from-cyan-500/45 via-teal-950/70 to-[#111622]', floor: 'L2', accent: '#22d3ee' },
  admin_sosmed: { grad: 'from-orange-600/45 via-red-950/65 to-[#111622]', floor: 'L2', accent: '#fb923c' },
  astrez: { grad: 'from-emerald-500/45 via-teal-950/70 to-[#111622]', floor: 'L2', accent: '#34d399' },
  morry: { grad: 'from-sky-500/45 via-blue-950/70 to-[#111622]', floor: 'L2', accent: '#38bdf8' },
};

function CircularArcAvatar({
  profile,
  size = 58,
  highlighted = false,
}: {
  profile: AgentProfile;
  size?: number;
  highlighted?: boolean;
}) {
  const imgSrc = useCharacterImage(profile.username);
  const isLive = profile.isConnected;
  const isActive = isLive && profile.status === 'active';
  const r = size / 2 - 2.5;
  const c = 2 * Math.PI * r;
  // Signature ArtStation ~275-degree open glowing arc ring!
  const dashArray = `${(c * 0.74).toFixed(1)} ${(c * 0.26).toFixed(1)}`;
  const ringColor = highlighted
    ? '#38d2ff'
    : isActive
    ? '#13aff0'
    : isLive
    ? '#38bdf8'
    : 'rgba(148,163,184,0.28)';

  const initials = profile.name
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className={`pointer-events-none absolute inset-0 transition-transform duration-500 ${
          highlighted ? 'rotate-[-32deg] drop-shadow-[0_0_8px_rgba(19,175,240,0.75)]' : 'rotate-[-52deg] group-hover:rotate-[-18deg]'
        }`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={highlighted ? 2.2 : 1.8}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={highlighted ? 2.6 : 2.1}
          strokeLinecap="round"
          strokeDasharray={dashArray}
        />
      </svg>

      <div
        className="relative overflow-hidden rounded-full border border-white/15 bg-[#121622]"
        style={{ width: size - 10, height: size - 10 }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={profile.name}
            className={`h-full w-full object-cover object-top transition duration-300 ${
              isLive ? 'brightness-105 group-hover:scale-105' : 'grayscale-[70%] brightness-75'
            }`}
            loading="eager"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-500/30 to-slate-800 font-mono text-xs font-bold text-sky-100">
            {initials}
          </div>
        )}
      </div>

      {isLive && (
        <span
          className={`absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1b202b] ${
            isActive ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'bg-amber-400'
          }`}
        />
      )}
    </div>
  );
}

export function FeaturedTeamRoster({
  profiles,
  featuredUsername,
  onSelectFeatured,
  onOpenChat,
  onOpenDesk,
  onResetOverview,
}: FeaturedTeamRosterProps) {
  const [floorFilter, setFloorFilter] = useState<'all' | 'L1' | 'L2'>('all');

  const filteredProfiles = profiles.filter((p) => {
    if (floorFilter === 'all') return true;
    const fl = AGENT_BACKDROP_THEMES[p.username]?.floor ?? 'L2';
    return fl === floorFilter;
  });

  const activeFeatured =
    filteredProfiles.find((p) => p.username === featuredUsername) ||
    filteredProfiles[0] ||
    profiles[0];

  const restProfiles = filteredProfiles.filter((p) => p.username !== activeFeatured?.username);
  const liveCount = profiles.filter((p) => p.isConnected).length;

  if (!activeFeatured) return null;

  const featTheme = AGENT_BACKDROP_THEMES[activeFeatured.username] || {
    grad: 'from-sky-600/45 via-slate-900/70 to-[#111622]',
    floor: 'L1',
    accent: '#13aff0',
  };

  return (
    <section
      aria-label="Tim Kantor Live"
      className="art-roster-shelf relative flex shrink-0 flex-col gap-2.5 px-4 py-3"
    >
      {/* Subtle top diagonal electric-cyan accent beam */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-[#13aff0]/70 via-white/10 to-transparent" />

      {/* Shelf Header Row (Matches ArtStation "FEATURED ARTISTS" header rhythm) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#13aff0] shadow-[0_0_8px_rgba(19,175,240,0.9)]" />
            <h2 className="art-display text-[11px] font-bold text-slate-200">
              Tim Kantor Aktif
            </h2>
          </div>
          <span className="rounded-sm border border-[#13aff0]/30 bg-[#13aff0]/10 px-2 py-0.5 font-mono text-[9.5px] font-semibold text-sky-300">
            {liveCount}/{profiles.length} LIVE
          </span>

          {/* Floor filter chips */}
          <div className="hidden items-center gap-1 border-l border-white/10 pl-3 font-mono text-[10px] sm:flex">
            {(['all', 'L1', 'L2'] as const).map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => setFloorFilter(fl)}
                className={`rounded px-2 py-0.5 transition ${
                  floorFilter === fl
                    ? 'bg-[#13aff0]/20 text-sky-200 ring-1 ring-[#13aff0]/45'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fl === 'all' ? 'Semua' : fl === 'L1' ? 'Lantai 1' : 'Lantai 2'}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Employee Quick Actions */}
        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <span className="hidden max-w-[280px] truncate text-slate-400 xl:inline">
            {activeFeatured.thought
              ? `“${activeFeatured.thought}”`
              : activeFeatured.currentTask || activeFeatured.title}
          </span>
          <button
            type="button"
            onClick={() => onSelectFeatured(activeFeatured.username)}
            className="flex items-center gap-1 rounded border border-[#13aff0]/35 bg-[#13aff0]/12 px-2 py-1 text-sky-200 transition hover:bg-[#13aff0]/25"
            title={`Ikuti ${activeFeatured.name} di 3D`}
          >
            <Focus className="h-3 w-3" />
            <span>Ikuti</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenChat(activeFeatured.username)}
            className="flex items-center gap-1 rounded border border-white/12 bg-white/[0.04] px-2 py-1 text-slate-200 transition hover:border-[#13aff0]/50 hover:text-white"
            title={`Chat dengan ${activeFeatured.name}`}
          >
            <MessageSquare className="h-3 w-3 text-[#13aff0]" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDesk(activeFeatured.username)}
            className="flex items-center gap-1 rounded border border-white/12 bg-white/[0.04] px-2 py-1 text-slate-200 transition hover:border-[#13aff0]/50 hover:text-white"
            title={`Buka meja & status ${activeFeatured.name}`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Meja</span>
          </button>
          <button
            type="button"
            onClick={onResetOverview}
            className="hidden items-center gap-1 rounded border border-white/10 bg-white/[0.03] px-2 py-1 text-slate-400 transition hover:text-white md:flex"
            title="Reset kamera ke Overview 2-Lantai"
          >
            <Sparkles className="h-3 w-3" />
            <span>Overview</span>
          </button>
        </div>
      </div>

      {/* Horizontal Showcase Strip: Chamfered Featured Card (left) + Circular Arc Portraits (right) */}
      <div className="no-scrollbar flex items-center gap-5 overflow-x-auto pb-0.5 pt-0.5">
        {/* 1. Signature ArtStation Chamfered Featured Spotlight Card (Fua Lamba style!) */}
        <div className="flex shrink-0 flex-col items-center">
          <div
            role="button"
            tabIndex={0}
            onClick={() => onSelectFeatured(activeFeatured.username)}
            onDoubleClick={() => onOpenDesk(activeFeatured.username)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectFeatured(activeFeatured.username);
              }
            }}
            className={`art-chamfer group relative flex h-[86px] w-[212px] cursor-pointer items-center justify-center overflow-hidden bg-gradient-to-br ${featTheme.grad} p-[1px] shadow-[0_12px_28px_-12px_rgba(19,175,240,0.45)] transition duration-300 hover:brightness-110`}
          >
            {/* Subtle diagonal glass sheen + tech grid texture */}
            <div
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(120deg, transparent 22%, rgba(19,175,240,0.32) 48%, transparent 72%)',
              }}
            />
            <div className="pointer-events-none absolute left-2.5 top-2 flex items-center gap-1 font-mono text-[8.5px] font-bold uppercase tracking-wider text-sky-200/90">
              <span className="rounded bg-black/45 px-1.5 py-0.5">{featTheme.floor}</span>
            </div>
            <div className="pointer-events-none absolute right-2.5 top-2 font-mono text-[8.5px] uppercase tracking-wider text-emerald-300/90">
              {activeFeatured.isConnected ? '● LIVE' : 'OFF'}
            </div>

            <div className="relative z-10 flex items-center gap-3 px-3">
              <CircularArcAvatar profile={activeFeatured} size={58} highlighted />
              <div className="min-w-0 text-left">
                <div className="truncate text-[12px] font-bold tracking-wide text-white">
                  {activeFeatured.name}
                </div>
                <div className="truncate font-mono text-[9px] uppercase tracking-wider text-sky-300/90">
                  {activeFeatured.title}
                </div>
                <div className="mt-1 line-clamp-1 text-[9.5px] text-slate-300/85">
                  {activeFeatured.thought || activeFeatured.currentTask || 'Standby di kantor'}
                </div>
              </div>
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-semibold tracking-wide text-sky-300">
            {activeFeatured.name}
          </span>
        </div>

        {/* 2. All Other Team Members as Circular Open-Arc Portraits */}
        {restProfiles.map((prof) => {
          const fl = AGENT_BACKDROP_THEMES[prof.username]?.floor ?? 'L2';
          return (
            <button
              key={prof.username}
              type="button"
              onClick={() => onSelectFeatured(prof.username)}
              onDoubleClick={() => onOpenDesk(prof.username)}
              title={`${prof.name} (${prof.title} · ${fl}) — klik untuk fokus 3D, klik 2x untuk buka meja`}
              className="group flex shrink-0 flex-col items-center gap-1.5 px-1 text-center transition hover:-translate-y-0.5 focus:outline-none"
            >
              <CircularArcAvatar profile={prof} size={62} />
              <div className="flex flex-col items-center">
                <span className="max-w-[78px] truncate text-[11px] font-medium text-slate-300 transition group-hover:text-white">
                  {prof.name}
                </span>
                <span className="max-w-[78px] truncate font-mono text-[8.5px] uppercase tracking-wider text-slate-500 transition group-hover:text-sky-400">
                  {fl} · {prof.title.split(' ')[0]}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

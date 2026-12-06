import { useMemo, useState } from 'react';
import { Activity, Send, Server } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { ActivityEntry, AuthUser } from '../types';
import { AvatarBadge, getCharacterImage } from './AvatarBadge';

interface ActivityFeedProps {
  activities: ActivityEntry[];
  currentUser: AuthUser;
  onPostActivity: (message: string) => Promise<void>;
}

type FeedFilter = 'work' | 'connection' | 'all';

const NOISE_PATTERNS = [
  /login muse terhubung/i,
  /sesi muse habis waktu/i,
  /muse terputus/i,
  /terputus dari kantor/i,
  /terhubung (ke kantor|via websocket|via muse|via heartbeat)/i,
  /keluar dari kantor/i,
  /masuk tanpa password/i,
  /tunnel publik/i,
  /membuka layar pemantauan/i,
  /kode masuk tanpa password/i,
  /check-(in|out) (ke|dari) kantor/i,
];

function classifyEntry(item: ActivityEntry): 'work' | 'connection' | 'system' {
  if (item.eventType === 'connection') return 'connection';
  if (item.eventType === 'system') return 'system';
  if (item.eventType === 'task' || item.eventType === 'work' || item.eventType === 'note' || item.eventType === 'finance') {
    return 'work';
  }
  // Classify legacy 'muse' or 'general' rows cleanly so historical noise is also filtered out of Kerja tab!
  if (NOISE_PATTERNS.some((re) => re.test(item.message))) {
    return /tunnel|layar pemantauan|kode masuk/i.test(item.message) ? 'system' : 'connection';
  }
  return 'work';
}

export function ActivityFeed({ activities, currentUser, onPostActivity }: ActivityFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('work');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const visibleEntries = useMemo(() => {
    const filtered = activities.filter((item) => {
      if (filter === 'all') return true;
      const kind = classifyEntry(item);
      if (filter === 'work') return kind === 'work';
      return kind === 'connection';
    });

    // Visually collapse consecutive duplicate entries (actor + message)
    const collapsed: (ActivityEntry & { repeatCount: number })[] = [];
    for (const item of filtered) {
      const prev = collapsed[collapsed.length - 1];
      if (prev && prev.actor === item.actor && prev.message === item.message) {
        prev.repeatCount += 1;
      } else {
        collapsed.push({ ...item, repeatCount: 1 });
      }
    }
    return collapsed;
  }, [activities, filter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    try {
      await onPostActivity(message.trim());
      setMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <aside className="glass-card flex min-h-[260px] flex-1 flex-col p-3.5 lg:min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-violet-400" />
          <span className="label-caps">Feed Aktivitas</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-200">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          LIVE
        </span>
      </div>

      {/* Filter Bar (Finding #4: Default to Kerja so work updates are never buried by login/tunnel spam!) */}
      <div className="mt-2.5 flex rounded-[11px] border border-white/[0.07] bg-black/45 p-0.5 font-mono text-[10px]">
        {(
          [
            { id: 'work', label: 'Kerja' },
            { id: 'connection', label: 'Koneksi' },
            { id: 'all', label: 'Semua' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`flex-1 rounded-[8px] py-1 transition ${
              filter === tab.id
                ? 'bg-violet-600/90 text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Real-Time Vertical Timeline Stream */}
      <div className="glass-scroll relative mt-2.5 flex-1 space-y-2 overflow-y-auto pr-1">
        {visibleEntries.length === 0 ? (
          <p className="py-6 text-center font-mono text-xs text-zinc-500">
            {filter === 'work'
              ? 'Belum ada aktivitas kerja terbaru.'
              : 'Belum ada entri pada kategori ini.'}
          </p>
        ) : (
          visibleEntries.map((item) => {
            const kind = classifyEntry(item);
            const hasPortrait = Boolean(getCharacterImage(item.actor));
            return (
              <div
                key={item.id}
                className={`feed-enter flex items-start gap-2 rounded-[12px] border px-2.5 py-2 text-[11.5px] leading-snug ${
                  kind === 'work'
                    ? 'border-white/[0.07] bg-white/[0.028]'
                    : 'border-violet-400/20 bg-violet-500/[0.06]'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {hasPortrait ? (
                    <AvatarBadge username={item.actor} size="xs" showDot={false} />
                  ) : (
                    <div className="flex h-5 w-5 items-center justify-center rounded-[6px] border border-white/10 bg-white/[0.04]">
                      <Server className="h-3 w-3 text-violet-300" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white">{item.actor}</span>
                      {item.repeatCount > 1 && (
                        <span className="rounded bg-white/10 px-1 py-0.2 font-mono text-[9px] text-zinc-400">
                          ×{item.repeatCount}
                        </span>
                      )}
                    </div>
                    <span className="data-cyan shrink-0 text-[9.5px]">
                      {formatWitaShort(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-zinc-300">{item.message}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Activity Composer */}
      <form onSubmit={handleSubmit} className="mt-2.5 flex gap-2 border-t border-white/[0.07] pt-2.5">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={`Kirim catatan kerja sebagai ${currentUser.name}...`}
          className="input-glass min-w-0 flex-1 px-3 py-1.5 text-xs"
        />
        <button
          type="submit"
          disabled={sending || !message.trim()}
          className="btn-purple flex h-8 w-8 shrink-0 items-center justify-center disabled:opacity-50"
          title="Kirim ke Feed Aktivitas"
          aria-label="Kirim ke Feed Aktivitas"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
}

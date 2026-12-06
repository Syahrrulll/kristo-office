import { useMemo, useState } from 'react';
import { Activity, Eye, EyeOff, Send, Server } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { ActivityEntry, AuthUser } from '../types';
import { AvatarBadge, getCharacterImage } from './AvatarBadge';

interface ActivityFeedProps {
  activities: ActivityEntry[];
  currentUser: AuthUser;
  onPostActivity: (message: string) => Promise<void>;
}

type FeedFilter = 'work' | 'connection' | 'all';

const CONNECTION_PATTERNS = [
  /login muse terhubung/i,
  /sesi muse habis waktu/i,
  /muse terputus/i,
  /muse keluar dari kantor/i,
  /muse logout/i,
  /terputus dari kantor/i,
  /terhubung (ke kantor|via websocket|via muse|via heartbeat)/i,
  /keluar dari kantor/i,
  /masuk tanpa password/i,
  /check-(in|out) (ke|dari) kantor/i,
];

const SYSTEM_CHURN_PATTERNS = [
  /tunnel publik/i,
  /membuka layar pemantauan/i,
  /kode masuk tanpa password/i,
  /mengacak ulang semua muse api token/i,
  /memperbarui muse api token/i,
  /memperbarui meja \(aktivitas/i,
];

function classifyEntry(item: ActivityEntry): 'work' | 'connection' | 'system' {
  if (SYSTEM_CHURN_PATTERNS.some((re) => re.test(item.message))) return 'system';
  if (CONNECTION_PATTERNS.some((re) => re.test(item.message))) return 'connection';
  if (item.eventType === 'connection') return 'connection';
  if (item.eventType === 'system') return 'system';
  if (item.eventType === 'task' || item.eventType === 'work' || item.eventType === 'note' || item.eventType === 'finance') {
    return 'work';
  }
  return 'work';
}

/**
 * Canonicalize repetitive connection/system messages so alternating entries
 * (e.g. Priz & Zutta repeated login / timeout / tunnel toggles) collapse cleanly.
 */
function canonicalGroupKey(item: ActivityEntry, kind: 'work' | 'connection' | 'system'): string {
  const actor = item.actor.toLowerCase();
  const msg = item.message.trim().toLowerCase();
  if (kind === 'work') {
    return `work:${actor}:${msg}`;
  }
  if (/login muse terhubung|terhubung (ke kantor|via websocket|via muse|via heartbeat)|masuk tanpa password|check-in/i.test(msg)) {
    return `conn:${actor}:connected`;
  }
  if (/sesi muse habis waktu|muse terputus|terputus dari kantor|muse keluar|muse logout|keluar dari kantor|check-out/i.test(msg)) {
    return `conn:${actor}:disconnected`;
  }
  if (/tunnel publik/i.test(msg)) {
    return `sys:tunnel`;
  }
  if (/membuka layar pemantauan/i.test(msg)) {
    return `sys:${actor}:monitor`;
  }
  if (/kode masuk tanpa password/i.test(msg)) {
    return `sys:${actor}:paircode`;
  }
  return `${kind}:${actor}:${msg}`;
}

export function ActivityFeed({ activities, currentUser, onPostActivity }: ActivityFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('work');
  const [showSystemLogs, setShowSystemLogs] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const { visibleEntries, hiddenSystemCount } = useMemo(() => {
    let sysCount = 0;

    // 1. Filter by active tab (and tuck away noisy internal system churn unless toggled)
    const filtered = activities.filter((item) => {
      const kind = classifyEntry(item);
      if (filter === 'work') return kind === 'work';
      if (filter === 'connection') return kind === 'connection';
      // filter === 'all'
      if (kind === 'system' && SYSTEM_CHURN_PATTERNS.some((re) => re.test(item.message))) {
        sysCount += 1;
        return showSystemLogs;
      }
      return true;
    });

    // 2. Deduplicate aggressively:
    //    - For work entries: collapse consecutive identical entries so separate updates stay chronological.
    //    - For connection & system entries (across BOTH Koneksi and Semua tabs):
    //      globally collapse ALL repeated occurrences per (actor, canonicalGroupKey) keeping the newest timestamp + ×N badge!
    const result: (ActivityEntry & { repeatCount: number })[] = [];
    const nonWorkIndexByKey = new Map<string, number>();

    for (const item of filtered) {
      const kind = classifyEntry(item);
      const key = canonicalGroupKey(item, kind);

      if (kind !== 'work') {
        const existingIdx = nonWorkIndexByKey.get(key);
        if (existingIdx !== undefined) {
          result[existingIdx].repeatCount += 1;
          continue;
        }
        nonWorkIndexByKey.set(key, result.length);
        result.push({ ...item, repeatCount: 1 });
      } else {
        const prev = result[result.length - 1];
        if (prev && prev.actor === item.actor && prev.message === item.message) {
          prev.repeatCount += 1;
        } else {
          result.push({ ...item, repeatCount: 1 });
        }
      }
    }

    return { visibleEntries: result, hiddenSystemCount: sysCount };
  }, [activities, filter, showSystemLogs]);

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

      {/* Filter Bar */}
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

      {/* Optional subtle toggle for tucked-away noisy system logs when viewing 'Semua' */}
      {filter === 'all' && hiddenSystemCount > 0 && (
        <button
          type="button"
          onClick={() => setShowSystemLogs((v) => !v)}
          className="mt-2 flex items-center justify-between rounded-[9px] border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 font-mono text-[10px] text-zinc-400 transition hover:border-violet-400/30 hover:text-zinc-200"
        >
          <span className="flex items-center gap-1.5">
            {showSystemLogs ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {showSystemLogs
              ? 'Sembunyikan log sistem (tunnel/sesi)'
              : `${hiddenSystemCount} log sistem disembunyikan`}
          </span>
          <span className="text-violet-300">{showSystemLogs ? 'Tutup' : 'Lihat'}</span>
        </button>
      )}

      {/* Real-Time Vertical Timeline Stream */}
      <div className="glass-scroll relative mt-2.5 flex-1 space-y-2 overflow-y-auto pr-1">
        {visibleEntries.length === 0 ? (
          <p className="py-6 text-center font-mono text-xs text-zinc-500">
            {filter === 'work'
              ? 'Belum ada aktivitas kerja terbaru.'
              : filter === 'connection'
              ? 'Belum ada riwayat koneksi terbaru.'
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
                        <span
                          className="rounded bg-white/10 px-1 py-0.2 font-mono text-[9px] text-zinc-300"
                          title={`Dirangkum dari ${item.repeatCount} entri serupa`}
                        >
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

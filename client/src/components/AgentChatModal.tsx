import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, Megaphone, MessageSquare, Radio, RefreshCw, Send, X } from 'lucide-react';
import { officeApi } from '../lib/api';
import { formatWitaShort } from '../lib/time';
import type { AgentMessage, AgentProfile, AgentUsername } from '../types';
import { AvatarBadge } from './AvatarBadge';

export type ChatTarget = AgentUsername | 'all';

interface AgentChatModalProps {
  open: boolean;
  initialTarget: ChatTarget;
  profiles: AgentProfile[];
  onClose: () => void;
}

export function AgentChatModal({ open, initialTarget, profiles, onClose }: AgentChatModalProps) {
  const [target, setTarget] = useState<ChatTarget>(initialTarget);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) setTarget(initialTarget);
  }, [open, initialTarget]);

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!open) return;
      if (!silent) setLoading(true);
      try {
        const res = await officeApi.getAgentMessages(target, 80);
        setMessages(res.messages || []);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat riwayat chat.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [open, target]
  );

  useEffect(() => {
    if (!open) return;
    fetchMessages(false);
    const id = window.setInterval(() => fetchMessages(true), 5000);
    return () => window.clearInterval(id);
  }, [open, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, target]);

  if (!open) return null;

  const activeProfile = target === 'all' ? null : profiles.find((p) => p.username === target) || null;
  const isOnline = Boolean(activeProfile?.isConnected);
  const onlineCount = profiles.filter((p) => p.isConnected).length;

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await officeApi.sendAgentMessage({ to_agent: target, body });
      if (res?.message) {
        setMessages((prev) => [...prev, res.message]);
      }
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const getSenderLabel = (slug: string) => {
    if (slug === 'kristo') return 'Kristo';
    const found = profiles.find((p) => p.username === slug);
    return found ? found.name : slug.toUpperCase();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4">
      <div
        className="glass-card flex h-[86vh] max-h-[720px] w-full max-w-2xl flex-col overflow-hidden"
        role="dialog"
        aria-label="Chat dengan Agent Kantor"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeProfile ? (
              <AvatarBadge username={activeProfile.username} status={activeProfile.isConnected ? activeProfile.status : 'offline'} size="sm" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-amber-400/35 bg-amber-500/15">
                <Megaphone className="h-4 w-4 text-amber-300" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-semibold text-white">
                  {activeProfile ? `Chat · ${activeProfile.name}` : 'Broadcast ke Semua Agent'}
                </h2>
                {activeProfile ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] ${
                      isOnline
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-white/[0.04] text-zinc-400'
                    }`}
                  >
                    <Radio className={`h-2.5 w-2.5 ${isOnline ? 'animate-pulse text-emerald-400' : 'text-zinc-500'}`} />
                    {isOnline ? 'ONLINE' : 'OFFLINE'}
                  </span>
                ) : (
                  <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[9px] text-amber-200">
                    {onlineCount}/{profiles.length} ONLINE
                  </span>
                )}
              </div>
              <p className="truncate font-mono text-[10px] text-zinc-400">
                {activeProfile
                  ? isOnline
                    ? activeProfile.currentTask || 'Siap menerima pesan'
                    : 'Agent offline — pesan tetap tersimpan dan dibaca saat online'
                  : 'Pesan broadcast masuk ke inbox semua agent; balasan masuk ke chat masing-masing'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => fetchMessages(false)}
              className="btn-glass flex h-8 w-8 items-center justify-center"
              title="Muat ulang pesan"
              aria-label="Muat ulang pesan"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-glass flex h-8 w-8 items-center justify-center"
              aria-label="Tutup Chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Agent Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-black/30 px-4 py-2">
          {profiles.map((p) => {
            const active = target === p.username;
            return (
              <button
                key={p.username}
                type="button"
                onClick={() => setTarget(p.username)}
                className={`flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'accent-pill border-transparent text-white shadow'
                    : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${p.isConnected ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
                <span>{p.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setTarget('all')}
            className={`flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1 text-xs font-medium transition ${
              target === 'all'
                ? 'border-amber-400/50 bg-amber-500/25 text-amber-100'
                : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-amber-400/35 hover:text-amber-200'
            }`}
          >
            <Megaphone className="h-3 w-3 text-amber-300" />
            <span>Semua (Broadcast)</span>
          </button>
        </div>

        {error && (
          <div className="mx-4 mt-2.5 rounded-[10px] border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Messages Thread */}
        <div className="glass-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
              <MessageSquare className="mb-2 h-7 w-7 text-zinc-600" />
              <p className="text-xs text-zinc-400">
                Belum ada pesan dengan {activeProfile ? activeProfile.name : 'tim'}.
              </p>
              <p className="mt-1 font-mono text-[10px] text-zinc-500">
                Kirim pesan di bawah — agent mengecek inbox tiap siklus heartbeat (~30 detik).
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const fromKristo = m.sender === 'kristo';
              const isBroadcast = m.to_agent === 'all';
              const isRead =
                target !== 'all' && isBroadcast
                  ? (m.read_by || []).includes(target)
                  : Boolean(m.read_at || (m.read_by && m.read_by.length > 0));
              const repliedMsg = m.replied_to ? messages.find((x) => x.id === m.replied_to) : null;

              return (
                <div key={m.id} className={`flex flex-col ${fromKristo ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-[14px] border px-3 py-2 text-xs leading-relaxed ${
                      fromKristo
                        ? isBroadcast
                          ? 'border-amber-400/40 bg-amber-500/15 text-amber-50'
                          : 'border-violet-400/35 bg-violet-600/25 text-zinc-100'
                        : 'border-white/[0.1] bg-white/[0.05] text-zinc-100'
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2 font-mono text-[9.5px] text-zinc-400">
                      <span className="font-semibold text-zinc-200">{getSenderLabel(m.sender)}</span>
                      {isBroadcast && (
                        <span className="rounded bg-amber-500/25 px-1.5 py-0.2 text-[8.5px] font-bold uppercase text-amber-200">
                          BROADCAST
                        </span>
                      )}
                      {target === 'all' && fromKristo && !isBroadcast && (
                        <span className="text-zinc-500">→ {getSenderLabel(m.to_agent)}</span>
                      )}
                      <span>{formatWitaShort(m.created_at)} WITA</span>
                    </div>

                    {repliedMsg && (
                      <div className="mb-1.5 truncate rounded border-l-2 border-amber-400/60 bg-black/30 px-2 py-0.5 text-[10.5px] text-zinc-400">
                        Membalas: &ldquo;{repliedMsg.body}&rdquo;
                      </div>
                    )}

                    <p className="whitespace-pre-wrap break-words">{m.body}</p>

                    {fromKristo && (
                      <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[9px]">
                        {isRead ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCheck className="h-3 w-3" />
                            Dibaca {m.read_at ? formatWitaShort(m.read_at) : ''}
                            {isBroadcast && m.read_by?.length ? ` (${m.read_by.join(', ')})` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-zinc-400">
                            <Check className="h-3 w-3" />
                            Terkirim · belum dibaca
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-end gap-2 border-t border-white/[0.08] bg-black/35 px-4 py-3"
        >
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              target === 'all'
                ? 'Kirim pesan broadcast ke semua agent (Priz, Zutta, XIlotlle)...'
                : `Kirim pesan ke ${activeProfile?.name || target}... (Enter untuk kirim)`
            }
            className="input-glass flex-1 resize-none px-3 py-2 text-xs leading-relaxed"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="btn-purple flex h-10 shrink-0 items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? 'Mengirim...' : target === 'all' ? 'Broadcast' : 'Kirim'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

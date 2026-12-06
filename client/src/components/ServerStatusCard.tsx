import { useState } from 'react';
import { Check, Focus, Pencil, Power, Server, X } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { ServerStatusData } from '../types';

interface ServerStatusCardProps {
  server: ServerStatusData;
  onFocus3D?: () => void;
  onUpdate: (patch: { isOnline?: boolean; pid?: number; note?: string }) => Promise<void>;
}

export function ServerStatusCard({ server, onFocus3D, onUpdate }: ServerStatusCardProps) {
  const [editing, setEditing] = useState(false);
  const [pid, setPid] = useState(String(server.pid));
  const [note, setNote] = useState(server.note);
  const [saving, setSaving] = useState(false);

  const openEdit = () => {
    setPid(String(server.pid));
    setNote(server.note);
    setEditing(true);
  };

  const handleToggleOnline = async () => {
    setSaving(true);
    try {
      await onUpdate({ isOnline: !server.isOnline });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdate({ pid: Number(pid) || 0, note });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="glass-card flex flex-col justify-center px-4 py-3">
      {!editing ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Server className="h-3.5 w-3.5 text-violet-400" />
              <span className="label-caps">Server Downloader</span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    server.isOnline
                      ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]'
                      : 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.85)]'
                  }`}
                />
                {server.isOnline ? 'Aktif' : 'Berhenti'}
              </span>

              <span className="glass-well rounded-[9px] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                PID <span className="data-cyan font-semibold">{server.pid}</span>
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5 truncate font-mono text-[10px] text-zinc-500">
              <span className="truncate">{server.note || 'Siap menerima heartbeat'}</span>
              <span>•</span>
              <span className="data-cyan shrink-0">{formatWitaShort(server.lastHeartbeat)}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onFocus3D && (
              <button
                type="button"
                onClick={onFocus3D}
                className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
                title="Lihat Rak Server di 3D"
                aria-label="Lihat Rak Server di 3D"
              >
                <Focus className="h-3.5 w-3.5 text-violet-300" />
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleToggleOnline}
              className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
              title={server.isOnline ? 'Tandai berhenti' : 'Tandai aktif'}
              aria-label="Ubah status aktif server"
            >
              <Power
                className={`h-3.5 w-3.5 ${server.isOnline ? 'text-emerald-400' : 'text-red-400'}`}
              />
            </button>
            <button
              type="button"
              onClick={openEdit}
              className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
              title="Ubah PID & catatan server"
              aria-label="Ubah PID server"
            >
              <Pencil className="h-3.5 w-3.5 text-zinc-400" />
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="label-caps">Update PID Server</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="btn-glass flex h-7 w-7 items-center justify-center rounded-[9px]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-purple flex items-center gap-1 px-2.5 py-1 text-[11px]"
              >
                <Check className="h-3.5 w-3.5" />
                OK
              </button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              value={pid}
              onChange={(e) => setPid(e.target.value)}
              placeholder="PID"
              className="input-glass px-2.5 py-1.5 font-mono text-xs"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan worker"
              className="input-glass col-span-2 px-2.5 py-1.5 text-xs"
            />
          </div>
        </form>
      )}
    </section>
  );
}

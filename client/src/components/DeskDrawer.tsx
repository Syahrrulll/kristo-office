import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Laptop, Radio, Save, X } from 'lucide-react';
import { officeApi } from '../lib/api';
import { readImageFileAsDataUrl, useCharacterImage } from '../lib/avatars';
import { formatWitaShort } from '../lib/time';
import type { ActivityEntry, AgentActivity, AgentProfile, AgentStatus, AuthUser, OfficeState } from '../types';
import { ACTIVITY_OPTIONS } from './office3d/zones';

interface DeskDrawerProps {
  profile: AgentProfile | null;
  activities: ActivityEntry[];
  currentUser: AuthUser;
  onClose: () => void;
  onStateChange: (state: OfficeState) => void;
  onSave: (
    username: AgentProfile['username'],
    patch: { status: AgentStatus; activity: AgentActivity; currentTask: string; lastCompleted: string; deskNote: string }
  ) => Promise<void>;
}

export function DeskDrawer({
  profile,
  activities,
  currentUser,
  onClose,
  onStateChange,
  onSave,
}: DeskDrawerProps) {
  const [status, setStatus] = useState<AgentStatus>('active');
  const [activity, setActivity] = useState<AgentActivity>('auto');
  const [currentTask, setCurrentTask] = useState('');
  const [lastCompleted, setLastCompleted] = useState('');
  const [deskNote, setDeskNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const portraitSrc = useCharacterImage(profile?.username || '');

  useEffect(() => {
    if (!profile) return;
    setStatus(profile.status);
    setActivity(profile.activity || 'auto');
    setCurrentTask(profile.currentTask);
    setLastCompleted(profile.lastCompleted);
    setDeskNote(profile.deskNote);
    setSaved(false);
  }, [profile]);

  if (!profile) return null;

  const canEdit = currentUser.role === 'owner' || currentUser.username === profile.username;
  const personalLogs = activities.filter(
    (a) => a.actor.toLowerCase() === profile.name.toLowerCase()
  );
  const isLive = profile.isConnected;

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file || !canEdit) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      const res = await officeApi.uploadAvatar(profile.username, dataUrl);
      onStateChange(res.state);
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    try {
      await onSave(profile.username, { status, activity, currentTask, lastCompleted, deskNote });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div
        className="glass-card flex h-full w-full max-w-md flex-col overflow-hidden rounded-none rounded-l-[24px] border-r-0 p-5"
        role="dialog"
        aria-label={`Meja ${profile.name}`}
      >
        {/* Hero Character Banner */}
        <div className="relative h-44 shrink-0 overflow-hidden rounded-[18px] border border-white/10 bg-[#09090d]">
          {portraitSrc && (
            <img
              src={portraitSrc}
              alt={`Karakter ${profile.name}`}
              className={`h-full w-full object-cover object-[center_22%] transition-all duration-500 ${
                !isLive && profile.status === 'offline' ? 'grayscale-[80%] brightness-60' : ''
              }`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0c] via-[#0c0c0c]/35 to-transparent" />

          {canEdit && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="btn-glass absolute left-3 top-3 flex items-center gap-1.5 bg-black/65 px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-md"
              >
                <Camera className="h-3.5 w-3.5 text-violet-300" />
                <span>{uploadingPhoto ? 'Mengunggah...' : 'Ganti Foto'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="btn-glass absolute right-3 top-3 flex h-8 w-8 items-center justify-center bg-black/60 backdrop-blur-md"
            aria-label="Tutup meja"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-white">Meja {profile.name}</h2>
                <span className="rounded-md border border-violet-400/40 bg-violet-600/30 px-2 py-0.5 font-mono text-[10px] uppercase text-violet-100 backdrop-blur-md">
                  {profile.title}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[10px] text-zinc-300">
                {profile.username === 'priz'
                  ? 'Mengarahkan, memberi tugas, menentukan prioritas'
                  : 'Eksekutor & laporan berkala real-time'}
              </p>
            </div>

            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] backdrop-blur-md ${
                isLive
                  ? 'border border-emerald-400/50 bg-emerald-500/25 text-emerald-100'
                  : 'border border-white/15 bg-black/60 text-zinc-400'
              }`}
            >
              {isLive
                ? profile.connectionMode === 'ws'
                  ? 'LIVE · WS'
                  : 'LIVE · HB'
                : 'BELUM TERHUBUNG'}
            </span>
          </div>
        </div>

        <div className="glass-scroll mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
          {/* Active Connections */}
          <section className="glass-well rounded-[16px] p-3.5">
            <div className="flex items-center justify-between">
              <span className="label-caps">Sesi Aktif ({profile.name})</span>
              <span className="data-cyan text-xs">{profile.activeClients.length} sesi</span>
            </div>
            {profile.activeClients.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">
                Belum ada sesi Web atau Muse yang terhubung saat ini.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {profile.activeClients.map((c, idx) => (
                  <li
                    key={`${c.label}-${idx}`}
                    className="flex items-center justify-between rounded-[10px] border border-violet-400/25 bg-violet-500/[0.09] px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-zinc-200">
                      {c.type === 'muse' ? (
                        <Radio className="h-3.5 w-3.5 text-violet-300" />
                      ) : (
                        <Laptop className="h-3.5 w-3.5 text-violet-300" />
                      )}
                      {c.label}
                    </span>
                    <span className="data-cyan text-[11px]">{formatWitaShort(c.lastSeenAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Desk Status Editor */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <span className="label-caps block">Kontrol Meja & Fokus</span>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'active', label: profile.username === 'priz' ? 'Memantau' : 'Aktif', dot: 'bg-emerald-400' },
                  { id: 'waiting', label: 'Menunggu', dot: 'bg-amber-400' },
                  { id: 'offline', label: 'Offline', dot: 'bg-zinc-500' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setStatus(item.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-[12px] border py-2 text-xs font-medium transition ${
                    status === item.id
                      ? 'border-violet-400/60 bg-violet-500/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20'
                  } disabled:opacity-50`}
                >
                  <span className={`h-2 w-2 rounded-full ${item.dot}`} />
                  {item.label}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Aktivitas Karakter 3D
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {ACTIVITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setActivity(opt.id)}
                    className={`rounded-[10px] border px-2 py-1.5 font-mono text-[10.5px] transition ${
                      activity === opt.id
                        ? 'border-violet-400/65 bg-violet-500/20 text-violet-100'
                        : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20'
                    } disabled:opacity-50`}
                    title={opt.desc}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Sedang Mengerjakan
              </label>
              <input
                type="text"
                value={currentTask}
                onChange={(e) => setCurrentTask(e.target.value)}
                disabled={!canEdit}
                className="input-glass w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Terakhir Selesai
              </label>
              <input
                type="text"
                value={lastCompleted}
                onChange={(e) => setLastCompleted(e.target.value)}
                disabled={!canEdit}
                className="input-glass w-full px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Catatan Meja
              </label>
              <textarea
                rows={3}
                value={deskNote}
                onChange={(e) => setDeskNote(e.target.value)}
                disabled={!canEdit}
                className="input-glass w-full resize-none px-3 py-2 text-xs disabled:opacity-60"
              />
            </div>

            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="btn-purple flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold"
              >
                {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                {saving ? 'Menyimpan...' : saved ? 'Tersimpan & Disiarkan' : 'Simpan Pembaruan Meja'}
              </button>
            )}
          </form>

          {/* Personal Activity Log */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="label-caps">Log Aktivitas {profile.name}</span>
              <span className="data-cyan text-[11px]">{personalLogs.length}</span>
            </div>
            <div className="space-y-2">
              {personalLogs.length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada aktivitas tercatat.</p>
              ) : (
                personalLogs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-[12px] border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-violet-300">{log.actor}</span>
                      <span className="data-cyan text-[10px]">{formatWitaShort(log.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-zinc-300">{log.message}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

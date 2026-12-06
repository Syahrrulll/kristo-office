import { useEffect, useState } from 'react';
import { Clock3, Plus, Save, Trash2, X } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { AgentUsername, OfficeTask, TaskCategory, TaskColumn, TaskPriority } from '../types';

interface TaskModalProps {
  mode: 'create' | 'edit' | null;
  task: OfficeTask | null;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    owner: AgentUsername;
    category: TaskCategory;
    priority: TaskPriority;
    columnStatus: TaskColumn;
    dueDate: string;
    resultSummary: string;
  }) => Promise<void>;
  onUpdate: (
    id: number,
    patch: {
      title: string;
      description: string;
      owner: AgentUsername;
      category: TaskCategory;
      priority: TaskPriority;
      columnStatus: TaskColumn;
      dueDate: string;
      resultSummary: string;
    }
  ) => Promise<void>;
  onAddTimeline: (id: number, action: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function TaskModal({
  mode,
  task,
  onClose,
  onCreate,
  onUpdate,
  onAddTimeline,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [owner, setOwner] = useState<AgentUsername>('zutta');
  const [category, setCategory] = useState<TaskCategory>('jasa-web');
  const [priority, setPriority] = useState<TaskPriority>('sedang');
  const [columnStatus, setColumnStatus] = useState<TaskColumn>('antrean');
  const [dueDate, setDueDate] = useState('');
  const [resultSummary, setResultSummary] = useState('');
  const [timelineInput, setTimelineInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'edit' && task) {
      setTitle(task.title);
      setDescription(task.description);
      setOwner(task.owner);
      setCategory(task.category);
      setPriority(task.priority || 'sedang');
      setColumnStatus(task.columnStatus);
      setDueDate(task.dueDate);
      setResultSummary(task.resultSummary);
      setTimelineInput('');
    } else if (mode === 'create') {
      setTitle('');
      setDescription('');
      setOwner('zutta');
      setCategory('jasa-web');
      setPriority('sedang');
      setColumnStatus('antrean');
      setDueDate('');
      setResultSummary('');
      setTimelineInput('');
    }
  }, [mode, task]);

  if (!mode) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      if (mode === 'create') {
        await onCreate({ title, description, owner, category, priority, columnStatus, dueDate, resultSummary });
        onClose();
      } else if (task) {
        await onUpdate(task.id, {
          title,
          description,
          owner,
          category,
          priority,
          columnStatus,
          dueDate,
          resultSummary,
        });
        onClose();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTimelineAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !timelineInput.trim()) return;
    setBusy(true);
    try {
      await onAddTimeline(task.id, timelineInput.trim());
      setTimelineInput('');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    setBusy(true);
    try {
      await onDelete(task.id);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div
        className="glass-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden p-5"
        role="dialog"
        aria-label={mode === 'create' ? 'Tugas Baru' : 'Detail Tugas'}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div>
            <span className="label-caps">{mode === 'create' ? 'Tambah Kartu' : 'Detail & Timeline Tugas'}</span>
            <h2 className="mt-1 text-base font-semibold text-white">
              {mode === 'create' ? 'Buat Tugas Baru' : task?.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-glass flex h-8 w-8 items-center justify-center"
            aria-label="Tutup modal tugas"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="glass-scroll mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
          <form id="task-form" onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Judul Tugas
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Optimasi halaman checkout klien"
                className="input-glass w-full px-3 py-2 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Pemilik
                </label>
                <select
                  value={owner}
                  onChange={(e) => setOwner(e.target.value as AgentUsername)}
                  className="input-glass w-full px-3 py-2 text-xs"
                >
                  <option value="zutta">Zutta (Karyawan)</option>
                  <option value="priz">Priz (Bos)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Kategori Proyek
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="input-glass w-full px-3 py-2 text-xs"
                >
                  <option value="jasa-web">Ungu — Jasa Web</option>
                  <option value="pr-social">Biru — PR.SOCIAL</option>
                  <option value="proyek-baru">Abu-abu — Proyek Baru</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Prioritas
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="input-glass w-full px-3 py-2 text-xs"
                >
                  <option value="tinggi">Tinggi</option>
                  <option value="sedang">Sedang</option>
                  <option value="rendah">Rendah</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Kolom
                </label>
                <select
                  value={columnStatus}
                  onChange={(e) => setColumnStatus(e.target.value as TaskColumn)}
                  className="input-glass w-full px-3 py-2 text-xs"
                >
                  <option value="antrean">Antrean</option>
                  <option value="dikerjakan">Dikerjakan</option>
                  <option value="selesai">Selesai</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Tanggal
                </label>
                <input
                  type="text"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  placeholder="07 Des 2026 (kosong = hari ini)"
                  className="input-glass w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Hasil Singkat (tampil di Selesai)
                </label>
                <input
                  type="text"
                  value={resultSummary}
                  onChange={(e) => setResultSummary(e.target.value)}
                  placeholder="Ringkasan hasil setelah selesai"
                  className="input-glass w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Deskripsi / Brief Singkat
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail instruksi yang muncul saat hover card peek..."
                className="input-glass w-full resize-none px-3 py-2 text-xs"
              />
            </div>
          </form>

          {/* Per-card Activity Timeline (Visiban pattern) */}
          {mode === 'edit' && task && (
            <section className="rounded-[16px] border border-white/[0.07] bg-black/30 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="label-caps">Timeline Aktivitas Kartu</span>
                <span className="data-cyan text-[11px]">{task.timeline.length} entri</span>
              </div>

              <form onSubmit={handleTimelineAdd} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={timelineInput}
                  onChange={(e) => setTimelineInput(e.target.value)}
                  placeholder="Tambah catatan progres untuk kartu ini..."
                  className="input-glass flex-1 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !timelineInput.trim()}
                  className="btn-glass flex items-center gap-1 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5 text-violet-300" />
                  Catat
                </button>
              </form>

              <ul className="space-y-2">
                {task.timeline.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start gap-2 rounded-[10px] border border-white/[0.05] bg-white/[0.02] px-3 py-2 text-xs"
                  >
                    <Clock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-200">{ev.actor}</span>
                        <span className="data-cyan text-[10px]">{formatWitaShort(ev.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 text-zinc-400">{ev.action}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Modal Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3.5">
          {mode === 'edit' && task ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="btn-glass flex items-center gap-1.5 px-3 py-2 text-xs text-red-300 hover:border-red-500/40 hover:bg-red-500/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-glass px-3.5 py-2 text-xs">
              Batal
            </button>
            <button
              type="submit"
              form="task-form"
              disabled={busy}
              className="btn-purple flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <Save className="h-3.5 w-3.5" />
              {mode === 'create' ? 'Buat Tugas' : 'Simpan Perubahan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

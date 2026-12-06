import { useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Clock3, Plus } from 'lucide-react';
import { formatWitaShort } from '../lib/time';
import type { AgentUsername, OfficeTask, TaskCategory, TaskColumn, TaskPriority } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface KanbanBoardProps {
  tasks: OfficeTask[];
  onCreateClick: () => void;
  onSelectTask: (task: OfficeTask) => void;
  onMoveTask: (task: OfficeTask, nextColumn: TaskColumn) => void;
}

const COLUMNS: { id: TaskColumn; label: string; dot: string; topBorder: string }[] = [
  { id: 'antrean', label: 'Antrean', dot: 'bg-zinc-400', topBorder: 'from-zinc-400/35' },
  { id: 'dikerjakan', label: 'Dikerjakan', dot: 'bg-violet-400', topBorder: 'from-violet-400/60' },
  { id: 'selesai', label: 'Selesai', dot: 'bg-emerald-400', topBorder: 'from-emerald-400/45' },
];

// Kategori proyek (sesuai brief): Ungu = jasa web, Biru = PR.SOCIAL, Abu-abu = proyek baru
const CATEGORY_BADGE: Record<TaskCategory, { label: string; cls: string }> = {
  'jasa-web': {
    label: 'jasa web',
    cls: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
  },
  'pr-social': {
    label: 'PR.SOCIAL',
    cls: 'border-blue-400/35 bg-blue-500/15 text-blue-200',
  },
  'proyek-baru': {
    label: 'proyek baru',
    cls: 'border-zinc-500/35 bg-zinc-500/15 text-zinc-300',
  },
};

// Prioritas tugas terpisah (Temuan #3): Tinggi / Sedang / Rendah
const PRIORITY_BADGE: Record<TaskPriority, { label: string; cls: string; dot: string }> = {
  tinggi: {
    label: 'Tinggi',
    cls: 'border-rose-400/35 bg-rose-500/12 text-rose-200',
    dot: 'bg-rose-400',
  },
  sedang: {
    label: 'Sedang',
    cls: 'border-amber-400/35 bg-amber-500/12 text-amber-200',
    dot: 'bg-amber-400',
  },
  rendah: {
    label: 'Rendah',
    cls: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400',
    dot: 'bg-zinc-400',
  },
};

export function KanbanBoard({
  tasks,
  onCreateClick,
  onSelectTask,
  onMoveTask,
}: KanbanBoardProps) {
  const [ownerFilter, setOwnerFilter] = useState<'all' | AgentUsername>('all');
  const [mobileColumn, setMobileColumn] = useState<TaskColumn>('dikerjakan');
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  const filtered = ownerFilter === 'all' ? tasks : tasks.filter((t) => t.owner === ownerFilter);

  return (
    <section className="glass-card flex min-h-0 flex-1 flex-col p-3.5">
      {/* Board Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
        <div className="flex items-center gap-2.5">
          <span className="label-caps">Papan Tugas</span>
          <span className="rounded-full border border-white/[0.08] bg-black/40 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
            TOTAL <span className="data-cyan">{filtered.length}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-[11px] border border-white/[0.08] bg-black/45 p-0.5 font-mono text-[10px]">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'priz', label: 'Priz' },
                { id: 'zutta', label: 'Zutta' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOwnerFilter(opt.id)}
                className={`rounded-[8px] px-2.5 py-1 transition ${
                  ownerFilter === opt.id
                    ? 'accent-pill text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onCreateClick}
            className="btn-purple flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tugas</span>
          </button>
        </div>
      </div>

      {/* Mobile Column Switcher (< md) so phones never stack 3 tall columns */}
      <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-[12px] border border-white/[0.08] bg-black/45 p-1 font-mono text-[10.5px] md:hidden">
        {COLUMNS.map((col) => {
          const count = filtered.filter((t) => t.columnStatus === col.id).length;
          const active = mobileColumn === col.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setMobileColumn(col.id)}
              className={`flex items-center justify-center gap-1 rounded-[9px] py-1.5 transition ${
                active ? 'accent-pill text-white shadow' : 'text-zinc-400'
              }`}
            >
              <span>{col.label}</span>
              <span className={active ? 'text-white/90' : 'data-cyan'}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* 3 Columns Grid (1 active column on mobile, 3 side-by-side on md+) */}
      <div className="mt-2.5 grid min-h-0 flex-1 grid-cols-1 gap-2.5 md:grid-cols-3">
        {COLUMNS.map((col, colIdx) => {
          const colTasks = filtered.filter((t) => t.columnStatus === col.id);
          const prevCol = colIdx > 0 ? COLUMNS[colIdx - 1].id : null;
          const nextCol = colIdx < COLUMNS.length - 1 ? COLUMNS[colIdx + 1].id : null;

          return (
            <div
              key={col.id}
              className={`${
                mobileColumn === col.id ? 'flex' : 'hidden md:flex'
              } glass-well relative min-h-[220px] flex-col overflow-hidden rounded-[15px] p-2 lg:min-h-0`}
            >
              {/* Subtle top column hairline accent */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r ${col.topBorder} via-transparent to-transparent`}
              />

              {/* Column Title + Cyan Count */}
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  <h3 className="text-[11.5px] font-semibold tracking-wide text-zinc-200">
                    {col.label}
                  </h3>
                </div>
                <span className="data-cyan rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10.5px] font-medium">
                  {colTasks.length}
                </span>
              </div>

              {/* Cards list */}
              <div className="glass-scroll flex-1 space-y-2 overflow-y-auto pr-0.5">
                {colTasks.length === 0 ? (
                  <div className="flex h-16 items-center justify-center rounded-[12px] border border-dashed border-white/[0.07] font-mono text-[10px] text-zinc-600">
                    Kosong
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const cat = CATEGORY_BADGE[task.category];
                    const prio = PRIORITY_BADGE[task.priority || 'sedang'];
                    const isPeeking = hoveredId === task.id;
                    const latestEvent = task.timeline[0];

                    return (
                      <div
                        key={task.id}
                        onMouseEnter={() => setHoveredId(task.id)}
                        onMouseLeave={() => setHoveredId((curr) => (curr === task.id ? null : curr))}
                        onClick={() => onSelectTask(task)}
                        className="glass-subcard group cursor-pointer p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-medium ${cat.cls}`}
                            >
                              {cat.label}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-medium ${prio.cls}`}
                              title={`Prioritas ${prio.label}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} />
                              {prio.label}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-zinc-500">
                            <Calendar className="h-2.5 w-2.5" />
                            {task.dueDate}
                          </span>
                        </div>

                        <h4 className="mt-1.5 text-[12.5px] font-medium leading-snug text-zinc-100 group-hover:text-white">
                          {task.title}
                        </h4>

                        {task.columnStatus === 'selesai' && task.resultSummary && (
                          <div className="mt-1.5 rounded-[9px] border border-emerald-500/20 bg-emerald-500/[0.07] px-2 py-1 text-[10.5px] leading-snug text-emerald-200/90">
                            <span className="inline-flex items-center gap-1 font-mono text-[8.5px] uppercase tracking-wider text-emerald-300">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Hasil
                            </span>
                            <p className="mt-0.5 text-zinc-200">{task.resultSummary}</p>
                          </div>
                        )}

                        {/* Visiban Card Peek on Hover */}
                        {isPeeking && (
                          <div className="mt-1.5 space-y-1.5 border-t border-white/[0.07] pt-1.5 text-[10.5px]">
                            {task.description && (
                              <p className="line-clamp-2 leading-relaxed text-zinc-400">
                                {task.description}
                              </p>
                            )}
                            {latestEvent && (
                              <div className="flex items-start gap-1.5 rounded-[8px] bg-black/40 px-2 py-1 font-mono text-[9.5px] text-zinc-400">
                                <Clock3 className="mt-0.5 h-3 w-3 shrink-0 text-violet-400" />
                                <span className="line-clamp-2">
                                  <strong className="text-zinc-200">{latestEvent.actor}</strong>:{' '}
                                  {latestEvent.action}{' '}
                                  <span className="data-cyan">
                                    ({formatWitaShort(latestEvent.createdAt)})
                                  </span>
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                            <AvatarBadge username={task.owner} size="xs" showDot={false} />
                            {task.owner === 'priz' ? 'Priz' : 'Zutta'}
                          </span>

                          <div
                            className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {prevCol && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task, prevCol)}
                                title={`Pindah ke ${COLUMNS[colIdx - 1].label}`}
                                className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-white/10 bg-black/45 text-zinc-300 hover:border-white/30 hover:text-white sm:h-5 sm:w-5 sm:rounded-[7px]"
                              >
                                <ArrowLeft className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                              </button>
                            )}
                            {nextCol && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task, nextCol)}
                                title={`Pindah ke ${COLUMNS[colIdx + 1].label}`}
                                className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-white/10 bg-black/45 text-zinc-300 hover:border-white/30 hover:text-white sm:h-5 sm:w-5 sm:rounded-[7px]"
                              >
                                <ArrowRight className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

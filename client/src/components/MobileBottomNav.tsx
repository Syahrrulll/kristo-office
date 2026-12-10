import { Activity, Box, KanbanSquare, Users } from 'lucide-react';

export type MobileTab = 'studio' | 'team' | 'tasks' | 'feed';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChange: (tab: MobileTab) => void;
  liveCount: number;
  totalCount?: number;
  taskCount: number;
}

export function MobileBottomNav({
  activeTab,
  onChange,
  liveCount,
  totalCount = 11,
  taskCount,
}: MobileBottomNavProps) {
  const items: { id: MobileTab; label: string; icon: typeof Box; badge?: string }[] = [
    { id: 'studio', label: '3D Studio', icon: Box },
    { id: 'team', label: 'Tim', icon: Users, badge: `${liveCount}/${totalCount}` },
    { id: 'tasks', label: 'Tugas', icon: KanbanSquare, badge: String(taskCount) },
    { id: 'feed', label: 'Ops', icon: Activity },
  ];

  return (
    <nav
      aria-label="Navigasi Aplikasi Mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.09] bg-[#141822]/96 px-2 pt-1 pb-[calc(0.45rem+env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[8px] py-1.5 transition ${
                active
                  ? 'bg-[#13aff0]/14 text-sky-200'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {active && (
                <span className="absolute inset-x-4 top-0 h-[2px] bg-[#13aff0] shadow-[0_0_8px_rgba(19,175,240,0.9)]" />
              )}
              <div className="relative">
                <Icon className="h-4 w-4" />
                {item.badge && (
                  <span className="data-cyan absolute -right-4 -top-1.5 rounded-sm border border-[#13aff0]/30 bg-[#111520] px-1 text-[8px] leading-tight">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="font-mono text-[9.5px] font-medium tracking-wide">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

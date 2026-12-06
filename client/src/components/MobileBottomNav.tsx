import { Activity, Box, KanbanSquare, Users } from 'lucide-react';

export type MobileTab = 'studio' | 'team' | 'tasks' | 'feed';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  onChange: (tab: MobileTab) => void;
  liveCount: number;
  taskCount: number;
}

export function MobileBottomNav({
  activeTab,
  onChange,
  liveCount,
  taskCount,
}: MobileBottomNavProps) {
  const items: { id: MobileTab; label: string; icon: typeof Box; badge?: string }[] = [
    { id: 'studio', label: '3D Kantor', icon: Box },
    { id: 'team', label: 'Tim', icon: Users, badge: `${liveCount}/2` },
    { id: 'tasks', label: 'Tugas', icon: KanbanSquare, badge: String(taskCount) },
    { id: 'feed', label: 'Feed', icon: Activity },
  ];

  return (
    <nav
      aria-label="Navigasi Aplikasi Mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.1] bg-[#0b0b10]/92 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-2xl lg:hidden"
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
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[12px] py-1.5 transition ${
                active
                  ? 'bg-violet-600/25 text-violet-200 shadow-[inset_0_0_0_1px_rgba(167,139,250,0.4)]'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <div className="relative">
                <Icon className="h-4 w-4" />
                {item.badge && (
                  <span className="data-cyan absolute -right-4 -top-1.5 rounded-full border border-white/10 bg-[#0c0c12] px-1 text-[8.5px] leading-tight">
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

import React from 'react';
import { ArrowUpRight, Bot, CalendarClock, FileCode2 } from 'lucide-react';
import { QUICK_ACCESS_ITEMS } from '../../data/mockData';
import type { QuickAccessItem, RouteId } from '../../types/dashboard';

interface QuickAccessProps {
  onNavigate: (route: RouteId) => void;
}

const ICON_MAP: Record<
  QuickAccessItem['icon'],
  { Icon: React.ComponentType<{ className?: string }>; badgeClass: string }
> = {
  teacher: {
    Icon: Bot,
    badgeClass:
      'bg-[#8b5cf6]/12 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]',
  },
  notes: {
    Icon: FileCode2,
    badgeClass:
      'bg-[#f59e0b]/12 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]',
  },
  attendance: {
    Icon: CalendarClock,
    badgeClass:
      'bg-[#06b6d4]/12 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]',
  },
};

export const QuickAccess: React.FC<QuickAccessProps> = ({ onNavigate }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[15.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Quick Access
        </h2>
        <span className="text-[11.5px] font-medium text-[#7c857b] dark:text-[#788276]">
          Jump right in
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {QUICK_ACCESS_ITEMS.map((item) => {
          const { Icon, badgeClass } = ICON_MAP[item.icon];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.route)}
              className="group flex w-full items-center justify-between gap-3 rounded-xl border border-black/6 bg-[#f9faf7] p-3 text-left transition-all duration-150 hover:border-[#8eb839]/35 hover:bg-[#f1f6e8] dark:border-white/[0.05] dark:bg-[#1a1f1b] dark:hover:border-[#a9d155]/25 dark:hover:bg-[#1f261e]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-[#141714] dark:text-[#eef2ec]">
                    {item.label}
                  </div>
                  <div className="truncate text-[11.5px] text-[#6e776c] dark:text-[#869084]">
                    {item.hint}
                  </div>
                </div>
              </div>

              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#7c857b] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 dark:text-[#869084]" />
            </button>
          );
        })}
      </div>
    </div>
  );
};

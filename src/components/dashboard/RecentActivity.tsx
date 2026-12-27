import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CalendarCheck,
  FileCode2,
  History,
} from 'lucide-react';
import type { ActivityItem, RouteId } from '../../types/dashboard';

interface RecentActivityProps {
  items: ActivityItem[];
  onViewAll: (route: RouteId) => void;
}

const ACTIVITY_ICON_MAP: Record<
  ActivityItem['type'],
  { Icon: React.ComponentType<{ className?: string }>; badgeClass: string }
> = {
  notes: {
    Icon: FileCode2,
    badgeClass:
      'bg-[#f0e9fc] text-[#6d40b5] dark:bg-[#251e33] dark:text-[#b494f6]',
  },
  teacher: {
    Icon: Bot,
    badgeClass:
      'bg-[#e7f3dc] text-[#4f7719] dark:bg-[#1e2a18] dark:text-[#a9d155]',
  },
  attendance: {
    Icon: CalendarCheck,
    badgeClass:
      'bg-[#dff3e8] text-[#1c7c54] dark:bg-[#162d23] dark:text-[#4ade80]',
  },
  course: {
    Icon: BookOpen,
    badgeClass:
      'bg-[#fdf3da] text-[#b47b11] dark:bg-[#2a2213] dark:text-[#f5c451]',
  },
};

export const RecentActivity: React.FC<RecentActivityProps> = ({ items, onViewAll }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[16px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Recent Activity
        </h2>
        <button
          type="button"
          onClick={() => onViewAll('performance')}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f841d] transition-colors hover:text-[#476414] dark:text-[#a9d155] dark:hover:text-[#c3e46d]"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-black/10 py-8 text-center dark:border-white/10">
          <History className="mb-2 h-6 w-6 text-[#8b9489]" />
          <p className="text-[13px] text-[#6d766b] dark:text-[#869084]">
            No matching activity found.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5">
          {items.map((item) => {
            const { Icon, badgeClass } = ACTIVITY_ICON_MAP[item.type];
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-transparent px-2.5 py-2.5 transition-colors hover:border-black/5 hover:bg-[#f7f9f4] dark:hover:border-white/[0.04] dark:hover:bg-[#1a1f1b]"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${badgeClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-[13px] leading-snug text-[#2f372e] dark:text-[#d5ddd3]">
                    {item.title}{' '}
                    {item.highlight && (
                      <span className="font-semibold text-[#141714] dark:text-[#f2f5f0]">
                        {item.highlight}
                      </span>
                    )}
                  </p>
                </div>

                <span className="mt-0.5 shrink-0 text-[11px] font-medium text-[#818a7f] dark:text-[#768074]">
                  {item.timestamp}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

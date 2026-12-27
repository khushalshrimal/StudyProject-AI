import React from 'react';
import { Bot, CalendarClock, FileCode2, History } from 'lucide-react';
import type { ActivityLogRow } from '../../services/api';

interface RecentActivityProps {
  items: ActivityLogRow[];
}

const ACTIVITY_ICON_MAP: Record<
  ActivityLogRow['category'],
  { Icon: React.ComponentType<{ className?: string }>; badgeClass: string }
> = {
  notes: {
    Icon: FileCode2,
    badgeClass:
      'bg-[#f59e0b]/12 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]',
  },
  teacher: {
    Icon: Bot,
    badgeClass:
      'bg-[#8b5cf6]/12 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]',
  },
  attendance: {
    Icon: CalendarClock,
    badgeClass:
      'bg-[#06b6d4]/12 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]',
  },
};

export const RecentActivity: React.FC<RecentActivityProps> = ({ items }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[15.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Recent Activity
        </h2>
        <span className="text-[11.5px] font-medium text-[#7c857b] dark:text-[#788276]">
          Live log
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-black/10 bg-[#fafbf8] px-4 py-7 text-center dark:border-white/[0.08] dark:bg-[#121613]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#84cc16]/12 text-[#4d7c0f] dark:bg-[#a9d155]/15 dark:text-[#bae068]">
            <History className="h-5 w-5" />
          </div>
          <p className="mt-3 text-[13px] font-semibold text-[#1d231c] dark:text-[#e6ebe4]">
            No recent activity yet
          </p>
          <p className="mt-1 max-w-[240px] text-[12px] leading-relaxed text-[#6b7469] dark:text-[#869084]">
            Your AI Teacher sessions, generated notes, and attendance updates will show up here.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-2.5">
          {items.slice(0, 4).map((item) => {
            const { Icon, badgeClass } =
              ACTIVITY_ICON_MAP[item.category] || ACTIVITY_ICON_MAP.notes;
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
                    {item.title}
                  </p>
                </div>

                <span className="mt-0.5 shrink-0 text-[11px] font-medium text-[#818a7f] dark:text-[#768074]">
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Clock,
  Code2,
  Image as ImageIcon,
} from 'lucide-react';
import type { RouteId, ScheduleItem, ScheduleStatus } from '../../types/dashboard';

interface TodayScheduleProps {
  items: ScheduleItem[];
  onViewAll: (route: RouteId) => void;
}

const SUBJECT_ICON_MAP: Record<
  ScheduleItem['icon'],
  { Icon: React.ComponentType<{ className?: string }>; bgClass: string }
> = {
  image: {
    Icon: ImageIcon,
    bgClass:
      'bg-[#e8f0fe] text-[#3563a8] dark:bg-[#1e2730] dark:text-[#7db3e8]',
  },
  brain: {
    Icon: BrainCircuit,
    bgClass:
      'bg-[#f0e9fc] text-[#6d40b5] dark:bg-[#251e33] dark:text-[#b494f6]',
  },
  code: {
    Icon: Code2,
    bgClass:
      'bg-[#e7f3dc] text-[#4f7719] dark:bg-[#1e2a18] dark:text-[#a9d155]',
  },
};

const STATUS_STYLE_MAP: Record<ScheduleStatus, string> = {
  Completed:
    'border-[#5ea332]/25 bg-[#e9f5df] text-[#3e721b] dark:border-[#a9d155]/20 dark:bg-[#1e2d17] dark:text-[#9cd65a]',
  'In Progress':
    'border-[#d4961a]/30 bg-[#fdf3db] text-[#9b6608] dark:border-[#f0b942]/25 dark:bg-[#2c2313] dark:text-[#f5c75c]',
  Upcoming:
    'border-[#7c5cbf]/25 bg-[#f1ecfb] text-[#5e3fa3] dark:border-[#9e80e0]/20 dark:bg-[#231d33] dark:text-[#b89df2]',
};

export const TodaySchedule: React.FC<TodayScheduleProps> = ({ items, onViewAll }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[16px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Today&apos;s Schedule
        </h2>
        <button
          type="button"
          onClick={() => onViewAll('courses')}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#5f841d] transition-colors hover:text-[#476414] dark:text-[#a9d155] dark:hover:text-[#c3e46d]"
        >
          <span>View All</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-black/10 py-8 text-center dark:border-white/10">
          <Clock className="mb-2 h-6 w-6 text-[#8b9489]" />
          <p className="text-[13px] text-[#6d766b] dark:text-[#869084]">
            No matching classes found.
          </p>
        </div>
      ) : (
        <div className="flex-1 space-y-3">
          {items.map((item) => {
            const { Icon, bgClass } = SUBJECT_ICON_MAP[item.icon];
            return (
              <div
                key={item.id}
                className="group flex items-center justify-between gap-3 rounded-xl border border-black/6 bg-[#f9faf7] p-3 transition-all duration-150 hover:border-[#8eb839]/35 hover:bg-[#f2f6ea] dark:border-white/[0.05] dark:bg-[#1a1f1b] dark:hover:border-[#a9d155]/20 dark:hover:bg-[#1f2520]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${bgClass}`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-[#141714] dark:text-[#eef2ec]">
                      {item.subject}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#6e776c] dark:text-[#889286]">
                      <span>{item.time}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.room}</span>
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    STATUS_STYLE_MAP[item.status]
                  }`}
                >
                  {item.status === 'Completed' && <Check className="h-3 w-3 stroke-[2.5]" />}
                  {item.status === 'In Progress' && (
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                  )}
                  {item.status === 'Upcoming' && <Clock className="h-3 w-3" />}
                  {item.status}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

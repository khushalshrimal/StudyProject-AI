import React from 'react';
import { Award, CalendarDays, CheckCircle2, Flame } from 'lucide-react';
import type { StatMetric } from '../../types/dashboard';

interface StatCardProps {
  stat: StatMetric;
}

const ICON_CONFIG: Record<
  StatMetric['icon'],
  {
    Icon: React.ComponentType<{ className?: string }>;
    wrapperClass: string;
    barClass: string;
    badgeClass: string;
  }
> = {
  calendar: {
    Icon: CalendarDays,
    wrapperClass:
      'bg-[#eaf3d6] text-[#5d821c] dark:bg-[#232f1b] dark:text-[#b5d95b]',
    barClass: 'bg-[#8eb839] dark:bg-[#b5d95b]',
    badgeClass:
      'text-[#5d821c] bg-[#eaf3d6]/80 dark:text-[#b5d95b] dark:bg-[#232f1b]',
  },
  attendance: {
    Icon: CheckCircle2,
    wrapperClass:
      'bg-[#dff3e8] text-[#1c7c54] dark:bg-[#162d23] dark:text-[#4ade80]',
    barClass: 'bg-[#22c55e] dark:bg-[#4ade80]',
    badgeClass:
      'text-[#1c7c54] bg-[#dff3e8]/80 dark:text-[#4ade80] dark:bg-[#162d23]',
  },
  cgpa: {
    Icon: Award,
    wrapperClass:
      'bg-[#fdf3da] text-[#b47b11] dark:bg-[#2a2213] dark:text-[#f5c451]',
    barClass: 'bg-[#eab308] dark:bg-[#f5c451]',
    badgeClass:
      'text-[#b47b11] bg-[#fdf3da]/80 dark:text-[#f5c451] dark:bg-[#2a2213]',
  },
  streak: {
    Icon: Flame,
    wrapperClass:
      'bg-[#fde9dd] text-[#c2541a] dark:bg-[#2b1c14] dark:text-[#fb923c]',
    barClass: 'bg-[#f97316] dark:bg-[#fb923c]',
    badgeClass:
      'text-[#c2541a] bg-[#fde9dd]/80 dark:text-[#fb923c] dark:bg-[#2b1c14]',
  },
};

export const StatCard: React.FC<StatCardProps> = ({ stat }) => {
  const config = ICON_CONFIG[stat.icon];
  const { Icon } = config;

  return (
    <div className="group rounded-2xl border border-black/8 bg-white p-4.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#8eb839]/35 hover:shadow-md dark:border-white/[0.07] dark:bg-[#151916] dark:hover:border-[#a9d155]/25 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${config.wrapperClass}`}
          >
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[12.5px] font-medium text-[#667065] dark:text-[#8f998d]">
              {stat.label}
            </div>
            <div className="font-display mt-0.5 text-[24px] leading-tight font-bold tracking-tight text-[#141714] dark:text-[#f2f5f0]">
              {stat.value}
            </div>
          </div>
        </div>

        {stat.delta && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${config.badgeClass}`}
          >
            {stat.delta}
          </span>
        )}
      </div>

      {/* Subtle progress bar & sublabel */}
      <div className="mt-4 space-y-1.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/6 dark:bg-white/[0.07]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${config.barClass}`}
            style={{ width: `${stat.progress}%` }}
          />
        </div>
        {stat.sublabel && (
          <div className="flex items-center justify-between text-[11px] text-[#7c857b] dark:text-[#788276]">
            <span>{stat.sublabel}</span>
            <span>{stat.progress}%</span>
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import {
  ArrowUpRight,
  Bot,
  CalendarCheck,
  FileCode2,
  TrendingUp,
} from 'lucide-react';
import { QUICK_ACTIONS } from '../../data/mockData';
import type { QuickActionItem, RouteId } from '../../types/dashboard';

interface QuickActionsProps {
  onActionSelect: (route: RouteId) => void;
}

const ACTION_CONFIG: Record<
  QuickActionItem['icon'],
  {
    Icon: React.ComponentType<{ className?: string }>;
    cardClass: string;
    iconBoxClass: string;
  }
> = {
  notes: {
    Icon: FileCode2,
    cardClass:
      'border-[#7c5cbf]/20 bg-gradient-to-br from-[#f4effc] to-[#ece5fa] hover:border-[#7c5cbf]/40 dark:border-[#9e80e0]/15 dark:from-[#211c2d] dark:to-[#191622] dark:hover:border-[#9e80e0]/35',
    iconBoxClass:
      'bg-[#7c5cbf]/15 text-[#5e3fa3] dark:bg-[#9e80e0]/20 dark:text-[#c0a6f7]',
  },
  teacher: {
    Icon: Bot,
    cardClass:
      'border-[#5f8f29]/25 bg-gradient-to-br from-[#eef6e2] to-[#e4efd3] hover:border-[#5f8f29]/45 dark:border-[#a9d155]/20 dark:from-[#1c2817] dark:to-[#161f13] dark:hover:border-[#a9d155]/40',
    iconBoxClass:
      'bg-[#7da831]/20 text-[#496d16] dark:bg-[#a9d155]/20 dark:text-[#bae068]',
  },
  attendance: {
    Icon: CalendarCheck,
    cardClass:
      'border-[#c4871e]/20 bg-gradient-to-br from-[#fcf4e2] to-[#f8ebd0] hover:border-[#c4871e]/40 dark:border-[#e6aa3e]/15 dark:from-[#282014] dark:to-[#1e1810] dark:hover:border-[#e6aa3e]/35',
    iconBoxClass:
      'bg-[#d99b26]/15 text-[#9e6809] dark:bg-[#f0b942]/20 dark:text-[#f5c75c]',
  },
  performance: {
    Icon: TrendingUp,
    cardClass:
      'border-[#298574]/20 bg-gradient-to-br from-[#e7f5f2] to-[#daf0eb] hover:border-[#298574]/40 dark:border-[#49bda8]/15 dark:from-[#162624] dark:to-[#121d1c] dark:hover:border-[#49bda8]/35',
    iconBoxClass:
      'bg-[#298574]/15 text-[#1b6457] dark:bg-[#49bda8]/20 dark:text-[#6bd7c3]',
  },
};

export const QuickActions: React.FC<QuickActionsProps> = ({ onActionSelect }) => {
  return (
    <div
      id="quick-actions-section"
      className="flex h-full flex-col rounded-2xl border border-black/8 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[#151916]"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-[16px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
          Quick Actions
        </h2>
        <span className="text-[11.5px] font-medium text-[#7c857b] dark:text-[#788276]">
          Shortcuts
        </span>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
        {QUICK_ACTIONS.map((action) => {
          const config = ACTION_CONFIG[action.icon];
          const { Icon } = config;

          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onActionSelect(action.targetRoute)}
              className={`group relative flex flex-col justify-between rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 ${config.cardClass}`}
            >
              <div className="flex items-start justify-between">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${config.iconBoxClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-[#7c857b] opacity-60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 dark:text-[#98a296]" />
              </div>

              <div className="mt-4">
                <div className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                  {action.title}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#5e685d] dark:text-[#95a093]">
                  {action.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

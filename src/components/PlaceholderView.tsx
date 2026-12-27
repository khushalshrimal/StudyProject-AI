import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bot,
  CalendarClock,
  FileCode2,
  Settings,
} from 'lucide-react';
import type { RouteId } from '../types/dashboard';

interface PlaceholderViewProps {
  route: RouteId;
  onBackToDashboard: () => void;
}

const ROUTE_META: Record<
  Exclude<RouteId, 'dashboard'>,
  {
    title: string;
    description: string;
    Icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  'ai-teacher': {
    title: 'AI Teacher',
    description:
      'Your personal AI teacher workspace for uploading notes, asking questions, and receiving step-by-step explanations is ready to be built next.',
    Icon: Bot,
    badgeClass:
      'bg-[#8b5cf6]/15 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]',
  },
  'html-notes': {
    title: 'HTML Notes Generator',
    description:
      'Transform any topic, chapter, or uploaded study material into structured interactive HTML notes. This module is scheduled for the next phase.',
    Icon: FileCode2,
    badgeClass:
      'bg-[#f59e0b]/15 text-[#b45309] dark:bg-[#fbbf24]/15 dark:text-[#fcd34d]',
  },
  attendance: {
    title: 'Attendance Tracker',
    description:
      'Track attendance, calculate percentages, predict future attendance, and get at-risk alerts. Coming soon in the next build.',
    Icon: CalendarClock,
    badgeClass:
      'bg-[#06b6d4]/15 text-[#0e7490] dark:bg-[#22d3ee]/15 dark:text-[#67e8f9]',
  },
  progress: {
    title: 'My Study Progress',
    description:
      'Monitor your learning activity, generated notes, study progress, and academic insights once you start using the tools.',
    Icon: BarChart3,
    badgeClass:
      'bg-[#84cc16]/15 text-[#4d7c0f] dark:bg-[#a9d155]/15 dark:text-[#bae068]',
  },
  settings: {
    title: 'Settings',
    description:
      'Configure your workspace preferences, appearance, and notification settings.',
    Icon: Settings,
    badgeClass:
      'bg-black/8 text-[#3f473e] dark:bg-white/10 dark:text-[#d0d8ce]',
  },
};

export const PlaceholderView: React.FC<PlaceholderViewProps> = ({
  route,
  onBackToDashboard,
}) => {
  if (route === 'dashboard') return null;
  const meta = ROUTE_META[route];
  const { Icon } = meta;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border border-black/8 bg-white p-8 text-center shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div
        className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${meta.badgeClass}`}
      >
        <Icon className="h-7 w-7" />
      </div>
      <span className="rounded-full border border-black/8 bg-[#f4f6f1] px-3 py-0.5 text-[11px] font-semibold text-[#5e685d] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#98a296]">
        Dedicated Route · Placeholder
      </span>
      <h1 className="font-display mt-3 text-2xl font-bold text-[#141714] dark:text-[#f2f5f0]">
        {meta.title}
      </h1>
      <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#5c655b] dark:text-[#98a296]">
        {meta.description}
      </p>
      <button
        type="button"
        onClick={onBackToDashboard}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2.5 text-[13.5px] font-semibold text-[#0f1608] transition-all hover:bg-[#9ec947] dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </button>
    </div>
  );
};

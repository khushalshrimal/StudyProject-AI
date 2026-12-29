import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bot,
  CalendarClock,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { RouteId } from '../types/dashboard';

interface PlaceholderViewProps {
  route: RouteId;
  onBackToDashboard: () => void;
  onNavigate?: (route: RouteId) => void;
}

const ROUTE_META: Partial<
  Record<
    RouteId,
    {
      title: string;
      description: string;
      Icon: React.ComponentType<{ className?: string }>;
      badgeClass: string;
    }
  >
> = {
  'ai-teacher': {
    title: 'AI Teacher',
    description:
      'Your personal AI teacher workspace for uploading notes, asking questions, and receiving step-by-step explanations is ready to be built next.',
    Icon: Bot,
    badgeClass:
      'bg-[#8b5cf6]/15 text-[#6d28d9] dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]',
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
};

export const PlaceholderView: React.FC<PlaceholderViewProps> = ({
  route,
  onBackToDashboard,
  onNavigate,
}) => {
  const { isAuthenticated } = useAuth();
  const meta = ROUTE_META[route];
  if (!meta) return null;
  const { Icon } = meta;

  const requiresAccountForAiTeacher = route === 'ai-teacher' && !isAuthenticated;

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
        {requiresAccountForAiTeacher
          ? 'AI Teacher sessions save your conversation history securely to your cloud account. Sign in or register to start an AI Teacher session.'
          : meta.description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {requiresAccountForAiTeacher && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8b5cf6] px-5 py-2.5 text-[13.5px] font-semibold text-white transition-all hover:bg-[#7c3aed]"
          >
            <LogIn className="h-4 w-4" />
            Login to Start Session
          </button>
        )}
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 rounded-xl bg-[#8eb839] px-5 py-2.5 text-[13.5px] font-semibold text-[#0f1608] transition-all hover:bg-[#9ec947] dark:bg-[#b5d95b] dark:hover:bg-[#c3e46d]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </button>
      </div>
    </div>
  );
};

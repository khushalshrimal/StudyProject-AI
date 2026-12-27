import React from 'react';
import { ArrowLeft, Construction } from 'lucide-react';
import type { RouteId } from '../types/dashboard';

interface PlaceholderViewProps {
  route: RouteId;
  onBackToDashboard: () => void;
}

const ROUTE_META: Record<Exclude<RouteId, 'dashboard'>, { title: string; description: string }> = {
  'ai-teacher': {
    title: 'AI Teacher',
    description:
      'Your personal 24/7 AI tutor for doubt resolution, step-by-step explanations, and code examples is coming soon.',
  },
  'html-notes': {
    title: 'HTML Notes Generator',
    description:
      'Structured, interactive study notes generated from your syllabus and topics will be available here.',
  },
  attendance: {
    title: 'Attendance Tracker',
    description:
      'Detailed subject-wise attendance logs, threshold alerts, and semester projections are under development.',
  },
  courses: {
    title: 'My Courses',
    description:
      'Manage enrolled B.Tech CSE (DS) subjects, lecture materials, and syllabus milestones.',
  },
  performance: {
    title: 'Performance Analytics',
    description:
      'Track your CGPA trajectory, quiz scores, and topic mastery over time.',
  },
  settings: {
    title: 'Account & Settings',
    description:
      'Customize your profile, notification preferences, and workspace appearance.',
  },
};

export const PlaceholderView: React.FC<PlaceholderViewProps> = ({
  route,
  onBackToDashboard,
}) => {
  if (route === 'dashboard') return null;
  const meta = ROUTE_META[route];

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-2xl border border-black/8 bg-white p-8 text-center shadow-xs dark:border-white/[0.07] dark:bg-[#151916]">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#edf4de] text-[#5c811b] dark:bg-[#232f1b] dark:text-[#b5d95b]">
        <Construction className="h-7 w-7" />
      </div>
      <h1 className="font-display text-2xl font-bold text-[#141714] dark:text-[#f2f5f0]">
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

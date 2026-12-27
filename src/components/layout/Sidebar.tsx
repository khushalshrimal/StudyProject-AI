import React from 'react';
import {
  BookOpen,
  Bot,
  CalendarClock,
  FileCode2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { NAV_ITEMS } from '../../data/mockData';
import type { NavItem, RouteId } from '../../types/dashboard';

interface SidebarProps {
  activeRoute: RouteId;
  onSelectRoute: (route: RouteId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ICON_MAP: Record<NavItem['iconName'], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Bot,
  FileCode2,
  BookOpen,
  CalendarClock,
  Settings,
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleNavClick = (route: RouteId) => {
    onSelectRoute(route);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col border-r border-black/8 bg-white transition-transform duration-250 ease-out dark:border-white/[0.07] dark:bg-[#111412] lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#a9d155] to-[#6a8f29] text-[#0c1108] shadow-sm shadow-[#a9d155]/20">
              <GraduationCap className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="font-display text-[15px] font-bold tracking-tight text-[#141714] dark:text-[#f2f5f0]">
                Studyproject AI
              </div>
              <div className="text-[11px] font-medium tracking-wide text-[#768074] dark:text-[#889286]">
                Learn. Practice. Progress.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#5a6359] hover:bg-black/5 dark:text-[#9aa498] dark:hover:bg-white/5 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName];
            const isActive =
              activeRoute === item.id ||
              (item.id === 'dashboard' && activeRoute === 'progress');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'border border-[#8eb839]/30 bg-[#edf4de] text-[#1d2814] shadow-xs dark:border-[#a9d155]/20 dark:bg-[#232f1b] dark:text-[#f2f5f0]'
                    : 'border border-transparent text-[#525b51] hover:bg-[#f2f4ef] hover:text-[#141714] dark:text-[#98a296] dark:hover:bg-white/[0.04] dark:hover:text-[#e8ece6]'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#688e22] dark:text-[#a9d155]'
                      : 'text-[#7b8479] group-hover:text-[#3d453c] dark:text-[#7c857b] dark:group-hover:text-[#c7d0c5]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
                {isActive && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#688e22] dark:bg-[#a9d155]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Workspace Info */}
        <div className="border-t border-black/6 p-3.5 dark:border-white/[0.06]">
          <div className="rounded-2xl border border-[#8eb839]/20 bg-[#f4f8ec] p-3.5 dark:border-[#a9d155]/15 dark:bg-[#171e14]">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#3f5916] dark:text-[#bae068]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Study Workspace</span>
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-[#5c6858] dark:text-[#95a292]">
              All four study tools unified in one calm, focused space.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};

import React from 'react';
import {
  Bot,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  Crown,
  FileCode2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react';
import { NAV_ITEMS, STUDENT_PROFILE } from '../../data/mockData';
import type { NavItem, RouteId } from '../../types/dashboard';

interface SidebarProps {
  activeRoute: RouteId;
  onSelectRoute: (route: RouteId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onUpgradeClick: () => void;
}

const ICON_MAP: Record<NavItem['iconName'], React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Bot,
  FileCode2,
  CalendarCheck,
  BookOpen,
  TrendingUp,
  Settings,
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  mobileOpen,
  onCloseMobile,
  onUpgradeClick,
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
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col border-r border-black/8 bg-white transition-transform duration-250 ease-out dark:border-white/[0.07] dark:bg-[#111412] lg:static lg:translate-x-0 ${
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
            const isActive = activeRoute === item.id;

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

        {/* Bottom Section: Upgrade + Profile */}
        <div className="space-y-3 border-t border-black/6 p-3.5 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onUpgradeClick}
            className="group flex w-full items-center gap-3 rounded-2xl border border-[#d6b25e]/35 bg-gradient-to-br from-[#fdf8eb] to-[#f7efd7] p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#d6b25e]/60 hover:shadow-md dark:border-[#c89d3c]/25 dark:from-[#211c12] dark:to-[#171510] dark:hover:border-[#c89d3c]/45"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7bd4b]/20 text-[#b78516] dark:bg-[#e7bd4b]/15 dark:text-[#f0c659]">
              <Crown className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-[#231d10] dark:text-[#f3ead1]">
                Upgrade to Pro
              </div>
              <div className="truncate text-[11px] text-[#7a6b48] dark:text-[#a69874]">
                Unlock more features
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#9c8652] transition-transform group-hover:translate-x-0.5 dark:text-[#a69874]" />
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('settings')}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#344926] to-[#1e2a17] text-xs font-bold text-[#d4eb9c] ring-2 ring-[#a9d155]/30">
              {STUDENT_PROFILE.initials}
              <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#7fc241] dark:border-[#111412]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-[#141714] dark:text-[#eef2ec]">
                {STUDENT_PROFILE.name}
              </div>
              <div className="truncate text-[11px] text-[#6d766b] dark:text-[#869084]">
                {STUDENT_PROFILE.program}
              </div>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#7c857b]" />
          </button>
        </div>
      </aside>
    </>
  );
};

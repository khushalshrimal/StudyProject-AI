import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { RouteId, ThemeMode } from '../../types/dashboard';

interface TopNavProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (route: RouteId) => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  onNavigate,
}) => {
  const { isAuthenticated, profile, user, signOut } = useAuth();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const displayName =
    profile?.full_name?.trim() ||
    user?.email?.split('@')[0] ||
    'Student';
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-black/6 bg-[#f6f7f4]/85 px-4 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#0c0e0d]/85 sm:px-6 lg:px-8">
      {/* Left: Mobile menu + Search bar */}
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-black/8 bg-white text-[#2a3129] transition-colors hover:bg-black/5 dark:border-white/10 dark:bg-[#151916] dark:text-[#d8dfd6] dark:hover:bg-white/5 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c867a] dark:text-[#768074]" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tools, notes, or actions..."
            aria-label="Search workspace"
            className="h-10 w-full rounded-xl border border-black/8 bg-white pr-16 pl-10 text-[13.5px] text-[#141714] placeholder-[#8b9489] transition-all focus:border-[#7ea632] focus:ring-2 focus:ring-[#a9d155]/20 focus:outline-none dark:border-white/[0.08] dark:bg-[#151916] dark:text-[#f2f5f0] dark:placeholder-[#687266] dark:focus:border-[#a9d155]/50"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[#7c867a] hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 items-center rounded-md border border-black/8 bg-[#f4f5f1] px-1.5 py-0.5 text-[10px] font-medium text-[#7b8479] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#788276] sm:inline-flex">
              Ctrl K
            </span>
          )}
        </div>
      </div>

      {/* Right: Theme Toggle, Notifications, Auth (Login/Register OR Profile Dropdown) */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Theme Pill Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="relative flex h-9 items-center gap-1 rounded-full border border-black/8 bg-white p-1 transition-colors hover:border-black/15 dark:border-white/[0.09] dark:bg-[#151916] dark:hover:border-white/15"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
              theme === 'light'
                ? 'bg-[#e6efce] text-[#5e831d] shadow-xs'
                : 'text-[#6c756b]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
          </span>
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
              theme === 'dark'
                ? 'bg-[#26321d] text-[#bae068] shadow-xs'
                : 'text-[#7f887d]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
          </span>
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-black/8 bg-white text-[#414940] transition-colors hover:bg-[#eff2ea] dark:border-white/[0.09] dark:bg-[#151916] dark:text-[#c7d0c5] dark:hover:bg-[#1c211e]"
          >
            <Bell className="h-4 w-4" />
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2.5 w-76 origin-top-right rounded-2xl border border-black/10 bg-white p-4 shadow-xl shadow-black/10 dark:border-white/10 dark:bg-[#161a17] dark:shadow-black/50">
              <div className="text-[13.5px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                Notifications
              </div>
              <div className="mt-4 flex flex-col items-center py-4 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/[0.04] text-[#7c857b] dark:bg-white/[0.05] dark:text-[#869084]">
                  <Bell className="h-4.5 w-4.5" />
                </div>
                <p className="mt-2.5 text-[12.5px] font-medium text-[#3b433a] dark:text-[#cbd3c9]">
                  No notifications yet
                </p>
                <p className="mt-0.5 text-[11.5px] text-[#7c857b] dark:text-[#788276]">
                  Attendance alerts and study updates will appear here.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Auth Section: Login / Register for guests OR User Profile Dropdown when signed in */}
        {!isAuthenticated ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 text-[12.5px] font-semibold text-[#141714] transition-colors hover:bg-[#eff2ea] dark:border-white/10 dark:bg-[#151916] dark:text-[#f2f5f0] dark:hover:bg-[#1e2420]"
            >
              <LogIn className="h-3.5 w-3.5 text-[#7ea632]" />
              <span>Login</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#8eb839] px-3.5 text-[12.5px] font-semibold text-[#0f1608] shadow-xs transition-colors hover:bg-[#9ec947] dark:bg-[#b5d95b]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Register</span>
            </button>
          </div>
        ) : (
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((p) => !p)}
              className="flex h-9 items-center gap-2 rounded-full border border-black/8 bg-white py-1 pr-2.5 pl-1 transition-colors hover:bg-[#eff2ea] dark:border-white/[0.09] dark:bg-[#151916] dark:hover:bg-[#1c211e]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#a9d155] to-[#6a8f29] text-[11px] font-bold text-[#0c1108]">
                {initials}
              </span>
              <span className="hidden max-w-[120px] truncate text-[12.5px] font-semibold text-[#141714] dark:text-[#f2f5f0] sm:inline">
                {displayName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#7c867a]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2.5 w-56 origin-top-right rounded-2xl border border-black/10 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#161a17]">
                <div className="border-b border-black/6 px-3 py-2.5 dark:border-white/[0.06]">
                  <div className="truncate text-[13px] font-semibold text-[#141714] dark:text-[#f2f5f0]">
                    {displayName}
                  </div>
                  <div className="truncate text-[11px] text-[#757e73] dark:text-[#869084]">
                    {user?.email}
                  </div>
                </div>

                <div className="mt-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('settings');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#2d352c] hover:bg-black/5 dark:text-[#d5ddd3] dark:hover:bg-white/[0.05]"
                  >
                    <User className="h-4 w-4 text-[#7ea632]" />
                    <span>My Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onNavigate('settings');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#2d352c] hover:bg-black/5 dark:text-[#d5ddd3] dark:hover:bg-white/[0.05]"
                  >
                    <Settings className="h-4 w-4 text-[#7ea632]" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await signOut();
                      onNavigate('dashboard');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-[#b91c1c] hover:bg-[#fee8e7] dark:text-[#fca5a5] dark:hover:bg-[#2a1515]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

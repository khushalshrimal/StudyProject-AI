import { useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { HeroBanner } from './components/dashboard/HeroBanner';
import { StatsGrid } from './components/dashboard/StatsGrid';
import { TodaySchedule } from './components/dashboard/TodaySchedule';
import { QuickActions } from './components/dashboard/QuickActions';
import { RecentActivity } from './components/dashboard/RecentActivity';
import { PlaceholderView } from './components/PlaceholderView';
import {
  INITIAL_NOTIFICATIONS,
  RECENT_ACTIVITIES,
  TODAY_SCHEDULE,
} from './data/mockData';
import { useTheme } from './hooks/useTheme';
import type { NotificationItem, RouteId } from './types/dashboard';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeRoute, setActiveRoute] = useState<RouteId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleToggleNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    );
  };

  const handleExploreFeatures = () => {
    const el = document.getElementById('quick-actions-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const filteredSchedule = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TODAY_SCHEDULE;
    return TODAY_SCHEDULE.filter(
      (item) =>
        item.subject.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q) ||
        item.room.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return RECENT_ACTIVITIES;
    return RECENT_ACTIVITIES.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.highlight && item.highlight.toLowerCase().includes(q)),
    );
  }, [searchQuery]);

  return (
    <div className="flex min-h-screen bg-[#f6f7f4] text-[#141714] dark:bg-[#0c0e0d] dark:text-[#f2f5f0]">
      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={setActiveRoute}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onUpgradeClick={() =>
          showToast('Studyproject AI Pro plans are launching soon!')
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          notifications={notifications}
          onMarkAllRead={handleMarkAllRead}
          onToggleNotificationRead={handleToggleNotificationRead}
          onNavigate={setActiveRoute}
        />

        <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-5 p-4 sm:p-6 lg:p-7">
          {activeRoute === 'dashboard' ? (
            <>
              <HeroBanner onExploreFeatures={handleExploreFeatures} />
              <StatsGrid />
              <section
                aria-label="Schedule, quick actions, and recent activity"
                className="grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                <div className="lg:col-span-4">
                  <TodaySchedule
                    items={filteredSchedule}
                    onViewAll={setActiveRoute}
                  />
                </div>
                <div className="lg:col-span-4">
                  <QuickActions onActionSelect={setActiveRoute} />
                </div>
                <div className="lg:col-span-4">
                  <RecentActivity
                    items={filteredActivities}
                    onViewAll={setActiveRoute}
                  />
                </div>
              </section>
            </>
          ) : (
            <PlaceholderView
              route={activeRoute}
              onBackToDashboard={() => setActiveRoute('dashboard')}
            />
          )}
        </main>
      </div>

      {/* Subtle Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 rounded-xl border border-[#8eb839]/35 bg-[#1b2218] px-4 py-2.5 text-[13px] font-medium text-[#e9f5d5] shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;

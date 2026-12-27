import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { HeroBanner } from './components/dashboard/HeroBanner';
import { FeatureHeroGrid } from './components/dashboard/FeatureHeroGrid';
import { QuickAccess } from './components/dashboard/QuickAccess';
import { RecentNotes } from './components/dashboard/RecentNotes';
import { RecentActivity } from './components/dashboard/RecentActivity';
import { PlaceholderView } from './components/PlaceholderView';
import {
  HERO_FEATURES,
  RECENT_ACTIVITY,
  RECENT_NOTES,
} from './data/mockData';
import { useTheme } from './hooks/useTheme';
import type { RouteId } from './types/dashboard';

const ROUTE_PATHS: Record<RouteId, string> = {
  dashboard: '/',
  'ai-teacher': '/ai-teacher',
  'html-notes': '/html-notes',
  attendance: '/attendance',
  progress: '/progress',
  settings: '/settings',
};

function resolveRouteFromPath(pathname: string): RouteId {
  const entry = (Object.entries(ROUTE_PATHS) as [RouteId, string][]).find(
    ([, path]) => path === pathname,
  );
  return entry ? entry[0] : 'dashboard';
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeRoute, setActiveRoute] = useState<RouteId>(() =>
    resolveRouteFromPath(window.location.pathname),
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handlePopState = () => {
      setActiveRoute(resolveRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (route: RouteId) => {
    setActiveRoute(route);
    const targetPath = ROUTE_PATHS[route];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const filteredFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HERO_FEATURES;
    return HERO_FEATURES.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.tag.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  return (
    <div className="flex min-h-screen bg-[#f6f7f4] text-[#141714] dark:bg-[#0c0e0d] dark:text-[#f2f5f0]">
      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={handleNavigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigate={handleNavigate}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 space-y-6 p-4 sm:p-6 lg:p-7">
          {activeRoute === 'dashboard' ? (
            <>
              <HeroBanner />

              <FeatureHeroGrid
                features={filteredFeatures}
                onNavigate={handleNavigate}
              />

              <section
                aria-label="Quick access, recent notes, and recent activity"
                className="grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                <div className="lg:col-span-4">
                  <QuickAccess onNavigate={handleNavigate} />
                </div>
                <div className="lg:col-span-4">
                  <RecentNotes
                    notes={RECENT_NOTES}
                    onCreateNotes={handleNavigate}
                  />
                </div>
                <div className="lg:col-span-4">
                  <RecentActivity items={RECENT_ACTIVITY} />
                </div>
              </section>
            </>
          ) : (
            <PlaceholderView
              route={activeRoute}
              onBackToDashboard={() => handleNavigate('dashboard')}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;

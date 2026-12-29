import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { HeroBanner } from './components/dashboard/HeroBanner';
import { FeatureHeroGrid } from './components/dashboard/FeatureHeroGrid';
import { QuickAccess } from './components/dashboard/QuickAccess';
import { RecentNotes } from './components/dashboard/RecentNotes';
import { RecentActivity } from './components/dashboard/RecentActivity';
import { PlaceholderView } from './components/PlaceholderView';
import { SettingsPage } from './pages/SettingsPage';
import { HtmlNotesGeneratorPage } from './pages/HtmlNotesGeneratorPage';
import { MyNotesPage } from './pages/MyNotesPage';
import { AttendanceTrackerPage } from './pages/AttendanceTrackerPage';
import { AuthPages } from './pages/AuthPages';
import { GuestSyncModal } from './components/auth/GuestSyncModal';
import { NotesReader } from './components/notes/NotesReader';
import { useAuth } from './contexts/AuthContext';
import { guestDb } from './lib/guestDb';
import { HERO_FEATURES } from './data/mockData';
import { useTheme } from './hooks/useTheme';
import {
  api,
  type ActivityLogRow,
  type SafeAIConfig,
  type SavedNoteFull,
  type SavedNoteSummary,
} from './services/api';
import type { RouteId } from './types/dashboard';

const ROUTE_PATHS: Record<RouteId, string> = {
  dashboard: '/',
  'ai-teacher': '/ai-teacher',
  'html-notes': '/html-notes',
  'my-notes': '/my-notes',
  attendance: '/attendance',
  progress: '/progress',
  settings: '/settings',
  login: '/login',
  register: '/register',
  'forgot-password': '/forgot-password',
};

function parseLocation(pathname: string): {
  route: RouteId;
  noteId: string | null;
} {
  if (pathname.startsWith('/notes/')) {
    const noteId = pathname.slice('/notes/'.length).trim();
    if (noteId) return { route: 'html-notes', noteId };
  }
  const entry = (Object.entries(ROUTE_PATHS) as [RouteId, string][]).find(
    ([, path]) => path === pathname,
  );
  return { route: entry ? entry[0] : 'dashboard', noteId: null };
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const initialLoc = parseLocation(window.location.pathname);

  const [activeRoute, setActiveRoute] = useState<RouteId>(initialLoc.route);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(
    initialLoc.noteId,
  );
  const [openedNote, setOpenedNote] = useState<SavedNoteFull | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [aiConfig, setAiConfig] = useState<SafeAIConfig | null>(null);
  const [savedNotes, setSavedNotes] = useState<SavedNoteSummary[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogRow[]>([]);

  // Guest-to-cloud sync modal state
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncCounts, setSyncCounts] = useState({
    notes: 0,
    bookmarks: 0,
    attendanceReports: 0,
    activity: 0,
    total: 0,
  });
  const promptedUserRef = useRef<string | null>(null);

  const refreshWorkspaceData = useCallback(async () => {
    try {
      const [cfg, notesRes, actRes] = await Promise.all([
        api.getAIConfig(),
        api.listNotes(),
        api.getActivity(),
      ]);
      setAiConfig(cfg);
      setSavedNotes(notesRes.notes);
      setActivityLogs(actRes.activity);
    } catch {
      // ignore transient startup errors
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    // Reset current opened note when auth identity changes so previous user data is never leaked
    setOpenedNote(null);
    refreshWorkspaceData();
  }, [authLoading, isAuthenticated, user?.id, refreshWorkspaceData]);

  // Detect local guest data when user logs in
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      promptedUserRef.current = null;
      setSyncModalOpen(false);
      return;
    }
    if (promptedUserRef.current === user.id) return;
    promptedUserRef.current = user.id;

    guestDb
      .getPendingSyncCounts()
      .then((counts) => {
        if (counts.total > 0) {
          setSyncCounts(counts);
          setSyncModalOpen(true);
        }
      })
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (!activeNoteId) {
      setOpenedNote(null);
      return;
    }
    let cancelled = false;
    api
      .getNote(activeNoteId)
      .then((full) => {
        if (!cancelled) setOpenedNote(full);
      })
      .catch(() => {
        if (!cancelled) {
          setActiveNoteId(null);
          setOpenedNote(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeNoteId, isAuthenticated]);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseLocation(window.location.pathname);
      setActiveRoute(parsed.route);
      setActiveNoteId(parsed.noteId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (route: RouteId) => {
    setActiveNoteId(null);
    setOpenedNote(null);
    setActiveRoute(route);
    const targetPath = ROUTE_PATHS[route];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const handleOpenNote = (noteId: string) => {
    setActiveRoute('html-notes');
    setActiveNoteId(noteId);
    const targetPath = `/notes/${noteId}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  };

  const handleOpenSyncFromSettings = async () => {
    const counts = await guestDb.getPendingSyncCounts();
    setSyncCounts(counts);
    setSyncModalOpen(true);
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

  if (activeNoteId && openedNote) {
    return (
      <NotesReader
        note={openedNote}
        onBack={() => handleNavigate('my-notes')}
        onUpdateProgress={(patch) => {
          api.updateNote(openedNote.id, patch).then(() => refreshWorkspaceData());
        }}
      />
    );
  }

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
          {activeRoute === 'login' ||
          activeRoute === 'register' ||
          activeRoute === 'forgot-password' ? (
            <AuthPages
              mode={activeRoute}
              onNavigate={handleNavigate}
              onAuthSuccess={() => handleNavigate('dashboard')}
            />
          ) : activeRoute === 'dashboard' ? (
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
                    notes={savedNotes}
                    onCreateNotes={handleNavigate}
                    onOpenNote={handleOpenNote}
                  />
                </div>
                <div className="lg:col-span-4">
                  <RecentActivity items={activityLogs} />
                </div>
              </section>
            </>
          ) : activeRoute === 'settings' ? (
            <SettingsPage
              onConfigUpdated={(cfg) => {
                setAiConfig(cfg);
              }}
              onOpenSyncModal={handleOpenSyncFromSettings}
            />
          ) : activeRoute === 'html-notes' ? (
            <HtmlNotesGeneratorPage
              aiConfig={aiConfig}
              onNavigate={handleNavigate}
              onOpenNote={handleOpenNote}
              onNotesChanged={refreshWorkspaceData}
            />
          ) : activeRoute === 'my-notes' ? (
            <MyNotesPage
              onNavigate={handleNavigate}
              onOpenNote={handleOpenNote}
              onNotesChanged={refreshWorkspaceData}
            />
          ) : activeRoute === 'attendance' ? (
            <AttendanceTrackerPage onAttendanceChanged={refreshWorkspaceData} />
          ) : (
            <PlaceholderView
              route={activeRoute}
              onBackToDashboard={() => handleNavigate('dashboard')}
              onNavigate={handleNavigate}
            />
          )}
        </main>
      </div>

      {isAuthenticated && user && (
        <GuestSyncModal
          open={syncModalOpen}
          userId={user.id}
          counts={syncCounts}
          onClose={() => setSyncModalOpen(false)}
          onSyncComplete={refreshWorkspaceData}
        />
      )}
    </div>
  );
}

export default App;

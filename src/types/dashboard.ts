export type RouteId =
  | 'dashboard'
  | 'ai-teacher'
  | 'html-notes'
  | 'my-notes'
  | 'attendance'
  | 'progress'
  | 'settings'
  | 'login'
  | 'register'
  | 'forgot-password';

export type ThemeMode = 'dark' | 'light';

export interface NavItem {
  id: RouteId;
  label: string;
  path: string;
  iconName:
    | 'LayoutDashboard'
    | 'Bot'
    | 'FileCode2'
    | 'BookOpen'
    | 'CalendarClock'
    | 'Settings';
}

export interface FeatureCardData {
  id: string;
  title: string;
  description: string;
  cta: string;
  route: RouteId;
  accent: 'violet' | 'amber' | 'cyan' | 'lime';
  icon: 'teacher' | 'notes' | 'attendance' | 'progress';
  tag: string;
}

export interface QuickAccessItem {
  id: string;
  label: string;
  hint: string;
  route: RouteId;
  icon: 'teacher' | 'notes' | 'attendance';
}

export interface GeneratedNoteItem {
  id: string;
  title: string;
  topic: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  title: string;
  category: 'notes' | 'teacher' | 'attendance';
  timestamp: string;
}

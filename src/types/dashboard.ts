export type RouteId =
  | 'dashboard'
  | 'ai-teacher'
  | 'html-notes'
  | 'attendance'
  | 'courses'
  | 'performance'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export interface NavItem {
  id: RouteId;
  label: string;
  iconName:
    | 'LayoutDashboard'
    | 'Bot'
    | 'FileCode2'
    | 'CalendarCheck'
    | 'BookOpen'
    | 'TrendingUp'
    | 'Settings';
  badge?: string;
}

export interface StatMetric {
  id: string;
  label: string;
  value: string;
  sublabel?: string;
  delta?: string;
  progress: number;
  icon: 'calendar' | 'attendance' | 'cgpa' | 'streak';
  accent: 'lime' | 'emerald' | 'amber' | 'orange';
}

export type ScheduleStatus = 'Completed' | 'In Progress' | 'Upcoming';

export interface ScheduleItem {
  id: string;
  subject: string;
  code: string;
  time: string;
  room: string;
  status: ScheduleStatus;
  icon: 'image' | 'brain' | 'code';
}

export interface QuickActionItem {
  id: string;
  title: string;
  subtitle: string;
  targetRoute: RouteId;
  icon: 'notes' | 'teacher' | 'attendance' | 'performance';
  tone: 'violet' | 'emerald' | 'amber' | 'teal';
}

export interface ActivityItem {
  id: string;
  title: string;
  highlight?: string;
  timestamp: string;
  type: 'notes' | 'teacher' | 'attendance' | 'course';
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  type: 'class' | 'ai' | 'attendance' | 'streak';
}

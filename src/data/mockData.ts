import type {
  ActivityEntry,
  FeatureCardData,
  GeneratedNoteItem,
  NavItem,
  QuickAccessItem,
} from '../types/dashboard';

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/',
    iconName: 'LayoutDashboard',
  },
  {
    id: 'ai-teacher',
    label: 'AI Teacher',
    path: '/ai-teacher',
    iconName: 'Bot',
  },
  {
    id: 'html-notes',
    label: 'HTML Notes Generator',
    path: '/html-notes',
    iconName: 'FileCode2',
  },
  {
    id: 'my-notes',
    label: 'My Notes',
    path: '/my-notes',
    iconName: 'BookOpen',
  },
  {
    id: 'attendance',
    label: 'Attendance Tracker',
    path: '/attendance',
    iconName: 'CalendarClock',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    iconName: 'Settings',
  },
];

export const HERO_FEATURES: FeatureCardData[] = [
  {
    id: 'feature-ai-teacher',
    title: 'AI Teacher',
    tag: 'Interactive Tutor',
    description:
      'Your personal AI teacher. Understand complex topics, upload notes, ask questions and get step-by-step explanations.',
    cta: 'Start Learning',
    route: 'ai-teacher',
    accent: 'violet',
    icon: 'teacher',
  },
  {
    id: 'feature-html-notes',
    title: 'HTML Notes Generator',
    tag: 'Smart Study Docs',
    description:
      'Transform any topic, chapter or uploaded study material into beautifully structured interactive HTML notes.',
    cta: 'Create Notes',
    route: 'html-notes',
    accent: 'amber',
    icon: 'notes',
  },
  {
    id: 'feature-attendance',
    title: 'Attendance Tracker',
    tag: 'Smart Predictions',
    description:
      'Track attendance, calculate your percentage, predict future attendance and receive alerts when attendance is at risk.',
    cta: 'Track Attendance',
    route: 'attendance',
    accent: 'cyan',
    icon: 'attendance',
  },
  {
    id: 'feature-study-dashboard',
    title: 'My Study Dashboard',
    tag: 'Progress & Insights',
    description:
      'Monitor your learning activity, generated notes, study progress and important academic insights.',
    cta: 'View Progress',
    route: 'progress',
    accent: 'lime',
    icon: 'progress',
  },
];

export const QUICK_ACCESS_ITEMS: QuickAccessItem[] = [
  {
    id: 'qa-continue',
    label: 'Continue learning',
    hint: 'Open AI Teacher workspace',
    route: 'ai-teacher',
    icon: 'teacher',
  },
  {
    id: 'qa-notes',
    label: 'Generate notes',
    hint: 'Build structured HTML notes',
    route: 'html-notes',
    icon: 'notes',
  },
  {
    id: 'qa-attendance',
    label: 'Update attendance',
    hint: 'Log or forecast classes',
    route: 'attendance',
    icon: 'attendance',
  },
];

// Empty by default — populated when real notes & activity are created
export const RECENT_NOTES: GeneratedNoteItem[] = [];
export const RECENT_ACTIVITY: ActivityEntry[] = [];

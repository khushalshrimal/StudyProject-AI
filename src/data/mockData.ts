import type {
  ActivityItem,
  NavItem,
  NotificationItem,
  QuickActionItem,
  ScheduleItem,
  StatMetric,
} from '../types/dashboard';

export const STUDENT_PROFILE = {
  name: 'Khushal Shrimal',
  firstName: 'Khushal',
  program: 'B.Tech CSE (DS)',
  semester: 'Semester 6',
  initials: 'KS',
};

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', iconName: 'LayoutDashboard' },
  { id: 'ai-teacher', label: 'AI Teacher', iconName: 'Bot' },
  { id: 'html-notes', label: 'HTML Notes', iconName: 'FileCode2' },
  { id: 'attendance', label: 'Attendance', iconName: 'CalendarCheck' },
  { id: 'courses', label: 'My Courses', iconName: 'BookOpen' },
  { id: 'performance', label: 'Performance', iconName: 'TrendingUp' },
  { id: 'settings', label: 'Settings', iconName: 'Settings' },
];

export const DASHBOARD_STATS: StatMetric[] = [
  {
    id: 'classes',
    label: "Today's Classes",
    value: '2 / 5',
    delta: '+20%',
    sublabel: '2 completed',
    progress: 40,
    icon: 'calendar',
    accent: 'lime',
  },
  {
    id: 'attendance',
    label: 'Attendance',
    value: '92%',
    delta: '+2%',
    sublabel: 'Above 75% target',
    progress: 92,
    icon: 'attendance',
    accent: 'emerald',
  },
  {
    id: 'cgpa',
    label: 'Current CGPA',
    value: '7.69',
    delta: '+0.1',
    sublabel: 'Out of 10.0',
    progress: 77,
    icon: 'cgpa',
    accent: 'amber',
  },
  {
    id: 'streak',
    label: 'Study Streak',
    value: '12 Days',
    delta: 'Personal best',
    sublabel: 'Daily goal met',
    progress: 85,
    icon: 'streak',
    accent: 'orange',
  },
];

export const TODAY_SCHEDULE: ScheduleItem[] = [
  {
    id: 'sched-1',
    subject: 'Image Processing',
    code: 'CS-601',
    time: '09:00 – 10:00 AM',
    room: 'Lab 204',
    status: 'Completed',
    icon: 'image',
  },
  {
    id: 'sched-2',
    subject: 'Deep Learning',
    code: 'DS-604',
    time: '11:00 – 12:00 PM',
    room: 'Room 312',
    status: 'In Progress',
    icon: 'brain',
  },
  {
    id: 'sched-3',
    subject: 'DSA Practice',
    code: 'CS-609',
    time: '07:00 – 08:00 PM',
    room: 'Online Lab',
    status: 'Upcoming',
    icon: 'code',
  },
];

export const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: 'qa-notes',
    title: 'Generate HTML Notes',
    subtitle: 'AI structured summaries',
    targetRoute: 'html-notes',
    icon: 'notes',
    tone: 'violet',
  },
  {
    id: 'qa-teacher',
    title: 'Ask AI Teacher',
    subtitle: '24/7 doubt resolution',
    targetRoute: 'ai-teacher',
    icon: 'teacher',
    tone: 'emerald',
  },
  {
    id: 'qa-attendance',
    title: 'Track Attendance',
    subtitle: 'Check subject logs',
    targetRoute: 'attendance',
    icon: 'attendance',
    tone: 'amber',
  },
  {
    id: 'qa-performance',
    title: 'View Performance',
    subtitle: 'Grades & analytics',
    targetRoute: 'performance',
    icon: 'performance',
    tone: 'teal',
  },
];

export const RECENT_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    title: 'Generated HTML notes on',
    highlight: '"Linear Algebra"',
    timestamp: '2h ago',
    type: 'notes',
  },
  {
    id: 'act-2',
    title: 'Asked a doubt in AI Teacher on',
    highlight: '"Machine Learning"',
    timestamp: '3h ago',
    type: 'teacher',
  },
  {
    id: 'act-3',
    title: 'Attendance marked for',
    highlight: '"Deep Learning"',
    timestamp: '5h ago',
    type: 'attendance',
  },
  {
    id: 'act-4',
    title: 'Course progress updated in',
    highlight: '"DSA Practice"',
    timestamp: 'Yesterday',
    type: 'course',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Deep Learning is live now',
    description: 'Session started at 11:00 AM in Room 312.',
    time: '12m ago',
    unread: true,
    type: 'class',
  },
  {
    id: 'notif-2',
    title: 'HTML Notes ready',
    description: 'Your Linear Algebra notes were exported cleanly.',
    time: '2h ago',
    unread: true,
    type: 'ai',
  },
  {
    id: 'notif-3',
    title: '12-Day Study Streak!',
    description: 'Keep your momentum going with 15 mins of DSA tonight.',
    time: '5h ago',
    unread: false,
    type: 'streak',
  },
];

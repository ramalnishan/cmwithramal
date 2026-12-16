// For every valid URL
export const ROUTES = {
  home: '/',
  schedule: '/schedule',
  timetable: '/timetable',
  classes: '/classes',
  student_portal: '/student-portal',
  admin: '/admin',
} as const satisfies Record<string, `/${string}`>;

export type RouteKey = keyof typeof ROUTES;
export type AppRoute = (typeof ROUTES)[RouteKey];

export interface NavItem {
  key: RouteKey;
  label: string;
  href: AppRoute;
}

// For menu bar navigation
export const NAV_LINKS = [
  { key: 'home', label: 'Home', href: ROUTES.home },
  { key: 'schedule', label: 'Schedule', href: ROUTES.schedule },
  { key: 'classes', label: 'Classes', href: ROUTES.classes },
] as const satisfies readonly NavItem[];
/** Paths of the app, shared by the router, the shell and every feature. */
export const ROUTES = {
  dashboard: '/',
  review: '/review',
  lesson: '/lesson',
  stats: '/stats',
  mining: '/mining',
  streak: '/streak',
  test: (id: number) => `/tests/${id}`,
  settings: '/settings',
  item: (id: string) => `/items/${encodeURIComponent(id)}`,
  rule: (id: string) => `/rules/${encodeURIComponent(id)}`,
} as const;

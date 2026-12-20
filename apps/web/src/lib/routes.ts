/** Paths of the app, shared by the router, the shell and every feature. */
export const ROUTES = {
  dashboard: '/',
  review: '/review',
  lesson: '/lesson',
  /** "Học bài này" (specs.md S17): a lesson batch taken from one lesson of the curriculum. */
  lessonOf: (lessonId: string) => `/lesson?lesson=${encodeURIComponent(lessonId)}`,
  curriculum: '/curriculum',
  curriculumLevel: (level: string) => `/curriculum?level=${level}`,
  curriculumLesson: (id: string) => `/curriculum/${encodeURIComponent(id)}`,
  stats: '/stats',
  mining: '/mining',
  writing: '/writing',
  reading: '/reading',
  speaking: '/speaking',
  meanings: '/meanings',
  contentReview: '/content-review',
  streak: '/streak',
  test: (id: number) => `/tests/${id}`,
  settings: '/settings',
  item: (id: string) => `/items/${encodeURIComponent(id)}`,
  rule: (id: string) => `/rules/${encodeURIComponent(id)}`,
} as const;

/** Paths of the app, shared by the router, the shell and every feature. */
export const ROUTES = {
  dashboard: '/',
  review: '/review',
  lesson: '/lesson',
  /** "Học bài này" (specs.md S17): a lesson batch taken from one lesson of the curriculum. */
  lessonOf: (lessonId: string) => `/lesson?lesson=${encodeURIComponent(lessonId)}`,
  /** "Học nhóm này": a batch of the IT words of one project stage. */
  lessonOfStage: (stage: string) => `/lesson?stage=${stage}`,
  curriculumBrse: '/curriculum/brse',
  curriculum: '/curriculum',
  curriculumLevel: (level: string) => `/curriculum?level=${level}`,
  curriculumLesson: (id: string) => `/curriculum/${encodeURIComponent(id)}`,
  stats: '/stats',
  mining: '/mining',
  writing: '/writing',
  reading: '/reading',
  speaking: '/speaking',
  culture: '/culture',
  cultureStory: (id: string) => `/culture/${encodeURIComponent(id)}`,
  meanings: '/meanings',
  contentReview: '/content-review',
  streak: '/streak',
  test: (id: number) => `/tests/${id}`,
  mock: '/mock',
  settings: '/settings',
  item: (id: string) => `/items/${encodeURIComponent(id)}`,
  rule: (id: string) => `/rules/${encodeURIComponent(id)}`,
} as const;

/**
 * Routes. Pages are split per route (design.md §7.2) and loaded by the router itself: the page on
 * screen stays until the next one is ready, so nothing flashes; then the two cross-fade
 * (`view-transition`, index.css). Idle time after start loads the other pages ahead.
 * Review, Lesson and Test sit outside the app shell – one question on screen, no navigation (§5.1).
 */
import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject, type To } from 'react-router';
import { ROUTES } from '@/lib/routes';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';
import { RootLayout } from './RootLayout';

type Load = () => Promise<ComponentType>;

const OUTSIDE_SHELL: Record<string, Load> = {
  [ROUTES.review]: () => import('@/features/review/pages/ReviewPage').then((m) => m.ReviewPage),
  [ROUTES.lesson]: () => import('@/features/lesson/pages/LessonPage').then((m) => m.LessonPage),
  '/tests/:id': () => import('@/features/tests/pages/TestPage').then((m) => m.TestPage),
};

const IN_SHELL: Record<string, Load> = {
  [ROUTES.dashboard]: () =>
    import('@/features/dashboard/pages/DashboardPage').then((m) => m.DashboardPage),
  '/items/:id': () => import('@/features/items/pages/ItemPage').then((m) => m.ItemPage),
  '/rules/:id': () => import('@/features/rules/pages/RulePage').then((m) => m.RulePage),
  [ROUTES.curriculum]: () =>
    import('@/features/curriculum/pages/CurriculumPage').then((m) => m.CurriculumPage),
  '/curriculum/:id': () =>
    import('@/features/curriculum/pages/CurriculumLessonPage').then((m) => m.CurriculumLessonPage),
  [ROUTES.stats]: () => import('@/features/stats/pages/StatsPage').then((m) => m.StatsPage),
  [ROUTES.writing]: () => import('@/features/writing/pages/WritingPage').then((m) => m.WritingPage),
  [ROUTES.reading]: () => import('@/features/reading/pages/ReadingPage').then((m) => m.ReadingPage),
  [ROUTES.speaking]: () =>
    import('@/features/speaking/pages/SpeakingPage').then((m) => m.SpeakingPage),
  [ROUTES.culture]: () => import('@/features/culture/pages/CulturePage').then((m) => m.CulturePage),
  '/culture/:id': () =>
    import('@/features/culture/pages/CultureStoryPage').then((m) => m.CultureStoryPage),
  [ROUTES.mock]: () => import('@/features/mock/pages/MockPage').then((m) => m.MockPage),
  [ROUTES.meanings]: () =>
    import('@/features/meanings/pages/MeaningsReviewPage').then((m) => m.MeaningsReviewPage),
  [ROUTES.contentReview]: () =>
    import('@/features/content-review/pages/ContentReviewPage').then((m) => m.ContentReviewPage),
  [ROUTES.mining]: () => import('@/features/mining/pages/MiningPage').then((m) => m.MiningPage),
  [ROUTES.streak]: () => import('@/features/streak/pages/StreakPage').then((m) => m.StreakPage),
  [ROUTES.settings]: () =>
    import('@/features/settings/pages/SettingsPage').then((m) => m.SettingsPage),
};

const routes = (pages: Record<string, Load>): RouteObject[] =>
  Object.entries(pages).map(([path, load]) => ({
    path,
    lazy: async () => ({ Component: await load() }),
  }));

/** Every navigation to another page cross-fades; changing only the query (a level, a tab) does not. */
export function changesPage(to: To, currentPath: string): boolean {
  const path = typeof to === 'string' ? to.split(/[?#]/)[0] : to.pathname;
  return !!path && path !== currentPath;
}

export function createAppRouter() {
  const router = createBrowserRouter([
    {
      element: <RootLayout />,
      // the first page is still loading: the paper background only, no spinner
      hydrateFallbackElement: <div className="min-h-dvh" />,
      children: [
        ...routes(OUTSIDE_SHELL),
        {
          element: <AppLayout />,
          children: [...routes(IN_SHELL), { path: '*', element: <NotFoundPage /> }],
        },
      ],
    },
  ]);

  const navigate = router.navigate.bind(router) as (...args: unknown[]) => Promise<void>;
  router.navigate = ((to: To | number | null, opts?: { viewTransition?: boolean }) =>
    to === null || typeof to === 'number'
      ? navigate(to)
      : navigate(to, {
          ...opts,
          viewTransition:
            opts?.viewTransition ??
            (!prefersReducedMotion() && changesPage(to, router.state.location.pathname)),
        })) as typeof router.navigate;
  return router;
}

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Load the code of every page once the browser is idle, so the first visit to a tab is instant. */
export function preloadPages() {
  const load = () => {
    // a failed download is retried by the router when the page is opened
    for (const page of [...Object.values(OUTSIDE_SHELL), ...Object.values(IN_SHELL)]) {
      page().catch(() => {});
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 3000 });
  else setTimeout(load, 1500);
}

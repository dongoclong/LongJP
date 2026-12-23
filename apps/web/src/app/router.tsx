/**
 * Routes. Pages are split per route (design.md §7.2): Review loads only what it needs.
 * Review, Lesson and Test sit outside the app shell – one question on screen, no navigation (§5.1).
 */
import { lazy, type ReactNode, Suspense } from 'react';
import { createBrowserRouter } from 'react-router';
import { ROUTES } from '@/lib/routes';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';

const DashboardPage = lazy(() =>
  import('@/features/dashboard/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ReviewPage = lazy(() =>
  import('@/features/review/pages/ReviewPage').then((m) => ({ default: m.ReviewPage })),
);
const LessonPage = lazy(() =>
  import('@/features/lesson/pages/LessonPage').then((m) => ({ default: m.LessonPage })),
);
const TestPage = lazy(() =>
  import('@/features/tests/pages/TestPage').then((m) => ({ default: m.TestPage })),
);
const ItemPage = lazy(() =>
  import('@/features/items/pages/ItemPage').then((m) => ({ default: m.ItemPage })),
);
const RulePage = lazy(() =>
  import('@/features/rules/pages/RulePage').then((m) => ({ default: m.RulePage })),
);
const CurriculumPage = lazy(() =>
  import('@/features/curriculum/pages/CurriculumPage').then((m) => ({ default: m.CurriculumPage })),
);
const CurriculumLessonPage = lazy(() =>
  import('@/features/curriculum/pages/CurriculumLessonPage').then((m) => ({
    default: m.CurriculumLessonPage,
  })),
);
const StatsPage = lazy(() =>
  import('@/features/stats/pages/StatsPage').then((m) => ({ default: m.StatsPage })),
);
const StreakPage = lazy(() =>
  import('@/features/streak/pages/StreakPage').then((m) => ({ default: m.StreakPage })),
);
const MiningPage = lazy(() =>
  import('@/features/mining/pages/MiningPage').then((m) => ({ default: m.MiningPage })),
);
const WritingPage = lazy(() =>
  import('@/features/writing/pages/WritingPage').then((m) => ({ default: m.WritingPage })),
);
const ReadingPage = lazy(() =>
  import('@/features/reading/pages/ReadingPage').then((m) => ({ default: m.ReadingPage })),
);
const MockPage = lazy(() =>
  import('@/features/mock/pages/MockPage').then((m) => ({ default: m.MockPage })),
);
const CulturePage = lazy(() =>
  import('@/features/culture/pages/CulturePage').then((m) => ({ default: m.CulturePage })),
);
const CultureStoryPage = lazy(() =>
  import('@/features/culture/pages/CultureStoryPage').then((m) => ({
    default: m.CultureStoryPage,
  })),
);
const SpeakingPage = lazy(() =>
  import('@/features/speaking/pages/SpeakingPage').then((m) => ({ default: m.SpeakingPage })),
);
const ContentReviewPage = lazy(() =>
  import('@/features/content-review/pages/ContentReviewPage').then((m) => ({
    default: m.ContentReviewPage,
  })),
);
const MeaningsReviewPage = lazy(() =>
  import('@/features/meanings/pages/MeaningsReviewPage').then((m) => ({
    default: m.MeaningsReviewPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

// Pages show their own skeletons; nothing flashes while a chunk loads on localhost.
const page = (node: ReactNode) => <Suspense fallback={null}>{node}</Suspense>;

export function createAppRouter() {
  return createBrowserRouter([
    { path: ROUTES.review, element: page(<ReviewPage />) },
    { path: ROUTES.lesson, element: page(<LessonPage />) },
    { path: '/tests/:id', element: page(<TestPage />) },
    {
      element: <AppLayout />,
      children: [
        { index: true, element: page(<DashboardPage />) },
        { path: '/items/:id', element: page(<ItemPage />) },
        { path: '/rules/:id', element: page(<RulePage />) },
        { path: ROUTES.curriculum, element: page(<CurriculumPage />) },
        { path: '/curriculum/:id', element: page(<CurriculumLessonPage />) },
        { path: ROUTES.stats, element: page(<StatsPage />) },
        { path: ROUTES.writing, element: page(<WritingPage />) },
        { path: ROUTES.reading, element: page(<ReadingPage />) },
        { path: ROUTES.speaking, element: page(<SpeakingPage />) },
        { path: ROUTES.culture, element: page(<CulturePage />) },
        { path: ROUTES.mock, element: page(<MockPage />) },
        { path: '/culture/:id', element: page(<CultureStoryPage />) },
        { path: ROUTES.meanings, element: page(<MeaningsReviewPage />) },
        { path: ROUTES.contentReview, element: page(<ContentReviewPage />) },
        { path: ROUTES.mining, element: page(<MiningPage />) },
        { path: ROUTES.streak, element: page(<StreakPage />) },
        { path: ROUTES.settings, element: page(<SettingsPage />) },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ]);
}

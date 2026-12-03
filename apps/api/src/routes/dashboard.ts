import {
  type CoverageResponse,
  type DashboardResponse,
  type StatsResponse,
  statsQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getDashboard } from '../services/dashboard';
import { getCoverage, getStats } from '../services/stats';
import { parseQuery } from '../validation';

export const dashboardRoutes = (ctx: ServiceContext) =>
  new Hono().get('/', (c) => c.json(getDashboard(ctx) satisfies DashboardResponse));

/** GET /api/stats?days=7 (accuracy), GET /api/stats/coverage (S9). */
export const statsRoutes = (ctx: ServiceContext) =>
  new Hono()
    .get('/', (c) => {
      const { days } = parseQuery(c, statsQuerySchema);
      return c.json(getStats(ctx, days) satisfies StatsResponse);
    })
    .get('/coverage', (c) => c.json(getCoverage(ctx) satisfies CoverageResponse));

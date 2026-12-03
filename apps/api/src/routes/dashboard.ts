import type { CoverageResponse, DashboardResponse } from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getDashboard } from '../services/dashboard';
import { getCoverage } from '../services/stats';

export const dashboardRoutes = (ctx: ServiceContext) =>
  new Hono().get('/', (c) => c.json(getDashboard(ctx) satisfies DashboardResponse));

export const statsRoutes = (ctx: ServiceContext) =>
  new Hono().get('/coverage', (c) => c.json(getCoverage(ctx) satisfies CoverageResponse));

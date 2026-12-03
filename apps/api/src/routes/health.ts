import { getStudyDay } from '@nihongo/shared';
import { Hono } from 'hono';
import type { Config } from '../config';

export function healthRoutes(config: Config) {
  return new Hono().get('/', (c) =>
    c.json({
      status: 'ok' as const,
      studyDay: getStudyDay(new Date(), {
        timeZone: config.TZ_STUDY,
        dayStartHour: config.DAY_START_HOUR,
      }),
    }),
  );
}

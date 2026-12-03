import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  /** Current study day "YYYY-MM-DD" (getStudyDay). */
  studyDay: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

import { z } from 'zod';

export const pinLoginRequestSchema = z.object({
  pin: z.string().min(1).max(64),
});
export type PinLoginRequest = z.infer<typeof pinLoginRequestSchema>;

export const authSessionResponseSchema = z.object({
  /** True when ACCESS_PIN is set on the server. */
  required: z.boolean(),
  /** True when no PIN is required or this browser already holds a valid session cookie. */
  authenticated: z.boolean(),
});
export type AuthSessionResponse = z.infer<typeof authSessionResponseSchema>;

export const errorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

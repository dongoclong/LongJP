import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Business error with a stable machine-readable code (backend-dev skill: error format). */
export class AppError extends Error {
  override name = 'AppError';
  readonly status: ContentfulStatusCode;
  readonly code: string;

  constructor(status: ContentfulStatusCode, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function errorBody(code: string, message: string) {
  return { error: { code, message } };
}

/** Hono onError handler – never leaks stack traces. */
export function handleError(err: Error, c: Context) {
  if (err instanceof AppError) {
    return c.json(errorBody(err.code, err.message), err.status);
  }
  console.error(err);
  return c.json(errorBody('INTERNAL_ERROR', 'Unexpected server error'), 500);
}

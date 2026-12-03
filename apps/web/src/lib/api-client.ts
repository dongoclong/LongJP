import { errorResponseSchema } from '@nihongo/shared';

/** Error from the API, carrying the stable `code` from `{ error: { code, message } }`. */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Thin fetch wrapper: JSON in/out, same-origin cookies, standard error parsing. */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, credentials: 'same-origin' });
  } catch (err) {
    throw new ApiError(0, 'NETWORK_ERROR', err instanceof Error ? err.message : String(err));
  }

  if (!res.ok) {
    const body = errorResponseSchema.safeParse(await res.json().catch(() => null));
    if (body.success) {
      throw new ApiError(res.status, body.data.error.code, body.data.error.message);
    }
    throw new ApiError(res.status, 'HTTP_ERROR', `HTTP ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

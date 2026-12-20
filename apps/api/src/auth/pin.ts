import { createHash, timingSafeEqual } from 'node:crypto';
import { type AuthSessionResponse, pinLoginRequestSchema } from '@nihongo/shared';
import type { Context, MiddlewareHandler } from 'hono';
import { Hono } from 'hono';
import { getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { Config } from '../config';
import { AppError } from '../errors';

export const SESSION_COOKIE = 'nihongo_session';
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
/** After this many wrong PINs in a row, every attempt is refused for LOCKOUT_MS (slows brute force over LAN). */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 60_000;

/** API paths reachable without a session (backend-dev skill: PIN middleware). */
const PUBLIC_API_PATHS = new Set(['/api/health', '/api/auth/pin', '/api/auth/session']);

const sha256 = (value: string) => createHash('sha256').update(value).digest();

export interface PinAuthOptions {
  now?: () => number;
}

/**
 * PIN protection for LAN access (architecture.md R2). Active only when ACCESS_PIN is set.
 * The session cookie is signed with a key derived from the PIN, so changing the PIN logs every browser out.
 */
export function createPinAuth(config: Config, options: PinAuthOptions = {}) {
  const pin = config.ACCESS_PIN;
  const now = options.now ?? Date.now;
  const cookieSecret = pin ? sha256(`nihongo-session:${pin}`).toString('hex') : '';
  let failedAttempts = 0;
  let lockedUntil = 0;

  async function hasValidSession(c: Context): Promise<boolean> {
    if (!pin) return true;
    const value = await getSignedCookie(c, cookieSecret, SESSION_COOKIE);
    if (!value) return false;
    const issuedAt = Number(value);
    return Number.isFinite(issuedAt) && now() - issuedAt < SESSION_MAX_AGE_SECONDS * 1000;
  }

  const middleware: MiddlewareHandler = async (c, next) => {
    if (!pin || PUBLIC_API_PATHS.has(c.req.path)) return next();
    if (!(await hasValidSession(c))) {
      throw new AppError(401, 'PIN_REQUIRED', 'Enter the access PIN first');
    }
    return next();
  };

  const routes = new Hono()
    .get('/session', async (c) => {
      const body: AuthSessionResponse = {
        required: Boolean(pin),
        authenticated: await hasValidSession(c),
      };
      return c.json(body);
    })
    .post('/pin', async (c) => {
      if (!pin) return c.body(null, 204);

      if (now() < lockedUntil) {
        throw new AppError(429, 'PIN_LOCKED', 'Too many wrong PINs – wait a minute and try again');
      }

      const parsed = pinLoginRequestSchema.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Body must be { "pin": string }');
      }

      if (!timingSafeEqual(sha256(parsed.data.pin), sha256(pin))) {
        failedAttempts += 1;
        if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
          failedAttempts = 0;
          lockedUntil = now() + LOCKOUT_MS;
        }
        throw new AppError(401, 'PIN_INVALID', 'Wrong PIN');
      }

      failedAttempts = 0;
      await setSignedCookie(c, SESSION_COOKIE, String(now()), cookieSecret, {
        httpOnly: true,
        sameSite: 'Strict',
        // on the internet the app is only served over HTTPS (R18): never send the cookie in clear
        secure: Boolean(config.PUBLIC_URL),
        path: '/',
        maxAge: SESSION_MAX_AGE_SECONDS,
      });
      return c.body(null, 204);
    });

  return { middleware, routes };
}

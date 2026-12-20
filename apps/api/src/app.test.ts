import type { ErrorResponse, HealthResponse } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { LOCKOUT_MS, MAX_FAILED_ATTEMPTS, SESSION_COOKIE } from './auth/pin';
import { loadConfig } from './config';

const PIN = '482913';

function postPin(app: ReturnType<typeof createApp>, pin: string) {
  return app.request('/api/auth/pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
}

async function errorCode(res: Response): Promise<string> {
  return ((await res.json()) as ErrorResponse).error.code;
}

function sessionCookie(res: Response): string {
  const header = res.headers.get('set-cookie') ?? '';
  const match = header.match(new RegExp(`${SESSION_COOKIE}=[^;]+`));
  if (!match) throw new Error(`no session cookie in: ${header}`);
  return match[0];
}

describe('GET /api/health', () => {
  it('returns ok and the study day', async () => {
    const res = await createApp(loadConfig({})).request('/api/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as HealthResponse;
    expect(body.status).toBe('ok');
    expect(body.studyDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('unknown API route', () => {
  it('returns the standard error shape', async () => {
    const res = await createApp(loadConfig({})).request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'No API route for GET /api/nope' },
    });
  });
});

describe('PIN auth – no ACCESS_PIN', () => {
  it('reports that no PIN is required', async () => {
    const res = await createApp(loadConfig({})).request('/api/auth/session');
    expect(await res.json()).toEqual({ required: false, authenticated: true });
  });
});

describe('PIN auth – ACCESS_PIN set', () => {
  const config = loadConfig({ HOST: '0.0.0.0', ACCESS_PIN: PIN });

  it('keeps /api/health public', async () => {
    expect((await createApp(config).request('/api/health')).status).toBe(200);
  });

  it('blocks other API routes without a session', async () => {
    const res = await createApp(config).request('/api/anything');
    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe('PIN_REQUIRED');
  });

  it('rejects a wrong PIN', async () => {
    const res = await postPin(createApp(config), '000000');
    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe('PIN_INVALID');
  });

  it('rejects a malformed body', async () => {
    const res = await createApp(config).request('/api/auth/pin', { method: 'POST', body: 'x' });
    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe('VALIDATION_ERROR');
  });

  it('issues an httpOnly session cookie for the right PIN and lets the request through', async () => {
    const app = createApp(config);
    const login = await postPin(app, PIN);
    expect(login.status).toBe(204);
    expect(login.headers.get('set-cookie')).toMatch(/HttpOnly/i);

    const cookie = sessionCookie(login);
    const session = await app.request('/api/auth/session', { headers: { Cookie: cookie } });
    expect(await session.json()).toEqual({ required: true, authenticated: true });

    // Passes the PIN gate and reaches the 404 handler instead of 401.
    const res = await app.request('/api/anything', { headers: { Cookie: cookie } });
    expect(res.status).toBe(404);
  });

  it('marks the cookie Secure when the app is on the internet (PUBLIC_URL, R18)', async () => {
    const local = await postPin(createApp(config), PIN);
    expect(local.headers.get('set-cookie')).not.toMatch(/Secure/i);
    const pub = createApp(
      loadConfig({ ACCESS_PIN: 'kanji-2026', PUBLIC_URL: 'https://longjp.example.com' }),
    );
    const login = await postPin(pub, 'kanji-2026');
    expect(login.status).toBe(204);
    expect(login.headers.get('set-cookie')).toMatch(/Secure/i);
  });

  it('rejects a cookie signed for a different PIN', async () => {
    const other = createApp(loadConfig({ ACCESS_PIN: '111111' }));
    const cookie = sessionCookie(await postPin(other, '111111'));
    const res = await createApp(config).request('/api/anything', { headers: { Cookie: cookie } });
    expect(res.status).toBe(401);
  });

  it(`locks for a minute after ${MAX_FAILED_ATTEMPTS} wrong PINs`, async () => {
    let now = 1_000_000;
    const app = createApp(config, { pinAuth: { now: () => now } });
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
      expect((await postPin(app, '000000')).status).toBe(401);
    }
    const locked = await postPin(app, PIN);
    expect(locked.status).toBe(429);
    expect(await errorCode(locked)).toBe('PIN_LOCKED');

    now += LOCKOUT_MS;
    expect((await postPin(app, PIN)).status).toBe(204);
  });
});

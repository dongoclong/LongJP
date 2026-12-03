import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from './api-client';

function mockFetch(response: Response | Error) {
  const fn = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('returns parsed JSON', async () => {
    mockFetch(Response.json({ status: 'ok' }));
    await expect(apiFetch('/api/health')).resolves.toEqual({ status: 'ok' });
  });

  it('returns undefined for 204', async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(
      apiFetch('/api/auth/pin', { method: 'POST', body: '{}' }),
    ).resolves.toBeUndefined();
  });

  it('sets JSON content type when sending a body', async () => {
    const fn = mockFetch(new Response(null, { status: 204 }));
    await apiFetch('/api/auth/pin', { method: 'POST', body: '{}' });
    const init = fn.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('throws ApiError with the server error code', async () => {
    mockFetch(
      Response.json({ error: { code: 'PIN_INVALID', message: 'Wrong PIN' } }, { status: 401 }),
    );
    await expect(apiFetch('/api/auth/pin')).rejects.toMatchObject({
      status: 401,
      code: 'PIN_INVALID',
    });
  });

  it('falls back to HTTP_ERROR for a non-standard error body', async () => {
    mockFetch(new Response('boom', { status: 502 }));
    await expect(apiFetch('/api/health')).rejects.toMatchObject({
      status: 502,
      code: 'HTTP_ERROR',
    });
  });

  it('maps a network failure to NETWORK_ERROR', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    const err = await apiFetch('/api/health').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('NETWORK_ERROR');
  });
});

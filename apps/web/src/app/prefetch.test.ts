import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { ROUTES } from '@/lib/routes';
import { prefetchRoute } from './prefetch';

function keysPrefetched(to: string) {
  const client = new QueryClient();
  const spy = vi.spyOn(client, 'prefetchQuery').mockResolvedValue(undefined);
  prefetchRoute(client, to);
  return spy.mock.calls.map(([options]) => options.queryKey);
}

describe('prefetchRoute', () => {
  it('warms the same queries the page opens with', () => {
    expect(keysPrefetched(ROUTES.stats)).toEqual([
      ['stats', 'accuracy', 7],
      ['stats', 'coverage'],
    ]);
    expect(keysPrefetched(ROUTES.curriculum)).toEqual([['curriculum', 'levels', null]]);
  });

  it('leaves study sessions alone: they pick what to show when opened', () => {
    expect(keysPrefetched(ROUTES.review)).toEqual([]);
    expect(keysPrefetched(ROUTES.lesson)).toEqual([]);
    expect(keysPrefetched('/nowhere')).toEqual([]);
  });
});

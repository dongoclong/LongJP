/** ShadowingPanel with a mocked API and voice. Sentences: business.md §4.1 and content/_examples. */
import type { ShadowingSession } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tts } from '@/lib/tts';
import { speakingApi } from '../api';
import { ShadowingPanel } from './ShadowingPanel';

vi.mock('../api', () => ({ speakingApi: { logShadowing: vi.fn() } }));
vi.mock('@/lib/tts', () => ({
  tts: { speak: vi.fn(), stop: vi.fn(), isAvailable: vi.fn(() => true) },
}));

const SESSION: ShadowingSession = {
  sentences: [
    {
      id: 's:tatoeba:1',
      ja: '今日は晴れています。',
      reading: null,
      vi: null,
      source: 'sentence',
      word: { itemId: 'v:9000001', label: '晴れ' },
      situation: null,
      lastRating: null,
    },
    {
      id: 'u:1',
      ja: 'リリースの日は変わりません。',
      reading: null,
      vi: null,
      source: 'personal',
      word: null,
      situation: 'Họp với khách',
      lastRating: 'not-yet',
    },
  ],
  available: 2,
  practicedToday: 0,
};

function renderPanel(onRestart = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ShadowingPanel session={SESSION} onRestart={onRestart} />
    </QueryClientProvider>,
  );
  return { onRestart };
}

describe('ShadowingPanel', () => {
  beforeEach(() => {
    vi.mocked(speakingApi.logShadowing).mockReset();
    vi.mocked(tts.speak).mockClear();
  });

  it('reads the sentence aloud, keys grade it and move on; Enter at the end starts again', async () => {
    vi.mocked(speakingApi.logShadowing)
      .mockResolvedValueOnce({ practicedToday: 1 })
      .mockResolvedValueOnce({ practicedToday: 2 });
    const { onRestart } = renderPanel();
    expect(screen.getByText('今日は晴れています。')).toHaveAttribute('lang', 'ja');
    expect(screen.getByText(/từ: 晴れ/)).toBeInTheDocument();
    // the voice and the keys are attached in effects after the first render
    await waitFor(() => expect(tts.speak).toHaveBeenCalledWith('今日は晴れています。'));

    fireEvent.keyDown(document.body, { key: '2' });
    fireEvent.keyDown(document.body, { key: '2' }); // a double press grades once
    await waitFor(() => expect(speakingApi.logShadowing).toHaveBeenCalledWith('s:tatoeba:1', 'ok'));
    expect(await screen.findByText('リリースの日は変わりません。')).toBeInTheDocument();
    expect(screen.getByText(/Câu của bạn · Họp với khách · Lần trước: Chưa/)).toBeInTheDocument();

    fireEvent.keyDown(document.body, { key: 'r' });
    expect(tts.speak).toHaveBeenLastCalledWith('リリースの日は変わりません。');

    fireEvent.click(screen.getByRole('button', { name: /Tốt/ }));
    expect(await screen.findByText('Xong phiên: 2 câu.')).toBeInTheDocument();
    expect(speakingApi.logShadowing).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Hôm nay đã luyện 2 câu')).toBeInTheDocument();
    await waitFor(() => {
      fireEvent.keyDown(document.body, { key: 'Enter' });
      expect(onRestart).toHaveBeenCalled();
    });
  });
});

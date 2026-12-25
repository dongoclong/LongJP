/** Đọc to cấp 1 (specs.md S21): Space walks through the sentences, the last one submits. */
import type { ReadAloudAttempt, ReadAloudText } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mic = vi.hoisted(() => ({
  cut: vi.fn(),
  stop: vi.fn(),
  cancel: vi.fn(),
  start: vi.fn(),
  available: true,
}));
vi.mock('@/lib/recorder', () => ({
  recorder: { isAvailable: () => mic.available, start: mic.start },
}));
vi.mock('@/lib/stt', () => ({
  stt: {
    isAvailable: () => true,
    start: (o: { onText: (t: string, f: boolean) => void; onEnd: () => void }) => {
      o.onText('聞いた文', true);
      o.onEnd();
    },
    stop: vi.fn(),
  },
}));
const api = vi.hoisted(() => ({
  text: vi.fn(),
  submit: vi.fn(),
  saveRecording: vi.fn(),
  addPhrase: vi.fn(),
}));
vi.mock('../../api', () => ({ readAloudApi: api }));

import { ReadSession } from './ReadSession';

const token = (text: string, reading: string | null = null) => ({ text, reading });
const TEXT: ReadAloudText = {
  id: 'x:a',
  level: 1,
  title: 'Email',
  jlptLevel: 'N4',
  register: 'neutral',
  chars: 10,
  lines: [
    [{ ja: '一文目。', tokens: [token('一文目。')] }],
    [{ ja: '二文目。', tokens: [token('二文目。')] }],
  ],
  promptVi: null,
  facts: [],
  checklist: [],
  prepSeconds: null,
  history: [],
};
const ATTEMPT: ReadAloudAttempt = {
  id: 7,
  textId: 'x:a',
  level: 1,
  audience: null,
  transcript: '聞いた文',
  share: 0.5,
  speed: 0.8,
  longPauses: 1,
  durationMs: 4000,
  sentences: [
    {
      ja: '一文目。',
      tokens: [
        { ...token('一文目'), ok: true },
        { ...token('。'), ok: null },
      ],
      heard: '一文目',
      share: 1,
    },
    {
      ja: '二文目。',
      tokens: [
        { ...token('二文目'), ok: false },
        { ...token('。'), ok: null },
      ],
      heard: '違う文',
      share: 0,
    },
  ],
  status: 'done',
  aiNotice: null,
  checklist: [],
  review: null,
  models: [],
  proposals: [
    { index: 1, recorded: '違う文', correct: '二文目。', aiSuggested: false, added: false },
  ],
};

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ReadSession textId="x:a" onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  mic.available = true;
  mic.start.mockResolvedValue({ cut: mic.cut, stop: mic.stop, cancel: mic.cancel });
  mic.stop.mockResolvedValue({
    parts: [new Blob(['1']), new Blob(['2'])],
    speechMs: 4000,
    longPauses: 1,
  });
  api.text.mockResolvedValue(TEXT);
  api.submit.mockResolvedValue(ATTEMPT);
  api.saveRecording.mockResolvedValue(undefined);
  api.addPhrase.mockResolvedValue({ itemId: 'u:1' });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ReadSession', () => {
  it('Space: record, next sentence (a new part), then submit; shows what was heard wrong', async () => {
    const user = userEvent.setup();
    show();
    await screen.findByText('一文目。');
    await user.keyboard(' ');
    await screen.findByText(/^1\/2/);
    await user.keyboard(' ');
    expect(mic.cut).toHaveBeenCalledOnce();
    await screen.findByText(/^2\/2/);
    await user.keyboard(' ');
    await screen.findByText('50%');
    expect(api.submit).toHaveBeenCalledWith(
      expect.objectContaining({
        textId: 'x:a',
        level: 1,
        transcript: '聞いた文',
        durationMs: 4000,
        longPauses: 1,
      }),
    );
    expect(api.saveRecording).toHaveBeenCalledWith(7, [expect.any(Blob), expect.any(Blob)]);
    expect(screen.getAllByText('違う文').length).toBeGreaterThan(0);
    // one weak sentence is proposed; nothing was added by itself (S13)
    expect(api.addPhrase).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Thêm vào hàng ôn' }));
    expect(api.addPhrase).toHaveBeenCalledWith(7, { index: 1, correct: '二文目。' });
    await screen.findByRole('button', { name: 'Đã thêm' });
    // again: back to the text
    await user.keyboard('{Enter}');
    await screen.findByText(/Bấm micro/);
  });

  it('microphone refused: says how to allow it, nothing is submitted', async () => {
    mic.start.mockRejectedValue(new Error('NotAllowedError'));
    const user = userEvent.setup();
    show();
    await screen.findByText('一文目。');
    await user.keyboard(' ');
    await screen.findByText(/Chưa được dùng micro/);
    expect(api.submit).not.toHaveBeenCalled();
  });

  it('no microphone here (plain http): the text and the model voice still work', async () => {
    mic.available = false;
    show();
    await screen.findByText(/Không dùng được micro/);
    expect(screen.getByRole('button', { name: 'Bắt đầu ghi' })).toHaveProperty('disabled', true);
    await waitFor(() => expect(mic.start).not.toHaveBeenCalled());
  });
});

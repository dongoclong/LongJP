/** Đọc to cấp 2–3 (specs.md S21): prepare, the document hides, speak or type, tick the checklist. */
import type { ReadAloudAttempt, ReadAloudText } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/recorder', () => ({ recorder: { isAvailable: () => false, start: vi.fn() } }));
const api = vi.hoisted(() => ({
  text: vi.fn(),
  submit: vi.fn(),
  selfGrade: vi.fn(),
  saveRecording: vi.fn(),
}));
vi.mock('../../api', () => ({ readAloudApi: api }));

import { TalkSession } from './TalkSession';

const DOC: ReadAloudText = {
  id: 'x:a',
  level: 2,
  title: 'Email',
  jlptLevel: 'N4',
  register: 'neutral',
  chars: 10,
  lines: [[{ ja: '本文です。', tokens: [{ text: '本文です。', reading: null }] }]],
  promptVi: null,
  facts: [],
  checklist: ['points', 'facts', 'register'],
  prepSeconds: 60,
  history: [],
};
const SELF: ReadAloudAttempt = {
  id: 3,
  textId: 'x:a',
  level: 2,
  audience: 'team',
  transcript: 'lời của mình',
  share: null,
  speed: null,
  longPauses: null,
  durationMs: null,
  sentences: [],
  status: 'self',
  aiNotice: 'disabled',
  checklist: DOC.checklist.map((text) => ({ text, ok: null })),
  review: null,
  models: ['vi:bản dịch mẫu'],
  proposals: [],
};

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TalkSession level={2} textId="x:a" onClose={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  api.text.mockResolvedValue(DOC);
  api.submit.mockResolvedValue(SELF);
  api.selfGrade.mockResolvedValue({
    ...SELF,
    status: 'done',
    aiNotice: null,
    share: 2 / 3,
    checklist: SELF.checklist.map((c, i) => ({ ...c, ok: i !== 1 })),
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TalkSession', () => {
  it('retells to the team by typing: the document hides, Long ticks the list himself', async () => {
    const user = userEvent.setup();
    show();
    await user.click(await screen.findByLabelText('Team (tiếng Việt)'));
    expect(screen.queryByText('本文です。')).toBeNull();
    await user.keyboard('{Enter}');
    expect(screen.getByText('本文です。')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('1:00');
    await user.keyboard('{Enter}');
    expect(screen.queryByText('本文です。')).toBeNull();
    expect(screen.getByText('Giải thích lại cho team bằng tiếng Việt')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Gõ thay vì nói' }));
    await user.type(screen.getByRole('textbox'), 'lời của mình');
    // Esc in the box does not throw the text away
    await user.keyboard('{Escape}');
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByText('vi:bản dịch mẫu');
    expect(api.submit).toHaveBeenCalledWith({
      textId: 'x:a',
      level: 2,
      audience: 'team',
      transcript: 'lời của mình',
      durationMs: null,
      longPauses: null,
    });

    const boxes = screen.getAllByRole('checkbox');
    await user.click(boxes[0] as HTMLElement);
    await user.click(boxes[2] as HTMLElement);
    await user.click(screen.getByRole('button', { name: /Lưu điểm/ }));
    expect(api.selfGrade).toHaveBeenCalledWith(3, [true, false, true]);
    await screen.findByText('2/3 ý');
  });
});

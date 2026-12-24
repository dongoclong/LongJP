/** TalkPanel (S19 c) with a mocked API, voice and microphone. Lines: apps/api writing.test (role-play). */
import type { SpeakingScenarios, WritingAttempt } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stt } from '@/lib/stt';
import { tts } from '@/lib/tts';
import { talkApi } from '../api';
import { TalkPanel } from './TalkPanel';

vi.mock('../api', () => ({
  talkApi: {
    scenarios: vi.fn(),
    start: vi.fn(),
    turn: vi.fn(),
    finish: vi.fn(),
    selfGrade: vi.fn(),
    addPhrase: vi.fn(),
  },
}));
vi.mock('@/lib/tts', () => ({
  tts: { speak: vi.fn(), stop: vi.fn(), isAvailable: vi.fn(() => true) },
}));
vi.mock('@/lib/stt', () => ({
  stt: { start: vi.fn(), stop: vi.fn(), isAvailable: vi.fn(() => true) },
}));

// generous waits: the whole monorepo runs its tests in parallel
const WAIT = { timeout: 5000 };

const SCENARIOS: SpeakingScenarios = {
  aiNotice: null,
  scenarios: [
    {
      exerciseId: 'x:roleplay-cafe',
      jlptLevel: 'N5',
      register: 'polite',
      promptVi: 'Gọi đồ uống ở quán cà phê',
      aiRole: 'nhân viên quán',
      userRole: 'khách',
      goalVi: 'Gọi được một ly cà phê',
    },
  ],
};

const base: WritingAttempt = {
  attemptId: 7,
  exerciseId: 'x:roleplay-cafe',
  kind: 'roleplay',
  mode: 'ai',
  status: 'open',
  aiNotice: null,
  grade: null,
  modelAnswers: [],
  terms: [],
  rating: null,
  nextDue: null,
  turns: [{ role: 'ai', text: 'いらっしゃいませ。ご注文は？' }],
  turnsLeft: 8,
  finished: false,
  modelTurns: [],
  nextHintVi: null,
  review: null,
};

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TalkPanel />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TalkPanel', () => {
  beforeEach(() => {
    for (const fn of Object.values(talkApi)) vi.mocked(fn).mockReset();
    vi.mocked(tts.speak).mockClear();
    vi.mocked(stt.start).mockReset();
    vi.mocked(stt.isAvailable).mockReturnValue(true);
  });

  it('AI off → points to typed role-play instead', async () => {
    vi.mocked(talkApi.scenarios).mockResolvedValue({ aiNotice: 'disabled', scenarios: [] });
    renderPanel();
    expect(await screen.findByText(/cần bật AI/, {}, WAIT)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Luyện viết/ })).toBeTruthy();
  });

  it('speaks a line by microphone, edits it, sends with Enter; review lines are added one by one', async () => {
    vi.mocked(talkApi.scenarios).mockResolvedValue(SCENARIOS);
    vi.mocked(talkApi.start).mockResolvedValue(base);
    vi.mocked(talkApi.turn).mockResolvedValue({
      ...base,
      turns: [
        ...(base.turns ?? []),
        { role: 'user', text: 'コーヒーください' },
        { role: 'ai', text: 'はい、少々お待ちください。' },
      ],
      turnsLeft: 7,
      finished: true,
    });
    vi.mocked(talkApi.finish).mockResolvedValue({
      ...base,
      status: 'done',
      finished: true,
      rating: 'Good',
      review: {
        verdict: 'near',
        summary_vi: 'Gọi món được.',
        issues: [],
        better: [
          { turn: 1, original: 'コーヒーください', suggestion_ja: 'コーヒーを一つください。' },
        ],
        register_ok: true,
      },
    });
    vi.mocked(talkApi.addPhrase).mockResolvedValue({ itemId: 'u:1' });
    vi.mocked(stt.start).mockImplementation(({ onText, onEnd }) => {
      onText('コーヒー', false);
      onText('コーヒーください', true);
      onEnd();
    });

    renderPanel();
    fireEvent.click(await screen.findByText('Gọi đồ uống ở quán cà phê', {}, WAIT));
    fireEvent.keyDown(window, { key: 'Enter' });
    await screen.findByText('いらっしゃいませ。ご注文は？', {}, WAIT);
    // read aloud in an effect, just after the line shows
    await waitFor(() => expect(tts.speak).toHaveBeenCalledWith('いらっしゃいませ。ご注文は？'));

    fireEvent.keyDown(window, { key: ' ' });
    const input = screen.getByLabelText(/Câu bạn nói/) as HTMLInputElement;
    expect(input.value).toBe('コーヒーください');
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(talkApi.turn).toHaveBeenCalledWith(7, 'コーヒーください'), WAIT);
    await screen.findByText('はい、少々お待ちください。', {}, WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'Kết thúc' }));
    expect(await screen.findByText('Gọi món được.', {}, WAIT)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào hàng ôn' }));
    await waitFor(
      () =>
        expect(talkApi.addPhrase).toHaveBeenCalledWith(7, {
          index: 0,
          recorded: 'コーヒーください',
          correct: 'コーヒーを一つください。',
        }),
      WAIT,
    );
    expect(await screen.findByRole('button', { name: 'Đã thêm' }, WAIT)).toHaveProperty(
      'disabled',
      true,
    );
  }, 30_000);

  it('no speech recognition → says so, typing still works', async () => {
    vi.mocked(stt.isAvailable).mockReturnValue(false);
    vi.mocked(talkApi.scenarios).mockResolvedValue(SCENARIOS);
    vi.mocked(talkApi.start).mockResolvedValue(base);
    vi.mocked(talkApi.turn).mockResolvedValue({ ...base, turnsLeft: 7 });
    renderPanel();
    fireEvent.click(await screen.findByText('Gọi đồ uống ở quán cà phê', {}, WAIT));
    expect(screen.getByText(/không nhận dạng giọng nói/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Bắt đầu/ }));
    const input = await screen.findByLabelText(/Câu bạn nói/, {}, WAIT);
    fireEvent.change(input, { target: { value: 'コーヒーください' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(talkApi.turn).toHaveBeenCalledWith(7, 'コーヒーください'), WAIT);
  }, 30_000);
});

/** ReadingPanel with a mocked API. Passage from content/_examples/passages.yaml (reviewed). */
import type { ReadingPassage, ReadingResult } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readingApi } from '../api';
import { clock, ReadingPanel } from './ReadingPanel';

vi.mock('../api', () => ({ readingApi: { answer: vi.fn() } }));

const Q1 = [
  'リリースの日を変えること',
  'ボタンを追加すること',
  'パスワードを変えること',
  'ログイン画面をなくすこと',
];
const Q2 = ['月曜日', '火曜日', '水曜日', 'リリースの日'];

const PASSAGE: ReadingPassage = {
  id: 'rd:n4-login-change-mail',
  jlptLevel: 'N4',
  register: 'formal-written',
  ja: '件名：ログイン画面の変更について\n\n田中さん\n\nいつもお世話になっております。山田です。',
  charCount: 120,
  suggestedSeconds: 120,
  questions: [
    {
      id: 'rd:n4-login-change-mail#q1',
      promptJa: '山田さんは何をお願いしていますか。',
      choices: Q1,
    },
    {
      id: 'rd:n4-login-change-mail#q2',
      promptJa: '難しい場合、いつまでに連絡しますか。',
      choices: Q2,
    },
  ],
  isNew: true,
};

const RESULT: ReadingResult = {
  passageId: PASSAGE.id,
  correct: 1,
  total: 2,
  rating: 'Again',
  due: '2026-12-08T03:00:00.000Z',
  seconds: 90,
  suggestedSeconds: 120,
  cpm: 80,
  vi: "Email nhờ thêm nút 'Quên mật khẩu' vào màn hình đăng nhập trước bản phát hành tuần sau.",
  questions: [
    { ...PASSAGE.questions[0], answer: 1, chosen: 1, correct: true },
    { ...PASSAGE.questions[1], answer: 2, chosen: 0, correct: false },
  ] as ReadingResult['questions'],
};

function renderPanel(onNext = vi.fn(), onSubmitted = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ReadingPanel passage={PASSAGE} onSubmitted={onSubmitted} onNext={onNext} />
    </QueryClientProvider>,
  );
  return { onNext, onSubmitted };
}

const pressed = (label: string) =>
  screen.getByRole('list', { name: label }).querySelectorAll('button[aria-pressed="true"]').length;

describe('ReadingPanel', () => {
  beforeEach(() => vi.mocked(readingApi.answer).mockReset());

  it('keys 1–4 answer the active question and move on; Enter submits; Enter again → next', async () => {
    vi.mocked(readingApi.answer).mockResolvedValue(RESULT);
    const { onNext, onSubmitted } = renderPanel();
    expect(screen.getByRole('timer')).toHaveTextContent('gợi ý 2:00');

    // hotkeys attach in an effect after the render: press until the listener is there
    await waitFor(() => {
      fireEvent.keyDown(document.body, { key: '2' });
      expect(pressed('Lựa chọn câu 1')).toBe(1);
    });
    fireEvent.keyDown(document.body, { key: '1' }); // now question 2
    await waitFor(() => expect(pressed('Lựa chọn câu 2')).toBe(1));

    fireEvent.keyDown(document.body, { key: 'Enter' });
    await waitFor(() => expect(readingApi.answer).toHaveBeenCalled());
    const body = vi.mocked(readingApi.answer).mock.calls[0]?.[0];
    expect(body).toMatchObject({ passageId: PASSAGE.id, answers: [1, 0] });
    expect(body?.seconds).toBeGreaterThanOrEqual(1);

    expect(await screen.findByText('1/2 câu đúng')).toBeInTheDocument();
    expect(screen.getByText(/Tốc độ đọc: 80 chữ\/phút/)).toBeInTheDocument();
    expect(screen.getByText(/Quên mật khẩu/)).toBeInTheDocument();
    expect(onSubmitted).toHaveBeenCalled();
    await waitFor(() => {
      fireEvent.keyDown(document.body, { key: 'Enter' });
      expect(onNext).toHaveBeenCalled();
    });
  });

  it('a click answers that question; blanks are announced but may be submitted', async () => {
    vi.mocked(readingApi.answer).mockResolvedValue(RESULT);
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /水曜日/ }));
    expect(screen.getByText(/Còn 1 câu chưa chọn/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Nộp bài/ }));
    await waitFor(() =>
      expect(vi.mocked(readingApi.answer).mock.calls[0]?.[0].answers).toEqual([null, 2]),
    );
  });

  it('clock formats m:ss', () => {
    expect(clock(5)).toBe('0:05');
    expect(clock(125)).toBe('2:05');
  });
});

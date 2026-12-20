/** ExercisePanel flows with a mocked API. Exercise from content/_examples/exercises.yaml. */
import type { WritingAttempt, WritingExercise } from '@nihongo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { writingApi } from '../api';
import { ExercisePanel } from './ExercisePanel';

vi.mock('../api', () => ({
  writingApi: { answer: vi.fn(), retry: vi.fn(), selfGrade: vi.fn() },
}));

const EXERCISE: WritingExercise = {
  id: 'x:example-register',
  kind: 'register',
  jlptLevel: 'N4',
  register: 'formal-written',
  title: '～じゃない → ～ではありません',
  promptVi: 'Viết lại theo văn viết trang trọng.',
  sourceJa: 'それは仕様じゃない。',
  checklist: [],
  roleplay: null,
  isNew: true,
};
const MODEL = 'それは仕様ではありません。';

const attempt = (over: Partial<WritingAttempt>): WritingAttempt => ({
  attemptId: 1,
  exerciseId: EXERCISE.id,
  kind: 'register',
  mode: 'self',
  status: 'open',
  aiNotice: null,
  grade: null,
  modelAnswers: [],
  terms: [],
  rating: null,
  nextDue: null,
  turns: null,
  turnsLeft: null,
  finished: false,
  modelTurns: [],
  nextHintVi: null,
  review: null,
  ...over,
});

const box = () => screen.getByRole('textbox', { name: 'Câu trả lời tiếng Nhật' });
function answer(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.keyDown(box(), { key: 'Enter' });
}

describe('ExercisePanel', () => {
  beforeEach(() => vi.mocked(writingApi.answer).mockReset());

  it('AI off: model answer, self-grade with key 2 (Tạm), then Enter → next', async () => {
    vi.mocked(writingApi.answer).mockResolvedValue(
      attempt({ aiNotice: 'disabled', modelAnswers: [MODEL] }),
    );
    vi.mocked(writingApi.selfGrade).mockResolvedValue(
      attempt({ status: 'done', rating: 'Hard', modelAnswers: [MODEL], nextDue: null }),
    );
    const onGraded = vi.fn();
    const onNext = vi.fn();
    render(<ExercisePanel exercise={EXERCISE} onGraded={onGraded} onNext={onNext} />);
    answer('それは仕様ではないです。');
    expect(await screen.findByText(MODEL)).toBeInTheDocument();
    expect(screen.getByText(/AI đang tắt/)).toBeInTheDocument();
    expect(box()).toHaveAttribute('readonly');

    // hotkeys attach in an effect after the render: press until the listener is there
    await waitFor(() => {
      fireEvent.keyDown(box(), { key: '2' });
      expect(writingApi.selfGrade).toHaveBeenCalledWith(1, 'ok');
    });
    await waitFor(() => expect(onGraded).toHaveBeenCalled());
    await waitFor(() => {
      fireEvent.keyDown(box(), { key: 'Enter' });
      expect(onNext).toHaveBeenCalled();
    });
  });

  it('AI near: △, no answer shown, the box stays editable for one retry', async () => {
    vi.mocked(writingApi.answer).mockResolvedValue(
      attempt({
        mode: 'ai',
        status: 'retry',
        grade: {
          verdict: 'near',
          issues: [{ type: 'register', text_vi: 'chưa đúng văn viết' }],
          suggestion_ja: '',
          register_ok: false,
        },
      }),
    );
    vi.mocked(writingApi.retry).mockResolvedValue(
      attempt({ mode: 'ai', status: 'done', rating: 'Hard', modelAnswers: [MODEL] }),
    );
    render(<ExercisePanel exercise={EXERCISE} onGraded={vi.fn()} onNext={vi.fn()} />);
    answer('それは仕様ではないです。');
    expect(await screen.findByText(/Gần đúng – sửa rồi nộp lại/)).toBeInTheDocument();
    expect(screen.getByText('chưa đúng văn viết')).toBeInTheDocument();
    expect(screen.queryByText(MODEL)).not.toBeInTheDocument();
    expect(box()).not.toHaveAttribute('readonly');

    answer(MODEL);
    await waitFor(() => expect(writingApi.retry).toHaveBeenCalledWith(1, MODEL));
    expect(await screen.findByText(/^Tạm/)).toBeInTheDocument();
  });
});

describe('ExercisePanel – Nhật → Việt (S18 G3)', () => {
  beforeEach(() => vi.mocked(writingApi.answer).mockReset());
  // Japanese from content/_examples/passages.yaml; the Vietnamese is a placeholder
  const SHORT: WritingExercise = {
    ...EXERCISE,
    id: 'x:tatoeba-ja:1',
    kind: 'translate-ja',
    title: null,
    promptVi: '',
    sourceJa: 'リリースの日は変わりません。',
  };

  it('a short sentence: one-line Vietnamese box, Enter submits', async () => {
    vi.mocked(writingApi.answer).mockResolvedValue(
      attempt({ kind: 'translate-ja', aiNotice: 'disabled', modelAnswers: ['vi:mẫu'] }),
    );
    render(<ExercisePanel exercise={SHORT} onGraded={vi.fn()} onNext={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Bản dịch tiếng Việt' });
    expect(input).toHaveAttribute('lang', 'vi');
    expect(input.tagName).toBe('INPUT');
    fireEvent.change(input, { target: { value: 'vi:bản dịch' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(writingApi.answer).toHaveBeenCalledWith('x:tatoeba-ja:1', 'vi:bản dịch'),
    );
    expect(await screen.findByText('Bản dịch mẫu')).toBeInTheDocument();
    expect(screen.getByText('vi:mẫu')).toHaveAttribute('lang', 'vi');
  });

  it('a text with line breaks: multi-line box; the terms come with the model', async () => {
    vi.mocked(writingApi.answer).mockResolvedValue(
      attempt({
        kind: 'translate-ja',
        aiNotice: 'disabled',
        modelAnswers: ['vi:mẫu đoạn'],
        terms: [{ ja: 'リリース', vi: 'vi:thuật ngữ' }],
      }),
    );
    const long = {
      ...SHORT,
      sourceJa: 'ボタンの場所は、ログインボタンの下でお願いします。\nリリースの日は変わりません。',
    };
    render(<ExercisePanel exercise={long} onGraded={vi.fn()} onNext={vi.fn()} />);
    const area = screen.getByRole('textbox', { name: 'Bản dịch tiếng Việt' });
    expect(area.tagName).toBe('TEXTAREA');
    fireEvent.change(area, { target: { value: 'vi:đoạn dịch' } });
    fireEvent.keyDown(area, { key: 'Enter', ctrlKey: true });
    expect(await screen.findByText('Thuật ngữ')).toBeInTheDocument();
    expect(screen.getByText('リリース')).toHaveAttribute('lang', 'ja');
  });
});

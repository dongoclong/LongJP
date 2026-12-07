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

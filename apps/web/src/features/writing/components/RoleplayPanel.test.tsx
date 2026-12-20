/** RoleplayPanel without AI: model line after Long's line, then self-grade. Scenario from _examples. */
import type { WritingAttempt, WritingExercise } from '@nihongo/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { writingApi } from '../api';
import { RoleplayPanel } from './RoleplayPanel';

vi.mock('../api', () => ({
  writingApi: { startRoleplay: vi.fn(), turn: vi.fn(), finish: vi.fn(), selfGrade: vi.fn() },
}));

const OPENING = 'いらっしゃいませ。ご注文は？';
const MODEL = 'コーヒーを一つください。';
const EXERCISE: WritingExercise = {
  id: 'x:example-roleplay',
  kind: 'roleplay',
  jlptLevel: 'N5',
  register: 'neutral',
  title: 'Gọi món',
  promptVi: 'Gọi một cà phê ở quán.',
  sourceJa: null,
  checklist: [],
  roleplay: {
    aiRole: '店員',
    userRole: '客',
    goalVi: 'Gọi món, hỏi giá',
    opening: OPENING,
    maxTurns: 8,
  },
  isNew: true,
};
const base: WritingAttempt = {
  attemptId: 7,
  exerciseId: EXERCISE.id,
  kind: 'roleplay',
  mode: 'self',
  status: 'open',
  aiNotice: 'disabled',
  grade: null,
  modelAnswers: [],
  terms: [],
  rating: null,
  nextDue: null,
  turns: [{ role: 'ai', text: OPENING }],
  turnsLeft: 1,
  finished: false,
  modelTurns: [],
  nextHintVi: 'gọi món',
  review: null,
};

describe('RoleplayPanel (AI off)', () => {
  it('Enter starts, a line is sent, the model line appears, key 1 grades Tốt', async () => {
    vi.mocked(writingApi.startRoleplay).mockResolvedValue(base);
    vi.mocked(writingApi.turn).mockResolvedValue({
      ...base,
      aiNotice: null,
      turns: [...(base.turns ?? []), { role: 'user', text: 'コーヒーください' }],
      turnsLeft: 0,
      finished: true,
      modelTurns: [{ modelJa: MODEL, hintVi: 'gọi món' }],
      nextHintVi: null,
    });
    vi.mocked(writingApi.selfGrade).mockResolvedValue({ ...base, status: 'done', rating: 'Good' });
    render(<RoleplayPanel exercise={EXERCISE} onGraded={vi.fn()} onNext={vi.fn()} />);

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(await screen.findByText(OPENING)).toBeInTheDocument();
    expect(screen.getByText(/Gợi ý: gọi món/)).toBeInTheDocument();
    expect(screen.getByText(/AI đang tắt/)).toBeInTheDocument();

    const box = screen.getByRole('textbox', { name: 'Câu của bạn' });
    fireEvent.change(box, { target: { value: 'コーヒーください' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(await screen.findByText(MODEL)).toBeInTheDocument();
    expect(screen.getByText('Hội thoại đã kết thúc.')).toBeInTheDocument();

    // hotkeys attach in an effect after the render: press until the listener is there
    await waitFor(() => {
      fireEvent.keyDown(document.body, { key: '1' });
      expect(writingApi.selfGrade).toHaveBeenCalledWith(7, 'good');
    });
  });
});

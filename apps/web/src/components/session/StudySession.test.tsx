/** Hasty keys must never cost Long an answer he did not see (design.md §5.3). Data from content/_examples. */
import type { AnswerRequest, AnswerResponse, QuestionDto } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JUST_SHOWN_MS } from '@/lib/just-shown';
import { tts } from '@/lib/tts';
import { useTtsAuto } from '@/lib/tts-auto';
import { StudySession } from './StudySession';

vi.mock('@/lib/tts', () => ({
  tts: { speak: vi.fn(), stop: vi.fn(), isAvailable: vi.fn(() => true) },
}));

const word: QuestionDto = {
  cardId: 'v:9000002#vocab-reading',
  itemId: 'v:9000002',
  cardType: 'vocab-reading',
  inputMode: 'kana',
  prompt: { text: '学校' },
  check: { cardType: 'vocab-reading', inputMode: 'kana', accepted: ['がっこう'] },
  rules: [],
};
const reading: QuestionDto = {
  cardId: 'k:晴#kanji-reading',
  itemId: 'k:晴',
  cardType: 'kanji-reading',
  inputMode: 'kana',
  prompt: { text: '晴', asking: 'on' },
  check: { cardType: 'kanji-reading', inputMode: 'kana', accepted: ['せい'] },
  rules: [],
};
const dictation: QuestionDto = {
  cardId: 'v:9000002#listening-dictation',
  itemId: 'v:9000002',
  cardType: 'listening-dictation',
  inputMode: 'ime',
  prompt: { text: '', audioText: '学校' },
  check: { cardType: 'listening-dictation', inputMode: 'ime', accepted: ['学校'] },
  rules: [],
};
const graded = (over: Partial<AnswerResponse> = {}): AnswerResponse => ({
  result: 'wrong',
  graded: true,
  retry: false,
  rules: [],
  foundations: [],
  logId: 1,
  ...over,
});

type Answer = (cardId: string, body: AnswerRequest) => Promise<AnswerResponse>;

function setup(questions: QuestionDto[], answer: Answer = async () => graded()) {
  const onExit = vi.fn();
  const api = { answer: vi.fn(answer), override: vi.fn() };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StudySession
          mode="review"
          questions={questions}
          onExit={onExit}
          api={api}
          recordStreak={false}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onExit, api };
}

const box = () => screen.getByRole('textbox');
const result = () => screen.getByTestId('result');
/** Enter where the focus is; the box is read-only once graded, so it reaches the page. */
const enter = async (init = {}) => {
  await act(async () => {
    fireEvent.keyDown(screen.queryByRole('textbox') ?? document.body, { key: 'Enter', ...init });
  });
};
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const wait = () => act(() => vi.advanceTimersByTime(JUST_SHOWN_MS + 1));

describe('StudySession – hasty keys', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a double or held Enter does not skip a wrong answer', async () => {
    setup([word, reading]);
    type('あめ');
    await enter();
    expect(result()).toHaveTextContent('がっこう');
    await enter();
    expect(result()).toHaveTextContent('がっこう');
    await wait();
    await enter({ repeat: true });
    expect(result()).toHaveTextContent('がっこう');
    await enter();
    expect(screen.getByText('晴')).toBeInTheDocument();
  });

  it('a right answer goes on at once', async () => {
    setup([word, reading], async () => graded({ result: 'correct' }));
    type('がっこう');
    await enter();
    await enter();
    expect(screen.getByText('晴')).toBeInTheDocument();
  });

  it('a double Enter does not use up the retry of a near answer', async () => {
    const { api } = setup([word], async () =>
      graded({ result: 'near', graded: false, retry: true, errorType: 'missing-sokuon' }),
    );
    type('がこう');
    await enter();
    await enter();
    expect(result()).toHaveTextContent('Gõ lại một lần');
    expect(api.answer).toHaveBeenCalledTimes(1);
    type('がっこう'); // fixed: goes through whatever the time
    await enter();
    expect(result()).toHaveTextContent('Đúng ở lần gõ lại');
  });

  it('Enter waits for the server to grade a dictation', async () => {
    let reply: (r: AnswerResponse) => void = () => {};
    setup([dictation, reading], () => new Promise((resolve) => (reply = resolve)));
    type('学');
    await enter();
    await wait();
    await enter();
    expect(result()).toHaveTextContent('Đang chấm');
    await act(async () => reply(graded()));
    expect(result()).toHaveTextContent('Sai');
  });

  it('an unsaved answer is said once, then counted at the end', async () => {
    setup([word, reading], async () => {
      throw new Error('offline');
    });
    type('あめ');
    await enter();
    expect(result()).toHaveTextContent('Không lưu được');
    await wait();
    await enter();
    expect(result()).not.toHaveTextContent('Không lưu được');
    type('あめ');
    await enter();
    await wait();
    await enter();
    expect(screen.getByText(/2 câu chưa lưu được/)).toBeInTheDocument();
  });

  it('end screen: not closed by the same key press; a wrong item opens over it and closes again', async () => {
    const { onExit } = setup([word]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error: { code: 'X', message: '' } }, { status: 404 })),
    );
    type('あめ');
    await enter();
    await wait();
    await enter();
    expect(screen.getByText('Xong phiên')).toBeInTheDocument();
    await enter();
    expect(onExit).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: '1' });
    });
    expect(screen.getByRole('link', { name: 'Mở trang của mục này' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('link', { name: 'Mở trang của mục này' })).toBeNull();
    expect(screen.getByText('Cần xem lại (1)')).toBeInTheDocument();
    await wait();
    await enter();
    expect(onExit).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

describe('StudySession – sound', () => {
  beforeEach(() => {
    vi.mocked(tts.speak).mockClear();
    useTtsAuto.getState().setAuto(true);
  });
  const said = () => vi.mocked(tts.speak).mock.calls.map(([text]) => text);

  it('reads the Japanese after an answer, once; key A turns it off', async () => {
    setup([word, reading], async () => graded({ result: 'correct' }));
    expect(said()).toEqual([]);
    type('がっこう');
    await enter();
    expect(said()).toEqual(['がっこう']);
    await act(async () => {
      fireEvent.keyDown(box(), { key: 'a' });
    });
    await enter();
    type('せい');
    await enter();
    expect(said()).toEqual(['がっこう']);
    expect(screen.getByRole('button', { name: 'tự đọc sau khi trả lời' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('a near answer is not read: that would give it away', async () => {
    setup([word], async () => graded({ result: 'near', graded: false, retry: true }));
    type('がこう');
    await enter();
    expect(said()).toEqual([]);
  });

  it('a heard word shows how it is written, also after a right answer', async () => {
    const coffee: QuestionDto = {
      ...dictation,
      inputMode: 'kana',
      prompt: { text: '', audioText: 'コーヒー' },
      check: { ...dictation.check, inputMode: 'kana', accepted: ['コーヒー'] },
    };
    setup([coffee], async () => graded({ result: 'correct', accepted: ['コーヒー'] }));
    expect(screen.queryByText('コーヒー')).not.toBeInTheDocument();
    type('こーひー');
    await enter();
    expect(screen.getByText('コーヒー')).toBeInTheDocument();
  });

  it('no sound here: every listening card waits for another session', async () => {
    const kana: QuestionDto = {
      ...dictation,
      cardId: 'v:9000003#listening-dictation',
      inputMode: 'kana',
    };
    const { api } = setup([dictation, word, kana]);
    fireEvent.click(screen.getAllByRole('button', { name: /để câu nghe lại sau/ })[0] as Element);
    expect(screen.getByText('学校')).toBeInTheDocument();
    expect(screen.getByText('0 / 1')).toBeInTheDocument();
    type('がっこう');
    await enter();
    await enter();
    expect(screen.getByText('2 câu nghe để lại – vẫn còn trong Ôn.')).toBeInTheDocument();
    expect(api.answer.mock.calls.map(([id]) => id)).toEqual([word.cardId]);
  });
});

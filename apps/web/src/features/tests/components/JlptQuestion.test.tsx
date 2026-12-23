/** Mock test questions (specs.md S19 "Chi tiết (h)"). Texts from content/_examples/questions.yaml. */
import type { TestQuestion } from '@nihongo/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { choiceLabels, ListeningPanel, QuestionLine, scriptParts } from './JlptQuestion';

vi.mock('@/lib/tts', () => ({
  tts: { isAvailable: () => true, speak: vi.fn(), stop: vi.fn() },
  speakScript: vi.fn(),
}));

const SPOKEN: TestQuestion = {
  position: 0,
  questionType: '聴解',
  prompt: null,
  section: '聴解',
  listening: '即時応答',
  spokenChoices: true,
  script: {
    speakers: [{ id: 'm', name: '男の人' }],
    lines: [{ speaker: 'm', ja: 'すみません、この　いす、使っても　いいですか。' }],
    questionJa: '女の人は　何と　言いますか。',
  },
  choices: ['ええ、どうぞ。', 'いいえ、使いません。', 'はい、使って　います。'],
  choice: null,
  flagged: false,
};

describe('listening questions', () => {
  it('reads the line, then the spoken choices – not printed as buttons', () => {
    expect(scriptParts(SPOKEN).map((p) => p.text)).toEqual([
      'すみません、この　いす、使っても　いいですか。',
      '1、ええ、どうぞ。',
      '2、いいえ、使いません。',
      '3、はい、使って　います。',
    ]);
    expect(choiceLabels(SPOKEN)).toEqual([
      'Lựa chọn 1 (đọc lên)',
      'Lựa chọn 2 (đọc lên)',
      'Lựa chọn 3 (đọc lên)',
    ]);
    const printed = { ...SPOKEN, listening: '課題理解' as const, spokenChoices: false };
    expect(scriptParts(printed).at(-1)?.text).toBe('女の人は　何と　言いますか。');
    expect(choiceLabels(printed)).toEqual(SPOKEN.choices);
  });

  it('plays once: the button is off after it was played', () => {
    const onPlay = vi.fn();
    const { rerender } = render(
      <ListeningPanel question={SPOKEN} played={false} playing={false} onPlay={onPlay} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Nghe/ }));
    expect(onPlay).toHaveBeenCalledOnce();
    rerender(<ListeningPanel question={SPOKEN} played playing={false} onPlay={onPlay} />);
    expect((screen.getByRole('button', { name: /Nghe/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/mỗi câu nghe một lần/)).toBeTruthy();
  });
});

describe('QuestionLine', () => {
  it('underlines the [[…]] part and keeps the blank', () => {
    const base = {
      ...SPOKEN,
      section: '文字・語彙' as const,
      script: undefined,
      spokenChoices: undefined,
    };
    const { container } = render(
      <QuestionLine
        question={{
          ...base,
          questionType: '言い換え類義',
          textJa: 'この　部屋は　[[せまい]]です。',
        }}
      />,
    );
    expect(container.querySelector('u')?.textContent).toBe('せまい');
    render(<QuestionLine question={{ ...base, questionType: '文章の文法', textJa: '（2）' }} />);
    expect(screen.getByText('Chỗ （2）')).toBeTruthy();
  });
});

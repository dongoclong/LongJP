/** What a question shows, and when. Data from content/_examples (晴, 学校); English glosses are made up. */
import type { CardType, QuestionDto } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { cardTypeLabel, missedLine, shortMeaning, shownPrompt, speechText } from './question-text';

const question = (
  cardType: CardType,
  prompt: QuestionDto['prompt'],
  accepted: string[],
  inputMode: QuestionDto['inputMode'] = 'kana',
): QuestionDto => ({
  cardId: `x#${cardType}`,
  itemId: 'x',
  cardType,
  inputMode,
  prompt,
  check: { cardType, inputMode, accepted },
  rules: [],
});

describe('question text', () => {
  it('a tip or culture question keeps the line that names its answer for the result', () => {
    const tip = question('rule-question', { text: 'Hỏi gì?', sub: 'Tên mẹo' }, ['い']);
    expect(shownPrompt(tip)).toEqual({ text: 'Hỏi gì?', after: 'Tên mẹo' });
    const culture = question(
      'culture-quiz',
      { text: 'Bạn làm gì?', sub: 'Bài học' },
      ['A'],
      'choice',
    );
    expect(shownPrompt(culture).sub).toBeUndefined();
    expect(cardTypeLabel(culture)).toBe('Chọn cách xử lý');
  });

  it('reads the answer aloud, never the Vietnamese of the question', () => {
    const say = (...args: Parameters<typeof question>) => speechText(question(...args));
    expect(say('vocab-reading', { text: '学校' }, ['がっこう'])).toBe('がっこう');
    expect(say('vocab-meaning', { text: '学校' }, ['a'], 'choice')).toBe('学校');
    // spelled like another word: the reading says which one
    expect(
      speechText({
        ...question('vocab-recall', { text: 'a' }, ['一日'], 'ime'),
        speech: 'ついたち',
      }),
    ).toBe('ついたち');
    // the whole sentence, without the Vietnamese note
    expect(
      say(
        'grammar-cloze',
        { text: 'メールが ＿＿＿＿＿。（書く – thể khả năng）' },
        ['書けます'],
        'ime',
      ),
    ).toBe('メールが 書けます。');
    expect(say('phrase-recall', { text: 'Mời ai đó (dùng の)' }, ['学校です。'], 'ime')).toBe(
      '学校です。',
    );
    expect(say('culture-quiz', { text: '佐藤さん nhắn. Bạn làm gì?' }, ['A'], 'choice')).toBeNull();
  });

  it('long meanings show their first three glosses', () => {
    expect(shortMeaning('a; b; c')).toBe('a; b; c');
    expect(shortMeaning('a; b; c; d; e')).toBe('a; b; c; …');
    const writing = question(
      'vocab-writing',
      { text: 'がっこう', sub: 'a; b; c; d' },
      ['学校'],
      'ime',
    );
    expect(shownPrompt(writing).sub).toBe('a; b; c; …');
  });

  it('a wrong question is one line: the Japanese first, never the same text twice', () => {
    expect(missedLine(question('vocab-reading', { text: '学校' }, ['がっこう']))).toEqual({
      main: '学校',
      note: 'がっこう',
    });
    expect(missedLine(question('vocab-writing', { text: 'がっこう' }, ['学校'], 'ime'))).toEqual({
      main: '学校',
      note: 'がっこう',
    });
    expect(missedLine(question('vocab-recall', { text: 'a; b; c; d' }, ['学校'], 'ime'))).toEqual({
      main: '学校',
      note: 'a; b; c; …',
    });
    expect(
      missedLine(
        question(
          'listening-dictation',
          { text: '', audioText: '学校', sub: 'a; b; c; d' },
          ['学校', 'がっこう'],
          'ime',
        ),
      ),
    ).toEqual({ main: '学校', note: 'a; b; c; …' });
  });
});

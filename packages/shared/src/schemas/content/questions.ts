/**
 * JLPT-style question bank (specs.md S10, S19 "Chi tiết (g)"): content/questions/*.yaml.
 * Every kind that needs review is written out with its choices; only `reviewed: true` questions go
 * into tests. 読解 uses reviewed passages (content/passages); 漢字読み / 表記 are generated (S10.2).
 */
import { z } from 'zod';
import {
  authored,
  grammarId,
  jlptLevel,
  jlptQuestionId,
  nonEmpty,
  register,
  tags,
  tracks,
} from './common';

export const BANK_QUESTION_TYPES = [
  '語形成',
  '文脈規定',
  '言い換え類義',
  '用法',
  '文法形式の判断',
  '文の組み立て',
  '文章の文法',
  '聴解',
] as const;
export type BankQuestionType = (typeof BANK_QUESTION_TYPES)[number];

export const LISTENING_SECTIONS = [
  '課題理解',
  'ポイント理解',
  '概要理解',
  '発話表現',
  '即時応答',
  '統合理解',
] as const;
export type ListeningSection = (typeof LISTENING_SECTIONS)[number];
/** 発話表現 / 即時応答: three choices, only read aloud (as in the real test). */
export const SPOKEN_CHOICE_SECTIONS: readonly ListeningSection[] = ['発話表現', '即時応答'];

/** One `（　）` blank (full-width parentheses around one full-width space). */
export const BLANK = '（　）';
/** `[[…]]` = the underlined part (言い換え類義). */
export const UNDERLINE = /\[\[([^[\]]+)\]\]/g;
/** 文の組み立て slots. */
export const SLOT = '[_]';
export const STAR_SLOT = '[★]';

const choices4 = z.array(nonEmpty).length(4);
const answer = z.number().int().min(1);

const base = {
  id: jlptQuestionId,
  jlptLevel,
  register,
  tracks,
  tags: tags.optional(),
  /** Target word for S10.1 (resolved through JMdict like curriculum words). */
  word: z.strictObject({ form: nonEmpty, reading: nonEmpty }).optional(),
  /** Target grammar point for S10.1. */
  grammar: grammarId.optional(),
  /** Why the answer is right and where the other choices go wrong. */
  explanationVi: nonEmpty,
  ...authored,
};

/** "câu 2", "lựa chọn 3"… */
const CHOICE_NUMBER = /(?:câu|lựa chọn|đáp án)\s*[1-4](?!\d)/i;

const count = (text: string, part: string) => text.split(part).length - 1;

export const bankQuestionSchema = z
  .discriminatedUnion('type', [
    z.strictObject({
      /** N2 only: the prefix, suffix or word part that completes the word. */
      type: z.literal('語形成'),
      sentenceJa: nonEmpty,
      choices: choices4,
      answer,
      ...base,
    }),
    z.strictObject({
      type: z.literal('文脈規定'),
      sentenceJa: nonEmpty,
      choices: choices4,
      answer,
      ...base,
    }),
    z.strictObject({
      type: z.literal('文法形式の判断'),
      sentenceJa: nonEmpty,
      choices: choices4,
      answer,
      ...base,
    }),
    z.strictObject({
      type: z.literal('言い換え類義'),
      sentenceJa: nonEmpty,
      choices: choices4,
      answer,
      ...base,
    }),
    z.strictObject({
      type: z.literal('用法'),
      targetJa: nonEmpty,
      choices: choices4,
      answer,
      ...base,
    }),
    z.strictObject({
      type: z.literal('文の組み立て'),
      sentenceJa: nonEmpty,
      choices: choices4,
      /** Choice numbers (1–4) in slot order – the answer is the one in the ★ slot. */
      order: z.array(z.number().int().min(1).max(4)).length(4),
      ...base,
    }),
    z.strictObject({
      type: z.literal('文章の文法'),
      title: nonEmpty.optional(),
      passageJa: nonEmpty,
      blanks: z.array(z.strictObject({ choices: choices4, answer })).min(1),
      ...base,
    }),
    z.strictObject({
      type: z.literal('聴解'),
      section: z.enum(LISTENING_SECTIONS),
      speakers: z
        .array(z.strictObject({ id: nonEmpty, name: nonEmpty, voice: nonEmpty.optional() }))
        .min(1),
      lines: z.array(z.strictObject({ speaker: nonEmpty, ja: nonEmpty })).min(1),
      questionJa: nonEmpty,
      choices: z.array(nonEmpty).min(3).max(4),
      answer,
      ...base,
    }),
  ])
  .superRefine((q, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const pastLast = (a: number, n: number, path: (string | number)[]) => {
      if (a > n) issue(path, 'answer is past the last choice');
    };
    switch (q.type) {
      case '語形成':
      case '文脈規定':
      case '文法形式の判断':
        if (count(q.sentenceJa, BLANK) !== 1) issue(['sentenceJa'], `needs exactly one ${BLANK}`);
        pastLast(q.answer, q.choices.length, ['answer']);
        break;
      case '言い換え類義':
        if ((q.sentenceJa.match(UNDERLINE) ?? []).length !== 1)
          issue(['sentenceJa'], 'needs exactly one [[underlined]] part');
        pastLast(q.answer, q.choices.length, ['answer']);
        break;
      case '用法':
        pastLast(q.answer, q.choices.length, ['answer']);
        break;
      case '文の組み立て':
        if (count(q.sentenceJa, SLOT) !== 3 || count(q.sentenceJa, STAR_SLOT) !== 1)
          issue(['sentenceJa'], `needs three ${SLOT} and one ${STAR_SLOT}`);
        if (new Set(q.order).size !== 4) issue(['order'], 'must use each choice 1–4 once');
        break;
      case '文章の文法':
        q.blanks.forEach((b, i) => {
          if (count(q.passageJa, `（${i + 1}）`) !== 1)
            issue(['passageJa'], `needs exactly one （${i + 1}）`);
          pastLast(b.answer, b.choices.length, ['blanks', i, 'answer']);
        });
        if (count(q.passageJa, `（${q.blanks.length + 1}）`) > 0)
          issue(['blanks'], 'the passage has more blanks than `blanks`');
        break;
      case '聴解': {
        const spoken = SPOKEN_CHOICE_SECTIONS.includes(q.section);
        if (q.choices.length !== (spoken ? 3 : 4))
          issue(['choices'], `${q.section} has ${spoken ? 3 : 4} choices`);
        pastLast(q.answer, q.choices.length, ['answer']);
        const ids = new Set(q.speakers.map((s) => s.id));
        q.lines.forEach((l, i) => {
          if (!ids.has(l.speaker)) issue(['lines', i, 'speaker'], `unknown speaker "${l.speaker}"`);
        });
        break;
      }
    }
    if (q.word && q.grammar) issue(['grammar'], 'give word or grammar, not both');
    // tests shuffle the choices, so "câu 2" in the explanation would point at the wrong one
    if (CHOICE_NUMBER.test(q.explanationVi))
      issue(['explanationVi'], 'name the choice by its text, not by its number');
  });
export type BankQuestionContent = z.infer<typeof bankQuestionSchema>;

/** 1-based number of the right choice (文の組み立て: the choice in the ★ slot). */
export function bankAnswer(q: Exclude<BankQuestionContent, { type: '文章の文法' }>): number {
  if (q.type !== '文の組み立て') return q.answer;
  const slots: string[] = q.sentenceJa.match(/\[(?:_|★)\]/g) ?? [];
  const star = slots.indexOf(STAR_SLOT);
  return q.order[star] ?? 0;
}

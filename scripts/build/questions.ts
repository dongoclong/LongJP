/**
 * JLPT question bank (specs.md S10, S19 "Chi tiết (g)") – rows of content.db `jlpt_questions`.
 * `word` (form + reading) is resolved like a curriculum word; a word that is not built only warns
 * (the question still works, a wrong answer just has no card to make due). `grammar` must be built.
 */

import type { JlptLevel, Register, Track } from '@nihongo/shared';
import { type BankQuestionContent, bankAnswer } from '@nihongo/shared/content';
import { levelRank, pad } from './model';

export interface JlptQuestionRow {
  id: string;
  type: string;
  section: string | null;
  jlptLevel: JlptLevel;
  register: Register;
  tracks: Track[];
  itemId: string | null;
  data: Record<string, unknown>;
  answer: number | null;
  explanationVi: string;
  sortKey: string;
  reviewed: boolean;
  source: string;
}

export interface QuestionLookups {
  /** ent_seq of a list word, or null. */
  resolveWord: (form: string, reading: string) => number | null;
  isBuilt: (itemId: string) => boolean;
  warn: (message: string) => void;
  error: (message: string) => void;
}

const BODY_KEYS = [
  'sentenceJa',
  'targetJa',
  'title',
  'passageJa',
  'choices',
  'order',
  'blanks',
  'speakers',
  'lines',
  'questionJa',
] as const;

export function bankQuestionRows(
  list: BankQuestionContent[],
  lookups: QuestionLookups,
): JlptQuestionRow[] {
  return list
    .filter((q) => !q.deprecated)
    .map((q, i) => {
      let itemId: string | null = null;
      if (q.word) {
        const seq = lookups.resolveWord(q.word.form, q.word.reading);
        if (seq !== null && lookups.isBuilt(`v:${seq}`)) itemId = `v:${seq}`;
        else
          lookups.warn(`question ${q.id}: word ${q.word.form}【${q.word.reading}】 is not built`);
      }
      if (q.grammar) {
        if (lookups.isBuilt(q.grammar)) itemId = q.grammar;
        else lookups.error(`question ${q.id}: unknown grammar ${q.grammar}`);
      }
      const record = q as unknown as Record<string, unknown>;
      const data = Object.fromEntries(
        BODY_KEYS.filter((k) => record[k] !== undefined).map((k) => [k, record[k]]),
      );
      return {
        id: q.id,
        type: q.type,
        section: q.type === '聴解' ? q.section : null,
        jlptLevel: q.jlptLevel,
        register: q.register,
        tracks: q.tracks,
        itemId,
        data,
        answer: q.type === '文章の文法' ? null : bankAnswer(q),
        explanationVi: q.explanationVi,
        sortKey: `${levelRank(q.jlptLevel)}-${pad(i)}`,
        reviewed: q.reviewed,
        source: q.source,
      };
    });
}

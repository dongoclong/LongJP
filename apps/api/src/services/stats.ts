/**
 * Syllabus coverage – specs.md S9. The denominator is the checklist in content/syllabus (table
 * `syllabus`), not the items in the DB: a checklist entry without content counts as not learned.
 * Learned = status learning/learned (S1.4); solid = S1.2 right now.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import { type CoverageResponse, JLPT_LEVELS } from '@nihongo/shared';
import { asc } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { solidItemIds } from './unlock';

/** S9 / S12 – share of learned items in each part needed before the full mock opens. */
export const FULL_MOCK_LEARNED_RATIO = 0.8;

export function getCoverage(ctx: ServiceContext): CoverageResponse {
  const status = new Map(
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .all()
      .map((p) => [p.itemId, p.status]),
  );
  const solid = solidItemIds(ctx);
  const rows = ctx.content.select().from(contentSchema.syllabus).all();
  const levels = ctx.content
    .select()
    .from(contentSchema.syllabusLevels)
    .orderBy(asc(contentSchema.syllabusLevels.jlptLevel))
    .all()
    .sort((a, b) => JLPT_LEVELS.indexOf(a.jlptLevel) - JLPT_LEVELS.indexOf(b.jlptLevel));

  return {
    levels: levels.map((lvl) => {
      const part = (kind: 'kanji' | 'vocab' | 'grammar') => {
        const entries = rows.filter((r) => r.jlptLevel === lvl.jlptLevel && r.kind === kind);
        const ids = entries.map((e) => e.itemId);
        return {
          total: entries.length,
          learned: ids.filter((id) => id && ['learning', 'learned'].includes(status.get(id) ?? ''))
            .length,
          solid: ids.filter((id) => id && solid.has(id)).length,
        };
      };
      const kanji = part('kanji');
      const vocab = part('vocab');
      const grammar = part('grammar');
      const ready = [kanji, vocab, grammar].every(
        (p) => p.total > 0 && p.learned / p.total >= FULL_MOCK_LEARNED_RATIO,
      );
      return {
        level: lvl.jlptLevel,
        complete: lvl.complete,
        source: lvl.source,
        kanji,
        vocab,
        grammar,
        fullMockReady: ready && lvl.complete,
      };
    }),
  };
}

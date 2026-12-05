import { z } from 'zod';
import { authored, grammarId, itemId, jlptLevel, kanjiId, nonEmpty, ruleId } from './common';

/** content/syllabus/<level>.yaml – denominator of coverage (specs.md S9). */
export const syllabusSchema = z.strictObject({
  level: jlptLevel,
  complete: z.boolean(),
  source: nonEmpty,
  kanji: z.array(kanjiId),
  vocab: z.array(z.strictObject({ form: nonEmpty, reading: nonEmpty })),
  grammar: z.array(grammarId),
});
export type SyllabusContent = z.infer<typeof syllabusSchema>;

const idPair = z.strictObject({ from: itemId, to: itemId });

/** content/migrations/YYYYMMDD-<name>.yaml (specs.md S6). */
export const migrationSchema = z.strictObject({
  id: z.string().regex(/^\d{8}-[a-z0-9-]+$/, 'migration id must be "YYYYMMDD-<name>"'),
  reason: nonEmpty,
  renames: z.array(idPair),
  merges: z.array(idPair),
});
export type MigrationContent = z.infer<typeof migrationSchema>;

/**
 * content/curriculum/<level>.yaml – the level split into numbered lessons (specs.md S17).
 * Grammar points are listed by ID + pattern even before their content exists; kanji and vocab are
 * filled by `generate-curriculum` from the imported lists, then edited by hand.
 */
export const curriculumSchema = z
  .strictObject({
    level: jlptLevel,
    /** Where the order comes from (e.g. the Minna lesson order – names and order only). */
    frame: nonEmpty,
    lessons: z
      .array(
        z.strictObject({
          number: z.number().int().positive(),
          title: nonEmpty,
          grammar: z.array(z.strictObject({ id: grammarId, pattern: nonEmpty })),
          rules: z.array(ruleId),
          kanji: z.array(kanjiId),
          vocab: z.array(z.strictObject({ form: nonEmpty, reading: nonEmpty })),
        }),
      )
      .min(1),
    ...authored,
  })
  .superRefine((c, ctx) => {
    const numbers = c.lessons.map((l) => l.number);
    if (new Set(numbers).size !== numbers.length) {
      ctx.addIssue({ code: 'custom', message: 'lesson numbers must be unique' });
    }
    const seen = new Set<string>();
    for (const l of c.lessons) {
      for (const id of [
        ...l.kanji,
        ...l.grammar.map((g) => g.id),
        ...l.vocab.map((v) => `${v.form}|${v.reading}`),
      ]) {
        if (seen.has(id)) ctx.addIssue({ code: 'custom', message: `${id} is in two lessons` });
        seen.add(id);
      }
    }
  });
export type CurriculumContent = z.infer<typeof curriculumSchema>;

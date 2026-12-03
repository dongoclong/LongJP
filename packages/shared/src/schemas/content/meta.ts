import { z } from 'zod';
import { grammarId, itemId, jlptLevel, kanjiId, nonEmpty } from './common';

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

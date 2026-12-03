import { z } from 'zod';
import { authored, itemId, kanjiId, nonEmpty, register, ruleId, tags, tracks } from './common';

const kanaReading = z
  .string()
  .regex(/^[\u3040-\u30ffー.-]+$/, 'reading must be kana (okurigana marked with ".")');

/**
 * Additions to an imported KANJIDIC2 kanji. Never restates the source readings – only what the
 * source lacks (content/_examples/kanji-overrides.yaml). reviewed:false → ignored (specs.md S8.2).
 */
export const kanjiOverrideSchema = z.strictObject({
  item: kanjiId,
  hanViet: z.array(nonEmpty).optional(),
  meaningsVi: z.array(nonEmpty).optional(),
  taughtReadings: z
    .strictObject({ on: z.array(kanaReading).optional(), kun: z.array(kanaReading).optional() })
    .optional(),
  rules: z.array(ruleId).optional(),
  requires: z.array(itemId).optional(),
  tracks: tracks.optional(),
  register: register.optional(),
  tags: tags.optional(),
  ...authored,
});
export type KanjiOverride = z.infer<typeof kanjiOverrideSchema>;

/** Vietnamese meaning for a JMdict word, referenced by form + reading (never a hand-written ent_seq). */
export const vocabOverrideSchema = z.strictObject({
  form: nonEmpty,
  reading: z.string().regex(/^[\u3040-\u30ffー]+$/, 'reading must be kana'),
  meaningsVi: z.array(nonEmpty).optional(),
  synonymsVi: z.array(nonEmpty).optional(),
  rules: z.array(ruleId).optional(),
  requires: z.array(itemId).optional(),
  tracks: tracks.optional(),
  register: register.optional(),
  tags: tags.optional(),
  ...authored,
});
export type VocabOverride = z.infer<typeof vocabOverrideSchema>;

/** content/overrides/han-viet.yaml – manual Hán Việt fixes (architecture.md §5). */
export const hanVietOverrideSchema = z.strictObject({
  item: kanjiId,
  hanViet: z.array(nonEmpty).min(1),
  ...authored,
});
export type HanVietOverride = z.infer<typeof hanVietOverrideSchema>;

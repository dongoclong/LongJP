import { z } from 'zod';
import { CONTENT_SOURCES, JLPT_LEVELS, REGISTERS, SKILLS, TRACKS } from '../../constants';

// --- IDs (architecture.md §4.3) ---------------------------------------------------------------

/** A single Unicode code point (kanji / radical characters may be outside the BMP). */
const singleChar = (value: string) => [...value].length === 1;

export const kanjiId = z
  .string()
  .regex(/^k:/, 'kanji ID must start with "k:"')
  .refine((v) => singleChar(v.slice(2)), 'kanji ID must be "k:" + one character');
export const radicalId = z
  .string()
  .regex(/^rad:/, 'radical ID must start with "rad:"')
  .refine((v) => singleChar(v.slice(4)), 'radical ID must be "rad:" + one character');

const slug = '[a-z0-9]+(?:-[a-z0-9]+)*';
const slugId = (prefix: string) =>
  z.string().regex(new RegExp(`^${prefix}:${slug}$`), `ID must look like "${prefix}:<kebab-slug>"`);

export const grammarId = slugId('g');
export const phraseId = slugId('p');
export const ruleId = slugId('r');
export const cultureId = slugId('c');
export const passageId = slugId('rd');
export const templateId = slugId('t');
/** Authored writing exercise (content/exercises); Tatoeba ones are x:tatoeba:<id>, built only. */
export const exerciseId = slugId('x');
/** JLPT-style test question (content/questions, specs.md S19 "Chi tiết (g)") – not a learning item. */
export const jlptQuestionId = slugId('q');
export const vocabId = z
  .string()
  .regex(/^v:(\d+|x-[a-z0-9-]+)$/, 'vocab ID must be "v:<ent_seq>" or "v:x-<slug>"');
export const sentenceId = z
  .string()
  .regex(/^s:[a-z]+:[A-Za-z0-9-]+$/, 'sentence ID must be "s:<source>:<id>"');

/** Any content item ID – used for `requires`, rule examples, links. */
export const itemId = z.union([
  kanjiId,
  radicalId,
  vocabId,
  grammarId,
  phraseId,
  ruleId,
  cultureId,
  passageId,
  templateId,
  sentenceId,
]);

/** Question ID inside YAML: `<itemId>#q<n>` (specs.md S5). */
export const questionIdFor = (owner: string) =>
  z
    .string()
    .refine(
      (v) => new RegExp(`^${owner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}#q\\d+$`).test(v),
      `question ID must be "${owner}#q<n>"`,
    );

// --- shared attributes (business.md §4.2) -----------------------------------------------------

export const jlptLevel = z.enum(JLPT_LEVELS);
export const nullableJlptLevel = jlptLevel.nullable();
export const track = z.enum(TRACKS);
export const tracks = z.array(track).min(1, 'at least one track');
export const register = z.enum(REGISTERS);
export const skills = z.array(z.enum(SKILLS));
export const tags = z.array(z.string().min(1));

export const contentSource = z.union([
  z.enum(CONTENT_SOURCES),
  z.string().regex(/^tatoeba:\d+$/, 'source must be own | ai-draft | import | tatoeba:<id>'),
]);

/** Fields every authored file carries (content/_examples/README.md). */
export const authored = {
  source: contentSource,
  reviewed: z.boolean(),
  deprecated: z.boolean().optional(),
};

export const nonEmpty = z.string().trim().min(1);
export const answerInput = z.enum(['kana', 'vi', 'ime']);

/** Japanese example line with register (business.md principle 4: every sentence has a register). */
export const jaExample = z.strictObject({
  ja: nonEmpty,
  vi: nonEmpty,
  register,
});

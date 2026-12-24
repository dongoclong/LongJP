import { z } from 'zod';
import { RULE_TYPES } from '../../constants';
import {
  answerInput,
  authored,
  cultureId,
  exerciseId,
  grammarId,
  itemId,
  jaExample,
  jlptLevel,
  kanjiId,
  nonEmpty,
  nullableJlptLevel,
  passageId,
  phraseId,
  questionIdFor,
  radicalId,
  register,
  ruleId,
  skills,
  tags,
  templateId,
  tracks,
} from './common';

const optionalItemMeta = {
  skills: skills.optional(),
  tags: tags.optional(),
};

// --- rule (business.md §5) ---------------------------------------------------------------------

/** An example names an item by ID, or a word by form + reading (resolved through JMdict). */
const ruleExample = z.union([
  z.strictObject({ item: itemId, note: nonEmpty.optional() }),
  z.strictObject({ form: nonEmpty, reading: nonEmpty, note: nonEmpty.optional() }),
]);
export type RuleExampleContent = z.infer<typeof ruleExample>;

const finals = z.array(nonEmpty).min(1);

/**
 * Members found by the build in imported data (specs.md S17): nobody types readings by hand.
 * kanji – `hanVietFinal` + `onFinal`: a Hán Việt reading ends with one of `hanVietFinal` and an
 * On reading with one of `onFinal`; kanji whose Hán Việt all end that way but with no such On
 * reading become exceptions. `component`: a KRADFILE component, as KRADFILE writes it (氵 = 汁).
 * vocab – `pos`: a JMdict part of speech; `tag`: a JMdict tag on the word's form or reading
 * (gikun, ateji); `katakana`: written in katakana only; `kango`: written in kanji only, at least
 * two; `readingHas`: the reading contains one of these. Criteria of one kind must all hold.
 */
const ruleMatch = z
  .strictObject({
    kanji: z
      .strictObject({
        hanVietFinal: finals.optional(),
        onFinal: finals.optional(),
        component: nonEmpty.optional(),
      })
      .refine((k) => (k.hanVietFinal === undefined) === (k.onFinal === undefined), {
        message: 'hanVietFinal and onFinal go together',
      })
      .refine((k) => k.hanVietFinal !== undefined || k.component !== undefined, {
        message: 'needs hanVietFinal + onFinal or component',
      })
      .optional(),
    vocab: z
      .strictObject({
        pos: finals.optional(),
        tag: finals.optional(),
        katakana: z.literal(true).optional(),
        kango: z.literal(true).optional(),
        readingHas: finals.optional(),
      })
      .refine((v) => Object.keys(v).length > 0, { message: 'needs at least one criterion' })
      .optional(),
  })
  .refine((m) => m.kanji !== undefined || m.vocab !== undefined, {
    message: 'needs kanji or vocab',
  });
export type RuleMatchContent = z.infer<typeof ruleMatch>;

export const ruleSchema = z.strictObject({
  id: ruleId,
  ruleType: z.enum(RULE_TYPES),
  jlptLevel: nullableJlptLevel,
  tracks,
  register,
  title: nonEmpty,
  explanationVi: nonEmpty,
  /** phonetic-component / semantic-radical rules point at the shared component. */
  component: z.union([radicalId, kanjiId]).optional(),
  examples: z.array(ruleExample).min(1),
  exceptions: z.array(ruleExample),
  match: ruleMatch.optional(),
  question: z
    .strictObject({
      promptVi: nonEmpty,
      input: answerInput,
      accepted: z.array(nonEmpty).min(1),
    })
    .optional(),
  ...optionalItemMeta,
  ...authored,
});
export type RuleContent = z.infer<typeof ruleSchema>;

// --- grammar (+ cloze questions) ---------------------------------------------------------------

const nearMiss = z.strictObject({ answer: nonEmpty, hint: nonEmpty });

export const grammarSchema = z
  .strictObject({
    id: grammarId,
    jlptLevel,
    syllabusOrder: z.number().int().positive(),
    tracks,
    register,
    pattern: nonEmpty,
    structure: nonEmpty,
    explanationVi: nonEmpty,
    confusableWith: z.array(grammarId).optional(),
    requires: z.array(itemId).optional(),
    rules: z.array(ruleId).optional(),
    examples: z.array(jaExample).min(1),
    questions: z.array(
      z.strictObject({
        id: z.string(),
        sentence: nonEmpty,
        vi: nonEmpty,
        accepted: z.array(nonEmpty).min(1),
        nearMiss: z.array(nearMiss).optional(),
        /** Enables the grammar-contrast card (specs.md S5). */
        contrastWith: grammarId.optional(),
        register: register.optional(),
        ...authored,
      }),
    ),
    ...optionalItemMeta,
    ...authored,
  })
  .superRefine((grammar, ctx) => {
    const idSchema = questionIdFor(grammar.id);
    grammar.questions.forEach((q, i) => {
      if (!idSchema.safeParse(q.id).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['questions', i, 'id'],
          message: `must be "${grammar.id}#q<n>"`,
        });
      }
    });
  });
export type GrammarContent = z.infer<typeof grammarSchema>;

// --- phrase ------------------------------------------------------------------------------------

export const phraseSchema = z.strictObject({
  id: phraseId,
  tracks,
  jlptLevel: nullableJlptLevel,
  register,
  situation: nonEmpty,
  ja: nonEmpty,
  vi: nonEmpty,
  /** Natural variants in the same register, accepted by phrase-recall (specs.md S4.4). */
  accepted: z.array(nonEmpty).optional(),
  altRegisters: z.array(z.strictObject({ register, ja: nonEmpty })).optional(),
  rules: z.array(ruleId).optional(),
  requires: z.array(itemId).optional(),
  ...optionalItemMeta,
  ...authored,
});
export type PhraseContent = z.infer<typeof phraseSchema>;

// --- culture (business.md §7.1) ----------------------------------------------------------------

export const cultureSchema = z
  .strictObject({
    id: cultureId,
    topic: nonEmpty,
    tracks,
    jlptLevel: nullableJlptLevel.optional(),
    register: register.optional(),
    title: nonEmpty,
    titleJa: nonEmpty.optional(),
    storyVi: nonEmpty,
    outcomeVi: nonEmpty.optional(),
    lessonVi: nonEmpty,
    phrases: z.array(jaExample).min(1),
    phraseIds: z.array(phraseId).optional(),
    dos: z.array(nonEmpty),
    donts: z.array(nonEmpty),
    quiz: z.strictObject({
      situationVi: nonEmpty,
      choices: z.array(nonEmpty).min(2).max(4),
      /** 1-based index into choices. */
      answer: z.number().int().min(1),
      explanationVi: nonEmpty,
    }),
    /** CLAUDE.md: stories from real experience must be fully anonymised before entering content/. */
    anonymized: z.literal(true, 'culture stories must be anonymized: true'),
    ...optionalItemMeta,
    ...authored,
  })
  .superRefine((c, ctx) => {
    if (c.quiz.answer > c.quiz.choices.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['quiz', 'answer'],
        message: 'answer is past the last choice',
      });
    }
  });
export type CultureContent = z.infer<typeof cultureSchema>;

// --- template ----------------------------------------------------------------------------------

export const templateSchema = z.strictObject({
  id: templateId,
  docType: nonEmpty,
  tracks,
  jlptLevel: nullableJlptLevel.optional(),
  register,
  titleVi: nonEmpty,
  structure: z.array(z.strictObject({ key: nonEmpty, ja: nonEmpty, required: z.boolean() })).min(1),
  phrases: z.array(z.strictObject({ ja: nonEmpty, vi: nonEmpty })),
  phraseIds: z.array(phraseId).optional(),
  exampleJa: nonEmpty.optional(),
  checklist: z.array(nonEmpty).min(1),
  ...optionalItemMeta,
  ...authored,
});
export type TemplateContent = z.infer<typeof templateSchema>;

// --- passage (reading / multi-speaker dialogue) ------------------------------------------------

const choiceQuestion = z.strictObject({
  id: z.string(),
  promptJa: nonEmpty,
  choices: z.array(nonEmpty).min(2).max(4),
  answer: z.number().int().min(1),
});

const passageBase = {
  id: passageId,
  jlptLevel: nullableJlptLevel,
  tracks,
  register,
  questions: z.array(choiceQuestion).min(1),
  ...optionalItemMeta,
  ...authored,
};

export const passageSchema = z
  .discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('reading'), ja: nonEmpty, vi: nonEmpty, ...passageBase }),
    z.strictObject({
      kind: z.literal('dialogue'),
      speakers: z
        .array(z.strictObject({ id: nonEmpty, name: nonEmpty, voice: nonEmpty.optional() }))
        .min(2),
      lines: z.array(z.strictObject({ speaker: nonEmpty, ja: nonEmpty })).min(1),
      /** Summary in Vietnamese (optional for dialogues). */
      vi: nonEmpty.optional(),
      ...passageBase,
    }),
  ])
  .superRefine((p, ctx) => {
    const idSchema = questionIdFor(p.id);
    p.questions.forEach((q, i) => {
      if (!idSchema.safeParse(q.id).success) {
        ctx.addIssue({
          code: 'custom',
          path: ['questions', i, 'id'],
          message: `must be "${p.id}#q<n>"`,
        });
      }
      if (q.answer > q.choices.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['questions', i, 'answer'],
          message: 'answer is past the last choice',
        });
      }
    });
    if (p.kind === 'dialogue') {
      const speakerIds = new Set(p.speakers.map((s) => s.id));
      p.lines.forEach((line, i) => {
        if (!speakerIds.has(line.speaker)) {
          ctx.addIssue({
            code: 'custom',
            path: ['lines', i, 'speaker'],
            message: `unknown speaker "${line.speaker}"`,
          });
        }
      });
    }
  });
export type PassageContent = z.infer<typeof passageSchema>;

// --- writing exercise (specs.md S16 phần 2) ---------------------------------------------------

/**
 * Authored writing exercises (Việt → Nhật ones come from Tatoeba at build time):
 * - register: rewrite `sourceJa` in the target `register`; `modelAnswers` ≥ 1.
 * - translate-ja (S18 G3): translate `sourceJa` (may span lines) into Vietnamese; `modelAnswers` ≥ 1
 *   (Vietnamese); `terms` = key terms that must be translated right.
 * - email: write an email for the situation in `promptVi`; `checklist` = what it must say;
 *   `modelAnswers` optional (none → the exercise needs AI, S7.1).
 * - roleplay: a typed conversation; AI plays `roleplay.aiRole` and opens with `opening`;
 *   `turns[].modelJa` = a model reply for Long's n-th turn (self-grading when AI is off).
 * - present (S21 level 3): speak for 1–2 minutes from the situation in `promptVi` and the `facts`;
 *   `checklist` = what a good talk does; `modelAnswers` ≥ 1 = a model talk.
 */
export const exerciseSchema = z
  .strictObject({
    id: exerciseId,
    kind: z.enum(['translate-ja', 'register', 'email', 'roleplay', 'present']),
    jlptLevel: nullableJlptLevel,
    tracks,
    /** Target register: what Long's answer should be written in. */
    register,
    title: nonEmpty,
    promptVi: nonEmpty,
    sourceJa: nonEmpty.optional(),
    modelAnswers: z.array(nonEmpty).optional(),
    checklist: z.array(nonEmpty).optional(),
    terms: z.array(z.strictObject({ ja: nonEmpty, vi: nonEmpty })).optional(),
    facts: z.array(nonEmpty).max(8).optional(),
    roleplay: z
      .strictObject({
        aiRole: nonEmpty,
        userRole: nonEmpty,
        goalVi: nonEmpty,
        opening: nonEmpty,
        turns: z
          .array(z.strictObject({ modelJa: nonEmpty, hintVi: nonEmpty.optional() }))
          .min(1)
          .max(8),
      })
      .optional(),
    ...optionalItemMeta,
    ...authored,
  })
  .superRefine((x, ctx) => {
    const need = (ok: boolean, path: string, message: string) => {
      if (!ok) ctx.addIssue({ code: 'custom', path: [path], message });
    };
    const withSource = x.kind === 'register' || x.kind === 'translate-ja';
    need(withSource || x.sourceJa === undefined, 'sourceJa', 'only for register / translate-ja');
    need(!withSource || x.sourceJa !== undefined, 'sourceJa', `required for ${x.kind}`);
    need(
      !(withSource || x.kind === 'present') || (x.modelAnswers?.length ?? 0) > 0,
      'modelAnswers',
      `${x.kind} needs at least one model answer`,
    );
    need(x.kind === 'translate-ja' || x.terms === undefined, 'terms', 'only for kind translate-ja');
    const withChecklist = x.kind === 'email' || x.kind === 'present';
    need(withChecklist || x.checklist === undefined, 'checklist', 'only for email / present');
    need(!withChecklist || (x.checklist?.length ?? 0) > 0, 'checklist', `required for ${x.kind}`);
    need(x.kind === 'present' || x.facts === undefined, 'facts', 'only for kind present');
    need(x.kind !== 'present' || (x.facts?.length ?? 0) > 0, 'facts', 'required for present');
    need(x.kind === 'roleplay' || x.roleplay === undefined, 'roleplay', 'only for kind roleplay');
    need(x.kind !== 'roleplay' || x.roleplay !== undefined, 'roleplay', 'required for roleplay');
    need(
      x.kind !== 'roleplay' || x.modelAnswers === undefined,
      'modelAnswers',
      'use roleplay.turns',
    );
  });
export type ExerciseContent = z.infer<typeof exerciseSchema>;

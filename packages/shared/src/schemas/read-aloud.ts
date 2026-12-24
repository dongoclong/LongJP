/**
 * /api/read-aloud – Đọc to & trình bày (business.md §9.2, specs.md S21).
 * Level 1: read a text aloud; the server compares the recognized words with it by sound.
 * Level 2: read silently against the clock, then retell it to a client (Japanese) or the team
 * (Vietnamese). Level 3: present a situation from facts. Levels 2–3 are ticked off a checklist, by
 * the AI or by Long himself. Audio never leaves Long's own server (S11).
 */
import { z } from 'zod';
import { JLPT_LEVELS, REGISTERS } from '../constants';
import { spokenReviewSchema } from './ai';
import { AI_NOTICES } from './writing';

export const READ_ALOUD_LEVELS = [1, 2, 3] as const;
export type ReadAloudLevel = (typeof READ_ALOUD_LEVELS)[number];

/** Whom Long explains the text to (level 2): the client in Japanese, the team in Vietnamese. */
export const READ_ALOUD_AUDIENCES = ['client', 'team'] as const;
export type ReadAloudAudience = (typeof READ_ALOUD_AUDIENCES)[number];

/** Level 2 checklist (the level 3 one comes with each situation in content/). */
export const RETELL_CHECKS = ['points', 'facts', 'register'] as const;
export type RetellCheck = (typeof RETELL_CHECKS)[number];

/** The model voice at 1.0x until its real length was measured. */
export const MODEL_CHARS_PER_MINUTE = 300;
/** A silence this long inside a reading counts as a long pause. */
export const LONG_PAUSE_MS = 2000;
/** Nothing heard for this long → stop recording (S7.2). */
export const SILENCE_STOP_MS = 8000;
/** A sentence read below this share is proposed for the review queue. */
export const SENTENCE_OK_SHARE = 0.8;
export const PREP_SECONDS = 60;
/** Level 3: a sensible length. Only a remark, never a lower score. */
export const PRESENT_SECONDS = { min: 45, max: 150 } as const;
/** Levels 2–3 stop recording by themselves after this. */
export const SPEAK_MAX_SECONDS = 180;
/** Results in the trend of a level, and earlier attempts shown for one text. */
export const READ_ALOUD_TREND = 10;
export const READ_ALOUD_HISTORY = 5;

/** Attempts per text whose recording is kept; 0 = never store a recording. */
export const RECORDINGS_KEPT = { default: 3, min: 0, max: 10 } as const;
/** One uploaded part (a sentence, or a talk of at most three minutes). */
export const RECORDING_MAX_BYTES = 8 * 1024 * 1024;
export const RECORDING_MAX_PARTS = 80;

/** Seconds to read a text silently before retelling it (level 2). */
export const retellReadSeconds = (chars: number): number =>
  Math.min(300, Math.max(60, Math.round((chars / 200) * 60)));

/** Letters that are read out: no spaces, punctuation or symbols. */
export const spokenLength = (ja: string): number => (ja.match(/[\p{L}\p{N}ー]/gu) ?? []).length;

const SENTENCE_END = /[^。！？!?]*[。！？!?]+[」』）)]*|[^。！？!?]+$/gu;

/** Lines of a text, each split into the sentences that are read one by one. */
export function splitSentences(ja: string): string[][] {
  return ja
    .split(/\r?\n/)
    .map((line) =>
      (line.match(SENTENCE_END) ?? []).map((s) => s.trim()).filter((s) => spokenLength(s) > 0),
    )
    .filter((line) => line.length > 0);
}

const share = z.number().min(0).max(1);

const textSummary = z.object({
  id: z.string(),
  title: z.string(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  register: z.enum(REGISTERS),
  /** Letters read out (levels 1–2); 0 for a situation. */
  chars: z.number().int(),
  /** The latest scored attempt at this level. */
  last: z.object({ share, at: z.string() }).nullable(),
});
export type ReadAloudTextSummary = z.infer<typeof textSummary>;

export const readAloudOverviewSchema = z.object({
  mode: z.enum(['ai', 'self']),
  aiNotice: z.enum(AI_NOTICES).nullable(),
  levels: z.array(
    z.object({
      level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      texts: z.array(textSummary),
      /** Latest scored attempts of the level, oldest first. */
      trend: z.array(z.object({ id: z.number().int(), title: z.string(), share, at: z.string() })),
    }),
  ),
});
export type ReadAloudOverview = z.infer<typeof readAloudOverviewSchema>;

/** A piece of a sentence with its machine reading (null: kana, numbers, symbols, unknown). */
const token = z.object({ text: z.string(), reading: z.string().nullable() });
export type ReadAloudToken = z.infer<typeof token>;

const historyEntry = z.object({
  id: z.number().int(),
  at: z.string(),
  share: share.nullable(),
  speed: z.number().nullable(),
  /** Stored parts of the recording, in order (empty when none is kept). */
  parts: z.array(z.number().int()),
});
export type ReadAloudHistoryEntry = z.infer<typeof historyEntry>;

export const readAloudTextQuerySchema = z.object({
  id: z.string().min(1),
  level: z.coerce.number().pipe(z.union([z.literal(1), z.literal(2), z.literal(3)])),
});

export const readAloudTextSchema = z.object({
  id: z.string(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: z.string(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  register: z.enum(REGISTERS),
  chars: z.number().int(),
  /** Levels 1–2: lines → sentences. */
  lines: z.array(z.array(z.object({ ja: z.string(), tokens: z.array(token) }))),
  /** Level 3. */
  promptVi: z.string().nullable(),
  facts: z.array(z.string()),
  /** Level 2: keys of RETELL_CHECKS; level 3: Vietnamese sentences. */
  checklist: z.array(z.string()),
  /** Levels 2–3: silent reading / preparation time. */
  prepSeconds: z.number().int().nullable(),
  history: z.array(historyEntry),
});
export type ReadAloudText = z.infer<typeof readAloudTextSchema>;

export const readAloudAttemptRequestSchema = z
  .object({
    textId: z.string().min(1),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    audience: z.enum(READ_ALOUD_AUDIENCES).optional(),
    /** Recognized (and, at levels 2–3, corrected) text; empty when nothing was recognized. */
    transcript: z.string().max(6000),
    /** Speaking time without the silence before and after; null when nothing was recorded. */
    durationMs: z.number().int().positive().max(3_600_000).nullable(),
    /** The model voice at 1.0x, when Long listened to it (level 1). */
    modelMs: z.number().int().positive().max(3_600_000).nullable().optional(),
    longPauses: z.number().int().min(0).max(1000).nullable().optional(),
  })
  .strict()
  .refine((r) => r.level !== 2 || r.audience !== undefined, {
    path: ['audience'],
    message: 'audience is required at level 2',
  });
export type ReadAloudAttemptRequest = z.infer<typeof readAloudAttemptRequestSchema>;

const markedToken = token.extend({
  /** false: heard as something else; null: not graded (punctuation, Latin letters). */
  ok: z.boolean().nullable(),
});

const proposal = z.object({
  index: z.number().int(),
  /** What was heard / said. */
  recorded: z.string(),
  correct: z.string(),
  aiSuggested: z.boolean(),
  added: z.boolean(),
});
export type ReadAloudProposal = z.infer<typeof proposal>;

export const readAloudAttemptSchema = z.object({
  id: z.number().int(),
  textId: z.string(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  audience: z.enum(READ_ALOUD_AUDIENCES).nullable(),
  transcript: z.string(),
  /** Level 1: share of the text heard right; levels 2–3: share of the checklist. */
  share: share.nullable(),
  /** 1 = as fast as the model voice, 0.5 = half as fast. */
  speed: z.number().nullable(),
  longPauses: z.number().int().nullable(),
  durationMs: z.number().int().nullable(),
  /** Level 1 with a transcript: the sentences with the words heard wrong. */
  sentences: z.array(
    z.object({
      ja: z.string(),
      tokens: z.array(markedToken),
      heard: z.string(),
      share: share.nullable(),
    }),
  ),
  /** Levels 2–3: self = waiting for Long's own ticks. */
  status: z.enum(['self', 'done']),
  aiNotice: z.enum(AI_NOTICES).nullable(),
  checklist: z.array(z.object({ text: z.string(), ok: z.boolean().nullable() })),
  review: spokenReviewSchema.nullable(),
  /** Model answers: Japanese, or Vietnamese when retelling to the team. */
  models: z.array(z.string()),
  proposals: z.array(proposal),
});
export type ReadAloudAttempt = z.infer<typeof readAloudAttemptSchema>;

export const readAloudSelfGradeRequestSchema = z
  .object({ ok: z.array(z.boolean()).min(1).max(20) })
  .strict();

export const readAloudPhraseRequestSchema = z
  .object({
    index: z.number().int().min(0),
    correct: z.string().trim().min(1).max(500),
  })
  .strict();
export type ReadAloudPhraseRequest = z.infer<typeof readAloudPhraseRequestSchema>;

export const recordingsInfoSchema = z.object({
  /** Attempts with a stored recording and their size on disk. */
  attempts: z.number().int(),
  bytes: z.number().int(),
  kept: z.number().int(),
});
export type RecordingsInfo = z.infer<typeof recordingsInfoSchema>;

export const recordingsKeptRequestSchema = z
  .object({ kept: z.number().int().min(RECORDINGS_KEPT.min).max(RECORDINGS_KEPT.max) })
  .strict();

/**
 * Read-aloud (business.md §9.2, specs.md S21): reading a text aloud, retelling it, presenting a
 * situation. No FSRS card and no streak day, like Shadowing; every attempt is kept for the trend.
 * Texts come from reviewed content/ only (S8.2, S11).
 */
import { randomUUID } from 'node:crypto';
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type AiNotice,
  JLPT_LEVELS,
  type JlptLevel,
  MODEL_CHARS_PER_MINUTE,
  PREP_SECONDS,
  READ_ALOUD_HISTORY,
  READ_ALOUD_LEVELS,
  READ_ALOUD_TREND,
  RETELL_CHECKS,
  type ReadAloudAttempt,
  type ReadAloudAttemptRequest,
  type ReadAloudAudience,
  type ReadAloudHistoryEntry,
  type ReadAloudLevel,
  type ReadAloudOverview,
  type ReadAloudPhraseRequest,
  type ReadAloudProposal,
  type ReadAloudText,
  type Register,
  type RetellCheck,
  retellReadSeconds,
  SENTENCE_OK_SHARE,
  type SpokenReview,
  splitSentences,
  spokenLength,
} from '@nihongo/shared';
import { and, desc, eq, isNotNull, notLike } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import type { SpokenTask } from '../providers/ai/provider';
import { fromContent, fromLearnerAnswer } from '../providers/ai/safe-text';
import { getTokenizer } from '../providers/tokenizer';
import { aiState, callAi, type PracticeAi } from './ai-call';
import { registerPersonalPhrase } from './personal';
import { matchReading, readingTokens } from './read-aloud-match';
import { reviewedPassages } from './reading';
import { recordingParts } from './recordings';

const t = userSchema.readAloudAttempts;
type AttemptRow = typeof t.$inferSelect;

/** What `ai_review_json` holds besides the scored columns. */
interface Details {
  audience?: ReadAloudAudience;
  durationMs?: number | null;
  longPauses?: number | null;
  /** Levels 2–3: which checklist points were covered. */
  ok?: boolean[];
  review?: SpokenReview;
}

interface Source {
  id: string;
  title: string;
  jlptLevel: JlptLevel | null;
  register: Register;
  /** Levels 1–2. */
  ja: string | null;
  /** Retelling to the team: the Vietnamese translation or summary. */
  modelsVi: string[];
  /** Level 3. */
  promptVi: string | null;
  facts: string[];
  checklist: string[];
  modelsJa: string[];
}

/** S21 level 2, in English for the prompt; Long sees the labels of the web app. */
const RETELL_CHECK_EN: Record<RetellCheck, string> = {
  points: 'covers every main point of the document',
  facts: 'no wrong number, date, deadline or name',
  register: 'speaks in a way that fits the listener',
};

const TITLE_CHARS = 26;
/** A passage has no title of its own: its subject line, or the start of its first line. */
function titleOf(ja: string): string {
  const first = (ja.split('\n').find((l) => l.trim()) ?? '').trim().replace(/^件名[：:]\s*/, '');
  const chars = [...first];
  return chars.length > TITLE_CHARS ? `${chars.slice(0, TITLE_CHARS).join('')}…` : first;
}

const levelRank = (level: JlptLevel | null) =>
  level ? JLPT_LEVELS.indexOf(level) : JLPT_LEVELS.length;

/** Work documents (translation exercises written for this app) first, then reading passages. */
function documents(ctx: ServiceContext): Source[] {
  const x = contentSchema.exercises;
  const base = { promptVi: null, facts: [], checklist: [], modelsJa: [] };
  const exercises = ctx.content
    .select()
    .from(x)
    .where(and(eq(x.reviewed, true), eq(x.kind, 'translate-ja'), notLike(x.source, 'tatoeba:%')))
    .orderBy(x.sortKey)
    .all()
    .map((e) => ({
      ...base,
      id: e.id,
      title: e.title ?? titleOf(e.sourceJa ?? ''),
      jlptLevel: e.jlptLevel,
      register: e.register,
      ja: e.sourceJa ?? '',
      modelsVi: e.modelAnswers,
    }));
  const passages = reviewedPassages(ctx).map((p) => ({
    ...base,
    id: p.id,
    title: titleOf(p.ja),
    jlptLevel: p.jlptLevel,
    register: p.register,
    ja: p.ja,
    modelsVi: p.vi ? [p.vi] : [],
  }));
  return [...exercises, ...passages].sort(
    (a, b) => levelRank(a.jlptLevel) - levelRank(b.jlptLevel),
  );
}

function situations(ctx: ServiceContext): Source[] {
  const x = contentSchema.exercises;
  return ctx.content
    .select()
    .from(x)
    .where(and(eq(x.reviewed, true), eq(x.kind, 'present')))
    .orderBy(x.sortKey)
    .all()
    .map((e) => {
      const data = e.data as { facts?: string[]; checklist?: string[] } | null;
      return {
        id: e.id,
        title: e.title ?? e.promptVi,
        jlptLevel: e.jlptLevel,
        register: e.register,
        ja: null,
        modelsVi: [],
        promptVi: e.promptVi,
        facts: data?.facts ?? [],
        checklist: data?.checklist ?? [],
        modelsJa: e.modelAnswers,
      };
    });
}

const sourcesOf = (ctx: ServiceContext, level: ReadAloudLevel) =>
  level === 3 ? situations(ctx) : documents(ctx);

function getSource(ctx: ServiceContext, level: ReadAloudLevel, id: string): Source {
  const found = sourcesOf(ctx, level).find((s) => s.id === id);
  if (!found) throw new AppError(404, 'TEXT_NOT_FOUND', `No text ${id} at level ${level}`);
  return found;
}

const details = (row: AttemptRow) => (row.aiReviewJson ?? {}) as Details;

// ---------- overview / one text ----------

export function readAloudOverview(ctx: ServiceContext, ai: PracticeAi): ReadAloudOverview {
  const { mode, notice } = aiState(ctx, ai);
  const docs = documents(ctx);
  const talks = situations(ctx);
  return {
    mode,
    aiNotice: notice,
    levels: READ_ALOUD_LEVELS.map((level) => {
      const sources = level === 3 ? talks : docs;
      const titles = new Map(sources.map((s) => [s.id, s.title]));
      // newest first, so the first row of a text is its latest result
      const scored = ctx.user
        .select()
        .from(t)
        .where(and(eq(t.level, level), isNotNull(t.matchRatio)))
        .orderBy(desc(t.id))
        .all();
      const last = new Map<string, { share: number; at: string }>();
      for (const row of scored) {
        if (!last.has(row.passageId)) {
          last.set(row.passageId, { share: row.matchRatio ?? 0, at: row.createdAt });
        }
      }
      return {
        level,
        texts: sources.map((s) => ({
          id: s.id,
          title: s.title,
          jlptLevel: s.jlptLevel,
          register: s.register,
          chars: s.ja ? spokenLength(s.ja) : 0,
          last: last.get(s.id) ?? null,
        })),
        trend: scored
          .slice(0, READ_ALOUD_TREND)
          .reverse()
          .map((row) => ({
            id: row.id,
            title: titles.get(row.passageId) ?? row.passageId,
            share: row.matchRatio ?? 0,
            at: row.createdAt,
          })),
      };
    }),
  };
}

function history(
  ctx: ServiceContext,
  level: ReadAloudLevel,
  textId: string,
): ReadAloudHistoryEntry[] {
  return ctx.user
    .select()
    .from(t)
    .where(and(eq(t.level, level), eq(t.passageId, textId)))
    .orderBy(desc(t.id))
    .limit(READ_ALOUD_HISTORY)
    .all()
    .map((row) => ({
      id: row.id,
      at: row.createdAt,
      share: row.matchRatio,
      speed: row.speedRatio,
      parts: row.recordingFile ? recordingParts(ctx, row.id) : [],
    }));
}

export async function readAloudText(
  ctx: ServiceContext,
  level: ReadAloudLevel,
  id: string,
): Promise<ReadAloudText> {
  const source = getSource(ctx, level, id);
  const tokenizer = source.ja === null ? null : await getTokenizer();
  const chars = source.ja ? spokenLength(source.ja) : 0;
  return {
    id: source.id,
    level,
    title: source.title,
    jlptLevel: source.jlptLevel,
    register: source.register,
    chars,
    lines: tokenizer
      ? splitSentences(source.ja ?? '').map((line) =>
          line.map((ja) => ({
            ja,
            tokens: readingTokens(ja, tokenizer).map(({ text, reading }) => ({ text, reading })),
          })),
        )
      : [],
    promptVi: source.promptVi,
    facts: source.facts,
    checklist: level === 1 ? [] : level === 2 ? [...RETELL_CHECKS] : source.checklist,
    prepSeconds: level === 1 ? null : level === 2 ? retellReadSeconds(chars) : PREP_SECONDS,
    history: history(ctx, level, id),
  };
}

// ---------- attempts ----------

function getAttempt(ctx: ServiceContext, id: number): AttemptRow & { level: ReadAloudLevel } {
  const row = ctx.user.select().from(t).where(eq(t.id, id)).get();
  if (!row) throw new AppError(404, 'ATTEMPT_NOT_FOUND', `No attempt ${id}`);
  return row as AttemptRow & { level: ReadAloudLevel };
}

const levelMatch = async (source: Source, transcript: string) =>
  transcript.trim()
    ? matchReading(splitSentences(source.ja ?? '').flat(), transcript, await getTokenizer())
    : null;

const checklistOf = (source: Source, level: ReadAloudLevel): string[] =>
  level === 2 ? [...RETELL_CHECKS] : source.checklist;

const shareOf = (ok: boolean[]) => ok.filter(Boolean).length / ok.length;

/** S13: which of the proposed sentences are in the review queue already. */
function addedIndexes(ctx: ServiceContext, attemptId: number): Set<unknown> {
  const u = userSchema.userItems;
  return new Set(
    ctx.user
      .select()
      .from(u)
      .where(eq(u.origin, 'read-aloud'))
      .all()
      .filter((row) => row.data.attemptId === attemptId)
      .map((row) => row.data.index),
  );
}

async function view(
  ctx: ServiceContext,
  row: AttemptRow & { level: ReadAloudLevel },
  aiNotice: AiNotice | null = null,
): Promise<ReadAloudAttempt> {
  const source = getSource(ctx, row.level, row.passageId);
  const d = details(row);
  const transcript = row.transcript ?? '';
  const match = row.level === 1 ? await levelMatch(source, transcript) : null;
  const sentences = match
    ? splitSentences(source.ja ?? '')
        .flat()
        .map((ja, i) => ({ ja, ...(match.sentences[i] as (typeof match.sentences)[number]) }))
    : [];
  const added = addedIndexes(ctx, row.id);
  const weak = sentences.flatMap((s, index) =>
    s.share !== null && s.share < SENTENCE_OK_SHARE
      ? [{ index, recorded: s.heard, correct: s.ja, aiSuggested: false }]
      : [],
  );
  const better = (d.review?.better ?? []).map((b, index) => ({
    index,
    recorded: b.original,
    correct: b.suggestion_ja,
    aiSuggested: true,
  }));
  const proposals: ReadAloudProposal[] = [...weak, ...better].map((p) => ({
    ...p,
    added: added.has(p.index),
  }));
  const graded = row.level === 1 || row.matchRatio !== null;
  return {
    id: row.id,
    textId: row.passageId,
    level: row.level,
    audience: d.audience ?? null,
    transcript,
    share: row.matchRatio,
    speed: row.speedRatio,
    longPauses: d.longPauses ?? null,
    durationMs: d.durationMs ?? null,
    sentences,
    status: graded ? 'done' : 'self',
    aiNotice,
    checklist:
      row.level === 1
        ? []
        : checklistOf(source, row.level).map((text, i) => ({ text, ok: d.ok?.[i] ?? null })),
    review: d.review ?? null,
    models:
      row.level === 3
        ? source.modelsJa
        : row.level === 2
          ? d.audience === 'team'
            ? source.modelsVi
            : [source.ja ?? '']
          : [],
    proposals,
  };
}

function spokenTask(source: Source, level: 2 | 3, audience: ReadAloudAudience | null): SpokenTask {
  const team = audience === 'team';
  return {
    kind: level === 2 ? 'retell' : 'present',
    language: team ? 'vi' : 'ja',
    // a mail is written; explaining it to the client is spoken business Japanese
    register: level === 2 ? 'business-spoken' : source.register,
    promptVi: source.promptVi ? fromContent(source.promptVi) : null,
    sourceJa: source.ja ? fromContent(source.ja) : null,
    facts: source.facts.map(fromContent),
    checklist: (level === 2 ? RETELL_CHECKS.map((c) => RETELL_CHECK_EN[c]) : source.checklist).map(
      fromContent,
    ),
    modelAnswers: (level === 3 ? source.modelsJa : team ? source.modelsVi : []).map(fromContent),
  };
}

export async function submitReadAloud(
  ctx: ServiceContext,
  ai: PracticeAi,
  req: ReadAloudAttemptRequest,
): Promise<ReadAloudAttempt> {
  const source = getSource(ctx, req.level, req.textId);
  const transcript = req.transcript.trim();
  const match = req.level === 1 ? await levelMatch(source, transcript) : null;
  const modelMs =
    req.modelMs ?? (spokenLength(source.ja ?? '') / MODEL_CHARS_PER_MINUTE) * 60 * 1000;
  const speed = req.level === 1 && req.durationMs ? modelMs / req.durationMs : null;
  const d: Details = {
    ...(req.level === 2 && req.audience && { audience: req.audience }),
    durationMs: req.durationMs,
    longPauses: req.longPauses ?? null,
  };
  // saved before any AI call (S7.1)
  const created = ctx.user
    .insert(t)
    .values({
      passageId: source.id,
      level: req.level,
      transcript,
      matchRatio: match?.share ?? null,
      speedRatio: speed,
      aiReviewJson: d as Record<string, unknown>,
      createdAt: ctx.now().toISOString(),
    })
    .returning()
    .get() as AttemptRow & { level: ReadAloudLevel };
  if (req.level === 1) return view(ctx, created);

  const checks = checklistOf(source, req.level).length;
  // nothing recognized or typed: Long listens to himself and ticks the list
  if (!transcript) return view(ctx, created);
  const r = await callAi(ctx, ai, (p) =>
    p.reviewSpoken(
      spokenTask(source, req.level as 2 | 3, d.audience ?? null),
      fromLearnerAnswer(transcript),
    ),
  );
  if ('notice' in r) return view(ctx, created, r.notice);
  // a review that skips checklist points cannot be scored: Long ticks the list himself (S7.1)
  if (r.result.points.length !== checks) return view(ctx, created, 'error');
  const review: SpokenReview = d.audience === 'team' ? { ...r.result, better: [] } : r.result;
  return view(ctx, grade(ctx, created.id, { ...d, ok: review.points.map((p) => p.ok), review }));
}

function grade(ctx: ServiceContext, id: number, d: Details & { ok: boolean[] }) {
  ctx.user
    .update(t)
    .set({ matchRatio: shareOf(d.ok), aiReviewJson: d as unknown as Record<string, unknown> })
    .where(eq(t.id, id))
    .run();
  return getAttempt(ctx, id);
}

/** Levels 2–3 without the AI: Long ticks the points he covered after seeing the model answer. */
export function selfGradeReadAloud(
  ctx: ServiceContext,
  id: number,
  ok: boolean[],
): Promise<ReadAloudAttempt> {
  const row = getAttempt(ctx, id);
  if (row.level === 1 || row.matchRatio !== null) {
    throw new AppError(409, 'NOT_SELF_GRADED', 'This attempt is not waiting for a self-grade');
  }
  const source = getSource(ctx, row.level, row.passageId);
  if (ok.length !== checklistOf(source, row.level).length) {
    throw new AppError(400, 'VALIDATION_ERROR', 'One tick per checklist point');
  }
  return view(ctx, grade(ctx, id, { ...details(row), ok }));
}

/** "Thêm vào hàng ôn" (S13): one proposed sentence, as Long corrected it. Each one once. */
export async function addReadAloudPhrase(
  ctx: ServiceContext,
  id: number,
  req: ReadAloudPhraseRequest,
): Promise<{ itemId: string }> {
  const row = getAttempt(ctx, id);
  const source = getSource(ctx, row.level, row.passageId);
  const proposal = (await view(ctx, row)).proposals.find((p) => p.index === req.index);
  if (!proposal) throw new AppError(404, 'SUGGESTION_NOT_FOUND', `No suggestion ${req.index}`);
  if (proposal.added) throw new AppError(409, 'ALREADY_ADDED', 'This sentence is already added');
  const itemId = `u:${randomUUID()}`;
  ctx.user
    .insert(userSchema.userItems)
    .values({
      itemId,
      origin: 'read-aloud',
      data: {
        attemptId: id,
        index: req.index,
        situation: source.promptVi ?? `Đọc to: ${source.title}`,
        recorded: proposal.recorded,
        correct: req.correct,
        aiSuggested: proposal.aiSuggested,
      },
      createdAt: ctx.now().toISOString(),
    })
    .run();
  registerPersonalPhrase(ctx, itemId);
  return { itemId };
}

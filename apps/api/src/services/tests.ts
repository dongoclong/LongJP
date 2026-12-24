/**
 * Kanji test and end-of-session quiz – specs.md S10.1, S10.2.
 * - Kanji test: due 3 study days after the last one (or after the first kanji was learned), needs
 *   ≥ 5 kanji; 25 questions max, 60% new kanji / 40% weak kanji; one question per kanji on a learned
 *   word containing it (alternating 漢字読み / 表記), else on the kanji alone; 12 minutes.
 * - Session quiz: words whose cards were made in the last 3 study days, ≤ 10 questions, ≥ 3 needed,
 *   one handed-in quiz per study day; no time limit.
 * - Hand-in: right answers change nothing; a wrong (or unanswered) answer makes the matching card
 *   due now unless it is already due (S10.1); no FSRS rating.
 * - Full mocks run part by part, each with its own clock (S19 "Chi tiết (h2)"): `tests.sections`
 *   says which part is running, `tests.deadline` is its end (null between two parts).
 */
import { userSchema } from '@nihongo/db';
import {
  type AnswerTestRequest,
  addStudyDays,
  EXAM_MOCK_INTERVAL_DAYS,
  EXAM_WINDOW_DAYS,
  type ExamSetting,
  estimateMockScore,
  isMockKind,
  type JlptLevel,
  MOCK_KINDS,
  MOCK_LEVELS,
  MOCK_REMINDER_LEARNED_RATIO,
  type MockKind,
  type MockLevel,
  type MockSectionState,
  type MocksResponse,
  mockMinutes,
  mockPlan,
  nextSection,
  runningSection,
  SESSION_QUIZ,
  type StudyDay,
  studyDaysBetween,
  TEST_QUESTION_TYPES,
  type TestHistory,
  type TestKind,
  type TestPaper,
  type TestQuestionType,
  type TestResponse,
  type TestResult,
  type TestScore,
  type TestSectionRequest,
  type TestsDueResponse,
  type TestTrend,
  TREND_POINTS,
} from '@nihongo/shared';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getGrammar, getKanji, getVocab, itemLabels } from './items';
import { buildMockPaper, mockShortages, type PaperQuestion } from './mock-tests';
import { deleteSetting, getSetting, setSetting } from './settings';
import { getCoverage } from './stats';
import { shuffle } from './test-distractors';
import {
  hasKanji,
  itemsWithSentence,
  kanjiLookalikes,
  kanjiQuestion,
  type StoredQuestion,
  vocabQuestion,
} from './test-questions';
import { getExam, kanjiTestParams, miniMockIntervalDays, quizMaxQuestions } from './test-settings';

const POSTPONE_KEY = 'kanjiTestPostponedTo';
const MOCK_POSTPONE_KEY = 'mockPostponedTo';
/** Answers a little after the deadline still count (network, a click at the last second). */
const DEADLINE_GRACE_MS = 10_000;

const t = userSchema.tests;
const a = userSchema.testAnswers;

// --- what can be tested ------------------------------------------------------------------------

interface LearnedItem {
  id: string;
  /** Earliest card of the item – "learned at" for selection. */
  firstCardAt: string;
}

/** Learned items of a type (status learning/learned) that still have an active card. */
function learnedItems(ctx: ServiceContext, type: 'kanji' | 'vocab'): LearnedItem[] {
  const ids = ctx.user
    .select({ id: userSchema.itemProgress.itemId })
    .from(userSchema.itemProgress)
    .where(inArray(userSchema.itemProgress.status, ['learning', 'learned']))
    .all()
    .map((r) => r.id)
    // personal Mining words stay out of tests (specs.md S8.3: not in a lower level's test)
    .filter(
      (id) =>
        ctx.index.items.get(id)?.type === type &&
        ctx.index.isLearnable(id) &&
        !ctx.index.isPersonal(id),
    );
  if (ids.length === 0) return [];
  const first = new Map<string, string>();
  for (const c of ctx.user
    .select({
      itemId: userSchema.cards.itemId,
      createdAt: userSchema.cards.createdAt,
      suspended: userSchema.cards.suspended,
    })
    .from(userSchema.cards)
    .where(inArray(userSchema.cards.itemId, ids))
    .all()) {
    if (c.suspended) continue;
    const prev = first.get(c.itemId);
    if (!prev || c.createdAt < prev) first.set(c.itemId, c.createdAt);
  }
  return [...first.entries()].map(([id, firstCardAt]) => ({ id, firstCardAt }));
}

const charOf = (kanjiId: string) => kanjiId.slice(2);

function lastFinished(ctx: ServiceContext, kind: TestKind, level?: MockLevel) {
  return ctx.user
    .select()
    .from(t)
    .where(
      and(eq(t.kind, kind), isNotNull(t.finishedAt), level ? eq(t.jlptLevel, level) : undefined),
    )
    .orderBy(desc(t.finishedAt))
    .limit(1)
    .get();
}

function openTest(ctx: ServiceContext, kind: TestKind, level?: MockLevel) {
  return ctx.user
    .select()
    .from(t)
    .where(and(eq(t.kind, kind), isNull(t.finishedAt), level ? eq(t.jlptLevel, level) : undefined))
    .orderBy(desc(t.id))
    .limit(1)
    .get();
}

/** Kanji for the next test: new since the last one first (60%), then the weakest (40%). */
function pickKanji(ctx: ServiceContext): string[] {
  const kanji = learnedItems(ctx, 'kanji');
  const since = lastFinished(ctx, 'kanji')?.finishedAt ?? '';
  const fresh = shuffle(
    kanji.filter((k) => k.firstCardAt > since).map((k) => k.id),
    ctx.random,
  );
  const freshSet = new Set(fresh);
  const weak = weakOrder(
    ctx,
    kanji.map((k) => k.id).filter((id) => !freshSet.has(id)),
  );

  const n = Math.min(kanjiTestParams(ctx).maxQuestions, kanji.length);
  let newTake = Math.min(fresh.length, Math.round(n * kanjiTestParams(ctx).newShare));
  const weakTake = Math.min(weak.length, n - newTake);
  newTake = Math.min(fresh.length, n - weakTake);
  return [...fresh.slice(0, newTake), ...weak.slice(0, weakTake)];
}

/** Wrong rate of the kanji's cards over 14 study days, then lowest stability first. */
function weakOrder(ctx: ServiceContext, ids: string[]): string[] {
  if (ids.length === 0) return [];
  const today = ctx.studyDay(ctx.now());
  const cards = ctx.user
    .select({
      id: userSchema.cards.id,
      itemId: userSchema.cards.itemId,
      stability: userSchema.cards.stability,
    })
    .from(userSchema.cards)
    .where(inArray(userSchema.cards.itemId, ids))
    .all();
  const itemOfCard = new Map(cards.map((c) => [c.id, c.itemId]));
  const stats = new Map(ids.map((id) => [id, { answers: 0, wrong: 0, stability: Infinity }]));
  for (const c of cards) {
    const s = stats.get(c.itemId);
    if (s) s.stability = Math.min(s.stability, c.stability);
  }
  const logs = userSchema.reviewLogs;
  for (const l of ctx.user
    .select({ cardId: logs.cardId, result: logs.result, overridden: logs.overridden })
    .from(logs)
    .where(
      and(
        inArray(logs.cardId, [...itemOfCard.keys()]),
        gte(logs.studyDay, addStudyDays(today, -(kanjiTestParams(ctx).weakWindowDays - 1))),
        inArray(logs.mode, ['lesson', 'review']),
      ),
    )
    .all()) {
    const s = stats.get(itemOfCard.get(l.cardId) ?? '');
    if (!s) continue;
    s.answers += 1;
    if (l.result !== 'correct' && !l.overridden) s.wrong += 1;
  }
  const rate = (id: string) => {
    const s = stats.get(id);
    return s && s.answers > 0 ? s.wrong / s.answers : 0;
  };
  return [...ids].sort(
    (x, y) => rate(y) - rate(x) || (stats.get(x)?.stability ?? 0) - (stats.get(y)?.stability ?? 0),
  );
}

const typeFor = (i: number): TestQuestionType => TEST_QUESTION_TYPES[i % 2] as TestQuestionType;
const other = (type: TestQuestionType): TestQuestionType =>
  type === '漢字読み' ? '表記' : '漢字読み';

function kanjiPaper(ctx: ServiceContext): PaperQuestion[] {
  const chosen = pickKanji(ctx);
  const words = learnedItems(ctx, 'vocab')
    .map((w) => ({ id: w.id, form: getVocab(ctx, w.id)?.form ?? '' }))
    .filter((w) => hasKanji(w.form));
  const withSentence = itemsWithSentence(
    ctx,
    words.map((w) => w.id),
  );
  const lookalikes = kanjiLookalikes(ctx);
  const used = new Set<string>();
  const paper: PaperQuestion[] = [];

  for (const kanjiId of chosen) {
    const type = typeFor(paper.length);
    const char = charOf(kanjiId);
    const candidates = shuffle(
      words.filter((w) => w.form.includes(char) && !used.has(w.id)),
      ctx.random,
    ).sort((x, y) => Number(withSentence.has(y.id)) - Number(withSentence.has(x.id)));
    let q: PaperQuestion | null = null;
    for (const w of candidates) {
      const built =
        vocabQuestion(ctx, w.id, type, lookalikes) ??
        vocabQuestion(ctx, w.id, other(type), lookalikes);
      if (built) {
        q = { itemId: w.id, question: built };
        used.add(w.id);
        break;
      }
    }
    if (!q) {
      const alone = kanjiQuestion(ctx, kanjiId, lookalikes);
      if (alone) q = { itemId: kanjiId, question: alone };
    }
    if (q) paper.push(q);
  }
  return paper;
}

/** Words whose cards were made in the last 3 study days, newest first. */
function recentWords(ctx: ServiceContext): string[] {
  const today = ctx.studyDay(ctx.now());
  const from = addStudyDays(today, -(SESSION_QUIZ.recentDays - 1));
  return learnedItems(ctx, 'vocab')
    .filter((w) => ctx.studyDay(new Date(w.firstCardAt)) >= from)
    .filter((w) => hasKanji(getVocab(ctx, w.id)?.form ?? ''))
    .sort((x, y) => (x.firstCardAt < y.firstCardAt ? 1 : x.firstCardAt > y.firstCardAt ? -1 : 0))
    .map((w) => w.id);
}

function sessionQuizPaper(ctx: ServiceContext): PaperQuestion[] {
  const lookalikes = kanjiLookalikes(ctx);
  const paper: PaperQuestion[] = [];
  const max = quizMaxQuestions(ctx);
  for (const id of recentWords(ctx)) {
    if (paper.length >= max) break;
    const type = typeFor(paper.length);
    const q =
      vocabQuestion(ctx, id, type, lookalikes) ?? vocabQuestion(ctx, id, other(type), lookalikes);
    if (q) paper.push({ itemId: id, question: q });
  }
  return paper;
}

// --- due ---------------------------------------------------------------------------------------

function kanjiDueDay(ctx: ServiceContext): StudyDay | null {
  const last = lastFinished(ctx, 'kanji');
  let base: StudyDay | null = last?.finishedAt ? ctx.studyDay(new Date(last.finishedAt)) : null;
  if (!base) {
    const first = learnedItems(ctx, 'kanji')
      .map((k) => k.firstCardAt)
      .sort()[0];
    if (!first) return null;
    base = ctx.studyDay(new Date(first));
  }
  const due = addStudyDays(base, kanjiTestParams(ctx).intervalDays);
  const postponed = getSetting<string>(ctx, POSTPONE_KEY);
  return postponed && postponed > due ? postponed : due;
}

function quizHandedInToday(ctx: ServiceContext): boolean {
  const last = lastFinished(ctx, 'session_quiz');
  return !!last?.finishedAt && ctx.studyDay(new Date(last.finishedAt)) === ctx.studyDay(ctx.now());
}

export function testsDue(ctx: ServiceContext): TestsDueResponse {
  finishExpired(ctx);
  const today = ctx.studyDay(ctx.now());
  const kanjiCount = learnedItems(ctx, 'kanji').length;
  const dueDay = kanjiDueDay(ctx);
  const openKanji = openTest(ctx, 'kanji');

  const openQuiz = openTest(ctx, 'session_quiz');
  const quizToday =
    openQuiz && ctx.studyDay(new Date(openQuiz.startedAt)) === today ? openQuiz : undefined;
  const quizDoneToday = quizHandedInToday(ctx);
  const questionCount = Math.min(quizMaxQuestions(ctx), recentWords(ctx).length);
  const params = kanjiTestParams(ctx);

  return {
    kanji: {
      due: !!openKanji || (dueDay !== null && today >= dueDay && kanjiCount >= params.minKanji),
      kanjiCount,
      dueDay,
      openTestId: openKanji?.id ?? null,
      maxQuestions: params.maxQuestions,
      minutes: params.timeLimitMinutes,
    },
    sessionQuiz: {
      available: !!quizToday || (!quizDoneToday && questionCount >= SESSION_QUIZ.minQuestions),
      questionCount,
      openTestId: quizToday?.id ?? null,
    },
    mock: mockDue(ctx),
  };
}

/** "Để mai": the test moves to the next study day (any number of times, one day each). */
export function postponeTest(ctx: ServiceContext, kind: 'kanji' | 'mock'): TestsDueResponse {
  const tomorrow = addStudyDays(ctx.studyDay(ctx.now()), 1);
  setSetting(ctx, kind === 'mock' ? MOCK_POSTPONE_KEY : POSTPONE_KEY, tomorrow);
  return testsDue(ctx);
}

/** No mock of these kinds and level handed in during the last `days` days. */
function mockOverdue(ctx: ServiceContext, kinds: MockKind[], level: MockLevel, days: number) {
  const since = new Date(ctx.now().getTime() - days * 86_400_000).toISOString();
  return kinds.every((kind) => (lastFinished(ctx, kind, level)?.finishedAt ?? '') < since);
}
/** A full mock covers the mini one: right after it no mini mock is asked for. */
const miniMockDue = (ctx: ServiceContext, level: MockLevel) =>
  mockOverdue(ctx, ['mini_mock', 'full_mock'], level, miniMockIntervalDays(ctx));

/** S9: in the last 6 weeks before the exam, a full mock of its level every 7 days. */
const fullMockDue = (ctx: ServiceContext, exam: ExamSetting) =>
  studyDaysBetween(ctx.studyDay(ctx.now()), exam.date) <= EXAM_WINDOW_DAYS &&
  mockOverdue(ctx, ['full_mock'], exam.level, EXAM_MOCK_INTERVAL_DAYS);

/** The highest level learned to 30% (kanji, words and grammar together), null when none is. */
function reminderLevel(ctx: ServiceContext): MockLevel | null {
  const levels = new Map(getCoverage(ctx).levels.map((l) => [l.level, l]));
  const reached = MOCK_LEVELS.filter((level) => {
    const l = levels.get(level);
    if (!l) return false;
    const sum = (key: 'total' | 'learned') => l.kanji[key] + l.vocab[key] + l.grammar[key];
    return sum('total') > 0 && sum('learned') / sum('total') >= MOCK_REMINDER_LEARNED_RATIO;
  });
  return reached.at(-1) ?? null;
}

const questionCount = (level: MockLevel, kind: MockKind) =>
  mockPlan(level, kind)
    .flatMap((p) => p.parts)
    .reduce((sum, p) => sum + p.count, 0);

/**
 * The one mock the Dashboard asks for (S19 "Chi tiết (h2)"): an open one, else the weekly full
 * mock of the last 6 weeks before the exam, else the mini mock of one level.
 */
function mockDue(ctx: ServiceContext): TestsDueResponse['mock'] {
  const today = ctx.studyDay(ctx.now());
  const exam = getExam(ctx);
  const daysToExam = exam ? studyDaysBetween(today, exam.date) : null;
  const inWindow = daysToExam !== null && daysToExam <= EXAM_WINDOW_DAYS;
  const line = (kind: MockKind, level: MockLevel, openTestId: number | null) => ({
    kind,
    level,
    questionCount: questionCount(level, kind),
    minutes: mockMinutes(level, kind),
    openTestId,
    daysToExam: inWindow && exam?.level === level ? daysToExam : null,
  });

  const open = ctx.user
    .select()
    .from(t)
    .where(and(inArray(t.kind, [...MOCK_KINDS]), isNull(t.finishedAt)))
    .orderBy(desc(t.id))
    .limit(1)
    .get();
  if (open && isMockLevel(open.jlptLevel)) {
    return line(open.kind as MockKind, open.jlptLevel, open.id);
  }

  const postponed = getSetting<string>(ctx, MOCK_POSTPONE_KEY);
  if (postponed && postponed > today) return null;
  const canStart = (level: MockLevel, kind: MockKind) =>
    mockShortages(ctx, level, kind).length === 0;
  if (exam && fullMockDue(ctx, exam) && canStart(exam.level, 'full_mock')) {
    return line('full_mock', exam.level, null);
  }
  const level = exam?.level ?? reminderLevel(ctx);
  return level && miniMockDue(ctx, level) && canStart(level, 'mini_mock')
    ? line('mini_mock', level, null)
    : null;
}

const isMockLevel = (level: string | null): level is MockLevel =>
  level !== null && (MOCK_LEVELS as readonly string[]).includes(level);

// --- paper lifecycle ---------------------------------------------------------------------------

export function createTest(ctx: ServiceContext, kind: TestKind, level?: MockLevel): TestResponse {
  finishExpired(ctx);
  if (isMockKind(kind)) return createMock(ctx, kind, level ?? 'N4');
  const open = openTest(ctx, kind);
  if (
    open &&
    (kind === 'kanji' || ctx.studyDay(new Date(open.startedAt)) === ctx.studyDay(ctx.now()))
  ) {
    return getTest(ctx, open.id);
  }
  if (kind === 'kanji' && learnedItems(ctx, 'kanji').length < kanjiTestParams(ctx).minKanji) {
    throw new AppError(
      409,
      'TEST_NOT_ENOUGH_ITEMS',
      `A kanji test needs ${kanjiTestParams(ctx).minKanji} learned kanji`,
    );
  }
  if (kind === 'session_quiz' && quizHandedInToday(ctx)) {
    throw new AppError(
      409,
      'TEST_ALREADY_DONE',
      'The quiz of this study day was already handed in',
    );
  }
  const paper = kind === 'kanji' ? kanjiPaper(ctx) : sessionQuizPaper(ctx);
  const min = kind === 'kanji' ? 1 : SESSION_QUIZ.minQuestions;
  if (paper.length < min) {
    throw new AppError(409, 'TEST_NOT_ENOUGH_ITEMS', 'Not enough questions could be made');
  }

  const id = insertPaper(
    ctx,
    kind,
    null,
    kind === 'kanji' ? kanjiTestParams(ctx).timeLimitMinutes : null,
    paper,
  );
  return getTest(ctx, id);
}

function insertPaper(
  ctx: ServiceContext,
  kind: TestKind,
  level: MockLevel | null,
  minutes: number | null,
  paper: PaperQuestion[],
  sections: MockSectionState[] | null = null,
): number {
  const now = ctx.now();
  return ctx.userSqlite.transaction(() => {
    const row = ctx.user
      .insert(t)
      .values({
        kind,
        jlptLevel: level,
        startedAt: now.toISOString(),
        deadline:
          minutes === null ? null : new Date(now.getTime() + minutes * 60_000).toISOString(),
        sections: sections as unknown as Record<string, unknown>[] | null,
      })
      .returning({ id: t.id })
      .get();
    paper.forEach((p, position) => {
      ctx.user
        .insert(a)
        .values({
          testId: row.id,
          position,
          itemId: p.itemId,
          questionType: p.question.questionType,
          ruleIds: p.itemId ? (ctx.index.rulesOfItem.get(p.itemId) ?? []) : [],
          question: p.question as unknown as Record<string, unknown>,
        })
        .run();
    });
    if (kind === 'kanji') deleteSetting(ctx, POSTPONE_KEY);
    return row.id;
  })();
}

// --- mock tests (specs.md S9, S19 "Chi tiết (h)") ---------------------------------------------

/** An open mock of the same kind and level is resumed; a part the bank cannot fill → 409. */
function createMock(ctx: ServiceContext, kind: MockKind, level: MockLevel): TestResponse {
  const open = openTest(ctx, kind, level);
  if (open) return getTest(ctx, open.id);
  const { questions, shortages } = buildMockPaper(ctx, level, kind);
  if (shortages.length > 0) {
    const list = shortages
      .map((x) => `${x.listening ?? x.questionType} ${x.available}/${x.needed}`)
      .join(', ');
    throw new AppError(
      409,
      'MOCK_NOT_ENOUGH_QUESTIONS',
      `Not enough reviewed questions for a ${level} ${kind}: ${list}`,
    );
  }
  // the full mock is timed part by part; the first part starts now
  const now = ctx.now().toISOString();
  const sections =
    kind === 'full_mock'
      ? mockPlan(level, kind).map(({ section, minutes }, i) => ({
          section,
          minutes,
          questionCount: questions.filter((q) => q.question.section === section).length,
          startedAt: i === 0 ? now : null,
          finishedAt: null,
        }))
      : null;
  const minutes = sections?.[0]?.minutes ?? mockMinutes(level, kind);
  return getTest(ctx, insertPaper(ctx, kind, level, minutes, questions, sections));
}

const sectionsOf = (test: typeof t.$inferSelect) =>
  test.sections as unknown as MockSectionState[] | null;

function saveSections(
  ctx: ServiceContext,
  id: number,
  sections: MockSectionState[],
  deadline: string | null,
) {
  ctx.user
    .update(t)
    .set({ sections: sections as unknown as Record<string, unknown>[], deadline })
    .where(eq(t.id, id))
    .run();
}

/** Locks the running part; the last one hands the whole paper in. Returns true if it did. */
function closeSection(ctx: ServiceContext, test: typeof t.$inferSelect): boolean {
  const sections = sectionsOf(test) ?? [];
  const running = runningSection(sections);
  if (!nextSection(sections)) {
    finishTest(ctx, test.id);
    return true;
  }
  if (!running) return false;
  const now = ctx.now().toISOString();
  const finishedAt = test.deadline && now > test.deadline ? test.deadline : now;
  saveSections(
    ctx,
    test.id,
    sections.map((s) => (s === running ? { ...s, finishedAt } : s)),
    null,
  );
  return false;
}

/** Full mock: lock the running part, or start the clock of the next one (S19 "Chi tiết (h2)"). */
export function moveSection(
  ctx: ServiceContext,
  id: number,
  { action }: TestSectionRequest,
): TestResponse {
  finishExpired(ctx, id);
  const { test } = loadTest(ctx, id);
  const sections = sectionsOf(test);
  if (test.finishedAt) return getTest(ctx, id);
  if (!sections) throw new AppError(409, 'TEST_NO_SECTIONS', 'This test has no timed parts');
  const running = runningSection(sections);
  if (action === 'finish' && running) closeSection(ctx, test);
  if (action === 'start' && !running) {
    const next = nextSection(sections);
    if (next) {
      const now = ctx.now();
      saveSections(
        ctx,
        id,
        sections.map((s) => (s === next ? { ...s, startedAt: now.toISOString() } : s)),
        new Date(now.getTime() + next.minutes * 60_000).toISOString(),
      );
    }
  }
  return getTest(ctx, id);
}

/** The Mock screen: per level, what can start, what is missing, the last result. */
export function mocksOverview(ctx: ServiceContext): MocksResponse {
  finishExpired(ctx);
  const coverage = new Map(getCoverage(ctx).levels.map((l) => [l.level, l.fullMockReady]));
  const exam = getExam(ctx);
  const offer = (level: MockLevel, kind: MockKind) => {
    const shortages = mockShortages(ctx, level, kind);
    const last = lastFinished(ctx, kind, level);
    const estimate = (last?.scoreJson as TestScore | null)?.jlpt;
    return {
      canStart: shortages.length === 0,
      shortages,
      questionCount: questionCount(level, kind),
      minutes: mockMinutes(level, kind),
      openTestId: openTest(ctx, kind, level)?.id ?? null,
      last:
        last?.finishedAt && estimate
          ? {
              id: last.id,
              finishedAt: last.finishedAt,
              score: estimate.score,
              max: estimate.max,
              passed: estimate.passed,
            }
          : null,
    };
  };
  return {
    levels: MOCK_LEVELS.map((level) => {
      const mini = offer(level, 'mini_mock');
      return {
        level,
        mini: { ...mini, due: miniMockDue(ctx, level) },
        full: {
          ...offer(level, 'full_mock'),
          ready: coverage.get(level) ?? false,
          due: exam?.level === level && fullMockDue(ctx, exam),
        },
      };
    }),
    exam: exam && {
      ...exam,
      daysLeft: studyDaysBetween(ctx.studyDay(ctx.now()), exam.date),
    },
  };
}

function loadTest(ctx: ServiceContext, id: number) {
  const test = ctx.user.select().from(t).where(eq(t.id, id)).get();
  if (!test) throw new AppError(404, 'TEST_NOT_FOUND', `Test ${id} not found`);
  const answers = ctx.user.select().from(a).where(eq(a.testId, id)).orderBy(asc(a.position)).all();
  return { test, answers };
}

const chosenIndex = (row: { choice: string | null }) =>
  row.choice === null ? null : Number(row.choice);

/** What the paper shows of a stored question – never the answer or the explanation. */
function paperFields(q: StoredQuestion) {
  return {
    questionType: q.questionType,
    prompt: q.prompt ?? null,
    choices: q.choices,
    ...(q.section && { section: q.section }),
    ...(q.listening && { listening: q.listening }),
    ...(q.textJa !== undefined && { textJa: q.textJa }),
    ...(q.passage && { passage: q.passage }),
    ...(q.script && { script: q.script }),
    ...(q.spokenChoices !== undefined && { spokenChoices: q.spokenChoices }),
  };
}

export function getTest(ctx: ServiceContext, id: number): TestResponse {
  const expired = finishExpired(ctx, id);
  const { test, answers } = loadTest(ctx, id);
  if (test.finishedAt || expired)
    return { status: 'finished', result: buildResult(ctx, test, answers) };
  const sections = sectionsOf(test);
  const running = sections && runningSection(sections);
  // timed parts: only the running one is on the table
  const shown = sections
    ? answers.filter((row) => (row.question as { section?: string }).section === running?.section)
    : answers;
  const paper: TestPaper = {
    id: test.id,
    kind: test.kind as TestKind,
    jlptLevel: test.jlptLevel ?? null,
    startedAt: test.startedAt,
    deadline: test.deadline,
    ...(sections && { sections }),
    questions: shown.map((row) => {
      const q = row.question as unknown as StoredQuestion;
      return {
        position: row.position,
        ...paperFields(q),
        choice: chosenIndex(row),
        flagged: row.flagged,
      };
    }),
  };
  return { status: 'open', paper };
}

export function answerTest(ctx: ServiceContext, id: number, body: AnswerTestRequest): void {
  const { test } = loadTest(ctx, id);
  if (test.finishedAt) throw new AppError(409, 'TEST_FINISHED', 'This test was already handed in');
  if (test.deadline && ctx.now().getTime() > Date.parse(test.deadline) + DEADLINE_GRACE_MS) {
    finishExpired(ctx, id);
    throw new AppError(409, 'TEST_TIME_UP', 'Time is up – the test (or its part) was handed in');
  }
  const row = ctx.user
    .select()
    .from(a)
    .where(and(eq(a.testId, id), eq(a.position, body.position)))
    .get();
  if (!row) throw new AppError(404, 'TEST_QUESTION_NOT_FOUND', `No question ${body.position}`);
  const sections = sectionsOf(test);
  if (
    sections &&
    runningSection(sections)?.section !== (row.question as { section?: string } | null)?.section
  ) {
    throw new AppError(409, 'TEST_SECTION_CLOSED', 'This part of the test is not running');
  }
  ctx.user
    .update(a)
    .set({
      ...(body.choice !== undefined && {
        choice: body.choice === null ? null : String(body.choice),
      }),
      ...(body.flagged !== undefined && { flagged: body.flagged }),
      ...(body.durationMs !== undefined && { durationMs: (row.durationMs ?? 0) + body.durationMs }),
    })
    .where(eq(a.id, row.id))
    .run();
}

/** Hands in: grade, make wrong ones due now (S10.1), store the score. Idempotent. */
export function finishTest(ctx: ServiceContext, id: number): TestResponse {
  const { test, answers } = loadTest(ctx, id);
  if (test.finishedAt) return { status: 'finished', result: buildResult(ctx, test, answers) };
  const now = ctx.now();
  const finishedAt =
    test.deadline && now.toISOString() > test.deadline ? test.deadline : now.toISOString();

  ctx.userSqlite.transaction(() => {
    let madeDue = 0;
    for (const row of answers) {
      const q = row.question as unknown as StoredQuestion;
      const correct = chosenIndex(row) === q.answer;
      ctx.user.update(a).set({ isCorrect: correct }).where(eq(a.id, row.id)).run();
      if (!correct && row.itemId) {
        const itemId = row.itemId;
        // grammar: grammar-cloze and grammar-contrast if there is one (S10.1)
        const lists = q.dueEach ? q.dueCardTypes.map((c) => [c]) : [q.dueCardTypes];
        for (const types of lists) if (makeDue(ctx, itemId, types, now)) madeDue += 1;
      }
    }
    const graded = answers.map((row) => ({
      type: (row.question as unknown as StoredQuestion).questionType,
      correct: chosenIndex(row) === (row.question as unknown as StoredQuestion).answer,
    }));
    const score: TestScore = {
      parts: TEST_QUESTION_TYPES.map((questionType) => ({
        questionType,
        correct: graded.filter((g) => g.type === questionType && g.correct).length,
        total: graded.filter((g) => g.type === questionType).length,
      })).filter((p) => p.total > 0),
      correct: graded.filter((g) => g.correct).length,
      total: graded.length,
    };
    if (isMockKind(test.kind) && isMockLevel(test.jlptLevel)) {
      score.jlpt = estimateMockScore(test.jlptLevel, test.kind, graded);
    }
    ctx.user
      .update(t)
      .set({ finishedAt, scoreJson: { ...score, madeDue } })
      .where(eq(t.id, id))
      .run();
    // the Telegram scheduler sends it when there is room (specs.md S15)
    ctx.user
      .insert(userSchema.notifications)
      .values({ kind: 'test_result', studyDay: ctx.studyDay(now), channel: 'telegram' })
      .run();
  })();
  const after = loadTest(ctx, id);
  return { status: 'finished', result: buildResult(ctx, after.test, after.answers) };
}

/** Handed-in tests of one kind (mocks: one level), oldest first (S10.2 "Xu hướng"). */
export function testTrend(ctx: ServiceContext, kind: TestKind, level: JlptLevel | null): TestTrend {
  const rows = ctx.user
    .select()
    .from(t)
    .where(
      and(eq(t.kind, kind), isNotNull(t.finishedAt), level ? eq(t.jlptLevel, level) : undefined),
    )
    .orderBy(desc(t.finishedAt))
    .limit(TREND_POINTS)
    .all()
    .reverse();
  const points = rows.flatMap((row) => {
    const score = row.scoreJson as TestScore | null;
    if (!score || !row.finishedAt || score.total === 0) return [];
    const { score: value, max } = score.jlpt ?? { score: score.correct, max: score.total };
    return [{ id: row.id, finishedAt: row.finishedAt, value, max }];
  });
  const estimate = (rows.at(-1)?.scoreJson as TestScore | null)?.jlpt;
  return {
    kind,
    jlptLevel: level,
    passShare: estimate ? estimate.pass / estimate.max : null,
    points,
  };
}

/** One trend per kind of test that was handed in at least once (Stats screen). */
export function testHistory(ctx: ServiceContext): TestHistory {
  const trends = [
    ...(['kanji', 'session_quiz'] as const).map((kind) => testTrend(ctx, kind, null)),
    ...MOCK_LEVELS.flatMap((level) => MOCK_KINDS.map((kind) => testTrend(ctx, kind, level))),
  ];
  return { trends: trends.filter((x) => x.points.length > 0) };
}

/** First existing, active card of the list; due now unless already due (S10.1). */
function makeDue(ctx: ServiceContext, itemId: string, cardTypes: string[], now: Date): boolean {
  for (const cardType of cardTypes) {
    const card = ctx.user
      .select()
      .from(userSchema.cards)
      .where(eq(userSchema.cards.id, `${itemId}#${cardType}`))
      .get();
    if (!card) continue;
    if (card.suspended) return false;
    if (card.due > now.toISOString()) {
      ctx.user
        .update(userSchema.cards)
        .set({ due: now.toISOString() })
        .where(eq(userSchema.cards.id, card.id))
        .run();
      return true;
    }
    return false;
  }
  return false;
}

/**
 * Open tests past their deadline are handed in as they are (S10.2); a full mock only loses the
 * part that ran out. Returns true if `id` was handed in.
 */
function finishExpired(ctx: ServiceContext, id?: number): boolean {
  const limit = new Date(ctx.now().getTime() - DEADLINE_GRACE_MS).toISOString();
  let hit = false;
  for (const test of ctx.user.select().from(t).where(isNull(t.finishedAt)).all()) {
    if (test.deadline && test.deadline < limit) {
      let finished = true;
      if (sectionsOf(test)) finished = closeSection(ctx, test);
      else finishTest(ctx, test.id);
      if (finished && test.id === id) hit = true;
    }
  }
  return hit;
}

function buildResult(
  ctx: ServiceContext,
  test: typeof t.$inferSelect,
  answers: (typeof a.$inferSelect)[],
): TestResult {
  const labels = itemLabels(
    ctx,
    answers.flatMap((r) => (r.itemId ? [r.itemId] : [])),
  );
  const stored = (test.scoreJson ?? {}) as TestScore & { madeDue?: number };
  return {
    id: test.id,
    kind: test.kind as TestKind,
    jlptLevel: test.jlptLevel ?? null,
    startedAt: test.startedAt,
    finishedAt: test.finishedAt as string,
    score: {
      parts: stored.parts ?? [],
      correct: stored.correct ?? 0,
      total: stored.total ?? 0,
      ...(stored.jlpt && { jlpt: stored.jlpt }),
    },
    madeDue: stored.madeDue ?? 0,
    questions: answers.map((row) => {
      const q = row.question as unknown as StoredQuestion;
      const itemId = row.itemId;
      return {
        position: row.position,
        ...paperFields(q),
        choice: chosenIndex(row),
        flagged: row.flagged,
        answer: q.answer,
        correct: row.isCorrect === true,
        item: itemId
          ? { id: itemId, label: labels[itemId] ?? itemId, ...readingAndMeaning(ctx, itemId) }
          : null,
        explanationVi: q.explanationVi ?? null,
      };
    }),
  };
}

function readingAndMeaning(ctx: ServiceContext, itemId: string) {
  const v = getVocab(ctx, itemId);
  if (v)
    return { reading: v.reading, meaning: (v.meaningsVi ?? v.meaningsEn).slice(0, 2).join('; ') };
  const g = getGrammar(ctx, itemId);
  if (g) return { reading: null, meaning: g.explanationVi.split('\n')[0]?.slice(0, 80) ?? null };
  const k = getKanji(ctx, itemId);
  if (k) {
    return {
      // the first few readings, not KANJIDIC2's whole list (上 has 18)
      reading: [
        ...k.onReadings.slice(0, 2),
        ...k.kunReadings.filter((r) => !r.startsWith('-') && !r.endsWith('-')).slice(0, 2),
      ].join('、'),
      meaning: (k.meaningsVi ?? k.meaningsEn).slice(0, 2).join('; '),
    };
  }
  return { reading: null, meaning: null };
}

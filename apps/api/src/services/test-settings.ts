/**
 * Settings of tests and mock exams (Cài đặt → "Kiểm tra": specs.md S12, S19 "Chi tiết (h2)").
 * Values out of range fall back to the limits; an exam whose day has passed counts as none.
 */
import {
  type ExamSetting,
  KANJI_TEST,
  MINI_MOCK_INTERVAL_DAYS,
  MOCK_LEVELS,
  SESSION_QUIZ,
  TEST_SETTING_LIMITS,
  type TestSettingKey,
  type TestSettings,
  type UpdateTestSettingsRequest,
} from '@nihongo/shared';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { deleteSetting, getSetting, setSetting } from './settings';

const KANJI_KEY = 'kanjiTest';
const QUIZ_KEY = 'sessionQuizMax';
const MINI_KEY = 'miniMockIntervalDays';
const EXAM_KEY = 'exam';

type KanjiParams = Record<keyof typeof KANJI_TEST, number>;

/** S10.2 parameters: the defaults with what `settings.kanjiTest` overrides. */
export function kanjiTestParams(ctx: ServiceContext): KanjiParams {
  const saved = getSetting<Partial<Record<keyof KanjiParams, unknown>>>(ctx, KANJI_KEY) ?? {};
  const out: KanjiParams = { ...KANJI_TEST };
  for (const key of Object.keys(KANJI_TEST) as (keyof KanjiParams)[]) {
    const value = saved[key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) out[key] = value;
  }
  return out;
}

function number(ctx: ServiceContext, key: string, limit: TestSettingKey, fallback: number): number {
  const value = getSetting<unknown>(ctx, key);
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const { min, max } = TEST_SETTING_LIMITS[limit];
  return Math.min(max, Math.max(min, Math.round(value)));
}

export const quizMaxQuestions = (ctx: ServiceContext) =>
  number(ctx, QUIZ_KEY, 'quizMaxQuestions', SESSION_QUIZ.maxQuestions);
export const miniMockIntervalDays = (ctx: ServiceContext) =>
  number(ctx, MINI_KEY, 'miniMockIntervalDays', MINI_MOCK_INTERVAL_DAYS);

/** The declared JLPT exam, or null when there is none or its day has passed. */
export function getExam(ctx: ServiceContext): ExamSetting | null {
  const exam = getSetting<ExamSetting>(ctx, EXAM_KEY);
  if (!exam || !(MOCK_LEVELS as readonly string[]).includes(exam.level)) return null;
  return exam.date >= ctx.studyDay(ctx.now()) ? { level: exam.level, date: exam.date } : null;
}

export function getTestSettings(ctx: ServiceContext): TestSettings {
  const kanji = kanjiTestParams(ctx);
  return {
    exam: getExam(ctx),
    studyDay: ctx.studyDay(ctx.now()),
    kanjiIntervalDays: kanji.intervalDays,
    kanjiMaxQuestions: kanji.maxQuestions,
    kanjiMinutes: kanji.timeLimitMinutes,
    quizMaxQuestions: quizMaxQuestions(ctx),
    miniMockIntervalDays: miniMockIntervalDays(ctx),
  };
}

export function updateTestSettings(ctx: ServiceContext, body: UpdateTestSettingsRequest): void {
  if (body.exam) {
    const day = new Date(`${body.exam.date}T00:00:00Z`);
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== body.exam.date)
      throw new AppError(400, 'EXAM_DATE_INVALID', 'Not a real date');
    if (body.exam.date < ctx.studyDay(ctx.now()))
      throw new AppError(400, 'EXAM_IN_PAST', 'The exam date must be today or later');
    setSetting(ctx, EXAM_KEY, body.exam);
  } else if (body.exam === null) deleteSetting(ctx, EXAM_KEY);

  const kanji = {
    ...(body.kanjiIntervalDays !== undefined && { intervalDays: body.kanjiIntervalDays }),
    ...(body.kanjiMaxQuestions !== undefined && { maxQuestions: body.kanjiMaxQuestions }),
    ...(body.kanjiMinutes !== undefined && { timeLimitMinutes: body.kanjiMinutes }),
  };
  if (Object.keys(kanji).length > 0) {
    setSetting(ctx, KANJI_KEY, { ...getSetting<object>(ctx, KANJI_KEY), ...kanji });
  }
  if (body.quizMaxQuestions !== undefined) setSetting(ctx, QUIZ_KEY, body.quizMaxQuestions);
  if (body.miniMockIntervalDays !== undefined) setSetting(ctx, MINI_KEY, body.miniMockIntervalDays);
}

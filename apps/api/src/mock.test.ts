/**
 * JLPT mock tests – specs.md S9, S19 "Chi tiết (h)". Bank rows are clones of
 * content/_examples/questions.yaml (mockBank), 読解 is READING_CONTENT. 漢字読み / 表記 come from the
 * S10.2 generator, stubbed here (its own tests are tests.test.ts) so six placeholder N4 words do.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type MocksResponse,
  mocksResponseSchema,
  type TestPaper,
  type TestResult,
  testResponseSchema,
} from '@nihongo/shared';
import { and, eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson, unlockManually } from './services/lessons';
import { seededRandom } from './services/test-distractors';
import {
  type ContentFixture,
  createTestContext,
  item,
  mockBank,
  READING_CONTENT,
  vocabRow,
} from './test-support/fixture';

vi.mock('./services/test-questions', async (importOriginal) => {
  const real = await importOriginal<typeof import('./services/test-questions')>();
  return {
    ...real,
    vocabQuestion: (_ctx: unknown, itemId: string, type: '漢字読み' | '表記') => ({
      questionType: type,
      prompt: { before: '', target: itemId, after: '', sentenceId: null },
      choices: ['a', 'b', 'c', 'd'],
      answer: 0,
      dueCardTypes: ['vocab-reading'],
    }),
  };
});

const WORDS = [1, 2, 3, 4, 5, 6].map((n) => `v:910000${n}`);
const MINI_COUNTS = {
  文脈規定: 4, // one more than a mini mock needs
  言い換え類義: 2,
  用法: 1,
  文法形式の判断: 5,
  文の組み立て: 2,
  '聴解:課題理解': 2,
  '聴解:ポイント理解': 2,
  '聴解:発話表現': 1,
  '聴解:即時応答': 2,
};

function fixture(): ContentFixture {
  const bank = mockBank(MINI_COUNTS).map((r) =>
    // the 文脈規定 clones ask about the first word (S10.1)
    r.type === '文脈規定' ? { ...r, itemId: WORDS[0] } : r,
  );
  return {
    items: [
      ...WORDS.map((id, n) => item(id, 'vocab', `2-2-${n}`, { jlptLevel: 'N4' })),
      ...(READING_CONTENT.items ?? []),
    ],
    vocab: WORDS.map((id, n) => vocabRow(id, `甲${n}`, 'かぶ')),
    passages: READING_CONTENT.passages,
    jlptQuestions: bank,
  };
}

function setup() {
  const ctx = createTestContext(fixture());
  ctx.random = seededRandom(7);
  const app = createApp(loadConfig({}), { services: ctx });
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const mocks = async () => mocksResponseSchema.parse((await call('GET', '/tests/mocks')).body);
  const start = async (kind: string, level: string) => {
    const res = await call('POST', '/tests', { kind, level });
    const parsed = testResponseSchema.parse(res.body);
    if (parsed.status !== 'open') throw new Error('not open');
    return parsed.paper;
  };
  /** Right answers as stored on the server (the paper never carries them). */
  const answers = (testId: number) =>
    ctx.user
      .select()
      .from(userSchema.testAnswers)
      .where(eq(userSchema.testAnswers.testId, testId))
      .all()
      .map((r) => ({
        position: r.position,
        ...(r.question as { answer: number; bankId?: string }),
      }));
  return { ctx, call, mocks, start, answers };
}

const level = (r: MocksResponse, l: string) => r.levels.find((x) => x.level === l);

describe('Mock screen overview (S19 h)', () => {
  it('opens the N4 mini mock, lists what the full mock still needs', async () => {
    const { mocks } = setup();
    const n4 = level(await mocks(), 'N4');
    expect(n4?.mini).toMatchObject({ canStart: true, due: true, minutes: 35, last: null });
    expect(n4?.full.canStart).toBe(false);
    expect(n4?.full.shortages).toContainEqual({
      questionType: '文脈規定',
      needed: 8,
      available: 4,
    });
    expect(n4?.full.shortages).toContainEqual({
      questionType: '聴解',
      listening: '課題理解',
      needed: 8,
      available: 2,
    });
    expect(n4?.full.ready).toBe(false);
    expect(level(await mocks(), 'N5')?.mini.canStart).toBe(false);
  });

  it('refuses a paper the reviewed bank cannot fill', async () => {
    const { call } = setup();
    const res = await call('POST', '/tests', { kind: 'full_mock', level: 'N4' });
    expect(res.status).toBe(409);
    expect((res.body as { error: { code: string } }).error.code).toBe('MOCK_NOT_ENOUGH_QUESTIONS');
    expect((await call('POST', '/tests', { kind: 'mini_mock' })).status).toBe(400);
  });
});

describe('mini mock paper (S19 h)', () => {
  it('follows the plan, hides answers, keeps listening scripts and spoken choices', async () => {
    const { start, call } = setup();
    const paper: TestPaper = await start('mini_mock', 'N4');
    expect(paper.jlptLevel).toBe('N4');
    expect(Date.parse(paper.deadline ?? '') - Date.parse(paper.startedAt)).toBe(35 * 60_000);
    const types = paper.questions.map((q) => q.questionType);
    const count = (type: string) => types.filter((t) => t === type).length;
    expect([count('漢字読み'), count('表記'), count('文脈規定'), count('言い換え類義')]).toEqual([
      3, 2, 3, 2,
    ]);
    expect([count('用法'), count('文法形式の判断'), count('文の組み立て'), count('聴解')]).toEqual([
      1, 5, 2, 7,
    ]);
    expect(count('読解')).toBeGreaterThanOrEqual(2);
    // sections in order
    const sections = paper.questions.map((q) => q.section);
    expect(sections.indexOf('聴解')).toBeGreaterThan(sections.lastIndexOf('文法・読解'));
    for (const q of paper.questions) {
      expect(q).not.toHaveProperty('answer');
      expect(q).not.toHaveProperty('explanationVi');
      expect(q).not.toHaveProperty('bankId');
    }
    const blank = paper.questions.find((q) => q.questionType === '文脈規定');
    expect(blank?.textJa).toContain('（　）');
    expect(blank?.prompt).toBeNull();
    const reading = paper.questions.find((q) => q.questionType === '読解');
    expect(reading?.passage?.text.length).toBeGreaterThan(0);
    const spoken = paper.questions.filter((q) => q.listening === '即時応答');
    expect(spoken).toHaveLength(2);
    for (const q of spoken) {
      expect(q.spokenChoices).toBe(true);
      expect(q.choices).toHaveLength(3);
      expect(q.script?.lines.length).toBeGreaterThan(0);
    }
    expect(paper.questions.find((q) => q.listening === '課題理解')?.spokenChoices).toBe(false);
    // asking again resumes the open paper
    const again = testResponseSchema.parse(
      (await call('POST', '/tests', { kind: 'mini_mock', level: 'N4' })).body,
    );
    expect(again.status === 'open' && again.paper.id).toBe(paper.id);
  });

  it('grades, estimates the JLPT score and makes the wrong word due (S10.1)', async () => {
    const { ctx, start, call, answers } = setup();
    unlockManually(ctx, WORDS[0] as string);
    completeLesson(ctx, [WORDS[0] as string]);
    const cardId = `${WORDS[0]}#vocab-meaning`;
    const future = '2999-01-01T00:00:00.000Z';
    ctx.user
      .update(userSchema.cards)
      .set({ due: future })
      .where(eq(userSchema.cards.id, cardId))
      .run();

    const paper = await start('mini_mock', 'N4');
    for (const a of answers(paper.id)) {
      const q = paper.questions.find((x) => x.position === a.position);
      // every 文脈規定 answer wrong, everything else right
      const choice = q?.questionType === '文脈規定' ? (a.answer + 1) % q.choices.length : a.answer;
      expect(
        (await call('POST', `/tests/${paper.id}/answers`, { position: a.position, choice })).status,
      ).toBe(204);
    }
    const res = testResponseSchema.parse((await call('POST', `/tests/${paper.id}/finish`)).body);
    if (res.status !== 'finished') throw new Error('not finished');
    const result: TestResult = res.result;
    const total = paper.questions.length;
    const listening = paper.questions.filter((q) => q.questionType === '聴解').length;
    const languageTotal = total - listening;
    expect(result.score.jlpt).toMatchObject({ level: 'N4', mini: true, pass: 90, max: 180 });
    expect(result.score.jlpt?.sections).toEqual([
      expect.objectContaining({
        key: 'language-reading',
        correct: languageTotal - 3,
        total: languageTotal,
        score: Math.round(((languageTotal - 3) / languageTotal) * 120),
        minimum: 38,
      }),
      expect.objectContaining({ key: 'listening', correct: listening, score: 60, minimum: 19 }),
    ]);
    expect(result.score.jlpt?.passed).toBe(true);
    const card = ctx.user
      .select()
      .from(userSchema.cards)
      .where(eq(userSchema.cards.id, cardId))
      .get();
    expect(card?.due).not.toBe(future);
    expect(result.madeDue).toBe(1);
    const wrong = result.questions.find((q) => q.questionType === '文脈規定');
    expect(wrong?.explanationVi).toBeTruthy();
    expect(wrong?.item?.id).toBe(WORDS[0]);
    expect(result.questions.find((q) => q.questionType === '聴解')?.item).toBeNull();
  });

  it('puts the question left out last time into the next paper', async () => {
    const { ctx, start, call, answers } = setup();
    const first = await start('mini_mock', 'N4');
    const usedFirst = new Set(answers(first.id).map((a) => a.bankId));
    await call('POST', `/tests/${first.id}/finish`);
    const second = await start('mini_mock', 'N4');
    expect(second.id).not.toBe(first.id);
    const q = contentSchema.jlptQuestions;
    const bank = ctx.content
      .select()
      .from(q)
      .where(and(eq(q.type, '文脈規定'), eq(q.reviewed, true)))
      .all()
      .map((r) => r.id);
    const unused = bank.filter((id) => !usedFirst.has(id));
    expect(unused).toHaveLength(1);
    expect(answers(second.id).map((a) => a.bankId)).toContain(unused[0]);
    const overview = mocksResponseSchema.parse((await call('GET', '/tests/mocks')).body);
    expect(level(overview, 'N4')?.mini.due).toBe(false);
    expect(level(overview, 'N4')?.mini.openTestId).toBe(second.id);
  });
});

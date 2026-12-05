/**
 * Mining API (specs.md S8.3, S11, S16). Dictionary rows: MINING_DICT of the test fixture.
 */
import { userSchema } from '@nihongo/db';
import { miningAddResponseSchema, miningParseResponseSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { lookup } from './mining/service';
import { completeLesson, unlockManually } from './services/lessons';
import { onServerStart } from './services/startup';
import { createTestContext, EXAMPLE_CONTENT, MINING_DICT } from './test-support/fixture';

const FIXTURE = { ...EXAMPLE_CONTENT, ...MINING_DICT };

function setup() {
  const ctx = createTestContext(FIXTURE);
  onServerStart(ctx);
  const app = createApp(loadConfig({}), { services: ctx });
  const post = async (path: string, body: unknown) =>
    (
      await app.request(`/api/mining${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    ).json();
  return { ctx, post };
}

describe('POST /api/mining/parse', () => {
  it('splits on this machine, finds dictionary words, marks known / queued / not found', async () => {
    const { ctx, post } = setup();
    unlockManually(ctx, 'v:9000002');
    completeLesson(ctx, ['v:9000002']); // 学校 is being learned
    const text = '学校の会議。\n学校で雨。';
    const res = miningParseResponseSchema.parse(await post('/parse', { text }));
    const byLemma = Object.fromEntries(res.words.map((w) => [w.lemma, w]));
    expect(byLemma.学校).toMatchObject({
      status: 'known',
      count: 2,
      entSeq: 9000002,
      reading: 'がっこう',
      sentence: '学校の会議。',
    });
    expect(byLemma.会議).toMatchObject({
      status: 'queued',
      entSeq: 9000003,
      form: '会議',
      jlptLevel: 'N5',
      meaningsEn: ['en:会議'],
    });
    expect(byLemma.雨).toMatchObject({
      status: 'not-in-dictionary',
      entSeq: null,
      sentence: '学校で雨。',
    });
    // particles are not words to learn
    expect(res.words.map((w) => w.lemma)).not.toContain('の');
  }, 30_000);

  it('keeps the spelling of the document when it is one of the entry spellings', () => {
    const { ctx } = setup();
    // written in kana in the document → stays kana (not turned into the kanji spelling)
    expect(lookup(ctx, 'かいぎ', 'かいぎ')?.form).toBe('かいぎ');
    expect(lookup(ctx, '会議', 'かいぎ')?.form).toBe('会議');
  });

  it('rejects empty and too long texts', async () => {
    const { post } = setup();
    expect(await post('/parse', { text: '' })).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });
    expect(await post('/parse', { text: 'あ'.repeat(20_001) })).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });
  });
});

describe('POST /api/mining/add', () => {
  it('queues the word first and keeps the context only in mining_entries (S11)', async () => {
    const { ctx, post } = setup();
    const res = miningAddResponseSchema.parse(
      await post('/add', {
        sourceLabel: 'ticket',
        sourceText: '学校の会議。',
        words: [
          {
            entSeq: 9000003,
            form: '会議',
            reading: 'かいぎ',
            surface: '会議',
            lemma: '会議',
            sentence: '学校の会議。',
          },
        ],
      }),
    );
    expect(res.results).toEqual([{ entSeq: 9000003, result: 'moved-up' }]);
    const entries = ctx.user.select().from(userSchema.miningEntries).all();
    expect(entries).toMatchObject([
      { sourceLabel: 'ticket', sentence: '学校の会議。', status: 'moved-up' },
    ]);
    // the personal item keeps no sentence (S8.3)
    const item = ctx.user.select().from(userSchema.userItems).all()[0];
    expect(JSON.stringify(item?.data)).not.toContain('学校の会議');
  });
});

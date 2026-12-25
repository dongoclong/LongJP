/**
 * Curriculum by lesson (specs.md S17) on the example content: lesson 1 = 学 + 学校,
 * lesson 2 = 晴 + 晴れ + the grammar point ～ている (no content in this fixture → pending).
 */
import {
  brseGroupsSchema,
  curriculumLessonSchema,
  curriculumResponseSchema,
  lessonsNextResponseSchema,
  unlockItemResponseSchema,
} from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson } from './services/lessons';
import {
  type ContentFixture,
  createTestContext,
  EXAMPLE_CONTENT,
  PHRASE_CONTENT,
} from './test-support/fixture';

const lesson = (n: number, title: string) => ({
  id: `l:n5-0${n}`,
  jlptLevel: 'N5',
  number: n,
  title,
  reviewed: false,
});
const entry = (
  lessonId: string,
  order: number,
  kind: string,
  itemId: string | null,
  label: string,
) => ({
  lessonId,
  itemId,
  entry: itemId ?? label,
  kind,
  label,
  order,
});
const PHRASE = PHRASE_CONTENT.phrases?.[0] as { itemId: string; ja: string; vi: string };
const FIXTURE: ContentFixture = {
  ...EXAMPLE_CONTENT,
  lessons: [lesson(1, 'Bài một'), lesson(2, 'Bài hai')],
  lessonItems: [
    entry('l:n5-01', 0, 'kanji', 'k:学', '学'),
    entry('l:n5-01', 1, 'vocab', 'v:9000002', '学校'),
    entry('l:n5-02', 0, 'kanji', 'k:晴', '晴'),
    entry('l:n5-02', 1, 'vocab', 'v:9000001', '晴れ'),
    entry('l:n5-02', 2, 'grammar', null, '～ている'),
  ],
};
// S19 (a): a phrase using the lesson's grammar, placed after it by the build
const WITH_PHRASE: ContentFixture = {
  ...FIXTURE,
  items: [...(FIXTURE.items ?? []), ...(PHRASE_CONTENT.items ?? []).slice(0, 1)],
  phrases: [PHRASE],
  lessonItems: [
    ...(FIXTURE.lessonItems ?? []),
    entry('l:n5-02', 3, 'phrase', PHRASE.itemId, PHRASE.ja),
  ],
};

function setup(fixture = FIXTURE) {
  const ctx = createTestContext(fixture);
  const app = createApp(loadConfig({}), { services: ctx });
  const get = async (path: string) => {
    const res = await app.request(`/api${path}`);
    return { status: res.status, body: await res.json() };
  };
  return { ctx, get };
}

describe('GET /api/curriculum', () => {
  it('lists the lessons of a level with their progress', async () => {
    const { ctx, get } = setup();
    completeLesson(ctx, ['k:学']);
    const res = curriculumResponseSchema.parse((await get('/curriculum?level=N5')).body);
    expect(res.levels).toEqual(['N5']);
    expect(res.lessons.map((l) => [l.number, l.title, l.counts])).toEqual([
      [1, 'Bài một', { total: 2, learned: 1, available: 0, locked: 1, pending: 0 }],
      [2, 'Bài hai', { total: 3, learned: 0, available: 1, locked: 1, pending: 1 }],
    ]);
  });

  it('lesson detail: entries with status, pending grammar, phrases, neighbours', async () => {
    const { get } = setup(WITH_PHRASE);
    const res = curriculumLessonSchema.parse((await get('/curriculum/lessons/l:n5-02')).body);
    expect(res).toMatchObject({ number: 2, prevId: 'l:n5-01', nextId: null });
    expect(res.entries.map((e) => [e.kind, e.label, e.status])).toEqual([
      ['kanji', '晴', 'available'],
      ['vocab', '晴れ', 'locked'],
      ['grammar', '～ている', null],
      ['phrase', PHRASE.ja, 'available'],
    ]);
    expect(res.entries[0]?.meaning).toContain('trời nắng');
    expect(res.entries[3]?.meaning).toBe(PHRASE.vi);
    expect((await get('/curriculum/lessons/l:n5-99')).status).toBe(404);
  });
});

describe('GET /api/lessons/next?lesson=', () => {
  it('"Học bài này" takes the batch from that lesson only', async () => {
    const { get } = setup();
    const all = lessonsNextResponseSchema.parse((await get('/lessons/next')).body);
    expect(all.batch?.itemIds[0]).toBe('k:晴'); // the fixture's global order
    const two = lessonsNextResponseSchema.parse((await get('/lessons/next?lesson=l:n5-01')).body);
    expect(two.batch?.itemIds).toEqual(['k:学']);
    expect(two.available).toBe(1);
    expect((await get('/lessons/next?lesson=l:n5-09')).status).toBe(404);
  });
});

describe('POST /api/items/:id/unlock ("học vượt", S1.3)', () => {
  it('a locked word of a lesson becomes available and joins that lesson queue', async () => {
    const { ctx, get } = setup();
    const app = createApp(loadConfig({}), { services: ctx });
    const unlock = (id: string) =>
      app.request(`/api/items/${encodeURIComponent(id)}/unlock`, { method: 'POST' });

    const res = await unlock('v:9000001');
    expect(res.status).toBe(200);
    expect(unlockItemResponseSchema.parse(await res.json())).toEqual({
      itemId: 'v:9000001',
      status: 'available',
    });
    const two = lessonsNextResponseSchema.parse((await get('/lessons/next?lesson=l:n5-02')).body);
    expect(two.available).toBe(2); // 晴 + the word learned ahead
    // already learnable → unchanged; unknown → 404
    expect(((await (await unlock('k:晴')).json()) as { status: string }).status).toBe('available');
    expect((await unlock('k:無')).status).toBe(404);
  });
});

describe('IT words by project stage (S17)', () => {
  const HARE = 'v:9000001';
  const SCHOOL = 'v:9000002';
  const tagged: ContentFixture = {
    ...FIXTURE,
    items: (FIXTURE.items ?? []).map((i) =>
      i.id === HARE || i.id === SCHOOL ? { ...i, tags: ['it', 'stage-test'] } : i,
    ),
  };

  it('groups the words, unlocks a whole stage and teaches only that stage', async () => {
    const { ctx, get } = setup(tagged);
    const groups = async () => brseGroupsSchema.parse((await get('/curriculum/brse')).body).groups;
    const [group, ...others] = await groups();
    expect(others).toEqual([]);
    expect(group).toMatchObject({ stage: 'stage-test', counts: { total: 2, locked: 2 } });
    expect(group?.entries.map((e) => e.itemId).sort()).toEqual([HARE, SCHOOL]);
    const next = async (query: string) =>
      lessonsNextResponseSchema.parse((await get(`/lessons/next?${query}`)).body);
    expect((await next('stage=stage-test')).batch).toBeNull();

    const app = createApp(loadConfig({}), { services: ctx });
    const res = await app.request('/api/curriculum/brse/stage-test/unlock', { method: 'POST' });
    expect(brseGroupsSchema.parse(await res.json()).groups[0]?.counts.available).toBe(2);
    expect((await next('stage=stage-test')).batch?.itemIds.sort()).toEqual([HARE, SCHOOL]);
    // the words belong to two lessons, but a stage is taught together
    expect((await get('/lessons/next?stage=stage-nope')).status).toBe(400);
    const missing = await app.request('/api/curriculum/brse/stage-design/unlock', {
      method: 'POST',
    });
    expect(missing.status).toBe(404);
  });
});

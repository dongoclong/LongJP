/**
 * Study card extras on word items (specs.md S20): Hán Việt per kanji, example sentences.
 * Sentence 今日は晴れています。 comes from docs/business.md; the other sentence and the Vietnamese
 * text are placeholders ("vi:…"), not real Tatoeba data.
 */
import { itemDetailSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { type ContentFixture, createTestContext, EXAMPLE_CONTENT } from './test-support/fixture';

const HARE = 'v:9000001';
const word = (rank: number, id: string, start = 3) => ({
  sentenceId: id,
  itemId: HARE,
  start,
  length: 2,
  checked: false,
  rank,
});
const FIXTURE: ContentFixture = {
  ...EXAMPLE_CONTENT,
  sentences: [
    { itemId: 's:tatoeba:1', ja: '今日は晴れています。' },
    { itemId: 's:tatoeba:2', ja: 'placeholder 晴れ', vi: 'vi:placeholder' },
    { itemId: 's:tatoeba:3', ja: 'placeholder 2 晴れ' },
  ],
  sentenceWords: [
    word(0, 's:tatoeba:1'),
    word(1, 's:tatoeba:3', 14),
    word(2, 's:tatoeba:2', 12),
  ],
};

async function detail(id: string) {
  const app = createApp(loadConfig({}), { services: createTestContext(FIXTURE) });
  const res = await app.request(`/api/items/${encodeURIComponent(id)}`);
  return itemDetailSchema.parse(await res.json()).vocab;
}

describe('word study card (S20)', () => {
  it('Hán Việt of each kanji the kanji table has; other characters are left out', async () => {
    expect((await detail(HARE))?.kanjiHanViet).toEqual([{ char: '晴', hanViet: ['tình'] }]);
    // 校 is not in the kanji table
    expect((await detail('v:9000002'))?.kanjiHanViet).toEqual([{ char: '学', hanViet: ['học'] }]);
    expect((await detail('v:9000003'))?.kanjiHanViet).toEqual([]);
  });

  it('at most 2 example sentences, ones with Vietnamese first, then by rank', async () => {
    expect((await detail(HARE))?.examples).toEqual([
      { id: 's:tatoeba:2', ja: 'placeholder 晴れ', vi: 'vi:placeholder', start: 12, length: 2 },
      { id: 's:tatoeba:1', ja: '今日は晴れています。', vi: null, start: 3, length: 2 },
    ]);
    expect((await detail('v:9000002'))?.examples).toEqual([]);
  });
});

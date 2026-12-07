/**
 * "Duyệt nghĩa" (specs.md S16 phần 2): drafts in content/overrides/meanings-vi are listed and
 * edited in place. Uses a temp copy of content/_examples/vocab-overrides.yaml (晴れ, 学校
 * reviewed; 会議 a draft) and the matching words of EXAMPLE_CONTENT.
 */
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { meaningDraftsResponseSchema } from '@nihongo/shared';
import { vocabOverrideSchema } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from './app';
import { loadConfig } from './config';
import { createTestContext } from './test-support/fixture';

const EXAMPLE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../content/_examples/vocab-overrides.yaml',
);

function setup(withDir = true) {
  const dir = mkdtempSync(path.join(tmpdir(), 'meanings-vi-'));
  copyFileSync(EXAMPLE, path.join(dir, 'n5.yaml'));
  const app = createApp(loadConfig({}), {
    services: createTestContext(),
    meaningsDir: withDir ? dir : null,
  });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/meanings${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  const file = () => readFileSync(path.join(dir, 'n5.yaml'), 'utf8');
  return { call, file };
}

describe('/api/meanings', () => {
  it('lists only drafts, with the JMdict glosses and level from content.db', async () => {
    const { call } = setup();
    const r = meaningDraftsResponseSchema.parse((await call('GET', '/drafts?level=N5')).body);
    expect(r.drafts).toEqual([
      {
        form: '会議',
        reading: 'かいぎ',
        meaningsVi: ['cuộc họp', 'họp'],
        meaningsEn: ['en:会議'],
        jlptLevel: 'N5',
        itemId: 'v:9000003',
      },
    ]);
    expect(r.counts).toEqual([{ level: 'N5', count: 1 }]);
    expect(r.reviewed).toBe(2);
  });

  it('accept writes Long’s meanings + reviewed: true in place, comments and other keys kept', async () => {
    const { call, file } = setup();
    const before = file();
    const r = await call('POST', '/review', {
      form: '会議',
      reading: 'かいぎ',
      meaningsVi: ['cuộc họp', ' họp '],
    });
    expect(r).toEqual({ status: 200, body: { file: 'n5.yaml' } });
    const after = file();
    expect(after.split('\n')[0]).toBe(before.split('\n')[0]); // header comment
    const list = parse(after) as Record<string, unknown>[];
    expect(list[2]).toMatchObject({
      form: '会議',
      meaningsVi: ['cuộc họp', 'họp'],
      tracks: ['jlpt', 'brse'],
      source: 'ai-draft',
      reviewed: true,
    });
    for (const e of list) expect(vocabOverrideSchema.safeParse(e).success).toBe(true);
    const drafts = meaningDraftsResponseSchema.parse((await call('GET', '/drafts')).body);
    expect(drafts.drafts).toEqual([]);
  });

  it('never edits a reviewed entry; unknown word → 404; reject removes the draft', async () => {
    const { call, file } = setup();
    const reviewed = await call('POST', '/review', {
      form: '晴れ',
      reading: 'はれ',
      meaningsVi: ['x'],
    });
    expect(reviewed.status).toBe(409);
    expect((await call('POST', '/reject', { form: '学校', reading: 'がっこう' })).status).toBe(409);
    expect((await call('POST', '/reject', { form: '雨', reading: 'あめ' })).status).toBe(404);

    expect((await call('POST', '/reject', { form: '会議', reading: 'かいぎ' })).status).toBe(200);
    const list = parse(file()) as { form: string }[];
    expect(list.map((e) => e.form)).toEqual(['晴れ', '学校']);
  });

  it('without a content folder: nothing to review, writing refused', async () => {
    const { call } = setup(false);
    const r = meaningDraftsResponseSchema.parse((await call('GET', '/drafts')).body);
    expect(r).toEqual({ drafts: [], counts: [], reviewed: 0 });
    const w = await call('POST', '/review', { form: '会議', reading: 'かいぎ', meaningsVi: ['x'] });
    expect(w.status).toBe(409);
  });
});

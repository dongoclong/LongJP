/**
 * Duyệt nội dung (specs.md S19) through the HTTP API, on a temporary copy of real content files
 * (content/grammar/n4.yaml, content/passages/n5.yaml – turned back into drafts, whatever has been
 * approved in the repo) and content/_examples (reviewed).
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  approveDraftResponseSchema,
  contentDraftsResponseSchema,
  type ReviewKind,
} from '@nihongo/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from './app';
import { loadConfig } from './config';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const dirs: string[] = [];

function setup(withDir = true) {
  const dir = mkdtempSync(path.join(tmpdir(), 'content-review-'));
  dirs.push(dir);
  const copy = (from: string, to: string) => {
    mkdirSync(path.dirname(path.join(dir, to)), { recursive: true });
    cpSync(path.join(repo, from), path.join(dir, to));
  };
  const copyAsDrafts = (from: string, to: string) => {
    copy(from, to);
    const file = path.join(dir, to);
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replace(/^( *)reviewed: true$/gm, '$1reviewed: false'),
    );
  };
  copyAsDrafts('content/grammar/n4.yaml', 'grammar/n4.yaml');
  copyAsDrafts('content/passages/n5.yaml', 'passages/n5.yaml');
  copy('content/_examples/rules.yaml', 'rules/examples.yaml'); // reviewed + draft rules
  copy('content/ids.snapshot.txt', 'ids.snapshot.txt');
  // passages count as never accepted, whatever the repo snapshot holds by now
  const snapshot = path.join(dir, 'ids.snapshot.txt');
  writeFileSync(
    snapshot,
    readFileSync(snapshot, 'utf8')
      .split('\n')
      .filter((line) => !line.startsWith('rd:'))
      .join('\n'),
  );
  const app = createApp(loadConfig({}), { contentDir: withDir ? dir : null });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/content-review${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as unknown };
  };
  const list = async (kind: ReviewKind) =>
    contentDraftsResponseSchema.parse((await call('GET', `?kind=${kind}`)).body);
  const read = (file: string) => readFileSync(path.join(dir, file), 'utf8');
  const entry = (file: string, id: string) =>
    (parse(read(file)) as Record<string, unknown>[]).find((e) => e.id === id) as Record<
      string,
      unknown
    > & { questions: { reviewed?: boolean }[] };
  return { dir, call, list, read, entry };
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('listing drafts', () => {
  it('counts drafts per kind; grammar in syllabus order; reviewed entries never listed', async () => {
    const { list, read } = setup();
    const g = await list('grammar');
    expect(g.available).toBe(true);
    const passages = (parse(read('passages/n5.yaml')) as unknown[]).length;
    expect(g.counts).toMatchObject({ grammar: 86, passages, exercises: 0 });
    expect(g.drafts[0]).toMatchObject({ id: 'g:n-desu', kind: 'grammar', file: 'grammar/n4.yaml' });
    expect(g.drafts.map((d) => d.data.syllabusOrder)).toEqual(
      [...g.drafts.map((d) => d.data.syllabusOrder)].sort((a, b) => Number(a) - Number(b)),
    );
    expect(g.drafts[0]?.yaml).toContain('id: g:n-desu');
    // the example file has reviewed and draft rules: only drafts are listed
    const rules = await list('rules');
    expect(rules.drafts.length).toBe(rules.counts.rules);
    expect(rules.drafts.every((d) => d.data.reviewed === false)).toBe(true);
  });

  it('questions from the easiest level up, in file order within a level', async () => {
    const { list, dir } = setup();
    mkdirSync(path.join(dir, 'questions'));
    for (const level of ['N2', 'N3', 'N5']) {
      const entry = (n: number) =>
        `- id: q:${level}-${n}\n  jlptLevel: ${level}\n  reviewed: false\n`;
      writeFileSync(path.join(dir, `questions/${level}.yaml`), entry(2) + entry(1));
    }
    expect((await list('questions')).drafts.map((d) => d.id)).toEqual(
      ['N5', 'N3', 'N2'].flatMap((l) => [`q:${l}-2`, `q:${l}-1`]),
    );
  });

  it('no content/ folder (the server on the internet) → nothing to review, nothing written', async () => {
    const { list, call } = setup(false);
    expect((await list('grammar')).available).toBe(false);
    expect((await call('POST', '/approve', { id: 'g:n-desu' })).status).toBe(409);
  });
});

describe('approving', () => {
  it('as it is: reviewed true on the entry and its questions, comments and the rest kept', async () => {
    const { call, read, entry } = setup();
    const before = read('grammar/n4.yaml');
    const r = await call('POST', '/approve', { id: 'g:itadaku' });
    expect(r.status).toBe(200);
    expect(approveDraftResponseSchema.parse(r.body)).toEqual({
      id: 'g:itadaku',
      file: 'grammar/n4.yaml',
      newId: false, // accepted into ids.snapshot.txt earlier
    });
    const e = entry('grammar/n4.yaml', 'g:itadaku');
    expect(e.reviewed).toBe(true);
    expect(e.questions.every((q) => q.reviewed === true)).toBe(true);
    expect(entry('grammar/n4.yaml', 'g:te-itadaku').reviewed).toBe(false);
    const after = read('grammar/n4.yaml');
    expect(after).toContain('# --- Bài 41 – Cho–nhận lịch sự');
    // only the reviewed flags of this entry changed: the entry + its 2 questions
    const old = before.split('\n');
    const now = after.split('\n');
    expect(now.length).toBe(old.length);
    const changed = now.flatMap((line, i) => (line === old[i] ? [] : [[old[i], line]]));
    expect(changed).toHaveLength(3);
    for (const [was, is] of changed) {
      expect(was).toMatch(/reviewed: false$/);
      expect(is).toBe(was?.replace('false', 'true'));
    }
    expect((await call('POST', '/approve', { id: 'g:itadaku' })).status).toBe(409);
  });

  it('with edits: written when valid; a new ID is flagged for --accept-ids', async () => {
    const { call, list, entry } = setup();
    const draft = (await list('passages')).drafts[0];
    if (!draft) throw new Error('no passage draft');
    const edited = draft.yaml.replace(/^vi: .*$/m, 'vi: "Tóm tắt đã sửa."');
    const r = await call('POST', '/approve', { id: draft.id, yaml: edited });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(approveDraftResponseSchema.parse(r.body).newId).toBe(true);
    expect(entry(draft.file, draft.id)).toMatchObject({ vi: 'Tóm tắt đã sửa.', reviewed: true });
  });

  it('refuses a changed ID, broken YAML or an entry the schema rejects – the file stays as it was', async () => {
    const { call, list, read } = setup();
    const draft = (await list('grammar')).drafts[0];
    if (!draft) throw new Error('no grammar draft');
    const before = read(draft.file);
    for (const yaml of [
      draft.yaml.replace(`id: ${draft.id}`, 'id: g:other'),
      'id: [unclosed',
      draft.yaml.replace(/^pattern: .*$/m, ''),
    ]) {
      expect((await call('POST', '/approve', { id: draft.id, yaml })).status).toBe(400);
    }
    expect(read(draft.file)).toBe(before);
    expect((await call('POST', '/approve', { id: 'g:nope' })).status).toBe(404);
  });
});

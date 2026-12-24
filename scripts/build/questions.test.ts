/** JLPT question bank: schema rules and content.db rows (specs.md S19 "Chi tiết (g)"). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bankQuestionSchema, CONTENT_FILE_KINDS } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { contentDir } from '../lib/paths';
import { bankQuestionRows } from './questions';

const examples = CONTENT_FILE_KINDS.questions.parse(
  parse(readFileSync(path.join(contentDir, '_examples', 'questions.yaml'), 'utf8')),
);
const byId = (id: string) => {
  const q = examples.find((x) => x.id === id);
  if (!q) throw new Error(id);
  return q;
};
const issues = (value: unknown) => {
  const r = bankQuestionSchema.safeParse(value);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
};

describe('bankQuestionSchema', () => {
  it('needs exactly one blank for 文脈規定', () => {
    const q = byId('q:example-bunmyaku');
    expect(issues(q)).toEqual([]);
    expect(issues({ ...q, sentenceJa: '（　）と（　）' })[0]).toMatch(/^sentenceJa/);
    expect(issues({ ...q, answer: 5 })[0]).toMatch(/^answer/);
  });

  it('needs one underlined part for 言い換え類義', () => {
    const q = byId('q:example-iikae');
    expect(issues({ ...q, sentenceJa: 'この部屋はせまいです。' })[0]).toMatch(/^sentenceJa/);
  });

  it('rejects explanations that point at a choice by number (tests shuffle the choices)', () => {
    const q = byId('q:example-bunmyaku');
    expect(issues({ ...q, explanationVi: 'Câu 2 cần ひいて.' })[0]).toMatch(/^explanationVi/);
    expect(issues({ ...q, explanationVi: 'Bị cảm là かぜをひく.' })).toEqual([]);
  });

  it('checks the ★ slots and the order of 文の組み立て', () => {
    const q = byId('q:example-kumitate');
    expect(issues({ ...q, sentenceJa: '[_] [_] [_] [_]' })[0]).toMatch(/^sentenceJa/);
    expect(issues({ ...q, order: [1, 1, 2, 3] })[0]).toMatch(/^order/);
  });

  it('matches the blanks of 文章の文法 to the passage', () => {
    const q = byId('q:example-bunshou');
    if (q.type !== '文章の文法') throw new Error('type');
    expect(issues({ ...q, blanks: q.blanks.slice(0, 1) })[0]).toMatch(/^blanks/);
    expect(issues({ ...q, blanks: [...q.blanks, q.blanks[0]] })[0]).toMatch(/^passageJa/);
  });

  it('gives spoken-choice listening sections three choices', () => {
    const q = byId('q:example-choukai');
    expect(issues({ ...q, choices: ['a', 'b', 'c', 'd'] })[0]).toMatch(/^choices/);
    expect(issues({ ...q, section: '課題理解' })[0]).toMatch(/^choices/);
    expect(issues({ ...q, lines: [{ speaker: 'x', ja: 'はい' }] })[0]).toMatch(/^lines/);
  });
});

describe('bankQuestionRows', () => {
  const warnings: string[] = [];
  const errors: string[] = [];
  const rows = bankQuestionRows(examples, {
    // only 予約 is "built" in this test
    resolveWord: (form) => (form === '予約' ? 1 : form === '都合' ? 2 : null),
    isBuilt: (id) => id === 'v:1' || id === 'g:te-oku',
    warn: (m) => warnings.push(m),
    error: (m) => errors.push(m),
  });
  const row = (id: string) => rows.find((r) => r.id === id);

  it('resolves the target word or grammar to the card owner (S10.1)', () => {
    expect(row('q:example-bunmyaku')?.itemId).toBe('v:1');
    expect(row('q:example-bunpou')?.itemId).toBe('g:te-oku');
    expect(row('q:example-youhou')?.itemId).toBeNull();
    expect(warnings).toEqual(['question q:example-youhou: word 都合【つごう】 is not built']);
    expect(errors).toEqual([]);
  });

  it('stores the ★ choice as the answer and keeps only the body in data', () => {
    const q = row('q:example-kumitate');
    expect(q?.answer).toBe(1); // order [2, 4, 1, 3]: the third slot holds choice 1
    expect(q?.data).toEqual({
      sentenceJa: 'わたしは　[_]　[_]　[★]　[_]　つもりです。',
      choices: ['日本で', '大学を', 'はたらく', '出たら'],
      order: [2, 4, 1, 3],
    });
    expect(row('q:example-bunshou')?.answer).toBeNull();
    expect(row('q:example-choukai')).toMatchObject({ section: '即時応答', answer: 1 });
  });

  it('reports an unknown grammar point as a build error', () => {
    const errs: string[] = [];
    bankQuestionRows([byId('q:example-bunpou')], {
      resolveWord: () => null,
      isBuilt: () => false,
      warn: () => {},
      error: (m) => errs.push(m),
    });
    expect(errs).toEqual(['question q:example-bunpou: unknown grammar g:te-oku']);
  });
});

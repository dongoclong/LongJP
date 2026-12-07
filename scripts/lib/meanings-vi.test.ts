/** Words from content/_examples/vocab-overrides.yaml; English glosses are placeholders. */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { vocabOverrideSchema } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  appendDrafts,
  cleanMeanings,
  estimateTokens,
  existingKeys,
  type MeaningCandidate,
  pickCandidates,
} from './meanings-vi';

const word = (form: string, reading: string): MeaningCandidate => ({
  form,
  reading,
  meaningsEn: [`en:${form}`],
  pos: ['n'],
});
const ROWS = [word('晴れ', 'はれ'), word('学校', 'がっこう'), word('会議', 'かいぎ')];

describe('meaning drafts', () => {
  it('skips words that already have a draft or a reviewed meaning, keeps order, obeys limit', () => {
    const picked = pickCandidates(ROWS, new Set(['晴れ|はれ']), 1);
    expect(picked.map((w) => w.form)).toEqual(['学校']);
    expect(pickCandidates([...ROWS, ROWS[1] as MeaningCandidate], new Set(), 10)).toHaveLength(3);
  });

  it('estimates one request per 40 words', () => {
    const many = Array.from({ length: 81 }, () => ROWS[0] as MeaningCandidate);
    const e = estimateTokens(many);
    expect(e.requests).toBe(3);
    expect(e.inputTokens).toBeGreaterThan(0);
  });

  it('cleans AI meanings: trimmed, unique, at most 3', () => {
    expect(cleanMeanings([' trời nắng ', 'nắng', 'nắng', '', 'a', 'b'])).toEqual([
      'trời nắng',
      'nắng',
      'a',
    ]);
  });

  it('appends drafts as ai-draft / reviewed:false, valid override entries, comments kept', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'meanings-'));
    const file = path.join(dir, 'n5.yaml');
    appendDrafts(file, [{ form: '晴れ', reading: 'はれ', meaningsVi: ['trời nắng', 'nắng'] }]);
    const text = readFileSync(file, 'utf8');
    expect(text).toMatch(/^# Nghĩa tiếng Việt NHÁP/);
    writeFileSync(file, `${text}# Long's note\n`);
    appendDrafts(file, [{ form: '学校', reading: 'がっこう', meaningsVi: ['trường học'] }]);
    const after = readFileSync(file, 'utf8');
    expect(after).toContain("# Long's note");
    expect(after).toContain('meaningsVi: [ trời nắng, nắng ]');
    const list = parse(after) as unknown[];
    expect(list).toHaveLength(2);
    for (const e of list) expect(vocabOverrideSchema.safeParse(e).success).toBe(true);
    expect(list[1]).toMatchObject({ source: 'ai-draft', reviewed: false });
    expect(existingKeys(dir)).toEqual(new Set(['晴れ|はれ', '学校|がっこう']));
  });
});

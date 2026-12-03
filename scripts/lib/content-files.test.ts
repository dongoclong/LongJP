import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { listYamlFiles, loadContentFile, validateContentTree } from './content-files';
import { contentDir } from './paths';

describe('content/_examples', () => {
  it('every example file validates against its schema', () => {
    const examples = listYamlFiles(contentDir, { includeUnderscoreDirs: true }).filter((f) =>
      f.startsWith('_examples/'),
    );
    expect(examples).toHaveLength(10);
    for (const file of examples) {
      const { issues } = loadContentFile(contentDir, file);
      expect(issues, file).toEqual([]);
    }
  });

  it('build-style listing skips directories starting with "_"', () => {
    const files = listYamlFiles(contentDir, { includeUnderscoreDirs: false });
    expect(files.some((f) => f.startsWith('_'))).toBe(false);
  });
});

describe('validateContentTree', () => {
  let dir: string;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  function tree(files: Record<string, string>) {
    dir = mkdtempSync(path.join(tmpdir(), 'content-'));
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      writeFileSync(path.join(dir, rel), text);
    }
    return validateContentTree(dir);
  }

  const phrase = (id: string) => `
- id: ${id}
  tracks: [brse]
  jlptLevel: null
  register: business-chat
  situation: "s"
  ja: "了解です"
  vi: "Đã hiểu"
  source: own
  reviewed: false
`;

  it('reports duplicate IDs across files', () => {
    const { issues } = tree({ 'phrases/a.yaml': phrase('p:ok'), 'phrases/b.yaml': phrase('p:ok') });
    expect(issues).toEqual([
      { file: 'phrases/b.yaml', message: 'duplicate ID p:ok (first in phrases/a.yaml)' },
    ]);
  });

  it('reports schema errors with a readable path', () => {
    const { issues } = tree({ 'phrases/a.yaml': phrase('p:ok').replace('business-chat', 'slack') });
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toMatch(/^\[0\]\.register: /);
  });

  it('rejects unknown keys (typos) and bad IDs', () => {
    const { issues } = tree({
      'phrases/a.yaml': `${phrase('p:Bad_Slug')}  reviwed: true\n`,
    });
    const messages = issues.map((i) => i.message).join('\n');
    expect(messages).toMatch(/\[0\]\.id/);
    expect(messages).toMatch(/reviwed/);
  });

  it('rejects YAML in a location without a schema', () => {
    const { issues } = tree({ 'random/x.yaml': '[]' });
    expect(issues[0]?.message).toMatch(/no schema/);
  });

  it('requires grammar question IDs to belong to the grammar item', () => {
    const { issues } = tree({
      'grammar/n5.yaml': `
- id: g:te-iru
  jlptLevel: N5
  syllabusOrder: 1
  tracks: [jlpt]
  register: neutral
  pattern: "～ている"
  structure: "Vて + いる"
  explanationVi: "x"
  examples: [{ ja: "a", vi: "b", register: neutral }]
  questions:
    - { id: "g:other#q1", sentence: "s", vi: "v", accepted: ["a"], source: own, reviewed: true }
  source: own
  reviewed: true
`,
    });
    expect(issues.map((i) => i.message)).toEqual(['[0].questions[0].id: must be "g:te-iru#q<n>"']);
  });
});

import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { syllabusSchema } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import { contentDir, sourcesDir } from '../lib/paths';
import { assembleContent, type LoadedSources } from './assemble';
import { loadAuthoredContent } from './authored';
import { checkIdSnapshot, findRequireCycles, formatSnapshot, parseSnapshot } from './checks';
import { resolveHanViet } from './kanji';
import { loadJlptLists, resolveListRow } from './lists';
import { BuildState } from './model';
import { type JmdictWord, loadJmdict, loadKanjidic, loadKradfile, loadUnihan } from './sources';
import { formatSyllabusYaml, syllabusFromLists } from './syllabus';
import { WordIndex } from './word-index';

// Japanese values below come from content/_examples (reviewed by Long); entry numbers are synthetic.
const word = (entSeq: number, kanji: string[], kana: string[], common = true): JmdictWord => ({
  entSeq,
  kanji: kanji.map((text) => ({ text, common })),
  kana: kana.map((text) => ({ text, common, appliesToKanji: ['*'] })),
  senses: [],
  common,
});

describe('WordIndex.resolve', () => {
  const index = new WordIndex([
    word(1, ['学校'], ['がっこう']),
    word(2, ['晴れ'], ['はれ']),
    word(3, ['晴'], ['はれ'], false),
  ]);

  it('resolves form + reading to one entry', () => {
    expect(index.resolve('学校', 'がっこう', { strict: true })).toMatchObject({
      entSeq: 1,
      status: 'unique',
    });
  });

  it('matches readings across hiragana/katakana', () => {
    expect(index.resolve('学校', 'ガッコウ', { strict: true }).entSeq).toBe(1);
  });

  it('reports not-found instead of guessing', () => {
    expect(index.resolve('学校', 'はれ', { strict: false })).toMatchObject({
      entSeq: null,
      status: 'not-found',
    });
  });

  it('strict mode refuses ambiguous kana-only lookups; non-strict narrows by commonness', () => {
    expect(index.resolve('はれ', 'はれ', { strict: true })).toMatchObject({
      entSeq: null,
      status: 'ambiguous',
      candidates: [2, 3],
    });
    expect(index.resolve('はれ', 'はれ', { strict: false })).toMatchObject({
      entSeq: 2,
      status: 'narrowed',
    });
  });
});

describe('resolveHanViet priority', () => {
  const unihan = { vietnamese: new Map([['學', ['học']]]), variants: new Map([['学', ['學']]]) };

  it('reviewed override wins', () => {
    expect(resolveHanViet('学', { override: ['học'], unihan })).toEqual({
      values: ['học'],
      source: 'override',
    });
  });

  it('falls back to the Unihan reading of a variant (学 → 學)', () => {
    expect(resolveHanViet('学', { unihan })).toEqual({
      values: ['học'],
      source: 'unihan-variant:學',
    });
  });

  it('reports missing when no source has it', () => {
    expect(resolveHanViet('晴', { unihan })).toEqual({ values: [], source: null });
  });
});

describe('syllabus generated from the lists (specs.md S9)', () => {
  const row = (form: string, reading: string, entSeq: number | null) => ({
    form,
    reading,
    note: '',
    level: 'N5' as const,
    resolution: {
      entSeq,
      status: entSeq === null ? ('not-found' as const) : ('unique' as const),
      candidates: entSeq === null ? [] : [entSeq],
    },
  });
  const lists = {
    kanjiByLevel: new Map([['N5' as const, ['学', '生']]]),
    vocabByLevel: new Map([
      [
        'N5' as const,
        [
          row('学校', 'がっこう', 1),
          row('学校', 'ガッコウ', 1),
          row('先生', 'がっこう', null),
          row('先生', 'せんせい', 2),
        ],
      ],
    ]),
    levelBySeq: new Map(),
    levelByKanji: new Map(),
    aliasErrors: [],
  };
  const generated = syllabusFromLists('N5', lists, 'test');

  it('keeps one row per dictionary entry and leaves out rows with no entry', () => {
    expect(generated.content.kanji).toEqual(['k:学', 'k:生']);
    expect(generated.content.vocab).toEqual([
      { form: '学校', reading: 'がっこう' },
      { form: '先生', reading: 'せんせい' },
    ]);
    expect(generated.excluded).toEqual(['先生【がっこう】']);
    expect(generated.content).toMatchObject({ complete: false, grammar: [] });
  });

  it('writes YAML that passes the content schema', () => {
    const yaml = formatSyllabusYaml(generated, ['header']);
    expect(syllabusSchema.parse(parseYaml(yaml))).toEqual(generated.content);
    expect(yaml).toContain('#   先生【がっこう】');
  });
});

describe('requires graph', () => {
  it('finds cycles', () => {
    expect(
      findRequireCycles([
        { fromId: 'k:晴', toId: 'rad:青' },
        { fromId: 'rad:青', toId: 'k:晴' },
      ]),
    ).toEqual([['k:晴', 'rad:青', 'k:晴']]);
  });

  it('accepts a DAG', () => {
    expect(
      findRequireCycles([
        { fromId: 'v:1', toId: 'k:晴' },
        { fromId: 'k:晴', toId: 'rad:青' },
        { fromId: 'v:1', toId: 'rad:青' },
      ]),
    ).toEqual([]);
  });
});

describe('ID snapshot (specs.md S6)', () => {
  const stateWith = (ids: string[]) => {
    const s = new BuildState();
    for (const id of ids) s.items.set(id, { id } as never);
    return s;
  };

  it('fails when an ID disappears without a migration', () => {
    const s = stateWith(['k:晴']);
    expect(checkIdSnapshot(s, ['k:晴', 'r:phonetic-sei'], []).missing).toEqual(['r:phonetic-sei']);
    expect(s.report.errors[0]).toMatch(/r:phonetic-sei disappeared/);
  });

  it('accepts a rename recorded in content/migrations', () => {
    const s = stateWith(['r:phonetic-sei-ao']);
    const migration = {
      id: '20270115-rename',
      reason: 'x',
      renames: [{ from: 'r:phonetic-sei', to: 'r:phonetic-sei-ao' }],
      merges: [],
    };
    expect(checkIdSnapshot(s, ['r:phonetic-sei'], [migration]).missing).toEqual([]);
    expect(s.report.errors).toEqual([]);
  });

  it('round-trips the snapshot file format', () => {
    expect(parseSnapshot(formatSnapshot(['k:晴', 'k:学']))).toEqual(['k:学', 'k:晴']);
  });
});

// Needs the real sources (pnpm content:download); skipped in CI where .cache is absent.
const haveSources = existsSync(path.join(sourcesDir, 'jmdict-eng.json.zip'));

// two full builds from JMdict: well over the 5 s default when every package runs its tests at once
describe.skipIf(!haveSources)('assembleContent with real sources', { timeout: 60_000 }, () => {
  const jmdict = haveSources ? loadJmdict() : null;
  const load = (): LoadedSources => {
    if (!jmdict) throw new Error('no sources');
    const index = new WordIndex(jmdict.words);
    return {
      index,
      words: index.bySeq,
      lists: loadJlptLists(contentDir, index),
      kanjidic: loadKanjidic().chars,
      kradfile: loadKradfile(),
      unihan: loadUnihan(),
    };
  };

  it('builds the same item IDs twice in a row (ID stability)', () => {
    const authored = loadAuthoredContent(contentDir);
    const a = assembleContent(authored, load());
    const b = assembleContent(authored, load());
    expect(a.report.errors).toEqual([]);
    expect([...a.items.keys()].sort()).toEqual([...b.items.keys()].sort());
    expect(a.items.size).toBeGreaterThan(700);
  });

  it('applies the example content: reviewed overrides, rules, links, reviewed gate', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'content-'));
    try {
      cpSync(path.join(contentDir, 'lists'), path.join(dir, 'lists'), { recursive: true });
      const ex = (f: string) => path.join(contentDir, '_examples', f);
      cpSync(ex('rules.yaml'), path.join(dir, 'rules', 'examples.yaml'));
      cpSync(ex('kanji-overrides.yaml'), path.join(dir, 'overrides', 'kanji', 'examples.yaml'));
      cpSync(
        ex('vocab-overrides.yaml'),
        path.join(dir, 'overrides', 'meanings-vi', 'examples.yaml'),
      );
      cpSync(ex('grammar.yaml'), path.join(dir, 'grammar', 'n5.yaml'));

      const state = assembleContent(loadAuthoredContent(dir), load());
      // 学 is N5: its reviewed override applies.
      expect(state.rows.get('kanji')?.get('k:学')).toMatchObject({
        meaningsVi: ['học', 'học vấn'],
        taughtOn: ['ガク'],
      });
      // The reviewed rule is an item and lists 学 as an example.
      expect(state.items.get('r:sound-change-sokuon')?.reviewed).toBe(true);
      expect([...state.ruleItems.values()]).toContainEqual(
        expect.objectContaining({
          ruleId: 'r:sound-change-sokuon',
          itemId: 'k:学',
          role: 'example',
        }),
      );
      // 学校 gets its reviewed Vietnamese meaning; 会議 (reviewed: false) is skipped.
      const school = [...(state.rows.get('vocab')?.values() ?? [])].find((v) => v.form === '学校');
      expect(school?.meaningsVi).toEqual(['trường học', 'trường']);
      expect(state.report.skippedUnreviewedOverrides.some((s) => s.includes('会議'))).toBe(true);
      // Grammar requires/links to items outside the build are dropped with a warning, not an error.
      expect(state.items.get('g:te-iru')?.type).toBe('grammar');
      expect(state.grammarQuestions).toHaveLength(1);
      // 晴 is built since N3 is (M6.5): its reviewed override applies, and its requires toward
      // the radical 青 – not in this build – is an error (architecture.md §5: no requires outside).
      expect(state.rows.get('kanji')?.get('k:晴')?.meaningsVi).toEqual([
        'trời nắng',
        'quang đãng',
        'trong',
      ]);
      expect(state.report.errors).toContain('k:晴 requires rad:青, which is not in this build');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('list corrections (content/lists/aliases.tsv)', () => {
  // synthetic entries: two homographs in kana, one of them without kanji
  const entry = (entSeq: number, kanji: string[], kana: string, gloss: string) => ({
    entSeq,
    common: true,
    kanji: kanji.map((text) => ({ text, common: true })),
    kana: [{ text: kana, common: true, appliesToKanji: ['*'] }],
    senses: [{ pos: ['n'], glosses: [gloss] }],
  });
  const index = () =>
    new WordIndex([
      entry(1, ['学'], 'てすと', 'en:first'),
      entry(2, ['生'], 'てすと', 'en:second'),
      entry(3, [], 'てすと', 'en:kana'),
    ] as never);
  const alias = (form: string, gloss: string | null = null) => ({
    form: 'てすと',
    reading: 'てすと',
    target: { form, reading: 'てすと', gloss },
  });
  const row = { form: 'てすと', reading: 'てすと', note: '' };

  it('sends a kana row to the entry named by its kanji spelling', () => {
    const i = index();
    expect(resolveListRow(i, row).entSeq).toBe(1);
    expect(i.addAliases([alias('生')])).toEqual([]);
    expect(resolveListRow(i, row)).toMatchObject({ entSeq: 2, status: 'unique' });
  });

  it('needs a gloss when the spelling is not unique, and reports lines that match nothing', () => {
    const i = index();
    expect(i.addAliases([alias('てすと')])[0]).toMatch(/matches 3 entries/);
    expect(i.addAliases([alias('てすと', 'en:none')])[0]).toMatch(/matches 0 entries/);
    expect(i.addAliases([alias('てすと', 'en:kana')])).toEqual([]);
    expect(resolveListRow(i, row).entSeq).toBe(3);
  });

  it('resolves the corrected spelling of a cut-off row to the same entry', () => {
    const i = index();
    i.addAliases([{ ...alias('てすと', 'en:kana'), form: 'てす', reading: 'てす' }]);
    expect(resolveListRow(i, { form: 'てす', reading: 'てす', note: '' }).entSeq).toBe(3);
    expect(resolveListRow(i, row).entSeq).toBe(3);
  });
});

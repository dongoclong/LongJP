/** Translation exercises from Tatoeba pairs, both ways (specs.md S16 phần 2, S18 G3). Words and sentences are synthetic placeholders. */
import { exerciseSchema } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { authoredExercises, levelIndex, translationExercises } from './exercises';

const levels = levelIndex([
  { form: '甲', forms: ['甲'], readings: ['かぶ'], level: 'N5' },
  { form: '乙', forms: ['乙'], readings: ['おつ'], level: 'N3' },
  { form: '乙', forms: ['乙'], readings: ['おと'], level: 'N4' }, // easiest level wins
  { form: 'ぬ', forms: [], readings: ['ぬ'], level: 'N3' }, // a one-kana word of a list
]);

describe('levelIndex', () => {
  it('keeps the easiest level per headword, kana keys only for kana words', () => {
    expect(levels.get('甲')).toBe('N5');
    expect(levels.get('乙')).toBe('N4');
    expect(levels.has('かぶ')).toBe(false);
  });
});

describe('translationExercises', () => {
  const text = new Map([
    [1, '甲は乙ですね。'],
    [2, '甲がぬ丙だよ。'], // 丙: kanji word outside the built levels
    [3, '甲ぬ甲ぬ甲です。'],
    [4, '甲。'], // too short
    [5, '甲だよ、甲だよ。'],
  ]);
  const vie = new Map([
    [1, ['câu một', 'bản dịch khác']],
    [2, ['câu hai']],
    [3, ['câu ba']],
    [4, ['câu bốn']],
  ]);
  const lines = [
    '1\t0\t甲 は 乙 です ね',
    '1\t9\t甲 は 乙~', // a second line of the same sentence is ignored
    '2\t0\t甲 が ぬ 丙 だ',
    '3\t0\t甲 ぬ 甲 ぬ 甲 です',
    '4\t0\t甲',
    '5\t0\t甲 だ', // no Vietnamese translation
  ];

  it('builds one exercise per sentence with a translation, level = hardest word', () => {
    const rows = translationExercises(lines, text, vie, levels).filter(
      (r) => r.kind === 'translate',
    );
    expect(rows.map((r) => [r.id, r.jlptLevel, r.register, r.promptVi, r.modelAnswers])).toEqual([
      ['x:tatoeba:3', 'N5', 'neutral', 'câu ba', ['甲ぬ甲ぬ甲です。']], // one-kana ぬ does not count
      ['x:tatoeba:1', 'N4', 'neutral', 'câu một', ['甲は乙ですね。']],
    ]);
    expect(rows[0]).toMatchObject({ kind: 'translate', reviewed: true, source: 'tatoeba:3' });
  });

  it('also builds Nhật → Việt from the same pairs: the Japanese is the task, every translation a model (S18 G3)', () => {
    const rows = translationExercises(lines, text, vie, levels);
    const reverse = rows.filter((r) => r.kind === 'translate-ja');
    expect(reverse.map((r) => [r.id, r.jlptLevel, r.sourceJa, r.modelAnswers])).toEqual([
      ['x:tatoeba-ja:3', 'N5', '甲ぬ甲ぬ甲です。', ['câu ba']],
      ['x:tatoeba-ja:1', 'N4', '甲は乙ですね。', ['câu một', 'bản dịch khác']],
    ]);
    expect(reverse[0]).toMatchObject({ promptVi: '', reviewed: true, source: 'tatoeba:3' });
    // each pair of one sentence stays together in the order
    expect(rows.map((r) => r.id.replace(/^x:tatoeba(-ja)?:/, ''))).toEqual(['3', '3', '1', '1']);
  });
});

describe('authored exercises', () => {
  const base = {
    jlptLevel: 'N4',
    tracks: ['brse'],
    register: 'formal-written',
    title: 't',
    promptVi: 'p',
    source: 'ai-draft',
    reviewed: false,
  };

  it('checks the fields of each kind', () => {
    const ok = (x: object) => exerciseSchema.safeParse({ ...base, ...x }).success;
    expect(ok({ id: 'x:a', kind: 'register', sourceJa: '甲', modelAnswers: ['乙'] })).toBe(true);
    expect(ok({ id: 'x:a', kind: 'register', sourceJa: '甲' })).toBe(false); // no model answer
    expect(ok({ id: 'x:a', kind: 'email', checklist: ['c'] })).toBe(true);
    expect(ok({ id: 'x:a', kind: 'email' })).toBe(false);
    expect(ok({ id: 'x:a', kind: 'email', checklist: ['c'], sourceJa: '甲' })).toBe(false);
    const roleplay = {
      aiRole: 'a',
      userRole: 'u',
      goalVi: 'g',
      opening: 'o',
      turns: [{ modelJa: '甲' }],
    };
    expect(ok({ id: 'x:a', kind: 'roleplay', roleplay })).toBe(true);
    expect(ok({ id: 'x:a', kind: 'roleplay', roleplay, modelAnswers: ['甲'] })).toBe(false);
    expect(ok({ id: 'x:tatoeba:1', kind: 'email', checklist: ['c'] })).toBe(false); // slug IDs only
    const ja = { kind: 'translate-ja', sourceJa: '甲\n乙', modelAnswers: ['bản mẫu'] };
    expect(ok({ id: 'x:a', ...ja })).toBe(true);
    expect(ok({ id: 'x:a', ...ja, terms: [{ ja: '甲', vi: 'giáp' }] })).toBe(true);
    expect(ok({ id: 'x:a', ...ja, modelAnswers: undefined })).toBe(false); // needs a model
    expect(ok({ id: 'x:a', ...ja, sourceJa: undefined })).toBe(false);
    expect(ok({ id: 'x:a', kind: 'email', checklist: ['c'], terms: [{ ja: '甲', vi: 'g' }] })).toBe(
      false,
    );
  });

  it('turns them into rows with kind data, keeps reviewed, drops deprecated', () => {
    const rows = authoredExercises([
      exerciseSchema.parse({ ...base, id: 'x:a', kind: 'email', checklist: ['c'] }),
      exerciseSchema.parse({
        ...base,
        id: 'x:c',
        kind: 'translate-ja',
        sourceJa: '甲',
        modelAnswers: ['bản mẫu'],
        terms: [{ ja: '甲', vi: 'giáp' }],
      }),
      exerciseSchema.parse({
        ...base,
        id: 'x:b',
        kind: 'register',
        sourceJa: '甲',
        modelAnswers: ['乙'],
        deprecated: true,
      }),
    ]);
    expect(rows).toEqual([
      expect.objectContaining({
        id: 'x:a',
        kind: 'email',
        data: { checklist: ['c'] },
        modelAnswers: [],
        reviewed: false,
      }),
      expect.objectContaining({
        id: 'x:c',
        kind: 'translate-ja',
        sourceJa: '甲',
        data: { terms: [{ ja: '甲', vi: 'giáp' }] },
      }),
    ]);
  });
});

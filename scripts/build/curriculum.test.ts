/** Lesson allocation (specs.md S17). Characters and words are synthetic placeholders. */

import type { CurriculumContent } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { addCurriculum, allocateLessons } from './curriculum';
import { BuildState } from './model';
import type { WordIndex } from './word-index';

describe('allocateLessons', () => {
  it('spreads kanji evenly in list order and puts a word in the lesson of its last kanji', () => {
    const a = allocateLessons(
      2,
      ['一', '二', '三', '四'],
      [
        { form: '一二', reading: 'a' }, // kanji of lesson 1 only
        { form: '二三', reading: 'b' }, // needs 三 → lesson 2
        { form: 'かな', reading: 'c' }, // no kanji of this level
        { form: '外', reading: 'd' }, // kanji of another level only
      ],
    );
    expect(a.kanji).toEqual([
      ['k:一', 'k:二'],
      ['k:三', 'k:四'],
    ]);
    expect(a.vocab[0]?.map((w) => w.form)).toEqual(['一二', 'かな']);
    expect(a.vocab[1]?.map((w) => w.form)).toEqual(['二三', '外']);
  });

  it('never leaves a lesson index out of range', () => {
    const a = allocateLessons(25, ['一'], []);
    expect(a.kanji[0]).toEqual(['k:一']);
    expect(a.kanji.flat()).toHaveLength(1);
  });
});

describe('addCurriculum', () => {
  it('labels a rule entry with the rule title', () => {
    const state = new BuildState();
    state.addItem(
      {
        id: 'r:a',
        type: 'rule',
        jlptLevel: 'N5',
        tracks: ['jlpt'],
        register: 'neutral',
        skills: [],
        tags: [],
        sortKey: '0-0-000001',
        reviewed: false,
        deprecated: false,
        source: 'ai-draft',
      },
      'rules',
      { title: 'Mẹo A' },
    );
    const file = {
      level: 'N5',
      frame: 'f',
      source: 'ai-draft',
      reviewed: false,
      lessons: [
        { number: 1, title: 'Bài', grammar: [], rules: ['r:a', 'r:missing'], kanji: [], vocab: [] },
      ],
    } as unknown as CurriculumContent;
    addCurriculum(state, [file], {} as WordIndex);
    expect(state.lessonItems.map((e) => [e.itemId, e.label])).toEqual([
      ['r:a', 'Mẹo A'],
      [null, 'r:missing'],
    ]);
  });

  it('puts a phrase into the lesson of the last grammar point it requires, after the grammar', () => {
    const state = new BuildState();
    const base = {
      jlptLevel: 'N5' as const,
      tracks: ['jlpt' as const],
      register: 'neutral' as const,
      skills: [],
      tags: [],
      sortKey: '0-1-x',
      reviewed: false,
      deprecated: false,
      source: 'ai-draft',
    };
    for (const id of ['g:a', 'g:b']) state.addItem({ ...base, id, type: 'grammar' }, 'grammar', {});
    for (const id of ['p:one', 'p:both', 'p:none'])
      state.addItem({ ...base, id, type: 'phrase' }, 'phrases', { ja: `${id} ja` });
    state.addLink('p:one', 'g:a', 'requires');
    state.addLink('p:both', 'g:a', 'requires');
    state.addLink('p:both', 'g:b', 'requires');
    const lesson = (number: number, grammar: string[], phrases?: string[]) => ({
      number,
      title: 'Bài',
      grammar: grammar.map((id) => ({ id, pattern: id })),
      rules: [],
      kanji: [],
      vocab: [],
      phrases,
    });
    const file = {
      level: 'N5',
      frame: 'f',
      source: 'ai-draft',
      reviewed: false,
      lessons: [lesson(1, ['g:a']), lesson(2, ['g:b'])],
    } as unknown as CurriculumContent;
    addCurriculum(state, [file], {} as WordIndex);
    expect(state.lessonItems.map((e) => [e.lessonId, e.kind, e.itemId, e.label])).toEqual([
      ['l:n5-01', 'grammar', 'g:a', 'g:a'],
      ['l:n5-01', 'phrase', 'p:one', 'p:one ja'],
      ['l:n5-02', 'grammar', 'g:b', 'g:b'],
      ['l:n5-02', 'phrase', 'p:both', 'p:both ja'],
    ]);
    const key = (id: string) => state.items.get(id)?.sortKey ?? '';
    expect(key('p:one') > key('g:a') && key('p:one') < key('g:b')).toBe(true);
    expect(key('p:none')).toMatch(/^0-Z-/); // no grammar link: after the last lesson, as before
  });

  it('puts phrases listed under a lesson there, after the ones placed by their grammar (S19 b)', () => {
    const state = new BuildState();
    const base = {
      jlptLevel: 'N4' as const,
      tracks: ['brse' as const],
      register: 'business-spoken' as const,
      skills: [],
      tags: [],
      sortKey: '1-1-x',
      reviewed: false,
      deprecated: false,
      source: 'ai-draft',
    };
    state.addItem({ ...base, id: 'g:a', type: 'grammar' }, 'grammar', {});
    for (const id of ['p:use-a', 'p:brse', 'p:moved'])
      state.addItem({ ...base, id, type: 'phrase' }, 'phrases', { ja: id });
    state.addLink('p:use-a', 'g:a', 'requires');
    state.addLink('p:moved', 'g:a', 'requires'); // listed elsewhere: the list wins
    const file = {
      level: 'N4',
      frame: 'f',
      source: 'ai-draft',
      reviewed: false,
      lessons: [
        {
          number: 26,
          title: 'A',
          grammar: [{ id: 'g:a', pattern: 'a' }],
          rules: [],
          kanji: [],
          vocab: [],
          phrases: ['p:brse'],
        },
        {
          number: 27,
          title: 'B',
          grammar: [],
          rules: [],
          kanji: [],
          vocab: [],
          phrases: ['p:moved', 'p:gone'],
        },
      ],
    } as unknown as CurriculumContent;
    addCurriculum(state, [file], {} as WordIndex);
    expect(
      state.lessonItems.filter((e) => e.kind === 'phrase').map((e) => [e.lessonId, e.itemId]),
    ).toEqual([
      ['l:n4-26', 'p:use-a'],
      ['l:n4-26', 'p:brse'],
      ['l:n4-27', 'p:moved'],
      ['l:n4-27', null],
    ]);
    expect(state.report.errors).toEqual(['l:n4-27: phrase p:gone is not in this build']);
  });
});

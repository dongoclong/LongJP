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
});

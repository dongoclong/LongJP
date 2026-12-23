/**
 * JLPT mock tests (specs.md S9, S19 "Chi tiết (h)"): paper structure per level and the score
 * estimate. Question counts and times follow jlpt.jp (2020 format); the estimate scales the share
 * of right answers to each scored section – the real test uses equated scores.
 */
import type { JlptLevel } from '../constants';
import type { ListeningSection } from './content/questions';

export {
  LISTENING_SECTIONS,
  type ListeningSection,
  SPOKEN_CHOICE_SECTIONS,
} from './content/questions';

export const MOCK_KINDS = ['mini_mock', 'full_mock'] as const;
export type MockKind = (typeof MOCK_KINDS)[number];
export const isMockKind = (kind: string): kind is MockKind =>
  (MOCK_KINDS as readonly string[]).includes(kind);
export const MOCK_LEVELS = ['N5', 'N4', 'N3'] as const satisfies readonly JlptLevel[];
export type MockLevel = (typeof MOCK_LEVELS)[number];

/** Timed parts of the paper, in order. */
export const MOCK_SECTIONS = ['文字・語彙', '文法・読解', '聴解'] as const;
export type MockSection = (typeof MOCK_SECTIONS)[number];

export type MockQuestionType =
  | '漢字読み'
  | '表記'
  | '文脈規定'
  | '言い換え類義'
  | '用法'
  | '文法形式の判断'
  | '文の組み立て'
  | '文章の文法'
  | '読解'
  | '聴解';

export interface MockPart {
  type: MockQuestionType;
  /** 聴解 only. */
  listening?: ListeningSection;
  count: number;
}
export interface MockSectionPlan {
  section: MockSection;
  minutes: number;
  parts: MockPart[];
}

const p = (type: MockQuestionType, count: number, listening?: ListeningSection): MockPart =>
  listening ? { type, count, listening } : { type, count };

const FULL: Record<MockLevel, MockSectionPlan[]> = {
  N5: [
    {
      section: '文字・語彙',
      minutes: 20,
      parts: [p('漢字読み', 7), p('表記', 5), p('文脈規定', 6), p('言い換え類義', 3)],
    },
    {
      section: '文法・読解',
      minutes: 40,
      parts: [p('文法形式の判断', 9), p('文の組み立て', 4), p('文章の文法', 4), p('読解', 5)],
    },
    {
      section: '聴解',
      minutes: 30,
      parts: [
        p('聴解', 7, '課題理解'),
        p('聴解', 6, 'ポイント理解'),
        p('聴解', 5, '発話表現'),
        p('聴解', 6, '即時応答'),
      ],
    },
  ],
  N4: [
    {
      section: '文字・語彙',
      minutes: 25,
      parts: [p('漢字読み', 7), p('表記', 5), p('文脈規定', 8), p('言い換え類義', 4), p('用法', 4)],
    },
    {
      section: '文法・読解',
      minutes: 55,
      parts: [p('文法形式の判断', 13), p('文の組み立て', 4), p('文章の文法', 4), p('読解', 8)],
    },
    {
      section: '聴解',
      minutes: 35,
      parts: [
        p('聴解', 8, '課題理解'),
        p('聴解', 7, 'ポイント理解'),
        p('聴解', 5, '発話表現'),
        p('聴解', 8, '即時応答'),
      ],
    },
  ],
  N3: [
    {
      section: '文字・語彙',
      minutes: 30,
      parts: [
        p('漢字読み', 8),
        p('表記', 6),
        p('文脈規定', 11),
        p('言い換え類義', 5),
        p('用法', 5),
      ],
    },
    {
      section: '文法・読解',
      minutes: 70,
      parts: [p('文法形式の判断', 13), p('文の組み立て', 5), p('文章の文法', 5), p('読解', 16)],
    },
    {
      section: '聴解',
      minutes: 40,
      parts: [
        p('聴解', 6, '課題理解'),
        p('聴解', 6, 'ポイント理解'),
        p('聴解', 3, '概要理解'),
        p('聴解', 4, '発話表現'),
        p('聴解', 9, '即時応答'),
      ],
    },
  ],
};

/** Mini mock (~35 minutes, every 2 weeks – business 8.1b). */
const MINI_MINUTES = 35;
function mini(level: MockLevel): MockSectionPlan[] {
  return [
    {
      section: '文字・語彙',
      minutes: 0,
      parts: [
        p('漢字読み', 3),
        p('表記', 2),
        p('文脈規定', 3),
        p('言い換え類義', 2),
        ...(level === 'N5' ? [] : [p('用法', 1)]),
      ],
    },
    {
      section: '文法・読解',
      minutes: 0,
      parts: [p('文法形式の判断', 5), p('文の組み立て', 2), p('読解', 2)],
    },
    {
      section: '聴解',
      minutes: 0,
      parts: [
        p('聴解', 2, '課題理解'),
        p('聴解', 2, 'ポイント理解'),
        p('聴解', 1, '発話表現'),
        p('聴解', 2, '即時応答'),
      ],
    },
  ];
}

export function mockPlan(level: MockLevel, kind: MockKind): MockSectionPlan[] {
  return kind === 'full_mock' ? FULL[level] : mini(level);
}

export function mockMinutes(level: MockLevel, kind: MockKind): number {
  return kind === 'full_mock' ? FULL[level].reduce((sum, s) => sum + s.minutes, 0) : MINI_MINUTES;
}

/** Every 14 days without a handed-in mini mock of the level, it is due (S19 "Chi tiết (h)"). */
export const MINI_MOCK_INTERVAL_DAYS = 14;

// --- scoring -----------------------------------------------------------------------------------

export type ScoredSectionKey = 'language-reading' | 'language' | 'reading' | 'listening';
interface ScoredSectionRule {
  key: ScoredSectionKey;
  /** Name on the official score report. */
  label: string;
  max: number;
  /** Sectional minimum (基準点). */
  minimum: number;
}
const N45_SECTIONS: ScoredSectionRule[] = [
  { key: 'language-reading', label: '言語知識（文字・語彙・文法）・読解', max: 120, minimum: 38 },
  { key: 'listening', label: '聴解', max: 60, minimum: 19 },
];
export const MOCK_SCORING: Record<MockLevel, { pass: number; sections: ScoredSectionRule[] }> = {
  N5: { pass: 80, sections: N45_SECTIONS },
  N4: { pass: 90, sections: N45_SECTIONS },
  N3: {
    pass: 95,
    sections: [
      { key: 'language', label: '言語知識（文字・語彙・文法）', max: 60, minimum: 19 },
      { key: 'reading', label: '読解', max: 60, minimum: 19 },
      { key: 'listening', label: '聴解', max: 60, minimum: 19 },
    ],
  },
};

export function scoredSectionOf(level: MockLevel, type: MockQuestionType): ScoredSectionKey {
  if (type === '聴解') return 'listening';
  if (level !== 'N3') return 'language-reading';
  return type === '読解' ? 'reading' : 'language';
}

export interface MockEstimate {
  level: MockLevel;
  mini: boolean;
  sections: {
    key: ScoredSectionKey;
    label: string;
    correct: number;
    total: number;
    score: number;
    max: number;
    minimum: number;
    passed: boolean;
  }[];
  score: number;
  max: number;
  pass: number;
  passed: boolean;
}

/** Score estimate from graded answers: each section's share of right answers × its maximum. */
export function estimateMockScore(
  level: MockLevel,
  kind: MockKind,
  graded: { type: MockQuestionType; correct: boolean }[],
): MockEstimate {
  const rules = MOCK_SCORING[level];
  const sections = rules.sections.map((rule) => {
    const mine = graded.filter((g) => scoredSectionOf(level, g.type) === rule.key);
    const correct = mine.filter((g) => g.correct).length;
    const score = mine.length === 0 ? 0 : Math.round((correct / mine.length) * rule.max);
    return {
      key: rule.key,
      label: rule.label,
      correct,
      total: mine.length,
      score,
      max: rule.max,
      minimum: rule.minimum,
      passed: score >= rule.minimum,
    };
  });
  const score = sections.reduce((sum, s) => sum + s.score, 0);
  return {
    level,
    mini: kind === 'mini_mock',
    sections,
    score,
    max: sections.reduce((sum, s) => sum + s.max, 0),
    pass: rules.pass,
    passed: score >= rules.pass && sections.every((s) => s.passed),
  };
}

/** Mock test plan and score estimate (specs.md S19 "Chi tiết (h)"). */
import { describe, expect, it } from 'vitest';
import { estimateMockScore, type MockQuestionType, mockMinutes, mockPlan } from './mock';

const answers = (type: MockQuestionType, right: number, wrong: number) => [
  ...Array.from({ length: right }, () => ({ type, correct: true })),
  ...Array.from({ length: wrong }, () => ({ type, correct: false })),
];

describe('mockPlan', () => {
  it('has the N4 full paper of the 2020 format, 115 minutes', () => {
    const parts = mockPlan('N4', 'full_mock').flatMap((s) => s.parts);
    expect(parts.reduce((n, p) => n + p.count, 0)).toBe(28 + 29 + 28);
    expect(mockMinutes('N4', 'full_mock')).toBe(115);
    expect(mockMinutes('N4', 'mini_mock')).toBe(35);
    expect(mockPlan('N5', 'mini_mock')[0]?.parts.map((p) => p.type)).not.toContain('用法');
  });
});

describe('N2 paper (S19 h2)', () => {
  it('is one 105-minute part and listening, with 語形成 and without 発話表現', () => {
    const plan = mockPlan('N2', 'full_mock');
    expect(plan.map((s) => [s.section, s.minutes])).toEqual([
      ['言語知識・読解', 105],
      ['聴解', 50],
    ]);
    const parts = plan.flatMap((s) => s.parts);
    expect(parts.map((p) => p.type)).toContain('語形成');
    expect(parts.map((p) => p.listening)).not.toContain('発話表現');
    expect(mockPlan('N2', 'mini_mock').map((s) => s.section)).toEqual(['言語知識・読解', '聴解']);
    const e = estimateMockScore('N2', 'full_mock', [
      ...answers('語形成', 1, 1),
      ...answers('読解', 1, 1),
      ...answers('聴解', 1, 1),
    ]);
    expect(e).toMatchObject({ score: 90, pass: 90, passed: true });
  });
});

describe('estimateMockScore', () => {
  it('scales each scored section and checks the sectional minimum (N4)', () => {
    const e = estimateMockScore('N4', 'full_mock', [
      ...answers('文脈規定', 30, 27), // 30/57 → 63 of 120
      ...answers('聴解', 8, 20), // 8/28 → 17 of 60, under the minimum 19
    ]);
    expect(e.sections.map((s) => [s.key, s.score, s.passed])).toEqual([
      ['language-reading', 63, true],
      ['listening', 17, false],
    ]);
    expect(e).toMatchObject({ score: 80, max: 180, pass: 90, passed: false, mini: false });
  });

  it('splits language and reading for N3 and needs every minimum and the pass mark', () => {
    const e = estimateMockScore('N3', 'mini_mock', [
      ...answers('文法形式の判断', 6, 4), // 36
      ...answers('読解', 3, 1), // 45
      ...answers('聴解', 3, 4), // 26
    ]);
    expect(e.sections.map((s) => s.score)).toEqual([36, 45, 26]);
    expect(e).toMatchObject({ score: 107, pass: 95, passed: true, mini: true });
  });
});

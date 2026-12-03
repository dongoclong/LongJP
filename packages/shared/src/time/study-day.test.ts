import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { addStudyDays, getStudyDay, studyDaysBetween } from './study-day';

interface StudyDayCase {
  instant: string;
  studyDay: string;
  note?: string;
}

// Golden cases live in docs/test-cases – they are the expected answers, never edit them to fit the code.
const goldenPath = fileURLToPath(
  new URL('../../../../docs/test-cases/study-day.yaml', import.meta.url),
);
const cases = parse(readFileSync(goldenPath, 'utf8')) as StudyDayCase[];

describe('getStudyDay – golden cases (docs/test-cases/study-day.yaml)', () => {
  it('loads all 6 golden cases', () => {
    expect(cases).toHaveLength(6);
  });

  it.each(cases)('$instant → $studyDay', ({ instant, studyDay }) => {
    expect(getStudyDay(instant, { timeZone: 'Asia/Ho_Chi_Minh', dayStartHour: 4 })).toBe(studyDay);
  });
});

describe('getStudyDay – options', () => {
  it('defaults to Asia/Ho_Chi_Minh and 04:00', () => {
    expect(getStudyDay('2026-12-03T03:59:59+07:00')).toBe('2026-12-02');
    expect(getStudyDay(new Date('2026-12-03T04:00:00+07:00'))).toBe('2026-12-03');
  });

  it('respects a custom start hour', () => {
    expect(getStudyDay('2026-12-03T00:30:00+07:00', { dayStartHour: 0 })).toBe('2026-12-03');
  });

  it('rejects an invalid instant or start hour', () => {
    expect(() => getStudyDay('not a date')).toThrow(RangeError);
    expect(() => getStudyDay('2026-12-03T00:00:00Z', { dayStartHour: 24 })).toThrow(RangeError);
  });
});

describe('addStudyDays / studyDaysBetween', () => {
  it('crosses month and year ends', () => {
    expect(addStudyDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addStudyDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(studyDaysBetween('2026-12-29', '2027-01-02')).toBe(4);
    expect(studyDaysBetween('2027-01-02', '2026-12-29')).toBe(-4);
  });
});

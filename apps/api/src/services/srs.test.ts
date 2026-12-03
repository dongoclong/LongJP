import { describe, expect, it } from 'vitest';
import { CARD_STATE, newSrsState, ratingValue, schedule } from './srs';

describe('srs', () => {
  it('a new card is New and due now', () => {
    const now = new Date('2026-12-01T03:00:00.000Z');
    expect(newSrsState(now)).toMatchObject({
      state: CARD_STATE.New,
      due: now.toISOString(),
      reps: 0,
      lastReview: null,
    });
  });

  it('Good answers move a card to Review with growing intervals; Again relearns', () => {
    let now = new Date('2026-12-01T03:00:00.000Z');
    let s = newSrsState(now);
    const intervals: number[] = [];
    for (let i = 0; i < 4; i++) {
      s = schedule(s, 'Good', now);
      intervals.push(new Date(s.due).getTime() - now.getTime());
      now = new Date(s.due);
    }
    expect(s.state).toBe(CARD_STATE.Review);
    expect(s.reps).toBe(4);
    expect(intervals.at(-1)).toBeGreaterThan(intervals[1] ?? 0);

    const lapsed = schedule(s, 'Again', now);
    expect(lapsed.state).toBe(CARD_STATE.Relearning);
    expect(lapsed.lapses).toBe(1);
    expect(lapsed.elapsedDays).toBeGreaterThan(0);
  });

  it('rating names map to FSRS grades', () => {
    expect(['Again', 'Hard', 'Good', 'Easy'].map((r) => ratingValue(r as never))).toEqual([
      1, 2, 3, 4,
    ]);
  });
});

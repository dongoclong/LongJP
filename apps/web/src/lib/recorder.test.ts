/** Loudness → speaking time, long pauses, silence (specs.md S21, S7.2). */
import { describe, expect, it } from 'vitest';
import { SpeechClock } from './recorder';

const ROOM = 0.004;
const VOICE = 0.08;

/** Feeds samples every 50 ms: [level, how long in ms]. */
function run(...stretches: [number, number][]) {
  const clock = new SpeechClock(0);
  let at = 0;
  for (const [level, ms] of stretches) {
    for (let t = 0; t < ms; t += 50) {
      at += 50;
      clock.add(level, at);
    }
  }
  return { clock, at };
}

describe('SpeechClock', () => {
  it('measures from the first to the last sound', () => {
    const { clock } = run([ROOM, 1500], [VOICE, 4000], [ROOM, 2500]);
    expect(clock.speechMs).toBeGreaterThan(3900);
    expect(clock.speechMs).toBeLessThan(4100);
    expect(clock.longPauses).toBe(0);
  });

  it('counts pauses of two seconds or more inside the reading only', () => {
    const { clock } = run(
      [ROOM, 3000],
      [VOICE, 1000],
      [ROOM, 1000],
      [VOICE, 1000],
      [ROOM, 2500],
      [VOICE, 1000],
      [ROOM, 5000],
    );
    expect(clock.longPauses).toBe(1);
  });

  it('says so when nothing was heard for eight seconds from the start, not later', () => {
    const quiet = run([ROOM, 8000]);
    expect(quiet.clock.silent(quiet.at)).toBe(true);
    expect(quiet.clock.speechMs).toBeNull();
    const later = run([VOICE, 500], [ROOM, 20_000]);
    expect(later.clock.silent(later.at)).toBe(false);
  });

  it('a noisy room is not speech', () => {
    const { clock, at } = run([0.03, 9000]);
    expect(clock.silent(at)).toBe(true);
  });
});

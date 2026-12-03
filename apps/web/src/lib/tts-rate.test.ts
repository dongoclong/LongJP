import { beforeEach, describe, expect, it } from 'vitest';
import { formatRate, useTtsRate } from './tts-rate';

describe('TTS speed', () => {
  beforeEach(() => useTtsRate.getState().setRate(1));

  it('cycles 1 → 1.25 → 0.75 → 1 and remembers the choice', () => {
    expect(useTtsRate.getState().cycle()).toBe(1.25);
    expect(localStorage.getItem('ttsRate')).toBe('1.25');
    expect(useTtsRate.getState().cycle()).toBe(0.75);
    expect(useTtsRate.getState().cycle()).toBe(1);
  });

  it('formats as 0.75× / 1× / 1.25×', () => {
    expect([0.75, 1, 1.25].map(formatRate)).toEqual(['0.75×', '1.0×', '1.25×']);
  });
});

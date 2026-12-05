/**
 * TTS speed 0.75 / 1.0 / 1.25 (business.md §8.1 Listening, specs.md S12). A preference of this
 * browser (voices differ per device), kept in localStorage like the theme.
 */
import { create } from 'zustand';

export const TTS_RATES = [0.75, 1, 1.25] as const;
export type TtsRate = (typeof TTS_RATES)[number];

const KEY = 'ttsRate';

function initial(): TtsRate {
  try {
    const value = Number(localStorage.getItem(KEY));
    return TTS_RATES.find((r) => r === value) ?? 1;
  } catch {
    return 1;
  }
}

export const formatRate = (rate: number) => `${rate.toFixed(2).replace(/0$/, '')}×`;

export const useTtsRate = create<{
  rate: TtsRate;
  setRate: (rate: TtsRate) => void;
  /** Next speed, wrapping around (key S). */
  cycle: () => TtsRate;
}>((set, get) => ({
  rate: initial(),
  setRate: (rate) => {
    try {
      localStorage.setItem(KEY, String(rate));
    } catch {
      // storage blocked: the speed still applies on this page
    }
    set({ rate });
  },
  cycle: () => {
    const i = TTS_RATES.indexOf(get().rate);
    const rate = TTS_RATES[(i + 1) % TTS_RATES.length] ?? 1;
    get().setRate(rate);
    return rate;
  },
}));

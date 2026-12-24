/**
 * Read the Japanese aloud after every answer of a session (specs.md S12) – listening comes first.
 * A preference of this browser, like the speed: off at the office, on at home.
 */
import { create } from 'zustand';

const KEY = 'ttsAuto';
const OFF = 'off';

function initial(): boolean {
  try {
    return localStorage.getItem(KEY) !== OFF;
  } catch {
    return true;
  }
}

export const useTtsAuto = create<{ auto: boolean; setAuto: (auto: boolean) => void }>((set) => ({
  auto: initial(),
  setAuto: (auto) => {
    try {
      localStorage.setItem(KEY, auto ? 'on' : OFF);
    } catch {
      // storage blocked: the choice still applies on this page
    }
    set({ auto });
  },
}));

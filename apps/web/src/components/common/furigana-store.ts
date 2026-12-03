/** Global furigana on/off (key H, design.md §6). Kept in localStorage – a display preference. */
import { create } from 'zustand';

const KEY = 'furigana';

function initial(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export const useFuriganaStore = create<{ visible: boolean; toggle: () => void }>((set, get) => ({
  visible: initial(),
  toggle: () => {
    const visible = !get().visible;
    try {
      localStorage.setItem(KEY, visible ? 'on' : 'off');
    } catch {
      // storage blocked: the toggle still works for this page
    }
    set({ visible });
  },
}));

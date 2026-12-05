/**
 * End of a Review/Lesson session (specs.md S3.7): tell the server the day was completed, then
 * show what it returns (hanko stamp / milestones) once – on the session end screen, or on the
 * Dashboard when the session was left with Esc.
 */
import type { Celebration, StreakResponse } from '@nihongo/shared';
import type { QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { streakApi } from './api';

export const useCelebrationStore = create<{
  celebration: Celebration | null;
  streak: StreakResponse | null;
  show: (c: Celebration, s: StreakResponse) => void;
  clear: () => void;
}>((set) => ({
  celebration: null,
  streak: null,
  show: (celebration, streak) => set({ celebration, streak }),
  clear: () => set({ celebration: null, streak: null }),
}));

export async function recordSessionEnd(queryClient: QueryClient): Promise<void> {
  try {
    const res = await streakApi.complete();
    queryClient.setQueryData(['streak', 'current'], res.streak);
    void queryClient.invalidateQueries({ queryKey: ['streak'] });
    if (res.celebrate) useCelebrationStore.getState().show(res.celebrate, res.streak);
  } catch {
    // the streak is settled again on the next Dashboard; nothing to show now
  }
}

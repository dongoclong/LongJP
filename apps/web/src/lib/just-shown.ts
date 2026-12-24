/**
 * True for a moment after something new appears. A second Enter meant for what was there before
 * must not approve the next draft unread (specs.md S19), skip a wrong answer or close the end
 * screen (design.md §5.3). `what` names the thing on screen; without it, the component itself.
 */
import { useRef } from 'react';

export const JUST_SHOWN_MS = 400;

export function useJustShown(what?: string): () => boolean {
  const shown = useRef({ what, at: performance.now() });
  if (shown.current.what !== what) shown.current = { what, at: performance.now() };
  return () => performance.now() - shown.current.at < JUST_SHOWN_MS;
}

/**
 * True for a moment after the component appears. A second Enter meant for the draft before must not
 * approve the next one unread – approving is Long's decision, one draft at a time (specs.md S19).
 */
import { useRef } from 'react';

export const JUST_SHOWN_MS = 400;

export function useJustShown(): () => boolean {
  const shownAt = useRef(performance.now());
  return () => performance.now() - shownAt.current < JUST_SHOWN_MS;
}

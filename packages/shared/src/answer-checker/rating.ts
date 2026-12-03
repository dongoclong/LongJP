/**
 * Result of a card's attempts → FSRS rating (specs.md S4.2, architecture.md §6).
 * `other` is never graded: the next attempt counts as the first. `near` allows one retry:
 * right on the retry → Hard, wrong again → Again.
 */
import type { CheckResultKind } from './check';

export const RATINGS = ['Again', 'Hard', 'Good', 'Easy'] as const;
export type RatingName = (typeof RATINGS)[number];

/** Number of retries after `near` (S12). */
export const NEAR_RETRIES = 1;

/** null = not graded yet (waiting for an answer or for the retry after `near`). */
export function finalRating(
  attempts: readonly CheckResultKind[],
  opts: { easy?: boolean } = {},
): RatingName | null {
  const graded = attempts.filter((a) => a !== 'other');
  const [first, second] = graded;
  if (first === undefined) return null;
  if (first === 'correct') return opts.easy ? 'Easy' : 'Good';
  if (first === 'wrong') return 'Again';
  // first === 'near'
  if (second === undefined) return null;
  return second === 'correct' ? 'Hard' : 'Again';
}

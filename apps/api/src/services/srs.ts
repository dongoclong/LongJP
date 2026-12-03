/**
 * The only module that imports ts-fsrs (backend-dev skill). Cards are stored as plain rows
 * (ISO strings, numeric state) and converted here.
 */
import { RATINGS, type RatingName } from '@nihongo/shared';
import { type Card, createEmptyCard, fsrs, Rating, State } from 'ts-fsrs';

export const CARD_STATE = State;
export type CardStateValue = (typeof State)[keyof typeof State];

/** FSRS fields of a `cards` row. */
export interface SrsState {
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
}

const scheduler = fsrs({ enable_fuzz: true });
const DAY_MS = 24 * 60 * 60 * 1000;

const toCard = (s: SrsState): Card => ({
  due: new Date(s.due),
  stability: s.stability,
  difficulty: s.difficulty,
  scheduled_days: s.scheduledDays,
  learning_steps: s.learningSteps,
  reps: s.reps,
  lapses: s.lapses,
  state: s.state as Card['state'],
  ...(s.lastReview && { last_review: new Date(s.lastReview) }),
});

const fromCard = (c: Card, elapsedDays: number): SrsState => ({
  due: c.due.toISOString(),
  stability: c.stability,
  difficulty: c.difficulty,
  elapsedDays,
  scheduledDays: c.scheduled_days,
  learningSteps: c.learning_steps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  lastReview: c.last_review ? c.last_review.toISOString() : null,
});

/** A card that has never been reviewed, due now. */
export function newSrsState(now: Date): SrsState {
  return fromCard(createEmptyCard(now), 0);
}

/** Applies one graded answer. */
export function schedule(state: SrsState, rating: RatingName, now: Date): SrsState {
  const elapsed = state.lastReview
    ? Math.max(0, Math.floor((now.getTime() - new Date(state.lastReview).getTime()) / DAY_MS))
    : 0;
  const next = scheduler.next(toCard(state), now, Rating[rating]);
  return fromCard(next.card, elapsed);
}

export const ratingValue = (rating: RatingName): number => Rating[rating];

/** Stored rating → name; null for anything else (e.g. no rating). */
export function ratingFromValue(value: number | null): RatingName | null {
  return RATINGS.find((r) => Rating[r] === value) ?? null;
}

/**
 * Where the occasion cards (/occasions/) and the good day finder (/good-days/)
 * meet. Three occasions are also goals the finder reads a day for: a wedding,
 * a new home (moving home) and a new job. For those, the card for a day still
 * to come carries the finder's own reading of that day when tradition would
 * pass over it (./timing.ts), and each of the finder's best days links to that
 * day's card.
 *
 * The card link is the one the occasion page already writes
 * (savedOccasionPath): the occasion and the day after the #, nothing else. The
 * finder has no place, so the link has no time, zone or coordinates, and never
 * a birth date, a name or a place's name.
 *
 * Engine-free and storage-free, so both islands can load it up front.
 */
import type { GoodDayGoal } from '../good-days/goals';
import type { OccasionKind } from './kinds';
import { savedOccasionPath } from './saved-path';

/** The occasions the finder also reads, and its goal for each. */
export const OCCASION_GOOD_DAY_GOALS: Readonly<Partial<Record<OccasionKind, GoodDayGoal>>> = Object.freeze({
  wedding: 'wedding',
  home: 'move',
  job: 'job',
});

/** The finder's goal for an occasion, or null for one it does not read. */
export function goodDayGoalFor(occasion: string): GoodDayGoal | null {
  return Object.hasOwn(OCCASION_GOOD_DAY_GOALS, occasion) ? OCCASION_GOOD_DAY_GOALS[occasion as OccasionKind] ?? null : null;
}

/** The occasion card for a goal, or null for a goal with no card. */
export function occasionForGoal(goal: GoodDayGoal): OccasionKind | null {
  const found = (Object.entries(OCCASION_GOOD_DAY_GOALS) as [OccasionKind, GoodDayGoal][]).find(([, value]) => value === goal);
  return found ? found[0] : null;
}

/** A finder day's card on the occasion page: `/occasions/#o=wedding&d=2027-05-22`, or null for a goal with no card. */
export function occasionCardForDay(goal: GoodDayGoal, date: string): string | null {
  const occasion = occasionForGoal(goal);
  return occasion ? savedOccasionPath({}, { occasion, date, time: null, zone: null }) : null;
}

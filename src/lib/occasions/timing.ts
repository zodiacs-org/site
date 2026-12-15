/**
 * The good day finder's reading of one occasion's day, for the occasion page
 * (src/islands/OccasionSky.tsx). A wedding, a new home or a new job planned on
 * a day the finder would list among its days to avoid, or on a day it reads
 * with a void-of-course Moon in the waking hours, gets a short note beside its
 * card, in the finder's own words for that day: the same findGoodDays, the
 * same goal, the same zone, so the two pages never disagree.
 *
 * Only for a day still to come on the card's clock. A day that has come is a
 * keepsake, not a plan, so it gets no note: nobody is told, after the fact,
 * that their wedding day was a poor choice. Without a place the day has no
 * clock to read it on, so a day still to come gets one line asking for the
 * place instead. Days outside the finder's years get nothing.
 *
 * Takes the occasion, the day and the place's zone, never the names or the
 * place's name, and keeps nothing. The finder's link it offers carries the
 * goal, two dates and the zone, as the finder's own share link does.
 */
import { latestToday } from '../birth-date-policy';
import { GOAL_RULES, type GoodDayGoal } from '../good-days/goals';
import { GOOD_DAYS_FIRST, GOOD_DAYS_LAST, GOOD_DAY_VERDICTS, addDays, findGoodDays, type GoodDaysClock } from '../good-days/find';
import { goodDayGoalFor } from './good-day-goals';

/** The label the good day finder gives a dated reading (src/islands/GoodDayFinder.tsx). */
export const OCCASION_TIMING_CONFIDENCE = 'Reading confidence 55%';
/** What the note's reading is, said beside its confidence. */
export const OCCASION_TIMING_BASIS = `Read by the traditional rules of electional astrology, the old practice of choosing a day from the sky. ${OCCASION_TIMING_CONFIDENCE}.`;
/** The finder's link under the note. */
export const OCCASION_TIMING_COMPARE = 'Compare the days around it';
/** Days either side of the occasion that the finder's link searches. */
const COMPARE_DAYS = 14;

export interface OccasionTimingInput {
  occasion: string;
  /** YYYY-MM-DD on the place's clock. */
  date: string;
  /** The place's zone, or null for a card with no place. */
  timeZone: string | null;
}

export type OccasionTiming =
  | {
    /** avoid: a day the finder lists to avoid; caution: one of its days with a void-of-course Moon in the waking hours. */
    kind: 'avoid' | 'caution';
    goal: GoodDayGoal;
    /** The finder's verdict for the day, for this goal: "A day tradition would avoid for a wedding." */
    lead: string;
    /** The finder's own sentence for the day. */
    reason: string;
    zone: string;
    /** "Read on the America/Chicago clock." */
    clock: string;
    /** What the reading is, with its confidence. */
    basis: string;
    /** The finder, on the days around this one, in this zone. */
    compare: { href: string; label: string };
  }
  | { kind: 'needs-place'; goal: GoodDayGoal; line: string };

/** The date a clock in `zone` shows at `now`. */
function dateInZone(now: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)!.value).join('-');
}

/** A finder verdict for a goal: "A good day for it" becomes "A good day for a wedding.", "A mixed day" "A mixed day for a wedding.". */
export function verdictFor(verdict: string, goal: GoodDayGoal): string {
  const forWhat = GOAL_RULES[goal].forWhat;
  return `${verdict.endsWith(' for it') ? verdict.slice(0, -' for it'.length) : verdict} ${forWhat}.`;
}

/** The finder on the days around `date`, from today at the earliest, inside its years, in `zone`: its own share link's form. */
export function goodDaysAround(goal: GoodDayGoal, date: string, zone: string, today: string): string {
  const earliest = [addDays(date, -COMPARE_DAYS), today, GOOD_DAYS_FIRST].sort().at(-1)!;
  const latest = [addDays(date, COMPARE_DAYS), GOOD_DAYS_LAST].sort()[0];
  return `/good-days/#g=${goal}&f=${earliest}&t=${latest}&z=${zone}`;
}

/** The line for a day still to come with no place: the day has no clock to read it on yet. */
export function needsPlaceLine(goal: GoodDayGoal): string {
  return `Choosing a day ${GOAL_RULES[goal].forWhat}? Add the place, and this page reads the day as tradition would, on that place’s clock.`;
}

/** The finder's sentence for a void-of-course Moon (src/lib/good-days/find.ts, voidFactor). */
const VOID_LINE = /^The Moon is void of course /u;

/**
 * The note for an occasion's day, or null for none: an occasion the finder does not read, a day that has come (or
 * is today) on the card's clock, a day outside the finder's years, or a day the finder reads with no such caution.
 */
export async function occasionTiming(input: OccasionTimingInput, resolver: GoodDaysClock, now: Date = new Date()): Promise<OccasionTiming | null> {
  const goal = goodDayGoalFor(input.occasion);
  if (!goal || input.date < GOOD_DAYS_FIRST || input.date > GOOD_DAYS_LAST) return null;
  if (!input.timeZone) return input.date > latestToday(now) ? { kind: 'needs-place', goal, line: needsPlaceLine(goal) } : null;
  const zone = input.timeZone;
  const today = dateInZone(now, zone);
  if (input.date <= today) return null;
  const read = await findGoodDays({ goal, from: input.date, to: input.date, zone, today }, resolver);
  const shared = {
    goal, zone, clock: `Read on the ${zone} clock.`, basis: OCCASION_TIMING_BASIS,
    compare: { href: goodDaysAround(goal, input.date, zone, today), label: OCCASION_TIMING_COMPARE },
  };
  const avoid = read.avoid.find((day) => day.date === input.date);
  if (avoid) return { kind: 'avoid', lead: verdictFor(GOOD_DAY_VERDICTS.avoid, goal), reason: avoid.reason, ...shared };
  const best = read.best.find((day) => day.date === input.date);
  const voidLine = best?.factors.find((line) => VOID_LINE.test(line));
  if (!best || !voidLine) return null;
  return { kind: 'caution', lead: verdictFor(best.verdict, goal), reason: voidLine, ...shared };
}

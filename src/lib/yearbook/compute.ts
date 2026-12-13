/**
 * The engine half of the 2027 almanac, loaded by the island behind a lazy
 * import and run on the main thread, as /year-score/ and /good-days/ run it:
 *
 * - the Year Ahead Score for the calendar year 2027, from the score's own
 *   browser module (src/lib/year-score/browser.ts): its twelve months are the
 *   almanac's monthly pace;
 * - each month's focus and reset days, from the good day finder
 *   (src/lib/good-days/find.ts) with its "launch" goal, on the reader's own
 *   clock and, through the birth details, the reader's own chart.
 *
 * No new astronomy: both are the calculations the site already publishes.
 * The year's turning points come from Your 2027 sky's worker
 * (src/islands/YearSky.worker.ts). The birth details passed in are used for
 * the call and dropped with it; nothing here is sent, stored or logged.
 */
import { scoreBirth } from '../year-score/browser';
import { findGoodDays, type GoodDaysClock, type GoodDaysResult } from '../good-days/find';
import type { BirthDetails } from '../good-days/personal';
import type { YearScore } from '../year-score/core';
import { ALMANAC_YEAR, monthWindow } from './edition';

export { SITE_CLOCK } from '../occasions/site-clock';

/** How many focus days each month names. */
export const FOCUS_DAY_COUNT = 3;

/** The Year Ahead Score for the 365 days of 2027, from the chart's UTC instant (noon at the birthplace without a time). */
export function almanacYearScore(utc: string, timeKnown: boolean): YearScore {
  const birth = new Date(utc);
  if (!Number.isFinite(birth.getTime())) throw new RangeError('The chart needs a valid instant.');
  return scoreBirth(birth, timeKnown, new Date(Date.UTC(ALMANAC_YEAR, 0, 1))).year;
}

export interface MonthDaysInput {
  /** The person's own birth details, for this call only. */
  birth: BirthDetails;
  /** The reader's time zone: the days are counted on that clock. */
  zone: string;
  /** Today at UTC-12 (src/lib/birth-date-policy.ts, earliestToday), for the finder's age checks. */
  today: string;
}

/** One month's best days to start things, and the days tradition keeps clear. */
export function almanacMonthDays(month: number, input: MonthDaysInput, clock: GoodDaysClock): Promise<GoodDaysResult> {
  const { from, to } = monthWindow(month);
  return findGoodDays({
    goal: 'launch',
    from,
    to,
    zone: input.zone,
    count: FOCUS_DAY_COUNT,
    birth: input.birth,
    today: input.today,
    ageToday: input.today,
  }, clock);
}

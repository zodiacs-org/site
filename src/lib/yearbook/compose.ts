/**
 * The 2027 almanac, composed: the Year Ahead Score's months, Your 2027 sky's
 * personal and shared moments and the good day finder's days, arranged as a
 * cover and twelve month spreads. Engine-free: every number and date here was
 * worked out by those three calculations (src/lib/year-score/core.ts,
 * src/lib/year-sky/scan.ts and moments.ts, src/lib/good-days/find.ts); this
 * module sorts them into months on the reader's clock and phrases each month.
 * It never reads a birth date, time, place or name, and it is pure: the same
 * input gives the same almanac.
 */
import type { GoodDaysResult } from '../good-days/find';
import { GOOD_DAYS_NOTE } from '../good-days/goals';
import type { MonthScore, YearScore } from '../year-score/core';
import { driverTitle, driverTone, scoreTier, type DriverTone, type ScoreTier } from '../year-score/reading';
import type { PersonalYear } from '../year-sky/moments';
import type { YearMoment } from '../year-sky/types';
import { calendarMoments } from '../year-sky/calendar';
import { localDate } from '../personal-calendar/events';
import { readingConfidence } from '../../ai-tools/reading-confidence';
import { ALMANAC_YEAR, FREE_MONTH, MONTH_INDEXES, MONTH_NAMES, monthKey, monthOfDate } from './edition';
import { minorGuard } from './guards';
import {
  ALMANAC_WORDS as W,
  characterSentence,
  dayName,
  daysSentence,
  leadSentence,
  monthCharacter,
  reflection,
  weekdayName,
  type MonthCharacter,
} from './copy';

/** The good day finder's answer for a month, or 'failed' when it could not be worked out. */
export type MonthDays = GoodDaysResult | 'failed';

export interface AlmanacInput {
  /** The Year Ahead Score from 1 January 2027: its twelve months are the calendar year. */
  score: YearScore;
  /** Your 2027 sky's personal year for the chart. */
  personal: PersonalYear;
  /** The shared sky's moments of 2027, as the page renders them. */
  general: readonly YearMoment[];
  /** Each month's focus and reset days, by month index, as they are worked out. */
  days: ReadonlyMap<number, MonthDays>;
  /** Whether the reader has unlocked the full year on this device. */
  unlocked: boolean;
  /** The reader's own time zone; the days were counted in it and the moments are dated in it. */
  zone: string;
  /** The chart's birth date is under 18: romantic wording is softened throughout. */
  minor: boolean;
}

export interface AlmanacTurn {
  key: string;
  /** The instant, for sorting and the calendar. */
  at: string;
  /** The reader's local date, or null for a window already under way on 1 January. */
  date: string | null;
  when: string;
  title: string;
  line: string;
  detail: string;
  /** The planet, for its glyph. */
  body: string;
  personal: boolean;
  confidence: number | null;
  /**
   * The window the moment spans on the reader's clock, first to last local
   * date (a retrograde's two stations, a slow planet's first and last exact
   * pass of the year), or null for a moment of one day.
   */
  span: { from: string; to: string } | null;
}

export interface AlmanacDay {
  date: string;
  when: string;
  verdict: string | null;
  reason: string;
}

export interface SharedLine {
  key: string;
  /** Local date, or null for a window under way as the year opens. */
  date: string | null;
  when: string;
  title: string;
  body: string;
}

export interface MonthSpread {
  score: number;
  character: MonthCharacter;
  /** "Reading confidence NN%" value for the month's pace, takeaway and days. */
  confidence: number;
  takeaway: string;
  /** The strongest slow-planet contact, as the Year Ahead Score names it ("Saturn square your Sun"). */
  lead: string | null;
  turns: AlmanacTurn[];
  days: 'pending' | 'failed' | { focus: AlmanacDay[]; reset: AlmanacDay[] };
  reflection: string;
  mechanics: string[];
}

export interface AlmanacPace {
  index: number;
  name: string;
  score: number;
  character: MonthCharacter;
  quiet: boolean;
}

export interface AlmanacMonth {
  index: number;
  key: string;
  name: string;
  /** January always; every month once unlocked. */
  open: boolean;
  /** The shared sky's dates in the month, on the reader's clock. */
  shared: SharedLine[];
  /** Only for an open month. */
  spread: MonthSpread | null;
}

export interface AlmanacEdition {
  year: number;
  unlocked: boolean;
  timeKnown: boolean;
  confidence: number;
  score: number;
  tier: ScoreTier;
  signs: PersonalYear['signs'];
  highlights: { key: string; title: string; when: string; body: string }[];
  allYear: { key: string; body: string; line: string }[];
  /**
   * Every month's pace, in either edition: the Year Ahead Score works out all
   * twelve on this device (and /year-score/ shows them free), so the cover, the
   * ribbon and the cover card draw the year's whole shape. A month's spread
   * (its turning points, days and question) stays with the months that are
   * open. `quiet` is a month no slow planet touches.
   */
  pace: AlmanacPace[];
  months: AlmanacMonth[];
  zone: string;
  /** The moments of the open months, as Your 2027 sky's calendar writes them, for the calendar file. */
  calendar: YearMoment[];
  /** Every open month has its days (or has failed to get them): the calendar file can be written. */
  complete: boolean;
}

/** How many reset days a month names, at most. */
export const RESET_DAY_COUNT = 3;
const FOCUS_DAY_COUNT = 3;
/**
 * The good day finder's word for a day with cautions (GOOD_DAY_VERDICTS.mixed
 * in src/lib/good-days/find.ts, held equal by yearbook.test.ts; copied so the
 * composer never loads the finder). A focus day says nothing beside its date
 * but this: under "Focus days" a good or strong day needs no label.
 */
export const FOCUS_DAY_CAUTION = 'A mixed day';

/** The month of an instant on the reader's clock, or null outside the edition year. */
function localMonth(at: string, zone: string): { date: string; month: number } | null {
  const date = localDate(at, zone);
  const month = monthOfDate(date);
  return month === null ? null : { date, month };
}

/** The shared sky's dates by month on a clock: what each chapter of the year holds for everyone. */
export function sharedByMonth(general: readonly YearMoment[], zone: string): SharedLine[][] {
  const months: SharedLine[][] = MONTH_INDEXES.map(() => []);
  for (const moment of general) {
    if (moment.underWay) {
      months[0].push({ key: `${moment.id}|under-way`, date: null, when: W.underWay, title: moment.title, body: moment.body });
    }
    for (const date of moment.dates) {
      const local = localMonth(date.at, zone);
      if (!local) continue;
      months[local.month].push({
        key: `${moment.id}|${date.at}`,
        date: local.date,
        when: dayName(local.date),
        title: date.label ? `${moment.body} ${date.label}` : moment.title,
        body: moment.body,
      });
    }
  }
  for (const lines of months) lines.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.key.localeCompare(b.key));
  return months;
}

/** Each month's turning points: the personal moments, and the shared ones no personal moment stands in for. */
function turnsByMonth(personal: readonly YearMoment[], general: readonly YearMoment[], zone: string, guard: (text: string) => string): AlmanacTurn[][] {
  const mine = new Set(personal.map((moment) => moment.id));
  const months: AlmanacTurn[][] = MONTH_INDEXES.map(() => []);
  for (const moment of calendarMoments(personal, general)) {
    const isPersonal = mine.has(moment.id);
    const base = {
      title: guard(moment.title),
      line: guard(moment.line),
      detail: guard(moment.detail),
      body: moment.body,
      personal: isPersonal,
      confidence: moment.confidence,
      span: moment.endAt ? { from: localDate(moment.at, zone), to: localDate(moment.endAt, zone) } : null,
    };
    const dated = moment.dates
      .map((date) => ({ date, local: localMonth(date.at, zone) }))
      .filter((entry): entry is { date: YearMoment['dates'][number]; local: { date: string; month: number } } => entry.local !== null);
    if (moment.underWay && !dated.some((entry) => entry.local.month === 0)) {
      months[0].push({ key: `${moment.id}|under-way`, at: moment.at, date: null, when: W.underWay, ...base });
    }
    for (const { date, local } of dated) {
      months[local.month].push({
        key: `${moment.id}|${date.at}`,
        at: date.at,
        date: local.date,
        when: date.label ? `${dayName(local.date)}, ${date.label}` : dayName(local.date),
        ...base,
      });
    }
  }
  for (const turns of months) {
    turns.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || Number(b.personal) - Number(a.personal) || a.at.localeCompare(b.at) || a.key.localeCompare(b.key));
  }
  return months;
}

/** The moments whose dates fall in the open months, with only those dates, for the calendar file. */
function openMoments(personal: readonly YearMoment[], general: readonly YearMoment[], zone: string, open: (month: number) => boolean, guard: (text: string) => string): YearMoment[] {
  return calendarMoments(personal, general).flatMap((moment) => {
    const dates = moment.dates.filter((date) => {
      const local = localMonth(date.at, zone);
      return local !== null && open(local.month);
    });
    if (!dates.length) return [];
    return [{ ...moment, title: guard(moment.title), line: guard(moment.line), detail: guard(moment.detail), dates }];
  });
}

function focusAndReset(result: GoodDaysResult, guard: (text: string) => string): { focus: AlmanacDay[]; reset: AlmanacDay[] } {
  // The finder ranks its best days; the almanac lists the chosen ones in date order, as a calendar does.
  const focus = [...result.best.slice(0, FOCUS_DAY_COUNT)].sort((a, b) => a.date.localeCompare(b.date)).map((day) => ({
    date: day.date,
    when: weekdayName(day.date),
    verdict: day.verdict === FOCUS_DAY_CAUTION ? day.verdict : null,
    reason: guard(day.reason),
  }));
  const reset = [...result.avoid]
    .sort((a, b) => a.score - b.score || a.date.localeCompare(b.date))
    .slice(0, RESET_DAY_COUNT)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({ date: day.date, when: weekdayName(day.date), verdict: null, reason: guard(day.reason) }));
  return { focus, reset };
}

function spreadFor(
  index: number,
  month: MonthScore,
  score: YearScore,
  turns: AlmanacTurn[],
  days: MonthDays | undefined,
  input: AlmanacInput,
  confidence: number,
  guard: (text: string) => string,
): MonthSpread {
  const name = MONTH_NAMES[index];
  const character = monthCharacter(month.score);
  const lead = month.lead ? { ...month.lead, tone: driverTone(month.lead) as DriverTone } : null;
  const driver = lead ? score.drivers.find((entry) => entry.planet === lead.planet && entry.aspect === lead.aspect && entry.point === lead.point) : undefined;
  const result = days && days !== 'failed' ? days : null;
  const picked = result ? focusAndReset(result, guard) : null;
  const takeaway = [
    characterSentence(name, character, lead === null),
    leadSentence(lead),
    picked ? daysSentence(picked.focus.map((day) => day.date), picked.reset.map((day) => day.date)) : '',
  ].filter(Boolean).join(' ');
  const mechanics = [
    W.mechanicsPace(month.score.toFixed(1), month.support.toFixed(2), month.pressure.toFixed(2)),
    lead
      ? W.mechanicsLead(driverTitle(lead), driver ? { from: dayName(driver.inOrbFrom), to: dayName(driver.inOrbTo), peak: dayName(driver.peak) } : null)
      : W.mechanicsNoLead,
    ...(result ? result.periods.map((period) => period.line) : []),
    GOOD_DAYS_NOTE,
    W.mechanicsPersonal,
    ...(result ? result.messages : []),
    W.mechanicsZone(input.zone),
    W.mechanicsTurns,
  ];
  return {
    score: month.score,
    character,
    confidence,
    takeaway: guard(takeaway),
    lead: lead ? driverTitle(lead) : null,
    turns,
    days: days === undefined ? 'pending' : days === 'failed' ? 'failed' : picked!,
    reflection: reflection(lead, character),
    mechanics: mechanics.map(guard),
  };
}

export function composeAlmanac(input: AlmanacInput): AlmanacEdition {
  const { score, personal, general, unlocked, zone } = input;
  const guard = input.minor ? minorGuard : (text: string) => text;
  const confidence = readingConfidence(personal.detail);
  const isOpen = (month: number) => month === FREE_MONTH || unlocked;
  const turns = turnsByMonth(personal.moments, general, zone, guard);
  const shared = sharedByMonth(general, zone);
  const months: AlmanacMonth[] = MONTH_INDEXES.map((index) => {
    const key = monthKey(index);
    const open = isOpen(index);
    const month = score.months.find((entry) => entry.month === key);
    if (open && !month) throw new RangeError(`The score has no ${key}.`);
    return {
      index,
      key,
      name: MONTH_NAMES[index],
      open,
      shared: shared[index],
      spread: open ? spreadFor(index, month!, score, turns[index], input.days.get(index), input, confidence, guard) : null,
    };
  });
  const firstMonth = (at: string) => localMonth(at, zone)?.month ?? (Date.parse(at) < Date.UTC(ALMANAC_YEAR, 0, 1) ? 0 : 11);
  return {
    year: ALMANAC_YEAR,
    unlocked,
    timeKnown: personal.timeKnown,
    confidence,
    score: score.score,
    tier: scoreTier(score.score),
    signs: personal.signs,
    highlights: personal.highlights.map((moment) => ({
      key: moment.id,
      title: guard(moment.title),
      when: MONTH_NAMES[firstMonth(moment.at)],
      body: moment.body,
    })),
    allYear: personal.allYear.map((moment) => ({ key: moment.id, body: moment.body, line: guard(moment.line) })),
    pace: MONTH_INDEXES.flatMap((index) => {
      const month = score.months.find((entry) => entry.month === monthKey(index));
      return month ? [{ index, name: MONTH_NAMES[index], score: month.score, character: monthCharacter(month.score), quiet: month.lead === null }] : [];
    }),
    months,
    zone,
    calendar: openMoments(personal.moments, general, zone, isOpen, guard),
    complete: months.every((month) => !month.open || input.days.has(month.index)),
  };
}

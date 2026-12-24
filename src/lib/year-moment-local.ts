/**
 * A sign's biggest moment of 2027 on the reader's own clock, under the UTC
 * date and time at the top of its English 2027 horoscope
 * (src/components/HoroscopeYearMoment.astro). The page prints the moment in
 * UTC, as its share card does; once it loads, a small script reads the
 * browser's time zone and writes this line under it, with the event pages'
 * own label for an instant (localMomentLabel, src/lib/events/countdown.ts).
 * When the reader's calendar date is not the UTC one, the line says so.
 *
 * Intl reads the time zone database for both; nothing here adds or subtracts
 * an offset. The zone is read in the browser and goes nowhere else: it is not
 * stored, logged or put in a link. Imports only that label, so the script
 * stays small.
 */
import { localMomentLabel } from './events/countdown';

const DAY_MS = 86_400_000;

/** What the line says after the reader's date and time when that date is not the UTC one. */
export const YEAR_MOMENT_DATE_NOTES = Object.freeze({
  earlier: 'That is a day earlier than the UTC date.',
  later: 'That is a day later than the UTC date.',
});

/** Midnight UTC of the calendar date an instant falls on in a time zone (the reader's when none is given), as Intl reads it. */
function calendarDayIn(at: Date, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'));
}

/** The moment's calendar date in a time zone (the reader's when none is given) minus its UTC date, in days: -1, 0 or 1. */
export function localDayShift(atIso: string, timeZone?: string): number {
  const at = new Date(atIso);
  if (Number.isNaN(at.getTime())) throw new RangeError('year-moment-local: not an instant');
  const shift = Math.round((calendarDayIn(at, timeZone) - Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate())) / DAY_MS);
  if (!Number.isFinite(shift)) throw new RangeError('year-moment-local: no calendar date for this zone');
  return shift;
}

/**
 * The line, e.g. "Your time: Thu, December 23, 2027 at 9:46 PM
 * (America/New York). That is a day earlier than the UTC date." With
 * `zone: false` it leaves out the zone's name in brackets, for a box too
 * narrow for a long one; the date, the time and the note stay.
 */
export function yearMomentLocalLine(atIso: string, timeZone?: string, { zone = true }: { zone?: boolean } = {}): string {
  const label = localMomentLabel(atIso, timeZone);
  const when = zone ? label : label.replace(/ \([^)]*\)$/u, '');
  const shift = localDayShift(atIso, timeZone);
  const note = shift < 0 ? ` ${YEAR_MOMENT_DATE_NOTES.earlier}` : shift > 0 ? ` ${YEAR_MOMENT_DATE_NOTES.later}` : '';
  return `Your time: ${when}.${note}`;
}

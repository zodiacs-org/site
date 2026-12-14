/**
 * Every sign the Moon is in over a run of whole UTC days, each with the first and last day it is in: the due week
 * /baby-zodiac/ lists, from 00:00 UTC three days before the due date to the end of three days after (ZOD-501).
 *
 * Engine-free: the caller passes the Moon's longitude, so importing this module loads no ephemeris. The Moon never
 * turns retrograde and moves between about 11.8 and 15.4 degrees a day, less than a sign, so a day holds at most one
 * change of sign, and the signs it holds are the one it starts in and the one it ends in. Reading each day at its
 * first and last millisecond therefore finds every sign of the run, one the Moon holds for an hour at either end
 * included, and every day each sign is in. A day the Moon changes sign belongs to both signs.
 */
import { SIGNS, signIndexForLongitude, type Sign } from './signs';

const DAY = 86_400_000;

export interface MoonDaySpan {
  /** The first UTC day of the run the Moon is in the sign, YYYY-MM-DD. */
  fromDay: string;
  /** The last UTC day of the run the Moon is in the sign, YYYY-MM-DD: fromDay when it is in one day only. */
  toDay: string;
  sign: Sign;
}

/** The Moon's signs from 00:00 UTC on `firstDay` (YYYY-MM-DD) to the last millisecond of the `days`th day. */
export function moonSignsByDay(
  firstDay: string,
  days: number,
  moonLongitude: (utc: Date) => number,
): MoonDaySpan[] {
  const start = /^\d{4}-\d{2}-\d{2}$/u.test(firstDay) ? Date.parse(`${firstDay}T00:00:00Z`) : Number.NaN;
  if (!Number.isFinite(start) || !Number.isInteger(days) || days < 1) {
    throw new RangeError(`No run of days from ${firstDay} for ${days} days.`);
  }
  const signAt = (at: number) => {
    const longitude = moonLongitude(new Date(at));
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) throw new RangeError('Moon longitude unavailable.');
    return signIndexForLongitude(longitude);
  };
  const spans: MoonDaySpan[] = [];
  for (let offset = 0; offset < days; offset += 1) {
    const dayStart = start + offset * DAY;
    const day = new Date(dayStart).toISOString().slice(0, 10);
    const first = signAt(dayStart);
    const last = signAt(dayStart + DAY - 1);
    const steps = (last - first + 12) % 12;
    // Only forward, and at most one sign a day: anything else is not the Moon, and is not shown.
    if (steps > 1) throw new RangeError(`The Moon cannot move ${steps} signs on ${day}.`);
    for (const index of steps === 0 ? [first] : [first, last]) {
      const open = spans[spans.length - 1];
      if (open && open.sign.slug === SIGNS[index].slug) open.toDay = day;
      else spans.push({ fromDay: day, toDay: day, sign: SIGNS[index] });
    }
  }
  return spans;
}

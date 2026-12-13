/**
 * How every tool and panel shows a sky event's time (ZOD-441): to the nearest minute, half a minute rounding up, so
 * the same new Moon reads 17:37 in the event list, the event search, the 48-hour sky alert, a horoscope's sky facts and
 * the sky calendar's next event alike, never 17:37 in one and 17:36 in another. The exact instant stays in each
 * answer's calculation. Kept apart from ./clear-time.ts so the panels can share it without the event search.
 */
export const MINUTE_MS = 60_000;

/** The instant rounded to the nearest minute, half a minute rounding up. */
export function roundToMinute(utc: string | number | Date): Date {
  return new Date(Math.round(new Date(utc).getTime() / MINUTE_MS) * MINUTE_MS);
}

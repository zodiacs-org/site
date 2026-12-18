/**
 * The Moons a reader has lit on Today: which of the days at the top of the
 * page are (src/components/TodayMoon.astro), and how one more is added by the
 * press and hold where a reading against one's own chart ends
 * (src/components/LightMoon.astro).
 *
 * Both use the dates this browser already keeps for the rings on the last of
 * the three sign cards, by the same rule (cards.mjs): dates only, the
 * reader's own, in one record that never leaves the browser.
 */
import { addDays, daysBetween, localDayKey, lunationFor, lunationRings, readDaysOf, withReadDay } from './cards.mjs';

/**
 * The days at the top of the page that are lit. They are the editions' days
 * (UTC) and the dates kept are the reader's own, so both are counted back
 * from now: the evening reader in Los Angeles, who already has the next day's
 * edition, lights the day the page calls today.
 */
export function litDays(record: unknown, now: number, timeZone?: string): string[] {
  const ahead = daysBetween(localDayKey(now, timeZone), localDayKey(now, 'UTC'));
  return readDaysOf(record).map((day) => addDays(day, ahead));
}

/**
 * The reader's own Moon month: whether each of its 29 or 30 days is lit, and
 * which is now. `null` when the list of Moons does not reach this day.
 */
export function litMonth(record: unknown, now: number, moons: { newMoons: string[]; fullMoons: string[] }, timeZone?: string) {
  const day = localDayKey(now, timeZone);
  const lunation = lunationFor(day, moons, timeZone);
  if (!lunation) return null;
  const { first, days } = lunationRings(lunation, timeZone);
  const read = new Set(readDaysOf(record));
  return { first, today: days.indexOf(day), lit: days.map((date) => read.has(date)) };
}

/** The record with the reader's own day in it, kept as the ending card keeps it. */
export function withLitDay(record: unknown, now: number, first: string, timeZone?: string) {
  return withReadDay(record, localDayKey(now, timeZone), first);
}

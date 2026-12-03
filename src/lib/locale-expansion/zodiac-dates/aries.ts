/**
 * The Sun's entry into Aries in a given year, for the localized zodiac dates
 * FAQ: the same committed instant the table prints (src/lib/zodiac-dates.ts),
 * and the wall clock in a named zone at that instant (Intl, so summer time is
 * included). Each locale writes its own sentence from these facts.
 */
import { ZODIAC_DATE_ROWS } from '../../zodiac-dates';

/**
 * The ISO instant the Sun enters Aries in this year, as the table shows it,
 * or undefined for a year the committed ingress data does not cover (the
 * answer then falls back to a sentence without the date).
 */
export function ariesIngress(year: number): string | undefined {
  return ZODIAC_DATE_ROWS.find((entry) => entry.sign.slug === 'aries')?.ingressUtc[year];
}

/** "14:45", and the local calendar day ("2026-03-20") at that instant in the zone. */
export function wallClock(at: string, timeZone: string): { clock: string; day: string } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(new Date(at)).map((part) => [part.type, part.value]));
  return { clock: `${parts.hour}:${parts.minute}`, day: `${parts.year}-${parts.month}-${parts.day}` };
}

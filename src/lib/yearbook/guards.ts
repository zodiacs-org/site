/**
 * The almanac's age rules, with the site's one policy for each: a birth date
 * under 13 (or still to come) is refused before anything is worked out
 * (src/lib/birth-date-policy.ts), and a reading for a birth date under 18
 * leaves romantic wording out (src/lib/reading-guards.ts). Small and
 * engine-free, so the island checks before it loads anything.
 */
import { birthDateRefusal, earliestToday, type BirthDateRefusal } from '../birth-date-policy';
import { isUnder18, softenMinor } from '../reading-guards';

/** Why a birth date is refused (under 13, or still to come), or null when it may be read. */
export function almanacRefusal(birthDate: string, now: Date = new Date()): BirthDateRefusal | null {
  return birthDateRefusal(birthDate, now);
}

/** Under 18 anywhere on Earth today: the reading leaves romantic wording out. */
export function almanacMinor(birthDate: string, now: Date = new Date()): boolean {
  return isUnder18(birthDate, earliestToday(now));
}

/** Romantic wording, left out of a reading for someone under 18. */
export function minorGuard(text: string): string {
  return softenMinor(text.replaceAll('play, romance and making things', 'play and making things'));
}

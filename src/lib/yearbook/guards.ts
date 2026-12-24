/**
 * The almanac's age rules, with the site's one policy for each: a birth date
 * under 13 (or still to come) is refused before anything is worked out
 * (src/lib/birth-date-policy.ts), and a reading for a birth date under 18
 * leaves romantic wording out (src/lib/reading-guards.ts). Small and
 * engine-free, so the island checks before it loads anything.
 */
import { birthDateRefusal, earliestToday, type BirthDateRefusal } from '../birth-date-policy';
import { isUnder18, softenMinor } from '../reading-guards';
import { almanacWords } from './copy';
import type { AlmanacLocale } from './edition';

/** Why a birth date is refused (under 13, or still to come), or null when it may be read. */
export function almanacRefusal(birthDate: string, now: Date = new Date()): BirthDateRefusal | null {
  return birthDateRefusal(birthDate, now);
}

/** Under 18 anywhere on Earth today: the reading leaves romantic wording out. */
export function almanacMinor(birthDate: string, now: Date = new Date()): boolean {
  return isUnder18(birthDate, earliestToday(now));
}

const englishGuard = (text: string) => softenMinor(text.replaceAll('play, romance and making things', 'play and making things'));

/** A language's [found, said instead] pairs, as patterns that match a whole word or phrase and nothing inside a longer word. */
function localRules(locale: AlmanacLocale): [RegExp, string][] {
  return almanacWords(locale).minorRules.map(([found, instead]) => [
    new RegExp(`(?<![\\p{L}\\p{M}])${found.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?![\\p{L}\\p{M}])`, 'giu'),
    instead,
  ]);
}

/**
 * Romantic wording, left out of a reading for someone under 18. English is
 * softened by the site's own rule; every other language by its own list
 * (almanacWords(locale).minorRules), a capital staying a capital. A staged
 * language whose turning points still arrive in English (./edition.ts,
 * almanacSiteLocale) is softened by both.
 */
export function minorGuard(text: string, locale: AlmanacLocale = 'en'): string {
  if (locale === 'en') return englishGuard(text);
  const local = localRules(locale).reduce((out, [pattern, instead]) => out.replace(pattern, (match) => (
    match[0] !== match[0].toLowerCase() ? instead.charAt(0).toUpperCase() + instead.slice(1) : instead
  )), text);
  return almanacWords(locale).minorRulesAlsoEnglish ? englishGuard(local) : local;
}

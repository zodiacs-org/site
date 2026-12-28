import type { ExpansionLocale, Fact, LocalizedPassage, PassageFacts, PositionFact } from './types';

const INTL: Record<ExpansionLocale, string> = { es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', it: 'it-IT', ru: 'ru-RU' };

const noon = (day: string) => new Date(day.length === 10 ? `${day}T12:00:00Z` : day);

/** French and Brazilian Portuguese write the first of the month as an ordinal: "1er novembre", "1º de dezembro". */
const firstOrdinal = (locale: ExpansionLocale, text: string) => (locale === 'fr'
  ? text.replace(/^1 /u, '1er ')
  : locale === 'pt' ? text.replace(/^1 de /u, '1º de ') : text);

/** "9 de noviembre", "9 novembre"; always the UTC calendar day. */
export function dayMonth(locale: ExpansionLocale, at: string): string {
  return firstOrdinal(locale, new Intl.DateTimeFormat(INTL[locale], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(noon(at)));
}

export function dayMonthYear(locale: ExpansionLocale, at: string): string {
  return firstOrdinal(locale, new Intl.DateTimeFormat(INTL[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(noon(at)));
}

export function weekday(locale: ExpansionLocale, at: string): string {
  return new Intl.DateTimeFormat(INTL[locale], { weekday: 'long', timeZone: 'UTC' }).format(noon(at));
}

/** "noviembre de 2026", as the locale writes a month. */
export function monthYear(locale: ExpansionLocale, month: string): string {
  return new Intl.DateTimeFormat(INTL[locale], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(noon(`${month}-15`));
}

export function monthName(locale: ExpansionLocale, month: number): string {
  const mm = String(month).padStart(2, '0');
  return new Intl.DateTimeFormat(INTL[locale], { month: 'long', timeZone: 'UTC' }).format(noon(`2026-${mm}-15`));
}

/** "07:02 UTC" */
export function utcClock(at: string): string {
  return `${at.slice(11, 16)} UTC`;
}

export const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/**
 * The positions of a career reading's second passage. From MOON_LED_LINES_FROM on, the English
 * passage cites the Sun and the work planet: the planet is stated first, so that the sentence on
 * the Sun's area follows the Sun. In one sign the two share a sentence (`both`), instead of two
 * that differ only by the name.
 */
export function workSky(facts: Fact[], one: (fact: Fact) => string, both: (sun: PositionFact, planet: PositionFact) => string): string {
  const [sun, planet] = facts;
  if (facts.length !== 2 || sun.kind !== 'position' || planet.kind !== 'position') return facts.map(one).join(' ');
  return sun.sign === planet.sign ? both(sun, planet) : `${one(planet)} ${one(sun)}`;
}

/**
 * A love reading's two passages, in the English reading's order: Venus opened it before
 * MOON_LED_LINES_FROM, and the Moon does since. What each says goes with the planet and not with
 * the place, because the emotional climate leans where the Moon is. Venus is written first either
 * way, so the Moon's passage is the one that gives way when both are in one house.
 */
export function loveByPlanet(passages: PassageFacts[], write: (facts: Fact[], venus: boolean) => LocalizedPassage): LocalizedPassage[] {
  const isVenus = ({ facts }: PassageFacts) => facts.some((fact) => fact.kind === 'position' && fact.body === 'Venus');
  const written = new Map([...passages]
    .sort((left, right) => Number(isVenus(right)) - Number(isVenus(left)))
    .map((passage) => [passage, write(passage.facts, isVenus(passage))]));
  return passages.map((passage) => written.get(passage)!);
}

/** Pick a variant deterministically, so a sign's copy is stable from build to build. */
export function pick<T>(items: readonly T[], ...keys: number[]): T {
  const n = keys.reduce((sum, key) => sum + key, 0);
  return items[((n % items.length) + items.length) % items.length];
}

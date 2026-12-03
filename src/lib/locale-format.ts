/**
 * Small typographic rules the translated pages share (ZOD-418): the colon
 * after a label, the decimal separator of a reading's degrees, the first of
 * the month in French and a note that starts a sentence. Each follows the
 * page's own locale, so a page never mixes two conventions.
 */
import { intlLocale } from './i18n/dates';
import type { Locale } from './i18n/core';

/** French sets a narrow no-break space (U+202F) before a colon, as the site's French catalog does. */
export function labelColon(locale: Locale): string {
  return locale === 'fr' ? ' :' : ':';
}

/** "Label: value", with the locale's colon. */
export function labelled(locale: Locale, label: string, value: string): string {
  return `${label}${labelColon(locale)} ${value}`;
}

/**
 * A degree to one decimal, the same digits `toFixed(1)` gives, written with
 * the locale's decimal separator: a comma in Portuguese, French and Italian,
 * a point in Latin American Spanish (es-419) and English.
 */
export function oneDecimal(locale: Locale, value: number): string {
  const separator = new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 1 })
    .formatToParts(1.5)
    .find((part) => part.type === 'decimal')?.value ?? '.';
  return value.toFixed(1).replace('.', separator);
}

/**
 * French writes the first of a month as an ordinal, "1er avril", where Intl
 * prints "1 avril". Only a 1 that stands alone before a month name changes.
 */
export function withFrenchFirstDay(locale: Locale, text: string): string {
  return locale === 'fr' ? text.replace(/(^|[^\p{N}\p{L}])1 (?=\p{L})/gu, '$11er ') : text;
}

/** The day of the month as a chip prints it: "1er" in French, the number elsewhere. */
export function dayOfMonth(locale: Locale, day: number): string {
  return locale === 'fr' && day === 1 ? '1er' : String(day);
}

/** A note that opens a sentence starts with a capital letter, in the locale's own case rules. */
export function sentenceStart(locale: Locale, text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase(intlLocale(locale)) + text.slice(1) : text;
}

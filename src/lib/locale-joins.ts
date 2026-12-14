/**
 * Small joins and number forms that differ by language in the calculator
 * islands (docs/i18n/staging/de/COPY-DECK.md section 10). Every helper keeps
 * the established output for the published locales byte for byte and adds a
 * German branch, which renders only on German pages (held previews today).
 */
import { englishOnlyCue, t, type LookupLocale as Locale } from './i18n';
import { planetLabel } from './i18n/astrology-labels';

const GERMAN_NUMBER = new Map<number, Intl.NumberFormat>();

/**
 * A decimal number with fixed digits. German prints a decimal comma
 * ("1,2"); every other locale keeps `toFixed` ("1.2"), as published.
 */
export function fixedDecimal(locale: Locale, value: number, digits: number): string {
  if (locale !== 'de') return value.toFixed(digits);
  let format = GERMAN_NUMBER.get(digits);
  if (!format) {
    format = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    });
    GERMAN_NUMBER.set(digits, format);
  }
  // toFixed and Intl agree on rounding for the small values these show
  // (orbs, spans, speeds, coordinates); -0 prints as 0 in both.
  return format.format(value).replace(/^-(0(?:,0+)?)$/u, '$1');
}

/**
 * A natal point's label: "natal Moon", "Luna natal" from the catalog's word
 * and the planet. German joins with a hyphen, as a compound: "Radix-Mond";
 * a two-word name keeps its adjective in front: "aufsteigender Radix-Mondknoten".
 */
export function natalPointLabel(locale: Locale, body: string): string {
  const planet = planetLabel(locale, body);
  if (locale !== 'de') return `${t(locale, 'natal')} ${planet}`;
  const words = planet.split(' ');
  const noun = words.pop()!;
  const prefix = words.map((word) => word.toLocaleLowerCase('de-DE')).join(' ');
  return `${prefix ? `${prefix} ` : ''}${t(locale, 'natal')}-${noun}`;
}

/**
 * The link text to a sign's guide. The catalog's "read" verb reads well before
 * a name in the published locales ("Read Aries", "Leer Aries"); German says
 * "Mehr über das Sternzeichen Widder", never "Lesen Widder".
 */
export function signGuideLinkLabel(locale: Locale, signName: string): string {
  return locale === 'de' ? `Mehr über das Sternzeichen ${signName}` : `${t(locale, 'read')} ${signName}`;
}

/**
 * The visible cue a German page appends to a link whose destination is
 * English only (" (auf Englisch)", COPY-DECK.md section 7, compact form), and
 * its tooltip. Undefined everywhere else: the published locales keep the cues
 * they print today.
 */
export function germanEnglishSeam(locale: Locale): { suffix: string; title: string } | undefined {
  if (locale !== 'de') return undefined;
  const cue = englishOnlyCue(locale)!;
  return { suffix: ' (auf Englisch)', title: cue.aria };
}

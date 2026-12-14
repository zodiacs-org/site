/**
 * Sign, element and modality labels for every page locale, German included.
 *
 * src/lib/signs.ts holds the published locales' labels and is part of the
 * daily publication's generator digest (scripts/daily-publication-files.ts),
 * so it changes only together with an edition. The staged German labels
 * (ZOD-519, held preview pages only) live here instead: each function answers
 * German itself and hands every other locale to signs.ts unchanged.
 */
import {
  degreeInSign,
  elementLabel as publishedElementLabel,
  formatLongitude as publishedFormatLongitude,
  modalityLabel as publishedModalityLabel,
  signBySlug,
  signDates as publishedSignDates,
  signEssence as publishedSignEssence,
  signForLongitude,
  signName as publishedSignName,
  type DisplayLocale,
  type Element,
  type Modality,
  type Sign,
} from './signs';

const SIGN_NAME_DE: Readonly<Record<string, string>> = {
  aries: 'Widder',
  taurus: 'Stier',
  gemini: 'Zwillinge',
  cancer: 'Krebs',
  leo: 'Löwe',
  virgo: 'Jungfrau',
  libra: 'Waage',
  scorpio: 'Skorpion',
  sagittarius: 'Schütze',
  capricorn: 'Steinbock',
  aquarius: 'Wassermann',
  pisces: 'Fische',
};

const SIGN_DATES_DE: Readonly<Record<string, string>> = {
  aries: '21. März bis 19. April',
  taurus: '20. April bis 20. Mai',
  gemini: '21. Mai bis 20. Juni',
  cancer: '21. Juni bis 22. Juli',
  leo: '23. Juli bis 22. August',
  virgo: '23. August bis 22. September',
  libra: '23. September bis 22. Oktober',
  scorpio: '23. Oktober bis 21. November',
  sagittarius: '22. November bis 21. Dezember',
  capricorn: '22. Dezember bis 19. Januar',
  aquarius: '20. Januar bis 18. Februar',
  pisces: '19. Februar bis 20. März',
};

const SIGN_ESSENCE_DE: Readonly<Record<string, string>> = {
  aries: 'Antrieb, Mut und Lust auf den Anfang.',
  taurus: 'Ruhe, Genuss und eine Treue, die mit der Zeit wächst.',
  gemini: 'Neugier, Gespräch und ein Kopf, der immer in Bewegung ist.',
  cancer: 'Feingefühl, Erinnerung und Fürsorge für das, was einem lieb ist.',
  leo: 'Wärme, Präsenz und eine natürliche Art zu strahlen.',
  virgo: 'Genauigkeit, praktische Hilfe und ein Blick für das, was das Leben besser macht.',
  libra: 'Charme, Ausgleich und ein feiner Sinn für Gerechtigkeit.',
  scorpio: 'Intensität, Gespür und eine Wahrheit unter der Oberfläche.',
  sagittarius: 'Ehrlichkeit, Weite und die Suche nach Sinn.',
  capricorn: 'Geduld, Ehrgeiz und die Kraft, etwas Echtes aufzubauen.',
  aquarius: 'Unabhängigkeit, eigene Ideen und Liebe zur Zukunft.',
  pisces: 'Fantasie, Mitgefühl und ein Gespür für das Ungesagte.',
};

const ELEMENT_DE: Readonly<Record<Element, string>> = { fire: 'Feuer', earth: 'Erde', air: 'Luft', water: 'Wasser' };
const MODALITY_DE: Readonly<Record<Modality, string>> = { cardinal: 'Kardinal', fixed: 'Fix', mutable: 'Veränderlich' };

const slugOf = (sign: Sign | string) => (typeof sign === 'string' ? signBySlug(sign) : sign).slug;

export function signName(sign: Sign | string, locale: DisplayLocale = 'en'): string {
  return locale === 'de' ? SIGN_NAME_DE[slugOf(sign)] : publishedSignName(sign, locale);
}

export function signDates(sign: Sign | string, locale: DisplayLocale = 'en'): string {
  return locale === 'de' ? SIGN_DATES_DE[slugOf(sign)] : publishedSignDates(sign, locale);
}

export function signEssence(sign: Sign | string, locale: DisplayLocale = 'en'): string {
  return locale === 'de' ? SIGN_ESSENCE_DE[slugOf(sign)] : publishedSignEssence(sign, locale);
}

export function elementLabel(element: Element, locale: DisplayLocale = 'en'): string {
  return locale === 'de' ? ELEMENT_DE[element] : publishedElementLabel(element, locale);
}

export function modalityLabel(modality: Modality, locale: DisplayLocale = 'en'): string {
  return locale === 'de' ? MODALITY_DE[modality] : publishedModalityLabel(modality, locale);
}

/** "3°27′ Löwe" for German; every other locale exactly as signs.ts prints it. */
export function formatLongitude(lon: number, locale: DisplayLocale = 'en'): string {
  if (locale !== 'de') return publishedFormatLongitude(lon, locale);
  const deg = degreeInSign(lon);
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′ ${signName(signForLongitude(lon), locale)}`;
}

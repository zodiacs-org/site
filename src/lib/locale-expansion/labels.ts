/**
 * The labels the expansion's page components print, for every locale those
 * pages are written in. A published locale reads src/lib/signs.ts, the sign
 * display helpers and the astrology catalog exactly as before. German (R1,
 * held, ZOD-538) answers from ./de-terms, because those sources answer the
 * published catalogs only and signs.ts cannot change outside an edition.
 */
import {
  elementLabel as publishedElementLabel,
  modalityLabel as publishedModalityLabel,
  signEssence as publishedSignEssence,
  signName as publishedSignName,
  type Element,
  type Modality,
  type Sign,
} from '../signs';
import { signDateRange as publishedSignDateRange } from '../sign-display';
import { degreeMinutes as publishedDegreeMinutes, utcClock as publishedClockTime } from '../today-sky';
import { ENGLISH_ONLY_COPY } from '../i18n/english-only';
import type { CatalogLocale } from '../i18n/core';
import { rangeWords as publishedRangeWords, type RangeKind } from '../range-words';
import {
  aspectLabel as publishedAspectLabel,
  moonPhaseLabel as publishedMoonPhaseLabel,
  planetLabel as publishedPlanetLabel,
} from '../i18n/astrology';
import {
  ASPECT_DE,
  ELEMENT_DE,
  MODALITY_DE,
  MOON_PHASE_DE,
  PLANET_DE,
  SIGN_ART_ALT_DE,
  SIGN_ESSENCE_DE,
  degreeMinutesDe,
  signDatesDe,
  signLabelDe,
  signNameDe,
} from './de-terms';
import { utcClock as publishedUtcClock } from './horoscope/format';
import type { ExpansionLocale } from './horoscope/types';

/**
 * A sign as a heading, a breadcrumb, a link or a table cell names it. German
 * says "Sternzeichen Krebs", "Sternzeichen Jungfrau" and "Sternzeichen Waage"
 * there, since the bare words are everyday ones; every other name, and every
 * other locale, is the sign's name alone.
 */
export function signLabel(sign: Sign | string, locale: ExpansionLocale): string {
  return locale === 'de' ? signLabelDe(sign) : publishedSignName(sign, locale);
}

/** The bare name, for a place that already says what it is ("15° 32′ Krebs" under "Position"). */
export function signName(sign: Sign | string, locale: ExpansionLocale): string {
  return locale === 'de' ? signNameDe(sign) : publishedSignName(sign, locale);
}

/** "21. März bis 19. April" in German; the published locales' range in words otherwise. */
export function signDateRange(sign: Sign | string, locale: ExpansionLocale): string {
  return locale === 'de' ? signDatesDe(sign) : publishedSignDateRange(sign, locale);
}

export function signEssence(sign: Sign | string, locale: ExpansionLocale): string {
  const slug = typeof sign === 'string' ? sign : sign.slug;
  return locale === 'de' ? SIGN_ESSENCE_DE[slug] : publishedSignEssence(sign, locale);
}

export function elementLabel(element: Element, locale: ExpansionLocale): string {
  return locale === 'de' ? ELEMENT_DE[element] : publishedElementLabel(element, locale);
}

export function modalityLabel(modality: Modality, locale: ExpansionLocale): string {
  return locale === 'de' ? MODALITY_DE[modality] : publishedModalityLabel(modality, locale);
}

export function planetLabel(locale: ExpansionLocale, body: string): string {
  return locale === 'de' ? PLANET_DE[body] ?? body : publishedPlanetLabel(locale, body);
}

export function aspectLabel(locale: ExpansionLocale, aspect: string): string {
  return locale === 'de' ? ASPECT_DE[aspect] ?? aspect : publishedAspectLabel(locale, aspect);
}

export function moonPhaseLabel(locale: ExpansionLocale, phase: string): string {
  return locale === 'de' ? MOON_PHASE_DE[phase] ?? phase : publishedMoonPhaseLabel(locale, phase);
}

/** A closed range in words: German always joins the two ends with "bis". */
export function rangeWords(locale: ExpansionLocale, from: string, to: string, kind: RangeKind = 'days'): string {
  return locale === 'de' ? `${from} bis ${to}` : publishedRangeWords(locale, from, to, kind);
}

/** "15°32′" as the published pages print it; "15° 32′" in German (COPY-DECK.md, section 5). */
export function degreeMinutes(locale: ExpansionLocale, degree: number): string {
  return locale === 'de' ? degreeMinutesDe(degree) : publishedDegreeMinutes(degree);
}

/** "14:32", the UTC clock a page writes "UTC" after; German says "14:32 Uhr". */
export function clockTime(locale: ExpansionLocale, iso: string): string {
  return locale === 'de' ? `${publishedClockTime(iso)} Uhr` : publishedClockTime(iso);
}

/** "07:02 UTC"; in German "07:02 Uhr UTC". */
export function utcClock(locale: ExpansionLocale, at: string): string {
  return locale === 'de' ? publishedUtcClock(at).replace(/ UTC$/u, ' Uhr UTC') : publishedUtcClock(at);
}

/**
 * What ArtFrame needs to describe a sign's painting. Its own alt texts cover
 * the published catalogs; German brings its alt text along and borrows the
 * English catalog for nothing else.
 */
export function signArtProps(locale: ExpansionLocale, sign: string): { locale: CatalogLocale; alt?: string } {
  return locale === 'de' ? { locale: 'en', alt: SIGN_ART_ALT_DE[sign] } : { locale };
}

/**
 * The words a German page puts after a label whose link opens an English
 * page (COPY-DECK.md, section 7: "A German page never links an English
 * destination silently"): " (derzeit nur auf Englisch)", or the compact
 * " (auf Englisch)" on a button, a chip or a card. Empty for a link that
 * stays in German, and for every published locale, whose pages keep the cue
 * they were released with.
 */
export const GERMAN_COMPACT_ENGLISH_CUE = ' (auf Englisch)';
export function englishSeam(locale: ExpansionLocale, href: string, form: 'full' | 'compact' = 'full'): string {
  if (locale !== 'de' || !href.startsWith('/') || href.startsWith('/de/')) return '';
  return form === 'compact' ? GERMAN_COMPACT_ENGLISH_CUE : ENGLISH_ONLY_COPY.de.suffix;
}

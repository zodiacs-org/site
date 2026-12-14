/**
 * Planet, aspect and Moon phase names for every complete catalog, the staged
 * German one included (docs/i18n/staging/de/glossary.json; held preview pages
 * only, ZOD-519). German answers here; every other locale goes to
 * ./astrology.ts unchanged. astrology.ts is bundled into the AI runtime
 * (api/_ai/runtime.mjs, through return-visits/sky-calendar.ts), so the staged
 * tables live in this file, which only the website imports, and the runtime's
 * bytes stay as published.
 */
import {
  aspectLabel as catalogAspectLabel,
  moonPhaseLabel as catalogMoonPhaseLabel,
  planetLabel as catalogPlanetLabel,
} from './astrology';
import type { LookupLocale } from './staged';

const PLANET_LABELS_DE: Record<string, string> = {
  Sun: 'Sonne', Moon: 'Mond', Mercury: 'Merkur', Venus: 'Venus', Mars: 'Mars',
  Jupiter: 'Jupiter', Saturn: 'Saturn', Uranus: 'Uranus', Neptune: 'Neptun', Pluto: 'Pluto',
  'North Node': 'Aufsteigender Mondknoten', 'South Node': 'Absteigender Mondknoten',
};

/** German nouns keep their capital mid-line: "Sonne Quadrat Mond". */
const ASPECT_LABELS_DE: Record<string, string> = {
  conjunction: 'Konjunktion', sextile: 'Sextil', square: 'Quadrat',
  trine: 'Trigon', opposition: 'Opposition',
};

const MOON_PHASE_LABELS_DE: Record<string, string> = {
  'New Moon': 'Neumond',
  'Waxing Crescent': 'Zunehmende Sichel',
  'First Quarter': 'Erstes Viertel',
  'Waxing Gibbous': 'Zunehmender Dreiviertelmond',
  'Full Moon': 'Vollmond',
  'Waning Gibbous': 'Abnehmender Dreiviertelmond',
  'Last Quarter': 'Letztes Viertel',
  'Waning Crescent': 'Abnehmende Sichel',
};

export function planetLabel(locale: LookupLocale, body: string): string {
  if (locale === 'de') return PLANET_LABELS_DE[body] ?? body;
  return catalogPlanetLabel(locale, body);
}

export function aspectLabel(locale: LookupLocale, aspect: string): string {
  if (locale === 'de') return ASPECT_LABELS_DE[aspect] ?? aspect;
  return catalogAspectLabel(locale, aspect);
}

export function moonPhaseLabel(locale: LookupLocale, phase: string): string {
  if (locale === 'de') return MOON_PHASE_LABELS_DE[phase] ?? phase;
  return catalogMoonPhaseLabel(locale, phase);
}

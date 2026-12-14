/**
 * Sign names for the chart wheel's accessible labels.
 *
 * The released catalogue locales (es, pt, fr, it) and Russian read the site's
 * own sign tables (`signName`), so a name is spelled one way everywhere. German
 * and Turkish have no catalogue yet: their twelve names are held here, staged,
 * so a wheel handed `de` or `tr` is ready the day those locales ship. Any other
 * locale, and English, keeps the wheel's own English names.
 */
import { SIGNS, signName } from '../signs';
import { isCatalogLocale, normalizeKnownLocale } from '../i18n/core';

export type StagedWheelLocale = 'de' | 'tr';

const STAGED_SIGN_NAMES: Record<StagedWheelLocale, Record<string, string>> = {
  de: {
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
  },
  tr: {
    aries: 'Koç',
    taurus: 'Boğa',
    gemini: 'İkizler',
    cancer: 'Yengeç',
    leo: 'Aslan',
    virgo: 'Başak',
    libra: 'Terazi',
    scorpio: 'Akrep',
    sagittarius: 'Yay',
    capricorn: 'Oğlak',
    aquarius: 'Kova',
    pisces: 'Balık',
  },
};

function stagedLocale(locale: string): StagedWheelLocale | null {
  const value = locale.trim().toLowerCase();
  if (value === 'de' || value.startsWith('de-')) return 'de';
  if (value === 'tr' || value.startsWith('tr-')) return 'tr';
  return null;
}

/**
 * English sign name → the name in `locale`, for the twelve signs. Empty for
 * English and for a locale with no sign names (the wheel then changes nothing).
 */
export function wheelSignNames(locale: string | null | undefined): Map<string, string> {
  const names = new Map<string, string>();
  if (!locale) return names;
  const staged = stagedLocale(locale);
  const catalog = staged ? null : normalizeKnownLocale(locale);
  if (!staged && !(catalog && catalog !== 'en' && isCatalogLocale(catalog))) return names;
  for (const sign of SIGNS) {
    const local = staged ? STAGED_SIGN_NAMES[staged][sign.slug] : signName(sign, catalog as Parameters<typeof signName>[1]);
    if (local && local !== sign.name) names.set(sign.name, local);
  }
  return names;
}

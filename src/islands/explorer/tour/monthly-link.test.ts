import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOCALE_PATH_PREFIX, localizePath } from '../../../lib/i18n';
import { SIGN_SLUGS } from '../../../lib/signs';

const read = (path: string) => readFileSync(path, 'utf8');

/**
 * The quick tour ends on a monthly forecast card. It is drawn in the browser,
 * where localizePath cannot see the release record, so the translated birth
 * chart page tells it when its language's monthly pages are released.
 */
describe('the chart tour’s monthly horoscope link', () => {
  it('is told by the page, from the release record, when the language has its monthly pages', () => {
    const page = read('src/components/localized/LocalizedBirthChart.astro');
    expect(page).toContain('const monthlyPaths = SIGN_SLUGS.map((slug) => `/horoscopes/${slug}/monthly/`);');
    expect(page).toContain('const monthlyHoroscopePrefix = monthlyPaths.every((path) => !englishOnly(path)) ? LOCALE_PATH_PREFIX[locale] : undefined;');
    expect(page).toContain('<ChartCalculator mode="full" locale={locale} toggleBelowTime monthlyHoroscopePrefix={monthlyHoroscopePrefix} client:idle />');
    // What the page computes on today's record: all four languages have their monthly pages
    // for every sign, so each tour links its own language's page.
    for (const locale of ['es', 'pt', 'fr', 'it'] as const) {
      for (const slug of SIGN_SLUGS) {
        expect(localizePath(locale, `/horoscopes/${slug}/monthly/`)).toBe(`${LOCALE_PATH_PREFIX[locale]}/horoscopes/${slug}/monthly/`);
      }
    }
  });

  it('reaches the tour, which links that language’s page and keeps the English one, with its cue, otherwise', () => {
    expect(read('src/islands/ChartCalculator.tsx')).toContain('monthlyHoroscopePrefix={monthlyHoroscopePrefix}');
    const tour = read('src/islands/explorer/tour/ChartTour.tsx');
    expect(tour).toMatch(/const horoscopeHref = sunSign && monthlyHoroscopePrefix\s*\?\s*`\$\{monthlyHoroscopePrefix\}\$\{horoscopePath\}`\s*:\s*localizePath\(locale, horoscopePath\);/u);
    expect(tour).toContain('const englishOnly = horoscopeHref === horoscopePath ? englishOnlyCue(locale) : undefined;');
    expect(tour).not.toMatch(/still English-only/u);
  });
});

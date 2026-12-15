import { describe, expect, it } from 'vitest';
import { LOCALES, LOCALE_META, alternatePathEntries } from '../src/lib/i18n';
import { SIGN_SLUGS } from '../src/lib/signs';
import { dailyEditions } from '../src/lib/return-visits/chart-of-day';
import learnTranslations from '../src/data/learn-translations.json';

// A translated Learn article has one page per language it is in, English
// included, and each of those pages carries a block for each of those
// languages: English and x-default count every article, a language only its own.
const learnLocales = new Map<string, string[]>();
for (const [locale, paths] of Object.entries(learnTranslations)) {
  for (const path of paths) learnLocales.set(path, [...(learnLocales.get(path) ?? []), locale]);
}
const learnPages = (locale: string) => [...learnLocales.values()]
  .filter((locales) => locale === 'en' || locales.includes(locale))
  .reduce((sum, locales) => sum + locales.length + 1, 0);
// Each Learn hub is live in English and in each language with a published article of its section (ZOD-515), and
// the Learn index (ZOD-527) in each language with a live hub: each live page carries a block for each of those
// languages.
const hubLocalesOf = (section: string) => Object.entries(learnTranslations)
  .filter(([, paths]) => paths.some((path) => path.startsWith(`/learn/${section}/`)))
  .map(([locale]) => locale);
const liveHubLocales = ['planets', 'houses', 'placements', 'aspects'].map(hubLocalesOf).filter((locales) => locales.length > 0);
const hubLocales = Object.keys(learnTranslations).filter((locale) => liveHubLocales.some((locales) => locales.includes(locale)));
const livePageLocales = hubLocales.length ? [hubLocales, ...liveHubLocales] : [];
const hubBlocks = (locale: string) => livePageLocales
  .filter((locales) => locale === 'en' || locales.includes(locale))
  .reduce((sum, locales) => sum + locales.length + 1, 0);
import {
  ABSENT_LOCALES,
  ACTIVE_HREFLANGS,
  HREFLANG_LOCALE_POLICY,
  INACTIVE_HREFLANGS,
  LEARN_HUB_LOCALES,
  STAGED_NOINDEX_LOCALES,
  X_DEFAULT_HREFLANG,
  expansionBlockDeltas,
  expectedHreflangsForPath,
  hreflangRouteFamily,
} from './i18n-hreflang-policy.mjs';

// Blocks added by the locale-expansion families the committed record releases (src/data/locale-expansion-publication.json).
const released = expansionBlockDeltas();

describe('hreflang release policy', () => {
  it('publishes Russian on core routes without activating Arabic or deferred families', () => {
    expect(HREFLANG_LOCALE_POLICY.map((entry) => entry.locale)).toEqual(LOCALES);
    expect(HREFLANG_LOCALE_POLICY.filter((entry) => entry.indexEligible).map((entry) => entry.locale))
      .toEqual(['en', 'es', 'pt', 'fr', 'it', 'ru', 'zh-hans', 'zh-hant']);
    for (const entry of HREFLANG_LOCALE_POLICY) {
      expect(entry.hreflang).toBe(LOCALE_META[entry.locale].hreflang);
    }
    expect(ACTIVE_HREFLANGS).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'ru', 'zh-Hans', 'zh-Hant']);
    expect(INACTIVE_HREFLANGS).toEqual(['ar']);
    expect(STAGED_NOINDEX_LOCALES).toEqual([]);
    expect(ABSENT_LOCALES).toEqual(['ar']);
    expect(X_DEFAULT_HREFLANG).toEqual({
      hreflang: 'x-default', locale: 'en', expectedBlocks: 1224 + (dailyEditions.length + (dailyEditions.length ? 1 : 0)) * 6 + learnPages('en') + hubBlocks('en') + (released['x-default'] ?? 0),
    });
    expect(hreflangRouteFamily('/fr/tools/')).toBe('core');
    expect(hreflangRouteFamily('/birthday/february-29/')).toBe('birthday');
    expect(hreflangRouteFamily('/ru/aries/')).toBe('sign-guide');
    expect(hreflangRouteFamily('/pt/horoscopes/aries/')).toBe('daily-reading');
    expect(hreflangRouteFamily('/it/rising-sign/aries/')).toBe('rising-profile');
    expect(hreflangRouteFamily('/rising-sign/')).toBe('core');
    expect(hreflangRouteFamily('/fr/eclipses/')).toBe('sky-calendar');
    expect(hreflangRouteFamily('/eclipses/2027/')).toBe(null);
    expect(hreflangRouteFamily('/es/compatibility/aries-leo/')).toBe('compatibility-pair');
    expect(hreflangRouteFamily('/compatibility/leo-aries/')).toBe(null);
    expect(hreflangRouteFamily('/es/learn/planets/sun/')).toBe('learn-article');
    expect(hreflangRouteFamily('/learn/aspects/square/')).toBe(null);
    // Each Learn hub goes live in a language with the first published article of its section (ZOD-515):
    // Spanish planets, houses and placements now. No language has an aspects hub yet, and Portuguese,
    // French and Italian stay out until their first batch is listed.
    expect(hubLocales).toEqual(['es']);
    expect(LEARN_HUB_LOCALES).toEqual(hubLocales);
    expect(hubLocalesOf('aspects')).toEqual([]);
    expect(hreflangRouteFamily('/es/learn/placements/')).toBe('learn-hub');
    for (const hub of ['/learn/', '/es/learn/', '/learn/planets/', '/learn/houses/', '/es/learn/placements/']) {
      expect([...expectedHreflangsForPath(hub)]).toEqual(['en', 'es', 'x-default']);
    }
    expect(hreflangRouteFamily('/learn/aspects/')).toBe(null);
    expect([...expectedHreflangsForPath('/es/learn/aspects/')]).toEqual([]);
    expect(alternatePathEntries('/es/learn/houses/').map(({ href }) => href)).toEqual(['/learn/houses/', '/es/learn/houses/']);
    // The Learn index follows the same gate (ZOD-527): no French, Portuguese or Italian alternate until their first article.
    expect(alternatePathEntries('/learn/').map(({ href }) => href)).toEqual(['/learn/', '/es/learn/']);
    expect(hreflangRouteFamily('/fr/learn/')).toBe('learn-hub');
    expect(expectedHreflangsForPath('/learn/planets/sun/')).toEqual(new Set(['en', 'es', 'x-default']));
    expect(hreflangRouteFamily('/compatibility/invite/')).toBe('core');
    // Your 2027 sky, the Moon journal and the sign seasons: es, pt, fr and it; Russian links to the English pages.
    expect(hreflangRouteFamily('/it/seasons/leo/')).toBe('new-pages');
    expect(hreflangRouteFamily('/seasons/ophiuchus/')).toBe(null);
    expect([...expectedHreflangsForPath('/es/your-2027-sky/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/moon-journal/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/compatibility/pisces-pisces/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/retrogrades/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/tools/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'ru', 'x-default']);
    expect([...expectedHreflangsForPath('/birthday/february-29/')])
      .toEqual(['en', 'x-default']);
    expect([...expectedHreflangsForPath('/aries/')])
      .toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/learn/chinese-zodiac/dragon/')])
      .toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'zh-Hans', 'zh-Hant', 'x-default']);
    expect(hreflangRouteFamily('/zh-hant/learn/chinese-zodiac/')).toBe('chinese-zodiac');
    expect([...expectedHreflangsForPath('/zh-hans/aries/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    // The daily horoscopes are released in fr and it (ZOD-419).
    expect([...expectedHreflangsForPath('/horoscopes/aries/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    // The weekly and monthly horoscopes are released in es and pt (ZOD-433) and in fr and it (ZOD-447); the other periods are held.
    expect([...expectedHreflangsForPath('/horoscopes/aries/weekly/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect([...expectedHreflangsForPath('/horoscopes/aries/monthly/')]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    // Tomorrow, love, career and 2027 are released in es and pt (ZOD-448) and in fr and it (ZOD-492).
    for (const period of ['tomorrow', 'love', 'career', '2027']) {
      expect([...expectedHreflangsForPath(`/horoscopes/aries/${period}/`)]).toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    }
    // Rising-sign profiles are translated for es, pt, fr and it; Russian links to the English ones.
    expect([...expectedHreflangsForPath('/rising-sign/aries/')])
      .toEqual(['en', 'es', 'pt-BR', 'fr', 'it', 'x-default']);
    expect(alternatePathEntries('/fr/rising-sign/aries/').map(({ href }) => href)).toEqual([
      '/rising-sign/aries/', '/es/rising-sign/aries/', '/pt/rising-sign/aries/', '/fr/rising-sign/aries/', '/it/rising-sign/aries/',
    ]);
    expect(HREFLANG_LOCALE_POLICY.find((entry) => entry.locale === 'ru')?.routeFamilies).toEqual(['core']);
    expect(HREFLANG_LOCALE_POLICY.find((entry) => entry.locale === 'ar')?.routeFamilies).toEqual([]);
  });

  it('matches application route availability for every published daily edition', () => {
    for (const path of ['/today/', '/horoscopes/', ...SIGN_SLUGS.map((sign) => `/horoscopes/${sign}/`)]) {
      for (const prefix of ['', '/es', '/pt']) {
        const expected = alternatePathEntries(`${prefix}${path}`).map(({ locale }) => LOCALE_META[locale].hreflang);
        expect([...expectedHreflangsForPath(`${prefix}${path}`)]).toEqual([...expected, 'x-default']);
      }
    }
    // Fourteen daily families, four sharing tools, three indexed return tools, twelve rising-sign profiles in
    // five languages, four sky calendars in five languages, the Chinese zodiac guide's 13 pages in its two
    // Chinese editions, the 15 pages of Your 2027 sky, the Moon journal and the sign seasons in five
    // languages, the four Learn hubs in each live language, and owner-approved dated editions.
    expect(HREFLANG_LOCALE_POLICY.find(({ locale }) => locale === 'en')?.expectedBlocks).toBe(569 + 13 * 2 + 14 * 3 + 24 + 18 + 12 * 5 + 4 * 5 + 78 * 5 + 15 * 5 + (dailyEditions.length + (dailyEditions.length ? 1 : 0)) * 6 + learnPages('en') + hubBlocks('en') + (released.en ?? 0));
    expect(HREFLANG_LOCALE_POLICY.find((entry) => entry.locale === 'es')?.expectedBlocks).toBe(203 + 13 * 2 + 14 * 3 + 24 + 18 + 12 * 5 + 4 * 5 + 78 * 5 + 15 * 5 + (dailyEditions.length + (dailyEditions.length ? 1 : 0)) * 6 + learnPages('es') + hubBlocks('es') + (released.es ?? 0));
    expect(HREFLANG_LOCALE_POLICY.find((entry) => entry.locale === 'pt')?.expectedBlocks).toBe(203 + 13 * 2 + 14 * 3 + 24 + 18 + 12 * 5 + 4 * 5 + 78 * 5 + 15 * 5 + (dailyEditions.length + (dailyEditions.length ? 1 : 0)) * 6 + learnPages('pt') + hubBlocks('pt') + (released['pt-BR'] ?? 0));
  });
});

describe('locale expansion hreflang blocks', async () => {
  const { expansionBlockDeltas, expansionFamilyPaths } = await import('./i18n-hreflang-policy.mjs');

  it('adds nothing while every expansion family is held', () => {
    expect(expansionBlockDeltas(() => [])).toEqual({});
  });

  it('counts each released family from its base set', () => {
    // French daily: 13 pages go from {en, es, pt} to four locales; Spanish and
    // Portuguese weeks: 12 English-only pages gain two locales.
    const delta = expansionBlockDeltas((path: string) => (/^\/horoscopes\/(?:[a-z]+\/)?$/.test(path) ? ['fr'] : /\/weekly\/$/.test(path) ? ['es', 'pt'] : []));
    expect(delta).toEqual({ en: 13 + 36, es: 13 + 36, 'pt-BR': 13 + 36, fr: 52, 'x-default': 13 + 36 });
    // A partial release counts only its pages: Spanish weekly for two signs.
    const partial = expansionBlockDeltas((path: string) => (['/horoscopes/leo/weekly/', '/horoscopes/virgo/weekly/'].includes(path) ? ['es'] : []));
    expect(partial).toEqual({ en: 4, es: 4, 'x-default': 4 });
  });

  it('lists the English paths of each family', () => {
    expect(expansionFamilyPaths('horoscope-daily')).toHaveLength(13);
    expect(expansionFamilyPaths('horoscope-2026')).toEqual([]);
    expect(expansionFamilyPaths('horoscope-2027')).toEqual(SIGN_SLUGS.map((sign) => `/horoscopes/${sign}/2027/`));
    expect(expansionFamilyPaths('zodiac-dates')).toEqual(['/learn/zodiac-dates/']);
    expect(expansionFamilyPaths('full-moon').every((path: string) => /^\/full-moon\/\d{4}-\d{2}-\d{2}\/$/.test(path))).toBe(true);
  });
});

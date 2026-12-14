import { describe, expect, it } from 'vitest';
import { LOCALE_PATH_PREFIX, LOCALIZED_PATHS, availableLocalesForPath } from '../lib/i18n';
import { SIGNS, SIGN_SLUGS, signName } from '../lib/signs';
import { EXPANSION_FAMILY_IDS as FAMILY_IDS, expansionState, familyForPath as familyOf } from '../lib/locale-expansion/policy.mjs';
import { horoscopeModule } from '../lib/locale-expansion/horoscope/modules';
import { lunationCopy } from '../lib/locale-expansion/lunation/modules';
import { lunations } from '../lib/locale-expansion/lunation/catalog';
import { zodiacDatesCopy } from '../lib/locale-expansion/zodiac-dates/modules';
import { dailyEditions } from '../lib/return-visits/chart-of-day';
import { CHINESE_ZODIAC_ANIMALS } from '../data/chinese-zodiac';
import learnTranslations from '../data/learn-translations.json';
import { expansionFamilyPaths, hreflangRouteFamily } from '../../scripts/i18n-hreflang-policy.mjs';
import { BREADCRUMB_LABELS, breadcrumbLabel } from './seo.en.mjs';
import { automaticBreadcrumbItems, breadcrumbLabelForLocale } from './seo';
import { LOCAL_BREADCRUMB_KEYS, localBreadcrumbLabel } from './breadcrumb-labels';

/**
 * ZOD-495: every name in the BreadcrumbList of a Spanish, Portuguese, French
 * or Italian page is in that page's language. This builds the names for
 * every translated path the release record publishes (availableLocalesForPath,
 * the source the sitemaps and hreflang read) and for every page of the
 * locale-expansion families the record still holds, so a release cannot
 * ship English crumbs.
 */

type Translated = 'es' | 'pt' | 'fr' | 'it';
const TRANSLATED: readonly Translated[] = ['es', 'pt', 'fr', 'it'];

/** Names that are the same in every language. */
const SAME_IN_EVERY_LANGUAGE = new Set(['Zodiacs.org', 'Astrofolio', 'Terminal', 'SDK']);
/** Words the language spells as English does, as its own catalogue prints them. */
const SAME_WORD: Readonly<Record<Translated, readonly string[]>> = {
  es: ['Eclipses'],
  pt: ['Eclipses'],
  fr: ['Horoscopes', 'Transits'],
  it: ['Privacy'],
};

// The policy module is plain JavaScript; its family ids are strings.
const EXPANSION_FAMILY_IDS = FAMILY_IDS as string[];
const familyForPath = (path: string) => familyOf(path) as string | undefined;

const titleCase = (slug: string) => slug.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const segmentsOf = (path: string) => path.split('/').filter(Boolean);

// English paths with translations, by the families the hreflang policy names
// (scripts/i18n-hreflang-policy.mjs). availableLocalesForPath decides which
// languages publish each one.
const pairs = SIGN_SLUGS.flatMap((a, index) => SIGN_SLUGS.slice(index).map((b) => `/compatibility/${a}-${b}/`));
const PUBLISHED_UNIVERSE = [...new Set([
  ...LOCALIZED_PATHS.keys(),
  ...SIGN_SLUGS.map((slug) => `/rising-sign/${slug}/`),
  ...pairs,
  '/full-moon-calendar/', '/eclipses/', '/mercury-retrograde/', '/retrogrades/',
  '/your-2027-sky/', '/moon-journal/', '/seasons/', ...SIGN_SLUGS.map((slug) => `/seasons/${slug}/`),
  '/learn/chinese-zodiac/', ...CHINESE_ZODIAC_ANIMALS.map((animal) => `/learn/chinese-zodiac/${animal.slug}/`),
  ...Object.values(learnTranslations).flat(),
  ...dailyEditions.map((edition) => `/chart-of-the-day/${edition.day}/`),
  ...EXPANSION_FAMILY_IDS.flatMap((family) => expansionFamilyPaths(family)),
])].filter((path) => path !== '/404.html');

/** Every (path, language) a translated page exists or will exist for. */
function translatedPages(): { path: string; locale: Translated; held: boolean }[] {
  const pages = new Map<string, { path: string; locale: Translated; held: boolean }>();
  for (const path of PUBLISHED_UNIVERSE) {
    for (const locale of availableLocalesForPath(path) ?? []) {
      if ((TRANSLATED as readonly string[]).includes(locale)) {
        pages.set(`${locale}${path}`, { path, locale: locale as Translated, held: false });
      }
    }
  }
  // The held families: every page of every family the record lists for a language.
  for (const row of expansionState().rows) {
    if (!(TRANSLATED as readonly string[]).includes(row.locale)) continue;
    for (const path of expansionFamilyPaths(row.family)) {
      const key = `${row.locale}${path}`;
      if (!pages.has(key)) pages.set(key, { path, locale: row.locale as Translated, held: true });
    }
  }
  return [...pages.values()];
}

// Families whose pages write their own BreadcrumbList; SEO.astro adds none
// to them. The expansion families' names come from their copy modules, as
// their components build them; the others are content pages checked in
// their own tests and in the built HTML.
const OWN_BREADCRUMBS = [
  /^\/(?:aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\/$/u,
  /^\/birth-chart\/$/u,
  /^\/rising-sign\/(?:[a-z]+\/)?$/u,
  /^\/compatibility\/[a-z]+-[a-z]+\/$/u,
  /^\/learn\//u,
  /^\/disclosure\/$/u,
];

/** The names a page's BreadcrumbList gives after the home crumb, or null when its own copy is checked elsewhere. */
function crumbNames(path: string, locale: Translated): string[] | null {
  const family = familyForPath(path);
  const sign = /^\/horoscopes\/([a-z]+)\//u.exec(path)?.[1];
  if (family?.startsWith('horoscope-') && family !== 'horoscope-daily') {
    // src/components/localized/LocalizedHoroscopePeriod.astro
    const chrome = horoscopeModule(locale).chrome;
    const period = segmentsOf(path)[2];
    return [chrome.crumbs, signName(sign!, locale), chrome.periodLabel[period === '2027' ? 'yearly-2027' : period as keyof typeof chrome.periodLabel]];
  }
  if (family === 'full-moon' || family === 'new-moon') {
    // src/components/localized/LocalizedLunationPage.astro
    const copy = lunationCopy(locale);
    const entry = lunations(family === 'full-moon' ? 'full' : 'new').find((item) => `/${family}/${item.date}/` === path);
    if (!entry) throw new Error(`No lunation for ${path}`);
    return [copy.crumbsRoot, copy.h1(entry.facts)];
  }
  // src/components/localized/LocalizedZodiacDates.astro
  if (family === 'zodiac-dates') return [zodiacDatesCopy(locale).h1];
  if (OWN_BREADCRUMBS.some((pattern) => pattern.test(path))) return null;
  // src/components/SEO.astro: one crumb per path segment.
  return segmentsOf(path).map((segment) => breadcrumbLabelForLocale(segment, locale));
}

// What an English page would call any of these segments, its sign names and
// its period names (src/components/HoroscopeProgramPage.astro).
const ENGLISH_NAMES = new Set([
  ...Object.values(BREADCRUMB_LABELS),
  ...SIGNS.map((sign) => sign.name),
  ...PUBLISHED_UNIVERSE.flatMap(segmentsOf).map((segment) => breadcrumbLabelForLocale(segment, 'en')),
  'Daily', 'Tomorrow', 'Weekly', 'Monthly', 'Love', 'Career',
]);

function englishProblem(name: string, path: string, locale: Translated): string | null {
  if (SAME_IN_EVERY_LANGUAGE.has(name) || SAME_WORD[locale].includes(name)) return null;
  // A year or a date as the page prints it.
  if (/^\d{4}(?:-\d{2}-\d{2})?$/u.test(name)) return null;
  // A sign named as the site names it in this language ("Leo" in Spanish).
  if (SIGN_SLUGS.some((slug) => signName(slug, locale) === name)) return null;
  if (segmentsOf(path).some((segment) => titleCase(segment) === name)) return 'a title-cased slug';
  if (ENGLISH_NAMES.has(name)) return 'an English name';
  return null;
}

describe('breadcrumb names on translated pages (ZOD-495)', () => {
  const pages = translatedPages();

  it('covers every translated family, released and held', () => {
    const families = new Set(pages.map(({ path }) => familyForPath(path) ?? hreflangRouteFamily(path)));
    for (const family of [
      'core', 'sign-guide', 'rising-profile', 'compatibility-pair', 'sky-calendar', 'new-pages',
      'learn-article', 'chinese-zodiac', ...EXPANSION_FAMILY_IDS,
    ]) expect(families, family).toContain(family);
  });

  it('names every crumb in the page language', () => {
    const problems: string[] = [];
    let checked = 0;
    for (const { path, locale, held } of pages) {
      const names = crumbNames(path, locale);
      if (!names) continue;
      for (const name of names) {
        checked += 1;
        if (!name) problems.push(`/${locale}${path}: empty name`);
        const problem = englishProblem(name, path, locale);
        if (problem) problems.push(`/${locale}${path}${held ? ' (held)' : ''}: "${name}" is ${problem}`);
      }
    }
    expect(checked).toBeGreaterThan(1000);
    expect(problems).toEqual([]);
  });

  it('names the sections and signs with the words the pages print', () => {
    for (const locale of TRANSLATED) {
      expect(breadcrumbLabelForLocale('taurus', locale)).toBe(signName('taurus', locale));
      expect(breadcrumbLabelForLocale('2026-10-04', locale)).toBe('2026-10-04');
    }
    expect(breadcrumbLabelForLocale('taurus', 'es')).toBe('Tauro');
    expect(breadcrumbLabelForLocale('pisces', 'pt')).toBe('Peixes');
    expect(breadcrumbLabelForLocale('aquarius', 'fr')).toBe('Verseau');
    expect(breadcrumbLabelForLocale('gemini', 'it')).toBe('Gemelli');
    expect(breadcrumbLabelForLocale('chart-of-the-day', 'es')).toBe('Carta del día');
    expect(breadcrumbLabelForLocale('seasons', 'pt')).toBe('Temporadas dos signos');
    expect(breadcrumbLabelForLocale('moon-journal', 'fr')).toBe('Journal lunaire');
    expect(breadcrumbLabelForLocale('your-2027-sky', 'it')).toBe('Il tuo cielo del 2027');
    // Russian takes the names of the pages it builds, never the translated-only ones.
    expect(breadcrumbLabelForLocale('big-three', 'ru')).toBe('Ваше Солнце, Луна и асцендент');
    expect(localBreadcrumbLabel('seasons', 'ru')).toBeUndefined();
  });

  it('leaves the catalogue keys to the catalogue and English untouched', () => {
    for (const key of [...LOCAL_BREADCRUMB_KEYS, ...SIGN_SLUGS]) {
      expect(Object.hasOwn(BREADCRUMB_LABELS, key), key).toBe(false);
    }
    for (const segment of new Set([...PUBLISHED_UNIVERSE.flatMap(segmentsOf), ...LOCAL_BREADCRUMB_KEYS])) {
      expect(localBreadcrumbLabel(segment, 'en')).toBeUndefined();
      expect(breadcrumbLabelForLocale(segment, 'en')).toBe(breadcrumbLabel(segment));
    }
  });
});

/** The languages whose pages SEO.astro gives a trail, Russian included. */
type Localized = Translated | 'ru';
const LOCALIZED: readonly Localized[] = [...TRANSLATED, 'ru'];
const SITE = 'https://zodiacs.org';

describe('breadcrumb item URLs (ZOD-497)', () => {
  it('points every step of a translated page\'s trail at the canonical URL of the page it names', () => {
    // Every canonical on the site ends in a slash (/es/, /es/tools/). The
    // trail runs from the language home down to the page, one step per
    // path segment, each step the canonical of the page at that depth.
    const problems: string[] = [];
    const pagesByLocale: Partial<Record<Localized, number>> = {};
    for (const path of ['/', ...PUBLISHED_UNIVERSE]) {
      for (const locale of availableLocalesForPath(path) ?? []) {
        if (!(LOCALIZED as readonly string[]).includes(locale)) continue;
        const prefix = LOCALE_PATH_PREFIX[locale as Localized];
        const pagePath = `${prefix}${path}`;
        const segments = segmentsOf(path);
        const expected = path === '/'
          ? [`${SITE}/`, `${SITE}${prefix}/`]
          : [`${SITE}${prefix}/`, ...segments.map((_, depth) => `${SITE}${prefix}/${segments.slice(0, depth + 1).join('/')}/`)];
        const actual = automaticBreadcrumbItems(pagePath, locale as Localized).map(({ item }) => item);
        if (JSON.stringify(actual) !== JSON.stringify(expected)) problems.push(`${pagePath}: ${actual.join(' > ')}`);
        if (actual.at(-1) !== `${SITE}${pagePath}`) problems.push(`${pagePath}: the last step is not the page itself`);
        pagesByLocale[locale as Localized] = (pagesByLocale[locale as Localized] ?? 0) + 1;
      }
    }
    for (const locale of LOCALIZED) expect(pagesByLocale[locale], locale).toBeGreaterThan(10);
    expect(problems).toEqual([]);
  });

  it('gives each language home its slash', () => {
    for (const locale of LOCALIZED) {
      const prefix = LOCALE_PATH_PREFIX[locale];
      expect(automaticBreadcrumbItems(`${prefix}/tools/`, locale)[0], locale).toEqual({
        '@type': 'ListItem', position: 1, name: 'Zodiacs.org', item: `${SITE}${prefix}/`,
      });
      expect(automaticBreadcrumbItems(`${prefix}/`, locale).map(({ item }) => item), locale)
        .toEqual([`${SITE}/`, `${SITE}${prefix}/`]);
    }
    expect(automaticBreadcrumbItems('/es/sky-calendar/', 'es')).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Zodiacs.org', item: 'https://zodiacs.org/es/' },
      { '@type': 'ListItem', position: 2, name: 'Suscríbete al cielo', item: 'https://zodiacs.org/es/sky-calendar/' },
    ]);
  });

  it('leaves English trails as they were', () => {
    expect(automaticBreadcrumbItems('/horoscopes/taurus/love/', 'en').map(({ position, item }) => [position, item])).toEqual([
      [1, 'https://zodiacs.org/'],
      [2, 'https://zodiacs.org/horoscopes/'],
      [3, 'https://zodiacs.org/horoscopes/taurus/'],
      [4, 'https://zodiacs.org/horoscopes/taurus/love/'],
    ]);
    expect(automaticBreadcrumbItems('/tools/', 'en')).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Zodiacs.org', item: 'https://zodiacs.org/' },
      { '@type': 'ListItem', position: 2, name: breadcrumbLabel('tools'), item: 'https://zodiacs.org/tools/' },
    ]);
  });
});

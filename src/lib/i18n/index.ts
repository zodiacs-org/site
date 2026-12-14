import { SIGN_SLUGS } from '../signs';
import { enabledLocalesForPath, publishedLocalesForPath } from '../locale-expansion/policy.mjs';
import {
  DEFAULT_LOCALE,
  LOCALES,
  type Locale,
} from './core';
import { clientUiMessage } from './ui/client';
import { serverUiMessage } from './ui/server';
import type { UiKey } from './ui/schema';
import { LEARN_GLOSSARY_PATH, LEARN_HUB_PATH, learnTranslations } from '../learn-translations';

export {
  DEFAULT_LOCALE,
  CATALOG_LOCALES,
  LOCALES,
  LOCALE_META,
  RELEASED_LOCALES,
  SECTION_LOCALES,
  isLocale,
  isCatalogLocale,
  isPageLocale,
  isReleasedLocale,
  isSectionLocale,
  localeHtmlLang,
  normalizeKnownLocale,
  normalizeCatalogLocale,
  normalizeLocale,
  normalizePageLocale,
  normalizeReleasedLocale,
  requireReleasedLocale,
  requireCatalogLocale,
  type CatalogLocale,
  type Locale,
  type LocaleMeta,
  type PageLocale,
  type ReleasedLocale,
  type SectionLocale,
  type TextDirection,
} from './core';
export { UI } from './ui/server';
export { ENGLISH_ONLY_COPY, englishOnlyCue, type EnglishOnlyCue } from './english-only';
export { pluralCategory, pluralText, tp } from './plural';
export type { PluralCatalog, PluralCategory, PluralForms } from './plural';
export type { UiKey } from './ui/schema';

/** Kept separate so client-side path helpers do not carry head-only metadata. */
export const LOCALE_PATH_PREFIX = {
  en: '',
  es: '/es',
  pt: '/pt',
  fr: '/fr',
  it: '/it',
  ru: '/ru',
  ar: '/ar',
  'zh-hans': '/zh-hans',
  'zh-hant': '/zh-hant',
} as const satisfies Record<Locale, string>;

/** D9 policy: authored interpretation corpora remain English-only. */
export function showsEnglishOnlyInterpretation(locale: Locale): boolean {
  return locale === 'en';
}

const CORE_LOCALIZED_PATHS = [
  '/',
  '/tools/',
  '/big-three/',
  '/compatibility/invite/',
  '/group-charts/',
  '/chart-twins/',
  '/sky-calendar/',
  '/astrologer-kit/',
  '/your-sky-wrapped/',
  '/chart-of-the-day/',
  '/birth-chart/',
  '/compatibility/',
  '/moon-sign/',
  '/rising-sign/',
  '/moon-phase/',
  '/saturn-return/',
  '/transits/',
  '/baby-zodiac/',
  '/profile/',
  '/methodology/',
  '/privacy/',
  '/disclosure/',
  '/404.html',
  ...SIGN_SLUGS.map((slug) => `/${slug}/`),
];

/**
 * Route publication is independent from catalog readiness. Future RU/AR
 * catalogs cannot publish a URL until that locale is added to a route policy.
 */
export const CORE_ROUTE_LOCALES = ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const satisfies readonly Locale[];

/** Published daily editions; longer-range forecasts remain English-only. */
export const DAILY_READING_ROUTE_LOCALES = ['en', 'es', 'pt'] as const satisfies readonly Locale[];
const DAILY_READING_PATHS = [
  '/today/',
  '/horoscopes/',
  ...SIGN_SLUGS.map((slug) => `/horoscopes/${slug}/`),
];

/** RU sign-guide shells stay renderable but are withheld from discovery. */
export const INDEXABLE_SIGN_GUIDE_LOCALES = ['en', 'es', 'pt', 'fr', 'it'] as const satisfies readonly Locale[];

/** Complete private-preview trees awaiting a later indexability release. */
export const STAGED_CORE_ROUTE_LOCALES = [] as const satisfies readonly Locale[];

/** Birthday and Chinese-zodiac families remain outside R1/R2/A1/A2. */
export const PROGRAMMATIC_ROUTE_LOCALES = ['en', 'es', 'pt', 'fr', 'it'] as const satisfies readonly Locale[];

/**
 * The Chinese zodiac guide also has Simplified and Traditional Chinese
 * editions. Like the translated families below, this is answered on the
 * server only: every link to those editions is server-rendered.
 */
export const CHINESE_ZODIAC_ROUTE_LOCALES = [
  'en', 'es', 'pt', 'fr', 'it', 'zh-hans', 'zh-hant',
] as const satisfies readonly Locale[];

function chineseZodiacLocales(): readonly Locale[] {
  return import.meta.env.SSR ? CHINESE_ZODIAC_ROUTE_LOCALES : PROGRAMMATIC_ROUTE_LOCALES;
}

/** Byte-compatible locale-home fallback; future locales never join it. */
export const LEGACY_HOME_SELECTOR_LOCALES = ['en', 'es', 'pt', 'fr', 'it'] as const satisfies readonly Locale[];

/** Discovery metadata has no side effects; client navigation can omit this map. */
export const LOCALIZED_PATHS: ReadonlyMap<string, readonly Locale[]> = /*#__PURE__*/ (() => new Map<string, readonly Locale[]>([
  ...CORE_LOCALIZED_PATHS.map((path) => [
    path,
    SIGN_SLUGS.some((slug) => path === `/${slug}/`)
      ? INDEXABLE_SIGN_GUIDE_LOCALES
      : CORE_ROUTE_LOCALES,
  ] as const),
  ...DAILY_READING_PATHS.map((path) => [path, DAILY_READING_ROUTE_LOCALES] as const),
]))();

const BIRTHDAY_MONTH_LENGTHS: Readonly<Record<string, number>> = Object.freeze({
  january: 31,
  february: 29,
  march: 31,
  april: 30,
  may: 31,
  june: 30,
  july: 31,
  august: 31,
  september: 30,
  october: 31,
  november: 30,
  december: 31,
});
const CHINESE_ZODIAC_SLUGS = new Set([
  'rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake',
  'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig',
]);

function isLocalizedChineseZodiacPath(path: string): boolean {
  if (path === '/learn/chinese-zodiac/') return true;
  const animal = path.match(/^\/learn\/chinese-zodiac\/([a-z]+)\/$/)?.[1];
  if (animal) return CHINESE_ZODIAC_SLUGS.has(animal);

  return false;
}

function isLocalizedBirthdayPath(path: string): boolean {
  const birthday = path.match(/^\/birthday\/([a-z]+)-(\d{1,2})\/$/);
  if (!birthday) return false;
  const maxDay = BIRTHDAY_MONTH_LENGTHS[birthday[1]];
  const day = Number(birthday[2]);
  return Boolean(maxDay && birthday[2] === String(day) && day >= 1 && day <= maxDay);
}

/**
 * Rising-sign profiles, the four sky-calendar hubs, the 78 compatibility
 * pairs, Your 2027 sky, the Moon journal and the sign-season hub with its
 * twelve season pages are translated for es, pt, fr and it (the same set as
 * PROGRAMMATIC_ROUTE_LOCALES); Russian links to the English pages.
 *
 * Answered on the server only: every link to these pages is server-rendered,
 * and this module's browser copy sits inside route budgets with a few bytes
 * of headroom. A browser component that links to them must take the
 * localized href as a prop rather than call localizePath.
 */
function isTranslatedFamilyPath(path: string): boolean {
  if (!import.meta.env.SSR) return false;
  const rising = /^\/rising-sign\/([a-z]+)\/$/.exec(path)?.[1];
  if (rising) return SIGN_SLUGS.includes(rising);
  const pair = /^\/compatibility\/([a-z]+)-([a-z]+)\/$/.exec(path);
  if (pair) {
    const first = SIGN_SLUGS.indexOf(pair[1]);
    return first >= 0 && first <= SIGN_SLUGS.indexOf(pair[2]);
  }
  const season = /^\/seasons\/([a-z]+)\/$/.exec(path)?.[1];
  if (season) return SIGN_SLUGS.includes(season);
  return /^\/(?:full-moon-calendar|eclipses|mercury-retrograde|retrogrades|your-2027-sky|moon-journal|seasons)\/$/.test(path);
}

/**
 * The 2026-11 locale expansion (src/data/locale-expansion-publication.json)
 * adds locales family by family once each is released; held families add
 * nothing. Server only, like the translated families above.
 */
function withExpansion(
  canonical: string,
  base: readonly Locale[] | undefined,
  kind: 'published' | 'enabled',
): readonly Locale[] | undefined {
  // The policy is reached only inside this server branch, so browser bundles
  // drop it (and the publication record) entirely.
  if (!import.meta.env.SSR) return base;
  const extra: (path: string) => readonly string[] = kind === 'published' ? publishedLocalesForPath : enabledLocalesForPath;
  const added = extra(canonical).filter((locale) => !base?.includes(locale as Locale)) as Locale[];
  if (!added.length) return base;
  return [...(base ?? [DEFAULT_LOCALE]), ...added];
}

/**
 * Translated Learn articles (planets, houses, placements, aspects), listed per
 * locale in src/data/learn-translations.json. Unlike the families above, a Learn article
 * is published one language at a time, so each path carries its own locale
 * list: English plus every locale that has the translation. The routes under
 * src/pages/{locale}/learn/ assert the list matches the published entries.
 * The four Learn hubs (planets, houses, placements, aspects) go live in a
 * locale with its first published article, all four together, and stay out
 * of that locale while its list is empty (learnHubLocales). The glossary
 * (ZOD-546) follows the same gate as the hubs.
 * Answered on the server only, like isTranslatedFamilyPath.
 */
function translatedLearnLocales(path: string): readonly Locale[] | undefined {
  if (!import.meta.env.SSR) return undefined;
  const hub = LEARN_HUB_PATH.test(path) || path === LEARN_GLOSSARY_PATH;
  const locales = (Object.entries(learnTranslations) as [Locale, readonly string[]][])
    .filter(([, paths]) => (hub ? paths.length > 0 : paths.includes(path)))
    .map(([locale]) => locale);
  return locales.length ? [DEFAULT_LOCALE, ...locales] : undefined;
}

export function availableLocalesForPath(path: string): readonly Locale[] | undefined {
  const canonical = stripLocale(path);
  return withExpansion(canonical, baseAvailableLocalesForPath(canonical), 'published');
}

function baseAvailableLocalesForPath(canonical: string): readonly Locale[] | undefined {
  if (/^\/chart-of-the-day\/\d{4}-\d{2}-\d{2}\/$/.test(canonical)) return CORE_ROUTE_LOCALES;
  return LOCALIZED_PATHS.get(canonical)
    ?? (isLocalizedChineseZodiacPath(canonical) ? chineseZodiacLocales() : undefined)
    ?? (isTranslatedFamilyPath(canonical) ? PROGRAMMATIC_ROUTE_LOCALES : undefined)
    ?? translatedLearnLocales(canonical)
    ?? (isLocalizedBirthdayPath(canonical) ? [DEFAULT_LOCALE] : undefined);
}

/** Internal rendering availability; never use this for discovery metadata. */
export function renderableLocalesForPath(path: string): readonly Locale[] | undefined {
  const canonical = stripLocale(path);
  return withExpansion(canonical, baseRenderableLocalesForPath(canonical), 'enabled');
}

function baseRenderableLocalesForPath(canonical: string): readonly Locale[] | undefined {
  if (CORE_LOCALIZED_PATHS.includes(canonical) || /^\/chart-of-the-day\/\d{4}-\d{2}-\d{2}\/$/.test(canonical)) {
    return [...CORE_ROUTE_LOCALES, ...STAGED_CORE_ROUTE_LOCALES];
  }
  if (DAILY_READING_PATHS.includes(canonical)) return DAILY_READING_ROUTE_LOCALES;
  if (isLocalizedChineseZodiacPath(canonical)) return chineseZodiacLocales();
  const learn = translatedLearnLocales(canonical);
  if (learn) return learn;
  return isLocalizedBirthdayPath(canonical)
    || isTranslatedFamilyPath(canonical)
    ? PROGRAMMATIC_ROUTE_LOCALES
    : undefined;
}

export function stripLocale(path: string): string {
  for (const locale of LOCALES) {
    const prefix = LOCALE_PATH_PREFIX[locale];
    if (!prefix) continue;
    if (path === prefix) return '/';
    if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length) || '/';
  }
  return path;
}

export function localizePath(locale: Locale, path: string): string {
  if (path.startsWith('http') || path.startsWith('#')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  const canonical = stripLocale(clean);
  if (locale === DEFAULT_LOCALE) return canonical;
  if (!renderableLocalesForPath(canonical)?.includes(locale)) return canonical;
  return `${LOCALE_PATH_PREFIX[locale]}${canonical}`;
}

export type AlternatePaths = Partial<Record<Locale, string>>;
export interface AlternatePathEntry { locale: Locale; href: string }

export function alternatePaths(path: string): AlternatePaths | null {
  // Astro emits nested locale 404s at /{locale}/404/, while English remains
  // /404.html. Normalize only this server-rendered alternate-link family so
  // the client path helper stays byte-identical.
  const clean = path.endsWith('/404/') ? '/404.html' : stripLocale(path);
  const locales = availableLocalesForPath(clean);
  if (!locales) return null;
  return Object.fromEntries(
    locales.map((locale) => [
      locale,
      clean === '/404.html' && locale !== DEFAULT_LOCALE
        ? `${LOCALE_PATH_PREFIX[locale]}/404/`
        : localizePath(locale, clean),
    ]),
  ) as AlternatePaths;
}

/** Ordered route-derived entries for selectors, head metadata, and sitemaps. */
export function alternatePathEntries(path: string): AlternatePathEntry[] {
  const alternates = alternatePaths(path);
  if (!alternates) return [];
  return Object.entries(alternates).map(([locale, href]) => ({
    locale: locale as Locale,
    href,
  }));
}

/** Visible navigation only; unlike discovery metadata, includes noindex previews. */
export function renderableAlternatePathEntries(path: string): AlternatePathEntry[] {
  const clean = path.endsWith('/404/') ? '/404.html' : stripLocale(path);
  const locales = renderableLocalesForPath(clean);
  if (!locales) return [];
  return locales.map((locale) => ({
    locale,
    href: clean === '/404.html' && locale !== DEFAULT_LOCALE
      ? `${LOCALE_PATH_PREFIX[locale]}/404/`
      : localizePath(locale, clean),
  }));
}

export function t(locale: Locale, key: UiKey): string {
  return import.meta.env.SSR ? serverUiMessage(locale, key) : clientUiMessage(locale, key);
}

export function tf(
  locale: Locale,
  key: UiKey,
  values: Record<string, string | number>,
): string {
  return t(locale, key).replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (token, name: string) => (
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : token
  ));
}

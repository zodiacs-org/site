/**
 * The names a translated page's BreadcrumbList gives the path segments that
 * have no entry in the breadcrumb catalogue (BREADCRUMB_LABELS in
 * ./seo.en.mjs and its translations in ./additions.*.mjs).
 *
 * SEO.astro names each segment through breadcrumbLabelForLocale (./seo.ts).
 * A segment outside the catalogue used to fall back to its slug in title
 * case, so the structured data of Spanish, Portuguese, French and Italian
 * pages named signs and pages in English ("Taurus", "Big Three") while the
 * page itself printed them in its own language (ZOD-495).
 *
 * Every name here is one the page already prints in that language: the
 * site's sign names, and each page's own heading, which is also the name the
 * translated tools hub links it by. English pages never read this module, so
 * their breadcrumbs keep their names.
 */
import type { ShellLocale as PageLocale } from '../lib/i18n/staged';
import { SIGN_SLUGS } from '../lib/signs';
import { signName } from '../lib/sign-labels';
import { sharingText } from '../lib/sharing/copy';
import { returnText } from '../lib/return-visits/copy';
import { seasonUi } from '../lib/seasons/copy';
import { MOON_JOURNAL_PAGE_COPY } from '../lib/moon-journal/page-copy';
import { yearSkyWords } from '../lib/year-sky/copy';
// Each language registers its Your 2027 sky words when imported, as the
// translated tools hub does (src/components/return-visits/ReturnToolLinks.astro).
import '../lib/year-sky/copy-es';
import '../lib/year-sky/copy-pt';
import '../lib/year-sky/copy-fr';
import '../lib/year-sky/copy-it';

/** Languages whose pages take their breadcrumb names from here. */
type NamedLocale = 'es' | 'pt' | 'fr' | 'it' | 'ru';
type TranslatedLocale = Exclude<NamedLocale, 'ru'>;

const NAMED_LOCALES: readonly NamedLocale[] = ['es', 'pt', 'fr', 'it', 'ru'];

/**
 * Pages built in Spanish, Portuguese, French, Italian and Russian
 * (src/pages/[sharingLocale]/ and src/pages/[returnLocale]/), named by their
 * headings.
 */
const PAGE_HEADINGS: Readonly<Record<string, (locale: NamedLocale) => string>> = Object.freeze({
  'big-three': (locale) => sharingText(locale, 'bigTitle'),
  invite: (locale) => sharingText(locale, 'inviteTitle'),
  'group-charts': (locale) => sharingText(locale, 'groupTitle'),
  'chart-twins': (locale) => sharingText(locale, 'twinsTitle'),
  'sky-calendar': (locale) => returnText(locale, 'calendarTitle'),
  'astrologer-kit': (locale) => returnText(locale, 'kitTitle'),
  'your-sky-wrapped': (locale) => returnText(locale, 'wrappedTitle'),
  'chart-of-the-day': (locale) => returnText(locale, 'dayTitle'),
});

/**
 * Pages translated for Spanish, Portuguese, French and Italian only
 * (src/pages/[releasedLocale]/), named as the translated tools hub names them.
 */
const TRANSLATED_PAGE_HEADINGS: Readonly<Record<string, (locale: TranslatedLocale) => string>> = Object.freeze({
  seasons: (locale) => seasonUi(locale).hubTitle,
  'your-2027-sky': (locale) => yearSkyWords(locale).heroTitle,
  'moon-journal': (locale) => MOON_JOURNAL_PAGE_COPY[locale].appName,
});

/** The segments this module names, besides the twelve sign slugs and dates. */
export const LOCAL_BREADCRUMB_KEYS: readonly string[] = Object.freeze([
  ...Object.keys(PAGE_HEADINGS),
  ...Object.keys(TRANSLATED_PAGE_HEADINGS),
]);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * The name of a path segment on a page in `locale`, or undefined when this
 * module has none (English, the Chinese section locales, or a segment the
 * catalogue names).
 */
export function localBreadcrumbLabel(key: string, locale: PageLocale): string | undefined {
  if (!(NAMED_LOCALES as readonly string[]).includes(locale)) return undefined;
  const named = locale as NamedLocale;
  if ((SIGN_SLUGS as readonly string[]).includes(key)) return signName(key, named);
  // A dated page (a chart of the day edition) is named by its date as the
  // page prints it, not by the slug in title case.
  if (ISO_DATE.test(key)) return key;
  if (Object.hasOwn(PAGE_HEADINGS, key)) return PAGE_HEADINGS[key](named);
  if (Object.hasOwn(TRANSLATED_PAGE_HEADINGS, key) && named !== 'ru') return TRANSLATED_PAGE_HEADINGS[key](named);
  return undefined;
}

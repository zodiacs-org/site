/** Source-controlled editorial owners; rebuilding is not a content revision.
 * Dates preserve the reviewed sitemap baseline, except /learn/: Search's
 * September 5 content revision (034ee2f) supersedes its August 23 receipt;
 * the October 16 design sweep (labels and dash punctuation) dates them all,
 * and /learn/aspects/ gained its natal planet-pair section on October 26. /learn/placements/
 * got back the space before its count of combinations on December 1.
 * No reliable first-publication receipt is available for these pages.
 */
import learnTranslations from '../data/learn-translations.json' with { type: 'json' };

const animals = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];
const locales = ['en', 'es', 'pt', 'fr', 'it'];
const learnHubSections = ['planets', 'houses', 'placements', 'aspects'];
/**
 * The translated Learn hubs (ZOD-515). Each goes live in a language with the first published article of its
 * own section (src/data/learn-translations.json); until then the language has no hub there to date.
 * Record each live hub's first-publication date here, by language and section, in the change that lists the
 * section's first article: src/lib/learn-hubs.test.ts fails while a live hub has none.
 */
export const LEARN_HUB_FIRST_PUBLISHED = Object.freeze({
  es: Object.freeze({ planets: '2026-12-15', houses: '2026-12-15', placements: '2026-12-15' }),
});
const liveLearnHubs = locales.filter((locale) => locale !== 'en').flatMap((locale) => learnHubSections
  .filter((section) => (learnTranslations[locale] ?? []).some((path) => path.startsWith(`/learn/${section}/`)))
  .map((section) => [locale, section]));
export const EDITORIAL_METADATA = Object.freeze(Object.fromEntries([
  ...[
    // The cover's painting gave way to the labelled chart wheel on 2026-11-30, and
    // the closing invitation shows a chart wheel from 14 December.
    ['/learn/', '2026-12-14'],
    ['/learn/houses/', '2026-10-16'],
    ['/learn/planets/', '2026-10-16'],
    ['/learn/aspects/', '2026-10-25'],
    ['/learn/placements/', '2026-12-01'],
  ].map(([path, modified]) => [path, Object.freeze({ type: 'CollectionPage', modified })]),
  // The translated Learn hubs (ZOD-515), each in the languages that have published an article of its section.
  ...liveLearnHubs.map(([locale, section]) => [
    `/${locale}/learn/${section}/`,
    Object.freeze({ type: 'CollectionPage', modified: LEARN_HUB_FIRST_PUBLISHED[locale]?.[section] ?? '2026-12-15' }),
  ]),
  ...locales.flatMap((locale) => ['', ...animals.map((animal) => `${animal}/`)].map((suffix) => [
    `${locale === 'en' ? '' : `/${locale}`}/learn/chinese-zodiac/${suffix}`,
    Object.freeze({ type: 'Article', modified: '2026-10-16' }),
  ])),
  // The approved animal art (2026-10-26) revises the English animal pages.
  ...animals.map((animal) => [
    `/learn/chinese-zodiac/${animal}/`,
    Object.freeze({ type: 'Article', modified: '2026-10-26' }),
  ]),
  // The Simplified and Traditional Chinese editions of the guide, first published 2026-10-24.
  // Their animal pages gained the approved painted art on 2026-10-26.
  ...['zh-hans', 'zh-hant'].flatMap((locale) => ['', ...animals.map((animal) => `${animal}/`)].map((suffix) => [
    `/${locale}/learn/chinese-zodiac/${suffix}`,
    Object.freeze({ type: 'Article', modified: suffix ? '2026-10-26' : '2026-10-24' }),
  ])),
  // The row of Western sign discs and its caption left every Chinese zodiac page,
  // hub and animals, in all seven languages on 2026-11-22 (owner request).
  ...[...locales, 'zh-hans', 'zh-hant'].flatMap((locale) => ['', ...animals.map((animal) => `${animal}/`)].map((suffix) => [
    `${locale === 'en' ? '' : `/${locale}`}/learn/chinese-zodiac/${suffix}`,
    Object.freeze({ type: 'Article', modified: '2026-11-22' }),
  ])),
]));

/** @param {string} path */
export function editorialMetadata(path) {
  const owner = EDITORIAL_METADATA[path];
  if (!owner) throw new Error(`Missing editorial metadata owner: ${path}`);
  return owner;
}

/** @param {string} path */
export function editorialDates(path) {
  return { dateModified: `${editorialMetadata(path).modified}T00:00:00.000Z` };
}

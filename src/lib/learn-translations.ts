/**
 * The translated Learn articles (planets, houses, placements and aspects),
 * listed per locale in src/data/learn-translations.json. The list is the
 * release record: hreflang, the sitemap, the fallback exclusions and
 * check-dist all read it, and the routes under
 * src/pages/{locale}/learn/{section}/[slug].astro assert that it matches the
 * published files in src/content/learn-i18n/{locale}/{section}/. A locale
 * whose list is empty publishes no translated Learn article.
 *
 * Read the JSON through this module: an empty list in the JSON would
 * otherwise type as `never[]`.
 */
import raw from '../data/learn-translations.json';

export const LEARN_TRANSLATION_LOCALES = ['es', 'pt', 'fr', 'it'] as const;
export type LearnTranslationLocale = (typeof LEARN_TRANSLATION_LOCALES)[number];

export const LEARN_TRANSLATION_SECTIONS = ['planets', 'houses', 'placements', 'aspects'] as const;
export type LearnTranslationSection = (typeof LEARN_TRANSLATION_SECTIONS)[number];

/** The English path of a translatable Learn article: /learn/{section}/{slug}/. */
export const LEARN_TRANSLATION_PATH = /^\/learn\/(planets|houses|placements|aspects)\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/u;

export const learnTranslations: Readonly<Record<LearnTranslationLocale, readonly string[]>> = raw;

/** The English paths of the articles published in this locale. */
export function translatedLearnPaths(locale: LearnTranslationLocale, section?: LearnTranslationSection): readonly string[] {
  const paths = learnTranslations[locale];
  return section ? paths.filter((path) => path.startsWith(`/learn/${section}/`)) : paths;
}

/** The English path of the Learn index or one of its four hubs: /learn/ or /learn/{section}/. */
export const LEARN_HUB_PATH = /^\/learn\/(?:(planets|houses|placements|aspects)\/)?$/u;

/**
 * The sections whose Learn hub is live in this locale: those with at least one
 * published translated article. Each hub goes live with the first article of
 * its own section, so a hub never lists only English pages; until then the
 * hub route, hreflang and the sitemap leave it out, and links to it go to the
 * English hub, tagged as English.
 */
export function learnHubSections(locale: LearnTranslationLocale): LearnTranslationSection[] {
  return LEARN_TRANSLATION_SECTIONS.filter((section) => translatedLearnPaths(locale, section).length > 0);
}

/**
 * The locales with a live Learn hub: for one section, those with at least one
 * published article in it (learnHubSections); with no section, those with at
 * least one live hub. The Learn index goes live in a locale with its first
 * live hub, so it never links only English pages.
 */
export function learnHubLocales(section?: LearnTranslationSection): LearnTranslationLocale[] {
  return LEARN_TRANSLATION_LOCALES.filter((locale) => translatedLearnPaths(locale, section).length > 0);
}

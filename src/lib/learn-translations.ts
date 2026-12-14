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

/** The English path of a Learn hub: /learn/{section}/. */
export const LEARN_HUB_PATH = /^\/learn\/(planets|houses|placements|aspects)\/$/u;

/**
 * The locales whose four Learn hubs are live: those with at least one
 * published translated article. A locale's hubs go live with its first
 * article, so a hub never lists only English pages; until then the hub
 * routes, hreflang and the sitemap leave that locale out, and links to a hub
 * go to the English one.
 */
export function learnHubLocales(): LearnTranslationLocale[] {
  return LEARN_TRANSLATION_LOCALES.filter((locale) => learnTranslations[locale].length > 0);
}

/** The English glossary's path. Its translations go live with the Learn hubs. */
export const LEARN_GLOSSARY_PATH = '/learn/glossary/';

/**
 * The locales whose translated glossary is live (ZOD-546): the same gate as
 * the hubs, a language's first published Learn article. Until then the
 * glossary has no page in that language, hreflang and the sitemap leave it
 * out, and links to it go to the English glossary.
 */
export function learnGlossaryLocales(): LearnTranslationLocale[] {
  return learnHubLocales();
}

import { EXPANSION_FAMILY_IDS, isHeldPreview } from '../src/lib/locale-expansion/policy.mjs';
import { expansionFamilyPaths } from './i18n-hreflang-policy.mjs';

/**
 * Locales whose complete UI catalog is registered for server lookup only
 * (R0 foundation), with no published route of any kind. Plain-node copy of
 * STAGED_CATALOG_LOCALES in src/lib/i18n/core.ts for check-dist.mjs, which
 * fails the build if any of their pages, links, hreflang, Open Graph locales,
 * sitemap or search entries reach dist/. src/lib/i18n/ui/de.test.ts holds the
 * two lists equal.
 *
 * The one exception is a held page of the locale expansion built under
 * PUBLIC_LOCALE_EXPANSION_PREVIEW (the German birth chart pilot, ZOD-519):
 * stagedPreviewPaths lists those pages, which must be noindex, outside the
 * sitemap, search and hreflang, and linked from no other page. A default
 * build lists none, so nothing of the locale may be built.
 */
export const STAGED_CATALOG_ONLY_LOCALES = Object.freeze([
  { locale: 'de', ogLocale: 'de_DE' },
]);

/** The held preview pages this build makes for a staged locale, as /{locale}/... paths. */
export function stagedPreviewPaths(locale, state) {
  return EXPANSION_FAMILY_IDS.flatMap((family) => expansionFamilyPaths(family))
    .filter((path) => (state ? isHeldPreview(locale, path, state) : isHeldPreview(locale, path)))
    .map((path) => `/${locale}${path}`);
}

/**
 * Every way a staged locale could leak into one built HTML page. On one of
 * the locale's own held preview pages (previewPaths given) the page's own
 * language, Open Graph locale and links among the preview pages are expected;
 * hreflang never is.
 */
export function stagedLocaleHtmlLeaks(html, { locale, ogLocale }, { previewPaths } = {}) {
  const leaks = [];
  const preview = Boolean(previewPaths);
  const allowed = new Set(previewPaths ?? []);
  const hrefs = new RegExp(`href=["'](?:https://zodiacs\\.org)?(/${locale}(?:/[^"'#?]*)?)(?=["'#?])`, 'gu');
  for (const [, path] of html.matchAll(hrefs)) {
    if (!allowed.has(path)) {
      leaks.push(`/${locale}/ route in an href`);
      break;
    }
  }
  if (new RegExp(`hreflang=["']${locale}["']`, 'iu').test(html)) leaks.push(`hreflang="${locale}"`);
  if (!preview && new RegExp(`property=["']og:locale(?::alternate)?["'][^>]*content=["']${ogLocale}["']`, 'u').test(html)) leaks.push(`og:locale ${ogLocale}`);
  if (new RegExp(`property=["']og:locale:alternate["'][^>]*content=["']${ogLocale}["']`, 'u').test(html)) {
    if (preview) leaks.push(`og:locale:alternate ${ogLocale}`);
  }
  if (!preview && new RegExp(`<html\\b[^>]*\\blang=["']${locale}["']`, 'iu').test(html)) leaks.push(`<html lang="${locale}">`);
  if (preview && !/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/iu.test(html)) leaks.push('held preview page without noindex');
  return leaks;
}

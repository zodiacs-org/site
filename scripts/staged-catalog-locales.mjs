/**
 * Locales whose complete UI catalog is registered for server lookup only
 * (R0 foundation), with no route of any kind yet. Plain-node copy of
 * STAGED_CATALOG_LOCALES in src/lib/i18n/core.ts for check-dist.mjs, which
 * fails the build if any of their pages, links, hreflang, Open Graph locales,
 * sitemap or search entries reach dist/. src/lib/i18n/ui/de.test.ts holds the
 * two lists equal.
 */
export const STAGED_CATALOG_ONLY_LOCALES = Object.freeze([
  { locale: 'de', ogLocale: 'de_DE' },
]);

/** Every way a staged locale could leak into one built HTML page. */
export function stagedLocaleHtmlLeaks(html, { locale, ogLocale }) {
  const leaks = [];
  if (new RegExp(`href=["'](?:https://zodiacs\\.org)?/${locale}(?:/|["'#?])`, 'u').test(html)) leaks.push(`/${locale}/ route in an href`);
  if (new RegExp(`hreflang=["']${locale}["']`, 'iu').test(html)) leaks.push(`hreflang="${locale}"`);
  if (new RegExp(`property=["']og:locale(?::alternate)?["'][^>]*content=["']${ogLocale}["']`, 'u').test(html)) leaks.push(`og:locale ${ogLocale}`);
  if (new RegExp(`<html\\b[^>]*\\blang=["']${locale}["']`, 'iu').test(html)) leaks.push(`<html lang="${locale}">`);
  return leaks;
}

import { attr } from './indexing-consistency.mjs';

/**
 * Locales whose complete UI catalog is registered for server lookup only
 * (R0 foundation), with no route of any kind yet. Plain-node copy of
 * STAGED_CATALOG_LOCALES in src/lib/i18n/staged.ts for check-dist.mjs, which
 * fails the build if any of their pages, links, hreflang, Open Graph locales,
 * sitemap or search entries reach dist/. src/lib/i18n/ui/de.test.ts holds the
 * two lists equal.
 */
export const STAGED_CATALOG_ONLY_LOCALES = Object.freeze([
  { locale: 'de', ogLocale: 'de_DE' },
]);

/** Every way a staged locale could leak into one built HTML page. */
export function stagedLocaleHtmlLeaks(html, { locale, ogLocale }) {
  const leaks = new Set();
  const prefix = `/${locale}`;
  const possible = new RegExp(`(?:href(?:lang)?|lang|content)\\s*=\\s*["']?(?:https://zodiacs\\.org)?/?${locale}(?:[/"'?#>_\\s-]|$)`, 'iu');
  if (!possible.test(html)) return [];
  for (const [tag] of html.matchAll(/<(?:html|a|link|area|meta|option|button)\b[^>]*>/giu)) {
    const path = attr(tag, 'href')?.replace(/^https:\/\/zodiacs\.org(?=\/)/iu, '').split(/[?#]/u)[0];
    if (path === prefix || path?.startsWith(prefix + '/')) leaks.add(`${prefix}/ route in an href`);
    if (attr(tag, 'hreflang')?.toLowerCase().split('-')[0] === locale) leaks.add(`hreflang="${locale}"`);
    if (/^og:locale(?::alternate)?$/iu.test(attr(tag, 'property') ?? '') && attr(tag, 'content') === ogLocale) {
      leaks.add(`og:locale ${ogLocale}`);
    }
    if (/^<(?:html|a|button|option)\b/iu.test(tag) && attr(tag, 'lang')?.toLowerCase().split('-')[0] === locale) {
      leaks.add(`lang="${locale}" on document or control`);
    }
  }
  return [...leaks];
}

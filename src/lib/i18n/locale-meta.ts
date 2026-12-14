import { LOCALE_META as RELEASED_META, localeHtmlLang as releasedHtmlLang, type Locale, type LocaleMeta } from './core.js';

/**
 * Metadata for every known locale, staged ones included. core.ts keeps its own
 * table byte for byte as the published AI panels were built (see the note
 * there), so a staged locale's entry is added here and everything outside the
 * panels reads this table through the i18n index.
 */
export const LOCALE_META: Readonly<Record<Locale, LocaleMeta>> & typeof RELEASED_META & { readonly de: LocaleMeta } = /* @__PURE__ */ Object.assign({}, RELEASED_META, {
  de: { pathPrefix: '/de', htmlLang: 'de', dir: 'ltr', hreflang: 'de', intlLocale: 'de-DE', ogLocale: 'de_DE', languageName: 'Deutsch' },
} as const);

export function localeHtmlLang(locale: Locale): string {
  return locale === 'de' ? LOCALE_META.de.htmlLang : releasedHtmlLang(locale);
}

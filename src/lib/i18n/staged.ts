import {
  DEFAULT_LOCALE,
  isCatalogLocale,
  isPageLocale,
  normalizeKnownLocale,
  type CatalogLocale,
  type Locale,
  type PageLocale,
} from './core.js';

/**
 * Staged locales, kept out of core.ts on purpose: core.ts is bundled into the
 * published MCP panels, whose bytes are pinned to their addresses
 * (src/ai-tools/panel-fingerprints.json), and any new export there would move
 * the minified names in the panels. Nothing the panels import depends on this
 * file.
 */

/**
 * Locales whose complete UI catalog is committed and can be looked up on the
 * server, but that are in neither RELEASED_LOCALES nor CATALOG_LOCALES: route
 * files, calendar feeds and return-visit routes iterate CATALOG_LOCALES, so
 * joining it would emit /{locale}/ pages. German is staged this way at R0
 * (ZOD-510). Moving a locale into CATALOG_LOCALES is the release decision,
 * never a side effect of registering it.
 */
export const STAGED_CATALOG_LOCALES = ['de'] as const;
export type StagedCatalogLocale = typeof STAGED_CATALOG_LOCALES[number];

/** Every locale with a complete UI catalog, published or staged. */
export type LookupLocale = CatalogLocale | StagedCatalogLocale;

export function isStagedCatalogLocale(locale: string): locale is StagedCatalogLocale {
  return (STAGED_CATALOG_LOCALES as readonly string[]).includes(locale);
}

/** True for every complete catalog, published or staged; never a route test. */
export function isLookupLocale(locale: string): locale is LookupLocale {
  return isCatalogLocale(locale) || isStagedCatalogLocale(locale);
}

/**
 * Resolve a complete catalog for message lookup, staged catalogs included.
 * Lookup only: this never makes a route, sitemap entry or selector exist.
 */
export function requireLookupLocale(locale: Locale): LookupLocale {
  if (!isLookupLocale(locale)) {
    throw new Error(`Locale ${locale} has no complete UI catalog`);
  }
  return locale;
}

/**
 * Locales that can wear the shared navigation and footer: every PageLocale
 * plus the staged catalogs, so a held preview page (the German birth chart
 * pilot, ZOD-519) renders in its own language. Whether any such page is built
 * is decided by src/lib/locale-expansion/policy.mjs, never by this type; no
 * route list, sitemap or hreflang policy iterates it. Kept here rather than in
 * core.ts's PageLocale for the reason at the top of this file.
 */
export type ShellLocale = PageLocale | StagedCatalogLocale;

export function isShellLocale(locale: string): locale is ShellLocale {
  return isPageLocale(locale) || isStagedCatalogLocale(locale);
}

/** Resolve the locale a page's shared chrome renders in, staged catalogs included. */
export function normalizeShellLocale(locale: string | undefined | null): ShellLocale {
  const normalized = normalizeKnownLocale(locale);
  return isShellLocale(normalized) ? normalized : DEFAULT_LOCALE;
}

/**
 * Resolve a complete catalog for client islands, staged catalogs included.
 * Used only where a page passes the locale explicitly; a staged catalog's
 * islands hydrate only on a held preview page.
 */
export function normalizeLookupLocale(locale: string | undefined | null): LookupLocale {
  const normalized = normalizeKnownLocale(locale);
  return isLookupLocale(normalized) ? normalized : DEFAULT_LOCALE;
}

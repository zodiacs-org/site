/**
 * Staged locales, kept out of core.ts on purpose: core.ts is bundled into the
 * published MCP panels, whose bytes are pinned to their addresses
 * (src/ai-tools/panel-fingerprints.json), and any new export there would move
 * the minified names in the horoscope panel. Nothing the panels import
 * depends on this file.
 */

/**
 * Locales whose complete UI catalog is committed and can be looked up on the
 * server, but that are in neither RELEASED_LOCALES nor CATALOG_LOCALES: no
 * route, sitemap entry, hreflang, language selector or island payload uses
 * them. Turkish is staged this way at R0 (ZOD-514). Moving a locale into
 * CATALOG_LOCALES is the release decision, never a side effect of registering it.
 */
export const STAGED_CATALOG_LOCALES = ['tr'] as const;
export type StagedCatalogLocale = typeof STAGED_CATALOG_LOCALES[number];

export function isStagedCatalogLocale(locale: string): locale is StagedCatalogLocale {
  return (STAGED_CATALOG_LOCALES as readonly string[]).includes(locale);
}

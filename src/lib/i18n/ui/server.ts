import {
  isSectionLocale,
  requireLookupLocale,
  type CatalogLocale,
  type Locale,
  type SectionLocale,
  type StagedCatalogLocale,
} from '../core.js';
import en from './en.js';
import es from './es.js';
import pt from './pt.js';
import fr from './fr.js';
import it from './it.js';
import ru from './ru.js';
import de from './de.js';
import zhHans from './zh-hans.js';
import zhHant from './zh-hant.js';
import type { UiCatalog, UiKey } from './schema';

export const UI = {
  en,
  es,
  pt,
  fr,
  it,
  ru,
} as const satisfies Record<CatalogLocale, UiCatalog>;

/**
 * Complete catalogs registered for server lookup before any route exists
 * (R0 foundation). Kept apart from UI, which route and payload code reads as
 * the list of renderable catalogs, so registering one here emits no page and
 * embeds nothing in a client payload.
 */
export const STAGED_UI = {
  de,
} as const satisfies Record<StagedCatalogLocale, UiCatalog>;

/** Chrome-only catalogs for the section locales; never embedded for islands. */
export const SECTION_UI = {
  'zh-hans': zhHans,
  'zh-hant': zhHant,
} as const satisfies Record<SectionLocale, Partial<UiCatalog>>;

/** Server-only lookup for code that runs outside Astro/Vite's import-meta environment. */
export function serverUiMessage(locale: Locale, key: UiKey): string {
  if (isSectionLocale(locale)) {
    const message = (SECTION_UI[locale] as Partial<UiCatalog>)[key];
    if (message === undefined) throw new Error(`No ${locale} chrome message for ${key}`);
    return message;
  }
  const lookup = requireLookupLocale(locale);
  return lookup in STAGED_UI
    ? STAGED_UI[lookup as StagedCatalogLocale][key]
    : UI[lookup as CatalogLocale][key];
}

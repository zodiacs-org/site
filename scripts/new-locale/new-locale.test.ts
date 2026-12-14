import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import {
  CATALOG_LOCALES,
  LOCALES,
  RELEASED_LOCALES,
  SECTION_LOCALES,
  isCatalogLocale,
  isPageLocale,
  isReleasedLocale,
  normalizeCatalogLocale,
  normalizePageLocale,
  normalizeReleasedLocale,
} from '../../src/lib/i18n/core';
import { LOCALE_META } from '../../src/lib/i18n/locale-meta';
import { STAGED_CATALOG_LOCALES } from '../../src/lib/i18n/staged';
import { ENGLISH_ONLY_COPY, englishOnlyCue, LOCALE_PATH_PREFIX } from '../../src/lib/i18n';
import { serverUiMessage, STAGED_UI } from '../../src/lib/i18n/ui/server';
import en from '../../src/lib/i18n/ui/en';
import tr from '../../src/lib/i18n/ui/tr';
import { CANDIDATE_CODES, LOCALE_CANDIDATES } from '../../src/lib/locale-candidates/candidates.mjs';
import { ABSENT_LOCALES, ACTIVE_HREFLANGS } from '../i18n-hreflang-policy.mjs';
import publication from '../../src/data/locale-expansion-publication.json';
import { expansionState, isHeldPreview, localeExpansionRoutes, publishedLocalesForPath } from '../../src/lib/locale-expansion/policy.mjs';
import { scaffoldFiles } from './scaffold';
import { fontCoverage } from './font-coverage.mjs';

/** Candidates whose R0 foundation is merged: registered for lookup, published nowhere. */
const REGISTERED_CANDIDATES = ['tr'];
/** The held Turkish pages (runbook step 5): the record's families, each with one entry file. */
const HELD_TURKISH_ENTRIES = ['birth-chart'] as const;

/** Every record entry of this locale is held: not released, with no reviewer or review date. */
function heldOnly(code: string): boolean {
  const families = (publication.entries as Record<string, Record<string, { released?: boolean; reviewer?: unknown; reviewedAt?: unknown }>>)[code] ?? {};
  return Object.values(families).every((entry) => entry.released !== true && !entry.reviewer && !entry.reviewedAt);
}

describe('new locale candidates', () => {
  it('are prepared but not published anywhere', () => {
    for (const code of CANDIDATE_CODES) {
      expect((LOCALES as readonly string[]).includes(code)).toBe(REGISTERED_CANDIDATES.includes(code));
      // A registered candidate may hold its first pages in the record (runbook step 5), never release them.
      if (REGISTERED_CANDIDATES.includes(code)) expect(heldOnly(code), code).toBe(true);
      else expect(Object.keys(publication.entries)).not.toContain(code);
      for (const published of [RELEASED_LOCALES, CATALOG_LOCALES, SECTION_LOCALES] as readonly (readonly string[])[]) {
        expect(published).not.toContain(code);
      }
    }
    // Registered candidates are inactive and absent in the hreflang policy; the others are not mentioned.
    expect(ABSENT_LOCALES).toEqual(expect.arrayContaining(REGISTERED_CANDIDATES));
    expect(ACTIVE_HREFLANGS).not.toEqual(expect.arrayContaining(REGISTERED_CANDIDATES));
    for (const { code, hreflang: tag } of LOCALE_CANDIDATES) {
      expect(ACTIVE_HREFLANGS, code).not.toContain(tag);
      if (!REGISTERED_CANDIDATES.includes(code)) {
        expect(readFileSync('scripts/i18n-hreflang-policy.mjs', 'utf8')).not.toMatch(new RegExp(`hreflang: '${tag}'`));
      }
    }
  });

  it('scaffold a full catalog skeleton, a glossary, a copy deck and a checklist, with no dashes', () => {
    for (const code of CANDIDATE_CODES) {
      const files = scaffoldFiles(code);
      expect(Object.keys(files).sort()).toEqual(['CHECKLIST.md', 'COPY-DECK.md', 'catalog.json', 'glossary.json']);
      expect(Object.keys(JSON.parse(files['catalog.json']))).toEqual(Object.keys(en));
      expect(Object.keys(JSON.parse(files['glossary.json']).signs)).toHaveLength(12);
      for (const name of ['COPY-DECK.md', 'CHECKLIST.md']) expect(files[name]).not.toMatch(/[‒-―]/u);
    }
  });

  it('know which candidates the self-hosted fonts already draw', () => {
    const coverage = fontCoverage();
    // German needs only the Latin subsets. Polish and Turkish also read the
    // latin-ext subsets of the same faces; Japanese and Hindi need new families.
    for (const code of ['de', 'pl', 'tr']) expect(coverage[code].covered, code).toBe(true);
    for (const code of ['ja', 'hi']) expect(coverage[code].covered, code).toBe(false);
  });
});

describe('Turkish R0 foundation (ZOD-514), registered and held', () => {
  const catalog = JSON.parse(readFileSync('docs/i18n/staging/tr/catalog.json', 'utf8')) as Record<string, { en: string; tr: string }>;

  it('registers the locale metadata the staging deck proposes', () => {
    expect(LOCALES).toContain('tr');
    expect(LOCALE_META.tr).toEqual({
      pathPrefix: '/tr', htmlLang: 'tr', dir: 'ltr', hreflang: 'tr', intlLocale: 'tr-TR', ogLocale: 'tr_TR', languageName: 'Türkçe',
    });
    expect(LOCALE_PATH_PREFIX.tr).toBe('/tr');
  });

  it('holds the catalog to the staging catalog, key for key and token for token', () => {
    expect(Object.keys(tr)).toEqual(Object.keys(en));
    expect(Object.keys(tr)).toEqual(Object.keys(catalog));
    const tokens = (text: string) => [...text.matchAll(/\{[a-zA-Z][a-zA-Z0-9]*\}/g)].map((m) => m[0]).sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(tr[key], key).toBe(catalog[key].tr);
      expect(en[key], key).toBe(catalog[key].en);
      expect(tr[key].trim(), key).not.toBe('');
      expect(tokens(tr[key]), key).toEqual(tokens(en[key]));
      expect(tr[key], key).not.toMatch(/[‒-―]/u);
    }
  });

  it('looks Turkish up on the server', () => {
    expect(STAGED_CATALOG_LOCALES).toEqual(['tr']);
    expect(STAGED_UI.tr).toBe(tr);
    expect(serverUiMessage('tr', 'birthday')).toBe('Doğum günü (İngilizce)');
    expect(serverUiMessage('tr', 'navCollect')).toBe('Astrofolio');
    for (const key of Object.keys(en) as (keyof typeof en)[]) expect(serverUiMessage('tr', key)).toBe(tr[key]);
    expect(serverUiMessage('en', 'birthday')).toBe(en.birthday);
  });

  it('keeps every route-emitting and page-rendering path closed to Turkish', () => {
    expect(isReleasedLocale('tr')).toBe(false);
    expect(isCatalogLocale('tr')).toBe(false);
    expect(isPageLocale('tr')).toBe(false);
    expect(normalizeReleasedLocale('tr-TR')).toBe('en');
    expect(normalizeCatalogLocale('tr')).toBe('en');
    expect(normalizePageLocale('tr')).toBe('en');
    expect(englishOnlyCue('tr')).toBeUndefined();
  });

  it('carries the honest English cue for the release step', () => {
    expect(ENGLISH_ONLY_COPY.tr).toEqual({
      suffix: ' (şimdilik yalnızca İngilizce)',
      aria: 'İçerik şimdilik yalnızca İngilizce',
      badge: 'EN',
    });
    for (const text of Object.values(ENGLISH_ONLY_COPY.tr)) expect(text).not.toMatch(/yakında|gelecek|eklenecek|coming soon|[‒-―]/iu);
  });

  it('emits no /tr/ route in the routed source or the sitemap policy', () => {
    // No Turkish page tree: the one Turkish page is the held pilot below, injected only under the preview flag.
    expect(existsSync('src/pages/tr'), 'src/pages/tr').toBe(false);
    expect(readdirSync('src/locale-pages/tr').sort()).toEqual(HELD_TURKISH_ENTRIES.map((family) => `${family}.astro`).sort());
    const policy = readFileSync('src/lib/locale-expansion/policy.mjs', 'utf8');
    expect(policy).not.toMatch(/['"]tr['"]/u);
    expect(Object.keys(publication.entries.tr ?? {}).sort()).toEqual([...HELD_TURKISH_ENTRIES].sort());
    expect(heldOnly('tr')).toBe(true);
  });

  it('builds the held Turkish pilot only under the preview flag, and never as an indexable page (ZOD-533)', () => {
    const injected = (env: Record<string, string>) => {
      const routes: string[] = [];
      localeExpansionRoutes(expansionState(publication as never, env)).hooks['astro:config:setup']({
        injectRoute: ({ pattern }: { pattern: string }) => routes.push(pattern),
      } as never);
      return routes.filter((route) => route.startsWith('/tr/'));
    };
    // An ordinary build, and a preview of the other locales, build no Turkish route at all.
    expect(injected({})).toEqual([]);
    expect(injected({ PUBLIC_LOCALE_EXPANSION_PREVIEW: 'es,pt' })).toEqual([]);
    // Only the preview flag builds it, and then as a held page: noindex, out of hreflang and the sitemaps.
    for (const flag of ['tr', '1']) {
      const state = expansionState(publication as never, { PUBLIC_LOCALE_EXPANSION_PREVIEW: flag });
      expect(injected({ PUBLIC_LOCALE_EXPANSION_PREVIEW: flag })).toEqual(['/tr/birth-chart/']);
      expect(isHeldPreview('tr', '/birth-chart/', state)).toBe(true);
      expect(publishedLocalesForPath('/birth-chart/', state)).not.toContain('tr');
    }
    // The entry refuses to build as a released page while Turkish has no page locale.
    expect(readFileSync('src/locale-pages/tr/birth-chart.astro', 'utf8')).toMatch(/isExpansionPublished\('tr', 'birth-chart'\)\)\s*\{\s*throw/u);
    expect(readFileSync('src/locale-pages/tr/birth-chart.astro', 'utf8')).toMatch(/^\s+noindex$/mu);
  });
});

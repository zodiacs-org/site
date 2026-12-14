import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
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
import { scaffoldFiles } from './scaffold';
import { fontCoverage } from './font-coverage.mjs';

/** Candidates whose R0 foundation is merged: registered for lookup, published nowhere. */
const REGISTERED_CANDIDATES = ['tr'];

describe('new locale candidates', () => {
  it('are prepared but not published anywhere', () => {
    for (const code of CANDIDATE_CODES) {
      expect((LOCALES as readonly string[]).includes(code)).toBe(REGISTERED_CANDIDATES.includes(code));
      expect(Object.keys(publication.entries)).not.toContain(code);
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
    for (const file of ['src/pages', 'src/locale-pages']) {
      expect(existsSync(`${file}/tr`), file).toBe(false);
    }
    const policy = readFileSync('src/lib/locale-expansion/policy.mjs', 'utf8');
    expect(policy).not.toMatch(/['"]tr['"]/u);
    expect(Object.keys(publication.entries)).not.toContain('tr');
  });
});

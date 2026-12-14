import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CATALOG_LOCALES,
  CORE_ROUTE_LOCALES,
  DAILY_READING_ROUTE_LOCALES,
  ENGLISH_ONLY_COPY,
  INDEXABLE_SIGN_GUIDE_LOCALES,
  LEGACY_HOME_SELECTOR_LOCALES,
  LOCALES,
  LOCALE_META,
  LOCALE_PATH_PREFIX,
  PROGRAMMATIC_ROUTE_LOCALES,
  RELEASED_LOCALES,
  SECTION_LOCALES,
  STAGED_CATALOG_LOCALES,
  STAGED_CORE_ROUTE_LOCALES,
  alternatePathEntries,
  availableLocalesForPath,
  englishOnlyCue,
  isCatalogLocale,
  isLookupLocale,
  isPageLocale,
  localizePath,
  normalizeCatalogLocale,
  normalizePageLocale,
  normalizeShellLocale,
  isShellLocale,
  normalizeReleasedLocale,
  renderableAlternatePathEntries,
  renderableLocalesForPath,
  requireCatalogLocale,
  requireLookupLocale,
} from '../index';
import { navToolLabelHasEnglishCue } from '../../nav-tools';
import { STAGED_CATALOG_ONLY_LOCALES, stagedLocaleHtmlLeaks, stagedPreviewPaths } from '../../../../scripts/staged-catalog-locales.mjs';
import publication from '../../../data/locale-expansion-publication.json';
import { enabledLocalesForPath, expansionState, isHeldPreview, publishedLocalesForPath } from '../../locale-expansion/policy.mjs';
import { SIGN_SLUGS } from '../../signs';
import en from './en';
import de from './de';
import { STAGED_UI, UI, serverUiMessage } from './server';

const catalog = JSON.parse(readFileSync('docs/i18n/staging/de/catalog.json', 'utf8')) as Record<string, { en: string; de: string }>;
const placeholders = (text: string) => [...text.matchAll(/\{[a-zA-Z][a-zA-Z0-9]*\}/g)].map(([token]) => token).sort();

describe('German UI catalog (R0 foundation, staged)', () => {
  it('is the staged catalog.json, key for key and in the English order', () => {
    expect(Object.keys(de)).toEqual(Object.keys(en));
    expect(Object.keys(catalog)).toEqual(Object.keys(en));
    for (const [key, entry] of Object.entries(catalog)) {
      expect(de[key as keyof typeof de], key).toBe(entry.de);
      // The staging file records the English it was written from.
      expect(entry.en, key).toBe(en[key as keyof typeof en]);
    }
  });

  it('keeps every placeholder byte for byte, leaves nothing empty and carries no dash', () => {
    for (const [key, text] of Object.entries(de)) {
      expect(text.trim(), key).not.toBe('');
      expect(placeholders(text), key).toEqual(placeholders(en[key as keyof typeof en]));
      expect(text, key).not.toMatch(/[‐-―−]/u);
    }
  });

  it('answers a server lookup in German', () => {
    expect(serverUiMessage('de', 'navTools')).toBe('Werkzeuge');
    expect(serverUiMessage('de', 'profile')).toBe('Dein Profil');
    expect(serverUiMessage('de', 'birthday')).toBe('Geburtstag (auf Englisch)');
    expect(requireLookupLocale('de')).toBe('de');
    expect(isLookupLocale('de')).toBe(true);
    expect(STAGED_UI.de).toBe(de);
    // The released catalogs still answer as before.
    expect(serverUiMessage('en', 'navTools')).toBe(en.navTools);
    expect(() => requireLookupLocale('ar')).toThrow();
  });

  it('is declared with its metadata and path prefix', () => {
    expect(LOCALES).toContain('de');
    expect(STAGED_CATALOG_LOCALES).toEqual(['de']);
    expect(LOCALE_META.de).toEqual({
      pathPrefix: '/de', htmlLang: 'de', dir: 'ltr', hreflang: 'de', intlLocale: 'de-DE', ogLocale: 'de_DE', languageName: 'Deutsch',
    });
    expect(LOCALE_PATH_PREFIX.de).toBe('/de');
    // check-dist.mjs reads the same list in plain node.
    expect(STAGED_CATALOG_ONLY_LOCALES.map(({ locale }) => locale)).toEqual([...STAGED_CATALOG_LOCALES]);
    for (const { locale, ogLocale } of STAGED_CATALOG_ONLY_LOCALES) {
      expect(LOCALE_META[locale as 'de'].ogLocale).toBe(ogLocale);
    }
  });

  it('stays out of every list that emits a route, payload or selector', () => {
    for (const list of [
      CATALOG_LOCALES, RELEASED_LOCALES, SECTION_LOCALES, CORE_ROUTE_LOCALES, STAGED_CORE_ROUTE_LOCALES,
      DAILY_READING_ROUTE_LOCALES, INDEXABLE_SIGN_GUIDE_LOCALES, PROGRAMMATIC_ROUTE_LOCALES, LEGACY_HOME_SELECTOR_LOCALES,
    ]) {
      expect(list as readonly string[]).not.toContain('de');
    }
    expect(Object.keys(UI)).not.toContain('de');
    expect(isCatalogLocale('de')).toBe(false);
    expect(isPageLocale('de')).toBe(false);
    expect(normalizeCatalogLocale('de')).toBe('en');
    expect(normalizePageLocale('de-AT')).toBe('en');
    // The shared chrome alone reads it, for the held preview page (ZOD-519);
    // no list above routes it.
    expect(isShellLocale('de')).toBe(true);
    expect(normalizeShellLocale('de-AT')).toBe('de');
    expect(normalizeReleasedLocale('de-CH')).toBe('en');
    // Browser islands read only catalogs embedded for a rendered page.
    expect(() => requireCatalogLocale('de')).toThrow();
  });

  it('publishes zero /de/ routes', () => {
    const paths = [
      '/', '/tools/', '/birth-chart/', '/compatibility/', '/moon-sign/', '/rising-sign/', '/today/', '/horoscopes/',
      '/profile/', '/sky-calendar/', '/404.html', '/learn/chinese-zodiac/', '/birthday/march-21/',
      '/compatibility/aries-leo/', '/rising-sign/leo/', '/full-moon-calendar/', '/seasons/',
      ...SIGN_SLUGS.flatMap((slug) => [`/${slug}/`, `/horoscopes/${slug}/`]),
    ];
    for (const path of paths) {
      expect(availableLocalesForPath(path) ?? [], path).not.toContain('de');
      expect(renderableLocalesForPath(path) ?? [], path).not.toContain('de');
      expect(localizePath('de', path), path).toBe(path);
      expect(alternatePathEntries(path).map(({ locale }) => locale), path).not.toContain('de');
      expect(renderableAlternatePathEntries(path).map(({ locale }) => locale), path).not.toContain('de');
    }
  });
});

describe('German birth chart pilot (held, ZOD-519)', () => {
  it('is held in the publication record and built only under the preview flag', () => {
    expect(publication.entries.de).toEqual({ 'birth-chart': expect.objectContaining({ released: false, reviewer: null, reviewedAt: null }) });
    const normal = expansionState(publication, {});
    expect(enabledLocalesForPath('/birth-chart/', normal)).not.toContain('de');
    expect(stagedPreviewPaths('de', normal)).toEqual([]);
    for (const flag of ['de', '1', 'es,de']) {
      const preview = expansionState(publication, { PUBLIC_LOCALE_EXPANSION_PREVIEW: flag });
      expect(enabledLocalesForPath('/birth-chart/', preview), flag).toContain('de');
      expect(publishedLocalesForPath('/birth-chart/', preview), flag).not.toContain('de');
      expect(isHeldPreview('de', '/birth-chart/', preview), flag).toBe(true);
      expect(stagedPreviewPaths('de', preview), flag).toEqual(['/de/birth-chart/']);
    }
    const otherPreview = expansionState(publication, { PUBLIC_LOCALE_EXPANSION_PREVIEW: 'es,pt' });
    expect(enabledLocalesForPath('/birth-chart/', otherPreview)).not.toContain('de');
  });

  it('lets only the held page itself carry its language, and never hreflang', () => {
    const staged = STAGED_CATALOG_ONLY_LOCALES[0];
    const page = '<html lang="de"><meta name="robots" content="noindex, follow"><meta property="og:locale" content="de_DE"><link rel="canonical" href="https://zodiacs.org/de/birth-chart/">';
    expect(stagedLocaleHtmlLeaks(page, staged, { previewPaths: ['/de/birth-chart/'] })).toEqual([]);
    expect(stagedLocaleHtmlLeaks(page, staged).length).toBeGreaterThan(0);
    expect(stagedLocaleHtmlLeaks(page.replace('noindex, follow', 'index, follow'), staged, { previewPaths: ['/de/birth-chart/'] }))
      .toContain('held preview page without noindex');
    expect(stagedLocaleHtmlLeaks(`${page}<a href="/de/today/">x</a>`, staged, { previewPaths: ['/de/birth-chart/'] }))
      .toContain('/de/ route in an href');
    expect(stagedLocaleHtmlLeaks(`${page}<link rel="alternate" hreflang="de" href="/de/birth-chart/">`, staged, { previewPaths: ['/de/birth-chart/'] }))
      .toContain('hreflang="de"');
    expect(stagedLocaleHtmlLeaks('<html lang="en"><a href="/de/birth-chart/">x</a>', staged)).toContain('/de/ route in an href');
  });
});

describe('German English-seam hooks (staged)', () => {
  it('states the present fact and promises nothing', () => {
    expect(ENGLISH_ONLY_COPY.de).toEqual({ suffix: ' (derzeit nur auf Englisch)', aria: 'Inhalt derzeit nur auf Englisch', badge: 'EN' });
    for (const text of Object.values(ENGLISH_ONLY_COPY.de)) {
      expect(text).not.toMatch(/bald|demnächst|in Kürze|folgt|vorerst|coming soon/iu);
    }
    // The held birth chart preview (ZOD-519) marks every link to an English page.
    expect(englishOnlyCue('de')).toEqual(ENGLISH_ONLY_COPY.de);
  });

  it('recognizes the Birthday label’s own English cue, so the navigation never doubles it', () => {
    expect(navToolLabelHasEnglishCue('de', 'birthday', de.birthday)).toBe(true);
    expect(navToolLabelHasEnglishCue('de', 'birthday', 'Geburtstag')).toBe(false);
    expect(navToolLabelHasEnglishCue('de', 'birthChart', de.birthday)).toBe(false);
  });

  it('carries the German navigation strings proposed in the glossary', () => {
    const nav = readFileSync('src/components/SiteNav.astro', 'utf8');
    const glossary = JSON.parse(readFileSync('docs/i18n/staging/de/glossary.json', 'utf8')).navigation;
    for (const key of ['astrofolioDescription', 'developers', 'todayDescription', 'horoscopeDescription', 'savedDescription', 'search', 'openMenu', 'closeMenu']) {
      expect(nav, key).toContain(`'${glossary[key]}'`);
    }
  });
});

describe.skipIf(!existsSync('dist'))('built site (German staged)', () => {
  it('emits no /de/ directory', () => {
    expect(existsSync('dist/de')).toBe(false);
  });

  it('lists no /de/ URL in the sitemap', () => {
    const sitemaps = ['dist/sitemap.xml', 'dist/sitemap-index.xml'].filter((file) => existsSync(file));
    for (const file of sitemaps) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/zodiacs\.org\/de\/|hreflang="de"/u);
    }
  });
});

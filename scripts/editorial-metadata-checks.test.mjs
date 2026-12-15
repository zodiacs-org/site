import { describe, expect, it } from 'vitest';
import learnTranslations from '../src/data/learn-translations.json' with { type: 'json' };
import { EDITORIAL_METADATA, editorialDates, editorialMetadata } from '../src/lib/editorial-metadata.mjs';
import { editorialGraphErrors, editorialSitemapErrors } from './editorial-metadata-checks.mjs';

// The translated Learn hubs (ZOD-515) are live in each language for each section it has published an article of,
// and the translated Learn index (ZOD-527) in each language with a live hub.
const hubSections = ['planets', 'houses', 'placements', 'aspects'];
const liveHubs = Object.entries(learnTranslations).flatMap(([locale, paths]) => {
  const sections = hubSections.filter((section) => paths.some((path) => path.startsWith(`/learn/${section}/`)));
  return sections.length ? [`/${locale}/learn/`, ...sections.map((section) => `/${locale}/learn/${section}/`)] : [];
});
const total = 96 + liveHubs.length;

describe('editorial metadata ownership', () => {
  it('bounds the repair to five English collections, their live translated hubs, 65 five-locale articles and the 26 Chinese editions', () => {
    const entries = Object.entries(EDITORIAL_METADATA);
    // Spanish has published planets, houses and placements, and no aspect yet: its index and three hubs are live.
    expect(liveHubs).toEqual(['/es/learn/', '/es/learn/planets/', '/es/learn/houses/', '/es/learn/placements/']);
    expect(entries).toHaveLength(total);
    expect(entries.filter(([, x]) => x.type === 'CollectionPage').map(([path]) => path).sort()).toEqual([
      ...liveHubs,
      '/learn/', '/learn/aspects/', '/learn/houses/', '/learn/placements/', '/learn/planets/',
    ].sort());
    // The Spanish Learn index and hubs were first published with the 2026-12-15 edition.
    for (const page of ['', 'planets/', 'houses/', 'placements/']) {
      expect(editorialMetadata(`/es/learn/${page}`)).toEqual({ type: 'CollectionPage', modified: '2026-12-15' });
    }
    for (const page of ['/es', '/pt', '/fr', '/it'].flatMap((locale) => ['', ...hubSections.map((section) => `${section}/`)].map((section) => `${locale}/learn/${section}`))) {
      if (!liveHubs.includes(page)) expect(EDITORIAL_METADATA[page]).toBeUndefined();
    }
    for (const locale of ['', '/es', '/pt', '/fr', '/it']) {
      const articles = entries.filter(([path, x]) => path.startsWith(`${locale}/learn/chinese-zodiac/`) && x.type === 'Article');
      expect(articles).toHaveLength(13);
      // Every Chinese zodiac page lost the Western sign disc row on 2026-11-22.
      expect(new Set(articles.map(([, x]) => x.modified))).toEqual(new Set(['2026-11-22']));
    }
    for (const locale of ['/zh-hans', '/zh-hant']) {
      const articles = entries.filter(([path, x]) => path.startsWith(`${locale}/learn/chinese-zodiac/`) && x.type === 'Article');
      expect(articles).toHaveLength(13);
      expect(new Set(articles.map(([, x]) => x.modified))).toEqual(new Set(['2026-11-22']));
    }
    expect(() => editorialMetadata('/ru/learn/chinese-zodiac/')).toThrow(/Missing/);
  });

  it('advances only the documented content revisions (the October 16 design sweep)', () => {
    for (const slug of ['houses/', 'planets/']) {
      expect(editorialMetadata(`/learn/${slug}`).modified).toBe('2026-10-16');
    }
    // The hub's cover became the labelled chart wheel on 2026-11-30, and its
    // closing invitation gained a chart wheel on December 14.
    expect(editorialMetadata('/learn/').modified).toBe('2026-12-14');
    // The placements hub got back the space before its count of combinations.
    expect(editorialMetadata('/learn/placements/').modified).toBe('2026-12-01');
    // The natal planet-pair release added the hub's pair section.
    expect(editorialMetadata('/learn/aspects/').modified).toBe('2026-10-25');
    for (const [path, owner] of Object.entries(EDITORIAL_METADATA)) {
      expect(new Date(`${owner.modified}T00:00:00Z`).toISOString().slice(0, 10)).toBe(owner.modified);
      expect(editorialDates(path)).toEqual({ dateModified: `${owner.modified}T00:00:00.000Z` });
    }
  });

  it('rejects duplicate Article graphs on collection hubs and missing owners', () => {
    const collection = { '@type': 'CollectionPage', ...editorialDates('/learn/') };
    expect(editorialGraphErrors('/learn/', [collection])).toEqual([]);
    expect(editorialGraphErrors('/learn/', [collection, { '@type': 'Article' }])).toContain('collection hub must not also emit Article');
    expect(editorialGraphErrors('/learn/', [])).not.toEqual([]);
    expect(editorialGraphErrors('/learn/', [collection, collection])).not.toEqual([]);
  });

  it('rejects invented publication dates and build-time modification drift', () => {
    const path = '/fr/learn/chinese-zodiac/rat/';
    const article = { '@type': 'Article', ...editorialDates(path) };
    expect(editorialGraphErrors(path, [article])).toEqual([]);
    for (const datePublished of [null, '2026-07-15T00:00:00.000Z']) {
      expect(editorialGraphErrors(path, [{ ...article, datePublished }])).not.toEqual([]);
    }
    expect(editorialGraphErrors(path, [{ ...article, dateModified: '2026-09-06T00:00:00.000Z' }])).not.toEqual([]);
  });

  it('requires every sitemap date and rejects missing, duplicate or stale entries', () => {
    const xml = Object.entries(EDITORIAL_METADATA).map(([path, x]) => `<url><loc>https://zodiacs.org${path}</loc><lastmod>${x.modified}</lastmod></url>`).join('');
    expect(editorialSitemapErrors(xml)).toEqual([]);
    expect(editorialSitemapErrors(xml.replace('<lastmod>2026-10-16</lastmod>', '<lastmod>2026-08-23</lastmod>'))).not.toEqual([]);
    expect(editorialSitemapErrors(xml.replace(/<url>.*?<\/url>/u, ''))).not.toEqual([]);
    expect(editorialSitemapErrors(xml + xml)).toHaveLength(total);
  });
});

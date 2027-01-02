import { describe, expect, it, vi } from 'vitest';
import { searchIndex, type SearchEntry } from '../search/score';
import {
  executeWebMcpSearch,
  rankConsumerSearchEntries,
  SEARCH_INPUT_SCHEMA,
  SEARCH_RESULT_LIMIT,
} from './search';

const entries: SearchEntry[] = [
  {
    path: '/',
    title: 'Zodiacs.org — Free Birth Charts, Sign Guides & Astrology Tools',
    description: 'Free birth charts and astrology references.',
    kind: 'page',
  },
  {
    path: '/birth-chart/',
    title: 'Free Birth Chart Calculator — Sun, Moon & Rising',
    description: 'Calculate a free birth chart in your browser.',
    kind: 'tool',
  },
  {
    path: '/learn/aspects/',
    title: 'Aspects in Astrology — Conjunction, Square, Trine & More',
    description: 'A guide to the major aspects.',
    kind: 'learn',
  },
  {
    path: '/learn/aspects/trine/',
    title: 'The trine: 120 degrees of effortless support',
    description: 'A trine joins placements 120 degrees apart.',
    kind: 'learn',
  },
  {
    path: '/aries/',
    title: 'Aries: dates, personality, compatibility',
    description: 'Aries explained in plain language.',
    kind: 'sign',
  },
  {
    path: '/eclipses/',
    title: 'Eclipse Dates 2026–2028 — Solar & Lunar, Exact',
    description: 'Exact eclipse dates and times.',
    kind: 'tool',
  },
  {
    path: '/learn/glossary/#eclipse',
    title: 'Eclipse',
    description: 'An eclipse occurs when one body obscures another.',
    kind: 'term',
  },
  {
    path: '/about/',
    title: 'About Zodiacs.org',
    description: 'About the consumer astrology site.',
    kind: 'page',
  },
  {
    path: '/astrofolio/',
    title: 'Astrofolio',
    description: 'Choose your sign, see its gold sculpture and official token, and check its Registry record.',
    kind: 'astrofolio',
    keywords: ['astrofolio', 'collection', 'gold sculpture', 'official token'],
  },
  {
    path: '/registry/',
    title: 'Zodiacs Registry',
    description: 'Official token identities and verified addresses.',
    kind: 'registry',
    keywords: ['registry', 'verify', 'record'],
  },
  {
    path: '/thesis/',
    title: 'The Registry Thesis',
    description: 'The essay of record.',
    kind: 'registry',
    keywords: ['registry', 'thesis', 'record'],
  },
  {
    path: '/registry/aries/',
    title: 'Aries — official Zodiac record',
    description: 'Official Aries identity, addresses, artwork, provenance, and verification.',
    kind: 'registry',
    keywords: ['registry', 'astrofolio', 'record', 'aries'],
  },
];

const okFetch = (value: unknown = entries) => vi.fn(async () => ({
  ok: true,
  json: async () => value,
}));

describe('WebMCP search schema and validation', () => {
  it('pins the closed query schema', () => {
    expect(SEARCH_INPUT_SCHEMA).toEqual({
      type: 'object',
      properties: {
        query: {
          type: 'string',
          minLength: 2,
          maxLength: 200,
          pattern: '\\S[\\s\\S]*\\S',
          description: 'Words to find on zodiacs.org.',
        },
      },
      required: ['query'],
      additionalProperties: false,
    });
  });

  it.each([
    undefined,
    null,
    {},
    { query: 'x' },
    { query: '  ' },
    { query: 'x'.repeat(201) },
    { query: 'aries', extra: true },
  ])('returns INVALID_INPUT without fetching for %j', async (input) => {
    const fetch = okFetch();
    await expect(executeWebMcpSearch(input, { fetch })).resolves.toEqual({
      ok: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'The query must contain between 2 and 200 characters and no other fields.',
      },
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('WebMCP consumer search', () => {
  it('fetches the same-origin index and returns a JSON-safe envelope without the query', async () => {
    const fetch = okFetch();
    const result = await executeWebMcpSearch({ query: 'Aries' }, { fetch });

    expect(fetch).toHaveBeenCalledWith('/search-index.json', {
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    });
    expect(result).toEqual({
      ok: true,
      data: {
        results: [expect.objectContaining({ path: '/aries/', kind: 'sign' })],
      },
    });
    expect(result).not.toHaveProperty('query');
  });

  it('caps results at five and keeps deterministic ordering', () => {
    const many = Array.from({ length: 8 }, (_, index): SearchEntry => ({
      path: `/learn/fixture-${7 - index}/`,
      title: 'Fixture term',
      description: 'A fixture term.',
      kind: 'learn',
    }));
    const forward = rankConsumerSearchEntries(many, 'fixture').map((entry) => entry.path);
    const reverse = rankConsumerSearchEntries([...many].reverse(), 'fixture').map((entry) => entry.path);
    expect(forward).toHaveLength(SEARCH_RESULT_LIMIT);
    expect(reverse).toEqual(forward);
  });

  it('returns an honest empty result set', async () => {
    await expect(executeWebMcpSearch({ query: 'quincunx' }, { fetch: okFetch() }))
      .resolves.toEqual({ ok: true, data: { results: [] } });
  });

  it.each([
    vi.fn(async () => { throw new Error('offline'); }),
    vi.fn(async () => ({ ok: false, json: async () => entries })),
    okFetch({ entries }),
    okFetch([{ path: '/broken/' }]),
    okFetch([{ ...entries[0], path: 'https://example.com/' }]),
  ])('maps an unusable index to INDEX_UNAVAILABLE', async (fetch) => {
    await expect(executeWebMcpSearch({ query: 'aries' }, { fetch }))
      .resolves.toEqual({
        ok: false,
        error: {
          code: 'INDEX_UNAVAILABLE',
          message: 'The site search index is unavailable.',
        },
      });
  });

  it.each([
    ['birth charts', '/birth-chart/'],
    ['BIRTH CHARTS', '/birth-chart/'],
    ['trines', '/learn/aspects/trine/'],
    ['Aries', '/aries/'],
    ['eclipses', '/eclipses/'],
  ])('places the intended route in the top three for %s', (query, expectedPath) => {
    const paths = rankConsumerSearchEntries(entries, query).map((entry) => entry.path);
    expect(paths.slice(0, 3)).toContain(expectedPath);
  });

  it('uses the visible-search ranking for the same consumer entries', () => {
    const consumerEntries = entries.filter((entry) => !['registry', 'astrofolio', 'terminal'].includes(entry.kind));
    for (const query of ['birth charts', 'BIRTH CHARTS', 'trines', 'eclipses', 'Aries']) {
      expect(rankConsumerSearchEntries(consumerEntries, query)).toEqual(
        searchIndex(consumerEntries, query, SEARCH_RESULT_LIMIT),
      );
    }
  });

  it.each(['registry', 'thesis', 'astrofolio', 'aries record'])
    ('never returns a wing entry for %s', (query) => {
      const results = rankConsumerSearchEntries(entries, query);
      expect(results.every((entry) => entry.kind !== 'astrofolio' && entry.kind !== 'terminal' && entry.kind !== 'registry')).toBe(true);
      expect(results.every((entry) => !/^\/(?:terminal|registry|thesis|sdk|archive)(?:\/|$)/.test(entry.path)))
        .toBe(true);
    });

  describe('newcomer questions', () => {
    const signs = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
    const newcomer: SearchEntry[] = [
      { path: '/rising-sign/', title: 'Rising Sign Calculator: What Is My Rising Sign?', description: 'Find your rising sign free with your birth time and place.', kind: 'tool' },
      { path: '/learn/glossary/#rising-sign', title: 'Rising sign', description: 'The rising sign is the tropical sign containing the ascendant.', kind: 'term' },
      { path: '/compatibility/', title: 'Compatibility Calculator: Compare Two Birth Charts', description: 'Compare two birth charts, with guides to all 78 sign pairings.', kind: 'tool' },
      ...signs.map((sign): SearchEntry => ({
        path: `/horoscopes/${sign}/love/`,
        title: `${sign[0].toUpperCase()}${sign.slice(1)} love horoscope, January 2, 2027`,
        description: 'What connection needs, where to soften, and what to say clearly.',
        kind: 'horoscope',
      })),
      { path: '/numerology/life-path/1/', title: 'Life Path 1 Meaning: Traits, Work, Love, and Growth', description: 'Life Path 1 in Pythagorean numerology.', kind: 'tool' },
      { path: '/birth-chart/', title: 'Free Birth Chart Calculator: Sun, Moon & Rising', description: 'Calculate your free birth chart: sun, moon, rising, planets and houses.', kind: 'tool' },
      { path: '/learn/glossary/#no-time-chart', title: 'No-time chart', description: 'A no-time chart is the reduced chart used when a birth time is unknown.', kind: 'term' },
      { path: '/developers/docs/birth-chart-api/', title: 'Birth chart API | Zodiacs developer guides', description: 'Calculate a birth chart over HTTP from a local birth time and place.', kind: 'page' },
      { path: '/registry/', title: 'The 12 Zodiac Profiles', description: 'Choose your Zodiac sign.', kind: 'registry', keywords: ['registry', 'love'] },
    ];
    const rank = (query: string) => rankConsumerSearchEntries(newcomer, query).map((entry) => entry.path);

    it('answers a question the way the visible search does, stop words and all', () => {
      expect(rank('what does rising mean').slice(0, 2)).toEqual(['/rising-sign/', '/learn/glossary/#rising-sign']);
      expect(rank('What is my rising?').slice(0, 2)).toEqual(['/rising-sign/', '/learn/glossary/#rising-sign']);
      const consumer = newcomer.filter((entry) => entry.kind !== 'registry');
      for (const query of ['what does rising mean', 'love', 'are we compatible', 'birth time', "don't know my birth time"]) {
        expect(rankConsumerSearchEntries(newcomer, query)).toEqual(
          searchIndex(consumer, query, SEARCH_RESULT_LIMIT).map(({ title, path, kind, description }) => ({ title, path, kind, description })),
        );
      }
    });

    it.each(['love', 'relationship', 'am i compatible', 'are we compatible'])(
      'fills its five results with Compatibility and the love horoscopes for %s',
      (query) => {
        expect(rank(query)).toEqual([
          '/compatibility/', '/horoscopes/aries/love/', '/horoscopes/taurus/love/', '/horoscopes/gemini/love/', '/horoscopes/cancer/love/',
        ]);
      },
    );

    it('answers birth time with the consumer guidance, not the developer guide', async () => {
      expect(rank('birth time').slice(0, 2)).toEqual(['/birth-chart/', '/learn/glossary/#no-time-chart']);
      expect(rank('no birth time')[0]).toBe('/birth-chart/');
      const result = await executeWebMcpSearch({ query: "don't know my birth time" }, { fetch: okFetch(newcomer) });
      expect(result).toEqual({
        ok: true,
        data: { results: [expect.objectContaining({ path: '/birth-chart/' }), expect.objectContaining({ path: '/learn/glossary/#no-time-chart' })] },
      });
    });
  });

  it('rejects wing paths even if their kind is wrong', () => {
    const mistaggedWing: SearchEntry[] = [
      { path: '/registry/', title: 'Registry', description: 'Registry records.', kind: 'page' },
      { path: '/thesis/', title: 'Thesis', description: 'Registry thesis.', kind: 'learn' },
      { path: '/sdk/', title: 'SDK', description: 'Registry SDK.', kind: 'tool' },
      { path: '/archive/', title: 'Archive', description: 'Registry archive.', kind: 'page' },
      { path: '/collect/', title: 'Collect', description: 'Legacy registry path.', kind: 'page' },
      { path: '/about/', title: 'About', description: 'About the registry boundary.', kind: 'page' },
    ];
    expect(rankConsumerSearchEntries(mistaggedWing, 'registry')).toEqual([{
      path: '/about/',
      title: 'About',
      description: 'About the registry boundary.',
      kind: 'page',
    }]);
  });
});

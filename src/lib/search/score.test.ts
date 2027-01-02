import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../../data/glossary';
import {
  QUERY_STOP_WORDS,
  SEARCH_INTENTS,
  intentPaths,
  normalizeSearchQuery,
  scoreEntry,
  searchIndex,
  type SearchEntry,
} from './score';

const entries: SearchEntry[] = [
  { path: '/saturn-return/', title: 'Saturn return', description: 'The exact dates your Saturn return hits.', kind: 'tool' },
  { path: '/learn/planets/saturn/', title: 'Saturn', description: 'Structure, limits, and time.', kind: 'learn' },
  { path: '/learn/glossary/#saturn-return', title: 'Saturn return', description: 'A Saturn return is the transit when Saturn reaches its natal longitude.', kind: 'term' },
  { path: '/birth-chart/', title: 'Free Birth Chart Calculator — Sun, Moon & Rising', description: 'Calculate your free birth chart.', kind: 'tool' },
  { path: '/aries/', title: 'Aries: dates, personality, compatibility', description: 'Aries explained in plain language.', kind: 'sign' },
  { path: '/learn/glossary/#orb', title: 'Orb', description: 'An orb is the distance from exact.', kind: 'term' },
];

describe('scoreEntry', () => {
  it('rejects entries missing any token', () => {
    expect(scoreEntry(entries[4], ['aries', 'return'])).toBe(0);
  });
  it('scores exact title matches above prefix and substring hits', () => {
    const exact = scoreEntry(entries[5], ['orb']);
    const substring = scoreEntry(
      { path: '/x/', title: 'The orbit page', description: '', kind: 'page' },
      ['orb'],
    );
    expect(exact).toBeGreaterThan(substring);
  });
  it('matches optional curated keywords without exposing them as copy', () => {
    const registryEntry: SearchEntry = {
      path: '/registry/aries/',
      title: 'Aries — registry record',
      description: 'The canonical record of Aries in the registry.',
      kind: 'registry',
      keywords: ['astrofolio'],
    };
    expect(scoreEntry(registryEntry, ['astrofolio'])).toBeGreaterThan(0);
    expect(registryEntry.title).not.toContain('astrofolio');
    expect(registryEntry.description).not.toContain('astrofolio');
  });
});

describe('searchIndex', () => {
  it('finds the flagship calculator for singular and plural birth-chart queries', () => {
    const index = [
      ...entries,
      { path: '/', title: 'Free Birth Charts and Astrology', description: 'Astrology tools.', kind: 'page' },
      { path: '/widgets/', title: 'Astrology Widgets — Birth Chart', description: 'Embed charts.', kind: 'tool' },
    ];
    for (const query of ['birth chart', 'birth charts', '  BIRTH CHARTS  ']) {
      expect(searchIndex(index, query)[0].path).toBe('/birth-chart/');
    }
  });

  it('normalizes only the supported plural nouns and preserves proper names', () => {
    expect(normalizeSearchQuery('Charts Trines Eclipses')).toBe('chart trine eclipse');
    expect(normalizeSearchQuery('Aries Pisces Uranus Venus houses thesis')).toBe('aries pisces uranus venus houses thesis');
  });
  it('returns nothing below two characters', () => {
    expect(searchIndex(entries, 's')).toHaveLength(0);
    expect(searchIndex(entries, ' ')).toHaveLength(0);
  });
  it('ranks the tool above the glossary term for the same title', () => {
    const results = searchIndex(entries, 'saturn return');
    expect(results[0].path).toBe('/saturn-return/');
    expect(results.map((r) => r.path)).toContain('/learn/glossary/#saturn-return');
  });
  it('multi-token queries require every token', () => {
    const results = searchIndex(entries, 'birth chart');
    expect(results).toHaveLength(1);
    expect(results[0].path).toBe('/birth-chart/');
  });
  it('prefers a concept route over tools that only mention the same phrase', () => {
    const results = searchIndex([
      entries[3],
      { path: '/widgets/', title: 'Free Astrology Widgets — Moon, Sky & Birth Chart', description: 'Embed a private mini birth chart.', kind: 'tool' },
      { path: '/transits/', title: 'Transit Tracker — The Sky Moving Over Your Birth Chart', description: 'Transits over a birth chart.', kind: 'tool' },
    ], 'birth chart');
    expect(results[0].path).toBe('/birth-chart/');
  });
  it('is case-insensitive and caps at the limit', () => {
    expect(searchIndex(entries, 'SATURN', 2)).toHaveLength(2);
  });
});

const SIGN_NAMES = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];
const guideEntry: SearchEntry = {
  path: '/learn/how-to-read-a-birth-chart/',
  title: 'How to Read a Birth Chart, Step by Step',
  description: 'A four-step method for reading any natal chart: the big three, planets room by room, the aspects doing the most work, and the whole-chart weather.',
  kind: 'learn',
};
const loveHoroscopes: SearchEntry[] = SIGN_NAMES.map((name) => ({
  path: `/horoscopes/${name.toLowerCase()}/love/`,
  title: `${name} love horoscope, January 2, 2027`,
  description: `${name} love horoscope for January 2, 2027: what connection needs, where to soften, and what to say clearly.`,
  kind: 'horoscope',
}));
const lifePaths: SearchEntry[] = [1, 3, 6, 7, 11].map((number) => ({
  path: `/numerology/life-path/${number}/`,
  title: `Life Path ${number} Meaning: Traits, Work, Love, and Growth`,
  description: `Life Path ${number} in Pythagorean numerology: the totals that reduce to ${number} and a calculator for any date.`,
  kind: 'tool',
}));
// Titles, descriptions and kinds as the built index carries them (dashes in titles written as colons).
const newcomerIndex: SearchEntry[] = [
  { path: '/rising-sign/', title: 'Rising Sign Calculator: What Is My Rising Sign?', description: 'Find your rising sign free with your birth time and place: how people first read you, plus the planet that rules your chart.', kind: 'tool' },
  { path: '/learn/glossary/#rising-sign', title: 'Rising sign', description: 'The rising sign is the tropical sign containing the ascendant.', kind: 'term' },
  { path: '/rising-sign/leo/', title: 'Leo Rising: the entrance is the event', description: 'What Leo rising means: the warm, unmissable first impression, a Sun-ruled chart, and how it differs from having a Leo sun.', kind: 'tool' },
  { path: '/learn/houses/first-house/', title: 'The first house: your rising sign, your entrance, your default setting', description: 'What the first house means in a birth chart: identity, appearance, first impressions, and why the ascendant is the most personal point in the whole chart.', kind: 'learn' },
  { path: '/compatibility/', title: 'Compatibility Calculator: Compare Two Birth Charts', description: 'Free astrology compatibility calculator: compare two birth charts privately in your browser, with clear readings and guides to all 78 sign pairings.', kind: 'tool' },
  { path: '/leo/', title: 'Leo: dates, personality, compatibility & what the Lion really wants', description: 'Leo explained in plain language.', kind: 'sign' },
  ...loveHoroscopes,
  { path: '/numerology/', title: 'Numerology Calculator: Life Path, Expression, Soul Urge', description: 'Free numerology calculator: Life Path, Birthday, Expression, Soul Urge, Personality, Maturity, and Personal Year from your name and birth date, computed in your browser.', kind: 'tool' },
  ...lifePaths,
  { path: '/birth-chart/', title: 'Free Birth Chart Calculator: Sun, Moon & Rising', description: 'Calculate your free birth chart: sun, moon, rising, planets, houses, and what they mean, computed privately, in your browser.', kind: 'tool' },
  { path: '/learn/glossary/#no-time-chart', title: 'No-time chart', description: 'A no-time chart is the reduced chart used when a birth time is unknown.', kind: 'term' },
  { path: '/learn/glossary/#birth-chart', title: 'Birth chart (natal chart)', description: 'A birth chart is a map of apparent geocentric positions for one birth moment.', kind: 'term' },
  { path: '/learn/aspects/sun-moon/', title: 'Sun-Moon aspects in a birth chart', description: 'Sun-Moon aspects in a natal chart: the five major angles between purpose and habit, the lunar phase they mark, orbs, and what an unknown birth time changes.', kind: 'learn' },
  { path: '/people/prince/', title: 'Prince\'s birth chart', description: 'Prince\'s chart, computed from a sourced birth date: Sun at 16.4° Gemini. Birth time unknown, so no houses or rising sign.', kind: 'page' },
  { path: '/vedic-signs/', title: 'Your Vedic Signs: Sidereal Moon, Nakshatra, Sun and Rising', description: 'Find your Moon sign and the nakshatra your Moon was in, in the sidereal zodiac of Vedic astrology.', kind: 'page' },
  { path: '/developers/docs/birth-chart-api/', title: 'Birth chart API | Zodiacs developer guides', description: 'Calculate a birth chart over HTTP from a local birth time and place, with skipped and repeated clock times, local mean time and the zone history stated rather than guessed.', kind: 'page' },
  { path: '/developers/docs/natal/', title: 'Natal chart recipe | Zodiacs developer guides', description: 'Calculate bodies, angles, houses and aspects from a resolved UTC instant and place.', kind: 'page' },
  { path: '/developers/docs/vedic-astrology-api/', title: 'Vedic astrology API | Zodiacs developer guides', description: 'Sidereal charts, nakshatras, vargas, KP sub-lords and dashas with nine ayanamsas.', kind: 'page' },
];
const paths = (query: string, limit?: number) => searchIndex(newcomerIndex, query, limit).map((entry) => entry.path);
const isDeveloperPage = (path: string) => path.startsWith('/developers/');

describe('stop words', () => {
  it('drops exactly the listed question words', () => {
    expect([...QUERY_STOP_WORDS]).toEqual([
      'what', 'does', 'mean', 'is', 'my', 'am', 'i', 'are', 'we', 'how', 'do', 'to',
      'a', 'the', 'for', 'about', 'with', 'of', 'in', 'can', 'tell', 'me',
    ]);
  });

  it('drops them while a meaningful word remains, with punctuation typed against a word', () => {
    expect(normalizeSearchQuery('What does rising mean?')).toBe('rising');
    expect(normalizeSearchQuery('what is my rising')).toBe('rising');
    expect(normalizeSearchQuery('What is my rising sign?')).toBe('rising sign');
    expect(normalizeSearchQuery('Am I compatible')).toBe('compatible');
    expect(normalizeSearchQuery('are we compatible?')).toBe('compatible');
    expect(normalizeSearchQuery('tell me about the charts')).toBe('chart');
    expect(normalizeSearchQuery("don't know my birth time")).toBe("don't know birth time");
    expect(normalizeSearchQuery('sun & moon')).toBe('sun & moon');
  });

  it('searches a query made only of stop words as typed, never as nothing', () => {
    for (const query of ['what is', 'How do I', 'the', 'is a', 'tell me']) {
      expect(normalizeSearchQuery(query)).toBe(query.toLowerCase());
    }
    // A remainder under two characters would search for nothing, so the words stay.
    expect(normalizeSearchQuery('what is a x')).toBe('what is a x');
    expect(searchIndex([guideEntry], 'how to')).toEqual([guideEntry]);
    expect(searchIndex([guideEntry], 'i')).toEqual([]);
  });

  it('still counts a dropped word where a title holds it, so phrase searches keep their page', () => {
    const index: SearchEntry[] = [
      { path: '/learn/placements/sun-in-aries/', title: 'Sun in Aries: identity as ignition', description: 'What Sun in Aries means in a birth chart.', kind: 'learn' },
      // "luminaries" holds "aries", so this term also matches "sun aries".
      { path: '/learn/glossary/#sun', title: 'Sun', description: 'The Sun is the star at the center of the solar system and one of astrology’s two luminaries.', kind: 'term' },
      { path: '/learn/houses/first-house/', title: 'The first house: your rising sign, your entrance, your default setting', description: 'What the first house means in a birth chart.', kind: 'learn' },
      { path: '/learn/glossary/#first-house', title: 'First house', description: 'The first house begins the house sequence.', kind: 'term' },
      guideEntry,
      { path: '/group-charts/', title: 'Group Chart Reading: The Spark, the Anchor and the Glue', description: 'See what each might bring to the group. Read it in your own words.', kind: 'tool' },
    ];
    expect(searchIndex(index, 'sun in aries')[0].path).toBe('/learn/placements/sun-in-aries/');
    expect(searchIndex(index, 'the first house')[0].path).toBe('/learn/houses/first-house/');
    expect(searchIndex(index, 'how to read')[0].path).toBe('/learn/how-to-read-a-birth-chart/');
    // A dropped word adds to a title; it never decides a match.
    expect(scoreEntry(index[1], ['sun'], ['in'])).toBe(scoreEntry(index[1], ['sun']));
    expect(scoreEntry(index[0], ['sun', 'aries'], ['in'])).toBeGreaterThan(scoreEntry(index[0], ['sun', 'aries']));
  });

  it('keeps an exact title first when the title is partly stop words', () => {
    const index: SearchEntry[] = [
      { path: '/terms/', title: 'Terms of Use', description: 'The terms for using the site.', kind: 'page' },
      { path: '/learn/glossary/#local-mean-time', title: 'Local mean time', description: 'Local mean time is clock time set by the Sun at one longitude.', kind: 'term' },
      { path: '/learn/glossary/#time-zone', title: 'Time zone', description: 'A time zone sets one local clock time for a region.', kind: 'term' },
      { path: '/learn/glossary/#out-of-bounds', title: 'Out of bounds', description: 'A planet is out of bounds when its declination passes the Sun’s limit.', kind: 'term' },
      { path: '/sky-calendar/', title: 'Subscribe to the sky', description: 'Add the sky to your calendar.', kind: 'tool' },
      { path: '/learn/glossary/#declination', title: 'Declination', description: 'Declination measures a body north or south of the equator, out to its bounds.', kind: 'term' },
      guideEntry,
    ];
    for (const entry of index) expect(searchIndex(index, entry.title)[0].path).toBe(entry.path);
  });
});

describe('newcomer questions', () => {
  it.each([
    'what does rising mean',
    'What does rising mean?',
    'rising sign',
    'what is my rising',
    'what is my rising sign?',
    'rising sign meaning',
  ])('puts the rising sign calculator and its glossary term first for "%s"', (query) => {
    expect(paths(query).slice(0, 2)).toEqual(['/rising-sign/', '/learn/glossary/#rising-sign']);
  });

  it('leaves a narrower rising search to its own page', () => {
    expect(paths('leo rising')[0]).toBe('/rising-sign/leo/');
    expect(intentPaths(['leo', 'rising'])).toEqual([]);
  });

  it.each(['love', 'relationship', 'am i compatible', 'are we compatible', 'Are we compatible?', 'love compatibility'])(
    'puts Compatibility, then the love horoscopes, ahead of Numerology for "%s"',
    (query) => {
      const all = paths(query, 50);
      expect(all[0]).toBe('/compatibility/');
      expect(all.slice(1, 13)).toEqual(loveHoroscopes.map((entry) => entry.path));
      const firstNumerology = all.findIndex((path) => path.startsWith('/numerology/'));
      if (firstNumerology >= 0) expect(firstNumerology).toBeGreaterThan(12);
      expect(paths(query).some((path) => path.startsWith('/numerology/'))).toBe(false);
    },
  );

  it('leaves the love horoscope and compatibility searches to their own ranking', () => {
    expect(paths('love horoscope')[0]).toMatch(/^\/horoscopes\/[a-z]+\/love\/$/u);
    expect(paths('compatibility').slice(0, 2)).toEqual(['/compatibility/', '/leo/']);
  });

  it('still ranks Numerology first for numerology and life path searches', () => {
    expect(paths('numerology')[0]).toBe('/numerology/');
    expect(paths('life path')[0]).toBe('/numerology/');
    expect(paths('life path')[1]).toMatch(/^\/numerology\/life-path\/\d+\/$/u);
    expect(paths('what is my life path number')[0]).toBe('/numerology/');
    expect(paths('life path 7')[0]).toBe('/numerology/life-path/7/');
  });

  it.each([
    'birth time',
    'no birth time',
    "don't know my birth time",
    'don’t know my birth time?',
    'what if i dont know my birth time',
  ])('puts the no-birth-time guidance first, and no developer page, for "%s"', (query) => {
    const found = paths(query);
    expect(found.slice(0, 2)).toEqual(['/birth-chart/', '/learn/glossary/#no-time-chart']);
    expect(isDeveloperPage(found[0])).toBe(false);
  });

  it('ranks a developer guide below a consumer page that matches as well', () => {
    const birthTime = paths('birth time');
    expect(birthTime.indexOf('/developers/docs/birth-chart-api/'))
      .toBeGreaterThan(birthTime.indexOf('/learn/aspects/sun-moon/'));
    expect(paths('natal chart')[0]).toBe('/learn/glossary/#birth-chart');
    expect(paths('vedic')[0]).toBe('/vedic-signs/');
  });

  it('keeps developer guides first for developer searches, and never drops them', () => {
    expect(paths('birth chart api')[0]).toBe('/developers/docs/birth-chart-api/');
    expect(paths('vedic astrology api')[0]).toBe('/developers/docs/vedic-astrology-api/');
    expect(paths('natal chart recipe')[0]).toBe('/developers/docs/natal/');
    const guide = newcomerIndex.find((entry) => entry.path === '/developers/docs/birth-chart-api/')!;
    expect(scoreEntry(guide, ['birth', 'time'])).toBeGreaterThan(0);
    expect(scoreEntry(guide, ['birth', 'chart', 'api'])).toBeGreaterThan(scoreEntry(guide, ['birth', 'chart']));
  });

  it('shows only the intent pages the index holds', () => {
    const withoutTerm = newcomerIndex.filter((entry) => entry.path !== '/learn/glossary/#rising-sign');
    const found = searchIndex(withoutTerm, 'what does rising mean');
    expect(found[0].path).toBe('/rising-sign/');
    expect(found.every((entry) => entry && typeof entry.path === 'string')).toBe(true);
    expect(found.map((entry) => entry.path)).not.toContain('/learn/glossary/#rising-sign');
    expect(searchIndex([], 'love')).toEqual([]);
  });

  it('points every intent at a real page or glossary term', () => {
    const terms = new Set(GLOSSARY.map((term) => term.slug));
    const pages = new URL('../../pages/', import.meta.url);
    const signs = new Set(SIGN_NAMES.map((name) => name.toLowerCase()));
    for (const path of SEARCH_INTENTS.flatMap((intent) => intent.first)) {
      if (path.includes('#')) {
        expect(path).toMatch(/^\/learn\/glossary\/#[a-z0-9-]+$/u);
        expect(terms.has(path.split('#')[1]), path).toBe(true);
        continue;
      }
      expect(path).toMatch(/^\/[a-z0-9/-]+\/$/u);
      const segments = path.split('/').filter(Boolean);
      const route = segments.map((segment) => (signs.has(segment) && segments[0] === 'horoscopes' ? '[sign]' : segment));
      expect(existsSync(new URL(`${route.join('/')}/index.astro`, pages)), path).toBe(true);
    }
  });
});

describe('search hands questions to Guide', () => {
  it('offers Guide for questions and for searches that find nothing', async () => {
    const { offerGuide } = await import('./open-search');
    expect(offerGuide('is mercury retrograde today', 3)).toBe(true);
    expect(offerGuide('venus in leo?', 5)).toBe(true);
    expect(offerGuide('qwertyuiop', 0)).toBe(true);
    expect(offerGuide('moon sign', 4)).toBe(false);
    expect(offerGuide('is', 0)).toBe(false);
  });
});

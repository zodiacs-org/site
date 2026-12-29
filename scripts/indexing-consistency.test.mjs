import { describe, expect, it } from 'vitest';
import { crawlDepths as graphDepths, isDailyLastmodPath, renderedLinks, robotsBlocks, robotsGroupBlockFailures, robotsRules, sitemapCanonicalErrors, TRANSLATED_DATED_MOON_PAGE, withoutTodayDatedLinks } from './indexing-consistency.mjs';

const crawlDepths = (pages) => graphDepths(new Map([...pages].map(([path, html]) => [path, renderedLinks(path, html)])));

describe('rendered discovery graph', () => {
  it('can inspect public anchors excluded from the discovery graph', () => {
    const html = '<a href="https://zodiacs.org/developers/accuracy/?from=nav" rel="nofollow">Receipt</a>';
    expect([...renderedLinks('/developers/', html, { discoveryOnly: false })]).toEqual(['/developers/accuracy/']);
  });

  it('finds shortest click paths through relative, absolute and fragment links', () => {
    const pages = new Map([
      ['/', '<a href="/learn/">Learn</a><a href="https://zodiacs.org/tools/#all">Tools</a>'],
      ['/learn/', '<a href="chinese-zodiac/">Chinese zodiac</a>'],
      ['/tools/', '<a href="../learn/chinese-zodiac/">Chinese zodiac</a>'],
      ['/learn/chinese-zodiac/', '<a href="dragon/">Dragon</a>'],
      ['/learn/chinese-zodiac/dragon/', '<a href="../">Back</a>'],
    ]);
    expect(crawlDepths(pages).get('/learn/chinese-zodiac/dragon/')).toBe(3);
  });
  it('does not mistake sitemap, hreflang, script, external or nofollow references for discovery', () => {
    const pages = new Map([
      ['/', '<link rel="alternate" href="/isolated/"/><script>const template = `<a href="/script/">Hidden</a>`;</script><!-- <a href="/isolated/">Hidden</a> --><a href="https://example.com/external/">External</a><a href="/filtered/?x=1">Filtered</a><a rel="nofollow" href="/private/">Private</a>'],
      ...['isolated', 'script', 'external', 'filtered', 'private'].map((name) => [`/${name}/`, '']),
    ]);
    expect([...crawlDepths(pages)]).toEqual([['/', 0]]);
  });

  // ZOD-493: a translated Moon page reached only through /today/'s list of the
  // coming month falls to four clicks once its date has passed.
  it('measures translated Moon pages without the Today pages\' dated links', () => {
    const pages = new Map([
      ['/', '<a href="/today/">Today</a><a href="/es/">Español</a>'],
      ['/today/', '<a href="/full-moon/2026-12-24/">Full Moon</a><a href="/moon-phase/">Moon phase</a>'],
      ['/es/', '<a href="/es/today/">Hoy</a><a href="/es/moon-phase/">Fase lunar</a>'],
      ['/es/today/', '<a href="/es/new-moon/2027-01-07/">Luna nueva</a>'],
      ['/moon-phase/', ''],
      ['/es/moon-phase/', ''],
      ['/full-moon/2026-12-24/', '<a href="/es/full-moon/2026-12-24/">Español</a>'],
      ['/es/full-moon/2026-12-24/', '<a href="/es/new-moon/2027-01-07/">Luna nueva</a>'],
      ['/es/new-moon/2027-01-07/', ''],
    ]);
    const graph = new Map([...pages].map(([path, html]) => [path, renderedLinks(path, html)]));
    expect(graphDepths(graph).get('/es/full-moon/2026-12-24/')).toBe(3);
    const steady = withoutTodayDatedLinks(graph);
    expect([...steady.get('/today/')]).toEqual(['/moon-phase/']);
    expect([...steady.get('/es/today/')]).toEqual([]);
    expect(steady.get('/full-moon/2026-12-24/')).toBe(graph.get('/full-moon/2026-12-24/'));
    expect(graph.get('/today/').has('/full-moon/2026-12-24/')).toBe(true);
    expect(graphDepths(steady).has('/es/full-moon/2026-12-24/')).toBe(false);
    expect(graphDepths(steady).has('/es/new-moon/2027-01-07/')).toBe(false);

    // Listed on its language's Moon phase page, each stays three clicks away.
    pages.set('/es/moon-phase/', '<a href="/es/full-moon/2026-12-24/">Luna llena</a><a href="/es/new-moon/2027-01-07/">Luna nueva</a>');
    const listed = withoutTodayDatedLinks(new Map([...pages].map(([path, html]) => [path, renderedLinks(path, html)])));
    expect(graphDepths(listed).get('/es/full-moon/2026-12-24/')).toBe(3);
    expect(graphDepths(listed).get('/es/new-moon/2027-01-07/')).toBe(3);
  });

  it('names the translated full and new Moon pages, not the English ones', () => {
    for (const path of ['/es/full-moon/2026-12-24/', '/pt/new-moon/2027-01-07/', '/it/full-moon/2027-01-22/']) {
      expect(TRANSLATED_DATED_MOON_PAGE.test(path)).toBe(true);
    }
    for (const path of ['/full-moon/2026-12-24/', '/es/full-moon-calendar/', '/es/moon-phase/', '/es/full-moon/2026-12-24']) {
      expect(TRANSLATED_DATED_MOON_PAGE.test(path)).toBe(false);
    }
  });
});

describe('sitemap canonical contract', () => {
  const canonical = '<link href="https://zodiacs.org/aries/" rel="canonical">';
  it('accepts one exact self canonical', () => expect(sitemapCanonicalErrors('/aries/', canonical)).toEqual([]));
  it.each(['', canonical + canonical, canonical.replace('/aries/', '/'), canonical.replace('/aries/', '/aries'), canonical.replace('https:', 'http:')])('rejects invalid canonical markup: %s', (html) => {
    expect(sitemapCanonicalErrors('/aries/', html)).not.toEqual([]);
  });
  it('rejects a sitemap URL intercepted by a configured redirect', () => {
    expect(sitemapCanonicalErrors('/aries/', canonical, new Set(['/aries/']))).toEqual(['/aries/: sitemap URL is a configured redirect']);
  });
});

 it('parses real attributes, strips styles and preserves exact path spelling', () => {
   const links = renderedLinks('/', `<style>a{content:'<a href="/hidden/">'}</style><a data-href="/wrong/" href='/right/'>x</a><a href=/plain/>x</a><a href="/aries">x</a><a href="/query/?a=1&amp;b=2">x</a><a data-rel="nofollow" href="/allowed/">x</a>`);
   expect([...links]).toEqual(['/right/', '/plain/', '/aries', '/allowed/']);
   expect(crawlDepths(new Map([['/', '<a href="/aries">x</a>'], ['/aries/', '']])).has('/aries/')).toBe(false);
 });
 it('accepts canonical rel tokens and ignores commented or data attributes', () => {
   expect(sitemapCanonicalErrors('/aries/', `<!-- <link rel="canonical" href="/wrong/"> --><link data-rel="canonical" href="/wrong/"><link rel='canonical foo' data-href='/wrong/' href=https://zodiacs.org/aries/>`)).toEqual([]);
 });

describe('robots.txt rules', () => {
  const rules = robotsRules([
    'User-agent: *',
    'Allow: /',
    'Allow: /terminal/research/$',
    'Disallow: /terminal/research/',
    'Disallow: /developers/engine/reference/',
    '',
    'User-agent: GPTBot',
    'Disallow: /private/',
    '',
    'Sitemap: https://zodiacs.org/sitemap-index.xml',
  ].join('\n'));

  it('reads the general group and the sitemaps, not named crawlers\' groups', () => {
    expect(rules.sitemaps).toEqual(['https://zodiacs.org/sitemap-index.xml']);
    expect(rules.disallow).toEqual(['/terminal/research/', '/developers/engine/reference/']);
    expect(robotsBlocks(rules, '/private/')).toBe(false);
  });

  it('rejects built robots text when a named group lacks the receipt block', () => {
    const path = '/developers/accuracy/';
    const robots = robotsRules([
      'User-agent: *',
      `Disallow: ${path}`,
      'User-agent: ExampleCrawler',
      'User-agent: SecondCrawler',
      'Allow: /',
    ].join('\n'));
    const missing = robotsGroupBlockFailures(robots, [path]);
    expect(missing).toEqual([{
      agents: ['ExampleCrawler', 'SecondCrawler'], path,
    }]);
  });

  it('lets the longest rule win, with $ anchoring the end', () => {
    expect(robotsBlocks(rules, '/terminal/research/')).toBe(false);
    expect(robotsBlocks(rules, '/terminal/research/weekly-outlook-2026-10-05/')).toBe(true);
    expect(robotsBlocks(rules, '/terminal/')).toBe(false);
    expect(robotsBlocks(rules, '/developers/engine/')).toBe(false);
    expect(robotsBlocks(rules, '/developers/engine/reference/functions/chart.html')).toBe(true);
  });

  it('treats * as any run of characters', () => {
    const wild = robotsRules('User-agent: *\nDisallow: /a/*/b/\n');
    expect(robotsBlocks(wild, '/a/x/y/b/')).toBe(true);
    expect(robotsBlocks(wild, '/a/b/')).toBe(false);
  });
});

describe('daily sitemap dates', () => {
  it('names only the pages that change with each daily edition', () => {
    for (const path of ['/today/', '/es/today/', '/horoscopes/', '/pt/horoscopes/', '/es/horoscopes/leo/', '/fr/horoscopes/leo/', '/it/today/', '/horoscopes/leo/', '/horoscopes/leo/tomorrow/', '/horoscopes/leo/career/', '/chart-of-the-day/', '/ru/chart-of-the-day/2026-11-13/']) {
      expect(isDailyLastmodPath(path), path).toBe(true);
    }
    for (const path of ['/birthday/', '/birthday/july-15/', '/horoscopes/leo/weekly/', '/horoscopes/leo/2027/', '/fr/horoscopes/leo/weekly/', '/privacy/', '/eclipses/2027/']) {
      expect(isDailyLastmodPath(path), path).toBe(false);
    }
  });
});

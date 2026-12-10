import { describe, expect, it } from 'vitest';
import { availableLocalesForPath } from '../src/lib/i18n';
import { DAILY_ROUTES, EDITIONS, dailyRouteFailures, publishedLocales } from './locale-discovery-drive.mjs';

const ROUTE = '/horoscopes/capricorn/';
// Two records to judge by: the three languages the daily editions began with,
// and the five once French and Italian were released (ZOD-418, ZOD-419).
const THREE = ['en', 'es', 'pt'];
const FIVE = ['en', 'es', 'pt', 'fr', 'it'];

const observedSpanishSign = (published = THREE) => ({
  path: '/es/horoscopes/capricorn/',
  lang: 'es',
  canonical: 'https://zodiacs.org/es/horoscopes/capricorn/',
  alternates: [
    ...published.map((code) => [EDITIONS[code].lang, `https://zodiacs.org${EDITIONS[code].prefix}${ROUTE}`]),
    ['x-default', 'https://zodiacs.org/horoscopes/capricorn/'],
  ],
  rail: published.map((code) => [EDITIONS[code].lang, code === 'es' ? null : `${EDITIONS[code].prefix}${ROUTE}`]),
  current: ['es'],
  width: 390,
  viewport: 390,
});

describe('locale browser evidence failure detection', () => {
  it('spells out each language address and tag itself, not from the page', () => {
    expect(observedSpanishSign(FIVE).alternates).toEqual([
      ['en', 'https://zodiacs.org/horoscopes/capricorn/'],
      ['es', 'https://zodiacs.org/es/horoscopes/capricorn/'],
      ['pt-BR', 'https://zodiacs.org/pt/horoscopes/capricorn/'],
      ['fr', 'https://zodiacs.org/fr/horoscopes/capricorn/'],
      ['it', 'https://zodiacs.org/it/horoscopes/capricorn/'],
      ['x-default', 'https://zodiacs.org/horoscopes/capricorn/'],
    ]);
  });

  it.each([['three', THREE], ['five', FIVE]])('accepts a reciprocal daily route in %s languages regardless of DOM link ordering', (_, published) => {
    const state = observedSpanishSign(published);
    state.alternates.reverse();
    state.rail.reverse();
    expect(dailyRouteFailures(state, 'es', ROUTE, published)).toEqual([]);
  });

  it.each([['three', THREE], ['five', FIVE]])('rejects a language rail that sends the reader to the translated homepage (%s languages)', (_, published) => {
    const state = observedSpanishSign(published);
    state.rail[2][1] = '/pt/';
    expect(dailyRouteFailures(state, 'es', ROUTE, published))
      .toContain('language switch falls back or offers an unavailable edition');
  });

  it('rejects a French switch that falls back to the French homepage or the English edition', () => {
    for (const fallback of ['/fr/', ROUTE]) {
      const state = observedSpanishSign(FIVE);
      state.rail[3][1] = fallback;
      expect(dailyRouteFailures(state, 'es', ROUTE, FIVE))
        .toContain('language switch falls back or offers an unavailable edition');
    }
  });

  it('rejects a successful navigation that silently changes the sign or language', () => {
    const state = observedSpanishSign();
    state.path = '/horoscopes/aries/';
    state.lang = 'en';
    expect(dailyRouteFailures(state, 'es', ROUTE, THREE))
      .toEqual(expect.arrayContaining(['navigation changed the route', 'wrong document language']));
  });

  it('rejects a French address that serves the English document', () => {
    const state = { ...observedSpanishSign(FIVE), path: '/fr/horoscopes/capricorn/', current: ['fr'],
      canonical: 'https://zodiacs.org/horoscopes/capricorn/', lang: 'en' };
    expect(dailyRouteFailures(state, 'fr', ROUTE, FIVE))
      .toEqual(expect.arrayContaining(['wrong document language', 'wrong canonical']));
  });

  it('rejects French daily availability the record does not publish, and an English canonical', () => {
    const state = observedSpanishSign();
    state.alternates.push(['fr', 'https://zodiacs.org/fr/horoscopes/capricorn/']);
    state.rail.push(['fr', '/fr/horoscopes/capricorn/']);
    state.canonical = 'https://zodiacs.org/horoscopes/capricorn/';
    expect(dailyRouteFailures(state, 'es', ROUTE, THREE)).toEqual(expect.arrayContaining([
      'wrong reciprocal alternates', 'language switch falls back or offers an unavailable edition', 'wrong canonical',
    ]));
  });

  it('rejects a page that leaves out a language the record publishes', () => {
    const state = observedSpanishSign(THREE);
    expect(dailyRouteFailures(state, 'es', ROUTE, FIVE)).toEqual(expect.arrayContaining([
      'wrong reciprocal alternates', 'language switch falls back or offers an unavailable edition',
    ]));
  });

  it('rejects ambiguous current language markers and visible horizontal overflow', () => {
    const state = observedSpanishSign();
    state.current.push('pt-BR');
    state.width = 420;
    expect(dailyRouteFailures(state, 'es', ROUTE, THREE))
      .toEqual(expect.arrayContaining(['wrong current language marker', 'horizontal overflow']));
  });

  it('names a published language it has no expectations for, and never judges a page the record does not publish', () => {
    const state = observedSpanishSign(FIVE);
    expect(dailyRouteFailures(state, 'es', ROUTE, [...FIVE, 'ru']))
      .toContain('the record publishes a language this drive has no expectations for: ru');
    expect(() => dailyRouteFailures(state, 'fr', ROUTE, THREE)).toThrow(/does not publish/u);
  });
});

describe('the drive follows the site record of published languages', () => {
  const routes = DAILY_ROUTES.map(([, route]) => route);

  // A release that adds a language to a daily route must teach the drive that
  // language's address, tag and words in the same change, or this fails there
  // instead of in every later Browser Evidence run.
  it('knows every language the record publishes a daily route in', () => {
    for (const route of routes) {
      const published = availableLocalesForPath(route);
      expect(published?.[0], route).toBe('en');
      for (const code of published) {
        expect(Object.keys(EDITIONS), `${route} is published in ${code}`).toContain(code);
        if (code !== 'en') expect(EDITIONS[code], code).toMatchObject({ prefix: `/${code}`, dates: expect.any(String), intl: expect.any(String) });
        expect(EDITIONS[code], code).toMatchObject({ lang: expect.any(String), today: expect.any(String), birthday: { label: expect.any(String) } });
      }
    }
  });

  it('reads the same record in plain Node as the pages do', async () => {
    const record = await publishedLocales([...routes, '/tools/']);
    for (const route of [...routes, '/tools/']) expect(record[route], route).toEqual([...availableLocalesForPath(route)]);
    // Today's state, so the reader is seen to carry more than the first three.
    expect(record['/today/']).toEqual(expect.arrayContaining(FIVE));
  }, 120_000);
});

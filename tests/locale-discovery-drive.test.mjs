import { describe, expect, it } from 'vitest';
import { availableLocalesForPath } from '../src/lib/i18n';
import { DAILY_ROUTES, EDITIONS, TOOLS, dailyRouteFailures, publishedLocales, toolsTodayFailures } from './locale-discovery-drive.mjs';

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

// Today cards as the Tools pages print them (src/pages/{locale}/tools/), written
// out here: each language's own card, the French and Italian English cards
// from before their Today was released, and the Russian English card.
const LOCAL_CARDS = {
  es: { href: '/es/today/', hreflang: null, title: null, ariaLabel: null, text: 'HoyEl cielo de hoy, leído para los doce signos solares.' },
  pt: { href: '/pt/today/', hreflang: null, title: null, ariaLabel: null, text: 'HojeO céu de hoje, lido para os doze signos solares.' },
  fr: { href: '/fr/today/', hreflang: null, title: null, ariaLabel: null, text: 'Aujourd’huiLe ciel du jour, lu pour chacun des douze signes solaires.' },
  it: { href: '/it/today/', hreflang: null, title: null, ariaLabel: null, text: 'OggiIl cielo di oggi, letto per ognuno dei dodici segni solari.' },
};
const ENGLISH_CARDS = {
  fr: { href: '/today/', hreflang: 'en', title: 'Contenu pour l’instant en anglais',
    ariaLabel: 'Aujourd’hui (en anglais). Contenu pour l’instant en anglais',
    text: 'Aujourd’hui (en anglais)Ton dernier thème enregistré face au ciel de midi, degrés compris.' },
  it: { href: '/today/', hreflang: 'en', title: 'Contenuto per ora in inglese',
    ariaLabel: 'Oggi (in inglese). Contenuto per ora in inglese',
    text: 'Oggi (in inglese)Il tuo ultimo tema salvato a confronto con il cielo di mezzogiorno, gradi compresi.' },
  ru: { href: '/today/', hreflang: 'en', title: 'Материал пока доступен по-английски',
    ariaLabel: 'Сегодня (пока по-английски). Материал пока доступен по-английски',
    text: 'Сегодня (пока по-английски)Последняя сохранённая карта на фоне полуденного неба, с точными градусами.' },
};
const toolsFor = (code) => TOOLS.find((entry) => entry.code === code);

describe('Tools pages lead Today where the record says', () => {
  it('accepts each language’s own card where the record publishes it, and the English card for Russian', () => {
    for (const code of ['es', 'pt', 'fr', 'it']) {
      expect(toolsTodayFailures([LOCAL_CARDS[code]], toolsFor(code), FIVE), code).toEqual([]);
    }
    expect(toolsTodayFailures([ENGLISH_CARDS.ru], toolsFor('ru'), FIVE)).toEqual([]);
  });

  it('accepts an announced English card while the record does not publish the language', () => {
    for (const code of ['fr', 'it']) expect(toolsTodayFailures([ENGLISH_CARDS[code]], toolsFor(code), THREE), code).toEqual([]);
  });

  it('rejects a French card that leads to English Today once French Today is published, announced or silent', () => {
    expect(toolsTodayFailures([ENGLISH_CARDS.fr], toolsFor('fr'), FIVE)).toEqual(expect.arrayContaining([
      'leads to /today/, not the fr Today the record publishes', 'the local card is marked as English',
      'the local card carries a title', 'the local card does not say what its page is', 'the local card carries the English cue',
    ]));
    const silent = { ...LOCAL_CARDS.fr, href: '/today/' };
    expect(toolsTodayFailures([silent], toolsFor('fr'), FIVE)).toEqual(['leads to /today/, not the fr Today the record publishes']);
  });

  it('rejects a Russian card that leads to a Russian Today the record does not publish', () => {
    const local = { ...ENGLISH_CARDS.ru, href: '/ru/today/' };
    expect(toolsTodayFailures([local], toolsFor('ru'), FIVE)).toEqual(['leads to /ru/today/, though the record publishes no ru Today']);
    const unmarked = { href: '/ru/today/', hreflang: null, title: null, ariaLabel: null, text: 'Сегодня' };
    expect(toolsTodayFailures([unmarked], toolsFor('ru'), FIVE)).toEqual([
      'leads to /ru/today/, though the record publishes no ru Today', 'the English card is not marked as English',
      'the English card has no title naming the language', 'the English card has no visible English cue',
    ]);
  });

  it('rejects an English cue or marking left on a local card, a missing card and a second card', () => {
    const cued = { ...LOCAL_CARDS.it, text: 'Oggi (in inglese)Il cielo di oggi, letto per ognuno dei dodici segni solari.' };
    expect(toolsTodayFailures([cued], toolsFor('it'), FIVE)).toEqual(['the local card carries the English cue']);
    const labelled = { ...LOCAL_CARDS.es, ariaLabel: 'Hoy. Contenido por ahora en inglés' };
    expect(toolsTodayFailures([labelled], toolsFor('es'), FIVE)).toEqual(['the local card carries the English cue']);
    const marked = { ...LOCAL_CARDS.pt, hreflang: 'en', title: 'Conteúdo por enquanto em inglês' };
    expect(toolsTodayFailures([marked], toolsFor('pt'), FIVE)).toEqual(['the local card is marked as English', 'the local card carries a title']);
    expect(toolsTodayFailures([], toolsFor('fr'), FIVE)).toEqual(['expected one Today card, found 0']);
    expect(toolsTodayFailures([LOCAL_CARDS.fr, ENGLISH_CARDS.fr], toolsFor('fr'), FIVE)).toEqual(['expected one Today card, found 2']);
  });

  it('names a released Today it has no words for', () => {
    expect(toolsTodayFailures([ENGLISH_CARDS.ru], toolsFor('ru'), [...FIVE, 'ru']))
      .toEqual(['the record publishes Today in ru, and this drive has no words for its card']);
  });
});

describe('the drive follows the site record of published languages', () => {
  const routes = DAILY_ROUTES.map(([, route]) => route);

  // Every translated Tools page the record publishes is walked, with an English
  // cue for each and a promise for each language that publishes Today.
  it('has words for every Tools page’s Today card the record asks for', () => {
    const tools = availableLocalesForPath('/tools/').filter((code) => code !== 'en');
    expect(TOOLS.map((entry) => entry.code).sort()).toEqual([...tools].sort());
    const today = availableLocalesForPath('/today/');
    for (const entry of TOOLS) {
      expect(entry, entry.code).toMatchObject({ title: expect.any(String), cue: expect.any(String) });
      if (today.includes(entry.code)) expect(entry.promise, entry.code).toEqual(expect.any(String));
    }
  });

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

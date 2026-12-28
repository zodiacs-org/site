import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import eclipses from '../data/eclipses.json';
import program from '../data/horoscope-program.json';
import ingresses from '../data/ingresses.json';
import sky from '../data/sky.json';
import { nasaIngressAt, nasaStationAt } from './nasa-instants';
import { REPLACED_YEAR_ART_CARDS, SIGN_PAINTING_ART_CARDS, horoscopeArtCard, horoscopeArtCardCopy } from './og-art-cards.mjs';
import { SIGNS } from './signs';
import {
  YEAR_MOMENTS_2027,
  YEAR_MOMENT_ART_CARDS,
  YEAR_MOMENT_CORNERS,
  yearMomentArtCard,
  yearMomentAt,
  yearMomentCardAlt,
  yearMomentCardCopy,
} from './year-moment-2027.mjs';

const DASHES = /[‒-―−]/u;
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));
const indexOf = (slug: string) => SIGNS.findIndex((sign) => sign.slug === slug);
/** The whole-sign house of `target` counted from `sign`, 1 to 12. */
const houseFrom = (sign: string, target: string) => ((indexOf(target) - indexOf(sign) + 12) % 12) + 1;

interface Event { kind: 'eclipse' | 'jupiter' | 'saturn'; total?: boolean; sign: string; at: string }

/** The year's solar eclipses, Jupiter's new sign and Saturn's turn forward, from the site's data, on NASA's instants where it has them. */
function yearEvents(): Event[] {
  const in2027 = (at: string) => at.startsWith('2027-');
  const signAt = (planet: string, at: string) => ingresses.windows.find((w) => w.planet === planet && w.from <= at && at < w.to)!.sign;
  return [
    ...eclipses.eclipses.filter((e) => e.type === 'solar' && in2027(e.peak))
      .map((e): Event => ({ kind: 'eclipse', total: e.kind === 'total', sign: e.sign, at: e.peak })),
    ...ingresses.windows.filter((w) => w.planet === 'Jupiter' && in2027(w.from))
      .map((w): Event => ({ kind: 'jupiter', sign: w.sign, at: nasaIngressAt('Jupiter', w.from)! })),
    ...sky.retrogrades.filter((r) => r.planet === 'Saturn' && in2027(r.to))
      .map((r): Event => ({ kind: 'saturn', sign: signAt('Saturn', r.to), at: nasaStationAt('Saturn', r.to)! })),
  ];
}

/** The rule in words at the top of year-moment-2027.mjs, applied to the data. */
function biggestFor(slug: string) {
  const rank = (event: Event) => [
    ['eclipse', 'jupiter', 'saturn'].indexOf(event.kind),
    event.sign === slug ? 0 : 1,
    event.total ? 0 : 1,
  ];
  const [first] = yearEvents()
    .filter((event) => [1, 4, 7, 10].includes(houseFrom(slug, event.sign)))
    .sort((a, b) => rank(a).map((value, i) => value - rank(b)[i]).find((difference) => difference !== 0) ?? 0);
  return first;
}

describe('each sign\'s biggest moment of 2027', () => {
  it('has the year\'s two solar eclipses, one new sign for Jupiter and one turn forward for Saturn to choose from', () => {
    expect(yearEvents().map((event) => `${event.kind} ${event.sign} ${event.at.slice(0, 16)}`)).toEqual([
      'eclipse aquarius 2027-02-06T15:59',
      'eclipse leo 2027-08-02T10:06',
      'jupiter virgo 2027-07-26T04:49',
      'saturn aries 2027-12-24T02:46',
    ]);
    // No lunar eclipse of the year reaches the Earth's dark shadow, so none is counted.
    const lunar = eclipses.eclipses.filter((e) => e.type === 'lunar' && e.peak.startsWith('2027-'));
    expect(lunar.map((e) => e.kind)).toEqual(['penumbral', 'penumbral', 'penumbral']);
  });

  it('is the one the rule picks, to its UTC minute, in its house', () => {
    expect(Object.keys(YEAR_MOMENTS_2027)).toEqual(SIGNS.map((sign) => sign.slug));
    for (const sign of SIGNS) {
      const event = biggestFor(sign.slug);
      const moment = YEAR_MOMENTS_2027[sign.slug];
      expect({ kind: moment.kind, at: moment.at, house: moment.house }, sign.slug)
        .toEqual({ kind: event.kind, at: `${event.at.slice(0, 16)}Z`, house: houseFrom(sign.slug, event.sign) });
    }
  });

  it('is named by a sentence the sky and the sign bear out', () => {
    for (const sign of SIGNS) {
      const event = biggestFor(sign.slug);
      const { line } = YEAR_MOMENTS_2027[sign.slug];
      const place = SIGNS[indexOf(event.sign)].name;
      expect(line, sign.slug).toContain(event.sign !== sign.slug ? place : line.includes('returns to your sign') ? 'your sign' : 'your own sign');
      if (event.kind === 'eclipse') expect(line, sign.slug).toMatch(event.total ? /^A total solar eclipse in / : /^A ring of fire solar eclipse in /);
      if (event.kind === 'jupiter') expect(line, sign.slug).toMatch(/^Jupiter.*(?: enters | returns to )/);
      if (event.kind === 'saturn') expect(line, sign.slug).toMatch(/^Saturn.* turns forward in /);
      expect(line.includes('your ruling planet'), sign.slug).toBe(event.kind === sign.ruler.toLowerCase());
    }
    // Virgo's "for the first time since 2016": Jupiter's stay before this one ended that year.
    const stays = ingresses.windows.filter((w) => w.planet === 'Jupiter' && w.sign === 'virgo' && w.from < '2027-07-27');
    expect(stays.at(-2)?.to.slice(0, 4)).toBe('2016');
    expect(YEAR_MOMENTS_2027.virgo.line).toContain('since 2016');
  });

  it('is a date the page under the card names too', () => {
    for (const sign of SIGNS) {
      const { date } = yearMomentCardCopy(sign.slug);
      const year = program.signs.find((entry) => entry.sign === sign.slug)!.readings['yearly-2027'];
      expect(year.passages.map((passage) => passage.text).join(' '), sign.slug).toContain(date);
    }
  });
});

describe('the 2027 horoscope cards', () => {
  it('say the sign, the date, the event and where it lands, with no dashes', () => {
    expect(yearMomentCardCopy('leo')).toEqual({
      kicker: 'Biggest moment of 2027',
      name: 'Leo',
      date: 'August 2',
      line: 'A total solar eclipse in your own sign.',
      sub: YEAR_MOMENT_CORNERS[1],
    });
    expect(yearMomentCardAlt('leo')).toBe('Leo, biggest moment of 2027: August 2 UTC. A total solar eclipse in your own sign. It lands on you: who you are and what you start.');
    const words = SIGNS.map((sign) => yearMomentCardAlt(sign.slug));
    expect(new Set(words).size).toBe(12);
    for (const alt of words) expect(alt).not.toMatch(DASHES);
    expect(() => yearMomentCardCopy('ophiuchus')).toThrow(/unknown sign/u);
    expect(() => yearMomentCardCopy('constructor')).toThrow(/unknown sign/u);
  });

  it('are what the 2027 pages share, in a folder of their own, described in words', () => {
    expect(YEAR_MOMENT_ART_CARDS).toEqual(SIGNS.map((sign) => `/assets/og/v12/horoscope/${sign.slug}-2027.jpg`));
    for (const sign of SIGNS) {
      expect(horoscopeArtCard(sign.slug, 'year')).toBe(yearMomentArtCard(sign.slug));
      expect(horoscopeArtCardCopy(sign.slug, 'year')).toEqual(yearMomentCardCopy(sign.slug));
      expect(read(`public${yearMomentArtCard(sign.slug)}`).subarray(0, 2).toString('hex'), sign.slug).toBe('ffd8');
    }
    expect(read('src/components/HoroscopeProgramPage.astro').toString()).toContain("imageAlt={surface === 'year' ? yearMomentCardAlt(sign.slug) : `");
  });

  it('say what the top of the 2027 page says, and no other horoscope opens on it', () => {
    const page = read('src/components/HoroscopeProgramPage.astro').toString();
    expect(page.match(/<HoroscopeYearMoment\b/gu)).toHaveLength(1);
    expect(page).toMatch(/\{surface === 'year'\s+\? <HoroscopeYearMoment sign=\{sign\.slug\} \/>/u);
    expect(page).toContain("data-year-moment={surface === 'year' ? true : undefined}");
    const block = read('src/components/HoroscopeYearMoment.astro').toString();
    expect(block).toContain('const copy = yearMomentCardCopy(sign);');
    for (const word of ['kicker', 'date', 'line', 'sub']) expect(block, word).toContain(`{copy.${word}}`);
    expect(block).toContain("{at.slice(11, 16)} UTC");
    for (const sign of SIGNS) expect(yearMomentAt(sign.slug), sign.slug).toMatch(/^2027-\d\d-\d\dT\d\d:\d\dZ$/u);
    expect(() => yearMomentAt('ophiuchus')).toThrow(/unknown sign/u);
  });

  it('leave the cards they replaced published byte for byte, and undrawn', () => {
    expect(REPLACED_YEAR_ART_CARDS).toEqual(SIGNS.map((sign) => `/assets/og/v10/horoscope/${sign.slug}-2027.jpg`));
    const hash = createHash('sha256');
    for (const path of REPLACED_YEAR_ART_CARDS) {
      expect(SIGN_PAINTING_ART_CARDS).toContain(path);
      hash.update(path).update(read(`public${path}`));
    }
    expect(hash.digest('hex')).toBe('51f9bdf50404726e3a99fd4b1aad8c5057c25fd0380e8152603c00fc98baf185');
    // The run that draws the v10 folder draws only what a page still uses.
    const drawn = SIGNS.flatMap((sign) => ['today', 'year'].map((surface) => horoscopeArtCard(sign.slug, surface)));
    expect(drawn.filter((path) => (REPLACED_YEAR_ART_CARDS as readonly string[]).includes(path))).toEqual([]);
    expect(read('scripts/build-og-void.mjs').toString()).toContain('SIGN_PAINTING_ART_CARDS.length - REPLACED_YEAR_ART_CARDS.length');
  });
});

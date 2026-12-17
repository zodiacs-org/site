import { describe, expect, it } from 'vitest';
import programData from '../data/horoscope-program.json';
import { solarHouse } from './daily';
import { pageReadingFromProgram } from './horoscope-page-data';
import type { HoroscopeProgram } from './horoscope-program';
import { READING_CONFIDENCE_NOTE } from './reading-confidence-note';
import { SIGNS } from './signs';
import { SUN_SIGN_READING_CONFIDENCE_LABEL } from './sun-sign-reading-confidence';
import {
  HUB_2027_COPY,
  YEAR_2027_FOCUS_SIGNS,
  YEAR_2027_PAGES_UPDATED,
  YEAR_2027_READING_CONFIDENCE_NOTE,
  eclipses2027,
  hubSkyRows2027,
  jupiter2027,
  marsBridge2027,
  marsBridgeSkyRows2027,
  marsLoop2027,
  risingFirstCopy,
  slowPlanets2027,
  yearEmphasis2027,
} from './horoscope-year-2027';

const program = programData as HoroscopeProgram;
const MINUTE = 60_000;
const near = (at: string, expected: string) => Math.abs(Date.parse(at) - Date.parse(expected)) <= 2 * MINUTE;

// The two areas the Mars loop moves between for each sign: its Virgo house, then its Leo house.
const MARS_AREAS: Record<string, [string, string]> = {
  aries: ['routines and workload', 'creativity, pleasure, and romance'],
  taurus: ['creativity, pleasure, and romance', 'home and family'],
  gemini: ['home and family', 'messages and learning'],
  cancer: ['messages and learning', 'money and self-worth'],
  leo: ['money and self-worth', 'identity and first moves'],
  virgo: ['identity and first moves', 'rest and closure'],
  libra: ['rest and closure', 'friends and future plans'],
  scorpio: ['friends and future plans', 'career and visibility'],
  sagittarius: ['career and visibility', 'study and wider horizons'],
  capricorn: ['study and wider horizons', 'shared commitments and intimacy'],
  aquarius: ['shared commitments and intimacy', 'partnerships and agreements'],
  pisces: ['partnerships and agreements', 'routines and workload'],
};

const bridge = (name: string, [virgo, leo]: [string, string]) => 'Mars does not spend the whole retrograde in Virgo. '
  + 'It backs into Leo on February 21 while still retrograde, turns direct there on April 1, and returns to Virgo on May 14. '
  + `For ${name}, the Mars story moves between ${virgo} (Virgo) and ${leo} (Leo) until Mars leaves Virgo for Libra on July 15.`;

const EMPHASIS: Record<string, string> = {
  aries: 'Work and health, romance and creativity, friends and community.',
  taurus: 'Romance and creativity, home and family, career and reputation.',
  gemini: 'Home and family, messages and learning, travel and study.',
  cancer: 'Messages and learning, money and values, shared resources and trust.',
  leo: 'Money and values, self and identity, partners and agreements.',
  virgo: 'Self and identity, rest and privacy, work and health.',
  libra: 'Rest and privacy, friends and community, romance and creativity.',
  scorpio: 'Friends and community, career and reputation, home and family.',
  sagittarius: 'Career and reputation, travel and study, messages and learning.',
  capricorn: 'Travel and study, shared resources and trust, money and values.',
  aquarius: 'Shared resources and trust, partners and agreements, self and identity.',
  pisces: 'Partners and agreements, work and health, rest and privacy.',
};

describe('Mars’s 2027 loop', () => {
  it('runs Virgo, Leo, Leo, Virgo, Libra on the expected UTC days and minutes', () => {
    const loop = marsLoop2027();
    const events = [loop.retrograde, loop.intoLeo, loop.direct, loop.backToVirgo, loop.intoLibra];
    expect(events.map((event) => event.sign)).toEqual(['virgo', 'leo', 'leo', 'virgo', 'libra']);
    expect(events.map((event) => event.at.slice(0, 10))).toEqual(['2027-01-10', '2027-02-21', '2027-04-01', '2027-05-14', '2027-07-15']);
    const expected = ['2027-01-10T12:59:00Z', '2027-02-21T14:13:00Z', '2027-04-01T14:08:00Z', '2027-05-14T14:47:00Z', '2027-07-15T05:40:00Z'];
    events.forEach((event, index) => expect(near(event.at, expected[index]), `${event.sign} ${event.at}`).toBe(true));
    // Mars is still retrograde when it backs into Leo.
    expect(loop.intoLeo.at > loop.retrograde.at && loop.intoLeo.at < loop.direct.at).toBe(true);
  });

  it('writes the same note for every sign but its name and the two areas', () => {
    for (const sign of SIGNS) {
      const note = marsBridge2027(sign.slug);
      expect(note, sign.slug).toBe(bridge(sign.name, MARS_AREAS[sign.slug]));
      for (const day of ['February 21', 'April 1', 'May 14', 'July 15']) expect(note).toContain(day);
    }
    expect(marsBridge2027('aries')).toBe('Mars does not spend the whole retrograde in Virgo. It backs into Leo on February 21 while still retrograde, turns direct there on April 1, and returns to Virgo on May 14. For Aries, the Mars story moves between routines and workload (Virgo) and creativity, pleasure, and romance (Leo) until Mars leaves Virgo for Libra on July 15.');
    expect(marsBridge2027('libra')).toBe('Mars does not spend the whole retrograde in Virgo. It backs into Leo on February 21 while still retrograde, turns direct there on April 1, and returns to Virgo on May 14. For Libra, the Mars story moves between rest and closure (Virgo) and friends and future plans (Leo) until Mars leaves Virgo for Libra on July 15.');
  });

  it('folds the move back into Leo into the retrograde station row and the return to Virgo into the direct one', () => {
    const loop = marsLoop2027();
    const station = (id: string, sign: string, at: string, detail: string) => ({
      id, body: 'Mars', sign, title: `Mars in ${sign}`, detail, house: 6, value: 'Jan 1', date: 'Jan 1', at,
    });
    const mercury = { id: 'mercury', body: 'Mercury', sign: 'gemini', title: 'Mercury in Gemini', detail: 'Stations direct', house: 3, value: 'Jul 4', date: 'Jul 4', at: '2027-07-04T19:39:23.000Z' };
    const sky = [
      station('rx', 'virgo', loop.retrograde.at, 'Stations retrograde'),
      station('d', 'leo', loop.direct.at, 'Stations direct'),
      mercury,
    ];
    const rows = marsBridgeSkyRows2027(sky);
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.then)).toEqual([
      'Then backs into Leo, still retrograde, Feb 21, 14:13 UTC',
      'Then returns to Virgo May 14, 14:47 UTC',
      undefined,
    ]);
    // Everything else about a station row stays, and any other row comes back as it was.
    rows.forEach((row, index) => expect({ ...row, then: undefined }).toEqual({ ...sky[index], then: undefined }));
    expect(rows[2]).toBe(mercury);
    // Only Mars at a station's own instant.
    expect(marsBridgeSkyRows2027([{ ...mercury, at: loop.retrograde.at }, station('x', 'virgo', loop.intoLeo.at, 'Enters Leo')]).every((row) => row.then === undefined)).toBe(true);
  });

  it('keeps every English 2027 page to four sky rows that still date both of Mars’s sign changes', () => {
    const loop = marsLoop2027();
    for (const { sign } of program.signs) {
      const sky = pageReadingFromProgram(program, sign, 'year').sky ?? [];
      const rows = marsBridgeSkyRows2027(sky);
      expect(rows.length, sign).toBeGreaterThanOrEqual(1);
      expect(rows.length, sign).toBeLessThanOrEqual(4);
      expect(rows.map((row) => [row.title, row.value]), sign).toEqual([
        ['Mars in Virgo', 'Jan 10'],
        ['Mars in Leo', 'Apr 1'],
        ['Mercury in Gemini', 'Jul 4'],
        ['Mercury in Scorpio', 'Oct 7'],
      ]);
      // Each Mars row keeps its station's instant, sign and house; the sign change only follows it.
      const [retrograde, direct, ...mercury] = rows;
      expect([retrograde.at, direct.at], sign).toEqual([loop.retrograde.at, loop.direct.at]);
      expect([retrograde.house, direct.house], sign).toEqual([solarHouse('virgo', sign), solarHouse('leo', sign)]);
      expect(retrograde.detail, sign).toBe('Stations retrograde Jan 10, 12:59 UTC');
      expect(retrograde.then, sign).toBe('Then backs into Leo, still retrograde, Feb 21, 14:13 UTC');
      expect(direct.detail, sign).toBe('Stations direct Apr 1, 14:08 UTC');
      expect(direct.then, sign).toBe('Then returns to Virgo May 14, 14:47 UTC');
      expect(mercury.map((row) => row.then), sign).toEqual([undefined, undefined]);
      const text = rows.flatMap((row) => [row.detail, row.then ?? '']).join(' ');
      for (const day of ['Feb 21', 'May 14']) expect(text, sign).toContain(day);
    }
  });
});

describe('the rest of the 2027 sky', () => {
  it('has five eclipses in order, the July penumbral one too slight to see', () => {
    const eclipses = eclipses2027();
    expect(eclipses.map((eclipse) => eclipse.at.slice(0, 10))).toEqual(['2027-02-06', '2027-02-20', '2027-07-18', '2027-08-02', '2027-08-17']);
    expect(eclipses.map((eclipse) => eclipse.kind)).toEqual(['annular', 'penumbral', 'penumbral', 'total', 'penumbral']);
    expect(eclipses.map((eclipse) => eclipse.sign)).toEqual(['aquarius', 'virgo', 'capricorn', 'leo', 'aquarius']);
    expect(eclipses.map((eclipse) => eclipse.faint)).toEqual([false, false, true, false, false]);
    expect(eclipses.map((eclipse) => eclipse.label)).toEqual([
      'Annular solar eclipse in Aquarius',
      'Penumbral lunar eclipse in Virgo',
      'Penumbral lunar eclipse in Capricorn',
      'Total solar eclipse in Leo',
      'Penumbral lunar eclipse in Aquarius',
    ]);
  });

  it('has Jupiter turn direct in Leo and enter Virgo, linked to its event page', () => {
    const jupiter = jupiter2027();
    expect(jupiter.direct.sign).toBe('leo');
    expect(near(jupiter.direct.at, '2027-04-13T02:11:00Z'), jupiter.direct.at).toBe(true);
    expect(jupiter.intoVirgo.sign).toBe('virgo');
    expect(near(jupiter.intoVirgo.at, '2027-07-26T04:49:00Z'), jupiter.intoVirgo.at).toBe(true);
    expect(jupiter.intoVirgo.path).toBe('/events/jupiter-enters-virgo-2027-07-26/');
  });

  it('keeps Venus direct all year and each slow planet in one sign', () => {
    expect(slowPlanets2027()).toEqual({
      venusRetrograde: false,
      stays: [
        { planet: 'Saturn', sign: 'aries' },
        { planet: 'Uranus', sign: 'gemini' },
        { planet: 'Neptune', sign: 'aries' },
        { planet: 'Pluto', sign: 'aquarius' },
      ],
    });
  });

  it('prints the hub’s dated lines from the data', () => {
    const rows = hubSkyRows2027();
    expect(rows.mars.map((row) => [row.day, row.text])).toEqual([
      ['January 10', 'Mars stations retrograde in Virgo'],
      ['February 21', 'Mars backs into Leo, still retrograde'],
      ['April 1', 'Mars stations direct in Leo'],
      ['May 14', 'Mars returns to Virgo'],
      ['July 15', 'Mars leaves Virgo for Libra'],
    ]);
    expect(rows.eclipses.map((row) => [row.day, row.text])).toEqual([
      ['February 6', 'Annular solar eclipse in Aquarius'],
      ['February 20', 'Penumbral lunar eclipse in Virgo'],
      ['July 18', 'Penumbral lunar eclipse in Capricorn, so slight that no eye or camera will see it'],
      ['August 2', 'Total solar eclipse in Leo'],
      ['August 17', 'Penumbral lunar eclipse in Aquarius'],
    ]);
    expect(rows.jupiter.map((row) => [row.day, row.text])).toEqual([
      ['April 13', 'Jupiter stations direct in Leo'],
      ['July 26', 'Jupiter enters Virgo'],
    ]);
  });

  it('names focus signs that each hold a Mars station, Jupiter’s ingress or an eclipse', () => {
    const loop = marsLoop2027();
    const hosts = new Set([
      loop.retrograde.sign,
      loop.direct.sign,
      jupiter2027().intoVirgo.sign,
      ...eclipses2027().map((eclipse) => eclipse.sign),
    ]);
    for (const focus of YEAR_2027_FOCUS_SIGNS) expect(hosts.has(focus), focus).toBe(true);
  });

  it('sums up each sign’s year in its houses of Virgo, Leo and Aquarius', () => {
    for (const sign of SIGNS) expect(yearEmphasis2027(sign.slug).line, sign.slug).toBe(EMPHASIS[sign.slug]);
    expect(yearEmphasis2027('aries').houses).toEqual([6, 5, 11]);
    expect(HUB_2027_COPY.signsLede).toContain('the houses of Virgo, Leo and Aquarius, counted from the sign');
  });
});

describe('the rising sign guidance', () => {
  it('reads as written for Aries', () => {
    const copy = risingFirstCopy('Aries');
    expect(copy.lead).toBe('If Aries is your rising sign, start here. This reading counts the twelve houses from Aries, the way whole sign houses count from a rising sign, so it lines the year up with your own chart. If Aries is your Sun sign, read it as a second view, after the page for your rising sign.');
    expect(copy.faqCover).toBe('A year-ahead horoscope is a broad map of the year’s major cycles, read through the houses counted from one sign. Read it for your rising sign first, then for your Sun sign. A birth chart with a birth time adds the exact degrees and the rest of your planets.');
    expect(copy.faqAnswer).toBe('No. If you know your rising sign, start with that sign’s page: this reading counts the houses from the sign it is written for, so your rising sign lines the year up with your own chart. Then read your Sun sign as a second view. Not sure of your rising sign? The free rising sign tool finds it from your birth date, time and place.');
    expect(copy.foot).toBe('Written for Aries rising first and for Aries as a Sun sign second, with the houses counted from Aries.');
    expect(copy.ctaLede).toBe('This reading counts the wheel from Aries. With Aries rising, those are the whole sign houses of your own chart. Your birth chart adds the exact degrees, your Moon and every other planet.');
    expect(copy.ctaKicker).toBe('Beyond one sign');
    expect(copy.faqLinkLabel).toBe('Find your rising sign');
    expect(copy.hubLinkLabel).toBe('All twelve 2027 horoscopes');
  });

  it('dates the twelve 2027 pages and the hub to the day they changed', () => {
    expect(YEAR_2027_PAGES_UPDATED).toBe('2026-12-17');
  });
});

describe('the 2027 reading confidence note', () => {
  it('reads 40% as one sign alone, rising or Sun, with no personal birth details', () => {
    expect(YEAR_2027_READING_CONFIDENCE_NOTE).toBe('Reading confidence says how much birth detail the reading used: 40% for one sign alone (whether you read it for your rising sign or your Sun sign, with no personal birth details), 55% for a date alone, 70% for a date, time and place. It is not the chance that anything happens.');
    expect(YEAR_2027_READING_CONFIDENCE_NOTE).not.toContain('Sun sign alone');
  });

  it('keeps the site’s scale and changes only how the 40% step is worded', () => {
    expect(SUN_SIGN_READING_CONFIDENCE_LABEL).toBe('Reading confidence 40%');
    const step = '40% for one sign alone (whether you read it for your rising sign or your Sun sign, with no personal birth details)';
    expect(YEAR_2027_READING_CONFIDENCE_NOTE.replace(step, '40% for a Sun sign alone')).toBe(READING_CONFIDENCE_NOTE);
  });
});

describe('every word this module prints', () => {
  it('has no dashes and none of the banned vocabulary', () => {
    const rows = hubSkyRows2027();
    const strings = [
      YEAR_2027_READING_CONFIDENCE_NOTE,
      ...Object.values(HUB_2027_COPY),
      ...[...rows.mars, ...rows.eclipses, ...rows.jupiter].flatMap((row) => [row.day, row.text]),
      ...SIGNS.flatMap((sign) => [
        marsBridge2027(sign.slug),
        ...marsBridgeSkyRows2027(pageReadingFromProgram(program, sign.slug as never, 'year').sky ?? []).map((row) => row.then ?? ''),
        yearEmphasis2027(sign.slug).line,
        ...Object.values(risingFirstCopy(sign.name)),
      ]),
    ];
    expect(strings.length).toBeGreaterThan(100);
    for (const value of strings) {
      expect(value, value).not.toMatch(/[\u2013\u2014]/u);
      expect(value, value).not.toMatch(/\b(tokens?|markets?|crypto|coins?|wallets?|trading)\b/iu);
    }
  });
});

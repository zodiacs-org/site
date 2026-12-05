import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPersonalSkyWeather,
  buildSkyWeatherIcs,
  escapeIcsText,
  foldIcsLine,
  skyWeatherIcsFilename,
  type SkyWeatherDayInput,
} from './sky-weather';
import { natalPointsForChart, type TodayNatalPoint } from './contacts';
import { bodyLongitude } from '../engine/full';
import { skyWeatherSamples } from './sky-weather-samples';
import type { SavedChart } from '../profile/schema';

const NATAL: TodayNatalPoint[] = [
  { body: 'Sun', lon: 100 },
  { body: 'Moon', lon: 245 },
  { body: 'Ascendant', lon: 317 },
];
const NOW = new Date('2026-12-04T01:02:03.456Z');
const DASHES = /[\u2013\u2014]/u;

const window5 = (dates: string[], bodies: SkyWeatherDayInput['bodies'][] = []) =>
  dates.map((date, index) => ({ date, bodies: bodies[index] ?? [{ body: 'Mars', lon: 117 }] }));

/** The logical lines of an iCalendar file: physical lines unfolded. */
const logicalLines = (ics: string) => ics.replace(/\r\n /gu, '').split('\r\n');
const property = (ics: string, name: string) => logicalLines(ics).filter((line) => line.startsWith(`${name}:`) || line.startsWith(`${name};`));

describe('five-day outlook levels', () => {
  const sweep = (body: string, lons: number[]) => lons.map((lon) => [{ body, lon }]);
  const DATES = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];

  it('peaks only on the day a planet is exact on the chart, and is active while it is in orb', () => {
    // Venus at 1.2° a day crosses the Sun at 100° on the third day.
    const weather = buildPersonalSkyWeather(NATAL, window5(DATES, sweep('Venus', [97.6, 98.8, 100, 101.2, 102.4])));
    expect(weather.days.map((day) => day.level)).toEqual(['active', 'active', 'peak', 'active', 'active']);
    expect(weather.days.map((day) => day.label)).toEqual(['Active', 'Active', 'Peak', 'Active', 'Active']);
    expect(weather.days[2]).toMatchObject({ headline: 'Venus sits on your sense of self', receipt: 'Venus conjunction natal Sun · 0.0° from exact' });
    expect(weather.peakDay?.date).toBe('2026-12-05');
  });

  it('assigns a slow crossing to its UTC day', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(DATES, sweep('Saturn', [99.95, 99.98, 100.01, 100.04, 100.07])));
    expect(weather.days.map((day) => day.level)).toEqual(['active', 'active', 'peak', 'active', 'active']);
  });

  it('keeps Mercury active as it stations 0.01° short of the Sun', () => {
    const dates = DATES.slice(0, 3);
    const snapshots = window5(dates, sweep('Mercury', [100.21, 100.01, 100.21]));
    const weather = buildPersonalSkyWeather(NATAL, snapshots);
    expect(weather.days.map(day => day.level)).toEqual(['active', 'active', 'active']);
    expect(weather.days[1].receipt).toBe('Mercury conjunction natal Sun · <0.05° from exact');
    expect(weather.peakDay).toBeNull();

    // The page supplies measured midnight positions on either side of the station.
    const midnights = Object.fromEntries(DATES.slice(0, 4).map((day, index) => [day, { Mercury: [100.46, 100.06, 100.06, 100.46][index] }]));
    expect(buildPersonalSkyWeather(NATAL, snapshots, { midnights }).peakDay).toBeNull();
  });

  it.each([
    ['2026-11-13', 215.035, 'peak'],
    ['2026-11-13', 215.033490, 'peak'], // Crossed at the afternoon minimum, already past it by 16:00 UTC.
    ['2026-11-13', 215.030, 'active'],
    ['2026-02-26', 352.565, 'peak'], // Crossed twice around the morning maximum.
  ] as const)('classifies Mercury on %s against the natal Sun at %s° as %s', (date, lon, level) => {
    const samples = skyWeatherSamples(date, 1, new Set(['Mercury']));
    const noon = bodyLongitude('Mercury', new Date(`${date}T12:00:00Z`));
    const days = window5([date], sweep('Mercury', [noon]));
    const weather = buildPersonalSkyWeather([{ body: 'Sun', lon }], days, samples);
    expect(weather.days[0]).toMatchObject({ level, lead: { transiting: 'Mercury', type: 'conjunction' } });
  });

  it('includes a touch at the morning station and assigns a first touch at closing midnight to tomorrow', () => {
    const dates = ['2026-02-26', '2026-02-27'];
    const samples = skyWeatherSamples(dates[0], dates.length, new Set(['Mercury']));
    const noons = dates.map(date => bodyLongitude('Mercury', new Date(`${date}T12:00:00Z`)));
    const days = window5(dates, sweep('Mercury', noons));
    for (const [lon, peak] of [
      [samples.stations[dates[0]].Mercury.lon, dates[0]],
      [samples.midnights[dates[1]].Mercury, dates[1]],
    ] as const) {
      const weather = buildPersonalSkyWeather([{ body: 'Sun', lon }], days, samples);
      expect(weather.days.filter(day => day.level === 'peak').map(day => day.date)).toEqual([peak]);
    }
  });

  it.each([
    [100.21, 100.01, 99.81], // retrograde conjunction
    [99.79, 99.99, 100.19], // direct conjunction
    [10.21, 10.01, 9.81],   // retrograde square on the other side of the Sun
  ])('detects the actual crossing on the middle UTC day (%s, %s, %s)', (...lons) => {
    const days = window5(DATES.slice(0, 3), sweep('Mercury', lons));
    const weather = buildPersonalSkyWeather(NATAL, days);
    expect(weather.days.map(day => day.level)).toEqual(['active', 'peak', 'active']);
    expect(weather.peakDay?.date).toBe(DATES[1]);
  });

  it('uses the measured midnight through Aries, assigning midnight itself to the new day', () => {
    const points = [{ body: 'Sun', lon: 0 }];
    const days = window5(DATES.slice(0, 2), sweep('Mercury', [359.8, 0.05]));
    for (const [midnight, peak] of [[359.99, 1], [0, 1], [0.01, 0]] as const) {
      const midnights = { [DATES[0]]: { Mercury: 359.65 }, [DATES[1]]: { Mercury: midnight }, [DATES[2]]: { Mercury: 0.1 } };
      const weather = buildPersonalSkyWeather(points, days, { midnights });
      expect(weather.days.filter(day => day.level === 'peak').map(day => day.date)).toEqual([DATES[peak]]);
    }
  });

  it('keeps a near miss at either end of the window active, even next to a gap', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5([DATES[0], DATES[2]], sweep('Mercury', [99.99, 100.01])));
    expect(weather.peakDay).toBeNull();
  });

  it('uses the slower exact contact for both the day and window headline even when Mercury is closer at noon', () => {
    const days = window5(DATES.slice(0, 3), [
      [{ body: 'Mercury', lon: 99.8 }, { body: 'Saturn', lon: 99.97 }],
      [{ body: 'Mercury', lon: 100 }, { body: 'Saturn', lon: 100.01 }],
      [{ body: 'Mercury', lon: 100.2 }, { body: 'Saturn', lon: 100.05 }],
    ]);
    const weather = buildPersonalSkyWeather(NATAL, days);
    expect(weather.days[1].lead?.transiting).toBe('Saturn');
    expect(weather.peakDay?.headline).toBe('Saturn sits on your sense of self');
  });

  it('never lets the Moon make a peak, and leads with a planet when one is in orb', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-03', '2026-12-04'], [
      [{ body: 'Moon', lon: 100.1 }],
      [{ body: 'Moon', lon: 113.2 }, { body: 'Saturn', lon: 102.5 }],
    ]));
    expect(weather.days[0]).toMatchObject({ level: 'active', headline: 'Moon sits on your sense of self' });
    expect(weather.days[1]).toMatchObject({ level: 'active', headline: 'Saturn sits on your sense of self' });
    expect(weather.peakDay).toBeNull();
  });

  it('peaks on the Sun, Moon and angles only, and on the Moon only with a known birth time', () => {
    const natal = [...NATAL, { body: 'Mercury', lon: 150 }];
    const onMercury = buildPersonalSkyWeather(natal, window5(DATES.slice(0, 3), sweep('Venus', [148.8, 150, 151.2])));
    expect(onMercury.days.map((day) => day.level)).toEqual(['active', 'active', 'active']);
    const onMoon = window5(DATES.slice(0, 3), sweep('Venus', [243.8, 245, 246.2]));
    expect(buildPersonalSkyWeather(natal, onMoon).days[1].level).toBe('peak');
    expect(buildPersonalSkyWeather(natal, onMoon, { timeKnown: false }).days[1].level).toBe('active');
  });

  it('names the slower planet\'s exact day as the window\'s peak, the earlier of two equal ones', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(DATES, [
      [{ body: 'Sun', lon: 99 }, { body: 'Saturn', lon: 316.91 }],
      [{ body: 'Sun', lon: 100 }, { body: 'Saturn', lon: 316.94 }],
      [{ body: 'Sun', lon: 101 }, { body: 'Saturn', lon: 316.97 }],
      [{ body: 'Sun', lon: 102 }, { body: 'Saturn', lon: 317 }],
      [{ body: 'Sun', lon: 103 }, { body: 'Saturn', lon: 317.03 }],
    ]));
    expect(weather.days.map((day) => day.level)).toEqual(['active', 'peak', 'active', 'peak', 'active']);
    expect(weather.peakDay?.date).toBe('2026-12-06');
    expect(weather.peakDay?.headline).toBe('Saturn sits on your natal Ascendant');

    const twice = buildPersonalSkyWeather([{ body: 'Sun', lon: 100 }, { body: 'Ascendant', lon: 102.4 }],
      window5(DATES, sweep('Venus', [98.8, 100, 101.2, 102.4, 103.6])));
    expect(twice.days.map((day) => day.level)).toEqual(['active', 'peak', 'active', 'peak', 'active']);
    expect(twice.peakDay?.date).toBe('2026-12-04');
  });

  it('requires a sample at the target or a crossing between consecutive samples', () => {
    const gap = buildPersonalSkyWeather(NATAL, [
      { date: '2026-12-03', bodies: [{ body: 'Venus', lon: 97.6 }] },
      { date: '2026-12-05', bodies: [{ body: 'Venus', lon: 100 }] },
      { date: '2026-12-06', bodies: [{ body: 'Venus', lon: 101.2 }] },
    ]);
    expect(gap.days.map((day) => day.level)).toEqual(['active', 'peak', 'active']);
    expect(buildPersonalSkyWeather(NATAL, window5(['2026-12-03'], [[{ body: 'Sun', lon: 100.4 }]])).days[0].level).toBe('active');
    expect(buildPersonalSkyWeather(NATAL, window5(['2026-12-03'], [[{ body: 'Sun', lon: 100.6 }]])).days[0].level).toBe('active');
  });

  it('says a quiet window plainly, with no peak', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-03', '2026-12-04']));
    expect(weather.peakDay).toBeNull();
    expect(weather.days.every((day) => day.level === 'quiet' && day.lead === null)).toBe(true);
    expect(weather.days[0]).toMatchObject({
      headline: 'A quiet day for your chart',
      receipt: 'No major contact within 3° of exact',
    });
  });

  it('names the angles and every aspect the way the reading does', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-03', '2026-12-04', '2026-12-05'], [
      [{ body: 'Saturn', lon: 47.4 }], // square the Ascendant at 317
      [{ body: 'Mars', lon: 160.6 }], // sextile the Sun
      [{ body: 'Pluto', lon: 65.2, retrograde: true }], // opposition the Moon at 245
    ]));
    expect(weather.days.map((day) => day.headline)).toEqual([
      'Saturn pushes against your natal Ascendant',
      'Mars opens a door for your sense of self',
      'Pluto stands opposite your emotional life',
    ]);
    expect(weather.days[0].receipt).toBe('Saturn square natal ASC · 0.4° from exact');
    expect(weather.days[2].receipt).toBe('Pluto Rx opposition natal Moon · 0.2° from exact');
  });

  it('ignores positions that are not numbers', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-03'], [[
      { body: 'Venus', lon: Number.NaN },
      { body: 'Mars', lon: Number.POSITIVE_INFINITY },
    ]]));
    expect(weather.days[0].level).toBe('quiet');
  });
});

describe('five-day outlook dates', () => {
  it('labels days across the turn of the year', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']));
    expect(weather.days.map((day) => [day.weekday, day.dayOfMonth, day.shortDate])).toEqual([
      ['Wed', 30, 'Dec 30'], ['Thu', 31, 'Dec 31'], ['Fri', 1, 'Jan 1'], ['Sat', 2, 'Jan 2'], ['Sun', 3, 'Jan 3'],
    ]);
    expect(weather.days[2]).toMatchObject({ weekdayLong: 'Friday', longDate: 'Friday, January 1' });
    expect(weather.days.map((day) => day.isEditionDay)).toEqual([true, false, false, false, false]);
  });

  it('keeps the leap day and refuses a day that does not exist', () => {
    const leap = buildPersonalSkyWeather(NATAL, window5(['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02']));
    expect(leap.days.map((day) => `${day.weekday} ${day.shortDate}`)).toEqual([
      'Sun Feb 27', 'Mon Feb 28', 'Tue Feb 29', 'Wed Mar 1', 'Thu Mar 2',
    ]);
    const common = buildPersonalSkyWeather(NATAL, window5(['2027-02-28', '2027-02-29', '2027-03-01']));
    expect(common.days.map((day) => day.date)).toEqual(['2027-02-28', '2027-03-01']);
  });

  it('drops malformed, repeated and earlier dates and reads the rest in calendar order', () => {
    const weather = buildPersonalSkyWeather(NATAL, [
      { date: '2026-12-03', bodies: [{ body: 'Venus', lon: 100.2 }] },
      { date: '2026-12-05', bodies: [] },
      { date: '2026-12-04', bodies: [] },
      { date: '2026-12-04', bodies: [{ body: 'Venus', lon: 100 }] },
      { date: '2026-12-02', bodies: [] },
      { date: '2026-12-6', bodies: [] },
      { date: '2026-13-01', bodies: [] },
      { date: '2026-12-07', bodies: null as never },
      null as never,
    ]);
    expect(weather.days.map((day) => day.date)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weather.days[1].level).toBe('quiet');
    expect(weather.days.filter((day) => day.isEditionDay).map((day) => day.date)).toEqual(['2026-12-03']);
    expect(buildPersonalSkyWeather(NATAL, [])).toEqual({ days: [], peakDay: null });
  });

  describe('in any time zone', () => {
    const zone = process.env.TZ;
    afterEach(() => {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
      vi.resetModules();
    });

    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'America/New_York', 'Europe/London'])('labels the UTC date in %s', async (tz) => {
      process.env.TZ = tz;
      vi.resetModules();
      const fresh = await import('./sky-weather');
      // The US leaves daylight saving on 1 November 2026.
      const weather = fresh.buildPersonalSkyWeather(NATAL, window5(['2026-10-31', '2026-11-01', '2026-11-02']));
      expect(weather.days.map((day) => `${day.weekday} ${day.shortDate}`)).toEqual(['Sat Oct 31', 'Sun Nov 1', 'Mon Nov 2']);
      const ics = fresh.buildSkyWeatherIcs(weather.days[1], NOW);
      expect(property(ics, 'DTSTART')).toEqual(['DTSTART;VALUE=DATE:20261101']);
      expect(property(ics, 'DTEND')).toEqual(['DTEND;VALUE=DATE:20261102']);
    });
  });
});

describe('calendar file', () => {
  const peak = () => buildPersonalSkyWeather(NATAL, window5(['2026-12-31'], [[{ body: 'Venus', lon: 100 }]])).days[0];

  it('writes an RFC 5545 all-day event with a 9:00 reminder that never shows the reader as busy', () => {
    const ics = buildSkyWeatherIcs(peak(), NOW);
    expect(logicalLines(ics)).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Zodiacs//Five-day sky//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:sky-20261231-venus-conjunction-sun@zodiacs.org',
      'DTSTAMP:20261204T010203Z',
      'DTSTART;VALUE=DATE:20261231',
      'DTEND;VALUE=DATE:20270101',
      'SUMMARY:Sky peak: Venus sits on your sense of self',
      'DESCRIPTION:Venus conjunction natal Sun\\, within 3° at noon UTC. This file holds no birth details. Your daily brief: https://zodiacs.org/today/',
      'URL:https://zodiacs.org/today/',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Sky peak: Venus sits on your sense of self',
      'TRIGGER:PT9H',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });

  it('ends every line with CRLF and folds every line to 75 octets', () => {
    const ics = buildSkyWeatherIcs(peak(), NOW);
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics).not.toMatch(/\r(?!\n)|(?<!\r)\n/u);
    const physical = ics.split('\r\n').slice(0, -1);
    for (const line of physical) expect(Buffer.byteLength(line, 'utf8'), line).toBeLessThanOrEqual(75);
    expect(physical.some((line) => line.startsWith(' '))).toBe(true);
  });

  it('folds by octets, never inside a character, and unfolds to the same line', () => {
    const line = `DESCRIPTION:${'Saturn 0.4° · Vénus ✶ 🌙 '.repeat(12)}`;
    const folded = foldIcsLine(line);
    const physical = folded.split('\r\n');
    expect(physical.length).toBeGreaterThan(1);
    for (const [index, part] of physical.entries()) {
      expect(Buffer.byteLength(part, 'utf8')).toBeLessThanOrEqual(75);
      expect(Buffer.from(part, 'utf8').toString('utf8')).toBe(part);
      if (index > 0) expect(part.startsWith(' ')).toBe(true);
    }
    expect(folded.replace(/\r\n /gu, '')).toBe(line);
    expect(foldIcsLine('x'.repeat(75))).toBe('x'.repeat(75));
    expect(foldIcsLine('x'.repeat(76))).toBe(`${'x'.repeat(75)}\r\n x`);
  });

  it('escapes backslashes, semicolons, commas and line breaks in text', () => {
    expect(escapeIcsText('a,b;c\\d\ne\r\nf\rg')).toBe('a\\,b\\;c\\\\d\\ne\\nf\\ng');
  });

  it('ends on the next calendar day at month, year and leap-day edges', () => {
    const end = (date: string) => property(buildSkyWeatherIcs({ ...peak(), date }, NOW), 'DTEND')[0];
    expect(end('2026-11-30')).toBe('DTEND;VALUE=DATE:20261201');
    expect(end('2026-12-31')).toBe('DTEND;VALUE=DATE:20270101');
    expect(end('2027-02-28')).toBe('DTEND;VALUE=DATE:20270301');
    expect(end('2028-02-28')).toBe('DTEND;VALUE=DATE:20280229');
    expect(end('2028-02-29')).toBe('DTEND;VALUE=DATE:20280301');
    expect(() => buildSkyWeatherIcs({ ...peak(), date: '2027-02-29' }, NOW)).toThrow();
  });

  it('writes a quiet day as a quiet note', () => {
    const quiet = buildPersonalSkyWeather(NATAL, window5(['2026-12-03'])).days[0];
    const ics = buildSkyWeatherIcs(quiet, NOW);
    expect(property(ics, 'UID')).toEqual(['UID:sky-20261203-quiet@zodiacs.org']);
    expect(property(ics, 'SUMMARY')).toEqual(['SUMMARY:Quiet sky day']);
    expect(property(ics, 'DESCRIPTION')[0]).toContain('No major contact within 3° of your chart at noon UTC.');
  });

  it('carries no birth details, chart name, longitude, orb or identifier, in the file or its name', () => {
    const chart: SavedChart = {
      id: '7f3c9a10-1d2e-4b5f-8a6c-9d0e1f2a3b4c',
      name: 'Ada Lovelace',
      relationship: 'self',
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
      birth: {
        date: '1815-12-10',
        time: '13:45',
        timeKnown: true,
        place: { name: 'Marylebone, London', admin1: 'England', country: 'GB', lat: 51.5226, lon: -0.1553, tz: 'Europe/London' },
      },
      summary: {
        engineVersion: 'fixture',
        utcISO: '1815-12-10T13:45:00.000Z',
        houseSystem: 'whole',
        bodies: [
          { body: 'Sun', lon: 258.1234, retrograde: false },
          { body: 'Moon', lon: 101.5678, retrograde: false },
          { body: 'Venus', lon: 199.4321, retrograde: false },
        ],
        angles: { asc: 33.3333, mc: 288.8888 },
        flags: [],
      },
    };
    const weather = buildPersonalSkyWeather(natalPointsForChart(chart), window5(
      ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'],
      [
        [{ body: 'Mars', lon: 258.4 }],
        [{ body: 'Venus', lon: 101.9 }],
        [{ body: 'Jupiter', lon: 33.1 }],
        [{ body: 'Saturn', lon: 18.5 }],
        [{ body: 'Moon', lon: 288.6 }],
      ],
    ));
    expect(weather.days.filter((day) => day.lead)).toHaveLength(5);
    const forbidden = [
      chart.id, 'Ada', 'Lovelace', 'Marylebone', 'London', 'England', '1815', '12-10', '13:45', '51.5', '0.15',
      '258.1', '101.5', '199.4', '33.3', '288.8', 'Europe', 'from exact', 'ASC',
    ];
    for (const day of weather.days) {
      const ics = buildSkyWeatherIcs(day, NOW);
      const name = skyWeatherIcsFilename(day);
      expect(name).toBe(`zodiacs-sky-${day.date}.ics`);
      for (const value of forbidden) {
        expect(ics, `${day.date}: ${value}`).not.toContain(value);
        expect(name).not.toContain(value);
      }
      // The only figures: the version, the sky's date and the next, the creation stamp, the orb limit and 9:00.
      const end = property(ics, 'DTEND')[0].slice(-8);
      const allowed = new Set(['2.0', day.date.replaceAll('-', ''), end, '20261204', '010203', '3', '9']);
      for (const figure of ics.replace(/https:\/\/zodiacs\.org\/today\//gu, '').match(/\d+(?:\.\d+)?/gu) ?? []) {
        expect(allowed.has(figure), `${day.date}: ${figure}`).toBe(true);
      }
      expect(ics).not.toMatch(/\d+\.\d+°/u);
      expect(ics).not.toMatch(DASHES);
    }
  });

  it('keeps every label free of long dashes', () => {
    const weather = buildPersonalSkyWeather(NATAL, window5(['2026-12-03', '2026-12-04'], [[{ body: 'Venus', lon: 100.2 }], []]));
    for (const day of weather.days) {
      for (const text of [day.weekday, day.weekdayLong, day.shortDate, day.longDate, day.label, day.headline, day.receipt]) {
        expect(text).not.toMatch(DASHES);
      }
    }
  });
});

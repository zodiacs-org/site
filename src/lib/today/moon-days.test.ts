import { moonPhase } from '@zodiacs/engine';
import { describe, expect, it } from 'vitest';
import daily from '../../data/daily.json';
import eclipseData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import { refineRetrogradeWindows, refineTransitMonth } from '../nasa-instants';
import { signBySlug } from '../signs';
import type { TransitCatalog } from '../today-sky';
import { addDays, daysBetween } from './cards.mjs';
import { comingDays, moonDay, moonDays, type MoonDaysInput } from './moon-days';
import { litFraction } from './what-changed';

const catalogs = Object.values(import.meta.glob<{ default: TransitCatalog }>('../../data/transits-*.json', { eager: true }))
  .map((module) => refineTransitMonth(module.default));
const input: MoonDaysInput = {
  date: '2026-12-18',
  moons: skyData.moons,
  catalogs,
  eclipses: eclipseData.eclipses,
  retrogrades: refineRetrogradeWindows(skyData.retrogrades),
};
const on = (date: string) => moonDay(date, input);
const year = Array.from({ length: 730 }, (_, index) => on(addDays('2026-07-01', index)));

describe('the days of Today’s Moon', () => {
  it('says what the sky holds in plain words', () => {
    const { name, fact, title, line, marked } = on('2026-12-18');
    expect({ name, fact, title, line, marked }).toEqual({
      name: 'Growing Moon',
      fact: '63% lit. Full in 6 days.',
      title: 'The Sun and Jupiter get along',
      line: 'In astrology, confidence and luck go hand in hand.',
      marked: true,
    });
    expect(on('2026-12-19')).toMatchObject({ title: 'Moon in Aries', line: 'In astrology, the mood is direct, fast, unafraid to start.', sign: 'aries', marked: false });
    expect(on('2026-12-21')).toMatchObject({ title: 'Capricorn season begins', line: 'It is also the solstice: the shortest day in the north, the longest in the south.', sign: 'capricorn' });
    expect(on('2026-12-23')).toMatchObject({ name: 'Almost full', fact: 'Over 99% lit. Full next day.' });
    expect(on('2026-12-24')).toMatchObject({ name: 'Full Moon', fact: 'Fully lit. Exactly full at 01:28 UTC.', title: 'Moon in Cancer', line: 'In astrology, a full Moon shows how things turned out.' });
    expect(on('2026-12-25')).toMatchObject({ name: 'Just past full', title: 'Mercury moves into Capricorn', line: 'In astrology, talk turns practical.' });
    expect(on('2027-01-07')).toMatchObject({ name: 'New Moon', fact: 'Dark. Full in 15 days.', title: 'Moon in Capricorn' });
    expect(on('2027-01-10')).toMatchObject({ title: 'Mars turns retrograde', line: 'It seems to move backward until April 1. In astrology, a time to rethink drive.' });
    expect(on('2027-02-06')).toMatchObject({ name: 'New Moon', title: 'Eclipse of the Sun' });
    expect(on('2027-02-20')).toMatchObject({ name: 'Full Moon', title: 'Eclipse of the Moon', line: 'The Moon passes through the pale edge of the Earth’s shadow.' });
  });

  it('carries the moment of a new or full Moon, whose sign its title names', () => {
    expect(on('2026-12-24').at?.slice(0, 16)).toBe('2026-12-24T01:28');
    for (const day of year) {
      expect(Boolean(day.at), day.date).toBe(['New Moon', 'Full Moon'].includes(day.name));
      if (day.at) expect(day.at.slice(0, 10)).toBe(day.date);
    }
  });

  it('has words for every day of two years, short enough for a phone', () => {
    for (const day of year) {
      for (const text of [day.name, day.fact, day.title, day.line]) {
        expect(text, day.date).toMatch(/^[A-Z0-9]/u);
        expect(text, day.date).not.toMatch(/undefined|null|NaN|[—–]|\btoday\b|\btonight\b|\btomorrow\b/iu);
      }
      expect(day.name.length, day.name).toBeLessThanOrEqual(18);
      expect(day.title.length, day.title).toBeLessThanOrEqual(31);
      expect(day.line.length, day.line).toBeLessThanOrEqual(88);
      if (day.sign) expect(day.title).toContain(signBySlug(day.sign).name);
    }
    // Enough days have an event to be worth a look, and enough have none for the marks to say something.
    const marked = year.filter((day) => day.marked).length / year.length;
    expect(marked).toBeGreaterThan(0.25);
    expect(marked).toBeLessThan(0.55);
  });

  it('follows the Moon through its month in order', () => {
    const order = ['New Moon', 'Growing crescent', 'Half Moon, growing', 'Growing Moon', 'Almost full', 'Full Moon', 'Just past full', 'Fading Moon', 'Half Moon, fading', 'Fading crescent'];
    const seen = year.map((day) => day.name).filter((name, index, all) => name !== all[index - 1]);
    for (let index = 1; index < seen.length; index += 1) {
      expect(order[(order.indexOf(seen[index - 1]) + 1) % order.length], `after ${seen[index - 1]}`).toBe(seen[index]);
    }
    for (const phase of skyData.moons.filter((moon) => moon.at > '2026-07-01' && moon.at < '2028-06-01')) {
      expect(on(phase.at.slice(0, 10)).name).toBe(phase.type === 'new' ? 'New Moon' : 'Full Moon');
    }
  });

  it('agrees with the edition on how much of the Moon is lit', () => {
    const lon = (name: string) => daily.bodies.find((body) => body.body === name)!.lon;
    expect(litFraction(lon('Sun'), lon('Moon'))).toBe(daily.moon.illumination);
    const { name, fact } = on(daily.date);
    const lit = Math.round(daily.moon.illumination * 100);
    if (!/^(New|Full) Moon$/u.test(name) && lit > 0 && lit < 100) expect(fact).toContain(`${lit}% lit`);
    // And on every day of two years, from the engine the editions are made with, rounded as they are
    // (scripts/daily-snapshot-lib.mjs): to a tenth of a percent first, and then to a whole one.
    for (const day of year) {
      const printed = Math.round(Math.round(moonPhase(new Date(`${day.date}T12:00:00.000Z`)).illumination * 1000) / 1000 * 100);
      if (!/^(New|Full) Moon$/u.test(day.name) && printed > 0 && printed < 100) expect(day.fact, day.date).toContain(`${printed}% lit`);
    }
  });

  it('opens on the edition, with days on both sides of it wherever it falls in the month, and a month in all', () => {
    for (let index = 0; index < 60; index += 1) {
      const date = addDays('2026-11-20', index);
      const { days, today } = moonDays({ ...input, date });
      expect(days[today].date).toBe(date);
      expect(today).toBeGreaterThanOrEqual(4);
      expect(days.length - 1 - today).toBeGreaterThanOrEqual(10);
      // A wide screen sets them in one row, and "Today" has to fit into its own day.
      expect([30, 31], date).toContain(days.length);
      expect(daysBetween(days[0].date, days.at(-1)!.date)).toBe(days.length - 1);
    }
    const { days, today } = moonDays(input);
    expect([days[0].name, days.at(-1)!.name, days.length, today]).toEqual(['New Moon', 'New Moon', 30, 9]);
  });

  it('names the days everyone knows, and always has one ahead for the opening to point to', () => {
    for (const day of year) {
      if (/^(New|Full) Moon$/u.test(day.name)) expect(['Eclipse', day.name], day.date).toContain(day.big);
      else if (day.big) expect(day.title, day.date).toMatch(day.big === 'New season' ? / season begins$/u : /^Eclipse of the /u);
      if (day.big) expect(day.marked, day.date).toBe(true);
    }
    for (let index = 0; index < 400; index += 1) {
      const { days, today } = moonDays({ ...input, date: addDays('2026-11-20', index) });
      expect(days.findIndex((day, place) => place > today && day.big), days[today].date).toBeGreaterThan(today);
    }
  });

  it('lists the next dates in the same words, and leaves the angles between planets to the exact sky', () => {
    expect(comingDays({ ...input, date: '2026-12-21' }, 6).map(({ date, title, shows }) => `${date} ${title} (${shows})`)).toEqual([
      '2026-12-24 Full Moon in Cancer (moon)',
      '2026-12-25 Mercury moves into Capricorn (sign)',
      '2027-01-07 New Moon in Capricorn (moon)',
      '2027-01-10 Mars turns retrograde (planet)',
      '2027-01-13 Mercury moves into Aquarius (sign)',
      '2027-01-20 Aquarius season begins (sign)',
    ]);
    for (let index = 0; index < 400; index += 7) {
      const from = addDays('2026-11-20', index);
      const list = comingDays({ ...input, date: from }, 6);
      expect(list, from).toHaveLength(6);
      expect(list.map((day) => day.date)).toEqual([...new Set(list.map((day) => day.date))].sort());
      for (const { date, title, line, shows, sign, planet } of list) {
        expect(date > from).toBe(true);
        expect(`${title} ${line}`, date).not.toMatch(/undefined|[—–]| (?:meet|team up|clash|get along|pull apart)\b/u);
        if (shows === 'sign') expect(title).toContain(signBySlug(sign!).name);
        if (shows === 'planet') expect(title.startsWith(`${planet} turns `)).toBe(true);
      }
    }
  });

  it('still describes the Moon when the event tables do not reach a day', () => {
    expect(moonDay('2026-12-18', { ...input, catalogs: [], moons: [] })).toMatchObject({
      name: 'Growing Moon', fact: '63% lit.', title: 'Moon in Aries', marked: false,
    });
  });
});

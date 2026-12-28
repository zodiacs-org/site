import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartWordsModel } from './chart-words/model';
import type { Chart } from './engine/types';
import { APPROVED_LIVING, ELON_MUSK, FAMOUS_PICKS, daySky, famousChart, famousCharts } from './famous-charts';
import { PEOPLE } from './people';
import { signForLongitude } from './signs';

const famous = famousCharts();
const records = FAMOUS_PICKS.flatMap(({ slug }) => PEOPLE.filter((person) => person.slug === slug));
const words = (person: (typeof famous)[number]) => [person.who, person.receipt, ...person.rows.flatMap(({ title, copy, note }) => [title, copy, note])].join(' ');

describe('who is in the row on the home page', () => {
  const decision = readFileSync(new URL('../../docs/PHASE5-PEOPLE-HOME-PICKER-DECISION-2026-12-28.md', import.meta.url), 'utf8');

  it('holds the living people to the owner’s decision record, by name', () => {
    const named = [...decision.matchAll(/^\| [^|]+ \| `([a-z-]+)` \|/gmu)].map(([, slug]) => slug);
    expect([...APPROVED_LIVING].sort()).toEqual(named.sort());
    expect(famous.map(({ slug }) => slug).filter((slug) => slug !== 'albert-einstein').sort()).toEqual([...APPROVED_LIVING].sort());
  });

  it('refuses every other living person', () => {
    const others = PEOPLE.filter((person) => person.living && !APPROVED_LIVING.includes(person.slug));
    expect(others.length).toBeGreaterThan(0);
    for (const person of others) expect(() => famousChart(person, 'x', 'x'), person.slug).toThrow(/not approved/u);
  });

  it('has adults only', () => {
    for (const { birthDate, slug } of [...records, ELON_MUSK]) {
      expect(new Date().getUTCFullYear() - Number(birthDate.displayedDate.slice(0, 4)), slug).toBeGreaterThan(18);
    }
  });

  it('carries no link to a living person’s page, no portrait and no birthplace', () => {
    expect(JSON.stringify(famous)).not.toMatch(/\/people\/|portrait|\.jpe?g|Pretoria|Manhattan|latitude/iu);
    for (const { source } of famous) expect(source).toMatch(/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/u);
  });
});

describe('the charts in the row', () => {
  it.each(records)('$slug: the sky worked out here is the published record’s', (record) => {
    const { bodies, moons, aspects } = daySky(record.computation);
    for (const placement of record.placements) {
      const lon = bodies.find(({ body }) => body === placement.body)!.lon;
      expect(signForLongitude(lon).slug, placement.body).toBe(placement.sign);
      expect(Math.abs(lon - placement.longitude!), placement.body).toBeLessThan(0.02);
    }
    expect(moons.map(({ slug }) => slug)).toEqual([record.moon.signAtCivilDayStart, record.moon.signAtCivilDayEnd]);
    const key = ({ a, b, type }: { a: string; b: string; type: string }) => [a, b].sort().concat(type).join(' ');
    expect(aspects.map(key).sort()).toEqual(record.aspectsStableAcrossCivilDay.map(key).sort());
  });

  it('agrees with the site’s other sourced record of Elon Musk (src/data/year-people.json)', () => {
    expect(readFileSync(new URL('../data/year-people.json', import.meta.url), 'utf8').split('"slug": "elon-musk"')[1].split('"slug"')[0]).toContain(ELON_MUSK.birthDate.displayedDate);
  });

  it('reads Elon Musk’s from his whole birth date in Pretoria, midnight to midnight', () => {
    const { utcInstant, civilDayStartUtc, civilDayEndUtc } = ELON_MUSK.computation;
    const local = (at: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Johannesburg', dateStyle: 'short', timeStyle: 'short' }).format(new Date(at));
    expect([civilDayStartUtc, utcInstant, civilDayEndUtc].map(local)).toEqual(['1971-06-28 00:00', '1971-06-28 12:00', '1971-06-29 00:00']);
    expect(famous.find(({ slug }) => slug === 'elon-musk')!.rows.map(({ title }) => title)).toEqual(['Sun in Cancer', 'Moon in Virgo', 'Rising sign left open']);
  });

  it.each(famous)('$name: shows what a birth date settles and says what it leaves open', (person) => {
    const model = chartWordsModel(person.chart as unknown as Chart, { subject: 'famous' });
    const openMoon = person.chart.moonSignCandidates!.length === 2;
    expect(model.places).toBe('none');
    expect(model.missing).toContain('Rising');
    for (const id of model.missing) {
      expect(id === 'Moon' || id === 'Rising' ? person.rows.find(({ title }) => title.startsWith(id))!.note : person.receipt, id).toMatch(/leave it open|cannot settle it|too close to the edge/u);
      expect(words(person), id).toContain(id);
    }
    expect(model.symbols.some(({ id }) => id === 'Sun')).toBe(true);
    expect(model.symbols.some(({ id }) => id === 'Moon')).toBe(!openMoon);
    expect(person.rows.map(({ sign }) => sign)).toEqual([person.sun, openMoon ? null : person.chart.moonSignCandidates![0], null]);
    expect(person.receipt).toContain('birth time not in our sources');
  });

  it('opens on a chart whose Sun and Moon signs the date settles', () => {
    expect(famous[0].rows.slice(0, 2).every(({ sign }) => sign)).toBe(true);
  });
});

describe('what the row says', () => {
  it('gives each person their work and their years, and nothing else about them', () => {
    for (const { who } of famous) expect(who).toMatch(/^[A-Z][A-Za-z ]+, (?:born \d{4}|\d{4} to \d{4})$/u);
  });

  it('speaks of everyone with a sign, never of the person or to the visitor', () => {
    for (const person of famous) {
      expect(words(person), person.name).not.toMatch(/\b(?:you|your|he|she|his|her|their|they)\b/iu);
      expect(words(person), person.name).not.toMatch(/[\u2013\u2014]/u);
      for (const name of person.name.split(' ')) expect(words(person), person.name).not.toContain(name);
      for (const { sign, note } of person.rows) if (sign) expect(note).toMatch(/^Astrology says this of everyone with the (?:Sun|Moon) in /u);
    }
  });
});

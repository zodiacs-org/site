import { describe, expect, it } from 'vitest';
import { chartWordsModel } from './chart-words/model';
import type { Chart } from './engine/types';
import { FAMOUS_PICKS, famousChart, famousCharts } from './famous-charts';
import { PEOPLE } from './people';

const famous = famousCharts();
const record = (slug: string) => PEOPLE.find((person) => person.slug === slug)!;

describe('the famous charts on the home page', () => {
  it('offers only people from the published list who have died', () => {
    expect(famous).toHaveLength(FAMOUS_PICKS.length);
    for (const { slug } of famous) {
      expect(record(slug).living, slug).toBe(false);
      expect(record(slug).indexEligibility.eligible, slug).toBe(true);
    }
    const living = PEOPLE.find((person) => person.living)!;
    expect(() => famousChart(living, 'x', 'x')).toThrow(/cannot be offered/u);
  });

  it('gives each a different Sun sign, so no two buttons wear the same disc', () => {
    const suns = ['cancer', ...famous.map(({ sun }) => sun)];
    expect(new Set(suns).size).toBe(suns.length);
  });

  it.each(famous)('$name: shows what the record settles and says what it leaves open', (person) => {
    const { moon, placements, birthTime } = record(person.slug);
    expect(birthTime).toBeNull();
    const model = chartWordsModel(person.chart as unknown as Chart, { subject: 'other' });
    expect(model.places).toBe('none');
    expect(model.missing).toContain('Rising');
    for (const symbol of model.symbols) {
      const placement = placements.find(({ body }) => body === symbol.id)!;
      expect(symbol.signName, symbol.id).toBe(placement.signName);
      expect(symbol.id === 'Moon' ? !moon.uncertain : placement.stableAcrossDay, symbol.id).toBe(true);
    }
    expect(model.symbols.some(({ id }) => id === 'Sun')).toBe(true);
    expect(model.symbols.some(({ id }) => id === 'Moon')).toBe(!moon.uncertain);
    expect(person.rows.map(({ sign }) => sign)).toEqual([person.sun, moon.uncertain ? null : moon.sign, null]);
    expect(person.receipt).toContain('birth time not in our sources');
    expect(person.page).toBe(`/people/${person.slug}/`);
  });

  it('writes one line about each, with the years of the record, and speaks of them, not to them', () => {
    for (const person of famous) {
      expect(person.who).toMatch(/^[A-Z][A-Za-z ]+, \d{4} to \d{4}$/u);
      const words = [person.who, person.receipt, ...person.rows.flatMap(({ title, copy, note }) => [title, copy, note])].join(' ');
      expect(words).not.toMatch(/\b(?:you|your|he|she|his|her)\b/iu);
      expect(words).not.toMatch(/[–—]/u);
    }
  });
});

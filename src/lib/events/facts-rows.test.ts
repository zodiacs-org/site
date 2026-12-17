import { describe, expect, it } from 'vitest';
import { bodyLongitude } from '../engine/full';
import { signForLongitude } from '../signs';
import { eventsCatalog } from './catalog';
import {
  EVENT_FACTS_ROWS_UPDATED, eclipseCoverageRow, eclipseObscurationEvidence, eventFactsRowsChanged, retrogradeSignsRow,
} from './facts-rows';
import { signNameFor, timelineLine } from './format';
import { interpretationFor } from './interpretations';

const catalog = eventsCatalog();
const facts = (id: string) => catalog.byId.get(id)!.facts;

describe('retrograde sign order (ZOD-567)', () => {
  it('lists Mars and Mercury signs in the order the planet crosses them going backward', () => {
    expect(facts('mars-retrograde-2027-01-10').signs).toEqual(['virgo', 'leo']);
    expect(facts('mercury-retrograde-2027-02-09').signs).toEqual(['pisces', 'aquarius']);
  });

  it('prints "Crosses back from Virgo into Leo" and "from Pisces into Aquarius"', () => {
    expect(retrogradeSignsRow(facts('mars-retrograde-2027-01-10').signs, signNameFor))
      .toMatchObject({ label: 'Crosses back from', value: 'Virgo into Leo', sign: 'virgo' });
    expect(retrogradeSignsRow(facts('mercury-retrograde-2027-02-09').signs, signNameFor))
      .toMatchObject({ label: 'Crosses back from', value: 'Pisces into Aquarius', sign: 'pisces' });
    expect(retrogradeSignsRow(['cancer'], signNameFor))
      .toEqual({ label: 'Entirely within', value: 'Cancer', sign: 'cancer' });
  });

  it('reads the timeline line and the sign thread in the same order', () => {
    expect(timelineLine(facts('mars-retrograde-2027-01-10'))).toBe('Mars appears to reverse through Virgo and Leo.');
    expect(timelineLine(facts('mercury-retrograde-2027-02-09'))).toBe('Mercury appears to reverse through Pisces and Aquarius.');
    // 2029 has no hand-written reading, so its copy is composed from the signs in this order.
    expect(facts('mars-retrograde-2029-02-14').signs).toEqual(['libra', 'virgo']);
    const composed = interpretationFor('mars-retrograde-2029-02-14');
    const text = [composed?.lead, ...(composed?.body ?? [])].flat().join(' ');
    expect(text).toMatch(/through Libra and Virgo/u);
    expect(text).toMatch(/Libra begins with .*; Virgo shifts the emphasis/u);
  });

  it('starts every two-sign cycle in the sign of its first station and ends in the sign of its second', () => {
    const cycles = catalog.events.filter((event) => event.facts.family === 'retrograde' && event.facts.signs.length > 1);
    expect(cycles.length).toBeGreaterThan(5);
    for (const { facts: cycle } of cycles) {
      const planet = cycle.bodies[0] as Parameters<typeof bodyLongitude>[0];
      expect(cycle.signs[0], cycle.id).toBe(signForLongitude(bodyLongitude(planet, new Date(cycle.start!))).slug);
      expect(cycle.signs[cycle.signs.length - 1], cycle.id).toBe(signForLongitude(bodyLongitude(planet, new Date(cycle.end!))).slug);
    }
  });
});

describe('penumbral eclipse coverage (ZOD-567)', () => {
  it('leaves out the 0% coverage row and the 0.000 evidence figure on penumbral lunar eclipses', () => {
    const penumbral = catalog.pages.filter((event) => event.facts.family === 'eclipse' && event.facts.eclipseKind === 'penumbral');
    expect(penumbral.length).toBeGreaterThan(0);
    for (const { facts: eclipse } of penumbral) {
      expect(eclipse.obscuration, eclipse.id).toBe(0);
      expect(eclipseCoverageRow(eclipse), eclipse.id).toBeNull();
      expect(eclipseObscurationEvidence(eclipse), eclipse.id).toBeNull();
    }
  });

  it('keeps the coverage row for eclipses that cover something', () => {
    const covered = catalog.pages.filter((event) => event.facts.family === 'eclipse' && (event.facts.obscuration ?? 0) > 0.005);
    expect(covered.length).toBeGreaterThan(0);
    for (const { facts: eclipse } of covered) {
      expect(eclipseCoverageRow(eclipse)?.value, eclipse.id).toBe(`${Math.round(eclipse.obscuration! * 100)}% at most`);
    }
    expect(eclipseCoverageRow({ family: 'eclipse', obscuration: 0.332 })).toEqual({ label: 'Sun or Moon covered', value: '33% at most' });
    expect(eclipseObscurationEvidence({ obscuration: 0.332 })).toEqual({ label: 'Maximum obscuration', value: '0.332' });
  });

  it('shows nothing for a solar partial eclipse with no recorded coverage', () => {
    expect(eclipseCoverageRow({ family: 'eclipse', obscuration: undefined })).toBeNull();
    expect(eclipseObscurationEvidence({ obscuration: undefined })).toBeNull();
  });
});

describe('pages dated for the fix (ZOD-567)', () => {
  it('marks two-sign retrogrades and penumbral eclipses, and nothing else, as changed', () => {
    expect(eventFactsRowsChanged(facts('mars-retrograde-2027-01-10'))).toBe(true);
    expect(eventFactsRowsChanged(facts('mercury-retrograde-2027-02-09'))).toBe(true);
    expect(eventFactsRowsChanged(facts('mercury-retrograde-2026-06-29'))).toBe(false);
    expect(eventFactsRowsChanged(facts('eclipse-2027-02-20'))).toBe(true);
    expect(eventFactsRowsChanged({ family: 'eclipse', signs: ['leo'], eclipseKind: 'partial' })).toBe(false);
  });

  it('is dated no later than the daily edition on main', () => {
    expect(EVENT_FACTS_ROWS_UPDATED).toBe('2026-12-14');
  });
});

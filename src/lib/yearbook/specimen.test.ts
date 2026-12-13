import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { useBrowserEphemeris } from '../../../tests/helpers/browser-ephemeris';
import peopleData from '../../data/people.json';
import { ALMANAC_WORDS } from './copy';
import { composeSpecimen, SPECIMEN_PERSON, SPECIMEN_SCHEMA, specimenFile, type YearbookSpecimen } from './specimen';

// The island computes on astronomy-engine in the browser, and so does the example it stands in for.
useBrowserEphemeris();
const clock = createLocalTimeModule();
afterAll(() => clock.dispose());

const FILE = 'src/data/yearbook-specimen.json';
const DASHES = /[‒–—―]/u;
const committed = readFileSync(resolve(FILE), 'utf8');
const specimen = JSON.parse(committed) as YearbookSpecimen;

interface PersonRecord {
  slug: string;
  displayName: string;
  living: boolean;
  indexEligibility: { eligible: boolean };
  birthDate: { storedValue: string };
  birthPlace: { entityLabel: string; normalisedLabel: string; timeZone: string; country: { label: string } };
  computation: { utcInstant: string; latitude: number; longitude: number };
}

describe('the example January on the almanac’s first screen', () => {
  it('is what the composer gives now, byte for byte (node scripts/build-yearbook-specimen.mjs --check)', async () => {
    expect(specimenFile(await composeSpecimen(clock)), `${FILE} is stale: run node scripts/build-yearbook-specimen.mjs`).toBe(committed);
  }, 120_000);

  it('reads a published chart of someone no longer living, and names no one and no birth detail', () => {
    const person = (peopleData as unknown as { people: PersonRecord[] }).people.find((entry) => entry.slug === SPECIMEN_PERSON)!;
    expect(person.living).toBe(false);
    expect(person.indexEligibility.eligible).toBe(true);
    const forbidden = [
      person.slug, person.displayName, ...person.displayName.split(/\s+/u),
      person.birthDate.storedValue, person.birthDate.storedValue.slice(0, 4),
      person.birthPlace.entityLabel, person.birthPlace.normalisedLabel, person.birthPlace.timeZone,
      String(person.computation.latitude), String(person.computation.longitude), person.computation.utcInstant,
    ];
    for (const text of forbidden) expect(committed, text).not.toContain(text);
    const folio = readFileSync(resolve('src/components/yearbook/SpecimenFolio.astro'), 'utf8');
    for (const text of [person.slug, person.displayName, SPECIMEN_PERSON]) expect(folio, text).not.toContain(text);
  });

  it('holds a whole January: its pace, focus and reset days, turning points and the confidence of a date without a time', () => {
    expect(specimen.schema).toBe(SPECIMEN_SCHEMA);
    expect(specimen.month).toBe(0);
    expect(specimen.zone).toBe('UTC');
    expect(specimen.timeKnown).toBe(false);
    // A birth date alone reads at 55% (src/lib/reading-confidence-note.ts).
    expect(specimen.confidence).toBe(55);
    expect(specimen.score).toBeGreaterThanOrEqual(0);
    expect(specimen.score).toBeLessThanOrEqual(10);
    expect(ALMANAC_WORDS.character[specimen.character]).toBeTruthy();
    expect(specimen.takeaway.startsWith('January ')).toBe(true);
    expect(specimen.focus.length).toBeGreaterThan(0);
    for (const day of [...specimen.focus, ...specimen.reset]) expect(day.date).toMatch(/^2027-01-(?:0[1-9]|[12]\d|3[01])$/u);
    for (const turn of specimen.turns) expect(turn.date === null || turn.date.startsWith('2027-01-')).toBe(true);
    expect(specimen.lead).not.toBeNull();
    const lead = specimen.turns[specimen.lead!];
    expect(lead.personal).toBe(true);
    expect(lead.date).not.toBeNull();
    expect(specimen.signs).toMatch(/^Sun in [A-Z][a-z]+$/u);
    expect(committed).not.toMatch(DASHES);
  });
});

import { describe, expect, it } from 'vitest';
import { SIGNS } from '../signs';
import { eclipseVisibility } from '../eclipse-visibility';
import { eventsCatalog } from './catalog';
import { readFileSync } from 'node:fs';
import { countdownParts, localMomentLabel } from './countdown';
import { countdownHeadline, singularUnits, splitLocalMoment } from './countdown-headline';
import { watchPlan } from './watch';
import {
  AREAS, BIGGEST_MOMENT_SIGNS, ECLIPSE_2027_08_02_DESCRIPTION, ECLIPSE_2027_08_02_ID, ECLIPSE_2027_08_02_MAP,
  ECLIPSE_2027_08_02_UPDATED, ECLIPSE_SIGN_READINGS,
} from './eclipse-2027-08-02';

const order = SIGNS.map((sign) => sign.slug as string);
const sentences = (text: string) => text.split(/(?<=[.?!])\s+/u);
const words = (text: string) => text.split(/\s+/u).filter(Boolean).length;

/** Technical terms, promises, health and investing: none of them belongs in a reading. */
const JARGON = /\b(houses?|transits?|natal|retrograde|aspects?|conjunct\w*|opposition|trine|square|sextile|degrees?|nodes?|lunation|ascendant|rising|cusp|ruler\w*|totality)\b/iu;
const PROMISE = /\b(you will|you'll|you’ll|guarantee\w*|destined|fated|certain to|must)\b/iu;
const OFF_LIMITS = /\b(money|buy|sell|trade|illness|disease|invest\w*|stocks?|crypto|tokens?|market|bets?|lottery|cure|heal\w*|diagnos\w*|symptoms?|medicine|pregnan\w*|die|death)\b/iu;

describe('the 2 August 2027 eclipse page', () => {
  const event = eventsCatalog().byId.get(ECLIPSE_2027_08_02_ID)!;

  it('is about a total solar eclipse in Leo that has a page and a moment to count to', () => {
    expect(event.facts).toMatchObject({ family: 'eclipse', subtype: 'solar', eclipseKind: 'total', path: '/eclipses/2027-08-02/' });
    expect(event.facts.signs[0]).toBe('leo');
    expect(watchPlan(event.facts)?.moments[0].at).toBe(event.facts.at);
    expect(ECLIPSE_2027_08_02_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
  });

  it('reads all twelve signs in order, each for the part of life Leo is for that sign', () => {
    expect(ECLIPSE_SIGN_READINGS.map((reading) => reading.sign)).toEqual(order);
    const leo = order.indexOf('leo');
    for (const { sign, house } of ECLIPSE_SIGN_READINGS) {
      expect(house, sign).toBe(((leo - order.indexOf(sign) + 12) % 12) + 1);
      expect(AREAS[house], sign).toMatch(/^It lands on .+: .+\.$/u);
    }
    expect(new Set(ECLIPSE_SIGN_READINGS.map(({ house }) => house)).size).toBe(12);
  });

  it('calls it the biggest moment only for signs it falls in, faces or squares', () => {
    for (const sign of BIGGEST_MOMENT_SIGNS) {
      const reading = ECLIPSE_SIGN_READINGS.find((entry) => entry.sign === sign)!;
      expect([1, 4, 7, 10], sign).toContain(reading.house);
    }
  });

  it('speaks plainly: advice, what astrologers read, one thing to try', () => {
    for (const { sign, house, advice, why, start } of ECLIPSE_SIGN_READINGS) {
      const all = `${advice} ${AREAS[house]} ${why} ${start}`;
      expect(words(advice), sign).toBeLessThanOrEqual(12);
      expect(sentences(advice), sign).toHaveLength(1);
      expect(words(start), sign).toBeLessThanOrEqual(20);
      expect(words(all), sign).toBeGreaterThanOrEqual(45);
      expect(words(all), sign).toBeLessThanOrEqual(80);
      for (const sentence of sentences(all)) expect(words(sentence), sentence).toBeLessThanOrEqual(24);
      expect(why, sign).toMatch(/\bAstrologers read\b/u);
      expect(all, sign).not.toMatch(/[–—!]/u);
      expect(all, sign).not.toMatch(/\d/u);
      expect(all, sign).not.toMatch(JARGON);
      expect(all, sign).not.toMatch(PROMISE);
      expect(all, sign).not.toMatch(OFF_LIMITS);
    }
  });

  it('gives no two signs the same words', () => {
    for (const key of ['advice', 'why', 'start'] as const) {
      expect(new Set(ECLIPSE_SIGN_READINGS.map((reading) => reading[key])).size, key).toBe(12);
    }
  });

  it('describes itself for search and draws its own eclipse on the map', () => {
    expect(ECLIPSE_2027_08_02_DESCRIPTION.length).toBeLessThanOrEqual(155);
    expect(ECLIPSE_2027_08_02_DESCRIPTION).toContain(event.facts.at!.slice(11, 16));
    const onMap = eclipseVisibility.find((entry) => entry.id === ECLIPSE_2027_08_02_MAP.eclipse.id)!;
    expect(onMap).toMatchObject({ type: 'solar', kind: 'total' });
  });

  it('counts in days, then hours on the last day, then minutes, then seconds', () => {
    const peak = Date.parse(event.facts.at!);
    const at = (ms: number) => countdownHeadline(countdownParts(peak, peak - ms));
    const [second, minute, hour, day] = [1000, 60_000, 3_600_000, 86_400_000];
    expect(at(221 * day + 5 * hour)).toEqual({ value: 221, unit: 'days to go', rest: ['hours', 'minutes', 'seconds'] });
    expect(at(day)).toMatchObject({ value: 1, unit: 'day to go' });
    expect(at(day - second)).toEqual({ value: 23, unit: 'hours to go', rest: ['minutes', 'seconds'] });
    expect(at(hour)).toMatchObject({ value: 1, unit: 'hour to go' });
    expect(at(7 * minute)).toEqual({ value: 7, unit: 'minutes to go', rest: ['seconds'] });
    expect(at(second)).toEqual({ value: 1, unit: 'second to go', rest: [] });
  });

  it('gives the reader\u2019s time and zone a line each, and never calls it universal time', () => {
    const label = localMomentLabel(event.facts.at!, 'America/New_York');
    expect(splitLocalMoment(label)).toEqual({ moment: 'Mon, August 2, 2027 at 6:06 AM', zone: 'Your time, America/New York' });
    // A browser that gives no zone name.
    expect(splitLocalMoment('Mon, August 2, 2027 at 6:06 AM')).toEqual({ moment: 'Mon, August 2, 2027 at 6:06 AM', zone: 'Your time' });
    // The server's line, before any script has run.
    expect(splitLocalMoment('Monday, August 2, 2027 at 10:06 UTC')).toBeNull();
  });

  it('says one day, not one days, to a screen reader', () => {
    expect(singularUnits('1 days, 1 hours and 1 minutes to go.')).toBe('1 day, 1 hour and 1 minute to go.');
    expect(singularUnits('21 days, 11 hours and 0 minutes to go.')).toBe('21 days, 11 hours and 0 minutes to go.');
  });

  it('shares no code with the countdown every event page prints inline', () => {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
    // A second importer of countdown.ts splits the inline script into files that load one after the other.
    expect(read('./countdown-headline.ts')).not.toMatch(/^import (?!type )/mu);
    const script = read('../../components/events/EclipseHero.astro').split('<script>')[1];
    expect([...script.matchAll(/from '([^']+)'/gu)].map(([, from]) => from)).toEqual(['../../lib/events/countdown-headline']);
  });
});

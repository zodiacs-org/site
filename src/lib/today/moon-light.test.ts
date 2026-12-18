import { describe, expect, it } from 'vitest';
import { litDays, litMonth, withLitDay } from './moon-light';

const MOONS = {
  newMoons: ['2026-12-09T00:51:00.000Z', '2027-01-07T20:24:00.000Z'],
  fullMoons: ['2026-12-24T01:28:00.000Z'],
};
const at = (iso: string) => Date.parse(iso);
const read = (...readLocalDays: string[]) => ({ version: 1, readLocalDays });

describe('the days lit at the top of Today', () => {
  it('are the dates kept, while the reader and the edition share a date', () => {
    expect(litDays(read('2026-12-16', '2026-12-18'), at('2026-12-18T15:00:00Z'), 'Europe/Paris')).toEqual(['2026-12-16', '2026-12-18']);
  });

  it('light what the page calls today for an evening reader who already has the next edition', () => {
    // 6 pm on December 18 in Los Angeles; the edition is December 19's.
    const now = at('2026-12-19T02:00:00Z');
    expect(litDays(withLitDay(null, now, '2026-12-08', 'America/Los_Angeles'), now, 'America/Los_Angeles')).toEqual(['2026-12-19']);
  });

  it('light what the page calls today for a morning reader who still has the edition before', () => {
    // 5 am on December 19 in Bangkok; the edition is still December 18's.
    const now = at('2026-12-18T22:00:00Z');
    expect(litDays(withLitDay(null, now, '2026-12-09', 'Asia/Bangkok'), now, 'Asia/Bangkok')).toEqual(['2026-12-18']);
  });

  it('keep a run of evenings together, the last of them today', () => {
    const now = at('2026-12-19T02:00:00Z');
    expect(litDays(read('2026-12-16', '2026-12-17', '2026-12-18'), now, 'America/New_York')).toEqual(['2026-12-17', '2026-12-18', '2026-12-19']);
  });

  it('are none without a record, or with a broken one', () => {
    for (const record of [null, 'x', {}, { readLocalDays: 'x' }]) expect(litDays(record, at('2026-12-18T12:00:00Z'))).toEqual([]);
  });
});

describe('the reader’s own Moon month', () => {
  it('runs from the new Moon to the day before the next, with the days read lit', () => {
    const month = litMonth(read('2026-11-30', '2026-12-09', '2026-12-18'), at('2026-12-18T12:00:00Z'), MOONS, 'UTC')!;
    expect(month.first).toBe('2026-12-09');
    expect(month.lit).toHaveLength(29);
    expect(month.today).toBe(9);
    expect(month.lit.flatMap((lit, index) => (lit ? [index] : []))).toEqual([0, 9]);
  });

  it('starts on the reader’s own date of the new Moon', () => {
    const month = litMonth(null, at('2026-12-18T20:00:00Z'), MOONS, 'America/Los_Angeles')!;
    expect(month.first).toBe('2026-12-08');
    expect(month.lit).toHaveLength(30);
    expect(month.today).toBe(10);
  });

  it('is unknown past the last Moon on the page', () => {
    expect(litMonth(null, at('2027-03-01T12:00:00Z'), MOONS, 'UTC')).toBeNull();
  });

  it('adds one day once, keeps the rest of the record, and drops the month before', () => {
    const old = { version: 1, count: 4, lastOpenedUtcDay: '2026-12-18', readLocalDays: ['2026-12-01', '2026-12-17'] };
    const now = at('2026-12-18T12:00:00Z');
    const once = withLitDay(old, now, '2026-12-09', 'UTC');
    expect(once).toEqual({ ...old, readLocalDays: ['2026-12-17', '2026-12-18'] });
    expect(withLitDay(once, now, '2026-12-09', 'UTC')).toEqual(once);
  });
});

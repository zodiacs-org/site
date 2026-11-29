import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const run = promisify(execFile);
const month = JSON.parse(await readFile(resolve(root, 'src/data/almanac-small-bodies-2026-12.json'), 'utf8'));
const article = await readFile(resolve(root, 'src/content/almanac/small-bodies-2026-12.mdx'), 'utf8');
const row = (body) => month.bodies.find((entry) => entry.body === body);
const clock = (iso) => iso.slice(11, 16);

describe('the Almanac small bodies data', () => {
  it('rebuilds every committed month byte for byte', async () => {
    const { stdout } = await run(process.execPath, ['scripts/build-almanac-small-bodies.mjs', '--check'], { cwd: root });
    expect(stdout).toContain('up to date');
  }, 60_000);

  it('is computed by engine 3 on the DE440 pack, in the tropical zodiac', () => {
    expect(month.engine).toMatch(/^3\./u);
    expect(month.ephemeris).toBe('jpl-de440');
    expect(month.zodiac).toBe('tropical');
    expect(month.bodies.map((entry) => entry.body)).toEqual([
      'Chiron', 'Ceres', 'Pallas', 'Juno', 'Vesta', 'Black Moon Lilith', 'True Black Moon Lilith',
    ]);
  });

  it('keeps each sign and degree consistent with its longitude', () => {
    const signs = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
    for (const entry of month.bodies) {
      for (const snapshot of [entry.start, entry.end]) {
        expect(snapshot.sign).toBe(signs[Math.floor(snapshot.lon / 30)]);
        expect(snapshot.degree).toBeCloseTo(snapshot.lon % 30, 3);
      }
    }
  });

  it('holds both Liliths for every day of the month and the first of the next', () => {
    expect(month.lilith.days).toHaveLength(32);
    expect(month.lilith.days[0].date).toBe('2026-12-01');
    expect(month.lilith.days.at(-1).date).toBe('2027-01-01');
    // Mean Lilith only ever moves forward, about 0.11 degrees a day.
    for (let i = 1; i < month.lilith.days.length; i += 1) {
      const step = month.lilith.days[i].mean - month.lilith.days[i - 1].mean;
      expect(step).toBeGreaterThan(0.1);
      expect(step).toBeLessThan(0.12);
    }
  });

  // Chiron's turn of 6 January 2027 is widely published as 6:00 am Eastern
  // (11:00 UTC) at 26 degrees 16 minutes of Aries, rounded. A loose check that
  // the scan and bisection land where other ephemerides do.
  it('finds Chiron turning direct on 6 January 2027, about 11:00 UTC', () => {
    const next = row('Chiron').next;
    expect(next.kind).toBe('station');
    expect(next.direction).toBe('direct');
    expect(Math.abs(Date.parse(next.at) - Date.parse('2027-01-06T11:00:00Z'))).toBeLessThan(5 * 60_000);
    expect(next.sign).toBe('aries');
    expect(next.degree).toBeGreaterThan(26.25);
    expect(next.degree).toBeLessThan(26.28);
  });
});

describe('the December 2026 small bodies article', () => {
  it('prints the month\'s event times as the data file has them', () => {
    const pallas = row('Pallas').events.find((event) => event.kind === 'station');
    expect(article).toContain(`**Tuesday 1 December, ${clock(pallas.at)}:** Pallas`);
    const [enters, turns, backs] = row('True Black Moon Lilith').events.filter((event) => event.kind === 'sign' || event.direction === 'retrograde');
    expect(enters.to).toBe('capricorn');
    expect(article).toContain(`**Monday 7 December, ${clock(enters.at)}:** True Lilith enters Capricorn.`);
    expect(turns.kind).toBe('station');
    expect(article).toContain(`**Wednesday 16 December, ${clock(turns.at)}:** True Lilith reaches`);
    expect(backs.to).toBe('sagittarius');
    expect(article).toContain(`**Sunday 27 December, ${clock(backs.at)}:** True Lilith backs into Sagittarius.`);
  });

  it('prints the two meetings and the widest daily gap as the data file has them', () => {
    const [first, second] = month.lilith.meetings;
    expect(article).toContain(`on 9 December at ${clock(first)} and on 22 December at ${clock(second)}`);
    expect(first.slice(0, 10)).toBe('2026-12-09');
    expect(second.slice(0, 10)).toBe('2026-12-22');
    expect(article).toContain(`they are ${month.lilith.widestGapDegrees} degrees apart`);
  });

  it('prints January\'s first events as the data file has them', () => {
    const chiron = row('Chiron').next;
    expect(article).toContain(`Chiron turns direct on Wednesday 6 January at ${clock(chiron.at)} UTC`);
    const juno = row('Juno').next;
    expect(juno.to).toBe('pisces');
    expect(juno.at.slice(0, 10)).toBe('2027-01-15');
  });

  it('has no em dash or en dash', () => {
    expect(article).not.toMatch(/[–—]/u);
  });
});

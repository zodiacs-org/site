/**
 * The due week /baby-zodiac/ lists (ZOD-501): every sign the Moon is in from 00:00 UTC three days before the due date
 * to the end of three days after, each with the UTC days it is in. Until 14 December 2026 the tool read the Moon at
 * noon on each of the seven days, so a sign the Moon left before noon on the first day, or entered after noon on the
 * last, went unlisted. These weeks are synthetic due dates, read through the engine call the tool makes (in tests the
 * engine reads DE440). Each ingress they turn on falls hours from noon and midnight, so no ephemeris's few seconds
 * move it to another day.
 */
import { describe, expect, it } from 'vitest';
import { bodyLongitude } from './engine/full';
import { moonSignsByDay, type MoonDaySpan } from './moon-week';
import { signForLongitude } from './signs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const moon = (at: Date) => bodyLongitude('Moon', at);
const signAt = (at: number) => signForLongitude(moon(new Date(at))).slug;
const day = (at: number) => new Date(at).toISOString().slice(0, 10);
const dueStart = (due: string) => Date.parse(`${due}T00:00:00Z`);

/** The tool's week for a due date, as BabyZodiac and the WebMCP tool call it. */
const week = (due: string) => moonSignsByDay(day(dueStart(due) - 3 * DAY), 7, moon);
const shown = (spans: MoonDaySpan[]) => spans.map(({ sign, fromDay, toDay }) => [sign.slug, fromDay, toDay]);

/** The tool's old reading: the Moon's sign at noon UTC on each of the seven days. */
const noonSigns = (due: string) => [...new Set([-3, -2, -1, 0, 1, 2, 3].map((d) => signAt(dueStart(due) + 12 * HOUR + d * DAY)))];

/**
 * The same week found another way: the Moon read every six hours from the first midnight (it moves under four degrees
 * in six hours, so it cannot pass a sign between two readings), each change of sign bisected to the millisecond, and
 * each sign's days taken from the instants it entered and left, inside the week.
 */
function reference(due: string): string[][] {
  const start = dueStart(due) - 3 * DAY;
  const end = start + 7 * DAY;
  const entries: { sign: string; at: number }[] = [{ sign: signAt(start), at: start }];
  for (let at = start; at < end; at += 6 * HOUR) {
    let low = at;
    let high = Math.min(at + 6 * HOUR, end - 1);
    const from = signAt(low);
    if (signAt(high) === from) continue;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (signAt(middle) === from) low = middle;
      else high = middle;
    }
    entries.push({ sign: signAt(high), at: high });
  }
  return entries.map(({ sign, at }, index) => {
    const left = index + 1 < entries.length ? entries[index + 1].at : end;
    return [sign, day(at), day(left - 1)];
  });
}

describe('the due week lists every sign the Moon is in, with its days', () => {
  it('lists a sign the Moon leaves before noon on the first day, with that day', () => {
    // 2027-01-27: the Moon leaves Leo for Virgo at about 08:45 UTC on 24 January, so at noon it is already in Virgo.
    const spans = week('2027-01-27');
    expect(noonSigns('2027-01-27')).toEqual(['virgo', 'libra', 'scorpio']);
    expect(shown(spans)).toEqual([
      ['leo', '2027-01-24', '2027-01-24'],
      ['virgo', '2027-01-24', '2027-01-26'],
      ['libra', '2027-01-26', '2027-01-28'],
      ['scorpio', '2027-01-28', '2027-01-30'],
    ]);
    expect(shown(spans)).toEqual(reference('2027-01-27'));
  });

  it('lists a sign the Moon enters after noon on the last day, with that day', () => {
    // 2027-02-04: the Moon enters Pisces at about 16:30 UTC on 7 February, after that day's noon.
    const spans = week('2027-02-04');
    expect(noonSigns('2027-02-04')).toEqual(['sagittarius', 'capricorn', 'aquarius']);
    expect(shown(spans)).toEqual([
      ['sagittarius', '2027-02-01', '2027-02-02'],
      ['capricorn', '2027-02-02', '2027-02-05'],
      ['aquarius', '2027-02-05', '2027-02-07'],
      ['pisces', '2027-02-07', '2027-02-07'],
    ]);
    expect(shown(spans)).toEqual(reference('2027-02-04'));
  });

  it('lists all five signs of a five-sign week, where noon readings showed three', () => {
    // 2027-03-23: the Moon leaves Leo at about 05:40 UTC on 20 March and enters Sagittarius at about 19:45 UTC on 26 March.
    const spans = week('2027-03-23');
    expect(noonSigns('2027-03-23')).toEqual(['virgo', 'libra', 'scorpio']);
    expect(shown(spans)).toEqual([
      ['leo', '2027-03-20', '2027-03-20'],
      ['virgo', '2027-03-20', '2027-03-22'],
      ['libra', '2027-03-22', '2027-03-24'],
      ['scorpio', '2027-03-24', '2027-03-26'],
      ['sagittarius', '2027-03-26', '2027-03-26'],
    ]);
    expect(shown(spans)).toEqual(reference('2027-03-23'));
  });

  it('agrees with the instants of every change of sign, over due dates across the tool\'s span', () => {
    let weeks = 0;
    for (let at = dueStart('1990-01-01'); at <= dueStart('2028-12-31'); at += 13 * DAY) {
      const due = day(at);
      expect(shown(week(due)), due).toEqual(reference(due));
      weeks += 1;
    }
    expect(weeks).toBe(1096);
  });

  it('shows four signs in most weeks, sometimes three or five, as the page says, over every due date it takes', () => {
    const counts = new Map<number, number>();
    let weeks = 0;
    for (let at = dueStart('1990-01-01'); at <= dueStart('2028-12-31'); at += DAY) {
      const signs = week(day(at)).length;
      counts.set(signs, (counts.get(signs) ?? 0) + 1);
      weeks += 1;
    }
    expect(weeks).toBe(14_245);
    expect([...counts.keys()].sort()).toEqual([3, 4, 5]);
    const share = (signs: number) => counts.get(signs)! / weeks;
    expect(share(4)).toBeGreaterThan(0.75);
    expect(share(4)).toBeLessThan(0.85);
    for (const signs of [3, 5]) {
      expect(share(signs)).toBeGreaterThan(0.02);
      expect(share(signs)).toBeLessThan(0.2);
    }
  });

  it('refuses a reading that is not the Moon, rather than listing it', () => {
    expect(() => moonSignsByDay('2027-01-01', 7, () => Number.NaN)).toThrow(RangeError);
    // Backwards, or two signs in a day.
    expect(() => moonSignsByDay('2027-01-01', 2, (at) => -20 * (at.getTime() / DAY))).toThrow(RangeError);
    expect(() => moonSignsByDay('2027-01-01', 1, (at) => 70 * (at.getTime() / DAY))).toThrow(RangeError);
    expect(() => moonSignsByDay('2027-1-1', 7, moon)).toThrow(RangeError);
    expect(() => moonSignsByDay('2027-01-01', 0, moon)).toThrow(RangeError);
  });
});

import { describe, expect, it } from 'vitest';
import {
  daySpan,
  litFraction,
  litPercent,
  longDay,
  measuredChange,
  priorEditionDate,
  readingChange,
  shortDay,
  whatChanged,
  type EditionSky,
} from './what-changed';

const sky = (date: string, illumination: number, moon: string, extra: EditionSky['bodies'] = []): EditionSky => ({
  date,
  illumination,
  bodies: [{ body: 'Moon', sign: moon, retrograde: false }, ...extra],
});

const parts = (...bodies: string[]) => bodies.map((body) => ({ body }));

describe('the edition before', () => {
  it('is the UTC date one day earlier, across months, years and leap days', () => {
    expect(priorEditionDate('2026-12-13')).toBe('2026-12-12');
    expect(priorEditionDate('2027-01-01')).toBe('2026-12-31');
    expect(priorEditionDate('2028-03-01')).toBe('2028-02-29');
  });

  it('is not named for something that is not a date', () => {
    expect(priorEditionDate('2026-02-30')).toBeNull();
    expect(priorEditionDate('yesterday')).toBeNull();
    expect(priorEditionDate('')).toBeNull();
  });

  it('prints dates without a year', () => {
    expect(longDay('2026-12-02')).toBe('December 2');
    expect(shortDay('2026-12-02')).toBe('Dec 2');
  });
});

describe('the measured sky', () => {
  it('reads the lit fraction from the angle between the two lights', () => {
    expect(litFraction(100, 100)).toBe(0);
    expect(litFraction(100, 190)).toBe(0.5);
    expect(litFraction(350, 170)).toBe(1);
    // The same angle on either side of 0 degrees of Aries.
    expect(litFraction(355, 40)).toBe(litFraction(10, 55));
  });

  it('prints a lit fraction to one decimal and never outside 0 to 100', () => {
    expect(litPercent(0.103)).toBe('10.3%');
    expect(litPercent(0.167)).toBe('16.7%');
    expect(litPercent(1)).toBe('100.0%');
    expect(litPercent(-0.2)).toBe('0.0%');
    expect(litPercent(Number.NaN)).toBe('0.0%');
  });

  it('gives each edition one dated row for the Moon, the earlier first', () => {
    const change = measuredChange(sky('2026-12-12', 0.103, 'capricorn'), sky('2026-12-13', 0.167, 'aquarius'));
    expect(change.rows).toEqual([
      { date: '2026-12-12', label: 'Dec 12', fact: 'Moon 10.3% lit, in Capricorn' },
      { date: '2026-12-13', label: 'Dec 13', fact: 'Moon 16.7% lit, in Aquarius' },
    ]);
    expect(change.moves).toEqual([]);
  });

  it('names a planet that changed sign or direction, and no other', () => {
    const before = sky('2026-12-12', 0.1, 'capricorn', [
      { body: 'Sun', sign: 'sagittarius', retrograde: false },
      { body: 'Mercury', sign: 'sagittarius', retrograde: false },
      { body: 'Jupiter', sign: 'leo', retrograde: false },
    ]);
    const after = sky('2026-12-13', 0.16, 'aquarius', [
      { body: 'Sun', sign: 'sagittarius', retrograde: false },
      { body: 'Mercury', sign: 'capricorn', retrograde: false },
      { body: 'Jupiter', sign: 'leo', retrograde: true },
    ]);
    expect(measuredChange(before, after).moves).toEqual([
      'Mercury moved from Sagittarius into Capricorn.',
      'Jupiter turned retrograde.',
    ]);
  });
});

describe('the reading, part by part', () => {
  it('jumps to a later part only when the first part reads the same', () => {
    const change = readingChange(['a', 'b', 'c'], parts('a', 'b', 'C'), '2026-12-12');
    expect(change?.changed).toEqual([false, false, true]);
    expect(change?.line).toBe('Part 3 changed. Parts 1 and 2 read as they did on December 12.');
    expect(change?.jump).toEqual({ part: 3, label: 'New in part 3', plain: 'Go to part 3' });
  });

  it('names every later part that differs and jumps to the first of them', () => {
    const change = readingChange(['a', 'b', 'c'], parts('a', 'B', 'C'), '2026-12-12');
    expect(change?.line).toBe('Parts 2 and 3 changed. Part 1 reads as it did on December 12.');
    expect(change?.jump).toEqual({ part: 2, label: 'New in parts 2 and 3', plain: 'Go to part 2' });
  });

  it('offers no jump when the first part changed: the reader is already on it', () => {
    const change = readingChange(['a', 'b', 'c'], parts('A', 'b', 'C'), '2026-12-12');
    expect(change?.line).toBe('Parts 1 and 3 changed. Part 2 reads as it did on December 12.');
    expect(change?.jump).toBeNull();
    expect(readingChange(['a', 'b', 'c'], parts('A', 'B', 'C'), '2026-12-12')?.line).toBe('All three parts changed.');
  });

  it('has no change label at all when every part reads the same', () => {
    const change = readingChange(['a', 'b', 'c'], parts('a', ' b ', 'c'), '2026-12-12');
    expect(change?.firstChanged).toBeNull();
    expect(change?.jump).toBeNull();
    expect(change?.line).toBe('All three parts read as they did on December 12.');
  });

  it('counts a part the earlier edition lacks as differing', () => {
    expect(readingChange(['a', 'b'], parts('a', 'b', 'c'), '2026-12-12')?.changed).toEqual([false, false, true]);
  });

  it('compares nothing when there is no earlier reading', () => {
    expect(readingChange(null, parts('a'), '2026-12-12')).toBeNull();
    expect(readingChange([], parts('a'), '2026-12-12')).toBeNull();
    expect(readingChange(['a'], [], '2026-12-12')).toBeNull();
  });

  it('never calls a part new or a day missed outside the one jump label', () => {
    for (const current of [parts('a', 'b', 'c'), parts('a', 'b', 'C'), parts('A', 'b', 'C'), parts('A', 'B', 'C')]) {
      const change = readingChange(['a', 'b', 'c'], current, '2026-12-12');
      const said = [change?.line, change?.jump?.plain].join(' ');
      expect(said).not.toMatch(/\bnew\b|miss|since you|last visit|while you/iu);
    }
  });
});

describe('one sign, two editions', () => {
  const input = {
    prior: sky('2026-12-12', 0.103, 'capricorn'),
    current: sky('2026-12-13', 0.167, 'aquarius'),
    priorPassages: ['a', 'b', 'c'],
    sections: parts('a', 'b', 'C'),
  };

  it('names both dates and keeps the sky apart from the reading', () => {
    const changed = whatChanged(input);
    expect(changed?.priorDate).toBe('2026-12-12');
    expect(changed?.since).toBe('Since Dec 12');
    expect(changed?.span).toBe('Dec 12 to 13');
    expect(daySpan('2026-11-30', '2026-12-01')).toBe('Nov 30 to Dec 1');
    expect(daySpan('2026-12-31', '2027-01-01')).toBe('Dec 31 to Jan 1');
    expect(changed?.priorLabel).toBe('December 12');
    expect(changed?.measured.rows).toHaveLength(2);
    expect(changed?.reading?.jump?.part).toBe(3);
  });

  it('still compares the sky when the earlier reading is not at hand', () => {
    const changed = whatChanged({ ...input, priorPassages: null });
    expect(changed?.reading).toBeNull();
    expect(changed?.measured.rows[0].fact).toBe('Moon 10.3% lit, in Capricorn');
  });

  it('compares nothing unless the two editions are one day apart', () => {
    expect(whatChanged({ ...input, prior: sky('2026-12-11', 0.05, 'sagittarius') })).toBeNull();
    expect(whatChanged({ ...input, prior: sky('2026-12-13', 0.167, 'aquarius') })).toBeNull();
  });

  it('uses no em dash or en dash', () => {
    const changed = whatChanged(input);
    expect(JSON.stringify(changed)).not.toMatch(/[–—]/u);
  });
});

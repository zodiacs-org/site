import { describe, expect, it } from 'vitest';
import programData from '../data/horoscope-program.json';
import { evidenceMap } from './horoscope-page-data';
import type { HoroscopeProgram } from './horoscope-program';
import { YEAR_HOUSE_AREA, YEAR_HOUSE_SHORT } from './horoscope-year-areas';

const program = programData as HoroscopeProgram;
const QUARTER = /^(January to March|April to June|July to September|October to December) · (.+)$/u;
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

describe('the yearly readings’ house names', () => {
  it('name every stored quarter heading as the renderer chose it: most events, lower house on a tie', () => {
    const receipts = evidenceMap(program);
    const seen = new Set<number>();
    let headings = 0;
    for (const { sign, readings } of program.signs) {
      for (const surface of ['yearly-2026', 'yearly-2027'] as const) {
        for (const passage of readings[surface].passages) {
          const match = QUARTER.exec(passage.heading ?? '');
          if (!match) continue;
          headings += 1;
          // One count per event and house, as the renderer counts an event's houses.
          const counts = new Map<number, number>();
          const counted = new Set<string>();
          for (const ref of passage.evidenceRefs) {
            const receipt = receipts.get(ref);
            if (receipt?.kind !== 'solar-house' || typeof receipt.house !== 'number') continue;
            const key = `${receipt.sourceId}|${receipt.house}`;
            if (counted.has(key)) continue;
            counted.add(key);
            counts.set(receipt.house, (counts.get(receipt.house) ?? 0) + 1);
          }
          const [leader] = [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0]);
          expect(leader, `${sign} ${surface}: ${passage.heading}`).toBeDefined();
          expect(match[2], `${sign} ${surface}`).toBe(cap(YEAR_HOUSE_AREA[leader[0]]));
          seen.add(leader[0]);
        }
      }
    }
    expect(headings).toBe(12 * 2 * 4);
    // Every name in the table is held to at least one stored heading.
    expect([...seen].sort((left, right) => left - right)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('give each house one short name of its own', () => {
    const names = Object.values(YEAR_HOUSE_SHORT);
    expect(Object.keys(YEAR_HOUSE_SHORT).map(Number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(names.every((name) => name.trim().length > 0)).toBe(true);
    expect(new Set(names).size).toBe(12);
  });
});

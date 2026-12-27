import { describe, expect, it } from 'vitest';
import { chartMarks, easedApart, placeOf, ringPoint, RING, signIndex, unwound } from './moon-ring';

describe('the ring round Today’s Moon', () => {
  it('has 0° Aries at the left and runs against the clock, as the chart wheels do', () => {
    expect(ringPoint(0, RING.rim)[0]).toBe(-RING.rim);
    expect(ringPoint(90, RING.rim)[1]).toBe(RING.rim);
    expect(ringPoint(180, RING.rim)[0]).toBe(RING.rim);
    expect(ringPoint(270, RING.rim)[1]).toBe(-RING.rim);
  });

  it('names a longitude’s sign, and the place it holds from the rising sign', () => {
    expect([0, 29.99, 30, 359.9, 360, -1].map(signIndex)).toEqual([0, 0, 1, 11, 0, 11]);
    // Capricorn rising: Capricorn is the first place, Leo the eighth, Sagittarius the last.
    expect([9, 4, 8].map((sign) => placeOf(sign, 9))).toEqual([1, 8, 12]);
    for (let rising = 0; rising < 12; rising += 1) {
      expect(new Set(Array.from({ length: 12 }, (_, sign) => placeOf(sign, rising))).size).toBe(12);
    }
  });

  it('counts the Moon’s days on past the end of the circle, so the light never runs backward', () => {
    const month = Array.from({ length: 31 }, (_, day) => (300 + day * 13.2) % 360);
    const lons = unwound(month);
    for (let day = 1; day < lons.length; day += 1) expect(lons[day]).toBeGreaterThan(lons[day - 1]);
    lons.forEach((lon, day) => expect(lon % 360).toBeCloseTo(month[day], 0));
  });

  it('keeps every symbol clear of the next, also over the end of the circle, and in their order', () => {
    for (const lons of [[10, 11, 12, 200], [358, 359, 0, 1, 2], [5], [], Array.from({ length: 11 }, () => 100)]) {
      const places = easedApart(lons);
      expect(places).toHaveLength(lons.length);
      const sorted = [...places].sort((a, b) => a - b);
      sorted.forEach((lon, index) => {
        if (sorted.length < 2) return;
        const next = sorted[(index + 1) % sorted.length];
        expect((((next - lon) % 360) + 360) % 360).toBeGreaterThan(10.4);
      });
    }
    const [first, second, third] = easedApart([358, 359, 0]);
    expect([first < 358, Math.round(second), third > 0]).toEqual([true, 359, true]);
  });

  it('draws the planets of a chart and leaves out its angles and nodes', () => {
    const marks = chartMarks([
      { body: 'Sun', lon: 195 }, { body: 'Moon', lon: 16 }, { body: 'Ascendant', lon: 281 }, { body: 'North Node', lon: 206 }, { body: 'Mars', lon: Number.NaN },
    ]);
    expect(marks.match(/moon-ring__up/gu)).toHaveLength(2);
    expect(marks).not.toMatch(/undefined|NaN/u);
  });
});

import { describe, expect, it } from 'vitest';
import { chartMarks, placedMarks, placeOf, ringPoint, RING, signIndex, unwound } from './moon-ring';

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

  it('keeps every symbol in its own sign, and clear of the others, however crowded the sky', () => {
    const crowded = [
      [10, 11, 12, 200], [358, 359, 0, 1, 2], [29.9, 30, 30.1], [5], [], Array.from({ length: 10 }, () => 100),
      Array.from({ length: 6 }, (_, index) => 330 + index * 5.9), Array.from({ length: 10 }, (_, index) => index * 3),
    ];
    // A spread of made-up skies: ten symbols, some of them close together.
    for (let sky = 0; sky < 400; sky += 1) crowded.push(Array.from({ length: 10 }, (_, body) => (sky * 7.3 + body * body * (sky % 13)) % 360));
    for (const lons of crowded) {
      const marks = placedMarks(lons);
      expect(marks).toHaveLength(lons.length);
      marks.forEach((mark, index) => {
        expect(signIndex(mark.lon)).toBe(signIndex(lons[index]));
        const [x, y] = ringPoint(mark.lon, mark.radius);
        for (const [other, { lon, radius, scale }] of marks.entries()) {
          if (other === index) continue;
          const [ox, oy] = ringPoint(lon, radius);
          // A symbol is 8 units across at its full size (chartMarks).
          expect(Math.hypot(ox - x, oy - y)).toBeGreaterThan(8 * (scale + mark.scale) / 2 - 0.6);
        }
      });
    }
    // Alone, a symbol stands at its own degree.
    expect(placedMarks([195])[0]).toEqual({ lon: 195, radius: RING.symbols, scale: 1 });
  });

  it('cuts the Moon’s degree off and never rounds it up to the next', () => {
    expect(unwound([128.9964, 142.2, 1.5])).toEqual([128.99, 142.2, 361.5]);
  });

  it('draws the planets of a chart and leaves out its angles and nodes', () => {
    // Without a birth time the Moon stands in the ring only where the whole day kept it in one sign.
    expect(chartMarks([{ body: 'Moon', lon: 15 }], false)).not.toBe('');
    expect(chartMarks([{ body: 'Moon', lon: 25 }], false)).toBe('');
    expect(chartMarks([{ body: 'Moon', lon: 25 }])).not.toBe('');
    const marks = chartMarks([
      { body: 'Sun', lon: 195 }, { body: 'Moon', lon: 16 }, { body: 'Ascendant', lon: 281 }, { body: 'North Node', lon: 206 }, { body: 'Mars', lon: Number.NaN },
    ]);
    expect(marks.match(/moon-ring__up/gu)).toHaveLength(2);
    expect(marks).not.toMatch(/undefined|NaN/u);
  });
});

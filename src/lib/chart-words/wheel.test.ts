import { describe, expect, it } from 'vitest';
import { HOUSE, HUB, at, geometry, mod, placeWordSize, seatsFor, spread, turnOf, turnsFor } from './wheel';

const SYMBOL = 32;
const point = (offset: number, radius: number) => at(-offset, radius);
const apart = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('where the wheel puts things', () => {
  it('has the Ascendant at the left and turns the zodiac counterclockwise', () => {
    const [x, y] = at(turnOf(100, 100), 10);
    expect(x).toBeCloseTo(-10);
    expect(y).toBeCloseTo(0);
    // A quarter on, the fourth place, is at the bottom.
    const [bx, by] = at(turnOf(190, 100), 10);
    expect(bx).toBeCloseTo(0);
    expect(by).toBeCloseTo(10);
    expect(geometry(0).wedge(0, 86, 222)).toMatch(/^M.*A222 222.*A86 86.*Z$/u);
  });
});

describe('seats for the symbols of one sign', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])('seats %i without overlap, inside its ring, in order', (count) => {
    const { seats, scale } = seatsFor(count);
    expect(seats).toHaveLength(count);
    const radius = SYMBOL * scale / 2;
    const points = seats.map((s) => point(s.offset, s.radius));
    for (let i = 0; i < count; i += 1) {
      expect(seats[i].radius + radius).toBeLessThanOrEqual(HOUSE);
      expect(seats[i].radius - radius).toBeGreaterThanOrEqual(HUB);
      for (let j = i + 1; j < count; j += 1) expect(apart(points[i], points[j])).toBeGreaterThanOrEqual(radius * 2 - 0.5);
      if (i) expect(seats[i].offset).toBeGreaterThanOrEqual(seats[i - 1].offset);
    }
  });

  it('keeps at least three units of clear sky between symbols in a crowded sign', () => {
    for (let count = 4; count <= 11; count += 1) {
      const { seats, scale } = seatsFor(count);
      const points = seats.map((s) => point(s.offset, s.radius));
      for (let i = 0; i < count; i += 1) {
        for (let j = i + 1; j < count; j += 1) expect(apart(points[i], points[j]) - SYMBOL * scale, `${count}: ${i} and ${j}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps clear of the next sign, however many either holds', () => {
    for (let here = 1; here <= 11; here += 1) {
      for (let next = 1; next <= 11; next += 1) {
        const [a, b] = [seatsFor(here), seatsFor(next)];
        const room = (a.scale + b.scale) * SYMBOL / 2 - 0.5;
        for (const one of a.seats) {
          for (const two of b.seats) {
            expect(apart(point(one.offset, one.radius), point(two.offset + 30, two.radius)), `${here} beside ${next}`).toBeGreaterThanOrEqual(room);
          }
        }
      }
    }
  });

  it('keeps every seat within its own sign, give or take the edge of a symbol', () => {
    for (let count = 1; count <= 11; count += 1) {
      const { seats, scale } = seatsFor(count);
      for (const s of seats) {
        const edge = Math.abs(s.radius * Math.sin(s.offset * Math.PI / 180)) + SYMBOL * scale / 2;
        const border = s.radius * Math.sin(15 * Math.PI / 180);
        expect(edge - border).toBeLessThanOrEqual(5);
      }
    }
  });
});

describe('symbols at their own degrees', () => {
  const clear = (lons: number[]) => {
    const out = spread(lons);
    const points = out.map((row) => at(turnOf(row.lon, 0), row.radius));
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) expect(apart(points[i], points[j])).toBeGreaterThanOrEqual(SYMBOL - 0.5);
    }
    return out;
  };

  it('leaves symbols with room where they are', () => {
    const lons = [10, 60, 200, 300];
    const out = clear(lons);
    expect(out.map((row) => row.lon)).toEqual(lons);
    expect(out.every((row) => row.moved === 0 && row.radius === 141)).toBe(true);
  });

  it('puts a close neighbour in the second row without moving it', () => {
    const out = clear([100, 104]);
    expect(out.map((row) => row.radius)).toEqual([141, 106]);
    expect(out.map((row) => row.moved)).toEqual([0, 0]);
  });

  it('eases a crowd apart evenly, across 0° Aries too', () => {
    const out = clear([352, 355, 358, 1, 3, 6, 8]);
    expect(out.some((row) => Math.abs(row.moved) > 5)).toBe(true);
    expect(Math.max(...out.map((row) => Math.abs(row.moved)))).toBeLessThan(26);
  });

  it('survives identical longitudes, one symbol and none', () => {
    clear([120, 120, 120]);
    expect(spread([5])).toEqual([{ lon: 5, radius: 141, moved: 0 }]);
    expect(spread([])).toEqual([]);
  });
});

describe('how the wheel turns from card to card', () => {
  it('brings each slice to the bottom', () => {
    const slices = [10, 200, 350, 40, 40, 100, 220];
    turnsFor(slices, 4).forEach((turn, n) => {
      const left = mod(slices[n] + turn, 360);
      expect(Math.min(left, 360 - left)).toBeLessThan(0.001);
    });
  });

  it('takes the short way first and then always the same way round', () => {
    const turns = turnsFor([0, 100, 300, 20, 350, 350, 320, 200], 4);
    for (let n = 1; n < 4; n += 1) expect(Math.abs(turns[n] - turns[n - 1])).toBeLessThanOrEqual(200);
    for (let n = 4; n < turns.length; n += 1) expect(turns[n]).toBeGreaterThanOrEqual(turns[n - 1]);
  });
});

describe('words in narrow places', () => {
  it('shrinks a long word, then leaves it out', () => {
    expect(placeWordSize('fun', 30)).toBe(22.5);
    expect(placeWordSize('yourself', 24)).toBeLessThan(22.5);
    expect(placeWordSize('yourself', 24)).toBeGreaterThanOrEqual(14);
    expect(placeWordSize('yourself', 12)).toBe(0);
  });
});

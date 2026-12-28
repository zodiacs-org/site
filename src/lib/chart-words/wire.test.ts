import { describe, expect, it } from 'vitest';
import { HOUSE, HUB, RIM, at, mod, seatsFor } from './wheel';
import { enlarged, isWide, litAside, wayOut, wideStage, wirePath, type Spot } from './wire';

const SIZES = [[900, 540], [900, 700], [920, 640], [1024, 768], [1180, 820], [1280, 640], [1366, 768], [1440, 900], [1536, 730], [1920, 1080], [2560, 1300], [3440, 1440]] as const;
const numbers = (path: string) => [...path.matchAll(/-?\d+(?:\.\d+)?/gu)].map(([value]) => Number(value));

describe('the reader on a wide screen', () => {
  it('stands the whole chart beside its card, inside every window, under the bar and clear of the arrows', () => {
    for (const [width, height] of SIZES) {
      const stage = wideStage(width, height);
      const name = `${width}x${height}`;
      expect(stage.x - stage.r, name).toBeGreaterThanOrEqual(20);
      expect(stage.x + stage.r + 40, name).toBeLessThanOrEqual(stage.cardLeft);
      expect(stage.cardLeft + stage.cardWidth, name).toBeLessThanOrEqual(width - 20);
      expect(stage.y - stage.r - 16, name).toBeGreaterThanOrEqual(40);
      expect(stage.y + stage.r, name).toBeLessThanOrEqual(height - 8);
      expect(stage.cardTop, name).toBeGreaterThanOrEqual(64);
      expect(stage.cardTop + stage.cardHeight + 56, name).toBeLessThanOrEqual(height);
      expect(stage.scale * (RIM + 2), name).toBeCloseTo(stage.r, 6);
    }
    // From the width the page itself calls wide; a phone on its side keeps the phone's reader.
    expect(isWide(920, 620)).toBe(true);
    expect([isWide(844, 1100), isWide(932, 430), isWide(1366, 500)]).toEqual([false, false, false]);
  });

  it('gives both more room as the window grows', () => {
    const [small, large] = [wideStage(1024, 768), wideStage(1440, 900)];
    expect(large.r).toBeGreaterThan(small.r);
    expect(large.cardWidth).toBeGreaterThan(small.cardWidth);
  });

  it('runs the line from the slice round the rim the shorter way and ends at the card, wherever the slice stands', () => {
    const stage = wideStage(1440, 900);
    for (let turn = -180; turn < 360; turn += 7.5) {
      const [, outer] = wirePath(stage, { turn, radius: 126, scale: 1 }, [], HOUSE, turn);
      const [x, y] = numbers(outer);
      const [dx, dy] = at(turn, RIM * stage.scale + 3);
      expect(Math.hypot(x - stage.x - dx, y - stage.y - dy), String(turn)).toBeLessThan(0.02);
      expect(outer.endsWith(`L${(stage.cardLeft - 9).toFixed(2)} ${stage.y.toFixed(2)}`), String(turn)).toBe(true);
      const arc = /A([\d.]+) [\d.]+ 0 (\d) (\d)/u.exec(outer);
      const away = mod(turn + 90 + 180, 360) - 180;
      if (!arc) { expect(Math.abs(away), String(turn)).toBeLessThan(5); continue; }
      expect(arc[2], 'never the long way').toBe('0');
      // Past three o'clock towards the bottom the line comes back up, against the clock; above it, down, with the clock.
      expect(arc[3], String(turn)).toBe(away > 0 ? '0' : '1');
      expect(Number(arc[1])).toBeGreaterThan(RIM * stage.scale + 10);
    }
  });

  it('leaves the symbol, the words, the open centre and every other symbol free', () => {
    const stage = wideStage(1440, 900);
    const radii = (path: string) => { const n = numbers(path); return Array.from({ length: n.length / 2 }, (_, i) => Math.hypot(n[2 * i] - stage.x, n[2 * i + 1] - stage.y) / stage.scale); };
    const inner = (radius: number, ...others: Spot[]) => wirePath(stage, { turn: 40, radius, scale: 1 }, others, HOUSE, 40)[0];
    // Beside the open centre there is no room for a first piece; a symbol further out has one on each side.
    expect(radii(inner(108)).map(Math.round)).toEqual([131, HOUSE]);
    expect(radii(inner(126)).map(Math.round)).toEqual([HUB - 4, 103, 149, HOUSE]);
    // No line across a neighbour, whichever side of it the symbol stands on. One further along the circle is in nobody's way.
    expect(inner(141, { turn: 45, radius: 106, scale: 1 })).toBe('M0 0');
    expect(inner(106, { turn: 43, radius: 141, scale: 1 })).toBe('M0 0');
    expect(radii(inner(126, { turn: 60, radius: 106, scale: 1 }, { turn: 20, radius: 141, scale: 1 })).map(Math.round)).toEqual([HUB - 4, 103, 149, HOUSE]);
  });

  it('enlarges a symbol without pushing it over its neighbours, however many share its sign', () => {
    for (let count = 1; count <= 11; count += 1) {
      const { seats, scale } = seatsFor(count);
      const spots = seats.map(({ offset, radius }) => ({ turn: offset, radius, scale }));
      spots.forEach((spot, i) => spots.forEach((other, j) => {
        if (i === j) return;
        const [[x1, y1], [x2, y2]] = [at(spot.turn, spot.radius), at(other.turn, other.radius)];
        const over = 16 * enlarged(spot) + 16 * scale - Math.hypot(x1 - x2, y1 - y2);
        expect(over, `${count} in a sign, ${i} over ${j}`).toBeLessThan(2.6);
      }));
    }
  });

  it('leaves the rim in the symbol\'s own sign, also when close neighbours have moved it past the edge', () => {
    expect(wayOut(120, 128)).toBe(128);
    expect(wayOut(120, 138)).toBe(132.5);
    expect(wayOut(-5, 336)).toBe(-17.5);
    expect(wayOut(350, 9)).toBe(362.5);
  });

  it('lights a slice, and all of a symbol that stands at its edge', () => {
    expect(litAside(120, 120)).toEqual([-15, 15]);
    expect(litAside(120, 128)).toEqual([-15, 16]);
    expect(litAside(-5, 340)).toEqual([-23, 15]);
    expect(litAside(350, 4.5)).toEqual([-15, 22.5]);
  });
});

import { describe, expect, it } from 'vitest';
import { HOUSE, HUB, RIM, SELECTED, at, mod } from './wheel';
import { isWide, litAside, wideStage, wirePath } from './wire';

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
      const [, outer] = wirePath(stage, turn, SELECTED, HOUSE);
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

  it('leaves the symbol, the words and the open centre free', () => {
    const stage = wideStage(1440, 900);
    const radii = (path: string) => { const n = numbers(path); return Array.from({ length: n.length / 2 }, (_, i) => Math.hypot(n[2 * i] - stage.x, n[2 * i + 1] - stage.y) / stage.scale); };
    // Beside the open centre there is no room for a first piece; a symbol further out has one on each side.
    expect(radii(wirePath(stage, 40, SELECTED, HOUSE)[0]).map(Math.round)).toEqual([SELECTED + 23, HOUSE]);
    expect(radii(wirePath(stage, 40, 126, HOUSE)[0]).map(Math.round)).toEqual([HUB - 4, 103, 149, HOUSE]);
    expect(wirePath(stage, 40, 141, HOUSE)[0].match(/M/gu)).toHaveLength(1);
    // A symbol that stands behind another has no line across its neighbour.
    expect(radii(wirePath(stage, 40, 126, HOUSE, false)[0]).map(Math.round)).toEqual([149, HOUSE]);
  });

  it('lights a slice, and all of a symbol that stands at its edge', () => {
    expect(litAside(120, 120)).toEqual([-15, 15]);
    expect(litAside(120, 128)).toEqual([-15, 16]);
    expect(litAside(-5, 340)).toEqual([-23, 15]);
    expect(litAside(350, 4.5)).toEqual([-15, 22.5]);
  });
});

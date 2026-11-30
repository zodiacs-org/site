import { describe, expect, it } from 'vitest';
import { NAME_TIER_ORDER, hairlineCrossings, layoutMapNames, nameMetrics, type MapName, type NameLayout, type NameMetrics } from './labels';

const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
const WIDTH = 720;
const x = (lon: number) => ((lon + 180) / 360) * WIDTH;
/** The map's smallest and largest names: on a wide screen and on a phone. */
const WIDE = nameMetrics('wide', WIDTH);
const COMPACT = nameMetrics('compact', WIDTH);

/** A small seeded generator, so every run tries the same charts. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function overlaps(layout: NameLayout): string[] {
  const found: string[] = [];
  layout.names.forEach((a, i) => layout.names.slice(i + 1).forEach((b) => {
    if (a.row === b.row && a.left < b.left + b.width && b.left < a.left + a.width) found.push(`${a.key}/${b.key}`);
  }));
  return found;
}

function check(names: MapName[], metrics: NameMetrics): NameLayout {
  const layout = layoutMapNames(names, metrics);
  expect(layout.names.map((name) => name.key)).toEqual(names.map((name) => name.key));
  expect(overlaps(layout), JSON.stringify(names)).toEqual([]);
  for (const name of layout.names) {
    expect(name.width).toBeCloseTo(name.text.length * metrics.charWidth, 6);
    expect(name.left).toBeGreaterThanOrEqual(metrics.inset - 1e-9);
    expect(name.left + name.width).toBeLessThanOrEqual(metrics.width - metrics.inset + 1e-9);
    expect(name.row).toBeGreaterThanOrEqual(0);
    expect(name.row).toBeLessThan(layout.rows);
    // Beside its own line, on one side or the other.
    const beside = Math.abs(name.left - (name.x + metrics.lead)) < 1e-9 || Math.abs(name.left + name.width - (name.x - metrics.lead)) < 1e-9;
    expect(beside, `${name.key} at ${name.x}`).toBe(true);
  }
  expect(new Set(layout.names.map((name) => name.row)).size).toBe(layout.rows);
  return layout;
}

describe('the names above the astrocartography map', () => {
  // The overhead lines of 15 May 1990, 12:00, London, where four names used to pile up over North America.
  const MAY_1990 = [14.1, -99.0, -1.4, -25.5, -48.0, 62.5, -100.7, -117.9, -112.4, -169.7];
  const names = (longitudes: number[]): MapName[] => longitudes.map((lon, i) => ({ key: BODIES[i], text: BODIES[i], x: x(lon) }));

  it.each([['wide', WIDE, 2], ['compact', COMPACT, 3]] as const)('keeps every name clear of the others (%s)', (_, metrics, rows) => {
    const layout = check(names(MAY_1990), metrics);
    expect(hairlineCrossings(layout)).toBe(0);
    expect(layout.rows).toBe(rows);
    // Uranus and Neptune stand to the left of their lines, so Saturn and the Moon keep the right.
    const side = (key: string) => { const name = layout.names.find((entry) => entry.key === key)!; return name.left < name.x ? 'left' : 'right'; };
    expect(['Uranus', 'Neptune', 'Saturn', 'Moon'].map(side)).toEqual(['left', 'left', 'right', 'right']);
  });

  it('keeps a gap between names wider than the space a hairline needs, at every size', () => {
    expect(NAME_TIER_ORDER).toEqual(['wide', 'medium', 'narrow', 'compact']);
    for (const tier of NAME_TIER_ORDER) {
      const metrics = nameMetrics(tier, WIDTH);
      expect(metrics.gap, tier).toBeGreaterThanOrEqual(metrics.lead * 2 - 1e-9);
      expect(hairlineCrossings(check(names(MAY_1990), metrics)), tier).toBe(0);
    }
  });

  it('gives the same rows whatever order the lines come in', () => {
    const listed = names(MAY_1990);
    const forward = layoutMapNames(listed, WIDE);
    const backward = layoutMapNames([...listed].reverse(), WIDE);
    const byKey = (layout: NameLayout) => Object.fromEntries(layout.names.map((name) => [name.key, [name.row, name.left]]));
    expect(byKey(backward)).toEqual(byKey(forward));
    expect(backward.rows).toBe(forward.rows);
  });

  it('stacks ten lines on one meridian in ten rows', () => {
    // Away from the edges a name stands on each side of the line, so ten names take five rows.
    for (const [lon, rows] of [[-180, 10], [-179.5, 10], [0, 5], [179.5, 10]]) {
      const layout = check(names(BODIES.map(() => lon)), WIDE);
      expect(layout.rows, String(lon)).toBe(rows);
      expect(hairlineCrossings(layout)).toBe(0);
    }
  });

  it('lays out a lone name, and nothing at all', () => {
    expect(layoutMapNames([], WIDE)).toEqual({ rows: 0, names: [] });
    const [sun] = check([{ key: 'Sun', text: 'Sun', x: 300 }], WIDE).names;
    expect(sun.row).toBe(0);
    expect(sun.left).toBeCloseTo(300 + WIDE.lead, 6);
    // At the right edge the name stands to the left of its line.
    const [edge] = check([{ key: 'Neptune', text: 'Neptune', x: 715 }], WIDE).names;
    expect(edge.left + edge.width).toBeCloseTo(715 - WIDE.lead, 6);
  });

  it.each([['wide', WIDE], ['compact', COMPACT]] as const)('never overlaps two names, or crosses one with a hairline, over 1,500 seeded charts (%s)', { timeout: 30_000 }, (_, metrics) => {
    const random = seeded(20261130);
    let crossed = 0;
    for (let trial = 0; trial < 1500; trial += 1) {
      // Some charts spread the lines out; some crowd several into a few degrees, as a stellium does.
      const crowd = random() * 360 - 180;
      const longitudes = BODIES.map(() => (random() < 0.45 ? crowd + (random() - 0.5) * 30 : random() * 360 - 180))
        .map((lon) => ((((lon + 180) % 360) + 360) % 360) - 180);
      const shown = names(longitudes).filter(() => random() < 0.9);
      crossed += hairlineCrossings(check(shown, metrics)) > 0 ? 1 : 0;
    }
    expect(crossed).toBe(0);
  });
});

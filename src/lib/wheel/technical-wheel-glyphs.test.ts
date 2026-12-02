/**
 * The exported sheets' wheel (ZOD-414): Saturn and Jupiter in their
 * traditional forms, and each Rx mark beside its own planet.
 */
import { describe, expect, it } from 'vitest';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import TechnicalWheel, { TECHNICAL_PLANET_GLYPH, technicalRxRadius } from './TechnicalWheel';
import { PLANET_GLYPH } from '../glyphs/paths';

const SIZE = 420;
const geometry = { rBodies: SIZE * 0.31, bodyRadius: SIZE * 0.029, size: SIZE };

describe('technical wheel glyphs', () => {
  it('draws Saturn and Jupiter in their own forms and every other body as the shared glyphs do', () => {
    expect(TECHNICAL_PLANET_GLYPH.Saturn).not.toBe(PLANET_GLYPH.Saturn);
    expect(TECHNICAL_PLANET_GLYPH.Jupiter).not.toBe(PLANET_GLYPH.Jupiter);
    for (const body of Object.keys(PLANET_GLYPH).filter((name) => name !== 'Saturn' && name !== 'Jupiter')) {
      expect(TECHNICAL_PLANET_GLYPH[body]).toBe(PLANET_GLYPH[body]);
    }
    const markup = render(h(TechnicalWheel, { bodies: [{ body: 'Saturn', lon: 61 }, { body: 'Jupiter', lon: 237 }] }));
    expect(markup).toContain(TECHNICAL_PLANET_GLYPH.Saturn);
    expect(markup).toContain(TECHNICAL_PLANET_GLYPH.Jupiter);
  });
});

describe('technical wheel Rx marks', () => {
  it('sit just inside their planet, or just outside it where a house number sits', () => {
    const inside = technicalRxRadius(100, [], geometry);
    expect(inside).toBeLessThan(geometry.rBodies - geometry.bodyRadius);
    expect(technicalRxRadius(100, [280], geometry)).toBe(inside);
    expect(technicalRxRadius(100, [101], geometry)).toBeGreaterThan(geometry.rBodies + geometry.bodyRadius);
  });

  it('stay on their own planet’s radius, nearer it than any other planet, when two retrograde planets crowd', () => {
    // Jupiter and Neptune about a degree apart, both retrograde, as in the chart that showed the problem.
    const bodies = [
      { body: 'Jupiter', lon: 237.65, retrograde: true },
      { body: 'Neptune', lon: 240.82, retrograde: true },
      { body: 'Sun', lon: 95.9 },
    ];
    const markup = render(h(TechnicalWheel, { bodies, asc: 103.5, size: SIZE }));
    const marker = (body: string) => {
      const group = markup.split(`data-technical-body="${body}"`)[1];
      const [, cx, cy] = /<circle cx="([\d.-]+)" cy="([\d.-]+)"/.exec(group)!;
      return { x: Number(cx), y: Number(cy) };
    };
    const rx = (body: string) => {
      const match = new RegExp(`<text x="([\\d.-]+)" y="([\\d.-]+)"[^>]*data-body-rx="${body}"`).exec(markup)!;
      return { x: Number(match[1]), y: Number(match[2]) };
    };
    const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const centre = { x: SIZE / 2, y: SIZE / 2 };
    for (const [own, other] of [['Jupiter', 'Neptune'], ['Neptune', 'Jupiter']] as const) {
      const mark = rx(own);
      expect(distance(mark, marker(own))).toBeLessThan(distance(mark, marker(other)));
      // On the line from the wheel's centre through its own marker.
      const toMarker = Math.atan2(marker(own).y - centre.y, marker(own).x - centre.x);
      const toMark = Math.atan2(mark.y - centre.y, mark.x - centre.x);
      expect(Math.abs(toMarker - toMark)).toBeLessThan(1e-6);
    }
    expect(markup).not.toContain('data-body-rx="Sun"');
  });
});

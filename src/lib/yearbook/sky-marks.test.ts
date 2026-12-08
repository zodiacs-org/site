import { describe, expect, it } from 'vitest';
import eclipsesData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import type { EclipseRecord } from '../upcoming';
import { refineRetrogradeWindows } from '../nasa-instants';
import { bodyLongitude } from '../engine/full';
import type { BodyName } from '../engine/types';
import { SIGNS } from '../signs';
import {
  datePosition,
  eclipseMarks,
  monthPosition,
  orbitPaths,
  pathLongitude,
  PLANET_SIGN,
  plateAngle,
  positionAtFraction,
  retrogradeLoops,
  splinePath,
  stillMarks,
} from './sky-marks';

const ECLIPSES = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
const RETROGRADES = refineRetrogradeWindows(skyData.retrogrades);
const longitudeAt = (planet: string, at: Date) => bodyLongitude(planet as BodyName, at);

describe('the almanac’s sky marks', () => {
  it('places an instant by its month and how far through that month it falls', () => {
    expect(monthPosition('2027-01-01T00:00:00Z')).toBe(0);
    expect(monthPosition('2027-02-01T00:00:00Z')).toBe(1);
    expect(monthPosition('2027-02-15T00:00:00Z')).toBe(1.5);
    expect(monthPosition('2027-12-31T23:59:59Z')).toBeLessThan(12);
    expect(monthPosition('2027-12-31T23:59:59Z')).toBeGreaterThan(11.99);
    expect(monthPosition('2026-12-31T23:59:59Z')).toBeNull();
    expect(monthPosition('2028-01-01T00:00:00Z')).toBeNull();
    expect(datePosition('2027-02-06')).toBe(1 + 5.5 / 28);
    expect(datePosition('2026-02-06')).toBeNull();
    // January sits at twelve o'clock, April at three, July at six.
    expect(plateAngle(0)).toBeCloseTo(-Math.PI / 2, 12);
    expect(plateAngle(3)).toBeCloseTo(0, 12);
    expect(plateAngle(6)).toBeCloseTo(Math.PI / 2, 12);
    // The year cursor moves at one speed in time and keeps to the months.
    expect(positionAtFraction(0)).toBe(0);
    expect(positionAtFraction(31 / 365)).toBeCloseTo(1, 9);
    const steps = Array.from({ length: 101 }, (_, index) => positionAtFraction(index / 100));
    for (let index = 1; index < steps.length; index += 1) expect(steps[index]).toBeGreaterThan(steps[index - 1]);
    expect(steps.at(-1)).toBeLessThan(12);
  });

  it('holds the five eclipses of 2027 to eclipses.json, in date order', () => {
    const marks = eclipseMarks(ECLIPSES);
    const year = ECLIPSES.filter((eclipse) => eclipse.peak.startsWith('2027-'));
    expect(marks).toHaveLength(5);
    expect(marks.map((mark) => mark.at)).toEqual(year.map((eclipse) => eclipse.peak).sort());
    for (const mark of marks) {
      const record = year.find((eclipse) => eclipse.peak === mark.at)!;
      expect(mark.lon).toBe(record.lon);
      expect(mark.sign).toBe(record.sign);
      expect(mark.type).toBe(record.type);
      expect(mark.kind).toBe(record.kind);
      expect(mark.month).toBe(Number(record.peak.slice(5, 7)) - 1);
      expect(mark.position).toBe(monthPosition(record.peak));
    }
    expect(marks.map((mark) => [mark.type, mark.kind, mark.month])).toEqual([
      ['solar', 'annular', 1],
      ['lunar', 'penumbral', 1],
      ['lunar', 'penumbral', 6],
      ['solar', 'total', 7],
      ['lunar', 'penumbral', 7],
    ]);
  });

  it('finds Mercury’s three loops of 2027 and the months each runs through', () => {
    const loops = retrogradeLoops(RETROGRADES);
    expect(loops.map((loop) => [loop.from.slice(0, 10), loop.to.slice(0, 10), loop.months])).toEqual([
      ['2027-02-09', '2027-03-03', [1, 2]],
      ['2027-06-10', '2027-07-04', [5, 6]],
      ['2027-10-07', '2027-10-28', [9]],
    ]);
    for (const loop of loops) {
      expect(loop.planet).toBe('Mercury');
      expect(loop.start).toBe(monthPosition(loop.from));
      expect(loop.end).toBe(monthPosition(loop.to));
      expect(loop.end).toBeGreaterThan(loop.start);
    }
    // A loop that turns back the year before belongs to that year's almanac.
    expect(retrogradeLoops(RETROGRADES, 'Jupiter').map((loop) => loop.from.slice(0, 10))).toEqual([]);
    expect(retrogradeLoops(RETROGRADES, 'Mars').map((loop) => loop.from.slice(0, 10))).toEqual(['2027-01-10']);
  });

  it('draws the spline through every point, flat between equal neighbours and never past the two points it joins', () => {
    const values = [7.1, 7.6, 6.4, 5.4, 5.4, 6.8, 8.2, 8.6, 7.3, 3.4, 5.9, 6.6];
    const points = values.map((value, index) => [index * 60 + 30, 166 - value * 14] as const);
    const path = splinePath(points);
    const numbers = (path.match(/-?\d+(?:\.\d+)?/gu) ?? []).map(Number);
    expect(path.startsWith(`M${points[0][0]} ${Math.round(points[0][1] * 100) / 100}`)).toBe(true);
    const segments = path.split(' C').slice(1).map((segment) => segment.trim().split(/\s+/u).map(Number));
    expect(segments).toHaveLength(points.length - 1);
    for (const [index, [, c1y, , c2y, x, y]] of segments.entries()) {
      const [, y1] = points[index];
      const [x2, y2] = points[index + 1];
      expect(x).toBe(x2);
      expect(y).toBeCloseTo(y2, 2);
      for (const control of [c1y, c2y]) {
        expect(control).toBeGreaterThanOrEqual(Math.min(y1, y2) - 0.01);
        expect(control).toBeLessThanOrEqual(Math.max(y1, y2) + 0.01);
      }
      if (y1 === y2) expect([c1y, c2y]).toEqual([y1, y1].map((value) => Math.round(value * 100) / 100));
    }
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(splinePath([])).toBe('');
    expect(splinePath([[10, 20]])).toBe('M10 20');
  });

  it('samples the slow planets from the longitude function it is given, and reads a path across 0° Aries the short way', () => {
    const paths = orbitPaths(longitudeAt);
    expect(paths.map((path) => path.planet)).toEqual(['Jupiter', 'Saturn', 'Uranus']);
    for (const path of paths) expect(path.lons).toHaveLength(25);
    const sign = (lon: number) => SIGNS[Math.floor(lon / 30)].slug;
    const [jupiter, saturn, uranus] = paths;
    // Jupiter opens 2027 in Leo and enters Virgo on 26 July; Saturn stays in Aries and Uranus in Gemini.
    expect(sign(jupiter.lons[0])).toBe('leo');
    expect(sign(jupiter.lons.at(-1)!)).toBe('virgo');
    expect(sign(pathLongitude(jupiter.lons, 200 / 365))).toBe('leo');
    expect(sign(pathLongitude(jupiter.lons, 215 / 365))).toBe('virgo');
    expect(new Set(saturn.lons.map(sign))).toEqual(new Set(['aries']));
    expect(new Set(uranus.lons.map(sign))).toEqual(new Set(['gemini']));
    expect(stillMarks(longitudeAt).map(({ planet, lon }) => [planet, sign(lon)])).toEqual([['Neptune', 'aries'], ['Pluto', 'aquarius']]);
    expect(pathLongitude([359, 1], 0.5)).toBeCloseTo(0, 9);
    expect(pathLongitude([1, 359], 0.25)).toBeCloseTo(0.5, 9);
    expect(pathLongitude([10, 20, 30], 1)).toBe(30);
  });

  it('gives each planet the hue of the sign it rules', () => {
    expect(Object.keys(PLANET_SIGN)).toEqual(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
    for (const [planet, slug] of Object.entries(PLANET_SIGN)) {
      const ruled = SIGNS.find((sign) => sign.slug === slug)!;
      expect(ruled.ruler, planet).toBe(planet);
    }
  });
});

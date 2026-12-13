/**
 * Where the 2027 sky everyone shares sits on the almanac's instruments: the
 * Meridian Plate in the hero, the cover's plate and the cadence ribbon.
 * Pure and engine-free. Every instrument reads the year as twelve equal
 * months, January at twelve o'clock on a plate and at the left of the
 * ribbon, so a date's place is its month and how far through that month it
 * falls (a "month position", 0 to 12). The eclipses come from
 * src/data/eclipses.json, the retrograde loops from the page's retrograde
 * table (src/data/sky.json, NASA-refined on the page) and the slow planets'
 * paths from a longitude function the caller supplies (the engine, at build
 * time), so nothing here computes the sky. Every value import names its
 * file, so the share function (the cover card's preview image) loads it as
 * it is.
 */
import type { EclipseRecord } from '../upcoming';
import type { SkyRetrograde } from '../year-sky/general';
import { ALMANAC_YEAR } from './edition.js';

const DAY_MS = 86_400_000;
const TAU = Math.PI * 2;

/** The sign each planet rules (its modern ruler's sign): the hue a planet's mark wears on the instruments. */
export const PLANET_SIGN: Readonly<Record<string, string>> = Object.freeze({
  Sun: 'leo',
  Moon: 'cancer',
  Mercury: 'gemini',
  Venus: 'taurus',
  Mars: 'aries',
  Jupiter: 'sagittarius',
  Saturn: 'capricorn',
  Uranus: 'aquarius',
  Neptune: 'pisces',
  Pluto: 'scorpio',
});

/** The planets whose year-long path the plate draws on its own orbit, and the two it marks still. */
export const ORBIT_PLANETS = ['Jupiter', 'Saturn', 'Uranus'] as const;
export const STILL_PLANETS = ['Neptune', 'Pluto'] as const;
export type OrbitPlanet = typeof ORBIT_PLANETS[number];
export type StillPlanet = typeof STILL_PLANETS[number];

function instant(at: string | number | Date): number {
  const ms = at instanceof Date ? at.getTime() : typeof at === 'number' ? at : Date.parse(at);
  if (!Number.isFinite(ms)) throw new RangeError('Not an instant.');
  return ms;
}

function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/**
 * An instant's month position in the year, on the UTC clock: the month index
 * plus how far through that month it falls, so 1 January 00:00 is 0, 1
 * February 00:00 is 1 and the last instant of the year is just under 12.
 * Null outside the year.
 */
export function monthPosition(at: string | number | Date, year: number = ALMANAC_YEAR): number | null {
  const ms = instant(at);
  const date = new Date(ms);
  if (date.getUTCFullYear() !== year) return null;
  const month = date.getUTCMonth();
  return month + (ms - Date.UTC(year, month, 1)) / (daysIn(year, month) * DAY_MS);
}

/** A calendar date's month position, at the middle of its day: 2027-02-06 is 1 + 5.5 / 28. */
export function datePosition(date: string, year: number = ALMANAC_YEAR): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(date);
  if (!match || Number(match[1]) !== year) return null;
  const month = Number(match[2]) - 1;
  return month + (Number(match[3]) - 0.5) / daysIn(year, month);
}

/** The plate's angle for a month position, in radians: January at twelve o'clock, then clockwise, one month to 30°. */
export function plateAngle(position: number): number {
  return (position / 12) * TAU - Math.PI / 2;
}

/** The month position at a fraction of the year's days (0 to 1), for a year cursor moving at one speed in time. */
export function positionAtFraction(fraction: number, year: number = ALMANAC_YEAR): number {
  const start = Date.UTC(year, 0, 1);
  const length = Date.UTC(year + 1, 0, 1) - start;
  const clamped = Math.min(Math.max(fraction, 0), 1 - 1e-9);
  return monthPosition(start + clamped * length, year)!;
}

export interface EclipseMark {
  /** The eclipse's greatest moment, from eclipses.json. */
  at: string;
  type: 'solar' | 'lunar';
  kind: string;
  /** The sign the eclipse falls in, and its ecliptic longitude, as eclipses.json has them. */
  sign: string;
  lon: number;
  degree: number;
  /** The month (0 to 11, UTC) and month position of its greatest moment. */
  month: number;
  position: number;
}

/** The year's eclipses in date order, each with its month and month position. */
export function eclipseMarks(eclipses: readonly EclipseRecord[], year: number = ALMANAC_YEAR): EclipseMark[] {
  return eclipses
    .flatMap((eclipse) => {
      const position = monthPosition(eclipse.peak, year);
      if (position === null) return [];
      return [{
        at: eclipse.peak,
        type: eclipse.type,
        kind: eclipse.kind,
        sign: eclipse.sign,
        lon: eclipse.lon,
        degree: eclipse.degree,
        month: Math.floor(position),
        position,
      }];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

export interface LoopMark {
  planet: string;
  /** The stations: retrograde, then direct. */
  from: string;
  to: string;
  /** Month positions of the two stations; the loop is drawn between them. */
  start: number;
  end: number;
  /** Every month (0 to 11) the loop runs through. */
  months: number[];
}

/** A planet's retrogrades that turn back inside the year (Mercury's three in 2027), clipped to the year's end. */
export function retrogradeLoops(retrogrades: readonly SkyRetrograde[], planet = 'Mercury', year: number = ALMANAC_YEAR): LoopMark[] {
  return retrogrades
    .filter((loop) => loop.planet === planet && monthPosition(loop.from, year) !== null)
    .map((loop) => {
      const start = monthPosition(loop.from, year)!;
      const end = monthPosition(loop.to, year) ?? 12;
      const months: number[] = [];
      for (let month = Math.floor(start); month <= Math.min(11, Math.floor(end)); month += 1) months.push(month);
      return { planet: loop.planet, from: loop.from, to: loop.to, start, end, months };
    })
    .sort((a, b) => a.from.localeCompare(b.from));
}

export interface OrbitPath {
  planet: OrbitPlanet;
  /** Ecliptic longitudes in degrees at evenly spaced instants from 1 January to the next 1 January, both included. */
  lons: number[];
}

export interface StillMark {
  planet: StillPlanet;
  /** The planet's ecliptic longitude at the middle of the year, in degrees. */
  lon: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const norm = (lon: number) => ((lon % 360) + 360) % 360;

/**
 * Jupiter's, Saturn's and Uranus's paths through the year, sampled at
 * `samples` evenly spaced instants, from a longitude function the caller
 * supplies (the engine's, at build time).
 */
export function orbitPaths(longitudeAt: (planet: string, at: Date) => number, year: number = ALMANAC_YEAR, samples = 25): OrbitPath[] {
  if (!Number.isInteger(samples) || samples < 2) throw new RangeError('A path needs at least two samples.');
  const start = Date.UTC(year, 0, 1);
  const length = Date.UTC(year + 1, 0, 1) - start;
  return ORBIT_PLANETS.map((planet) => ({
    planet,
    lons: Array.from({ length: samples }, (_, index) => round2(norm(longitudeAt(planet, new Date(start + (length * index) / (samples - 1)))))),
  }));
}

/** Neptune and Pluto barely move in a year: one longitude each, at the middle of the year. */
export function stillMarks(longitudeAt: (planet: string, at: Date) => number, year: number = ALMANAC_YEAR): StillMark[] {
  const middle = new Date((Date.UTC(year, 0, 1) + Date.UTC(year + 1, 0, 1)) / 2);
  return STILL_PLANETS.map((planet) => ({ planet, lon: round2(norm(longitudeAt(planet, middle))) }));
}

/**
 * A sampled path's longitude at a fraction of the year (0 to 1), read
 * straight between its two nearest samples the short way round, so a path
 * that crosses 0° Aries never swings the long way.
 */
export function pathLongitude(lons: readonly number[], fraction: number): number {
  if (!lons.length) throw new RangeError('An empty path.');
  if (lons.length === 1) return norm(lons[0]);
  const scaled = Math.min(Math.max(fraction, 0), 1) * (lons.length - 1);
  const index = Math.min(Math.floor(scaled), lons.length - 2);
  const from = lons[index];
  const step = ((lons[index + 1] - from + 540) % 360) - 180;
  return norm(from + step * (scaled - index));
}

/**
 * The shared sky as the Meridian Plate draws it, and as compact as the page
 * can hand it to the plate: each eclipse's month position, kind and sign,
 * each loop's two month positions (to four places, a few minutes), and the
 * slow planets' paths.
 */
export interface PlateMarks {
  eclipses: { position: number; type: 'solar' | 'lunar'; sign: string }[];
  loops: { start: number; end: number }[];
  orbits: OrbitPath[];
  still: StillMark[];
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

export function plateMarks(eclipses: readonly EclipseMark[], loops: readonly LoopMark[], orbits: readonly OrbitPath[], still: readonly StillMark[]): PlateMarks {
  return {
    eclipses: eclipses.map(({ position, type, sign }) => ({ position: round4(position), type, sign })),
    loops: loops.map(({ start, end }) => ({ start: round4(start), end: round4(end) })),
    orbits: orbits.map(({ planet, lons }) => ({ planet, lons: [...lons] })),
    still: still.map(({ planet, lon }) => ({ planet, lon })),
  };
}

/**
 * The month under a point of a round plate, from the point's offset from the
 * plate's centre as fractions of its width (-0.5 to 0.5 across): January at
 * twelve o'clock, clockwise; -1 near the centre or past the rim.
 */
export function monthAtPoint(u: number, v: number): number {
  const distance = Math.hypot(u, v);
  if (distance < 0.14 || distance > 0.5) return -1;
  let degrees = (Math.atan2(v, u) * 180) / Math.PI + 90;
  if (degrees < 0) degrees += 360;
  return Math.floor(degrees / 30) % 12;
}

/**
 * A smooth path through points, as SVG path data: a Catmull-Rom spline with
 * each segment's control points held between the heights of its own two
 * ends. The curve passes through every point, never rises above or dips
 * below the two points it joins, and runs flat between equal neighbours, so
 * a month never looks higher or lower than its number.
 */
export function splinePath(points: readonly (readonly [number, number])[]): string {
  if (!points.length) return '';
  const fixed = (value: number) => String(Math.round(value * 100) / 100);
  let path = `M${fixed(points[0][0])} ${fixed(points[0][1])}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    const low = Math.min(p1[1], p2[1]);
    const high = Math.max(p1[1], p2[1]);
    const clamp = (value: number) => Math.min(Math.max(value, low), high);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6);
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6);
    path += ` C${fixed(c1x)} ${fixed(c1y)} ${fixed(c2x)} ${fixed(c2y)} ${fixed(p2[0])} ${fixed(p2[1])}`;
  }
  return path;
}

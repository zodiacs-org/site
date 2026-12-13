/**
 * The almanac's plate as numbers, for the cover card a reader shares: the
 * story card drawn on their device (./cover-card.ts) and the link's preview
 * image (src/server/result-preview.ts). The cover itself draws the same plate
 * as SVG (src/components/yearbook/AlmanacEmblemPrint.tsx), and
 * ./cover-card.test.ts holds every coordinate here to that drawing.
 *
 * One 240 × 240 box: a ring, a meridian, the ecliptic tilted at the obliquity
 * (23.44°), a horizon leaning with the year score, the year's eclipses on the
 * ring and Mercury's retrogrades just inside it, each at its place in its
 * month, and twelve season rays at the middle of each month, January at
 * twelve o'clock, in the hue of the sign the Sun holds for most of it. A ray
 * the edition holds grows with its month's pace. Pure and engine-free; every
 * value import names its file, so the share function loads it as it is.
 */
import type { EclipseRecord } from '../upcoming';
import type { SkyRetrograde } from '../year-sky/general';
import { MONTH_SEASON_SIGNS } from './edition.js';
import { eclipseMarks, plateAngle, retrogradeLoops } from './sky-marks.js';

/** The plate's box and its parts, in the box's units (AlmanacEmblemPrint's own numbers). */
export const PLATE = Object.freeze({
  box: 240,
  center: 120,
  ring: 84,
  loop: 74,
  rayFrom: 92,
  obliquity: 23.44,
  meridian: 24,
  ecliptic: 34,
  horizon: 19,
  observer: 2.6,
  solar: 3.4,
  core: 1.5,
  lunar: 2.6,
});

/** The shared sky on the plate: each eclipse's month position, kind and sign, and Mercury's loops. */
export interface PlateSkyMarks {
  eclipses: readonly { position: number; type: 'solar' | 'lunar'; sign: string }[];
  loops: readonly { start: number; end: number }[];
}

/** The 2027 sky everyone shares, as the island hands it to the cover: from the committed eclipse and retrograde tables. */
export function plateSkyMarks(eclipses: readonly EclipseRecord[], retrogrades: readonly SkyRetrograde[]): PlateSkyMarks {
  return {
    eclipses: eclipseMarks(eclipses).map(({ position, type, sign }) => ({ position, type, sign })),
    loops: retrogradeLoops(retrogrades).map(({ start, end }) => ({ start, end })),
  };
}

const at = (radius: number, angle: number): [number, number] => [PLATE.center + radius * Math.cos(angle), PLATE.center + radius * Math.sin(angle)];

/** The horizon's lean for a year score, in degrees: (score - 5) × 1.6, at most 8 either way; level without a score. */
export function horizonLean(year: number | null | undefined): number {
  return year === null || year === undefined ? 0 : Math.max(-8, Math.min(8, (year - 5) * 1.6));
}

/** A ray's length: 5 plus 1.3 for each point of pace, 7 for every ray of an even plate, else 6. */
export function rayLength(pace: number | null | undefined, even = false): number {
  return typeof pace === 'number' && Number.isFinite(pace) ? 5 + Math.max(0, Math.min(10, pace)) * 1.3 : even ? 7 : 6;
}

export interface PlateRay {
  index: number;
  /** The season's sign, whose hue the ray wears. */
  sign: string;
  /** A month the edition holds, drawn in full; the others are drawn faint. */
  shown: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** The twelve season rays for each month's pace (null for a month not held), or all even. */
export function plateRays(paces?: readonly (number | null)[] | null, even = false): PlateRay[] {
  return MONTH_SEASON_SIGNS.map((sign, index) => {
    const pace = paces?.[index];
    const shown = typeof pace === 'number' && Number.isFinite(pace);
    const angle = plateAngle(index + 0.5);
    const [x1, y1] = at(PLATE.rayFrom, angle);
    const [x2, y2] = at(PLATE.rayFrom + rayLength(pace, even), angle);
    return { index, sign, shown: shown || even, x1, y1, x2, y2 };
  });
}

/** A link's paces as the plate's twelve: January's alone leaves the other eleven months not held. */
export function platePaces(paces: readonly number[]): (number | null)[] {
  return MONTH_SEASON_SIGNS.map((_, index) => (paces.length === 12 || index === 0 ? paces[index] ?? null : null));
}

export interface PlateEclipse {
  type: 'solar' | 'lunar';
  sign: string;
  cx: number;
  cy: number;
}

/** Each eclipse on the ring at its place in its month. */
export function plateEclipses(marks: PlateSkyMarks | null | undefined): PlateEclipse[] {
  return (marks?.eclipses ?? []).map((eclipse) => {
    const [cx, cy] = at(PLATE.ring, plateAngle(eclipse.position));
    return { type: eclipse.type, sign: eclipse.sign, cx, cy };
  });
}

export interface PlateLoop {
  /** Where the loop starts and ends on its circle, clockwise, and those angles in radians. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  from: number;
  to: number;
}

/** Each of Mercury's retrogrades as a short arc just inside the ring, clockwise, cut at the year's end. */
export function plateLoops(marks: PlateSkyMarks | null | undefined): PlateLoop[] {
  return (marks?.loops ?? []).map((loop) => {
    const from = plateAngle(loop.start);
    const to = plateAngle(Math.min(loop.end, 12));
    const [x1, y1] = at(PLATE.loop, from);
    const [x2, y2] = at(PLATE.loop, to);
    return { x1, y1, x2, y2, from, to };
  });
}

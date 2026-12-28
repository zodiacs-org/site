/**
 * "The Meridian Plate", the 2027 almanac's hero: the sky from one place as an
 * engraved plate, and the year going round it. A field of stars thinning
 * before the edge; a bezel of 144 engraved ticks; the horizon, the meridian
 * and the ecliptic tilted at the obliquity (23.44°); the twelve seasons as
 * arcs in their signs' hues, January at twelve o'clock; Jupiter, Saturn and
 * Uranus on their own tilted orbits, each bead moving the true path it takes
 * through 2027, with Neptune and Pluto marked still on the rim; the year's
 * eclipses on the ring and Mercury's three retrogrades just inside it; and a
 * year cursor that sweeps the ring once in 90 seconds with its date at the
 * tip, each eclipse glinting as the cursor passes it.
 *
 * Every date and longitude comes from the page (src/lib/yearbook/sky-marks.ts
 * through setPlateData); nothing here computes the sky. It follows the scene
 * contract of src/components/art/scenes/scene.ts, drawn by
 * src/components/yearbook/MeridianPlate.tsx, which also tells it which month
 * a reader points at (setPlateFocus). Under reduced motion the still frame,
 * 31.4 s in, is drawn once; the moving plate opens on that same frame.
 */
import { makeStars, softGlow, TAU, type Scene, type SceneView } from '../../art/scenes/scene';
import { ALMANAC_YEAR, MONTH_NAMES, MONTH_SEASON_SIGNS } from '../../../lib/yearbook/edition';
import { monthAtPoint, pathLongitude, plateAngle, positionAtFraction, PLANET_SIGN, type PlateMarks } from '../../../lib/yearbook/sky-marks';

export interface PlateData {
  marks: PlateMarks;
  /** Each sign's pastel hue as "r,g,b", read from the page's --sign-* tokens. */
  hues: Readonly<Record<string, string>>;
}

const SIZE = 440;
const CENTER = SIZE / 2;
const RING = 166;
/** One turn of the year cursor, in seconds. */
export const PLATE_CYCLE = 90;
/** The still frame: the cursor in early May, past the spring's eclipses and Mercury's first loop. */
export const PLATE_STILL = 31.4;
const TILT = (-23.44 * Math.PI) / 180;
const PERSPECTIVE = 0.44;
const ORBIT_RADIUS: Readonly<Record<string, number>> = { Jupiter: 120, Saturn: 94, Uranus: 69 };
const STARS = makeStars(29, 160);
const GAP = (2.5 * Math.PI) / 180;
/** The hairlines' colour (--hair-1 to --hair-3 are this at 8%, 16% and 28%) and --ink-3, the dashed ecliptic's. */
const HAIR = '198,204,218';
const INK_3 = '122,131,151';
const FALLBACK = HAIR;

let data: PlateData | null = null;
let focus = -1;

/** Hands the plate the page's sky; called once, before the first frame. */
export function setPlateData(next: PlateData): void {
  data = next;
}

/** The short months and the pattern the cursor's date is written with ("{day} {month}"): the page's language. */
let cursorWords: { short: readonly string[]; pattern: string } = { short: MONTH_NAMES.map((name) => name.slice(0, 3)), pattern: '{day} {month}' };
export function setPlateLabels(short: readonly string[], pattern: string): void {
  cursorWords = { short, pattern };
}

/** The month a reader points at or has chosen (0 to 11), or -1 to follow the year cursor. */
export function setPlateFocus(month: number): void {
  focus = month;
}

/** The month under a point of the plate, in the plate's own units (0 to 440 across), or -1 off the ring of seasons. */
export function monthAt(x: number, y: number): number {
  return monthAtPoint(x / SIZE - 0.5, y / SIZE - 0.5);
}

interface Projected { x: number; y: number; p: number; z: number }

/** A point on a circle of `radius` in the orbit's plane, tilted by the perspective, then turned by the obliquity. */
function project(angle: number, radius: number): Projected {
  const x = radius * Math.cos(angle);
  const z = radius * Math.sin(angle);
  const p = 1 / (1 - z / 960);
  const sx = x * p;
  const sy = z * PERSPECTIVE * p;
  const c = Math.cos(TILT);
  const s = Math.sin(TILT);
  return { x: CENTER + sx * c - sy * s, y: CENTER + sx * s + sy * c, p, z };
}

const hue = (sign: string) => data?.hues[sign] ?? FALLBACK;
const polar = (radius: number, angle: number) => [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)] as const;

/** The cursor's date at a fraction of the year: "6 Feb". */
function cursorLabel(fraction: number): string {
  const day = Math.min(364, Math.max(0, Math.floor(fraction * 365)));
  const date = new Date(Date.UTC(ALMANAC_YEAR, 0, 1 + day));
  return cursorWords.pattern.replace('{day}', String(date.getUTCDate())).replace('{month}', cursorWords.short[date.getUTCMonth()] ?? '');
}

function stars(ctx: CanvasRenderingContext2D, t: number, view: SceneView, ink: string) {
  const tints = [hue('cancer'), hue('aries')];
  const reach = Math.min(view.w, view.h) * 0.48;
  for (const star of STARS) {
    const x = view.x0 + star.u * view.w;
    const y = view.y0 + star.v * view.h;
    const distance = Math.hypot(x - CENTER, y - CENTER) / reach;
    if (distance > 1) continue;
    const alpha = (0.28 + 0.56 * (0.5 + 0.5 * Math.sin(t * 0.9 + star.phase))) * (1 - distance * distance);
    const colour = star.tint > 0.86 ? tints[0] : star.tint > 0.72 ? tints[1] : ink;
    ctx.fillStyle = `rgba(${colour},${colour === ink ? alpha * 0.75 : alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, star.size * 0.65, 0, TAU);
    ctx.fill();
  }
}

function bezel(ctx: CanvasRenderingContext2D) {
  for (let step = 0; step < 144; step += 1) {
    const angle = (step * 2.5 * Math.PI) / 180 - Math.PI / 2;
    const big = step % 12 === 0;
    const mid = step % 4 === 0;
    const [x1, y1] = polar(RING - 2, angle);
    const [x2, y2] = polar(RING + (big ? 9 : mid ? 5 : 2.5), angle);
    ctx.strokeStyle = `rgba(${HAIR},${big ? 0.34 : mid ? 0.18 : 0.09})`;
    ctx.lineWidth = big ? 0.9 : 0.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
}

function frame(ctx: CanvasRenderingContext2D, line: string) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(${HAIR},0.22)`;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, RING, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${HAIR},0.13)`;
  ctx.beginPath();
  ctx.ellipse(CENTER, CENTER, 46, RING, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${line},0.42)`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(CENTER, CENTER, RING, 36, 0, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([2.5, 4.5]);
  ctx.strokeStyle = `rgba(${INK_3},0.58)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(CENTER, CENTER, RING, 64, TILT, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function seasons(ctx: CanvasRenderingContext2D, lit: number) {
  ctx.lineCap = 'round';
  for (let month = 0; month < 12; month += 1) {
    const from = plateAngle(month) + GAP;
    const to = plateAngle(month + 1) - GAP;
    const colour = hue(MONTH_SEASON_SIGNS[month]);
    const on = month === lit;
    ctx.strokeStyle = `rgba(${colour},${on ? 0.98 : 0.46})`;
    ctx.lineWidth = on ? 4.2 : 2.6;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, RING + 14, from, to);
    ctx.stroke();
    if (on) {
      const [x, y] = polar(RING + 14, (from + to) / 2);
      softGlow(ctx, x, y, 22, colour, 0.22);
    }
  }
  ctx.lineCap = 'butt';
}

function orbits(ctx: CanvasRenderingContext2D, fraction: number) {
  const paths = data?.marks.orbits ?? [];
  for (const front of [false, true]) {
    for (const path of paths) {
      const radius = ORBIT_RADIUS[path.planet] ?? 90;
      ctx.strokeStyle = `rgba(${HAIR},${front ? 0.22 : 0.08})`;
      ctx.lineWidth = front ? 0.9 : 0.6;
      ctx.beginPath();
      let pen = false;
      for (let degree = 0; degree <= 360; degree += 3) {
        const q = project((degree * Math.PI) / 180, radius);
        if ((q.z >= 0) === front) {
          if (pen) ctx.lineTo(q.x, q.y);
          else ctx.moveTo(q.x, q.y);
          pen = true;
        } else pen = false;
      }
      ctx.stroke();
      // The planet where its 2027 path has it at this point in the year.
      const q = project(((pathLongitude(path.lons, fraction) - 90) * Math.PI) / 180, radius);
      if ((q.z >= 0) !== front) continue;
      const colour = hue(PLANET_SIGN[path.planet]);
      softGlow(ctx, q.x, q.y, 12 * q.p, colour, front ? 0.34 : 0.14);
      ctx.fillStyle = `rgba(${colour},${front ? 0.98 : 0.48})`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, (front ? 3.8 : 2.8) * q.p, 0, TAU);
      ctx.fill();
    }
  }
  for (const still of data?.marks.still ?? []) {
    const [x, y] = polar(RING + 24, ((still.lon - 90) * Math.PI) / 180);
    ctx.fillStyle = `rgba(${hue(PLANET_SIGN[still.planet])},0.7)`;
    ctx.beginPath();
    ctx.arc(x, y, 2.1, 0, TAU);
    ctx.fill();
  }
}

function loops(ctx: CanvasRenderingContext2D) {
  const colour = hue(PLANET_SIGN.Mercury);
  for (const loop of data?.marks.loops ?? []) {
    const from = plateAngle(loop.start);
    const to = plateAngle(Math.min(loop.end, 12));
    ctx.strokeStyle = `rgba(${colour},0.82)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, RING - 13, from, to);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${colour},0.42)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, RING - 16.5, from, to);
    ctx.stroke();
  }
}

function eclipses(ctx: CanvasRenderingContext2D, cursor: number) {
  for (const eclipse of data?.marks.eclipses ?? []) {
    const [x, y] = polar(RING, plateAngle(eclipse.position));
    const colour = hue(eclipse.sign);
    let apart = Math.abs(cursor - eclipse.position);
    if (apart > 6) apart = 12 - apart;
    // It glints as the cursor passes, over about half a month.
    const glint = Math.max(0, 1 - apart / 0.54);
    softGlow(ctx, x, y, 14 + glint * 14, colour, 0.24 + glint * 0.28);
    if (eclipse.type === 'solar') {
      ctx.fillStyle = `rgba(${colour},0.98)`;
      ctx.beginPath();
      ctx.arc(x, y, 4.8 + glint * 1.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#060709';
      ctx.beginPath();
      ctx.arc(x, y, 2.3, 0, TAU);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(${colour},0.95)`;
      ctx.lineWidth = 1.5 + glint * 0.6;
      ctx.beginPath();
      ctx.arc(x, y, 3.8 + glint * 0.9, 0, TAU);
      ctx.stroke();
    }
  }
}

function cursorAndObserver(ctx: CanvasRenderingContext2D, fraction: number, position: number, ink: string) {
  const angle = plateAngle(position);
  const [tipX, tipY] = polar(RING + 14, angle);
  const [startX, startY] = polar(8, angle);
  ctx.strokeStyle = `rgba(${ink},0.42)`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = `rgb(${ink})`;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 2.5, 0, TAU);
  ctx.fill();
  const [labelX, labelY] = polar(RING + 34, angle);
  ctx.font = '400 10px "JetBrains Mono", ui-monospace, Menlo, monospace';
  ctx.fillStyle = `rgba(${ink},0.86)`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cursorLabel(fraction), labelX, labelY);
  softGlow(ctx, CENTER, CENTER, 18, ink, 0.14);
  ctx.fillStyle = `rgb(${HAIR})`;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, 2.8, 0, TAU);
  ctx.fill();
}

const plate: Scene = {
  width: SIZE,
  height: SIZE,
  still: PLATE_STILL,
  start: PLATE_STILL,
  draw(ctx, t, view, { palette }) {
    const fraction = (((t % PLATE_CYCLE) + PLATE_CYCLE) % PLATE_CYCLE) / PLATE_CYCLE;
    const position = positionAtFraction(fraction);
    stars(ctx, t, view, palette.ink);
    bezel(ctx);
    frame(ctx, palette.line);
    seasons(ctx, focus >= 0 ? focus : Math.floor(position));
    orbits(ctx, fraction);
    loops(ctx);
    eclipses(ctx, position);
    cursorAndObserver(ctx, fraction, position, palette.ink);
  },
};

export default plate;

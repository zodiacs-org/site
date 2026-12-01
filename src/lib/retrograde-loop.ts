/**
 * Mars's retrograde loop, for the plate on the retrogrades hub
 * (src/components/sky/RetrogradeLoopPlate.astro): the path Mars draws
 * against the sky through its 2027 retrograde, from
 * src/data/retrograde-loop.json (`node scripts/build-retrograde-loop.mjs`),
 * and the drawing's geometry.
 *
 * Left to right is ecliptic longitude in zodiac order, up is ecliptic
 * latitude (north), drawn LAT_STRETCH times taller than the longitude scale
 * so the loop reads. The stations are sky.json's instants, the same ones the
 * hub table prints, and each is a sample of the path, so the line turns
 * exactly there. No engine and no clock here: the samples were computed at
 * build time.
 */
import loop from '../data/retrograde-loop.json';
import { formatDate } from './i18n/dates';
import { signForLongitude } from './signs';

const DAY = 86_400_000;

export interface LoopSample { t: number; lon: number; lat: number }

export interface RetrogradeLoop {
  planet: string;
  /** Station retrograde and station direct (ms), sky.json's instants. */
  rx: number;
  direct: number;
  /** The span drawn (ms): the window's shadow, as sky.json records it. */
  from: number;
  to: number;
  samples: LoopSample[];
}

export const RETROGRADE_LOOP: RetrogradeLoop = {
  planet: loop.planet,
  rx: Date.parse(loop.stations.retrograde),
  direct: Date.parse(loop.stations.direct),
  from: Date.parse(loop.span.from),
  to: Date.parse(loop.span.to),
  samples: (loop.samples as [string, number, number][]).map(([at, lon, lat]) => ({ t: Date.parse(at), lon, lat })),
};

/** The samples where the line changes direction in longitude. */
export function turningPoints(samples: readonly LoopSample[]): LoopSample[] {
  const turns: LoopSample[] = [];
  for (let i = 1; i < samples.length - 1; i += 1) {
    const a = samples[i].lon - samples[i - 1].lon;
    const b = samples[i + 1].lon - samples[i].lon;
    if (a * b < 0) turns.push(samples[i]);
  }
  return turns;
}

/** Whole days retrograde, station to station, as the plate states them. */
export function retrogradeDays(view: RetrogradeLoop): number {
  return Math.round((view.direct - view.rx) / DAY);
}

/** The sample farthest north of the ecliptic. */
export function farthestNorth(view: RetrogradeLoop): LoopSample {
  return view.samples.reduce((best, s) => (s.lat > best.lat ? s : best));
}

interface Seg { a: { x: number; y: number }; b: { x: number; y: number } }
function cross(s: Seg, u: Seg): boolean {
  const d = (s.b.x - s.a.x) * (u.b.y - u.a.y) - (s.b.y - s.a.y) * (u.b.x - u.a.x);
  if (d === 0) return false;
  const p = ((u.a.x - s.a.x) * (u.b.y - u.a.y) - (u.a.y - s.a.y) * (u.b.x - u.a.x)) / d;
  const q = ((u.a.x - s.a.x) * (s.b.y - s.a.y) - (u.a.y - s.a.y) * (s.b.x - s.a.x)) / d;
  return p > 0 && p < 1 && q > 0 && q < 1;
}

/** Where the path crosses itself, as pairs of instants (ms): one pair for a loop, none for a zigzag. */
export function selfCrossings(samples: readonly LoopSample[]): [number, number][] {
  const segs = samples.slice(1).map((s, i) => ({ a: { x: samples[i].lon, y: samples[i].lat }, b: { x: s.lon, y: s.lat }, t: samples[i].t }));
  const out: [number, number][] = [];
  for (let i = 0; i < segs.length; i += 1) {
    for (let j = i + 2; j < segs.length; j += 1) if (cross(segs[i], segs[j])) out.push([segs[i].t, segs[j].t]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// The drawing

/** How many times taller than the longitude scale a degree of latitude is drawn. */
export const LAT_STRETCH = 3;
/** How long the line takes to draw the whole span, in ms (one speed in time). */
export const LINE_MS = 1800;
/** The longest stretch of time one stroke covers, so the pen moves at a near-even pace in time. */
const CHUNK_MS = 3 * DAY;
/** Weekly dots along the path. */
const DOT_EVERY = 7 * DAY;

export interface LoopLayout {
  w: number;
  /** The plot: longitude runs x0 to x1. */
  x0: number;
  x1: number;
  /** Space above the highest latitude drawn, for labels. */
  top: number;
  /** The latitudes drawn at the bottom and the top of the plot. */
  latMin: number;
  latMax: number;
  /** The station and end labels' size. */
  font: number;
  /** The axis labels' size (degree ticks and latitude lines); the sign names are a unit larger. */
  axisFont: number;
  /** Degree ticks along the axis. */
  tickEvery: number;
}

/**
 * Label sizes are viewbox units, chosen so the smallest label renders at 10px
 * or more wherever each drawing shows: the wide one from 641px (about three
 * quarters scale), the narrow one from 360px (about seven eighths scale).
 */
export const WIDE: LoopLayout = { w: 720, x0: 44, x1: 704, top: 6, latMin: 0.5, latMax: 5.5, font: 13.2, axisFont: 13.2, tickEvery: 5 };
export const NARROW: LoopLayout = { w: 340, x0: 38, x1: 332, top: 4, latMin: 0.2, latMax: 5.8, font: 12, axisFont: 12, tickEvery: 5 };

/** Degrees of longitude kept clear either side of the path. */
const SIDE = 1.2;

export interface Point { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

export interface LoopChunk { d: string; retro: boolean; delay: number; dur: number; from: number; to: number; points: Point[] }
export interface LoopDot { x: number; y: number; t: number; delay: number }
export interface LoopArrow { d: string; t: number; delay: number }
export interface LoopLabel {
  /** Each line's text and whether it is set in the mono face. */
  lines: { text: string; mono: boolean }[];
  x: number;
  y: number[];
  anchor: 'start' | 'middle' | 'end';
  box: Box;
}
export interface LoopStation { kind: 'rx' | 'direct'; t: number; x: number; y: number; delay: number; label: LoopLabel; guide: string }
export interface LoopEnd { kind: 'from' | 'to'; t: number; x: number; y: number; delay: number; label: LoopLabel }

export interface LoopPlot {
  layout: LoopLayout;
  h: number;
  /** Plot area. */
  plotTop: number;
  plotBottom: number;
  axisY: number;
  lonMin: number;
  lonMax: number;
  chunks: LoopChunk[];
  dots: LoopDot[];
  arrows: LoopArrow[];
  stations: LoopStation[];
  ends: LoopEnd[];
  ticks: { x: number; label: string }[];
  latLines: { y: number; label: string }[];
  /** Sign boundaries inside the plot. */
  cusps: number[];
  /** Each sign's stretch of the axis. */
  signs: { slug: string; x0: number; x1: number; mid: number }[];
}

export interface LoopWords {
  /** First line of each station's label, e.g. "Station retrograde". */
  stationRx: string;
  stationDirect: string;
  /** The station dates and degrees, as the hub table prints them. */
  rxDate: string;
  rxDegree: string;
  directDate: string;
  directDegree: string;
  /** The span's two ends, e.g. "Nov 5, 2026". */
  fromDate: string;
  toDate: string;
}

const shortDate = (t: number) => formatDate('en', new Date(t), { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** The span's end dates, in the short form the hub table uses. */
export function spanDates(view: RetrogradeLoop): { fromDate: string; toDate: string } {
  return { fromDate: shortDate(view.from), toDate: shortDate(view.to) };
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function loopPlot(view: RetrogradeLoop, layout: LoopLayout, words: LoopWords): LoopPlot {
  const lons = view.samples.map((s) => s.lon);
  const lonMin = Math.floor(Math.min(...lons) - SIDE);
  const lonMax = Math.ceil(Math.max(...lons) + SIDE);
  const pxPerDeg = (layout.x1 - layout.x0) / (lonMax - lonMin);
  const plotTop = layout.top;
  const plotBottom = layout.top + (layout.latMax - layout.latMin) * pxPerDeg * LAT_STRETCH;
  const axisY = plotBottom + 8;
  const h = Math.ceil(axisY + Math.max(layout.font, layout.axisFont) * 3.4);
  const n = (v: number) => Number(v.toFixed(1));
  const X = (lon: number) => layout.x0 + (lon - lonMin) * pxPerDeg;
  const Y = (lat: number) => plotBottom - (lat - layout.latMin) * pxPerDeg * LAT_STRETCH;
  const span = view.to - view.from;
  const at = (t: number) => Math.round(((t - view.from) / span) * LINE_MS);
  const isRetro = (a: number, b: number) => a >= view.rx && b <= view.direct;
  const pt = (s: LoopSample): Point => ({ x: n(X(s.lon)), y: n(Y(s.lat)) });

  // Strokes: split at each station, then every CHUNK_MS.
  const chunks: LoopChunk[] = [];
  let current: LoopSample[] | null = null;
  let currentRetro = false;
  const flush = () => {
    if (!current || current.length < 2) return;
    const points = current.map(pt);
    const from = current[0].t;
    const to = current[current.length - 1].t;
    chunks.push({ d: `M${points.map((p) => `${p.x} ${p.y}`).join('L')}`, retro: currentRetro, delay: at(from), dur: Math.max(1, at(to) - at(from)), from, to, points });
  };
  for (let i = 1; i < view.samples.length; i += 1) {
    const p = view.samples[i - 1];
    const q = view.samples[i];
    const retro = isRetro(p.t, q.t);
    if (!current || retro !== currentRetro || q.t - current[0].t > CHUNK_MS) {
      flush();
      current = [p];
      currentRetro = retro;
    }
    current.push(q);
    if (q.t === view.rx || q.t === view.direct) { flush(); current = null; }
  }
  flush();

  const sampleAt = (t: number) => view.samples.find((s) => s.t === t)!;
  // Weekly dots, from the first midnight sample.
  const firstMidnight = view.samples.find((s) => s.t % DAY === 0)!.t;
  const dots: LoopDot[] = [];
  for (let t = firstMidnight; t <= view.to; t += DOT_EVERY) {
    const s = sampleAt(t);
    if (s) dots.push({ ...pt(s), t, delay: at(t) });
  }

  // Arrowheads, one on each leg.
  const arrowAt = (t: number, size: number): LoopArrow => {
    const i = view.samples.findIndex((s) => s.t >= t);
    const a = pt(view.samples[Math.max(0, i - 1)]);
    const b = pt(view.samples[Math.min(view.samples.length - 1, Math.max(i, 1))]);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const tip = pt(view.samples[i]);
    const wing = (side: number) => ({ x: n(tip.x - size * Math.cos(angle + side * 0.5)), y: n(tip.y - size * Math.sin(angle + side * 0.5)) });
    const l = wing(1);
    const r = wing(-1);
    return { d: `M${l.x} ${l.y}L${tip.x} ${tip.y}L${r.x} ${r.y}`, t: view.samples[i].t, delay: at(view.samples[i].t) };
  };
  const size = layout === WIDE ? 7 : 5.5;
  // Halfway along each leg in longitude, so no arrow sits on the point where the path crosses itself.
  const mid = (a: number, b: number) => {
    const leg = view.samples.filter((s) => s.t >= a && s.t <= b);
    const half = (leg[0].lon + leg[leg.length - 1].lon) / 2;
    return leg.reduce((best, s) => (Math.abs(s.lon - half) < Math.abs(best.lon - half) ? s : best)).t;
  };
  const arrows = [arrowAt(mid(view.from, view.rx), size), arrowAt(mid(view.rx, view.direct), size), arrowAt(mid(view.direct, view.to), size)];

  // Axis: degree ticks, latitude lines, sign boundaries and each sign's stretch.
  const ticks: { x: number; label: string }[] = [];
  for (let lon = Math.ceil(lonMin / layout.tickEvery) * layout.tickEvery; lon <= lonMax; lon += layout.tickEvery) {
    ticks.push({ x: n(X(lon)), label: `${((lon % 30) + 30) % 30}°` });
  }
  const latLines: { y: number; label: string }[] = [];
  for (let lat = Math.ceil(layout.latMin); lat <= Math.floor(layout.latMax); lat += 1) {
    if (lat > 0) latLines.push({ y: n(Y(lat)), label: `${lat}° N` });
  }
  const cusps: number[] = [];
  for (let lon = Math.ceil(lonMin / 30) * 30; lon < lonMax; lon += 30) if (lon > lonMin) cusps.push(n(X(lon)));
  const signs: LoopPlot['signs'] = [];
  for (let lo = Math.floor(lonMin / 30) * 30; lo < lonMax; lo += 30) {
    const a = Math.max(lonMin, lo);
    const b = Math.min(lonMax, lo + 30);
    signs.push({ slug: signForLongitude(lo + 15).slug, x0: n(X(a)), x1: n(X(b)), mid: n((X(a) + X(b)) / 2) });
  }

  // Labels: placed clear of the line, the dots and each other, inside the plot.
  const linePts = chunks.flatMap((c) => c.points);
  const placed: Box[] = [];
  const PAD = 4;
  const lineH = layout.font + 3.5;
  const widthOf = (line: { text: string; mono: boolean }) => line.text.length * layout.font * (line.mono ? 0.61 : 0.56);
  // The line between its vertices too, every 2 units, so no label straddles a long step.
  const fixed: Point[] = [];
  for (let i = 1; i < linePts.length; i += 1) {
    const a = linePts[i - 1];
    const b = linePts[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
    for (let k = 0; k <= steps; k += 1) fixed.push({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps });
  }
  // The guides from each station down to the axis.
  for (const t of [view.rx, view.direct]) {
    const p = pt(sampleAt(t));
    for (let y = p.y; y <= plotBottom; y += 2) fixed.push({ x: p.x, y });
  }
  const clear = (b: Box) => {
    if (b.x < layout.x0 + 2 || b.x + b.w > layout.w - 2 || b.y < 0 || b.y + b.h > plotBottom - 2) return false;
    const g = { x: b.x - PAD, y: b.y - PAD, w: b.w + 2 * PAD, h: b.h + 2 * PAD };
    if (fixed.some((p) => p.x >= g.x && p.x <= g.x + g.w && p.y >= g.y && p.y <= g.y + g.h)) return false;
    return !placed.some((o) => overlaps(g, o));
  };
  const place = (anchor: Point, lines: LoopLabel['lines'], prefer: 'above' | 'below', name: string): LoopLabel => {
    const tw = Math.max(...lines.map(widthOf));
    const th = lines.length * lineH;
    let best: { score: number; label: LoopLabel } | null = null;
    for (let dx = -tw - 60; dx <= 60; dx += 2) {
      for (let dy = -th - 70; dy <= 70; dy += 2) {
        const box = { x: anchor.x + dx, y: anchor.y + dy, w: tw, h: th };
        const cx = box.x + tw / 2;
        const cy = box.y + th / 2;
        const isAbove = box.y + th <= anchor.y;
        const dist = Math.hypot(cx - anchor.x, cy - anchor.y);
        const score = dist + ((prefer === 'above') === isAbove ? 0 : 18);
        if (best && score >= best.score) continue;
        if (!clear(box)) continue;
        // Align the text to the side of the box nearest the point.
        const anchorSide: LoopLabel['anchor'] = anchor.x <= box.x ? 'start' : anchor.x >= box.x + tw ? 'end' : 'middle';
        const x = anchorSide === 'start' ? box.x : anchorSide === 'end' ? box.x + tw : cx;
        best = {
          score,
          label: {
            lines,
            x: n(x),
            y: lines.map((_, i) => n(box.y + layout.font * 0.82 + i * lineH)),
            anchor: anchorSide,
            box: { x: n(box.x), y: n(box.y), w: n(tw), h: n(th) },
          },
        };
      }
    }
    if (!best) throw new Error(`No clear place for the ${name} label`);
    placed.push(best.label.box);
    return best.label;
  };

  const stationOf = (kind: 'rx' | 'direct'): LoopStation => {
    const t = kind === 'rx' ? view.rx : view.direct;
    const p = pt(sampleAt(t));
    const lines = kind === 'rx'
      ? [{ text: words.stationRx, mono: false }, { text: words.rxDate, mono: true }, { text: words.rxDegree, mono: true }]
      : [{ text: words.stationDirect, mono: false }, { text: words.directDate, mono: true }, { text: words.directDegree, mono: true }];
    const label = place(p, lines, 'above', kind);
    return { kind, t, ...p, delay: at(t), label, guide: `M${p.x} ${n(p.y + 5)}V${n(plotBottom)}` };
  };
  const stations = [stationOf('rx'), stationOf('direct')];
  const endOf = (kind: 'from' | 'to'): LoopEnd => {
    const t = kind === 'from' ? view.from : view.to;
    const p = pt(sampleAt(t));
    const label = place(p, [{ text: kind === 'from' ? words.fromDate : words.toDate, mono: true }], 'below', kind);
    return { kind, t, ...p, delay: at(t), label };
  };
  const ends = [endOf('from'), endOf('to')];

  return { layout, h, plotTop, plotBottom: n(plotBottom), axisY: n(axisY), lonMin, lonMax, chunks, dots, arrows, stations, ends, ticks, latLines, cusps, signs };
}

/** Whether a label sits clear of the line and the other labels (for the tests). */
export function loopLabelIsClear(plot: LoopPlot, box: Box, pad = 3): boolean {
  const g = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };
  const inside = (p: Point) => p.x >= g.x && p.x <= g.x + g.w && p.y >= g.y && p.y <= g.y + g.h;
  const hitsLine = plot.chunks.some((c) => c.points.some((p, i) => {
    if (i === 0) return inside(p);
    const a = c.points[i - 1];
    return Array.from({ length: 11 }, (_, k) => ({ x: a.x + ((p.x - a.x) * k) / 10, y: a.y + ((p.y - a.y) * k) / 10 })).some(inside);
  }));
  const others = [...plot.stations, ...plot.ends].map((s) => s.label.box).filter((b) => b !== box);
  return !hitsLine && !others.some((o) => overlaps(box, o));
}

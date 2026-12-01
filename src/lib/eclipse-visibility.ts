/**
 * The visibility map on /eclipses/ (src/components/sky/EclipseVisibilityMap.astro),
 * drawn at build time from src/data/eclipse-visibility.json
 * (scripts/build-eclipse-visibility.mjs) on the land dots of
 * src/data/astrocartography-land.json, in the same equirectangular frame as
 * the /astrocartography/ map (720 by 360, west on the left). Nothing here
 * reaches the browser except the SVG it draws.
 */
import land from '../data/astrocartography-land.json';
import visibility from '../data/eclipse-visibility.json';
import { isInvisiblePenumbral } from './nasa-lunar-eclipses';

export const MAP_W = 720;
export const MAP_H = 360;
/** Viewbox units per land cell (2 degrees). */
const CELL_PX = (land.cellDegrees / 360) * MAP_W;
export const SWEEP_STEPS = 8;

export type Continent = (typeof visibility.continents)[number];

export interface VisibilityEclipse {
  id: string;
  type: 'solar' | 'lunar';
  kind: string;
  peak: string;
  phase: 'partial' | 'umbral' | 'penumbral';
  visible: string;
  /** The visible cells under the sentence's floor (see regionPhrase), drawn dimmer. */
  faint: string;
  sweep: string;
  /** Per continent: [name, cells that see it, land cells, cells where it is worth naming]. */
  regions: [string, number, number, number][];
  first?: string;
  last?: string;
  from?: string;
  to?: string;
  greatest?: { lat: number; lon: number; at: string };
  overhead?: { lat: number; lon: number; at: string };
  path?: { from: string; to: string; segments: [number, number][][] };
}

export const eclipseVisibility = visibility.eclipses as VisibilityEclipse[];
export const continents = visibility.continents as Continent[];
const cells = land.cells as [number, number][];

export const xOf = (lon: number) => ((lon + 180) / 360) * MAP_W;
export const yOf = (lat: number) => ((90 - lat) / 180) * MAP_H;
const cellX = (col: number) => col * CELL_PX + CELL_PX / 2;
const cellY = (row: number) => MAP_H - (row * CELL_PX + CELL_PX / 2);
const n = (value: number) => String(Math.round(value * 10) / 10);

/**
 * Where the story's mark (.ev-go) sits, as a percentage of the map's height:
 * on the southernmost row of land dots (Tierra del Fuego), not across the
 * middle, so the runtime starts the pass only once every dot that can light
 * is on screen. The map is a wide, short band; across its middle, the pass
 * would start with half of it still below the fold.
 */
export const STORY_MARK_TOP = Math.round((cellY(Math.min(...cells.map(([row]) => row))) / MAP_H) * 1000) / 10;

/** Every land cell as a dot: a zero-length stroke with round caps, drawn row by row from the south. */
export function landDotsPath(): string {
  let d = '';
  let prev: [number, number] | null = null;
  for (const [row, col] of cells) {
    const x = cellX(col);
    const y = cellY(row);
    d += prev ? `m${n(x - prev[0])} ${n(y - prev[1])}h0` : `M${n(x)} ${n(y)}h0`;
    prev = [x, y];
  }
  return d;
}

function maskFlags(mask: string): boolean[] {
  const bytes = Uint8Array.from(atob(mask), (c) => c.charCodeAt(0));
  return cells.map((_, i) => (bytes[i >> 3] & (0x80 >> (i & 7))) !== 0);
}

/** Which land cells see the eclipse, in the land file's order. */
export const visibleFlags = (eclipse: VisibilityEclipse): boolean[] => maskFlags(eclipse.visible);

/**
 * Which visible cells fall under the sentence's floor, in the land file's
 * order: less than a tenth of the Sun covered while it is up (solar), the
 * Moon up for less than a quarter of the umbral phase (partial and total
 * lunar), or the Moon down at maximum (penumbral lunar, which shows only round
 * maximum). The map draws them dimmer.
 */
export const faintFlags = (eclipse: VisibilityEclipse): boolean[] => maskFlags(eclipse.faint);

/**
 * A penumbral lunar eclipse too slight for any eye or camera to see, by the
 * rule the page's table uses (isInvisiblePenumbral, NASA's penumbral
 * magnitude). The map lights nothing for it and the caption prints the
 * table's words instead of where it is visible from.
 */
export const seenByNoOne = (eclipse: VisibilityEclipse): boolean =>
  eclipse.type === 'lunar' && isInvisiblePenumbral(eclipse.peak, eclipse.kind);

/** For each sweep step, which land cells light at that step (the visible cells, split by their digit). */
export function sweepFlags(eclipse: VisibilityEclipse): boolean[][] {
  const flags = visibleFlags(eclipse);
  const steps = Array.from({ length: SWEEP_STEPS }, () => cells.map(() => false));
  let k = 0;
  flags.forEach((on, i) => {
    if (!on) return;
    steps[Number(eclipse.sweep[k])][i] = true;
    k += 1;
  });
  return steps;
}

/**
 * A clip shape that holds exactly the flagged land dots: one band per run of
 * flagged cells along a row of latitude, running across the sea between them,
 * where there are no dots to catch.
 */
export function cellRunsPath(flags: boolean[]): string {
  let d = '';
  let row = -1;
  let start: number | null = null;
  let end = 0;
  const flush = () => {
    if (start === null) return;
    const w = (end - start + 1) * CELL_PX;
    d += `M${n(start * CELL_PX)} ${n(MAP_H - (row + 1) * CELL_PX)}h${n(w)}v${n(CELL_PX)}h-${n(w)}z`;
    start = null;
  };
  cells.forEach(([r, c], i) => {
    if (r !== row) { flush(); row = r; }
    if (flags[i]) {
      if (start === null) start = c;
      end = c;
    } else {
      flush();
    }
  });
  flush();
  return d;
}

/**
 * The central path as SVG path data, one subpath per piece between antimeridian
 * crossings, keeping a point once it lies 1.5 viewbox units (three quarters of
 * a degree) from the last one kept, and always the ends.
 */
export function centralPathData(eclipse: VisibilityEclipse): string[] {
  return (eclipse.path?.segments ?? [])
    .filter((seg) => seg.length > 1)
    .map((seg) => {
      const pts = seg.map(([lon, lat]) => [xOf(lon), yOf(lat)]);
      const kept = [pts[0]];
      for (let i = 1; i < pts.length - 1; i += 1) {
        const last = kept[kept.length - 1];
        if (Math.hypot(pts[i][0] - last[0], pts[i][1] - last[1]) >= 1.5) kept.push(pts[i]);
      }
      kept.push(pts[pts.length - 1]);
      return kept.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join('');
    });
}

/** What the map draws for one eclipse: its lit dots, the veil over the faint ones, the central path and the ring. */
export interface LayerShapes {
  /** False for an eclipse no one will see (seenByNoOne): nothing lights, and the key claims nothing. */
  lit: boolean;
  /** Every lit dot in one clip shape, for a choice shown finished; null for the story's choice or when unlit. */
  clip: string | null;
  /** The story's choice: one clip shape per sweep step; null otherwise. */
  steps: string[] | null;
  /** The faint dots (faintFlags), under a veil; null when there are none or nothing lights. */
  veil: string | null;
  paths: string[];
  point: { lat: number; lon: number; at: string } | null;
}

export function layerShapes(eclipse: VisibilityEclipse, story: boolean): LayerShapes {
  if (seenByNoOne(eclipse)) return { lit: false, clip: null, steps: null, veil: null, paths: [], point: null };
  const faint = faintFlags(eclipse);
  return {
    lit: true,
    clip: story ? null : cellRunsPath(visibleFlags(eclipse)),
    steps: story ? sweepFlags(eclipse).map((flags) => cellRunsPath(flags)) : null,
    veil: faint.some(Boolean) ? cellRunsPath(faint) : null,
    paths: centralPathData(eclipse),
    point: (eclipse.type === 'solar' ? eclipse.greatest : eclipse.overhead) ?? null,
  };
}

export interface RegionWords {
  all: string;
  most: string;
  parts: string;
  and: string;
  continents: Record<Continent, string>;
}

/**
 * A continent is named only when at least this many of its land cells see
 * the eclipse (a handful of towns, not one or two at the horizon's edge)...
 */
export const NAMED_MIN_CELLS = 5;
/** ...and they are at least this share of its land cells, so a large continent is not named for a corner. */
export const NAMED_MIN_SHARE = 0.01;

/** Whether a continent's count is enough to name it. The map still lights every visible cell. */
export const namesRegion = ([, count, total]: [string, number, number]) =>
  count >= NAMED_MIN_CELLS && count >= NAMED_MIN_SHARE * total;

/**
 * The continents whose towns see the eclipse, in words: "all of" when every
 * land cell there counts, "most of" for half or more, "parts of" for fewer.
 * A cell counts where the eclipse is worth naming (the generator's floor: a
 * tenth of the Sun covered while it is up, the Moon up for a quarter of the
 * umbral phase of a partial or total lunar eclipse, or the Moon up at maximum
 * for a penumbral one). Only continents that pass `namesRegion` on those
 * counts are named.
 * When none does (an eclipse that covers less than a tenth of the Sun
 * anywhere on land), the same rule runs on every cell that sees it, and
 * failing that the continent with the largest share is named, so the
 * sentence always says where the eclipse reaches land.
 */
export function regionPhrase(eclipse: VisibilityEclipse, words: RegionWords): string {
  const join = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${words.and} ${names[names.length - 1]}`);
  const groups: Record<'all' | 'most' | 'parts', string[]> = { all: [], most: [], parts: [] };
  const rank = (rows: [string, number, number][]) => rows
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] / b[2] - a[1] / a[2] || continents.indexOf(a[0] as Continent) - continents.indexOf(b[0] as Continent));
  const counted = rank(eclipse.regions.map(([name, , total, named]) => [name, named, total]));
  const seen = rank(eclipse.regions.map(([name, visible, total]) => [name, visible, total]));
  const ranked = counted.some(namesRegion)
    ? counted.filter(namesRegion)
    : seen.some(namesRegion) ? seen.filter(namesRegion) : seen.slice(0, 1);
  for (const [name, visible, total] of ranked) {
    const label = words.continents[name as Continent];
    if (visible === total) groups.all.push(label);
    else if (visible * 2 >= total) groups.most.push(label);
    else groups.parts.push(label);
  }
  return (['all', 'most', 'parts'] as const)
    .filter((key) => groups[key].length)
    .map((key) => `${words[key]} ${join(groups[key])}`)
    .join(', ');
}

export interface MapEclipse {
  /** The table row's anchor, `eclipse-YYYY-MM-DD-solar|lunar`. */
  id: string;
  /** "Total solar eclipse, Wed, August 12, 2026". */
  title: string;
  /** The chip: "Aug 12" and "Solar". */
  day: string;
  type: string;
  year: number;
  hue: string;
  past: boolean;
}

export interface MapLabels {
  heading: string;
  pick: string;
  visibleFrom: string;
  /** Legend for the lit dots, by `solar`, or the lunar kind (`total`, `partial`, `penumbral`). */
  region: Record<'solar' | 'total' | 'partial' | 'penumbral', string>;
  /** Legend for the dimmer dots (faintFlags), shown only for an eclipse that has some. */
  faint: string;
  pathTotal: string;
  pathAnnular: string;
  greatest: string;
  overhead: string;
  source: string;
  /** The table's words for a penumbral eclipse no one will see (seenByNoOne), printed in place of the sentence. */
  invisible: string;
  words: RegionWords;
}

/**
 * The caption's sentence under the title: where the eclipse is visible from,
 * or, for one that no eye or camera will see, the table's own words for it.
 */
export function captionWhere(eclipse: VisibilityEclipse, labels: Pick<MapLabels, 'visibleFrom' | 'invisible' | 'words'>): string {
  if (seenByNoOne(eclipse)) return `${labels.invisible[0].toUpperCase()}${labels.invisible.slice(1)}.`;
  return `${labels.visibleFrom} ${regionPhrase(eclipse, labels.words)}.`;
}

/** The single pass, in ms: when each sweep step lights, when the central path draws, and the closing mark. */
export interface StoryTimes {
  steps: number[];
  path: { t: number; d: number } | null;
  mark: number | null;
}

const LEAD_MS = 1500;
/**
 * Solar: the steps light in the order the eclipse reaches its maximum across
 * the map, on one clock with the central path, which draws from the moment
 * the shadow's axis first meets the Earth to the moment it leaves; the
 * greatest-eclipse ring closes the pass. Lunar: every place sees the same
 * Moon at the same instant, so the ring under the overhead Moon comes first
 * and the steps light outward from it, highest Moon first.
 */
export function storyTimes(eclipse: VisibilityEclipse): StoryTimes {
  if (eclipse.type === 'lunar') {
    return {
      steps: Array.from({ length: SWEEP_STEPS }, (_, k) => 200 + Math.round((k / SWEEP_STEPS) * 1200)),
      path: null,
      mark: eclipse.overhead ? 0 : null,
    };
  }
  const first = Date.parse(eclipse.first!);
  const span = Math.max(1, Date.parse(eclipse.last!) - first);
  const at = (iso: string) => Math.min(1, Math.max(0, (Date.parse(iso) - first) / span)) * LEAD_MS;
  const path = eclipse.path ? { t: Math.round(at(eclipse.path.from)), d: Math.max(200, Math.round(at(eclipse.path.to) - at(eclipse.path.from))) } : null;
  return {
    steps: Array.from({ length: SWEEP_STEPS }, (_, k) => Math.round((k / SWEEP_STEPS) * LEAD_MS)),
    path,
    mark: eclipse.greatest ? LEAD_MS + 300 : null,
  };
}

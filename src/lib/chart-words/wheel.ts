/**
 * The geometry of the reader's wheel (reader.ts). The wheel is drawn once, 540
 * units across with its centre at 0,0, and then moved whole: from afar it is
 * the chart, with the Ascendant at the left; up close the slice being read
 * hangs at the bottom, so its words stand level and end at the cards.
 *
 * From the rim inward: the sign's disc, the sign's word, the place's word, the
 * symbols, the open centre. Angles are in degrees clockwise from the bottom.
 */

export const RIM = 270;
export const BAND = 222;
/** The outer edge of the places when the chart has its own cusps. */
export const CUSP_RING = 191;
export const HOUSE = 160;
export const HUB = 86;
/** Where the symbol being read stands, on the line. */
export const SELECTED = 108;

export const mod = (value: number, by: number) => ((value % by) + by) % by;
const rad = (degrees: number) => degrees * Math.PI / 180;
export const f2 = (value: number) => value.toFixed(2);
export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A longitude's place on a wheel whose left is `left`. */
export const turnOf = (lon: number, left: number) => 90 + left - lon;
export const at = (turn: number, radius: number): [number, number] => [-radius * Math.sin(rad(turn)), radius * Math.cos(rad(turn))];

export function geometry(left: number) {
  const pt = (lon: number, radius: number) => at(turnOf(lon, left), radius).map(f2).join(' ');
  const rimArc = (sign: number, radius: number, gap: number) =>
    `M${pt(30 * sign + gap, radius)}A${radius} ${radius} 0 0 0 ${pt(30 * sign + 30 - gap, radius)}`;
  const wedge = (sign: number, inner: number, outer: number, gap = 0) =>
    `${rimArc(sign, outer, gap)}L${pt(30 * sign + 30 - gap, inner)}A${inner} ${inner} 0 0 1 ${pt(30 * sign + gap, inner)}Z`;
  const ray = (lon: number, inner: number, outer: number) => `M${pt(lon, inner)}L${pt(lon, outer)}`;
  return { pt, rimArc, wedge, ray };
}

/** Where one symbol sits: degrees of longitude from the middle of its sign, distance from the centre. */
export interface Seat { offset: number; radius: number }
export interface Seating { scale: number; seats: readonly Seat[] }

const SYMBOL = 32;
const seat = (offset: number, radius: number): Seat => ({ offset, radius });
/** Room kept clear between two symbols in a crowded sign, in the wheel's units, so none ever touches another. */
export const SEAT_GAP = 6;
/**
 * Rows for a crowded sign, from the outside in: how many sit in each, and how
 * small they are. Rows stand at least a symbol and a few units apart
 * (wheel.test.ts measures every seating), so a stellium of four or five in one
 * sign reads as separate symbols on a 390px phone.
 */
const ROWS: readonly { upTo: number; scale: number; rows: readonly [radius: number, seats: number][] }[] = [
  { upTo: 4, scale: 0.84, rows: [[146, 2], [116, 2]] },
  { upTo: 5, scale: 0.72, rows: [[148, 2], [121, 2], [98, 1]] },
  { upTo: 6, scale: 0.68, rows: [[149, 2], [123, 2], [97, 2]] },
  { upTo: 7, scale: 0.68, rows: [[149, 3], [124, 2], [98, 2]] },
  { upTo: 8, scale: 0.58, rows: [[150, 3], [127, 3], [105, 2]] },
  { upTo: 11, scale: 0.5, rows: [[152, 4], [132, 3], [114, 2], [94, 2]] },
];

/**
 * Clear seats for every symbol in one sign, lowest longitude first. Up to
 * three have the same roomy seats on every chart; a crowded sign fills rows,
 * smaller, and keeps the order from left to right.
 */
export function seatsFor(count: number): Seating {
  if (count <= 1) return { scale: 1, seats: [seat(0, 126)] };
  if (count === 2) return { scale: 1, seats: [seat(-8, 134), seat(8, 134)] };
  if (count === 3) return { scale: 1, seats: [seat(-8.4, 142), seat(0, 106), seat(8.4, 142)] };
  const plan = ROWS.find((row) => count <= row.upTo) ?? ROWS.at(-1)!;
  const seats: Seat[] = [];
  for (const [radius, places] of plan.rows) {
    const here = Math.min(places, count - seats.length);
    // Close together, but never so wide that the row reaches into the next sign.
    const step = Math.min((SYMBOL * plan.scale + SEAT_GAP) / radius * 180 / Math.PI, 30 / here);
    for (let i = 0; i < here; i += 1) seats.push(seat((i - (here - 1) / 2) * step, radius));
  }
  return { scale: plan.scale, seats: seats.sort((a, b) => a.offset - b.offset || b.radius - a.radius) };
}

const ROW_OUT = { radius: 141, room: 13.4 };
const ROW_IN = { radius: 106, room: 18 };

/**
 * Symbols at their own degrees, in two rows where they crowd. Those that
 * would still overlap are eased apart along their row; `moved` says by how
 * much, so the wheel can draw a thin line back to the true degree.
 */
export function spread(lons: readonly number[]): { lon: number; radius: number; moved: number }[] {
  if (!lons.length) return [];
  const sorted = lons.map((lon, index) => ({ lon: mod(lon, 360), index })).sort((a, b) => a.lon - b.lon);
  // Open the circle at its widest gap, so no crowd is cut in two.
  let widest = -1;
  let cut = 0;
  sorted.forEach((row, i) => {
    const gap = mod(row.lon - sorted[mod(i - 1, sorted.length)].lon, 360) || (sorted.length === 1 ? 360 : 0);
    if (gap > widest) { widest = gap; cut = i; }
  });
  const line = sorted.map((_, i) => sorted[(cut + i) % sorted.length]);
  const origin = line[0].lon;
  const rows = [ROW_OUT, ROW_IN].map((row) => ({ ...row, items: [] as { index: number; true: number; at: number }[] }));
  for (const row of line) {
    const x = mod(row.lon - origin, 360);
    const spare = rows.map((r) => (r.items.length ? x - r.items.at(-1)!.true - r.room : Infinity));
    const into = spare[0] >= 0 ? 0 : spare[1] >= 0 ? 1 : rows[0].items.at(-1)!.true > rows[1].items.at(-1)!.true ? 1 : 0;
    rows[into].items.push({ index: row.index, true: x, at: x });
  }
  const out: { lon: number; radius: number; moved: number }[] = new Array(lons.length);
  for (const row of rows) {
    for (let pass = 0; pass < 240; pass += 1) {
      let shifted = false;
      for (let i = 0; i + 1 < row.items.length; i += 1) {
        const short = row.room - (row.items[i + 1].at - row.items[i].at);
        if (short > 0.01) { row.items[i].at -= short / 2; row.items[i + 1].at += short / 2; shifted = true; }
      }
      if (!shifted) break;
    }
    for (const item of row.items) out[item.index] = { lon: mod(item.at + origin, 360), radius: row.radius, moved: item.at - item.true };
  }
  return out;
}

/**
 * How far the wheel has turned when each card is up. The first few cards take
 * the short way; after them the wheel goes on round, always the same way.
 */
export function turnsFor(slices: readonly number[], firstSteps: number): number[] {
  const turns: number[] = [];
  slices.forEach((turn, n) => {
    if (!n) { turns.push(mod(-turn, 360)); return; }
    const before = turns[n - 1];
    const ahead = mod(-turn - before, 360);
    const step = ahead > 359.9 ? 0 : n < firstSteps && ahead > 200 ? ahead - 360 : ahead;
    turns.push(before + step);
  });
  return turns;
}

/** The size a place's word can have in its part of the ring, or 0 when it has to be left out. */
export function placeWordSize(word: string, span: number): number {
  const room = rad(span) * 175.5 - 12;
  const size = Math.min(22.5, room / (word.length * 0.42));
  return size < 14 ? 0 : size;
}

/**
 * Where the planets' names go above the /astrocartography/ map. Each name
 * sits beside the top of its own overhead line, on the right of it or on the
 * left, and a hairline drops from the name to that line. Overhead lines often
 * run a degree or two apart, so the names are stacked in rows: no two names
 * ever share space, and no name's hairline runs through another name unless
 * the lines leave no other way. Pure layout, in the map's own units: the same
 * lines always give the same rows.
 */

/** A name to place: `x` is where its line meets the top of the map. */
export interface MapName { key: string; text: string; x: number }
/** A placed name: its row, counted up from the map, and the left edge and width of its text. */
export interface PlacedName extends MapName { row: number; left: number; width: number }
export interface NameLayout { rows: number; names: PlacedName[] }
export interface NameMetrics {
  /** The map's width. */
  width: number;
  /** The advance of one character: the names are set in a monospaced face. */
  charWidth: number;
  /** The space between a name and its own hairline. */
  lead: number;
  /** The least space between two names in a row: at least twice `lead`, so a hairline never touches a neighbour. */
  gap: number;
  /** The space kept clear at the map's left and right edges. */
  inset: number;
}

/**
 * The sizes the names are drawn at, in the map's own units: the type size, the height of a row and the space above
 * the top row. The whole world is fitted to the width at every size, so the smaller the map, the larger its names:
 * from `wide` on a desktop to `compact` on a phone. The page's styles show one of the four.
 */
export const NAME_TIERS = {
  wide: { size: 9.5, row: 13.5, pad: 6 },
  medium: { size: 13, row: 18, pad: 8 },
  narrow: { size: 18, row: 25, pad: 11 },
  compact: { size: 23, row: 31.5, pad: 14 },
} as const;
export type NameTier = keyof typeof NAME_TIERS;
export const NAME_TIER_ORDER = Object.keys(NAME_TIERS) as NameTier[];

/** A tier's metrics on a map `width` units wide. JetBrains Mono and the system monospaced faces behind it advance 0.6 of their size a character. */
export function nameMetrics(tier: NameTier, width: number): NameMetrics {
  const { size } = NAME_TIERS[tier];
  return { width, charWidth: size * 0.6, lead: size * 0.32, gap: size * 0.64, inset: size * 0.3 };
}

interface Box { x: number; left: number; size: number }
/** Past this many names the sides are not all tried; the map has ten planets. */
const MOST_NAMES = 12;

/** The rows for names whose sides are chosen, or null when two hairlines would each have to drop through the other's name. */
function stack(boxes: readonly Box[], gap: number): number[] | null {
  const covers = (box: Box, x: number) => x > box.left - gap / 2 && x < box.left + box.size + gap / 2;
  const clash = (a: Box, b: Box) => a.left - gap / 2 < b.left + b.size + gap / 2 && b.left - gap / 2 < a.left + a.size + gap / 2;
  // under[i]: the names that have to sit below name i, because its text lies across their hairlines.
  const under = boxes.map((box, i) => boxes.flatMap((other, j) => (j !== i && covers(box, other.x) ? [j] : [])));
  const rows: number[] = new Array(boxes.length).fill(-1);
  for (let set = 0; set < boxes.length; set += 1) {
    // The next name is one with every name under it already set: the rightmost such, so the order never depends on the input's.
    let next = -1;
    for (let i = 0; i < boxes.length; i += 1) {
      if (rows[i] >= 0 || under[i].some((j) => rows[j] < 0)) continue;
      if (next < 0 || boxes[i].x > boxes[next].x) next = i;
    }
    if (next < 0) return null;
    let row = under[next].reduce((least, j) => Math.max(least, rows[j] + 1), 0);
    while (boxes.some((other, j) => rows[j] === row && clash(boxes[next], other))) row += 1;
    rows[next] = row;
  }
  return rows;
}

/** Name by name from the right, each in the first free row: used when no choice of sides keeps every hairline clear. */
function stackInTurn(boxes: readonly Box[][], gap: number): { rows: number[]; sides: number[] } {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b][0].x - boxes[a][0].x || a - b);
  const rows: number[] = new Array(boxes.length).fill(-1);
  const sides: number[] = new Array(boxes.length).fill(0);
  for (const i of order) {
    for (let row = 0; rows[i] < 0; row += 1) {
      const side = boxes[i].findIndex((box) => order.every((j) => rows[j] !== row
        || box.left + box.size + gap / 2 <= boxes[j][sides[j]].left - gap / 2
        || boxes[j][sides[j]].left + boxes[j][sides[j]].size + gap / 2 <= box.left - gap / 2));
      if (side >= 0) { rows[i] = row; sides[i] = side; }
    }
  }
  return { rows, sides };
}

export function layoutMapNames(names: readonly MapName[], { width, charWidth, lead, gap, inset }: NameMetrics): NameLayout {
  if (names.length === 0) return { rows: 0, names: [] };
  // Right to left with the key as the tie-break, so the same lines give the same rows in whatever order they come.
  const ordered = [...names].sort((a, b) => b.x - a.x || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  // Each name's choices: beside its line on the right, or on the left; near an edge only one of them fits the map.
  const choices: Box[][] = ordered.map((name) => {
    const size = name.text.length * charWidth;
    const sides = [name.x + lead, name.x - lead - size].filter((left) => left >= inset && left + size <= width - inset);
    if (sides.length === 0) sides.push(Math.max(inset, Math.min(width - inset - size, name.x + lead)));
    return sides.map((left) => ({ x: name.x, left, size }));
  });

  let best: { rows: number[]; sides: number[]; depth: number; lefts: number } | null = null;
  const combos = choices.reduce((count, sides) => count * sides.length, 1);
  if (ordered.length <= MOST_NAMES) {
    for (let combo = 0; combo < combos; combo += 1) {
      let rest = combo;
      const sides = choices.map((options) => { const side = rest % options.length; rest = Math.floor(rest / options.length); return side; });
      const rows = stack(choices.map((options, i) => options[sides[i]]), gap);
      if (!rows) continue;
      const depth = Math.max(...rows) + 1;
      // Fewest rows, then the most names on the right of their lines, then the first found.
      const lefts = sides.reduce((count, side, i) => count + (choices[i][side].left < ordered[i].x ? 1 : 0), 0);
      if (!best || depth < best.depth || (depth === best.depth && lefts < best.lefts)) best = { rows, sides, depth, lefts };
    }
  }
  const { rows, sides } = best ?? stackInTurn(choices, gap);
  const index = new Map(ordered.map((name, i) => [name.key, i]));
  return {
    rows: Math.max(...rows) + 1,
    names: names.map((name) => {
      const i = index.get(name.key)!;
      const box = choices[i][sides[i]];
      return { ...name, row: rows[i], left: box.left, width: box.size };
    }),
  };
}

/** How many times a name's hairline (at its `x`, from its row down to the map) runs through another name. */
export function hairlineCrossings(layout: NameLayout): number {
  let count = 0;
  for (const name of layout.names) {
    for (const other of layout.names) {
      if (other !== name && other.row < name.row && name.x > other.left && name.x < other.left + other.width) count += 1;
    }
  }
  return count;
}

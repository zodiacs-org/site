/**
 * Where the chart reader's parts stand on a wide screen (reader.ts), and the
 * line that joins a symbol to its card: out through its own slice, round the
 * rim the shorter way, and across to the card. All in pixels of the stage.
 */
import { HUB, RIM, at, clamp, f2, mod } from './wheel';

/** The window in which the chart and its cards stand side by side. A phone on its side is wide enough and too low. */
export const isWide = (width: number, height: number) => width >= 900 && height >= 540;
/** The bar with the way out, and the row under a card with the way on. */
const BAR = 64;
const STEPS = 60;
/** How far outside the rim the line runs, and how it turns its corners. */
const OUT = 15;
const BEND = 12;

export interface WideStage {
  /** The wheel: its centre, its outer radius and its scale. */
  x: number;
  y: number;
  r: number;
  scale: number;
  cardLeft: number;
  cardTop: number;
  cardWidth: number;
  cardHeight: number;
}

/** The chart as large as the window allows with a card beside it, the two in the middle together. */
export function wideStage(width: number, height: number): WideStage {
  const room = height - BAR - 24;
  const cardWidth = clamp(Math.min((room - STEPS - 20) * 0.76, width * 0.37), 320, 460);
  const cardHeight = clamp(cardWidth * 1.36, 340, Math.max(340, room - STEPS - 20));
  const gap = clamp(width * 0.06, 44, 104);
  const r = clamp(Math.min(room, width - cardWidth - gap - 56) / 2, 170, 400);
  const left = Math.max(20, (width - 2 * r - gap - cardWidth) / 2);
  const y = BAR + room / 2;
  return {
    x: left + r, y, r, scale: r / (RIM + 2),
    cardLeft: left + 2 * r + gap, cardTop: y - (cardHeight + STEPS) / 2, cardWidth, cardHeight,
  };
}

/**
 * How far the light reaches to each side of a slice's middle where the symbols
 * stand, in degrees: a slice is 15 each way, and one of its symbols may stand
 * so near the edge that it needs a little more.
 */
export function litAside(slice: number, turn: number): [from: number, to: number] {
  const aside = mod(turn - slice + 180, 360) - 180;
  return [Math.min(-15, aside - 8), Math.max(15, aside + 8)];
}

/**
 * Two strokes: from the open centre to the symbol and on to where the words
 * begin, then from the rim to the card. `turn` is the symbol's own, in degrees
 * clockwise from the bottom, `radius` its distance from the centre on the
 * wheel's own scale and `words` the ring the words start at. The piece from
 * the centre is left out where another symbol stands in its way.
 */
export function wirePath(stage: WideStage, turn: number, radius: number, words: number, free = true): [string, string] {
  const { x, y, scale } = stage;
  const point = (degrees: number, r: number) => { const [dx, dy] = at(degrees, r); return `${f2(x + dx)} ${f2(y + dy)}`; };
  const symbol = 23;
  const inner = [...(free ? [[HUB - 4, radius - symbol]] : []), [radius + symbol, words]]
    .filter(([from, to]) => to - from > 3)
    .map(([from, to]) => `M${point(turn, from * scale)}L${point(turn, to * scale)}`).join('') || 'M0 0';
  const rim = RIM * scale;
  const ring = rim + OUT;
  const end = `${f2(stage.cardLeft - 9)} ${f2(y)}`;
  // The card is at three o'clock, a quarter turn back from the bottom.
  const away = mod(turn + 90 + 180, 360) - 180;
  const bend = BEND / ring * 180 / Math.PI;
  if (Math.abs(away) < bend * 2 + 1) return [inner, `M${point(turn, rim + 3)}Q${point(turn, ring + BEND)} ${f2(x + ring + 2 * BEND)} ${f2(y)}L${end}`];
  const way = away > 0 ? -1 : 1;
  return [inner, `M${point(turn, rim + 3)}Q${point(turn, ring)} ${point(turn + way * bend, ring)}`
    + `A${f2(ring)} ${f2(ring)} 0 0 ${way > 0 ? 1 : 0} ${point(-90 - way * bend, ring)}`
    + `Q${f2(x + ring)} ${f2(y)} ${f2(x + ring + BEND)} ${f2(y)}L${end}`];
}

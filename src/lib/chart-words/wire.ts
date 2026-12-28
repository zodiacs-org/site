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

/** The shorter way from one place on the circle to another, in degrees: clockwise is more. */
const between = (from: number, to: number) => mod(to - from + 180, 360) - 180;

/**
 * How far the light reaches to each side of a slice's middle where the symbols
 * stand, in degrees: a slice is 15 each way, and one of its symbols may stand
 * so near the edge that it needs a little more.
 */
export function litAside(slice: number, turn: number): [from: number, to: number] {
  const aside = between(slice, turn);
  return [Math.min(-15, aside - 8), Math.max(15, aside + 8)];
}

/** A symbol on the whole chart: degrees clockwise from the bottom, distance from the centre and size, on the wheel's own scale. */
export interface Spot { turn: number; radius: number; scale: number }

/** A symbol's own size, half of it, and how much larger the one being read is: less where they stand close. */
const HALF = 16;
export const enlarged = ({ scale }: Spot) => scale * (scale < 1 ? 1.2 : 1.35);

/** Where the line leaves the rim: beside the symbol, but in its own sign even when close neighbours have moved it past the edge. */
export const wayOut = (slice: number, turn: number) => slice + clamp(between(slice, turn), -12.5, 12.5);

/**
 * Two strokes: from the open centre to the symbol and on to where the words
 * begin (the ring `words`), then from the rim, at `out`, to the card. Of the
 * first, a piece is left out where another symbol stands in its way.
 */
export function wirePath(stage: WideStage, spot: Spot, others: readonly Spot[], words: number, out: number): [string, string] {
  const { x, y, scale } = stage;
  const point = (degrees: number, r: number) => { const [dx, dy] = at(degrees, r); return `${f2(x + dx)} ${f2(y + dy)}`; };
  const symbol = HALF * enlarged(spot) + 1.4;
  const free = (side: (other: Spot) => boolean) => !others.some((other) => side(other)
    && Math.abs(between(spot.turn, other.turn)) * Math.PI / 180 * other.radius < HALF * other.scale + 3);
  const inner = [
    ...(free(({ radius }) => radius < spot.radius) ? [[HUB - 4, spot.radius - symbol]] : []),
    ...(free(({ radius }) => radius > spot.radius) ? [[spot.radius + symbol, words]] : []),
  ].filter(([from, to]) => to - from > 3)
    .map(([from, to]) => `M${point(spot.turn, from * scale)}L${point(spot.turn, to * scale)}`).join('') || 'M0 0';
  const turn = out;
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

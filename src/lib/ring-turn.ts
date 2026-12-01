/**
 * The lockup's ring turning once, from the brand's own position (Libra in
 * front) to a person's Sun sign (DESIGN.md, "Brand Lockup"; docs/MOTION.md,
 * "The ring turn"). The ring at rest is always tiltedRingDots(front); this
 * module only says how the twelve dots travel between the two, so the last
 * frame is the ring the lockup already draws.
 *
 * The twelve places of TILTED_RING_DOTS lie on one ellipse (centre 12, 12;
 * rx 10, ry 4), a sign every 30 degrees in zodiac order, and each dot's size
 * and opacity follow its depth: r = 2.15 + 0.95 sin(a), opacity = 0.725 +
 * 0.275 sin(a), where a is the dot's angle on the ellipse (90 degrees is the
 * front). ring-turn.test.ts holds this to the published numbers.
 */
import { TILTED_RING_FRONT, TILTED_RING_INKS, TILTED_RING_SIGNS } from './brand-lockup.mjs';

const STEP = Math.PI / 6;
const FRONT_ANGLE = Math.PI / 2;
const BRAND_INDEX = TILTED_RING_SIGNS.indexOf(TILTED_RING_FRONT);

/**
 * How far the ring turns to bring `front` forward, in radians, the shorter
 * way round (Aries, opposite Libra, goes a half turn). Null when the ring
 * does not turn: no sign, a sign the ring does not know, or Libra itself.
 */
export function ringTurnAngle(front: string | null | undefined): number | null {
  const index = front ? TILTED_RING_SIGNS.indexOf(front) : -1;
  if (index < 0 || index === BRAND_INDEX) return null;
  let steps = (BRAND_INDEX - index + 12) % 12;
  if (steps > 6) steps -= 12;
  return steps * STEP;
}

export interface RingTurnDot {
  sign: string;
  cx: number;
  cy: number;
  r: number;
  fill: string;
  opacity: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The twelve dots when the ring has turned `turned` radians from the brand's
 * own position, listed back to front so nearer dots paint over farther ones.
 */
export function ringTurnFrame(turned: number): RingTurnDot[] {
  return TILTED_RING_SIGNS.map((sign, index) => {
    const angle = FRONT_ANGLE + (index - BRAND_INDEX) * STEP + turned;
    const depth = Math.sin(angle);
    return {
      sign,
      cx: round(12 + 10 * Math.cos(angle)),
      cy: round(12 + 4 * depth),
      r: round(2.15 + 0.95 * depth),
      fill: TILTED_RING_INKS[sign as keyof typeof TILTED_RING_INKS],
      opacity: round(0.725 + 0.275 * depth),
      depth,
    };
  })
    .sort((a, b) => a.depth - b.depth)
    .map(({ depth: _depth, ...dot }) => dot);
}

/** The turn's length: longer for a longer way round, never a full second. */
export function ringTurnDuration(angle: number): number {
  return Math.round(420 + 360 * (Math.abs(angle) / Math.PI));
}

/**
 * The site's easing, cubic-bezier(.23, 1, .32, 1) (docs/MOTION.md), as a
 * function of time from 0 to 1.
 */
export function ringTurnEase(time: number): number {
  if (time <= 0) return 0;
  if (time >= 1) return 1;
  const x1 = 0.23, y1 = 1, x2 = 0.32, y2 = 1;
  const curve = (p1: number, p2: number, s: number) =>
    3 * p1 * s * (1 - s) ** 2 + 3 * p2 * s ** 2 * (1 - s) + s ** 3;
  let low = 0, high = 1, s = time;
  for (let i = 0; i < 24; i += 1) {
    s = (low + high) / 2;
    if (curve(x1, x2, s) < time) low = s; else high = s;
  }
  return curve(y1, y2, s);
}

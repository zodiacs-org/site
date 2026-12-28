/**
 * The wheel of a page built on the server: the still drawing of Wheel.tsx,
 * with every planet's marker clear of its neighbours (./spread.ts) and a line
 * back to its true place.
 *
 * The shared wheel is built into a pinned panel and into every card that has
 * been shared, so its layout stays as it is. It draws the ring of signs here
 * too; the planets and the lines between them are drawn by this file in the
 * same marks, and spread.test.ts holds the two drawings to each other.
 */
import { cloneElement, type VNode } from 'preact';
import { PLANET_GLYPH } from '../glyphs/paths';
import { SIGNS } from '../signs';
import { bodyLeaderPath } from './body-leader';
import { spreadApart } from './spread';
import Wheel, { type WheelProps } from './Wheel';

const SIZE = 420;
const SIGNS_IN = SIZE * 0.395;
const BODIES = SIZE * 0.31;
const ASPECTS = SIZE * 0.235;
const MARKER = SIZE * 0.033;
const GLYPH = SIZE * 0.05;
/** Room for a marker and a hair of air, in degrees. */
const APART = 13;

const ASPECT_COLOR: Record<string, string> = {
  conjunction: 'rgba(238,241,247,0.5)',
  sextile: 'rgba(169,212,196,0.55)',
  trine: 'rgba(182,212,228,0.6)',
  square: 'rgba(222,142,121,0.6)',
  opposition: 'rgba(224,169,180,0.6)',
};

/** 0° Aries on the left, and the zodiac runs counterclockwise. */
const pt = (lon: number, r: number) => {
  const phi = ((180 + lon) * Math.PI) / 180;
  return { x: SIZE / 2 + r * Math.cos(phi), y: SIZE / 2 - r * Math.sin(phi) };
};

export default function StillWheel({ bodies, aspects = [], ariaLabel }: Pick<WheelProps, 'bodies' | 'aspects' | 'ariaLabel'>) {
  const ring = Wheel({ bodies: [], ariaLabel }) as VNode<{ children?: unknown }>;
  const at = spreadApart(bodies, APART);
  const lonOf = new Map(bodies.map(({ body, lon }) => [body, lon]));
  return cloneElement(ring, {}, [
    ring.props.children,
    aspects.filter(({ a, b }) => lonOf.has(a) && lonOf.has(b)).map(({ a, b, type }) => {
      const from = pt(lonOf.get(a)!, ASPECTS);
      const to = pt(lonOf.get(b)!, ASPECTS);
      return <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={ASPECT_COLOR[type]} stroke-width="1" />;
    }),
    bodies.map(({ body, lon, retrograde }) => {
      const { hue } = SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
      const drawn = at.get(body)!;
      const p = pt(drawn, BODIES);
      const tick = [pt(lon, SIGNS_IN), pt(lon, SIGNS_IN - SIZE * 0.014)];
      const leader = bodyLeaderPath(lon, drawn, SIGNS_IN - SIZE * 0.014, BODIES + MARKER, pt);
      return (
        <g class="wheel__body">
          <line x1={tick[0].x} y1={tick[0].y} x2={tick[1].x} y2={tick[1].y} stroke={hue} stroke-width="1.4" />
          {leader && <path data-body-leader={body} d={leader} fill="none" stroke={hue} stroke-opacity="0.6" stroke-width="1" pointer-events="none" />}
          <circle cx={p.x} cy={p.y} r={MARKER} fill="rgba(15,18,26,0.92)" stroke={hue} stroke-opacity="0.55" stroke-width="1" />
          <g
            transform={`translate(${p.x} ${p.y}) scale(${GLYPH / 24}) translate(-12 -12)`}
            fill="none"
            stroke="#EEF1F7"
            stroke-width={1.4 * 24 / GLYPH}
            stroke-linecap="round"
            stroke-linejoin="round"
            style="color:#EEF1F7"
            dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[body] ?? '' }}
          />
          {retrograde && <text x={p.x + SIZE * 0.032} y={p.y + SIZE * 0.028} text-anchor="middle" font-size={SIZE * 0.017} fill="rgba(224,176,128,0.9)" font-family="var(--font-mono)">Rx</text>}
        </g>
      );
    }),
  ]);
}

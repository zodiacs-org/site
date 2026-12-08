/**
 * The almanac's plate as a vector mark: the Meridian Plate's geometry
 * (src/components/yearbook/scenes/meridian-plate.ts) at mark size, for the
 * cover, the gift card and the plate's own still. A horizon, a meridian and
 * the ecliptic tilted at the obliquity (23.44°), the year's eclipses on the
 * ring and Mercury's retrogrades just inside it, each at its place in its
 * month, and twelve season rays at the middle of each month in the hue of
 * the sign the Sun holds for most of it. With a reading, a month's ray grows
 * with its pace and the horizon leans with the year (the cover); without one
 * every ray is even and the horizon level.
 *
 * It wears the same classes as AlmanacEmblem (which stays for the share
 * card's generator), so the cover's rays settle with the same rule
 * (src/styles/yearbook.css); the horizon leans through a group the cover's
 * reveal can turn (src/styles/yearbook-plate.css). On white paper the print
 * edition draws it in one ink. Decorative and of fixed size, so it never
 * moves anything around it.
 */
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';
import { plateAngle } from '../../lib/yearbook/sky-marks';

export interface EmblemMarks {
  eclipses: readonly { position: number; type: 'solar' | 'lunar'; sign: string }[];
  loops: readonly { start: number; end: number }[];
}

interface Props {
  /** Each month's pace from 0 to 10, or null for a month not shown. */
  paces?: readonly (number | null)[];
  /** The year's score from 0 to 10: the horizon leans by (score - 5) × 1.6 degrees, at most 8. */
  year?: number | null;
  /** Every month's ray shown at one length, with no reading (the gift card, the plate's still). */
  even?: boolean;
  /** The shared sky's eclipses and Mercury's loops, by month position. */
  marks?: EmblemMarks | null;
  size?: number;
  class?: string;
  /** Let the shown rays settle in once (the cover of a reading). */
  settle?: boolean;
}

const CENTER = 120;
const RING = 84;
const LOOP = 74;
const RAY_FROM = 92;
const OBLIQUITY = 23.44;

const fixed = (value: number) => value.toFixed(2);
const at = (radius: number, angle: number) => [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)];

/** The horizon's lean for a year score, in degrees. */
export function horizonLean(year: number | null | undefined): number {
  return year === null || year === undefined ? 0 : Math.max(-8, Math.min(8, (year - 5) * 1.6));
}

export default function AlmanacEmblemPrint({ paces, year = null, even = false, marks = null, size = 168, class: className, settle = false }: Props) {
  const lean = fixed(horizonLean(year));
  return (
    <svg
      class={className ? `yb-emblem yb-emblem--plate ${className}` : 'yb-emblem yb-emblem--plate'}
      viewBox="0 0 240 240"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-settle={settle ? '' : undefined}
    >
      <circle class="yb-emblem__ring" cx={CENTER} cy={CENTER} r={RING} />
      <ellipse class="yb-emblem__meridian" cx={CENTER} cy={CENTER} rx={24} ry={RING} />
      <ellipse class="yb-emblem__ecliptic" cx={CENTER} cy={CENTER} rx={RING} ry={34} transform={`rotate(${-OBLIQUITY} ${CENTER} ${CENTER})`} />
      <g class="yb-emblem__horizon-g" style={`--lean:${lean}deg`} transform={`rotate(${lean} ${CENTER} ${CENTER})`}>
        <ellipse class="yb-emblem__horizon" cx={CENTER} cy={CENTER} rx={RING} ry={19} />
      </g>
      {marks?.loops.map((loop) => {
        const [x1, y1] = at(LOOP, plateAngle(loop.start)).map(fixed);
        const [x2, y2] = at(LOOP, plateAngle(Math.min(loop.end, 12))).map(fixed);
        return <path key={`loop-${loop.start}`} class="yb-emblem__loop" d={`M${x1} ${y1}A${LOOP} ${LOOP} 0 0 1 ${x2} ${y2}`} />;
      })}
      {marks?.eclipses.map((eclipse) => {
        const [cx, cy] = at(RING, plateAngle(eclipse.position)).map(fixed);
        return eclipse.type === 'solar'
          ? <g key={`eclipse-${eclipse.position}`} class="yb-emblem__eclipse" style={`--ray:var(--sign-${eclipse.sign})`}>
            <circle class="yb-emblem__solar" cx={cx} cy={cy} r={3.4} />
            <circle class="yb-emblem__core" cx={cx} cy={cy} r={1.5} />
          </g>
          : <circle key={`eclipse-${eclipse.position}`} class="yb-emblem__lunar" cx={cx} cy={cy} r={2.6} style={`--ray:var(--sign-${eclipse.sign})`} />;
      })}
      <circle class="yb-emblem__observer" cx={CENTER} cy={CENTER} r={2.6} />
      {MONTH_SEASON_SIGNS.map((sign, index) => {
        const pace = paces?.[index];
        const paced = typeof pace === 'number' && Number.isFinite(pace);
        const length = paced ? 5 + Math.max(0, Math.min(10, pace)) * 1.3 : even ? 7 : 6;
        const angle = plateAngle(index + 0.5);
        const [x1, y1] = at(RAY_FROM, angle).map(fixed);
        const [x2, y2] = at(RAY_FROM + length, angle).map(fixed);
        return (
          <line
            key={sign}
            class="yb-emblem__month"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            style={`--i:${index};--ray:var(--sign-${sign})`}
            data-shown={paced || even ? '' : undefined}
          />
        );
      })}
    </svg>
  );
}

/**
 * The almanac's mark: the sky as seen from one place, a horizon, a meridian
 * and the ecliptic tilted at the obliquity (23.44°), ringed by twelve month
 * marks in the pastel hue of the sign the Sun holds for most of each month.
 * With a reading, a month's mark grows with its pace and the horizon leans
 * with the year's balance; without one the marks are even and the horizon
 * level. Decorative and of fixed size, so it never moves anything around it;
 * its one motion (the marks settling, opacity and transform only) is off for
 * reduced motion and for print (src/styles/yearbook.css).
 */
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';

interface Props {
  /** Each month's pace from 0 to 10, or null for a month not shown. */
  paces?: readonly (number | null)[];
  /** The year's score from 0 to 10: the horizon leans by (score - 5) × 1.6 degrees, at most 8. */
  year?: number | null;
  size?: number;
  class?: string;
  /** Let the shown marks settle in once (the cover of a reading). */
  settle?: boolean;
}

const CENTER = 120;
const RING = 84;
const MARK_FROM = 92;
const OBLIQUITY = 23.44;

export default function AlmanacEmblem({ paces, year = null, size = 200, class: className, settle = false }: Props) {
  const lean = year === null ? 0 : Math.max(-8, Math.min(8, (year - 5) * 1.6));
  return (
    <svg
      class={className ? `yb-emblem ${className}` : 'yb-emblem'}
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
      <ellipse class="yb-emblem__horizon" cx={CENTER} cy={CENTER} rx={RING} ry={19} transform={`rotate(${lean.toFixed(2)} ${CENTER} ${CENTER})`} />
      <circle class="yb-emblem__observer" cx={CENTER} cy={CENTER} r={2.6} />
      {MONTH_SEASON_SIGNS.map((sign, index) => {
        const pace = paces?.[index];
        const shown = typeof pace === 'number' && Number.isFinite(pace);
        const length = shown ? 5 + Math.max(0, Math.min(10, pace)) * 1.3 : 6;
        const angle = ((index * 30 - 90) * Math.PI) / 180;
        const point = (radius: number) => [CENTER + radius * Math.cos(angle), CENTER + radius * Math.sin(angle)].map((value) => value.toFixed(2));
        const [x1, y1] = point(MARK_FROM);
        const [x2, y2] = point(MARK_FROM + length);
        return (
          <line
            key={sign}
            class="yb-emblem__month"
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            style={`--i:${index};stroke:var(--sign-${sign})`}
            data-shown={shown ? '' : undefined}
          />
        );
      })}
    </svg>
  );
}

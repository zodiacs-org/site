/**
 * PersonalSkyEmblem: the Sun, the Moon and the rising sign of one chart as a
 * still hairline orrery, drawn beside the result's summary line (ChartMirror).
 *
 * It turns as the chart wheel below it does (src/lib/wheel/Wheel.tsx): the
 * Ascendant, or 0° Aries without a birth time, sits at 9 o'clock and ecliptic
 * longitude runs counter-clockwise, so each mark sits where the wheel draws
 * that body, and the twelve ticks are the sign boundaries.
 *
 * An unsettled Sun sign, an unsettled Moon degree or a missing Ascendant
 * keeps its dashed ring without a mark.
 *
 * Decorative: the summary line beside it says the same in words, so it is
 * hidden from assistive technology. No ids (two can share a page), no filters
 * and no motion: it is part of a result, which arrives with the result
 * (docs/MOTION.md).
 */
export interface PersonalSkyEmblemProps {
  /** Ecliptic longitude in degrees. */
  sunLon: number;
  /** Null when the Moon's degree is not settled (no birth time, or two possible signs). */
  moonLon: number | null;
  /** The Ascendant; null without a birth time. Also the wheel's anchor, as on the chart wheel. */
  ascLon: number | null;
  sunHue: string | null;
  moonHue: string | null;
  risingHue: string | null;
  size?: number;
}

const C = 60;
const R = { bezel: 57, sun: 46, moon: 34, rising: 22 };
// Mark sizes in the 120-unit box, large enough to read at 64px and clear of
// each other at any longitude (the rings are 12 units apart).
const SUN_R = 6;
const MOON_R = 4.6;
const DEG = Math.PI / 180;
const EDGE = 'var(--hair-3)';
const HAIR = 'var(--hair-2)';
const TICK = 'var(--faint)';
const UNSETTLED = '2 3';

const round = (n: number) => Math.round(n * 100) / 100;
const norm = (lon: number) => ((lon % 360) + 360) % 360;

/**
 * A longitude's point at radius r in the 120-unit box, turned so `anchor`
 * sits at 9 o'clock with longitude counter-clockwise: Wheel.tsx's pt().
 */
export function personalSkyPoint(lon: number, r: number, anchor = 0): [number, number] {
  const d = norm(lon - anchor) * DEG;
  return [round(C - r * Math.cos(d)), round(C + r * Math.sin(d))];
}

/**
 * The Moon's lit part for a Sun-Moon elongation, its bright limb facing +x:
 * the limb's semicircle closed by the terminator, a half-ellipse r·|cos E|
 * wide. Lit fraction (1 - cos E) / 2, as moonPhaseNameFromAngle reads it.
 */
export function moonPhasePath(r: number, elongation: number): string {
  const cosE = Math.cos(elongation * DEG);
  return `M0 ${-r}a${r} ${r} 0 0 1 0 ${2 * r}a${round(r * Math.abs(cosE))} ${r} 0 0 ${cosE < 0 ? 1 : 0} 0 ${-2 * r}z`;
}

/** The twelve sign boundaries on the bezel; the four cardinal ones run longer. */
function ticks(anchor: number): string {
  return Array.from({ length: 12 }, (_, i) => {
    const [x1, y1] = personalSkyPoint(i * 30, R.bezel, anchor);
    const [x2, y2] = personalSkyPoint(i * 30, R.bezel - (i % 3 ? 2.5 : 4.5), anchor);
    return `M${x1} ${y1}L${x2} ${y2}`;
  }).join('');
}

export default function PersonalSkyEmblem({
  sunLon,
  moonLon,
  ascLon,
  sunHue,
  moonHue,
  risingHue,
  size = 88,
}: PersonalSkyEmblemProps) {
  const anchor = ascLon ?? 0;
  const sun = personalSkyPoint(sunLon, R.sun, anchor);
  const moon = moonLon === null ? null : personalSkyPoint(moonLon, R.moon, anchor);
  const rising = ascLon === null ? null : personalSkyPoint(ascLon, R.rising, anchor);
  // The bright limb turns to face the Sun's mark.
  const toSun = moon ? round(Math.atan2(sun[1] - moon[1], sun[0] - moon[0]) / DEG) : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-personal-sky-emblem
    >
      <circle cx={C} cy={C} r={R.bezel} stroke={EDGE} />
      <path d={ticks(anchor)} stroke={TICK} stroke-width=".6" />
      <circle cx={C} cy={C} r=".9" fill={TICK} />
      <circle cx={C} cy={C} r={R.sun} stroke={HAIR} stroke-dasharray={sunHue ? undefined : UNSETTLED} data-ring="sun" />
      <circle cx={C} cy={C} r={R.moon} stroke={HAIR} stroke-dasharray={moon ? undefined : UNSETTLED} data-ring="moon" />
      <circle cx={C} cy={C} r={R.rising} stroke={HAIR} stroke-dasharray={rising ? undefined : UNSETTLED} data-ring="rising" />
      {sunHue && (
        <g data-mark="sun">
          <circle cx={sun[0]} cy={sun[1]} r={SUN_R} fill={sunHue} />
          <circle cx={sun[0]} cy={sun[1]} r="2.2" stroke="var(--void-0)" stroke-opacity=".5" stroke-width=".8" />
        </g>
      )}
      {moon && moonLon !== null && (
        <g data-mark="moon" transform={`translate(${moon[0]} ${moon[1]}) rotate(${toSun})`}>
          <circle r={MOON_R} fill="var(--void-4)" stroke={moonHue ?? 'var(--ink-0)'} stroke-width=".7" />
          <path d={moonPhasePath(MOON_R, moonLon - sunLon)} fill={moonHue ?? 'var(--ink-0)'} />
        </g>
      )}
      {rising && (
        <path
          data-mark="rising"
          d={`M${rising[0] + 5} ${rising[1]}l-5 3l-5 -3l5 -3z`}
          fill={risingHue ?? 'var(--ink-0)'}
        />
      )}
    </svg>
  );
}

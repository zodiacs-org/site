export interface SkyHorizonArcProps {
  /** The chart's Sun sign hue; null draws an empty mark. */
  sunHue?: string | null;
  /** The chart's Moon sign hue, when its birth time settles the Moon. */
  moonHue?: string | null;
  /** The rising sign's hue, when its birth time settles the Ascendant. */
  risingHue?: string | null;
  /** Tonight's phase; null (the server-rendered shell) draws the Moon unlit. */
  moon?: LunarPhase | null;
}

export interface LunarPhase {
  /** Lit fraction of the disc, 0 to 1. */
  illumination: number;
  waxing: boolean;
}

const LINE = 'rgba(198,204,218,0.16)';
const EMPTY = 'rgba(198,204,218,0.36)';
const MOONLIGHT = '#C6CCDA';
const VOID = '#060709';
const SHADE = '#151925';

// The arc is a circle through the two horizon nodes (14,44) and (206,44) and
// the meridian (110,12): centre (110,172), radius 160.
const ARC = 'M14 44A160 160 0 0 1 206 44';
// Fine ticks under the horizon; the longer ones stand at the quarters and the meridian.
const TICKS = Array.from({ length: 15 }, (_, i) => `M${26 + i * 12} 44v${i % 4 === 3 ? 3.5 : 2}`).join('');
// The Sun stands on the arc 18° east of the meridian, about the arc's centre.
const SUN_X = 60.56;
const SUN_Y = 19.83;

const SYNODIC_MONTH_DAYS = 29.530588853;
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/** The mean lunar phase at an instant: close enough to draw a 13px Moon, never quoted as a figure. */
export function meanLunarPhase(atMs: number): LunarPhase {
  const days = (atMs - NEW_MOON_EPOCH_MS) / 86_400_000;
  const cycle = (((days % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS) / SYNODIC_MONTH_DAYS;
  return { illumination: (1 - Math.cos(cycle * 2 * Math.PI)) / 2, waxing: cycle < 0.5 };
}

/** Lit region: the sunward limb's half circle closed by the terminator's half ellipse (rx = r * |1 - 2k|). */
export function skyHorizonLitPath(k: number, waxing: boolean, cx: number, cy: number, r: number): string {
  const rx = (Math.abs(1 - 2 * k) * r).toFixed(2);
  const limb = waxing ? 1 : 0;
  const term = (k > 0.5) === waxing ? 1 : 0;
  return `M${cx} ${cy - r}A${r} ${r} 0 0 ${limb} ${cx} ${cy + r}A${rx} ${r} 0 0 ${term} ${cx} ${cy - r}Z`;
}

/**
 * The returning visitor's sky on the home greeting: the rising sign on the
 * eastern horizon, the Sun on the arc above it and tonight's Moon at the
 * meridian, in the chart's sign hues. Without a chart (the server-rendered
 * shell) it draws the same lines with empty marks, so the greeting keeps one
 * picture while the profile loads. Decorative and still: hidden from
 * assistive technology, and with no motion, as nothing in an island moves.
 */
export default function SkyHorizonArc({ sunHue = null, moonHue = null, risingHue = null, moon = null }: SkyHorizonArcProps) {
  const k = moon ? Math.min(1, Math.max(0, Number.isFinite(moon.illumination) ? moon.illumination : 0)) : 0;
  const moonColor = moonHue ?? MOONLIGHT;

  return (
    <svg class="sky-horizon" viewBox="0 0 220 56" width="220" height="56" aria-hidden="true" focusable="false" data-sky-horizon-arc>
      <g fill="none" stroke={LINE} stroke-width=".75" stroke-linecap="round">
        <path d="M4 44H216" />
        <path d={TICKS} />
        <path d={ARC} />
        <path d="M110 22V44" stroke-dasharray="1.5 2.5" />
      </g>
      <circle cx="206" cy="44" r="2" fill={VOID} stroke={EMPTY} stroke-width=".75" />
      {risingHue
        ? <circle cx="14" cy="44" r="2.6" fill={risingHue} />
        : <circle cx="14" cy="44" r="2.6" fill={VOID} stroke={EMPTY} stroke-width=".75" />}
      {sunHue
        ? <g><circle cx={SUN_X} cy={SUN_Y} r="3.6" fill={sunHue} /><circle cx={SUN_X} cy={SUN_Y} r="1.2" fill={VOID} /></g>
        : <circle cx={SUN_X} cy={SUN_Y} r="3.6" fill={VOID} stroke={EMPTY} stroke-width=".75" />}
      <circle cx="110" cy="12" r="6.5" fill={SHADE} />
      {moon && k > 0.005 && <path d={skyHorizonLitPath(k, moon.waxing, 110, 12, 6.5)} fill={moonColor} />}
      <circle cx="110" cy="12" r="6.5" fill="none" stroke={moon ? moonColor : EMPTY} stroke-width=".8" stroke-opacity={moon ? 0.75 : 1} />
    </svg>
  );
}

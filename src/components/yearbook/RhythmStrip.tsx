/**
 * A month at a glance: one hairline tick for each of its 28 to 31 days, the
 * focus days as filled discs in the season's hue with their numbers, the
 * reset days as hollow rings with theirs, a few day numbers along the axis
 * (the 1st, the 10th, the 20th and the last), and the planet's glyph over
 * each day a turning point lands on. It repeats the month's lists below it,
 * so it is hidden from assistive technology.
 *
 * Only the axis and its ticks are drawn to scale (an SVG stretched to the
 * strip's width, its strokes kept at one pixel); every disc, ring, number and
 * glyph is set at a fixed size in CSS pixels and placed at its day by
 * percentage, so the numbers stay as legible on a 390px phone and in the
 * hero's narrow folio as on a wide screen. A mark within two days of the one
 * before it is set in a second lane, which a narrow strip drops below the
 * axis (a container query), so two marks never cover each other's numbers.
 * Its height follows from its marks alone, so nothing moves when it draws; on
 * white paper it prints in the season's deeper ink
 * (src/styles/yearbook-plate.css).
 */
import { PLANET_GLYPH } from '../../lib/glyphs/paths';
import { ALMANAC_YEAR } from '../../lib/yearbook/edition';
import { PLANET_SIGN } from '../../lib/yearbook/sky-marks';

interface Props {
  /** The month, 0 to 11. */
  month: number;
  focus: readonly { date: string }[];
  reset: readonly { date: string }[];
  turns: readonly { date: string | null; body: string; personal: boolean }[];
  /** The folio in the hero: the same marks in a narrower frame. */
  compact?: boolean;
  class?: string;
}

const fixed = (value: number) => String(Math.round(value * 100) / 100);
const dayOf = (date: string | null, month: number) => (date && Number(date.slice(5, 7)) - 1 === month ? Number(date.slice(8, 10)) : null);

/** The day numbers the axis carries: the 1st, the 10th, the 20th and the last. */
export function stripLabels(days: number): number[] {
  return [1, 10, 20, days];
}

/** Marks this many days apart or more never touch on a narrow strip (24px discs on about 300px for 31 days). */
const CLEAR_DAYS = 3;

/**
 * Each marked day's lane, in day order: on the axis (0) unless it would touch
 * the last mark there, then the second lane (1) unless it would touch the
 * last mark there too. Pure.
 */
export function stripLanes(marked: readonly number[]): Map<number, 0 | 1> {
  const lanes = new Map<number, 0 | 1>();
  let axis = -Infinity;
  let low = -Infinity;
  for (const day of [...marked].sort((a, b) => a - b)) {
    if (day - axis >= CLEAR_DAYS || day - low < CLEAR_DAYS) { lanes.set(day, 0); axis = day; } else { lanes.set(day, 1); low = day; }
  }
  return lanes;
}

export default function RhythmStrip({ month, focus, reset, turns, compact = false, class: className }: Props) {
  const days = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  const at = (day: number) => `left:${fixed(((day - 0.5) / days) * 100)}%`;
  const focused = new Set(focus.map((day) => dayOf(day.date, month)));
  const resting = new Set(reset.map((day) => dayOf(day.date, month)));
  // One glyph a day: the chart's own turning point before the shared sky's.
  const glyphs = new Map<number, string>();
  for (const turn of turns) {
    const day = dayOf(turn.date, month);
    if (day !== null && PLANET_GLYPH[turn.body] && (!glyphs.has(day) || turn.personal)) glyphs.set(day, turn.body);
  }
  const lanes = stripLanes([...new Set([...focused, ...resting])].filter((day): day is number => day !== null));
  const lane = (day: number) => (lanes.get(day) === 1 ? '1' : undefined);
  let order = 0;
  const marks = [];
  for (let day = 1; day <= days; day += 1) {
    if (focused.has(day)) marks.push(<span key={`f${day}`} class="yb-strip__focus" style={`${at(day)};--i:${order++}`} data-lane={lane(day)}>{day}</span>);
    else if (resting.has(day)) marks.push(<span key={`r${day}`} class="yb-strip__reset" style={`${at(day)};--i:${order++}`} data-lane={lane(day)}>{day}</span>);
    const body = glyphs.get(day);
    if (body) {
      marks.push(<span key={`g${day}`} class="yb-strip__glyph" style={`${at(day)};--i:${order++};--glyph:var(--sign-${PLANET_SIGN[body] ?? 'libra'})`}>
        <svg viewBox="0 0 24 24" width="16" height="16" focusable="false" dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[body] }} />
      </span>);
    }
  }
  // A day number under the axis, unless its own disc or ring already prints it.
  const labels = stripLabels(days).filter((day) => !focused.has(day) && !resting.has(day));
  return (
    <div class={['yb-strip', compact ? 'yb-strip--folio' : '', className ?? ''].filter(Boolean).join(' ')} aria-hidden="true" data-lanes={[...lanes.values()].includes(1) ? '2' : undefined}>
      <div class="yb-strip__field">
        <svg class="yb-strip__axis" viewBox={`0 0 ${days} 12`} preserveAspectRatio="none" focusable="false">
          <line x1={0} y1={6} x2={days} y2={6} />
          {Array.from({ length: days }, (_, index) => <line key={index} class="yb-strip__tick" x1={index + 0.5} y1={2} x2={index + 0.5} y2={10} />)}
        </svg>
        {labels.map((day) => <span key={`d${day}`} class="yb-strip__day" style={at(day)}>{day}</span>)}
        {marks}
      </div>
    </div>
  );
}

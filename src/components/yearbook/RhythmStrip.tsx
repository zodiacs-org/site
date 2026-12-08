/**
 * A month at a glance: one hairline tick for each of its 28 to 31 days, the
 * focus days as filled discs in the season's hue with their numbers, the
 * reset days as hollow rings, and the planet's glyph over each day a turning
 * point lands on. It repeats the month's lists below it, so it is hidden
 * from assistive technology. Its box keeps the drawing's proportions, so
 * nothing moves when it draws; on white paper it prints in the season's
 * deeper ink (src/styles/yearbook-plate.css).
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
  /** The folio in the hero: a little taller, with room for the glyphs. */
  compact?: boolean;
  class?: string;
}

const WIDTH = 620;
const fixed = (value: number) => String(Math.round(value * 100) / 100);
const dayOf = (date: string | null, month: number) => (date && Number(date.slice(5, 7)) - 1 === month ? Number(date.slice(8, 10)) : null);

export default function RhythmStrip({ month, focus, reset, turns, compact = false, class: className }: Props) {
  const days = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  const height = compact ? 60 : 52;
  const axis = compact ? 36 : 31;
  const step = WIDTH / days;
  const focused = new Set(focus.map((day) => dayOf(day.date, month)));
  const resting = new Set(reset.map((day) => dayOf(day.date, month)));
  // One glyph a day: the chart's own turning point before the shared sky's.
  const glyphs = new Map<number, string>();
  for (const turn of turns) {
    const day = dayOf(turn.date, month);
    if (day !== null && PLANET_GLYPH[turn.body] && (!glyphs.has(day) || turn.personal)) glyphs.set(day, turn.body);
  }
  let order = 0;
  const cells = [];
  for (let day = 1; day <= days; day += 1) {
    const x = (day - 0.5) * step;
    const cx = fixed(x);
    cells.push(<line key={`t${day}`} class="yb-strip__tick" x1={cx} y1={axis - 4} x2={cx} y2={axis + 4} />);
    if (focused.has(day)) {
      cells.push(<g key={`f${day}`} class="yb-strip__focus" style={`--i:${order++}`}>
        <circle cx={cx} cy={axis} r={compact ? 7.5 : 7} />
        <text x={cx} y={fixed(axis + 3)}>{day}</text>
      </g>);
    } else if (resting.has(day)) {
      cells.push(<g key={`r${day}`} class="yb-strip__reset" style={`--i:${order++}`}>
        <circle cx={cx} cy={axis} r={compact ? 6.8 : 6.2} />
        <text x={cx} y={fixed(axis + 2.8)}>{day}</text>
      </g>);
    } else if (day === 1 || day === days || day % 5 === 0) {
      cells.push(<text key={`d${day}`} class="yb-strip__day" x={cx} y={axis + 16}>{day}</text>);
    }
    const body = glyphs.get(day);
    if (body) {
      // The outer group settles (a CSS transform); the inner one keeps its place, which a CSS transform would replace.
      cells.push(<g key={`g${day}`} class="yb-strip__glyph" style={`--i:${order++};--glyph:var(--sign-${PLANET_SIGN[body] ?? 'libra'})`}>
        <g transform={`translate(${fixed(x - 7)} ${compact ? 4 : 2}) scale(0.58)`} dangerouslySetInnerHTML={{ __html: PLANET_GLYPH[body] }} />
      </g>);
    }
  }
  return (
    <svg
      class={['yb-strip', compact ? 'yb-strip--folio' : '', className ?? ''].filter(Boolean).join(' ')}
      viewBox={`0 0 ${WIDTH} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      <line class="yb-strip__axis" x1={6} y1={axis} x2={WIDTH - 6} y2={axis} />
      {cells}
    </svg>
  );
}

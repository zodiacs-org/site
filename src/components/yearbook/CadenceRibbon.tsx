/**
 * Pace by month as one line through the year: a curve through each month's
 * pace over the ordinary month (5), washed in each season's hue down to that
 * line, a season disc for every month, the year's eclipses above and
 * Mercury's retrogrades below, and a bar under every month in the style its
 * key gives its character: solid for a focus month, a hairline for an even
 * one, dotted for a reset month. A bar wears ink, never a season's hue, so no
 * month reads as a character it is not. Every edition holds all twelve paces
 * (the Year Ahead Score works them out on this device); a month the edition
 * does not hold a pace for (score null) shows the dates everyone shares and
 * nothing else.
 *
 * A short readout over the figure names one month: the one pointed at,
 * tapped or arrowed to, else the last one chosen (January to begin with),
 * with its pace, character and first date. It is one fixed line pair, so it
 * never leaves an empty box and never moves anything. Choosing a month goes
 * to its page when it is open, else to its chapter below.
 *
 * The curve tells its story once, as the almanac's own arrival when it first
 * comes into view: it draws from January to December at one speed in time,
 * each month's point and number arrive as the line reaches them, then the
 * wash, the bars and, last, the eclipses and retrogrades. Opacity, transform
 * and stroke-dashoffset only, ending by 2.5 s (docs/MOTION.md, "Stories").
 * The finished curve is the markup: under reduced motion, in print, before
 * the island runs and once a key reaches it, it is simply there. It never
 * uses the entrance runtime's marks, since it is part of a result.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ALMANAC_WORDS, type AlmanacWords, type MonthCharacter } from '../../lib/yearbook/copy';
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';
import { splinePath } from '../../lib/yearbook/sky-marks';

export interface RibbonMonth {
  index: number;
  name: string;
  /** The month's pace, or null for the dates everyone shares alone. */
  score: number | null;
  character: MonthCharacter | null;
  /** The month's page is open in the almanac: choosing it goes there rather than to its chapter. */
  open: boolean;
  /** The readout's last line: the month's first turning point when its page is open, else the first date everyone shares. */
  first: string | null;
}

interface Props {
  months: readonly RibbonMonth[];
  eclipses: readonly { position: number; type: 'solar' | 'lunar' }[];
  loops: readonly { start: number; end: number }[];
  /** Goes to a month: its page in the almanac, or its chapter below. */
  onPick: (index: number) => void;
  /** The ribbon's words, in the page's language; English without them. */
  words?: AlmanacWords;
}

const WIDTH = 720;
const HEIGHT = 200;
const TOP = 26;
const BOTTOM = 166;
const COLUMN = WIDTH / 12;
/** The whole year's line draws in 1.6 s; the story ends with the eclipses at 2.42 s. */
const DRAW_MS = 1600;
const STORY_MS = 2450;

const fixed = (value: number) => Math.round(value * 100) / 100;
const yOf = (score: number) => fixed(BOTTOM - (Math.max(0, Math.min(10, score)) / 10) * (BOTTOM - TOP));
const xOf = (index: number) => fixed((index + 0.5) * COLUMN);
const BASE = yOf(5);
/** Each character's bar, as the key draws it. */
const BAR: Record<MonthCharacter, string> = { focus: 'yb-ribbon__bar yb-ribbon__bar--focus', balanced: 'yb-ribbon__bar yb-ribbon__bar--even', reset: 'yb-ribbon__bar yb-ribbon__bar--reset' };

function storyAllowed(): boolean {
  return typeof window !== 'undefined'
    && typeof IntersectionObserver !== 'undefined'
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Each run of months the edition holds a pace for, in order. */
function runs(months: readonly RibbonMonth[]): RibbonMonth[][] {
  const out: RibbonMonth[][] = [];
  for (const month of months) {
    if (month.score === null) continue;
    const last = out.at(-1);
    if (last && last.at(-1)!.index === month.index - 1) last.push(month);
    else out.push([month]);
  }
  return out;
}

export default function CadenceRibbon({ months, eclipses, loops, onPick, words: W = ALMANAC_WORDS }: Props) {
  const held = months.filter((month) => month.score !== null);
  const groups = runs(months);
  const drawn = groups.length === 1 && groups[0].length === 1 ? 420 : DRAW_MS;
  const right = held.length ? Math.max(...held.map((month) => month.index)) + 1 : 0;
  const delay = (index: number) => Math.round(((index + 0.5) / Math.max(right, 1)) * drawn);
  const [story, setStory] = useState<'wait' | 'play' | null>(() => (storyAllowed() ? 'wait' : null));
  const [shown, setShown] = useState(-1);
  const [active, setActive] = useState(0);
  const mark = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const played = useRef(held.length);

  // The story plays once its middle line comes into view, then holds still.
  useEffect(() => {
    if (story !== 'wait' || !mark.current) return;
    let timer = 0;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      setStory('play');
      timer = window.setTimeout(() => setStory(null), STORY_MS);
    });
    watch.observe(mark.current);
    return () => { watch.disconnect(); window.clearTimeout(timer); };
  }, [story === 'wait']);

  // Paces the edition adds later draw their line in once, as the year's line did.
  useEffect(() => {
    if (held.length === played.current) return;
    played.current = held.length;
    if (!storyAllowed()) return;
    setStory('wait');
  }, [held.length]);

  const columns = groups.map((group) => {
    if (group.length === 1) {
      const [month] = group;
      const y = yOf(month.score!);
      return { key: `run-${month.index}`, d: `M${fixed(month.index * COLUMN + 8)} ${y}L${fixed((month.index + 1) * COLUMN - 8)} ${y}`, area: null as string | null, months: group };
    }
    const points = group.map((month) => [xOf(month.index), yOf(month.score!)] as const);
    const d = splinePath(points);
    return { key: `run-${group[0].index}`, d, area: `${d}L${points.at(-1)![0]} ${BASE}L${points[0][0]} ${BASE}Z`, months: group };
  });

  // The readout names the month pointed at, else the last one chosen.
  const reading = months[shown >= 0 ? shown : active] ?? months[0];
  const pick = (index: number) => { setActive(index); onPick(index); };
  const keys = (event: KeyboardEvent, index: number) => {
    const next = event.key === 'ArrowRight' ? Math.min(11, index + 1)
      : event.key === 'ArrowLeft' ? Math.max(0, index - 1)
        : event.key === 'Home' ? 0 : event.key === 'End' ? 11 : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <div class="yb-ribbon" onFocusIn={() => { if (story) setStory(null); }}>
      {reading && <div class="yb-ribbon__readout" aria-hidden="true" data-on={shown >= 0 ? '' : undefined}>
        <span class="yb-ribbon__readout-row">
          <span class="yb-ribbon__readout-name">{W.monthTitle(reading.name)}</span>
          <span class="yb-ribbon__readout-pace">{reading.score !== null ? W.pace(W.decimal(reading.score.toFixed(1))) : W.season(MONTH_SEASON_SIGNS[reading.index])}</span>
          <span class="yb-ribbon__readout-character">{reading.character ? W.character[reading.character] : W.sharedTag}</span>
        </span>
        <span class="yb-ribbon__readout-first">{reading.first ?? W.chapterQuiet}</span>
      </div>}
      <div class="yb-ribbon__figure">
        <span class="yb-ribbon-go" ref={mark} data-story={story ?? undefined} aria-hidden="true" />
        <ol class="yb-ribbon__values" aria-hidden="true">
          {months.map((month) => <li key={month.index} style={`--t:${delay(month.index)}ms`}>{month.score === null ? '' : month.score >= 9.95 ? '10' : W.decimal(month.score.toFixed(1))}</li>)}
        </ol>
        <div class="yb-ribbon__plot">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={W.ribbonLabel} style={`--draw:${drawn}ms`}>
            {months.map((month) => <line key={`grid-${month.index}`} class="yb-ribbon__grid" x1={fixed(month.index * COLUMN)} y1={TOP} x2={fixed(month.index * COLUMN)} y2={BOTTOM} />)}
            <line class="yb-ribbon__base" x1={0} y1={BASE} x2={WIDTH} y2={BASE} />
            {months.filter((month) => month.score === null).map((month) => (
              <line key={`stub-${month.index}`} class="yb-ribbon__stub" x1={fixed(month.index * COLUMN + 4)} y1={BASE} x2={fixed((month.index + 1) * COLUMN - 4)} y2={BASE} />
            ))}
            <defs>
              {columns.filter((column) => column.area).map((column) => <clipPath key={column.key} id={`yb-ribbon-${column.key}`}><path d={column.area!} /></clipPath>)}
            </defs>
            {columns.map((column) => (column.area
              ? <g key={`wash-${column.key}`} class="yb-ribbon__wash" clip-path={`url(#yb-ribbon-${column.key})`}>
                {column.months.map((month) => <rect key={month.index} x={fixed(month.index * COLUMN)} y={TOP} width={fixed(COLUMN + 0.5)} height={BOTTOM - TOP} style={`fill:var(--sign-${MONTH_SEASON_SIGNS[month.index]})`} />)}
              </g>
              : <rect
                key={`wash-${column.key}`}
                class="yb-ribbon__wash"
                x={fixed(column.months[0].index * COLUMN)}
                y={Math.min(BASE, yOf(column.months[0].score!))}
                width={fixed(COLUMN)}
                height={fixed(Math.abs(BASE - yOf(column.months[0].score!)))}
                style={`fill:var(--sign-${MONTH_SEASON_SIGNS[column.months[0].index]})`}
              />))}
            {columns.map((column) => <path key={`line-${column.key}`} class="yb-ribbon__spline" d={column.d} pathLength={1} />)}
            {months.map((month) => <circle key={`disc-${month.index}`} class="yb-ribbon__disc" cx={xOf(month.index)} cy={BASE} r={4} style={`fill:var(--sign-${MONTH_SEASON_SIGNS[month.index]})`} />)}
            {held.map((month) => (
              <g key={`pt-${month.index}`} class="yb-ribbon__pt" data-on={month.index === shown ? '' : undefined} style={`--t:${delay(month.index)}ms`}>
                <circle cx={xOf(month.index)} cy={yOf(month.score!)} r={4.2} />
              </g>
            ))}
            {held.map((month) => (
              <line
                key={`bar-${month.index}`}
                class={BAR[month.character ?? 'balanced']}
                x1={fixed(month.index * COLUMN + 14)}
                y1={BOTTOM + 14}
                x2={fixed((month.index + 1) * COLUMN - 14)}
                y2={BOTTOM + 14}
              />
            ))}
            {eclipses.map((eclipse) => {
              const x = fixed(eclipse.position * COLUMN);
              return eclipse.type === 'solar'
                ? <g key={`e-${eclipse.position}`} class="yb-ribbon__tick"><circle class="yb-ribbon__solar" cx={x} cy={14} r={4.4} /><circle class="yb-ribbon__core" cx={x} cy={14} r={2} /></g>
                : <g key={`e-${eclipse.position}`} class="yb-ribbon__tick"><circle class="yb-ribbon__lunar" cx={x} cy={14} r={3.4} /></g>;
            })}
            {loops.map((loop) => (
              <g key={`m-${loop.start}`} class="yb-ribbon__tick">
                <line class="yb-ribbon__retro" x1={fixed(loop.start * COLUMN)} y1={BOTTOM + 6} x2={fixed(Math.min(loop.end, 12) * COLUMN)} y2={BOTTOM + 6} />
                <line class="yb-ribbon__retro" x1={fixed(loop.start * COLUMN)} y1={BOTTOM + 9} x2={fixed(Math.min(loop.end, 12) * COLUMN)} y2={BOTTOM + 9} />
              </g>
            ))}
          </svg>
          <div class="yb-ribbon__hits" role="group" aria-label={W.ribbonMonths} onMouseLeave={() => setShown(-1)}>
            {months.map((month) => (
              <button
                key={month.index}
                type="button"
                ref={(node) => { buttons.current[month.index] = node; }}
                tabIndex={month.index === active ? 0 : -1}
                aria-label={month.score !== null && month.character
                  ? W.ribbonMonth(month.name, W.decimal(month.score.toFixed(1)), W.characterInline[month.character])
                  : W.ribbonShared(month.name)}
                data-on={month.index === shown ? '' : undefined}
                onMouseEnter={() => setShown(month.index)}
                onFocus={() => { setShown(month.index); setActive(month.index); }}
                onBlur={() => setShown(-1)}
                onKeyDown={(event) => keys(event, month.index)}
                onClick={() => pick(month.index)}
              />
            ))}
          </div>
        </div>
        <ol class="yb-ribbon__names" aria-hidden="true">
          {months.map((month) => <li key={month.index} data-open={month.open ? '' : undefined}>{W.monthShort[month.index]}</li>)}
        </ol>
      </div>
      <ul class="yb-ribbon__key">
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><line class="yb-ribbon__bar yb-ribbon__bar--focus" x1="2" y1="7" x2="12" y2="7" /></svg>{W.ribbonKey.focus}</li>
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><line class="yb-ribbon__bar yb-ribbon__bar--even" x1="2" y1="7" x2="12" y2="7" /></svg>{W.ribbonKey.even}</li>
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><line class="yb-ribbon__bar yb-ribbon__bar--reset" x1="2" y1="7" x2="12" y2="7" /></svg>{W.ribbonKey.reset}</li>
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><circle class="yb-ribbon__solar" cx="7" cy="7" r="4.5" /><circle class="yb-ribbon__core" cx="7" cy="7" r="2" /></svg>{W.ribbonKey.solar}</li>
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><circle class="yb-ribbon__lunar" cx="7" cy="7" r="3.8" /></svg>{W.ribbonKey.lunar}</li>
        <li><svg viewBox="0 0 14 14" aria-hidden="true"><line class="yb-ribbon__retro" x1="2" y1="5.5" x2="12" y2="5.5" /><line class="yb-ribbon__retro" x1="2" y1="8.5" x2="12" y2="8.5" /></svg>{W.ribbonKey.mercury}</li>
      </ul>
    </div>
  );
}

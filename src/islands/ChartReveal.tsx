/**
 * What an English full birth chart opens with on a phone: the way into the
 * chart reader, which says the chart in plain words and turns the wheel as it
 * goes (src/lib/chart-words, by the site owner's request, 18 December 2026),
 * and a placement selector that drives the page's own wheel. The reader took
 * the place of the five cards of ZOD-467. The full result follows below,
 * unchanged. Fetched with the engine when a chart starts calculating on a
 * phone, and drawn in the same render as the result, so nothing above or
 * below it moves when it appears.
 *
 * Nothing here moves by itself (docs/MOTION.md: results never wait). The
 * reader's code is fetched when its button is pressed, and it opens in a
 * dialog over the page.
 *
 * Privacy: this part of the page shows no sign picture, and the reader asks
 * for all twelve whichever chart is shown. The reader keeps its answers in
 * memory until the chart changes or the page is left; nothing is stored or sent.
 */
import type { EntityRef } from '../lib/scene/types';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ShareIcon } from './StoryShare';
import { birthDateUnder18 } from '../lib/birth-date-policy';
import { placementCards, type PlacementCard, type PlacementKind } from '../lib/chart-reveal';
import type { ChartWords, ReaderProgress } from '../lib/chart-words/sheet';
import { createModuleLoader } from '../lib/module-load';
import { signBySlug, signName } from '../lib/signs';
import { t } from '../lib/i18n';
import type { Chart } from '../lib/engine/types';
import { CHART_REVEAL_CSS } from './chart-reveal-sheet';

const loadChartWords = createModuleLoader(() => import('../lib/chart-words/sheet'));

// This part of the result brings its own sheet (chart-reveal-sheet.ts): added
// when the module first runs, which is before the result that holds it is drawn.
if (typeof document !== 'undefined' && !document.querySelector('style[data-chart-reveal-css]')) {
  const sheet = document.createElement('style');
  sheet.setAttribute('data-chart-reveal-css', '');
  sheet.textContent = CHART_REVEAL_CSS;
  document.head.append(sheet);
}

export interface ChartRevealProps {
  chart: Chart;
  read: (kind: PlacementKind, slug: string) => string;
  subject: 'self' | 'other';
  /** The reader came for something in the full reading (practice from Learn), so it starts open. */
  fullReading?: boolean;
  /** The Gregorian civil date the chart was computed from (birth-date-policy.ts). */
  birthDate?: string;
  saveError?: string | null;
  saved: boolean;
  onSave: (trigger: EventTarget | null) => void;
  shareLabel: string;
  shareDisabled: boolean;
  onShare: () => void;
  wheelSelection?: { label: string; placement:number };
  onPlacement?: (index: number) => void;
  onAddTime: (event: Pick<MouseEvent, 'currentTarget'>) => void;
  onReader?: (step: 'opened' | 'finished') => void;
}

// English only: the lines are the English interpretation text.
const KIND_LABEL: Record<PlacementKind, string> = { sun: t('en', 'sun'), moon: t('en', 'moon'), rising: t('en', 'rising') };
const NEEDS_TIME = t('en', 'needsBirthTime');
/** Why each placement waits for a birth time, in the result's own notices. */
const NEEDS_TIME_NOTE: Record<PlacementKind, string> = {
  sun: t('en', 'unknownTimeSunReference'),
  moon: t('en', 'moonUnverifiedNotice'),
  rising: t('en', 'risingTimeHelp'),
};

function hueOf(card: PlacementCard): string | undefined {
  if (card.state === 'sign') return signBySlug(card.slug).hue;
  if (card.state === 'either') return signBySlug(card.candidates[0]).hue;
  return undefined;
}

export function wheelReading(selection: EntityRef | null, describe: (ref: EntityRef) => string) {
  if (selection?.kind !== 'body' && selection?.kind !== 'angle') return undefined;
  return {
    label: describe(selection),
    placement: selection.kind === 'angle' ? (selection.angle === 'asc' ? 2 : -1) : ['Sun', 'Moon'].indexOf(selection.body),
  };
}

/** The chart reader for this chart: opened by its button, kept while the chart is, gone with it. */
function useChartWords({ chart, subject, birthDate, onAddTime, onReader }: ChartRevealProps) {
  const button = useRef<HTMLButtonElement>(null);
  const words = useRef<ChartWords | null>(null);
  const [progress, setProgress] = useState<ReaderProgress | null>(null);
  const [state, setState] = useState<'ready' | 'loading' | 'failed'>('ready');
  const young = birthDate ? birthDateUnder18(birthDate) : false;
  const shown = useRef<Chart | null>(null);
  const calls = useRef({ onAddTime, onReader });
  calls.current = { onAddTime, onReader };
  useEffect(() => {
    shown.current = chart;
    setProgress(null);
    setState('ready');
    return () => {
      shown.current = null;
      words.current?.destroy();
      words.current = null;
    };
  }, [chart, subject, young]);

  const open = async () => {
    if (state === 'loading') return;
    if (!words.current) {
      setState('loading');
      try {
        const { createChartWords } = await loadChartWords();
        if (shown.current !== chart) return;
        let finished = false;
        words.current ??= createChartWords({
          chart,
          subject,
          young,
          onAddTime: () => calls.current.onAddTime({ currentTarget: button.current }),
          onProgress: (next) => {
            setProgress(next);
            if (next.read === next.of && !finished) { finished = true; calls.current.onReader?.('finished'); }
          },
        });
        calls.current.onReader?.('opened');
      } catch {
        if (shown.current === chart) setState('failed');
        return;
      }
      setState('ready');
    }
    words.current.open(button.current);
  };
  return { button, open, progress, state };
}

export default function ChartReveal(props: ChartRevealProps) {
  const {
    chart, read, subject, onPlacement, wheelSelection, saveError, saved, onSave, shareLabel, shareDisabled, onShare, onAddTime,
  } = props;
  const placements = placementCards(chart, read);
  const [expanded, setExpanded] = useState(props.fullReading ?? false);
  const [picked, select] = useState(0);
  const selected = wheelSelection?.placement ?? picked;
  const current = placements[selected];
  const { button, open, progress, state } = useChartWords(props);

  return (
    <section class="chart-reveal" aria-label={subject === 'other' ? 'The chart' : 'Your chart'} data-chart-reveal>
      <div class="chart-glance">
        <div class="chart-glance__head">
          <h3>{subject === 'other' ? 'Their birth chart' : 'Your birth chart'}</h3>
          <button type="button" onClick={onShare} disabled={shareDisabled} aria-label={shareLabel}><ShareIcon /></button>
        </div>
        {/* The dock hides its own save button when this row has one. */}
        <div class={`chart-glance__acts${subject === 'other' ? '' : ' chart-glance__save'}`}>
          <button type="button" class="chart-glance__read" ref={button} aria-haspopup="dialog" aria-busy={state === 'loading'}
            onPointerDown={() => void loadChartWords().catch(() => {})} onClick={() => void open()} data-chart-words-open>
            {!progress?.read ? 'Read it in plain words' : progress.read < progress.of ? 'Keep reading' : 'Read it again'}
          </button>
          {subject !== 'other' && (saved ? <>
            <a href="/today/" data-saved-today>Saved · See Today <span aria-hidden="true">→</span></a>
            <span class="sr-only" role="status">Saved on this device</span>
          </> : <>
            <button type="button" data-chart-reveal-save aria-describedby={saveError ? 'phone-save-error' : undefined}
              onClick={event => onSave(event.currentTarget)}>Save on this device</button>
            {saveError && <span role="alert" class="calc__error" id="phone-save-error">{saveError}</span>}
          </>)}
          {state === 'failed' && <span role="alert" class="calc__error">The cards could not be loaded. Check your connection and try again.</span>}
        </div>
        <div class="chart-glance__choices" role="group" aria-label="Choose a placement">
          {placements.map((card, index) => (
            <button key={card.kind} type="button" aria-pressed={index === selected}
              style={{ '--sign': hueOf(card) ?? 'var(--ink-1)' }} onClick={() => { select(index); onPlacement?.(index); }}>
              <span>{KIND_LABEL[card.kind]}</span>
              <strong>{card.state === 'sign' ? signName(card.slug) : card.state === 'either'
                ? card.candidates.map((slug) => signName(slug)).join(' or ') : NEEDS_TIME}</strong>
            </button>
          ))}
        </div>
        <div class="chart-glance__reading" aria-live="polite" aria-atomic="true">
          <p>{!current ? wheelSelection?.label : current.state === 'sign' ? current.line : NEEDS_TIME_NOTE[current.kind]}</p>
          {current && current.state !== 'sign' && <button type="button" onClick={onAddTime}>Add a birth time</button>}
        </div>
      </div>
      <div class="chart-glance__tools">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Less detail' : 'Full reading'}</button>
      </div>
    </section>
  );
}

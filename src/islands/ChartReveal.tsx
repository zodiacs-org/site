/**
 * The way into the chart reader, which says a birth chart in plain words with
 * the chart itself beside them (src/lib/chart-words, by the site owner's
 * request, 18 December 2026), for an English full birth chart. A phone's
 * result opens with it and with a placement selector that drives the page's
 * own wheel; there the reader took the place of the five cards of ZOD-467. A
 * wide screen shows one invitation between the chart's title and its big
 * three, in place of the short guide to the wheel. The full result follows
 * below, unchanged. Fetched with the engine when a chart starts calculating
 * and drawn in the same render as the result, so nothing above or below it
 * moves when it appears.
 *
 * A beginner's result (docs/LEVELS.md) opens on the reader's own wheel: the
 * whole chart in plain words, part of the page. A tap on it opens the reader
 * at that symbol. On a phone the page's full wheel is one tap away, on the
 * switch above; on a wide screen it stands right below.
 *
 * Nothing here moves by itself (docs/MOTION.md: results never wait). At the
 * other levels the reader's code is fetched when its button is pressed. It
 * opens in a dialog over the page.
 *
 * Privacy: this part of the page asks for no sign picture of its own, and the
 * reader asks for all twelve whichever chart is shown. The reader keeps its answers in
 * memory until the chart changes or the page is left; nothing is stored or sent.
 */
import type { EntityRef } from '../lib/scene/types';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ShareIcon } from './StoryShare';
import { birthDateUnder18 } from '../lib/birth-date-policy';
import { firstSentence, placementCards, type PlacementCard, type PlacementKind } from '../lib/chart-reveal';
import { portraitOf } from '../lib/chart-words/portrait';
import { boundaryNote, boundaryOmitted } from '../lib/chart-words/boundary';
import { approachRead } from '../lib/approach';
import type { ChartWords, ReaderProgress } from '../lib/chart-words/sheet';
import { createModuleLoader, ModuleLoadError } from '../lib/module-load';
import CalculationReload, { calculationLoadMessage } from './CalculationReload';
import { SIGNS, signBySlug, signName } from '../lib/signs';
import { t } from '../lib/i18n';
import type { Chart } from '../lib/engine/types';
import { CHART_REVEAL_CSS } from './chart-reveal-sheet';

const loadChartWords = createModuleLoader(() => import('../lib/chart-words/sheet'));
export function warmPlainWheel() {
  if (document.documentElement.dataset.level === 'beginner') {
    void loadChartWords().then((module) => module.installChartWordsStyle()).catch(() => {});
  }
}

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
  /** The share options with the card's preview; the reader's recap offers it once every card is read. */
  onPreviewCard?: () => void;
  wheelSelection?: { label: string; placement:number };
  onPlacement?: (index: number) => void;
  /** Give the chart its first paint before mounting the lower readings. */
  onRequestStage?: () => void;
  onRequestReading?: () => void;
  onWheelReady?: () => void;
  onAddTime: (event: Pick<MouseEvent, 'currentTarget'>) => void;
  onReader?: (step: 'opened' | 'finished') => void;
  /** What is in use on the page's full wheel (a selection, the guide, a lens), if anything. A phone shows that wheel whenever it changes. */
  wheelInUse?: string;
}

// English only: the lines are the English interpretation text.
const KIND_LABEL: Record<PlacementKind, string> = { sun: t('en', 'sun'), moon: t('en', 'moon'), rising: t('en', 'rising') };
/** What each of the three is about, in two words, so nobody has to look up "Rising". */
export const KIND_ROLE: Record<PlacementKind, string> = { sun: 'Core self', moon: 'Inner world', rising: 'First impression' };
/**
 * The way back into the cards once every one is read: what the reader said
 * about them, or the recap itself when they read without answering.
 */
export function readerWayBack(progress: ReaderProgress | null, subject: 'self' | 'other'): string {
  if (!progress?.read) return subject === 'self' ? 'Open your reading cards' : 'Open the reading cards';
  if (progress.read < progress.of) return 'Keep reading';
  return progress.answered ? `${progress.yes} of ${progress.answered} fit · Read cards again` : `See ${subject === 'self' ? 'your' : 'the'} recap`;
}
/** Under the plain words wheel: how to read its light and its dark. A lit symbol can be the Rising sign, which is not a planet. */
export const PLAIN_LEGEND = 'Lit symbols mark your placements. Dim slices are quiet areas with no placements here.';
export const plainLegend = (subject: 'self' | 'other') => (subject === 'other' ? PLAIN_LEGEND.replace('your', 'their') : PLAIN_LEGEND);
/** A Moon that changed signs on the birth date is in one of two signs, both checked (moon-certainty.ts): it is not unverified. */
export function eitherMoonNote(candidates: readonly string[], subject: 'self' | 'other'): string {
  return `The Moon changed signs on ${subject === 'other' ? 'their' : 'your'} birth date, so it was in ${candidates.map((slug) => signName(slug)).join(' or ')}. Add a birth time to know which.`;
}
/**
 * The chart said in one sentence, for the first screen (portrait.ts): the
 * Sun, Moon and Rising signs when the chart has a birth time, and otherwise
 * the Sun and a Moon that stayed in one sign all day, with what a birth time
 * would add.
 */
export const portrait = portraitOf;
const NEEDS_TIME = t('en', 'needsBirthTime');
export const CARDS_UNAVAILABLE = 'The cards could not be loaded. Check your connection and try again.';
const TRY_AGAIN = 'Try again';

/** A failure worth another try is one where the reader's code did not arrive; anything else is not offered again. */
export function loadOutcome(error: unknown): 'offline' | 'gone' {
  return error instanceof ModuleLoadError ? 'offline' : 'gone';
}

/**
 * What a reader whose code did not arrive is offered: after one failure,
 * Try again; after a second, a reload as well, with the calculator's own
 * warning about unsaved entries. The reader always decides on a reload.
 */
export function CardsRecovery({ fails, onRetry, alert = true }: { fails: number; onRetry: (from: HTMLButtonElement) => void; alert?: boolean }) {
  if (fails < 1) return null;
  return <>
    {alert && <p role="alert" class="calc__error">{CARDS_UNAVAILABLE}</p>}
    <button type="button" class="btn btn--ghost" onClick={(event) => onRetry(event.currentTarget)} data-chart-words-retry>{TRY_AGAIN}</button>
    {fails > 1 && <CalculationReload error={calculationLoadMessage('en')} locale="en" />}
  </>;
}
/** Why each placement waits for a birth time, in the result's own notices. */
const NEEDS_TIME_NOTE: Record<PlacementKind, string> = {
  sun: t('en', 'unknownTimeSunReference'),
  moon: t('en', 'moonUnverifiedNotice'),
  rising: t('en', 'risingTimeHelp'),
};

/** How long a reading the tap asked for may take to arrive before the full reading takes its place. */
export const REVEAL_WAIT_MS = 5000;
/**
 * Hands `land` what `target` finds inside `result` once it is on screen: at
 * the next frame, or as soon as anything below `result` changes, since the
 * readings mount after the tap and the approach guide only once its code is
 * in, however slow that is. After `wait` the `fallback` lands instead, if it
 * is on screen. Lands once at most; returns the way to stop watching.
 */
export function whenShown(result: ParentNode, target: string, land: (into: HTMLElement) => void, fallback = '.calc__three', wait = REVEAL_WAIT_MS): () => void {
  const shown = (selector: string) => {
    const into = result.querySelector<HTMLElement>(selector);
    return into?.getClientRects().length ? into : null;
  };
  const found = (into: HTMLElement | null) => {
    if (!into) return;
    stop();
    land(into);
  };
  const watch = new MutationObserver(() => found(shown(target)));
  watch.observe(result, { childList: true, subtree: true });
  const frame = requestAnimationFrame(() => found(shown(target)));
  const spare = setTimeout(() => {
    const into = shown(fallback);
    if (into) found(into); else stop();
  }, wait);
  function stop() {
    watch.disconnect();
    cancelAnimationFrame(frame);
    clearTimeout(spare);
  }
  return stop;
}
/** The focus goes where the page went: to a button itself, or to the heading of what opened, or to what opened. */
export function focusLanding(into: HTMLElement): void {
  const to = into.matches('button') ? into : into.querySelector<HTMLElement>('h2') ?? into;
  if (!to.matches('button') && !to.hasAttribute('tabindex')) to.tabIndex = -1;
  to.focus({ preventScroll: true });
}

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

/** Whether the page reads for a beginner. Pages without levels (docs/LEVELS.md) never do. */
function useBeginner() {
  const now = () => globalThis.document?.documentElement.getAttribute('data-level') === 'beginner';
  const [beginner, setBeginner] = useState(now);
  useEffect(() => {
    const sync = () => setBeginner(now());
    window.addEventListener('zodiacs:level', sync);
    return () => window.removeEventListener('zodiacs:level', sync);
  }, []);
  return beginner;
}

/** The chart reader for this chart: opened by its button, kept while the chart is, gone with it. */
function useChartWords({ chart, subject, birthDate, onAddTime, onReader, saved, onSave, onShare, onPreviewCard }: ChartRevealProps) {
  const button = useRef<HTMLButtonElement | null>(null);
  const requestedPlacement = useRef<string | undefined>(undefined);
  const words = useRef<ChartWords | null>(null);
  const [progress, setProgress] = useState<ReaderProgress | null>(null);
  const [state, setState] = useState<'ready' | 'loading' | 'failed'>('ready');
  /** How many times in a row the reader's code failed to arrive for a button: one offers Try again, two also offer a reload. */
  const [openFails, setOpenFails] = useState(0);
  const young = birthDate ? birthDateUnder18(birthDate) : false;
  const shown = useRef<Chart | null>(null);
  const calls = useRef({ onAddTime, onReader, saved, onSave, onShare, onPreviewCard });
  calls.current = { onAddTime, onReader, saved, onSave, onShare, onPreviewCard };
  // A chart saved from the recap (or anywhere else) changes what the recap offers next.
  useEffect(() => { words.current?.refresh(); }, [saved]);
  useEffect(() => {
    shown.current = chart;
    setProgress(null);
    setState('ready');
    setOpenFails(0);
    return () => {
      shown.current = null;
      words.current?.destroy();
      words.current = null;
    };
  }, [chart, subject, young]);

  /** One reader for each chart, whichever asks for it first: the page's own wheel or a button. */
  const make = async () => {
    const { createChartWords } = await loadChartWords();
    if (shown.current !== chart) return null;
    let finished = false;
    let opened = false;
    return words.current ??= createChartWords({
      chart,
      subject,
      young,
      onOpen: () => {
        if (!opened) calls.current.onReader?.('opened');
        opened = true;
      },
      // A reader opened from a symbol has no button of its own to come back to: the one on the page is its way in.
      onAddTime: () => calls.current.onAddTime({ currentTarget: button.current
        ?? [...document.querySelectorAll<HTMLElement>('[data-chart-reveal] [aria-haspopup="dialog"]')].find((way) => way.getClientRects().length) ?? null }),
      onProgress: (next) => {
        setProgress(next);
        if (next.read === next.of && !finished) { finished = true; calls.current.onReader?.('finished'); }
      },
      // Only the reader's own chart is saved or sent to Today from its recap; the answers stay in the reader.
      ...(subject === 'self' ? {
        recap: {
          saved: () => calls.current.saved,
          save: (from: HTMLElement) => calls.current.onSave(from),
          today: () => { window.location.assign('/today/'); },
          preview: () => (calls.current.onPreviewCard ?? calls.current.onShare)(),
          words: { save: 'Save on this device', today: 'See Today →', preview: 'Preview my card' },
        },
      } : {}),
    });
  };
  const open = async (from: HTMLButtonElement, placement?: string) => {
    button.current = from;
    requestedPlacement.current = placement;
    if (state === 'loading') return;
    if (!words.current) {
      setState('loading');
      try {
        if (!await make()) return;
      } catch (error) {
        if (shown.current === chart) {
          setState('failed');
          setOpenFails((fails) => (loadOutcome(error) === 'offline' ? fails + 1 : 0));
        }
        return;
      }
      setState('ready');
      setOpenFails(0);
    }
    // While the module loads, the last choice and its focus target win together.
    words.current?.open(button.current, requestedPlacement.current);
  };
  /** Tries a button's way in again, for the last choice made. */
  const retry = (from: HTMLButtonElement) => {
    if (state === 'loading') return;
    setState('ready');
    void open(button.current?.isConnected ? button.current : from, requestedPlacement.current);
  };
  /**
   * Puts the whole chart into the page: 'ready' once it stands there,
   * 'offline' when its code did not arrive (worth another try), and 'gone'
   * when this chart was replaced or the reader failed in another way.
   */
  const settle = async (place: HTMLElement): Promise<'ready' | 'offline' | 'gone'> => {
    try {
      // Let the page lay out its result and scroll to it before building
      // the illustrated wheel. A second calculation can supersede this one.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      if (shown.current !== chart || !place.isConnected) return 'gone';
      const reader = await make();
      if (!reader) return 'gone';
      // Give slower phones an input turn between constructing the cards
      // and measuring the live page for its wheel.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      if (shown.current !== chart || !place.isConnected || words.current !== reader) return 'gone';
      reader.page(place);
      return 'ready';
    } catch (error) {
      return loadOutcome(error);
    }
  };
  const warm = () => void loadChartWords().catch(() => {});
  return { open, retry, settle, warm, progress, state, openFails };
}

/** A point of the little chart below: degrees clockwise from three o'clock, distance from its middle. */
const dot = (degrees: number, r: number) => {
  const turn = degrees * Math.PI / 180;
  return `${(84 + r * Math.cos(turn)).toFixed(1)} ${(84 + r * Math.sin(turn)).toFixed(1)}`;
};
/** What the reader looks like, for no chart in particular: one slice of the wheel lit, and a line from its symbol to a card. */
const Preview = () => {
  const lit = signBySlug('leo').hue;
  return (
    <svg class="chart-invite__preview" viewBox="0 0 400 168" width="400" height="168" aria-hidden="true">
      <g fill="none" stroke-width="13">
        {SIGNS.map((sign, i) => <path key={sign.slug} d={`M${dot(30 * i - 88.5 - 120, 64)}A64 64 0 0 1 ${dot(30 * i - 61.5 - 120, 64)}`} stroke={sign.hue} opacity={sign.hue === lit ? 1 : 0.5} />)}
      </g>
      <path d={`M${dot(271.5, 24)}L${dot(271.5, 55)}A55 55 0 0 1 ${dot(298.5, 55)}L${dot(298.5, 24)}Z`} fill={lit} opacity=".16" />
      <circle cx="84" cy="84" r="22" fill="none" stroke="var(--hair-2)" />
      <circle cx={dot(285, 38).split(' ')[0]} cy={dot(285, 38).split(' ')[1]} r="8" fill="var(--void-3)" stroke="var(--ink-0)" stroke-width="1.4" />
      <path d={`M${dot(285, 73)}L${dot(285, 80)}A80 80 0 0 1 ${dot(356, 80)}Q164 84 170 84L236 84`} fill="none" stroke={lit} stroke-width="1.3" />
      <rect x="242.5" y="10.5" width="152" height="147" rx="16" fill="#0B0E15" stroke="var(--hair-2)" />
      <rect x="248.5" y="16.5" width="140" height="135" rx="11" fill="none" stroke={lit} stroke-opacity=".5" />
      <text x="318.5" y="90" text-anchor="middle"><tspan font-style="italic">home</tspan> + <tspan fill={lit}>warm</tspan> = ?</text>
    </svg>
  );
};

export default function ChartReveal(props: ChartRevealProps) {
  const {
    chart, read, subject, onPlacement, wheelSelection, saveError, saved, onSave, shareLabel, shareDisabled, onShare, onAddTime,
  } = props;
  const placements = placementCards(chart, read);
  const line = portrait(placements, subject);
  const omittedNote = boundaryNote(boundaryOmitted(chart), subject);
  // The most textable piece of the full reading, offered on the first screens (self only: it is written about "you").
  const approach = subject === 'self' ? (() => {
    // A planet near a sign boundary on a date without a birth time is left out here too, as the cards leave it out.
    const cue = approachRead(chart, { timeKnown: chart.input.timeKnown });
    const parts = [cue.rising, cue.mercury, cue.moon, cue.avoid].filter(Boolean);
    return parts.length ? { line: firstSentence(parts[0]!.reading), count: parts.length } : null;
  })() : null;
  const [expanded, setExpanded] = useState(props.fullReading ?? false);
  // A tap on "Full reading", "Read all cues", or "Share how to approach you"
  // brings its target into view, including when the full reading is already open.
  const section = useRef<HTMLElement | null>(null);
  const [revealRequest, setRevealRequest] = useState<{ target: string; seq: number } | null>(null);
  const openReading = (target: string) => {
    props.onRequestReading?.();
    setExpanded(true);
    setRevealRequest((prev) => ({ target, seq: (prev?.seq ?? 0) + 1 }));
  };
  useEffect(() => {
    if (!expanded || !revealRequest) return;
    const result = section.current?.closest('.calc__result');
    if (!result) return;
    return whenShown(result, revealRequest.target, (into) => {
      const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      into.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
      focusLanding(into);
    });
  }, [expanded, revealRequest]);
  const [picked, select] = useState(0);
  const selected = wheelSelection?.placement ?? picked;
  const current = placements[selected];
  const { open, retry, settle, warm, progress, state, openFails } = useChartWords(props);
  // A beginner's chart opens in plain words, unless the reader came for the full wheel or its words never arrived.
  const beginner = useBeginner();
  const [lost, setLost] = useState(false);
  const plain = beginner && !lost;
  // The plain words wheel whose code did not arrive: its square says so and
  // offers Try again, then a reload too. It is never dropped for that.
  const [plainFails, setPlainFails] = useState(0);
  const [plainTry, setPlainTry] = useState(0);
  const [plainTrying, setPlainTrying] = useState(false);
  useEffect(() => { setPlainFails(0); setPlainTrying(false); }, [chart, subject]);
  const [wheel, showWheel] = useState(props.fullReading ?? false);
  // From the render in which the full wheel comes into use, so whatever scrolls to it finds it there.
  const inUse = props.wheelInUse ?? '';
  const wasInUse = useRef('');
  const onWheel = wheel || Boolean(inUse && inUse !== wasInUse.current);
  useEffect(() => {
    wasInUse.current = inUse;
    if (inUse) { props.onRequestStage?.(); showWheel(true); }
  }, [inUse]);
  const place = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const at = place.current;
    if (!plain || !at) { props.onRequestStage?.(); props.onWheelReady?.(); return; }
    let live = true;
    void settle(at).then((outcome) => {
      if (!live) return;
      setPlainTrying(false);
      if (outcome === 'offline') setPlainFails((fails) => fails + 1);
      else if (outcome === 'gone') setLost(true);
      else setPlainFails(0);
      props.onWheelReady?.();
    });
    return () => { live = false; };
  }, [chart, subject, plain, plainTry]);
  const heading = (
    <div class="chart-glance__head">
      <h3>{subject === 'other' ? 'Their birth chart' : 'Your birth chart'}</h3>
      <button type="button" onClick={onShare} disabled={shareDisabled} aria-label={shareLabel}><ShareIcon /></button>
    </div>
  );
  const failed = state === 'failed' && <>
    <span role="alert" class="calc__error">{CARDS_UNAVAILABLE}</span>
    <CardsRecovery fails={openFails} onRetry={retry} alert={false} />
  </>;

  return (
    <section class="chart-reveal" aria-label={subject === 'other' ? 'The chart' : 'Your chart'} data-chart-reveal ref={section}
      data-chart-shows={plain ? (onWheel ? 'wheel' : 'plain') : undefined}>
      {plain && <>
        <div class="chart-views" role="group" aria-label="How to show the chart">
          <button type="button" aria-pressed={!onWheel} onClick={() => showWheel(false)} data-chart-view="plain">Plain words</button>
          <button type="button" aria-pressed={onWheel} onClick={() => { props.onRequestStage?.(); showWheel(true); props.onWheelReady?.(); }} data-chart-view="wheel">Full wheel</button>
        </div>
        <div class="chart-plain">
          <div class="chart-plain__wheel" ref={place} role="group" data-chart-plain
            aria-label={`${subject === 'other' ? 'The chart' : 'Your chart'} in plain words. Each symbol opens its card.`}>
            {plainFails > 0 && !plainTrying && <div class="chart-plain__retry" data-chart-plain-retry>
              <CardsRecovery fails={plainFails} onRetry={() => { setPlainTrying(true); setPlainTry((n) => n + 1); }} />
            </div>}
          </div>
          <p class="chart-plain__legend" data-chart-plain-legend>{plainLegend(subject)}</p>
          {omittedNote && <p class="chart-plain__legend" data-chart-boundary-note>{omittedNote}</p>}
          <div class="chart-plain__bar">
            <div class="chart-plain__picker" data-symbol-picker />
            {!onWheel && heading}
          </div>
        </div>
      </>}
      <div class="chart-invite">
        <div>
          {line && <p class="chart-portrait" data-chart-portrait>{line}</p>}
          <h3>{subject === 'other' ? 'This chart in plain words' : 'Your chart in plain words'}</h3>
          <p>One short card for each symbol. You say which ones sound like {subject === 'other' ? 'them' : 'you'}.</p>
          <button type="button" class="btn btn--primary" aria-haspopup="dialog" aria-busy={state === 'loading'}
            onPointerDown={warm} onClick={(event) => void open(event.currentTarget)} data-chart-words-invite>
            {!progress?.read ? 'Start reading' : readerWayBack(progress, subject)}
          </button>
          {plain && <button type="button" class="btn btn--ghost" onClick={(event) => event.currentTarget.closest('.calc__result')
            ?.querySelector('.calc__wheel')?.scrollIntoView({ block: 'start' })} data-chart-full-wheel>Full wheel</button>}
          {failed}
        </div>
        {!plain && <Preview />}
      </div>
      <div class="chart-glance">
        {(!plain || onWheel) && heading}
        {/* The dock hides its own save button when this row has one. */}
        <div class={`chart-glance__acts${subject === 'other' ? '' : ' chart-glance__save'}`}>
          <button type="button" class="chart-glance__read" aria-haspopup="dialog" aria-busy={state === 'loading'}
            onPointerDown={warm} onClick={(event) => void open(event.currentTarget)} data-chart-words-open>
            {readerWayBack(progress, subject)}
          </button>
          {subject !== 'other' && (saved ? <>
            <a href="/today/" data-saved-today>Saved · See Today <span aria-hidden="true">→</span></a>
            <span class="sr-only" role="status">Saved on this device</span>
          </> : <>
            <button type="button" data-chart-reveal-save aria-describedby={saveError ? 'phone-save-error' : undefined}
              onClick={event => onSave(event.currentTarget)}>Save on this device</button>
            {saveError && <span role="alert" class="calc__error" id="phone-save-error">{saveError}</span>}
          </>)}
          {failed}
        </div>
        <div class="chart-glance__choices" role="group" aria-label="Choose a placement">
          {placements.map((card, index) => (
            <button key={card.kind} type="button" aria-pressed={plain && !onWheel ? undefined : index === selected}
              aria-haspopup={plain && !onWheel ? 'dialog' : undefined}
              style={{ '--sign': hueOf(card) ?? 'var(--ink-1)' }} onClick={(event) => {
                if (plain && !onWheel) {
                  if (card.state !== 'sign') onAddTime(event);
                  else void open(event.currentTarget, KIND_LABEL[card.kind]);
                  return;
                }
                select(index);
                onPlacement?.(index);
              }}>
              <span>{KIND_LABEL[card.kind]}</span>
              <strong>{card.state === 'sign' ? signName(card.slug) : card.state === 'either'
                ? card.candidates.map((slug) => signName(slug)).join(' or ') : NEEDS_TIME}</strong>
              <small class="chart-glance__role">{KIND_ROLE[card.kind]}</small>
            </button>
          ))}
        </div>
        {/* The chart in one sentence, right under its three signs and before any wheel. */}
        {line && <p class="chart-portrait chart-glance__portrait" data-chart-portrait>{line}</p>}
        {/* On a phone the full wheel hides the plain words and their note, so the note comes with it. */}
        {(!plain || onWheel) && omittedNote && <p class="chart-plain__legend" data-chart-boundary-note>{omittedNote}</p>}
        <div class="chart-glance__reading" aria-live="polite" aria-atomic="true">
          <p>{!current ? wheelSelection?.label : current.state === 'sign' ? current.line
            : current.state === 'either' ? eitherMoonNote(current.candidates, subject) : NEEDS_TIME_NOTE[current.kind]}</p>
          {current && current.state !== 'sign' && <button type="button" onClick={onAddTime}>Add a birth time</button>}
        </div>
      </div>
      <div class="chart-glance__tools">
        <button type="button" aria-expanded={expanded} onClick={() => (expanded ? setExpanded(false) : openReading('.calc__three'))}>{expanded ? 'Less detail' : 'Full reading'}</button>
      </div>
      {approach && (
        <aside class="chart-approach" aria-labelledby="chart-approach-title" data-chart-approach>
          <h3 id="chart-approach-title">How to approach you</h3>
          <p>{approach.line}</p>
          <div class="chart-approach__acts">
            <button type="button" onClick={() => openReading('[data-approach-read]')} data-chart-approach-read>Read all {approach.count} cues</button>
            <button type="button" onClick={() => openReading('[data-approach-share]')} data-chart-approach-share>Share how to approach you</button>
          </div>
        </aside>
      )}
    </section>
  );
}

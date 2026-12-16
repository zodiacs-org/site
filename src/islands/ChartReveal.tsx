/**
 * The chart's five cards (ZOD-467): on a phone, an English full birth chart
 * opens with a wheel and placement selector. An optional tour shows the placements and chart
 * as cards in a row, the most shareable facts first. The full result follows
 * below, unchanged. Fetched with the engine when a chart starts calculating
 * on a phone, and drawn in the same render as the result, so nothing above or
 * below it moves when it appears.
 *
 * Nothing on the cards moves by itself (docs/MOTION.md: results never wait).
 * The row is the reader's own scroll, snapping card by card; Next and Done
 * move it one card with the browser's smooth scroll, and jump with reduced
 * motion. Each card's count and progress bars are its own, so no script
 * follows the scroll.
 *
 * Privacy: the discs are `signIcon`'s, which fetch all twelve signs of a size
 * whichever chart is shown, and the cards draw no sign painting, which would
 * be fetched for the shown sign alone. Nothing is stored or sent.
 */
import { useRef, useState } from 'preact/hooks';
import Wheel from '../lib/wheel/Wheel';
import PlanetGlyph from '../components/PlanetGlyph';
import AspectGlyph from '../components/AspectGlyph';
import { revealCards, type PlacementCard, type PlacementKind } from '../lib/chart-reveal';
import { moonAspectsUnsettled } from '../lib/moon-certainty';
import { signBySlug, signName } from '../lib/signs';
import { signIcon } from '../lib/sign-icon';
import { t } from '../lib/i18n';
import type { Chart } from '../lib/engine/types';
import { CHART_REVEAL_CSS } from './chart-reveal-sheet';

// The cards bring their own sheet (chart-reveal-sheet.ts): added when this
// module first runs, which is before the result that holds them is drawn.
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
  saveLabel: string;
  saved: boolean;
  onSave: (trigger: EventTarget | null) => void;
  shareLabel: string;
  shareDisabled: boolean;
  onShare: () => void;
  onAddTime: (event: MouseEvent) => void;
}

// English only: the cards carry the English interpretation text.
const KIND_LABEL: Record<PlacementKind, string> = { sun: t('en', 'sun'), moon: t('en', 'moon'), rising: t('en', 'rising') };
const NEEDS_TIME = t('en', 'needsBirthTime');
const STANDOUT_KICKER = 'One thing that stands out';
/** Why each placement waits for a birth time, in the result's own notices. */
const NEEDS_TIME_NOTE: Record<PlacementKind, string> = {
  sun: t('en', 'unknownTimeSunReference'),
  moon: t('en', 'moonUnverifiedNotice'),
  rising: t('en', 'risingTimeHelp'),
};
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function hueOf(card: PlacementCard): string | undefined {
  if (card.state === 'sign') return signBySlug(card.slug).hue;
  if (card.state === 'either') return signBySlug(card.candidates[0]).hue;
  return undefined;
}

export default function ChartReveal({
  chart, read, subject, saveLabel, saved, onSave, shareLabel, shareDisabled, onShare, onAddTime,
}: ChartRevealProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLParagraphElement>(null);
  const cards = revealCards(chart, read);
  const { count } = cards;
  const [selected, select] = useState(0);
  const current = cards.placements[selected];
  const explore = () => {
    const wheel = rowRef.current?.closest('.calc__result')?.querySelector<HTMLElement>('.xplr__wheelbox');
    if (!wheel) return toResult();
    wheel.focus({ preventScroll: true });
    wheel.scrollIntoView({ block: 'center', behavior: 'instant' });
  };
  const wholeKicker = subject === 'other' ? 'The full chart' : 'Your full chart';
  // Each card's kicker, in row order, for the Next buttons' names.
  const kickers = [
    ...cards.placements.map((card) => KIND_LABEL[card.kind]),
    ...(cards.standout ? [STANDOUT_KICKER] : []),
    wholeKicker,
  ];

  // Next and Done: one card along the row, as a swipe would take it.
  const next = (index: number) => {
    const row = rowRef.current;
    const target = row?.children[index + 1] as HTMLElement | undefined;
    const first = row?.firstElementChild as HTMLElement | null;
    if (!row || !target || !first) return;
    // Leave the notice in view until the reader chooses to move on. On
    // short phones the notice can push the next card's controls below the dock.
    const dock = document.querySelector('.mobile-dock')?.getBoundingClientRect();
    const limit = dock?.height ? Math.min(dock.top, window.innerHeight) : window.innerHeight;
    if (row.getBoundingClientRect().bottom > limit) {
      row.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    }
    row.scrollTo({ left: target.offsetLeft - first.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
    target.focus({ preventScroll: true });
  };
  // Down to the full result, which starts right after the cards.
  const toResult = () => {
    const end = endRef.current;
    if (!end) return;
    end.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    end.focus({ preventScroll: true });
  };

  const frame = (index: number, kicker: string, body: preact.ComponentChildren, hue?: string, foot = true) => {
    const id = `chart-reveal-${index + 1}`;
    const last = index === count - 1;
    const goesToEnd = index === count - 2;
    return (
      <article
        class="chart-reveal__card"
        key={id}
        id={id}
        tabIndex={-1}
        aria-labelledby={`${id}-k ${id}-h`}
        style={hue ? `--sign:${hue}` : undefined}
        data-tinted={hue ? '' : undefined}
      >
        <span class="chart-reveal__ticks" aria-hidden="true">
          {Array.from({ length: count }, (_, tick) => <i key={tick} class={tick <= index ? 'on' : undefined} />)}
        </span>
        <p class="chart-reveal__top">
          <span class="chart-reveal__kicker" id={`${id}-k`}>{kicker}</span>
          <span class="chart-reveal__count">{index + 1} of {count}</span>
        </p>
        {body}
        {foot && !last && (
          <p class="chart-reveal__foot">
            <button type="button" class="chart-reveal__go" onClick={() => next(index)}
              aria-label={goesToEnd ? undefined : `Next: ${kickers[index + 1]}`} data-chart-reveal-go>
              {goesToEnd ? 'Done' : 'Next'}<span class="chart-reveal__orb" aria-hidden="true">→</span>
            </button>
          </p>
        )}
      </article>
    );
  };

  const addTime = (
    <button type="button" class="btn btn--ghost chart-reveal__add-time" onClick={onAddTime} data-chart-reveal-add-time>
      <span>Add a birth time</span><span class="orb" aria-hidden="true">+</span>
    </button>
  );

  const placement = (card: PlacementCard, index: number) => {
    const id = `chart-reveal-${index + 1}`;
    const kicker = KIND_LABEL[card.kind];
    if (card.state === 'sign') {
      return frame(index, kicker, (
        <>
          <img class="chart-reveal__disc" src={signIcon(128, card.slug)} width="64" height="64" alt="" decoding="async" />
          <h3 class="chart-reveal__sign" id={`${id}-h`}>{signName(card.slug)}</h3>
          {card.degree && <p class="chart-reveal__data">{card.degree}</p>}
          <p class="chart-reveal__line">{card.line}</p>
        </>
      ), hueOf(card));
    }
    if (card.state === 'either') {
      return frame(index, kicker, (
        <>
          <span class="chart-reveal__discs">
            {card.candidates.map((slug) => (
              <img key={slug} class="chart-reveal__disc" src={signIcon(128, slug)} width="64" height="64" alt="" decoding="async" />
            ))}
          </span>
          <h3 class="chart-reveal__sign" id={`${id}-h`}>{card.candidates.map((slug) => signName(slug)).join(' or ')}</h3>
          <p class="chart-reveal__data">{NEEDS_TIME}</p>
          {addTime}
        </>
      ), hueOf(card));
    }
    return frame(index, kicker, (
      <>
        <span class="chart-reveal__disc chart-reveal__disc--open" aria-hidden="true" />
        <h3 class="chart-reveal__sign chart-reveal__sign--open" id={`${id}-h`}>{NEEDS_TIME}</h3>
        <p class="chart-reveal__note">{NEEDS_TIME_NOTE[card.kind]}</p>
        {addTime}
      </>
    ));
  };

  const standout = cards.standout && frame(3, STANDOUT_KICKER, (
    <>
      <span class="chart-reveal__link" aria-hidden="true">
        <span class="chart-reveal__planet"><PlanetGlyph body={cards.standout.aspect.a} size={22} /></span>
        <span class="chart-reveal__line-mark" />
        <span class="chart-reveal__aspect"><AspectGlyph type={cards.standout.aspect.type} size={18} /></span>
        <span class="chart-reveal__line-mark" />
        <span class="chart-reveal__planet"><PlanetGlyph body={cards.standout.aspect.b} size={22} /></span>
      </span>
      <h3 class="chart-reveal__sign chart-reveal__sign--pair" id="chart-reveal-4-h">
        {cards.standout.aspect.a} {cards.standout.aspect.type} {cards.standout.aspect.b}
      </h3>
      <p class="chart-reveal__data">{cap(cards.standout.aspect.type)} · {cards.standout.aspect.orb.toFixed(1)}° orb</p>
      <p class="chart-reveal__line chart-reveal__line--long">{cards.standout.line}</p>
    </>
  ));

  const moonOut = moonAspectsUnsettled(chart);
  const wheel = (
    <Wheel
      bodies={chart.bodies.filter((b) => b.body !== 'South Node')}
      asc={chart.angles?.asc ?? null}
      mc={chart.angles?.mc ?? null}
      cusps={chart.houses?.cusps ?? null}
      aspects={chart.aspects.filter((a) => a.orb < 6 && (!moonOut || (a.a !== 'Moon' && a.b !== 'Moon')))}
    />
  );
  const wheelIndex = count - 1;
  const whole = frame(wheelIndex, wholeKicker, (
    <>
      <h3 class="sr-only" id={`chart-reveal-${wheelIndex + 1}-h`}>Birth chart wheel</h3>
      <div class="chart-reveal__wheel">
        {wheel}
      </div>
      <div class="chart-reveal__actions">
        <button type="button" class="btn btn--primary" onClick={toResult} data-chart-reveal-result>
          <span>See the full result</span><span class="orb" aria-hidden="true">↓</span>
        </button>
        <button
          type="button"
          class="btn btn--ghost"
          onClick={saved ? undefined : (event) => onSave(event.currentTarget)}
          aria-disabled={saved}
          data-chart-reveal-save
        >
          <span>{saveLabel}</span><span class="orb" aria-hidden="true">{saved ? '✓' : '+'}</span>
        </button>
        <button type="button" class="btn btn--ghost" onClick={onShare} disabled={shareDisabled} data-chart-reveal-share>
          <span>{shareLabel}</span><span class="orb" aria-hidden="true">↗</span>
        </button>
      </div>
    </>
  ), undefined, false);

  return (
    <section class="chart-reveal" aria-label={subject === 'other' ? 'The chart' : 'Your chart'} data-chart-reveal>
      <div class="chart-glance">
        <div class="chart-glance__head">
          <h3>{subject === 'other' ? 'Their birth chart' : 'Your birth chart'}</h3>
          <button type="button" onClick={explore}>Explore wheel <span aria-hidden="true">↓</span></button>
        </div>
        {chart.input.timeKnown && (
          <button type="button" class="chart-glance__wheel" onClick={explore} aria-label="Open interactive birth chart">
            {wheel}
          </button>
        )}
        <div class="chart-glance__choices" role="group" aria-label="Choose a placement">
          {cards.placements.map((card, index) => (
            <button key={card.kind} type="button" aria-pressed={index === selected}
              style={{ '--sign': hueOf(card) ?? 'var(--ink-1)' }} onClick={() => select(index)}>
              <span>{KIND_LABEL[card.kind]}</span>
              <strong>{card.state === 'sign' ? signName(card.slug) : card.state === 'either'
                ? card.candidates.map((slug) => signName(slug)).join(' or ') : NEEDS_TIME}</strong>
            </button>
          ))}
        </div>
        <div class="chart-glance__reading" aria-live="polite" aria-atomic="true">
          <p>{current.state === 'sign' ? current.line : NEEDS_TIME_NOTE[current.kind]}</p>
          {current.state !== 'sign' && <button type="button" onClick={onAddTime}>Add a birth time</button>}
        </div>
        <div class="chart-glance__tools">
          <button type="button" data-chart-reveal-save onClick={(event) => onSave(event.currentTarget)} disabled={saved}>{saveLabel}</button>
          <button type="button" onClick={onShare} disabled={shareDisabled}>{shareLabel}</button>
        </div>
      </div>
      <details class="chart-tour">
        <summary>Read the chart in {count} cards</summary>
        <div class="chart-reveal__row" ref={rowRef}>
          {cards.placements.map((card, index) => placement(card, index))}
          {standout}
          {whole}
        </div>
      </details>
      <p class="chart-reveal__end" tabIndex={-1} ref={endRef}>
        <span class="sr-only">The full result</span>
      </p>
    </section>
  );
}

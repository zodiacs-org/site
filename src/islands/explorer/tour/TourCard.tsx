/**
 * The tour card — the chapter's museum label. Reuses the Inspector's
 * `.insp .insp--card` chrome so the mobile sheet detents, the
 * `body:has(.insp--card)` page reservations, and the reduced-transparency
 * fallbacks all apply unmodified. Presentational only: navigation intent
 * comes back through callbacks.
 *
 * On a phone the sheet is four rows (handle, head, lesson, navigation) of a
 * fixed height, so Back, the dots and Next stand still from chapter to
 * chapter. Its head carries only the way out; sharing lives on the result's
 * own header and in the last chapter (the finale), beside its next steps.
 */
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState, type MutableRef } from 'preact/hooks';
import { ShareIcon } from '../../StoryShare';
import { DETENT_LABELS } from '../sheet-labels';
import { tourFormat, tourText } from './copy';
import type { CatalogLocale as Locale } from '../../../lib/i18n';

interface Dot { label: string; active: boolean; complete: boolean }
export type TurnSource = 'button' | 'key' | 'swipe';
/** A click with no pointer count came from the keyboard (Enter or Space). */
const turnSource = (event: MouseEvent): TurnSource => (event.detail === 0 ? 'key' : 'button');

interface Props {
  locale: Locale;
  variant: 'quick' | 'full';
  stop: number;
  kicker: string;
  title: string;
  dotsLabel: string;
  exitLabel: string;
  finishLabel: string;
  nextLabel: string;
  paragraphs: ComponentChildren[];
  feature: ComponentChildren;
  dots: Dot[];
  onDot: (index: number) => void;
  /** How a page turn was asked for: a tap, a key on the button, or a swipe on the handle. */
  onPrev: (source?: TurnSource) => void;
  onNext: (source?: TurnSource) => void;
  onFinish: () => void;
  prevDisabled: boolean;
  isLast: boolean;
  shareLabel: string;
  shareStatusLabel: string;
  shareDisabled: boolean;
  onShare: () => void;
  onExit: () => void;
  headingRef: MutableRef<HTMLHeadingElement | null>;
  /** The last chapter's next steps, shown under its lesson with the share action. */
  finale?: ComponentChildren;
}

/** The sheet's change of height between its two detents: transform only, at the sheet's own pace. */
export const DETENT_FLIP = { duration: 220, easing: 'cubic-bezier(.32,.72,0,1)' } as const;

/**
 * Slides a sheet whose height has just changed from where its top was, so the
 * change reads as one movement (FLIP: first, last, invert, play). Nothing but
 * its transform moves; reduced motion takes the new height at once.
 */
export function flipDetent(card: HTMLElement, fromTop: number, reduced: boolean): void {
  const offset = fromTop - card.getBoundingClientRect().top;
  if (reduced || Math.abs(offset) < 0.5) return;
  card.style.transition = 'none';
  card.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
  requestAnimationFrame(() => {
    card.style.transition = `transform ${DETENT_FLIP.duration}ms ${DETENT_FLIP.easing}`;
    card.style.transform = '';
    const done = () => { card.style.transition = ''; };
    card.addEventListener('transitionend', done, { once: true });
    setTimeout(done, DETENT_FLIP.duration + 80);
  });
}

export default function TourCard({
  locale, variant, stop, kicker, title, dotsLabel, exitLabel, finishLabel, nextLabel, paragraphs, feature, dots,
  onDot, onPrev, onNext, onFinish, prevDisabled, isLast, onExit, headingRef,
  shareLabel, shareStatusLabel, shareDisabled, onShare, finale,
}: Props) {
  // The four-step first reading opens expanded on phones so the lesson and
  // its navigation are immediately legible. Longer tours retain the peek.
  const [detent, setDetentNow] = useState<'half' | 'full'>(variant === 'quick' ? 'full' : 'half');
  const dragFrom = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const flipFrom = useRef<number | null>(null);
  const setDetent = (next: 'half' | 'full') => {
    if (next === detent) return;
    flipFrom.current = cardRef.current?.getBoundingClientRect().top ?? null;
    setDetentNow(next);
  };
  useLayoutEffect(() => {
    const card = cardRef.current;
    const from = flipFrom.current;
    flipFrom.current = null;
    if (!card || from === null) return;
    flipDetent(card, from, typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, [detent]);

  // Same drag grammar as the Inspector sheet, plus a horizontal axis:
  // a sideways swipe on the handle turns the page.
  const onHandlePointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    swiped.current = false;
    dragFrom.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onHandlePointerUp = (e: PointerEvent) => {
    if (dragFrom.current?.id !== e.pointerId) return;
    const dx = e.clientX - dragFrom.current.x;
    const dy = e.clientY - dragFrom.current.y;
    dragFrom.current = null;
    swiped.current = Math.max(Math.abs(dx), Math.abs(dy)) > 5;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 48) {
      if (dx < 0) onNext('swipe');
      else if (!prevDisabled) onPrev('swipe');
      return;
    }
    if (dy < -40) setDetent('full');
    else if (dy > 40) (detent === 'full' ? setDetent('half') : onExit());
  };

  return (
    <div
      ref={cardRef}
      class={`insp insp--card insp--${detent} tour tour--${variant}`}
      data-explorer-inspector
      data-tour-card
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Escape') { e.stopPropagation(); onExit(); }
      }}
    >
      <button
        type="button"
        class="insp__handle"
        onPointerDown={onHandlePointerDown}
        onPointerUp={onHandlePointerUp}
        onPointerCancel={() => { dragFrom.current = null; }}
        onClick={(event) => {
          if (!event.detail || !swiped.current) setDetent(detent === 'half' ? 'full' : 'half');
          swiped.current = false;
        }}
        aria-label={detent === 'half' ? DETENT_LABELS[locale].expand : DETENT_LABELS[locale].collapse}
        aria-expanded={detent === 'full'}
      />
      <div class="insp__head">
        <div class="tour__heading">
          <span class="mono--label tour__kicker" data-tour-kicker>{kicker}</span>
          <h3 class="insp__title" tabIndex={-1} ref={headingRef} data-tour-heading>{title}</h3>
        </div>
        <div class="tour__head-actions">
          <button class="insp__close" type="button" onClick={onExit} aria-label={exitLabel} data-tour-exit>×</button>
        </div>
      </div>
      {/* Remount only the scroller. Sun, Moon and Rising share a chapter title. */}
      <div class="insp__body" key={stop} tabIndex={0} role="region" aria-label={title}>
        <div class="tour__stage">
          {paragraphs.map((p, i) => <p class="insp__read" key={i}>{p}</p>)}
          {feature}
          {isLast && (
            <div class="tour__finale" data-tour-finale>
              {finale}
              <button
                class="tour__share"
                type="button"
                onClick={onShare}
                disabled={shareDisabled}
                aria-label={shareLabel}
                data-tour-share
              >
                <span>{shareStatusLabel}</span>
                <ShareIcon />
              </button>
            </div>
          )}
        </div>
      </div>
      <div class="tour__nav">
        <button class="btn btn--ghost tour__btn tour__btn--back" type="button" onClick={(event) => onPrev(turnSource(event))} disabled={prevDisabled} data-tour-prev>
          <span>{tourText(locale, 'prev')}</span>
        </button>
        <div class="tour__dots" role="group" aria-label={dotsLabel}>
          {dots.map((dot, i) => (
            <button
              key={i}
              class="tour__dot"
              type="button"
              aria-current={dot.active ? 'step' : undefined}
              aria-label={tourFormat(locale, 'dotAria', { title: dot.label, n: i + 1, total: dots.length })}
              data-complete={dot.complete ? 'true' : undefined}
              onClick={() => onDot(i)}
              data-tour-dot
            />
          ))}
        </div>
        <button class="btn btn--primary tour__btn tour__btn--next" type="button" onClick={(event) => (isLast ? onFinish() : onNext(turnSource(event)))} data-tour-next>
          <span>{isLast ? finishLabel : nextLabel}</span>
          <span class="orb" aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

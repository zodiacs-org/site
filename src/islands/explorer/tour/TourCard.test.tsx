import { readFileSync } from 'node:fs';
import { createRef, h } from 'preact';
import { render } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import TourCard from './TourCard';

function markup(shareDisabled: boolean, shareStatusLabel: string, extra: Record<string, unknown> = { isLast: true }): string {
  return render(h(TourCard, {
    locale: 'en',
    stop: 0,
    variant: 'quick',
    kicker: 'Step 1 of 4',
    title: 'Start with the Sun',
    dotsLabel: 'Reading steps',
    exitLabel: 'Close reading',
    finishLabel: 'Finish',
    nextLabel: 'Next',
    paragraphs: [],
    feature: null,
    dots: [{ label: 'Sun', active: true, complete: false }],
    onDot: () => {},
    onPrev: () => {},
    onNext: () => {},
    onFinish: () => {},
    prevDisabled: true,
    isLast: false,
    shareLabel: 'Share this chart',
    shareStatusLabel,
    shareDisabled,
    onShare: () => {},
    onExit: () => {},
    headingRef: createRef<HTMLHeadingElement>(),
    ...extra,
  }));
}

function shareButton(markupValue: string): string {
  const match = markupValue.match(/<button[^>]*data-tour-share[^>]*>/);
  if (!match) throw new Error('Tour share action missing');
  return match[0];
}

describe('TourCard share readiness', () => {
  it('offers the expanded quick reading a keyboard and touch control', () => {
    expect(markup(false, 'Share this chart')).toMatch(
      /<button[^>]*class="insp__handle"[^>]*aria-label="Collapse chart explanation"[^>]*aria-expanded="true"/,
    );
  });

  it('keeps the tour action disabled while its prepared artifact is unavailable', () => {
    const output = markup(true, 'Rendering…');

    expect(shareButton(output)).toContain('disabled');
    expect(output).toContain('<span>Rendering…</span>');
    expect(shareButton(output)).toContain('aria-label="Share this chart"');
  });

  it('enables the same action once the prepared artifact is ready', () => {
    const output = markup(false, 'Share this chart');

    expect(shareButton(output)).not.toContain('disabled');
    expect(output).toContain('<span>Share this chart</span>');
  });
});


describe('mobile sheet reserves its controls from the floating Guide launcher', () => {
  it('removes the launcher from pointer and keyboard access only within the mobile sheet rule', () => {
    const css = readFileSync(new URL('../../../styles/explorer.css', import.meta.url), 'utf8');
    const selector = 'body:has(.insp--card) .zguide-launcher';
    const start = css.indexOf(selector);
    expect(start).toBeGreaterThan(0);
    const mediaStart = css.lastIndexOf('@media', start);
    expect(css.slice(mediaStart, start)).toMatch(/^@media \(max-width: 959\.5px\) \{/u);
    const rule = css.slice(start, css.indexOf('}', start) + 1);
    expect(rule).toContain('visibility: hidden;');
    expect(rule).toContain('pointer-events: none;');
    expect(rule).not.toMatch(/z-index|position|opacity/u);
    expect(css.split(selector)).toHaveLength(2);
    // Both Inspector and Tour expose this existing presence marker; dismissal
    // removes it, so the normal launcher rules regain control without JS state.
    expect(markup(false, 'Share this chart')).toContain('insp--card');
  });
});

describe('the tour sheet on a phone', () => {
  const css = readFileSync(new URL('../../../styles/explorer.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('@media (max-width: 959.5px) {\n  /* Size the sheet'), css.indexOf('@media (max-width: 959.5px) and (max-height: 650px)'));

  it('keeps only the way out in a chapter\'s head, and shares from the finale', () => {
    const chapter = markup(false, 'Share this chart', { isLast: false });
    const head = chapter.slice(chapter.indexOf('class="insp__head"'), chapter.indexOf('class="insp__body"'));
    expect(head).toContain('data-tour-exit');
    expect(head).not.toContain('data-tour-share');
    expect(chapter).not.toContain('data-tour-share');
    expect(chapter).not.toContain('data-tour-finale');
    const last = markup(false, 'Share this chart', { isLast: true, finale: h('div', { 'data-steps': '' }) });
    const body = last.slice(last.indexOf('class="insp__body"'), last.indexOf('class="tour__nav"'));
    expect(body).toMatch(/data-tour-finale[\s\S]*data-steps[\s\S]*data-tour-share/u);
  });

  it('is four fixed rows whose lesson alone scrolls, at its own visible height, never translated', () => {
    expect(phone).toMatch(/\.tour\.insp--card \{[^}]*display: grid;[^}]*grid-template-rows: auto auto minmax\(0, 1fr\) auto;[^}]*transform: none;[^}]*height: var\(--tour-h\);[^}]*overflow: hidden;/u);
    expect(phone).toContain('.tour.insp--full { --tour-h: min(82dvh, 760px); }');
    expect(phone).toMatch(/\.tour > \.insp__body \{[^}]*min-height: 0;[^}]*overflow-y: auto;[^}]*overscroll-behavior: contain;/u);
    expect(phone).toContain('.tour > .insp__handle, .tour > .insp__head, .tour__nav { position: static; }');
    expect(phone).toContain('.tour__btn, .tour__dot { touch-action: manipulation; }');
    expect(phone).toContain('.tour__btn { min-height: 44px; min-width: 44px; }');
    expect(phone).toContain('.tour__dot { height: 44px; }');
    // The dots have their own row above Back and Next.
    expect(css).toMatch(/\.tour__dots \{[^}]*grid-row: 1;/u);
    expect(css).toMatch(/\.tour__btn--next \{ grid-column: 2; grid-row: 2;/u);
  });

  it('lifts the wheel above the veil while the half sheet leaves it room', () => {
    expect(phone).toMatch(/\.calc__wheel--tour:has\(\.tour\.insp--half\) \.xplr__wheelbox \{[^}]*z-index: calc\(var\(--z-overlay, 50\) \+ 1\);/u);
    expect(phone).toContain('scroll-margin-top: 8px;');
  });

  it('stands at the side of a phone on its side, full height, without a handle', () => {
    const start = css.indexOf('@media (max-width: 959.5px) and (max-height: 480px) and (orientation: landscape) {');
    expect(start).toBeGreaterThan(0);
    const side = css.slice(start, css.indexOf('/* The last chapter', start));
    expect(side).toContain('width: min(50vw, 420px);');
    expect(side).toContain('--tour-h: 100dvh;');
    expect(side).toContain('inset-inline: auto 0;');
    expect(side).toContain('grid-template-rows: auto minmax(0, 1fr) auto;');
    expect(side).not.toContain('grid-template-rows: 0 ');
    expect(side).toContain('.tour > .insp__handle { display: none; }');
    expect(side).toContain('width: min(50vw, 100dvh - 16px);');
  });

  it('gives the finale three equal steps of at least 44px', () => {
    expect(css).toMatch(/\.tour__step \{[^}]*width: 100%;[^}]*min-height: 44px;/u);
    expect(css).toMatch(/\.tour__step-saved \{[^}]*min-height: 44px;/u);
  });
});

describe('the sheet\'s change of detent', () => {
  it('moves by transform alone, at 220ms on the sheet\'s curve, and not at all under reduced motion', async () => {
    const { DETENT_FLIP, flipDetent } = await import('./TourCard');
    expect(DETENT_FLIP).toEqual({ duration: 220, easing: 'cubic-bezier(.32,.72,0,1)' });
    const frames: (() => void)[] = [];
    const original = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((callback: () => void) => { frames.push(callback); return 1; }) as typeof requestAnimationFrame;
    try {
      const style: Record<string, string> = {};
      const card = { style, getBoundingClientRect: () => ({ top: 300 }), addEventListener: () => {} } as unknown as HTMLElement;
      flipDetent(card, 500, false);
      expect(style.transition).toBe('none');
      expect(style.transform).toBe('translate3d(0, 200.00px, 0)');
      frames.shift()!();
      expect(style.transition).toBe('transform 220ms cubic-bezier(.32,.72,0,1)');
      expect(style.transform).toBe('');
      const still: Record<string, string> = {};
      flipDetent({ style: still, getBoundingClientRect: () => ({ top: 300 }) } as unknown as HTMLElement, 500, true);
      expect(still).toEqual({});
      expect(frames).toHaveLength(0);
    } finally {
      globalThis.requestAnimationFrame = original;
    }
  });

  it('tells a keyboard press and a swipe from a tap', () => {
    const source = readFileSync(new URL('./TourCard.tsx', import.meta.url), 'utf8');
    expect(source).toContain("const turnSource = (event: MouseEvent): TurnSource => (event.detail === 0 ? 'key' : 'button');");
    expect(source).toContain("if (dx < 0) onNext('swipe');");
    expect(source).toContain("else if (!prevDisabled) onPrev('swipe');");
  });
});

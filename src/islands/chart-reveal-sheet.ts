/**
 * The chart's five cards' own sheet (ZOD-467, src/islands/ChartReveal.tsx).
 * ChartReveal adds it to the page when it first runs, which is before the
 * result that holds the cards is drawn, so they are styled from the frame
 * they first paint in. As a page stylesheet it would be fetched on every
 * page that has the calculator, cards or not. It is a string rather than an
 * imported .css file because the browser drives that bundle the calculator
 * with esbuild read every bundled input by its path, so they take no Vite
 * import suffix such as ?inline.
 *
 * With the bottom dock: from 920px the result is unchanged. The row is the reader's
 * own scroll, snapping card by card, with the next card showing at the right
 * edge; no script drags it, and nothing here animates (docs/MOTION.md:
 * results never wait). The look follows Today's cards: hairline bars for
 * progress, a count, a serif heading, the sign's own hue as the card's edge.
 *
 * - The row's `contain: paint` keeps the cards past the edge out of the
 *   page's own width.
 * - When a notice precedes the cards, navigation shares the header row
 *   so the notice can wrap at any phone height. The last card links to the interactive wheel.
 * - The three actions stay on one line each, whatever the share label says
 *   while the card image is made, so no card changes height once drawn.
 */
export const CHART_REVEAL_CSS = `
.chart-reveal { display: none; }
@media (width < 920px) {
.chart-reveal { --reveal-gutter: 20px; display: block; margin: 0 0 8px; }
/* The calculator owns the one interactive wheel. Do not draw a preview
   above it or interleave the three long readings with the controls. */
.calc__result:has(.chart-reveal) { gap: 10px; }
.calc__result:has(.chart-reveal) .chart-reveal { display: contents; }
.calc__result:has(.chart-reveal) > :is(.bc-mirror-head,.calc__three) { order: 1; }
.calc__result:has(.chart-reveal) > .calc__wheel ~ * { order: 2; }
.calc__result:has(.chart-reveal) > .bc-mirror-head { display: none; }
.calc__result:has(.chart-glance__tools [aria-expanded=false]) > :is(.calc__three, .calc__approach, .calc__comm, .reading-path) { display: none; }
.calc__result .chart-tour, .calc__result .chart-glance__tools { min-width: 0; max-width: 100%; order: 1; }
.calc__result .chart-glance__tools button { min-height: 44px; padding: 6px; color: var(--ink-0); background: none; border: 0; font-size: .875rem; cursor: pointer; }
.calc__result:has(.chart-reveal) .calc__wheel.shell,
.calc__result:has(.chart-reveal) .calc__wheel .calc__wheel-core { padding: 0; background: none; border: 0; box-shadow: none; }
.calc__result:has(.chart-reveal) .xplr__wheelbox { width: min(100%, max(224px, 100svh - 420px)); margin-inline: auto; }
.chart-glance { display: grid; gap: 8px; }
.calc__result:has(.chart-reveal) .wheel-tools__overlay strong { font-size:clamp(15px,7cqw,28px); }
.calc__result:has(.chart-reveal) .wheel-tools__overlay span { font:500 clamp(11px,4.8cqw,16px)/1.15 var(--font-sans); }
.calc__result:has(.chart-reveal) .wheel-tools__overlay img { width:min(10cqw,38px); }
.calc__result:has(.chart-reveal) .wheel-tools__step span { min-width:0; font-size:1rem; }
.calc__result:has(.chart-reveal) .wheel-tools__step button { min-width:44px; }
.calc__result:has(.chart-reveal) .wheel-tools__actions { width:max-content; margin-inline:auto; }
.calc__result:has(.chart-reveal) svg.wheel--interactive { overflow:visible; }
.calc__result:has(.chart-reveal) .wheel--interactive .wheel__hit > text:not([data-body-retrograde]) { font-size:18px; fill:var(--ink-1); }

.calc__result:has(.chart-glance__save) .chart-action-dock :is([data-save-chart],[data-saved-today]),
.calc__result:has(.chart-glance__save) .chart-reveal__actions [data-chart-reveal-save] { display:none; }
.chart-glance__save { display:flex; align-items:center; gap:14px; color:var(--muted); font-size:.84rem; line-height:1.32; }
.chart-glance__save > span { flex:1; }
.calc__result:has(#phone-save-error) .xplr__aside > .calc__error { display:none; }
.chart-glance__save:has([role=alert]) { flex-wrap:wrap; gap:8px; }
.chart-glance__save > #phone-save-error { flex-basis:100%; margin:0; font-size:.94rem; line-height:1.35; }
.chart-glance .chart-glance__save :is(button,a) { min-height:44px; display:inline-flex; justify-content:center; align-items:center; gap:8px; border-radius:24px; padding:8px 16px; color:var(--void-0); background:var(--ink-0); font-size:.9rem; font-weight:600; text-decoration:none; }
.chart-glance .chart-glance__head button { min-width:44px; display:grid; place-items:center; border:1px solid var(--hair-2); border-radius:50%; }
@media (max-width:360px) {
  .chart-glance .chart-glance__save button { padding-inline:11px; font-size:.85rem; }
  .chart-glance__save { gap:10px; font-size:.78rem; }
}
.chart-glance button, .chart-tour summary { color: var(--ink-1); font: inherit; font-size: .875rem; min-height: 44px; cursor: pointer; }
.chart-glance button { background: none; border: 0; padding: 0; }
.chart-glance .chart-glance__head button { padding-inline: 8px; background: transparent; color: var(--ink-1); font-weight: 500; }
.chart-glance button:active { opacity: .65; }
.chart-glance__head, .chart-glance__tools { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.chart-glance__head h3 { font: 500 clamp(1.5rem, 7vw, 2rem)/1.1 var(--font-serif); margin: 0; }
.chart-glance__choices { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; }
.chart-glance__choices button { padding: 9px 2px; border-radius: 15px; border: 1px solid var(--hair-2); overflow-wrap: anywhere; }
.chart-glance__choices button[aria-pressed=true] { background: color-mix(in oklab,var(--sign) 12%,var(--void-1)); border-color: var(--sign); }
.chart-glance__choices span { display: block; font-size: .8125rem; color: var(--sign); }
.chart-glance__choices strong { display: block; font: 500 clamp(1rem,4.7vw,1.3rem)/1.25 var(--font-serif); }
.chart-glance__reading p { margin: 0; font: 400 clamp(1.16rem,4.8vw,1.45rem)/1.22 var(--font-serif); text-wrap: pretty; }
.chart-glance__tools { border-block: 1px solid var(--hair-2); padding: 4px 0; }
.chart-glance__tools button { flex: 1; }
.chart-glance__tools button + button { border-left: 1px solid var(--hair-2); }
.chart-tour summary { padding-block: 14px; }
@media (max-height: 620px) {
  .chart-glance { gap: 4px; }
  .calc__result:has(.chart-reveal) .xplr__wheelbox { width:min(100%,max(204px,100svh - 370px)); }
  .chart-glance__reading p { line-height:1.16; }
  .chart-glance__choices button { padding: 5px 2px; }
  .chart-glance__reading p { font-size:1.05rem; }
  .calc__result:has(.chart-reveal) { gap:6px; }
}
.chart-reveal__row { display: flex; gap: 11px; margin-inline: calc(-1 * var(--reveal-gutter)); padding: 2px 28px 2px var(--reveal-gutter); overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scroll-padding-inline: var(--reveal-gutter); scrollbar-width: none; contain: paint; }
.chart-reveal__row::-webkit-scrollbar { display: none; }
.chart-reveal__card { display: flex; flex: 0 0 100%; flex-direction: column; min-width: 0; min-height: clamp(27rem, calc(100svh - 168px), 33rem); padding: 14px 20px; border: 1px solid var(--hair-2); border-radius: 26px; background: var(--void-1); scroll-snap-align: start; scroll-snap-stop: always; }
.chart-reveal__card[data-tinted] { border-color: color-mix(in oklab, var(--sign) 40%, transparent); background: color-mix(in oklab, var(--sign) 4%, var(--void-1)); }
.chart-reveal__card:focus { outline: none; }
.chart-reveal__card:focus-visible { outline: 2px solid var(--ink-0); outline-offset: -3px; }
.chart-reveal__card > * { min-width: 0; }
.chart-reveal__ticks { display: flex; gap: 5px; }
.chart-reveal__ticks i { flex: 1; height: 3px; border-radius: 2px; background: rgba(238, 241, 247, 0.26); }
.chart-reveal__ticks i.on { background: var(--ink-0); }
.chart-reveal__top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 14px 0 0; }
.chart-reveal__kicker { color: var(--ink-1); font-family: var(--font-serif); font-size: 1.0625rem; font-style: italic; line-height: 1.25; }
.chart-reveal__count { flex: none; color: color-mix(in oklab, var(--ink-1), var(--ink-2)); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.chart-reveal__disc { display: block; flex: none; width: 64px; height: 64px; margin-top: 22px; border-radius: 50%; }
.chart-reveal__discs { display: flex; gap: 10px; }
.chart-reveal__disc--open { box-sizing: border-box; border: 1px dashed var(--hair-3); }
.chart-reveal__sign { margin: 14px 0 0; color: var(--ink-0); font-family: var(--font-serif); font-size: 2.5rem; font-weight: 500; line-height: 1.05; text-wrap: balance; }
.chart-reveal__sign--open { font-size: 2rem; }
.chart-reveal__sign--pair { font-size: 1.75rem; }
.chart-reveal__data { margin: 8px 0 0; color: var(--sign, var(--ink-1)); font-family: var(--font-mono); font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.chart-reveal__line { margin: 18px 0 0; color: var(--ink-0); font-family: var(--font-serif); font-size: 1.4375rem; line-height: 1.26; text-wrap: pretty; }
.chart-reveal__line--long { margin-top: 14px; font-size: 1.125rem; line-height: 1.38; }
.chart-reveal__note { margin: 12px 0 0; color: color-mix(in oklab, var(--ink-1), var(--ink-2)); font-size: 0.9375rem; line-height: 1.5; text-wrap: pretty; }
.chart-reveal__add-time { align-self: flex-start; margin-top: 18px; }
.chart-reveal__link { display: flex; align-items: center; gap: 8px; margin-top: 24px; color: var(--ink-1); }
.chart-reveal__planet, .chart-reveal__aspect { display: grid; flex: none; place-items: center; border: 1px solid var(--hair-2); border-radius: 50%; }
.chart-reveal__planet { width: 46px; height: 46px; }
.chart-reveal__aspect { width: 36px; height: 36px; }
.chart-reveal__line-mark { flex: 1; height: 1px; background: var(--hair-3); }
.chart-reveal__foot { display: flex; justify-content: flex-end; margin: auto 0 0; padding-top: 14px; }
.chart-reveal__go { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; padding: 2px 2px 2px 14px; border: 0; border-radius: var(--r-full); background: none; color: var(--ink-0); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
.chart-reveal__go:focus-visible { outline: 2px solid var(--ink-0); outline-offset: 2px; }
.chart-reveal__orb { display: grid; width: 40px; height: 40px; place-items: center; border-radius: 50%; background: var(--ink-0); color: var(--void-1); font-size: 16px; }
.chart-reveal__actions { display: grid; gap: 8px; margin-top: auto; padding-top: 12px; }
.chart-reveal__actions .btn { width: 100%; min-height: 44px; justify-content: space-between; padding-block: 5px; }
.chart-reveal__actions .btn > span:first-child { overflow: hidden; min-width: 0; text-overflow: ellipsis; white-space: nowrap; }
}
@media (width < 920px) {
  .chart-reveal__row { scroll-margin-top: calc(var(--nav-space, 64px) + 12px); }
  .notice ~ .chart-reveal .chart-reveal__actions { margin-top: 0; }
  /* Keep Next on screen even when the unknown-time notice wraps. Grid
     lets the kicker and count wrap separately without covering the button. */
  .notice ~ .chart-reveal .chart-reveal__card:has(.chart-reveal__foot) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: start;
    column-gap: 8px;
  }
  .notice ~ .chart-reveal .chart-reveal__card > * { grid-column: 1 / -1; }
  .notice ~ .chart-reveal .chart-reveal__top { grid-area: 2 / 1; align-items: center; justify-content: flex-start; flex-wrap: wrap; gap: 3px 9px; margin-top: 10px; }
  .notice ~ .chart-reveal .chart-reveal__foot { grid-area: 2 / 2; align-self: start; margin-top: 10px; padding: 0; }
  .notice ~ .chart-reveal .chart-reveal__go { gap: 8px; padding: 0 0 0 4px; }
  .notice ~ .chart-reveal .chart-reveal__orb { width: 34px; height: 34px; }
}
@media (width < 920px) and (height <= 780px) {
  .chart-reveal__disc { width: 46px; height: 46px; margin-top: 10px; }
  .chart-reveal__sign { margin-top: 6px; }
  .chart-reveal__line { margin-top: 12px; }
  .chart-reveal__add-time { justify-self: start; }
}
@media print { .chart-reveal { display: none; } }
`;

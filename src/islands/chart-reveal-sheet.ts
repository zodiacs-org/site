/**
 * The sheet of the way into the chart reader: what a phone's birth chart
 * opens with, and a wide screen's invitation (src/islands/ChartReveal.tsx). ChartReveal adds it to the page when it
 * first runs, which is before the result that holds it is drawn, so it is
 * styled from the frame it first paints in. As a page stylesheet it would be
 * fetched on every page that has the calculator. It is a string rather than
 * an imported .css file because the browser drives that bundle the
 * calculator with esbuild read every bundled input by its path, so they take
 * no Vite import suffix such as ?inline.
 *
 * A beginner's result opens on the reader's own wheel (.chart-plain): on a
 * phone in the place of the full wheel, with a switch between the two; on a
 * wide screen beside the invitation, with the full wheel right below. Its box
 * has its size before the wheel is in it, so nothing moves when it comes.
 *
 * The phone's part goes with the bottom dock. Nothing here animates
 * (docs/MOTION.md: results never wait). The chart reader that its button
 * opens has a sheet of its own (src/lib/chart-words/css.ts).
 */
export const CHART_REVEAL_CSS = `
.chart-reveal { display: none; }
.chart-invite { display: none; }
@media screen and (width >= 920px) {
/* After the chart's title and any notices, before its big three. */
.calc__result:has(.chart-reveal) > .chart-reveal { display: block; order: 1; }
.calc__result:has(.chart-reveal) > :is(.calc__three, .calc__three ~ *) { order: 2; }
.chart-glance, .chart-glance__tools, .chart-glance__head { display: none; }
.chart-invite { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 32px; padding: 28px 34px; border: 1px solid var(--hair-2); border-radius: 24px; background: var(--void-1); }
.chart-invite h3 { margin: 0; color: var(--ink-0); font: 500 clamp(1.75rem, 2.7vw, 2.375rem)/1.08 var(--font-serif); letter-spacing: -.015em; text-wrap: balance; }
.chart-invite p { max-width: 44ch; margin: 10px 0 22px; color: var(--ink-1); font-size: 1.0625rem; line-height: 1.5; text-wrap: pretty; }
.chart-invite .calc__error { display: block; margin-top: 12px; }
.chart-invite__preview { width: clamp(300px, 31vw, 400px); height: auto; }
.chart-invite__preview text { fill: var(--ink-0); font: 500 18px var(--font-serif); }
.chart-views { display: none; }
.chart-invite .btn + .btn { margin-left: 8px; }
.chart-invite .chart-portrait { margin: 0 0 14px; max-width: 46ch; }
.chart-approach { display: none; }
.calc__result > .chart-reveal[data-chart-shows] { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, clamp(360px, 40vw, 520px)); align-items: center; gap: 40px; padding: 28px 28px 28px 34px; border: 1px solid var(--hair-2); border-radius: 24px; background: var(--void-1); }
[data-chart-shows] .chart-invite { display: block; padding: 0; border: 0; border-radius: 0; background: none; }
[data-chart-shows] .chart-plain { order: 1; }
.calc__result:has([data-chart-shows]) .calc__wheel { scroll-margin-top: calc(84px + env(safe-area-inset-top)); }
}
.chart-plain__wheel { position: relative; width: 100%; margin-inline: auto; aspect-ratio: 1; }
/* The plain words wheel whose code did not arrive: the square keeps its size and says so in its middle. */
.chart-plain__retry { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 24px; text-align: center; }
.chart-plain__retry p { max-width: 30ch; margin: 0; color: var(--ink-1); font-size: .9375rem; line-height: 1.4; }
.chart-plain__retry .btn { min-height: 44px; }
.chart-plain__picker { margin-top: 6px; min-height: 44px; }
/* The chart in one sentence: the first thing a reader can say back about it. */
.chart-portrait { margin: 0; color: var(--ink-0); font: 400 clamp(1.125rem, 4.6vw, 1.375rem)/1.3 var(--font-serif); text-wrap: pretty; }
/* How to read the plain words wheel: calm, one line, under the wheel. */
.chart-plain__legend { margin: 8px auto 0; max-width: 40ch; color: var(--ink-2); font-size: .875rem; line-height: 1.4; text-align: center; text-wrap: pretty; }
@media screen and (width < 920px) {
.chart-views { position: relative; display: grid; grid-template-columns: 1fr 1fr; height: 40px; padding: 3px; border-radius: 20px; background: var(--void-2); box-shadow: inset 0 0 0 1px var(--hair-2); }
.chart-views button { position: relative; height: 44px; margin: -5px 0; padding: 0 10px; color: var(--ink-2); background: none; border: 0; font: 500 .9375rem/1 var(--font-sans); cursor: pointer; }
.chart-views button::before { content: ''; position: absolute; z-index: -1; inset: 5px 0; border-radius: 17px; }
.chart-views { isolation: isolate; }
.chart-views button[aria-pressed=true] { color: var(--ink-0); }
.chart-views button[aria-pressed=true]::before { background: rgba(198,204,218,.24); }
/* Reserve space for the placement buttons and picker, in addition to the
   reader actions, fixed dock and header. A short phone shares the row. */
/* 432px for the bars, the dock and the header, and 64px more for the chart's
   one sentence and the three roles above the wheel. */
.chart-plain__wheel { max-width: max(240px, 100svh - 496px - env(safe-area-inset-bottom)); }
.chart-plain__bar { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
.chart-plain__picker { margin-top: 0; min-width: 0; }
/* The chart and its buttons first, on one screen, whatever the chart has to note. The notes come right after them. */
[data-chart-shows] :is(.chart-views, .chart-plain, .chart-glance),
.calc__result:has([data-chart-shows=wheel]) > .calc__wheel { order: -1; }
.calc__result:has([data-chart-shows]) > .notice { overflow-anchor: none; }
/* Keep the three placements above the wheel in both modes. The same
   buttons open their cards in plain mode, and drive the full wheel there. */
[data-chart-shows=plain] .chart-glance { display: contents; }
/* A phone reads, top down: the switch, the three signs, the chart in one
   sentence, the wheel, its picker and Share, then the reader's two buttons,
   all on the first screen above the dock. How to read the wheel's light and
   dark follows them, then Full reading, then the chart's notes. The plain
   words box lets its parts take those places; its wheel keeps its square. */
[data-chart-shows=plain] .chart-views { order: -5; }
[data-chart-shows=plain] .chart-glance__choices { order: -4; }
[data-chart-shows=plain] .chart-glance__portrait { order: -4; }
[data-chart-shows=plain] .chart-plain { display: contents; }
[data-chart-shows=plain] :is(.chart-plain__wheel, .chart-plain__bar, .chart-glance__acts) { order: -3; }
[data-chart-shows=plain] .chart-plain__bar { margin-top: 0; }
[data-chart-shows=plain] .chart-plain__legend { order: -2; margin-top: 0; }
[data-chart-shows=wheel] .chart-plain,
[data-chart-shows=plain] .chart-glance__reading,
.calc__result:has([data-chart-shows=plain]) .xplr__stage { display: none; }
}
@media (width < 920px) {
.chart-reveal { display: block; margin: 0 0 8px; }
/* The calculator owns the one interactive wheel. Do not draw a preview
   above it or interleave the three long readings with the controls. */
.calc__result:has(.chart-reveal) { gap: 10px; }
.calc__result:has(.chart-reveal) .chart-reveal { display: contents; }
.calc__result:has(.chart-reveal) > :is(.bc-mirror-head,.calc__three) { order: 1; }
.calc__result:has(.chart-reveal) > .calc__wheel ~ * { order: 2; }
.calc__result:has(.chart-reveal) > .bc-mirror-head { display: none; }
.calc__result:has(.chart-glance__tools [aria-expanded=false]) > :is(.calc__three, .calc__approach, .calc__comm, .reading-path) { display: none; }
.calc__result .chart-glance__tools { min-width: 0; max-width: 100%; order: 1; }
/* The hidden explorer arrives after the dial. Keep its signature after the
   disclosure instead of displacing the visitor's next tap. */
.calc__result:has([data-chart-shows=plain]) .chart-glance__tools { order: -1; }
.calc__result:has([data-chart-shows]) > .clock-choice { order: -6; }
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

.calc__result:has(.chart-glance__save) .chart-action-dock :is([data-save-chart],[data-saved-today]) { display:none; }
.calc__result:has(#phone-save-error) .xplr__aside > .calc__error { display:none; }
.chart-glance__acts { display:flex; flex-wrap:wrap; gap:8px; }
.chart-glance__acts > [role=alert] { flex-basis:100%; margin:0; font-size:.94rem; line-height:1.35; }
.chart-glance .chart-glance__acts :is(button,a) { min-height:44px; display:inline-flex; justify-content:center; align-items:center; gap:6px; border:1px solid var(--hair-3); border-radius:24px; padding:8px 15px; color:var(--ink-0); background:none; font-size:.9rem; font-weight:600; line-height:1.2; white-space:nowrap; text-decoration:none; }
.chart-glance .chart-glance__acts .chart-glance__read { border-color:transparent; color:var(--void-0); background:var(--ink-0); }
/* Longer than the button it takes the place of, on the same line of a 390px phone. */
.chart-glance .chart-glance__acts a { padding-inline:11px; }
/* The reader's two buttons share one row on a phone: each takes what it
   needs, and a label that still does not fit breaks inside its own button
   rather than pushing the other to a second row. */
@media (max-width:420px) {
  .chart-glance__acts { gap:6px; flex-wrap: nowrap; }
  .chart-glance__acts:has(> [role=alert]) { flex-wrap: wrap; }
  .chart-glance .chart-glance__acts :is(button,a) { flex: 1 1 auto; min-width: 0; padding-inline:9px; font-size:.84rem; white-space: normal; text-wrap: balance; }
}
.chart-glance button { color: var(--ink-1); font: inherit; font-size: .875rem; min-height: 44px; cursor: pointer; }
.chart-glance button { background: none; border: 0; padding: 0; }
.chart-reveal .chart-glance__head button { min-width:44px; min-height:44px; display:grid; place-items:center; border:1px solid var(--hair-2); border-radius:50%; padding:0 8px; background:transparent; color:var(--ink-1); font-weight:500; cursor:pointer; }
.chart-glance button:is(:active,[aria-busy=true]) { opacity: .65; }
.chart-glance__head, .chart-glance__tools { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.chart-glance__head h3 { font: 500 clamp(1.5rem, 7vw, 2rem)/1.1 var(--font-serif); margin: 0; }
.chart-glance__choices { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; }
.chart-glance__choices button { min-height: 48px; padding: 9px 2px; border-radius: 15px; border: 1px solid var(--hair-2); overflow-wrap: anywhere; }
.chart-glance__choices button[aria-pressed=true] { background: color-mix(in oklab,var(--sign) 12%,var(--void-1)); border-color: var(--sign); }
.chart-glance__choices span { display: block; font-size: .8125rem; color: var(--sign); }
.chart-glance__choices strong { display: block; font: 500 clamp(1rem,4.7vw,1.3rem)/1.25 var(--font-serif); }
.chart-glance__choices .chart-glance__role { display: block; margin-top: 1px; color: var(--ink-2); font-size: .75rem; line-height: 1.2; }
.chart-glance__portrait { font-size: clamp(1.0625rem, 4.4vw, 1.25rem); }
/* The guide for the people in this reader's life, offered before the full reading. */
.chart-approach { display: grid; gap: 8px; padding: 16px 18px; border: 1px solid var(--hair-2); border-radius: 20px; background: var(--void-1); }
.chart-approach h3 { margin: 0; color: var(--ink-0); font: 500 1.25rem/1.2 var(--font-serif); }
.chart-approach p { margin: 0; color: var(--ink-1); font-size: .9375rem; line-height: 1.45; text-wrap: pretty; }
.chart-approach__acts { display: flex; flex-wrap: wrap; gap: 8px; }
.chart-approach__acts button { min-height: 44px; padding: 8px 15px; border: 1px solid var(--hair-3); border-radius: 24px; background: none; color: var(--ink-0); font: 600 .9rem/1.2 var(--font-sans); cursor: pointer; }
.chart-glance__reading p { margin: 0; font: 400 clamp(1.16rem,4.8vw,1.45rem)/1.22 var(--font-serif); text-wrap: pretty; }
.chart-glance__tools { border-block: 1px solid var(--hair-2); padding: 4px 0; }
.chart-glance__tools button { flex: 1; }
.chart-glance__tools button + button { border-left: 1px solid var(--hair-2); }
@media (max-width: 355px) {
  .chart-glance .chart-glance__acts :is(button,a) { white-space: normal; text-wrap: balance; flex: 1 1 0; padding: 4px 9px; }
}
/* A short phone, and any phone up to 420px wide, sets the picker and Share on
   one row under the wheel, so the reader's buttons stay above the dock
   whatever the chart's three signs and sentence have to say. */
@media (max-height: 680px), (max-width: 420px) {
  .chart-plain__bar { flex-direction: row; align-items: center; justify-content: center; gap: 6px; }
  .chart-plain__bar .chart-glance__head h3 { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
  /* Reserve the selector's column before the wheel inserts it, so Share
     stays where the reader first sees it on short phones. */
  .chart-plain__picker { flex-basis: 14.5rem; }
  .chart-plain__picker .cw-picker { width: 100%; padding-inline: 5px; }
}
/* A phone up to 670px tall (375 x 667, 360 x 640, 320 x 568): the plain
   words wheel may go down to 200px and the gaps close a little, so the
   reader's two buttons stay above the dock when the three signs or the
   chart's sentence wrap to another line. */
@media (max-height: 670px) {
  .chart-plain__wheel { max-width: max(200px, 100svh - 496px - env(safe-area-inset-bottom)); }
  .chart-glance { gap: 6px; }
  .calc__result:has([data-chart-shows=plain]) { gap: 6px; }
  .chart-glance__choices button { padding: 7px 2px; }
}
@media (max-height: 620px) {
  /* A short phone keeps the chart's sentence, the whole wheel and the
     reader's buttons on its first screen: the three signs drop their two-word
     roles (each card still says what it stands for), the switch to the full
     wheel follows the buttons, and the gaps close a little. */
  .chart-glance__choices .chart-glance__role { display: none; }
  [data-chart-shows=plain] .chart-views { order: -2; }
  .chart-glance { gap: 4px; }
  .calc__result:has(.chart-reveal) .xplr__wheelbox { width:min(100%,max(204px,100svh - 370px)); }
  .chart-glance__reading p { line-height:1.16; }
  .chart-glance__choices button { padding: 5px 2px; }
  .chart-glance__reading p { font-size:1.05rem; }
  .calc__result:has(.chart-reveal) { gap:6px; }
  .calc__result:has([data-chart-shows=plain]) { gap:4px; }
}
}
@media print { .chart-reveal, .chart-views, .chart-plain, .chart-approach { display: none; } }
`;

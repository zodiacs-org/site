/**
 * The chart reader's own sheet (reader.ts, sheet.ts). sheet.ts adds it to the
 * page the first time the reader opens, so no page carries it before. A
 * string rather than a .css file for the reason chart-reveal-sheet.ts gives:
 * the browser drives bundle the calculator with esbuild, by path.
 *
 * Sizes come in three kinds: the wheel's own units (540 across, then scaled),
 * `cqw` for type that has to fit the width, and the few positions reader.ts
 * measures and hands over as --yc (the wheel's centre), --ct (the top of the
 * cards), --cb (the room under them) and --wy (the place ring on the line).
 *
 * On a wide screen (.is-wide) the whole chart stands beside its cards. There
 * reader.ts hands over the places wideStage (wire.ts) worked out: the wheel's
 * centre and radius (--x, --y, --r) and the card (--cl, --ct, --cw, --ch).
 */
export const CHART_WORDS_CSS = `
@property --cw-from { syntax:"<angle>"; inherits:true; initial-value:-15deg; }
@property --cw-wide { syntax:"<angle>"; inherits:true; initial-value:30deg; }
@property --cw-home { syntax:"<angle>"; inherits:true; initial-value:-15deg; }
@property --cw-span { syntax:"<angle>"; inherits:true; initial-value:30deg; }
.chart-words { position:fixed; inset:0; width:100%; height:100vh; height:100dvh; max-width:none; max-height:none; margin:0; padding:0; border:0; color:var(--ink-1); background:var(--void-0); overflow:hidden auto; overscroll-behavior:contain; scrollbar-width:none; }
.chart-words::-webkit-scrollbar { display:none; }
.chart-words::backdrop { background:var(--void-0); }
:is(html,body):has(.chart-words[open]) { overflow:hidden; }
.cw { --cw-ease:cubic-bezier(.23,1,.32,1); --cw-card:#0B0E15; position:relative; container-type:inline-size; width:100%; max-width:560px; height:100%; min-height:486px; margin:0 auto; overflow:hidden; font:400 16px/1.45 var(--font-sans); }
.cw :is(p,h2) { margin:0; }
.cw button { touch-action:manipulation; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; }
.cw:not(.is-keys) :focus-visible { outline:none; }
.cw.is-keys :focus-visible { outline:2px solid var(--ink-0); outline-offset:3px; }
.cw[data-mode=simple] .cw-ad, .cw[data-mode=advanced] .cw-sm { display:none; }

/* The wheel */
.cw-dial { position:absolute; left:50%; top:0; width:540px; height:540px; margin-left:-270px; will-change:transform; }
.cw-plate { position:absolute; inset:0; width:540px; height:540px; max-width:none; overflow:visible; }
.cw-hair { fill:none; stroke:var(--hair-2); stroke-width:1.1; }
.cw-tint, .cw-band { fill:var(--c); transition:opacity .6s var(--cw-ease); }
.cw-tint { opacity:0; }
.cw-tint.is-on { opacity:.16; }
.cw-band { opacity:.17; }
.cw-band.is-on { opacity:.36; }
.cw-edge { fill:none; stroke:var(--c); stroke-width:2.4; }
.cw-web, .cw-exact, .cw-inner, .cw-cusps { transition:opacity .44s var(--cw-ease); }
.cw-web line { stroke:var(--ink-1); stroke-width:1; }
.cw-web .easy { opacity:.62; }
.cw-web .hard { opacity:.26; }
.cw-web .asc { stroke-width:1.3; }
.cw-exact path { fill:none; stroke:var(--hair-3); stroke-width:1; }
.cw-exact .deg { stroke:var(--ink-0); stroke-width:1.6; }
.cw-inner { opacity:0; }
.cw[data-mode=simple] :is(.cw-web,.cw-exact), .cw[data-view=close] :is(.cw-web,.cw-exact,.cw-cusps) { opacity:0; }
.cw[data-view=close] .cw-inner { opacity:1; }

/* Two ways to write what is in each slice: a plain word, or the astrologer's. */
.cw-word, .cw-number, .cw-disc, .cw-symbol { position:absolute; left:50%; top:50%; }
.cw-word { width:152px; height:56px; max-width:none; margin:-28px -76px; overflow:visible; transform:rotate(var(--t)) translateY(var(--r)); }
.cw-word, .cw-number, .cw-disc { pointer-events:none; }
.cw-word, .cw-number { opacity:0; transition:opacity .32s var(--cw-ease); }
/* Fractional advances keep SVG text on its arc even during the first scaled paint. */
.cw-word text { text-rendering:geometricPrecision; text-anchor:middle; font-family:var(--font-serif); font-size:var(--size); font-weight:500; letter-spacing:.005em; fill:var(--c); }
.cw-place text { font-style:italic; font-weight:400; }
/* Quieter than a sign with a planet in it, and still 4.5:1 or more on the void in every sign's hue (css.test.ts). */
.cw-word.is-empty { --o:.8; }
.cw[data-mode=simple] .cw-plain.is-any,
.cw[data-mode=simple][data-view=whole] .cw-plain.is-far,
.cw[data-mode=simple][data-view=close] .cw-plain.is-near,
.cw[data-mode=advanced] .cw-name.is-any,
.cw[data-mode=advanced][data-view=whole] .cw-name.is-far,
.cw[data-mode=advanced][data-view=close] .cw-name.is-near { opacity:var(--o,1); }
.cw[data-mode=advanced] .cw-number { opacity:1; }
.cw[data-places=placidus][data-view=close] .cw-number { opacity:0; }
.cw.is-waving :is(.cw-word,.cw-number) { transition-delay:calc(var(--k) * 45ms); }
.cw.is-waving :is(.cw-place,.cw-number) { transition-delay:calc(var(--k) * 45ms + 70ms); }
.cw-number, .cw-disc { width:46px; height:46px; margin:-23px; }
.cw-number i, .cw-disc img, .cw-symbol i { will-change:transform; }
.cw-number i { display:grid; place-items:center; height:100%; font:400 18px/1 var(--font-mono); color:var(--ink-1); }
.cw .cw-symbol { width:32px; height:32px; margin:-16px; padding:0; border:1.2px solid var(--hair-3); border-radius:50%; background:var(--void-3); color:var(--ink-0); transition:transform .46s var(--cw-ease),opacity .32s var(--cw-ease),background-color .6s var(--cw-ease),border-color .6s var(--cw-ease),color .6s var(--cw-ease); will-change:transform; }
.cw-symbol i { position:absolute; inset:0; display:grid; place-items:center; font:600 10px/1 var(--font-sans); }
.cw-symbol svg { width:23px; height:23px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
.cw .cw-symbol.is-reading { z-index:1; border-color:var(--ink-0); background:var(--void-4); }
.cw .cw-symbol.is-no { border-color:var(--ink-1); }
.cw .cw-symbol.is-yes { border-color:var(--ink-0); background:var(--ink-0); color:var(--void-1); }
.cw .cw-symbol.is-away { opacity:0; pointer-events:none; }

/* What stays still while the wheel turns: the light on one slice, the line, the question. */
.cw-lamp { position:absolute; inset:0 0 auto; height:calc(var(--ct) * 1px); pointer-events:none; background:linear-gradient(var(--void-0) calc(var(--yc) * 1px + 16px),transparent calc(var(--yc) * 1px + 78px)),conic-gradient(from 165deg at 50% calc(var(--yc) * 1px),transparent .3deg 29.7deg,rgba(6,7,9,.6) 30.1deg 359.9deg,transparent); }
.cw-line i { position:absolute; left:50%; width:1px; margin-left:-.5px; background:var(--ink-1); transform-origin:top; pointer-events:none; }
.cw .cw-what { position:absolute; inset:calc(var(--yc) * 1px - 21px) 0 auto; text-align:center; font:500 min(34px,8.7cqw)/42px var(--font-serif); letter-spacing:-.01em; color:var(--ink-0); white-space:nowrap; pointer-events:none; }
.cw-what small:not(.cw-planet) { margin-left:.6em; font:400 .44em/1 var(--font-mono); letter-spacing:0; color:var(--ink-1); vertical-align:.12em; }
.cw .cw-here { position:absolute; inset:calc(var(--wy) * 1px - 15px) 0 auto; text-align:center; font:italic 400 21px/30px var(--font-serif); color:var(--ink-0); pointer-events:none; }
.cw[data-mode=advanced] .cw-here { font:400 16px/30px var(--font-mono); color:var(--ink-1); }
.cw-top { position:absolute; z-index:3; left:20px; right:14px; top:calc(8px + env(safe-area-inset-top,0px)); display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:8px; min-height:44px; pointer-events:none; }
.cw-top > * { pointer-events:auto; }
/* Close and Whole chart share one cell, so the segment beside them never moves and, at any text size, never covers them. */
.cw .cw-out { position:relative; left:-8px; grid-area:1 / 1; justify-self:start; display:flex; align-items:center; gap:8px; min-height:44px; min-inline-size:44px; max-inline-size:100%; padding:0 12px 0 8px; font:500 15px/1 var(--font-sans); white-space:nowrap; color:var(--ink-0); }
.cw-out svg { flex:none; }
.cw-out span { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.cw-out svg { height:16px; width:9px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.cw-out.cw-far svg { width:13px; height:13px; }
.cw-out:active { opacity:.6; }
.cw-seg { position:relative; grid-area:1 / 2; display:grid; grid-template-columns:1fr 1fr; height:36px; padding:3px; border-radius:18px; background:var(--void-2); box-shadow:inset 0 0 0 1px var(--hair-2); }
.cw-seg::before { content:""; position:absolute; left:3px; top:3px; bottom:3px; width:calc(50% - 3px); border-radius:15px; background:rgba(198,204,218,.24); transition:transform .26s var(--cw-ease); }
.cw[data-mode=advanced] .cw-seg::before { transform:translateX(100%); }
.cw .cw-seg button { position:relative; height:44px; margin:-7px 0; padding:0 10px; font:500 13px/1 var(--font-sans); color:var(--ink-2); transition:color .2s var(--cw-ease); }
.cw .cw-seg button[aria-pressed=true] { color:var(--ink-0); }
.cw-head { position:absolute; left:20px; right:20px; top:calc(52px + env(safe-area-inset-top,0px)); }
.cw-head h2 { font:500 min(42px,10.6cqw)/1 var(--font-serif); letter-spacing:-.02em; color:var(--ink-0); white-space:nowrap; }
.cw-head .is-long { font-size:min(38px,9.2cqw); line-height:min(42px,10.6cqw); }
.cw-foot { position:absolute; left:20px; right:20px; bottom:calc(18px + env(safe-area-inset-bottom,0px)); display:grid; justify-items:center; gap:14px; text-align:center; }
.cw-picker { box-sizing:border-box; display:block; margin-inline:auto; min-height:44px; max-width:100%; padding:6px 12px; color:var(--ink-1); background-color:var(--void-1); border:1px solid var(--hair-2); border-radius:var(--r-full); font:500 16px/1.3 var(--font-sans); cursor:pointer; }
.cw-picker:focus-visible { outline:2px solid var(--ink-0); outline-offset:2px; }
.cw-foot p { display:grid; align-content:end; max-width:330px; min-height:2.9em; text-wrap:balance; }
.cw-acts { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; }
.cw .cw-btn { display:inline-flex; align-items:center; justify-content:center; min-height:48px; padding:0 22px; border:1px solid transparent; border-radius:999px; background:var(--ink-0); color:var(--void-0); font:600 15px/1 var(--font-sans); transition:transform .1s var(--cw-ease); }
.cw .cw-btn--ghost { background:none; color:var(--ink-0); border-color:var(--hair-3); }
.cw-btn[hidden] { display:none !important; }
.cw-btn:active { transform:scale(.97); }

/* Far away, up close: which parts are on stage. */
.cw-far, .cw-near { transition:opacity .16s ease-out,visibility 0s .16s; }
.cw[data-view=whole] .cw-near, .cw[data-view=close] .cw-far { opacity:0; visibility:hidden; }
.cw[data-view=whole] .cw-far, .cw[data-view=close] .cw-near { opacity:1; visibility:visible; transition:opacity .44s var(--cw-ease) .42s,visibility 0s; }
.cw.is-busy .cw-foot.cw-far { opacity:0; visibility:hidden; transition:none; }
.cw[data-view=whole] .cw-line i { transform:scaleY(0); }
.cw[data-view=close] .cw-line i { transition:transform .36s var(--cw-ease); transition-delay:calc(.72s + var(--n) * .11s); }

/* The cards: one for each symbol, with two sides. The test deals two instead, and the true one turns over. */
.cw-rounds { position:absolute; z-index:2; inset:0; display:flex; overflow:auto hidden; scroll-snap-type:x mandatory; overscroll-behavior-x:contain; scrollbar-width:none; }
.cw.is-keys .cw-rounds:focus-visible { outline-offset:-4px; }
.cw.is-keys.is-wide .cw-rounds:focus-visible { outline:none; }
.cw.is-keys.is-wide .cw-rounds:focus-visible .cw-round:not([inert]) .cw-pane { border-radius:20px; outline:2px solid var(--ink-0); outline-offset:4px; }
.cw-rounds::-webkit-scrollbar { display:none; }
.cw-round { content-visibility:auto; flex:none; width:100%; height:100%; padding:calc(var(--ct) * 1px) 20px calc(var(--cb) * 1px); scroll-snap-align:center; scroll-snap-stop:always; }
.cw-pane { position:relative; height:100%; }
.cw-ask { position:absolute; inset:0; display:grid; grid-template-rows:auto minmax(0,1fr); gap:9px; }
.cw-ask > p { font-size:15px; line-height:22px; text-align:center; }
.cw-two { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.cw[data-test=off] .cw-ask > p, .cw[data-test=off] .cw-two, .cw[data-test=on] .cw-solo { display:none; }
.cw .cw-tile { position:relative; display:grid; place-items:center; min-width:0; padding:18px 15px; border-radius:18px; overflow:hidden; background:var(--cw-card); font:500 min(21px,5.2cqw)/1.2 var(--font-serif); color:var(--ink-0); text-wrap:balance; }
.cw .cw-tile.is-long { font-size:min(19px,4.6cqw); }
.cw-tile::before { content:""; position:absolute; inset:0; background:url(/assets/sign-card/aquarius-dial-900.webp) center/cover; opacity:.5; }
.cw-tile::after { content:""; position:absolute; inset:7px; border:1px solid var(--hair-3); border-radius:12px; pointer-events:none; }
.cw-tile span { position:relative; }
.cw-tile b { font-weight:inherit; color:var(--c); }
.cw .cw-solo { position:absolute; inset:0; width:100%; height:100%; border-radius:20px; font-size:min(32px,8cqw); }
.cw-solo::after { border-color:var(--c); border-radius:13px; opacity:.5; }
.cw-solo .cw-ad { font-size:min(26px,6.2cqw); white-space:nowrap; }
.cw-solo em { position:absolute; left:22px; right:22px; bottom:25px; font:400 15px/1.35 var(--font-sans); color:var(--ink-1); }
.cw-solo svg { position:absolute; right:17px; top:14px; width:22px; height:22px; }
/* Each card names what its symbol is about before it asks, so cards in one sign never look alike. */
.cw-solo .cw-role { position:absolute; left:22px; right:52px; top:20px; display:grid; gap:2px; text-align:left; font:600 15px/1.25 var(--font-sans); color:var(--c); }
.cw-solo .cw-role small { font:500 12px/1.2 var(--font-sans); letter-spacing:.04em; color:var(--ink-2); }
.cw[data-mode=advanced] .cw-solo .cw-role { color:var(--ink-1); }
.cw-tile svg, .cw-next svg, .cw-back svg { fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.is-known .cw-decoy span { opacity:.4; }
.is-known .cw-decoy::before { opacity:.2; }
.cw-tile:active span { opacity:.6; }
.cw-answer { position:absolute; inset:0; display:flex; flex-direction:column; border-radius:20px; overflow:hidden; background:var(--cw-card); visibility:hidden; touch-action:manipulation; }
.cw-answer::before { content:""; position:absolute; z-index:1; inset:0 0 auto; height:84px; background:linear-gradient(rgba(6,7,9,.7),transparent); pointer-events:none; }
.cw-answer::after { content:""; position:absolute; inset:0; border-radius:inherit; box-shadow:inset 0 0 0 1px var(--hair-2); pointer-events:none; }
.is-front .cw-answer, .is-turning .cw-answer, .is-turning .cw-ask { visibility:visible; }
.is-front:not(.is-turning) .cw-ask { visibility:hidden; }
.cw-picture { position:relative; flex:1; min-height:52px; background:no-repeat center / 82px 82px; }
.cw-picture img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 42%; -webkit-user-drag:none; }
.cw .cw-term { position:absolute; z-index:1; left:18px; right:56px; top:14px; font:500 14px/1.3 var(--font-sans); color:var(--ink-0); }
.cw-term b, .cw-say b { font-weight:inherit; color:var(--c); }
.cw-text { position:relative; flex:0 1 auto; min-height:0; display:flex; flex-direction:column; isolation:isolate; margin-top:-30px; padding:0 18px 15px; }
.cw-text::before { content:""; position:absolute; z-index:-1; inset:-58px 0 0; background:linear-gradient(to top,var(--cw-card) calc(100% - 88px),rgba(11,14,21,.78) calc(100% - 56px),transparent); }
.cw .cw-label { font:italic 400 18px/1.2 var(--font-serif); color:var(--ink-1); }
.cw .cw-say { min-height:0; overflow-y:auto; overscroll-behavior:contain; margin-top:4px; font:500 min(24px,6cqw)/1.19 var(--font-serif); color:var(--ink-0); text-wrap:pretty; }
.cw .cw-say.is-long { font-size:min(21.5px,5.35cqw); }
/* The answer back to "Not really". */
.cw .cw-reply { flex:none; margin:10px 0 0; font:400 15px/1.35 var(--font-sans); color:var(--ink-1); text-wrap:pretty; }
.cw .cw-reply:empty, .cw[data-test=on] .cw-reply { display:none; }
/* "That's me" and "Not really" look alike on purpose: neither is the right answer. */
.cw-fit { position:relative; flex:none; display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:0 14px 14px; border-radius:23px; }
.cw .cw-fit button { min-width:0; height:46px; border-radius:23px; background:rgba(198,204,218,.17); font:600 15px/1 var(--font-sans); color:var(--ink-0); transition:transform .1s var(--cw-ease),background-color .14s ease-out,color .14s ease-out; }
.cw-fit button:active { transform:scale(.97); }
.cw .cw-fit button[aria-pressed=true] { background:var(--ink-0); color:var(--void-0); }
.cw[data-test=off] :is(.cw-next,.cw-label), .cw[data-test=on] .cw-fit { display:none; }
/* Once every card is read, each card offers the recap, answered or not. */
.cw .cw-recap { display:none; flex:none; align-items:center; justify-content:center; min-height:44px; margin:-4px 14px 14px; border-radius:22px; box-shadow:inset 0 0 0 1px var(--hair-3); font:600 15px/1 var(--font-sans); color:var(--ink-0); transition:transform .1s var(--cw-ease); }
.cw[data-recap=on][data-test=off] .cw-recap { display:flex; }
.cw-recap:active { transform:scale(.97); }
/* The recap's line to keep: its label, then the line itself. */
.cw-foot .cw-recap-line { gap:6px; }
.cw-recap-line .cw-k { font:italic 400 16px/1.25 var(--font-serif); color:var(--ink-2); }
.cw-recap-line .cw-q { font:500 19px/1.3 var(--font-serif); color:var(--ink-0); display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:4; overflow:hidden; }
.cw[data-test=on] .cw-text { min-height:82px; padding-right:82px; }
.cw .cw-next, .cw .cw-back { position:absolute; z-index:1; display:grid; place-items:center; border-radius:50%; transition:transform .1s var(--cw-ease); }
.cw .cw-next { right:16px; bottom:16px; width:50px; height:50px; background:var(--ink-0); color:var(--void-0); }
.cw .cw-back { right:6px; top:3px; width:44px; height:44px; color:var(--ink-0); }
.cw-next:active, .cw-back:active { transform:scale(.95); }
.cw-next svg, .cw-back svg { width:22px; height:22px; }
.cw-beads { position:absolute; left:0; right:0; bottom:max(9px,calc(var(--cb) * 1px - 19px)); display:flex; justify-content:center; gap:9px; pointer-events:none; }
.cw-beads i { position:relative; width:7px; height:7px; border-radius:50%; background:var(--hair-3); }
.cw-beads i::before { content:""; position:absolute; inset:0; border-radius:50%; background:var(--c); opacity:0; transition:opacity .6s var(--cw-ease); }
.cw-beads .is-read { background:var(--ink-2); }
.cw-beads .is-yes::before { opacity:1; }
.cw-beads .is-no { background:none; box-shadow:inset 0 0 0 1.2px var(--ink-2); }
.cw-beads .is-here { box-shadow:0 0 0 2px var(--void-0),0 0 0 3.2px var(--ink-0); }
.cw-wire, .cw .cw-step, .cw-wd, .is-wide .cw-nw { display:none; }
.is-wide .cw-wd { display:inline; }

/* A wide screen: the chart at the left as it is, the light on the slice being read, a line into the card beside it. */
.cw.is-wide { max-width:none; }
.is-wide .cw-top { left:28px; right:28px; top:16px; }
.is-wide .cw-seg { height:40px; border-radius:20px; }
.is-wide .cw-seg::before { border-radius:17px; }
.is-wide .cw-seg button { padding:0 16px; font-size:14px; }
.cw-lamp i, .is-wide .cw-line, .is-wide .cw-here { display:none; }
.is-wide .cw-lamp i { display:block; }
/* A place too narrow on the wheel for its word: the word in the middle, under the question. */
.is-wide[data-mode=simple] .cw-here.is-unwritten { display:block; inset:auto; left:calc(var(--x) * 1px); top:calc((var(--y) + var(--r) * .1) * 1px); translate:-50% 0; font-size:max(16px,calc(var(--r) * .058px)); line-height:1.4; }
.is-wide .cw-word.is-near, .is-wide .cw-inner { opacity:0 !important; }
.is-wide[data-mode=simple][data-view] .cw-plain.is-far, .is-wide[data-mode=advanced][data-view] .cw-name.is-far { opacity:var(--o,1); }
.is-wide[data-mode=advanced][data-view] .cw-number { opacity:1; }
.is-wide[data-view] .cw-cusps, .is-wide[data-mode=advanced][data-view] .cw-exact { opacity:1; }
.is-wide .cw-lamp { inset:auto; left:calc((var(--x) - var(--r)) * 1px); top:calc((var(--y) - var(--r)) * 1px); width:calc(var(--r) * 2px); height:calc(var(--r) * 2px); background:none; }
/* The outer rings light exactly one sign; where the symbols stand, the light takes in all of the one being read. A chart
   with cusps of its own has a third light between them: on the place the symbol is in, which can be in two signs. */
.is-wide .cw-lamp::before, .is-wide .cw-lamp::after { content:""; position:absolute; inset:0; border-radius:50%; background:conic-gradient(from 165deg,transparent .3deg 29.7deg,rgba(6,7,9,.62) 30.1deg 359.9deg,transparent); -webkit-mask-image:radial-gradient(closest-side,transparent 60%,#000 60.2%); mask-image:radial-gradient(closest-side,transparent 60%,#000 60.2%); }
.is-wide .cw-lamp::after { inset:19.95%; background:conic-gradient(from calc(180deg + var(--cw-from)),transparent .3deg calc(var(--cw-wide) - .3deg),rgba(6,7,9,.62) calc(var(--cw-wide) + .1deg) 359.9deg,transparent); -webkit-mask-image:none; mask-image:none; }
.is-wide[data-places=placidus] .cw-lamp::before { -webkit-mask-image:radial-gradient(closest-side,transparent 70.1%,#000 70.3%); mask-image:radial-gradient(closest-side,transparent 70.1%,#000 70.3%); }
.is-wide .cw-lamp i { position:absolute; inset:0; border-radius:50%; background:conic-gradient(from calc(180deg + var(--cw-home)),transparent .3deg calc(var(--cw-span) - .3deg),rgba(6,7,9,.62) calc(var(--cw-span) + .1deg) 359.9deg,transparent); -webkit-mask-image:radial-gradient(closest-side,transparent 60%,#000 60.2% 70.1%,transparent 70.3%); mask-image:radial-gradient(closest-side,transparent 60%,#000 60.2% 70.1%,transparent 70.3%); }
.is-wide .cw-lamp { transition:opacity .44s var(--cw-ease),transform .62s var(--cw-ease),--cw-from .62s var(--cw-ease),--cw-wide .62s var(--cw-ease),--cw-home .62s var(--cw-ease),--cw-span .62s var(--cw-ease); }
.is-wide .cw-wire { position:absolute; inset:0; display:block; width:100%; height:100%; overflow:visible; pointer-events:none; }
.cw-wire path { fill:none; stroke:var(--ink-1); stroke-width:1; stroke-linecap:round; stroke-dasharray:1; }
.cw-wire path + path { stroke:var(--c); stroke-width:1.4; }
.is-wide .cw-what { inset:auto; left:calc(var(--x) * 1px); top:calc(var(--y) * 1px); translate:-50% -50%; width:calc(var(--r) * .56px); font-size:calc(var(--r) * .078px); line-height:1.1; white-space:normal; text-wrap:balance; }
.is-wide .cw-what small { display:block; margin:6px 0 0; font-size:.56em; }
.is-wide .cw-symbol:not(.is-reading) { cursor:pointer; }
.is-wide .cw-head, .is-wide .cw-foot { left:calc(var(--cl) * 1px); right:28px; max-width:520px; }
.is-wide .cw-head { top:auto; bottom:calc(100% - var(--y) * 1px + 8px); }
.is-wide .cw-head h2, .is-wide .cw-head .is-long { font-size:clamp(40px,4.4cqw,64px); line-height:1.02; white-space:normal; text-wrap:balance; }
.is-wide .cw-foot { top:calc(var(--y) * 1px + 10px); bottom:auto; justify-items:start; gap:26px; text-align:left; }
.is-wide .cw-picker { margin-inline:0; }
.is-wide .cw-foot p { max-width:400px; min-height:0; font-size:18px; line-height:1.5; }
.is-wide .cw-acts { justify-content:flex-start; }
.is-wide .cw-rounds { left:calc(var(--cl) * 1px - 40px); right:auto; width:calc(var(--cw) * 1px + 80px); -webkit-mask-image:linear-gradient(90deg,transparent,#000 36px calc(100% - 36px),transparent); mask-image:linear-gradient(90deg,transparent,#000 36px calc(100% - 36px),transparent); }
.is-wide .cw-round { padding-inline:40px; }
.is-wide .cw-pane { font-size:17px; }
.is-wide .cw-ask > p { font-size:16px; }
.is-wide .cw-solo { font-size:calc(var(--cw) * .083px); }
.is-wide .cw-solo .cw-ad { font-size:calc(var(--cw) * .066px); }
.is-wide .cw-solo em { font-size:16px; }
.is-wide .cw-tile:not(.cw-solo) { font-size:calc(var(--cw) * .048px); }
.is-wide .cw-tile.is-long:not(.cw-solo) { font-size:calc(var(--cw) * .0435px); }
.is-wide .cw-term { left:22px; font-size:15px; }
.is-wide .cw-text { padding:0 24px 18px; }
.is-wide .cw-say { font-size:calc(var(--cw) * .061px); line-height:1.2; }
.is-wide .cw-say.is-long { font-size:calc(var(--cw) * .0545px); }
.is-wide .cw-fit { margin:0 20px 20px; }
.is-wide .cw-recap { margin:-4px 20px 20px; }
.is-wide .cw-beads { left:calc(var(--cl) * 1px + 52px); right:auto; bottom:calc(var(--cb) * 1px - 37px); width:calc(var(--cw) * 1px - 104px); }
.cw.is-wide .cw-step { position:absolute; z-index:2; top:calc((var(--ct) + var(--ch)) * 1px + 12px); display:grid; place-items:center; width:44px; height:44px; padding:0; border:1px solid var(--hair-2); border-radius:50%; color:var(--ink-0); transition:opacity .16s ease-out,visibility 0s .16s,transform .1s var(--cw-ease),border-color .16s; }
.cw.is-wide[data-view=close] .cw-step { transition:opacity .44s var(--cw-ease) .42s,visibility 0s,transform .1s var(--cw-ease),border-color .16s; }
.is-wide .cw-step { left:calc(var(--cl) * 1px); }
.is-wide .cw-step + .cw-step { left:calc((var(--cl) + var(--cw)) * 1px - 44px); }
.cw-step svg { width:8px; height:14px; margin-right:2px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.cw-step + .cw-step svg { margin:0 0 0 2px; transform:scaleX(-1); }
.is-wide .cw-step:active { transform:scale(.95); }
.cw.is-wide .cw-step[aria-disabled=true] { color:var(--ink-3); border-color:var(--hair-1); cursor:default; }
/* On a page: the whole chart in plain words, without its bars and cards. A tap on it opens the reader. */
.cw.is-in-page { max-width:none; min-height:0; }
.is-in-page > :not(.cw-dial,.sr-only) { display:none; }
.is-in-page .cw-symbol { cursor:pointer; transition:none; }
.is-in-page :is(.cw-dial, .cw-symbol, .cw-disc img, .cw-number i, .cw-symbol i) { will-change:auto; }
/* No size yet: the square holds its place and the wheel waits to be seen at its real scale. */
.cw.is-in-page[data-unfitted] .cw-dial { visibility:hidden; }
/* A small wheel: sign words at 12px or more (--cw-word-boost from reader.ts), house words left to the cards. */
.cw.is-in-page .cw-plain:not(.cw-place) text { font-size:calc(var(--size) * var(--cw-word-boost,1)); }
.cw.is-in-page[data-compact] .cw-place, .cw.is-in-page .cw-place[data-small] { visibility:hidden; }
/* The planet's name under its plain question on a phone, beside it where there is room. */
.cw-what .cw-planet { display:block; margin-top:-6px; font:500 12px/16px var(--font-mono); letter-spacing:.04em; color:var(--ink-2); }
@container (width > 360px) {
  .cw-what .cw-planet { display:inline; margin:0 0 0 8px; vertical-align:middle; }
}
/* A phone's width: the bar draws in and the segment's words get smaller, so "Whole chart" keeps its whole name beside them. */
@container (width < 431px) {
  .cw-top { right:10px; column-gap:6px; }
  .cw .cw-out { gap:6px; padding-right:8px; }
  .cw .cw-seg button { padding:0 9px; font-size:12.5px; }
}
@container (width < 361px) {
  .cw-top { right:8px; column-gap:4px; }
  .cw .cw-out { gap:5px; padding-right:6px; font-size:14px; }
  .cw .cw-seg button { padding:0 7px; font-size:12px; }
}
@container (width < 341px) {
  .cw-top { left:16px; right:6px; }
  .cw .cw-out { left:-4px; padding:0 4px; font-size:13.5px; }
  .cw .cw-seg button { padding:0 6px; }
}
@media (max-height:620px) {
  .cw .cw-say { font-size:min(20px,5.4cqw); }
  .cw .cw-say.is-long { font-size:min(18px,4.9cqw); }
}
/* A small card: the reading starts below a heading of two lines, and the answer back to "Not really" stays whole, above the buttons. */
@media (max-width:380px), (max-height:620px) {
  .cw .cw-picture { min-height:88px; }
  .cw .cw-say { flex-shrink:20; }
  .cw .cw-reply { flex:0 1 auto; min-height:0; overflow-y:auto; margin-top:6px; font-size:14px; line-height:1.3; }
}
@media (max-height:500px) {
  .cw .cw-tile:not(.cw-solo) { padding:11px 12px; font-size:min(16px,4.5cqw); line-height:1.15; }
}
@media (hover:hover) and (pointer:fine) {
  .cw-tile:hover::after { border-color:var(--ink-1); }
  .cw .cw-fit button:not([aria-pressed=true]):hover { background:rgba(198,204,218,.27); }
  .cw-answer { cursor:pointer; }
  :is(.is-wide,.is-in-page) .cw-symbol:not(.is-reading):hover { border-color:var(--ink-0); }
  .cw.is-wide .cw-step:not([aria-disabled=true]):hover { border-color:var(--ink-1); }
}
@media (prefers-reduced-motion:reduce) {
  .cw *, .cw *::before, .cw *::after { transition:none !important; }
}
`;

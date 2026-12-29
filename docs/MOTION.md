# Entrance motion

One motion language for the whole site, taken from `/thesis/`: calm, one pass,
then still. Every page uses the same module, so nobody tunes timings by hand.

| Verb   | What it does                                        | Timing                  |
| ------ | --------------------------------------------------- | ----------------------- |
| `rise` | a block fades in while rising 10px                  | 440ms                   |
| `draw` | SVG strokes draw on along their length              | 1.1s                    |
| `disc` | a round mark grows from 60% to full size, fading in | 440ms, no overshoot     |

Easing is `cubic-bezier(.23, 1, .32, 1)` throughout. Elements that come into
view together are staggered by 70ms in document order (capped at four steps).

Keep reading copy still. Use discs, figures and rings alongside it, and
keep words and controls outside decorative marks. Avoid glows, pulses,
bounces, shakes, parallax and infinite loops.

## The rule

Marks always arrive. Cards, tiles and rows may rise once on pages people
visit occasionally, and on the horoscope pages. Words, controls, heroes and
results never wait, and Today never moves, except by the owner's request: the
Moon it opens with (see Today's Moon) and, on a phone, the sign card's clock
face, which turns with the scroll (see The dial turn), and its three cards,
which the reader swipes (see Today's cards).

| Thing | Motion |
| --- | --- |
| Discs, rings, lines, wheels, figures, emblems (not the LCP element) | `draw` or `disc`, once, when first seen, on any page except the daily ones; a figure with real data may instead tell a story (below) |
| Cards, tiles and rows, including link cards (`<a>`) and list rows (`<li>`) | `rise`, once, on occasional pages and horoscope pages only (lists below) |
| Paragraphs of reading text, headings | None. Present from the first frame |
| Forms, form controls, buttons, `details` / `summary` | None. Present from the first frame |
| Whole sections and articles | None. Mark the cards and marks inside them instead |
| Hero pictures and hero headings (LCP) | None |
| A result the person just asked for | The 200 ms arrival in `src/styles/base.css` only. One exception, by the owner's choice: the brand ring on the birth chart's Sun card turns once (see The ring turn) |
| Keyboard-driven actions | None |
| Daily pages | No entrance motion at all |

Occasional pages, where cards, tiles and rows may rise: the tools hub, sign
guides, learn pages, sky and event pages, people pages, birthday pages,
compatibility pair pages, life path pages, the numerology page, the seasons
hub, and the sample cards on group charts and chart twins.

Horoscope pages (the horoscope hub and the sign horoscope pages: daily,
weekly, monthly, yearly, love, career and their localized versions) follow
the same rule as occasional pages, by the site owner's choice on 24 November
2026. Their hero, period controls and reading stay still, since a period
switch crossfades the reading in place; the rows, cards and discs around the
reading may move once, and the sky wheel tells its story once (see Stories).

Daily pages, where nothing is marked: Today (`/today/` and its localized
versions).

## Before you mark anything

1. Is the page Today? If so, stop. On a horoscope page, keep the hero, the period controls and the reading still.
2. Is it a mark (disc, ring, line, wheel, figure)? Use `draw` or `disc`, or, for a figure with real data, a story (see Stories).
3. Is it a card, tile or row (a link card, a list row)? It may `rise`, once, on an occasional page.
4. Is it a paragraph, a heading, a form or control, a button, a `details` / `summary`, or a whole section? If so, stop.
5. Is it the page's largest picture or heading (LCP)? If so, stop.
6. Is it a result the person just asked for, or inside one? Keep the result's existing arrival.
7. Keep automatic stagger groups to four steps. The runtime caps them.
8. Is the page's main button still on the first phone screen (390 x 844)?
9. Run `node tests/motion-evidence.mjs --before <url> --after <url> --check` (once that harness has merged) and paste its summary in the PR.

`src/lib/motion-contract.test.ts` enforces the parts of this that can be read
from the source, including the allowed CSS properties, the runtime safeguards
and the checks for marked tags, daily pages and result blocks.

## Not moving, on purpose

- Home hero, sign page mastheads, pair page heroes, horoscope heroes: the picture or heading is the LCP element.
- Today: opened daily, a reader comes for a line of text. Nothing on it is marked, not even cards or discs. (The light crosses the Moon once as the page opens, and on a phone the sign card's clock face turns with the scroll; see Today's Moon and The dial turn.)
- Horoscope readings, heroes and period controls: the reading crossfades in place when the period changes, so it never also rises.
- Paragraphs, headings, question rows' text, "On this page" lists: words people read.
- Forms, buttons, place autocomplete, tabs, sign pickers, aspect chips, `details` / `summary`: controls people act on, often many times per visit.
- Numerology result cards use the result container's 200 ms arrival. The
  desktop emblem sits beside the hero copy and is capped at 216 px.
- Whole sections and articles: too large; mark the cards and marks inside them.
- Learn figures (AspectWheel, HouseWheel, ZodiacRing): already draw in view with CSS only; left as they are.
- Empty and loading states: calculations finish in under 200 ms.
- Check marked pages during cross-page view transitions, which can snapshot a
  page while its marks are hidden.
- In a sideways scroller, mark the figure, not its items.
- Moon phase and the Moon journal: the Moon readout is a live answer inside an island.
- Sky calendar: the calendar is a control.
- Birthday hub: 366 day chips, too many to move.
- Birthday date pages: the hero picture is the largest paint. (The dial further down tells its story.)
- About, support, methodology, Learn articles and the glossary: reading text.
- Occasions: a form.
- Apps: its own designed landing page.
- Ask: its three topic cards are whole `<section>`s of reading text, each with its heading.
- Translated seasons hubs and every translated sharing page: only the English pages move.
- Compatibility hub: the two ways to start a comparison are the page's main action; an entrance held them back about half a second on a throttled phone, so they paint with the page.
- Inside a story: the headings, sentences, facts, links and controls beside the figure, and on tool pages the calculator and its result. The birth chart page's hero sample wheel and its result wheel match no story rule.

## Stories: a figure that plays once

A story is a figure with real data that arrives in an order that says
something: a ring drawn round in zodiac order, a line drawn through the year,
a cursor through one day. It plays once, in the /thesis/ manner, through the
same runtime as the three verbs, then holds still.

- Use one only where the order of arrival tells the reader something true
  about the data. Otherwise use `draw` or `disc`.
- Prefer making an existing figure tell its story over adding a second
  figure. A new plate is right only when the page has no figure for that
  data.
- Never draw a duplicate of a figure the page already has.
- A general figure takes no birth data. The Saturn return figure marks the
  ages every return falls near, never the reader's own; the calculator above
  it gives the reader's dates.
- A plate that lets the reader choose what it shows (the eclipse map's
  radio buttons) tells its story once, for the choice the page opens on.
  Every other choice shows its finished picture at once: a control's answer
  never waits.
- A figure much wider than it is tall (the eclipse map) may place its mark
  lower than the middle, on the lowest row of what the story lights, so the
  story starts once the whole figure is on screen rather than half of it.

### Wiring

| Part | Rule |
| --- | --- |
| The page | Has `<Motion />`, as for any marked element. |
| The mark | One `<span class="…-go" data-enter="draw" aria-hidden="true">`: absolute, 1px tall, full width, across the middle of the figure, `pointer-events: none`. It is the only element the runtime sees. |
| The pieces | Later siblings of the mark (the `svg`, the sign discs, the numbered marks), reached with `.…-go ~ …`. One mark may serve two drawings of the same data (desktop and phone). |
| Waiting | Only under `html[data-entrance='on'] .…-go:not(.is-in) ~ …`, inside `@media screen and (prefers-reduced-motion: no-preference)`. |
| Playing | Transitions only under `.…-go:not(.is-done) ~ …` (or `.is-in:not(.is-done)`), so nothing carries a delay once the story is over. |
| Length | The runtime settles every mark at 2.6 s, so a story ends by 2.5 s. |
| Delays | From the data: each piece waits for the moment the leading line (the ring, the year line, the cursor) reaches it, set as `--t` on that piece or in the story's CSS. |
| Ending | One closing beat after the leading line: the piece the page's words point to. |

### What moves

| Thing | In a story |
| --- | --- |
| Strokes, discs, dots, ticks, sign pictures, veils | `opacity`, `transform` and `stroke-dashoffset` only |
| Small labels inside the figure (dates, km, ASC and MC, house numbers) | May fade in, by `opacity` only |
| The number in the middle of a plate | Never |
| Headings, sentences, facts, links, controls, results | Never |

- Pieces the leading line passes (ticks, sign ring, sign discs, bands) rest
  dim while waiting (opacity 0.14 to 0.2), not invisible, so the figure's
  shape is there from the first frame. Pieces that arrive (end dots, the Sun
  mark, discs, the closing beat) start at 0.
- When the finished figure would show through what is still waiting (a
  published image under the story), dim it with a veil in the surface's own
  colour, not by hiding the image: the horoscope wheel's veil uses the card's
  gradient.

### The finished picture

The markup is the finished state. With reduced motion, without JavaScript,
when printing, on a page opened at a fragment or scrolled by the browser, and
after the story, the figure is exactly what the server drew. Whatever the
story's CSS still sets once it is over (a dash the stroke's whole length, a
transform origin) draws the figure exactly as it is without the story.

### Performance

| Rule | Why |
| --- | --- |
| The story's CSS travels in the body, in an inline `<style>` just before the figure, or joins a stylesheet the page already has. Never a new head stylesheet. | The critical CSS inliner counts the head's stylesheets, and a new one there delays the first paint. |
| Nothing new is fetched while the hero loads. The Sun's year plate holds its sign discs (`data-src`) and its mono face until 200 ms after `load`, or until the plate is within 400px of the screen; `<noscript>` restores both. | Eleven discs and a 40 KB face fetched beside the hero cost the sign guides their LCP budget. |
| A story over a lazy image arms itself only if the image loaded while the figure was still below the screen (the horoscope wheel's `.is-armed` script). | The veil must never cover a picture someone is already looking at. |
| Never edit a module a pinned bundle imports (the shared `Wheel.tsx`, built into Chart Studio's pinned panel). Mirror its geometry in the story's own module, and test the mirror against the rendered figure. | `npm run ai:check` fails when the pinned panel's build changes. |

The mirror tests: `src/lib/horoscope-wheel-story.test.ts` reads the wheel
image's frame back from the rendered SVG, and
`src/lib/birth-chart-anatomy-story.test.ts` renders the birth chart page's
anatomy wheel and checks the child order, the counts and the radii its
selectors and delays depend on.
`src/lib/eclipse-visibility.test.ts` checks that the eclipse map's clip
shapes hold exactly the dots the data marks, that its pass ends by 2.2 s
(inside the 2.5 s above) and
that its story CSS stays inside the rules above.

### The sitemap

A new inline SVG or new text in `<main>` changes the page's fingerprint, so
the page must be dated in the sitemap: see
`scripts/sitemap-rendered-changes.mjs`, and the loops in
`src/pages/sitemap.xml.ts` that date a whole family of pages (the sign
guides, the pair pages; the horoscope pages through
`HOROSCOPE_TEMPLATE_LASTMOD`). A story made only of classes, `data-*`
attributes, custom properties and CSS on an existing figure does not change
the fingerprint and needs no new date.

### The stories that exist

| Page | Figure | File | Kind | Leading line | Closing beat |
| --- | --- | --- | --- | --- | --- |
| Sign guides (English, Spanish, French, Italian, Portuguese, Russian) | The Sun's year ring | `src/components/guide/SunYearPlate.astro` | New plate | The year line, drawn round once from the March equinox; each sign lights and this sign's season draws as the line reaches it | The triangle joining the element's three signs, then its corners |
| Compatibility pair pages, English and translated | The angle between the two signs | `src/components/compat/PairAnglePlate.astro` | New plate | The ring, drawn round once; the other signs light as it passes, then the chord runs from the first sign to the second | The angle's arc along the ring (a ring round the one disc for a same-sign pair) |
| Full moon calendar and its 2027 page | A year of full Moons by distance | `src/components/sky/FullMoonYearPlate.astro` | New plate | The line through the full Moons, left to right at one speed; each Moon grows in as the line reaches it | The supermoon rings, then the closest and farthest labels |
| Mercury retrograde | Mercury's year, with its loops | `src/components/sky/MercuryYearPlate.astro` | New plate | The line through the year at one speed in time | The station dots, the date labels, then the shadows |
| Saturn return | Saturn's laps over a life, under "What the return actually is" | `src/pages/saturn-return/_SaturnLapsPlate.astro` (figures and geometry in `_saturn-laps.ts` beside it, tested by `tests/saturn-return-story.test.ts`) | New figure (the page had none for this) | The life line from birth, one arc per lap of 29.4 years at one speed in time; each return's disc and age arrive as the line reaches them | A ring round the first return |
| Retrogrades hub | Mars's 2027 retrograde as its path against the sky (longitude across, latitude up, from `src/data/retrograde-loop.json`) | `src/components/sky/RetrogradeLoopPlate.astro` (geometry in `src/lib/retrograde-loop.ts`) | New plate | The path, drawn at one speed in time, so the pen slows into each station; weekly dots, arrows and each station's dot and label arrive as it reaches them | A guide from each station down to its degree on the axis |
| Sign horoscope pages | The sky wheel image | `src/components/HoroscopeWheelStory.astro` (geometry in `src/lib/horoscope-wheel.ts`) | Existing figure, a veil over the published image | The ring, drawn round from the page's sign in zodiac order, uncovering each sign and planet as it passes | The planets the reading draws on |
| Birthday date pages | The dial under "Where the Sun stands" | `src/components/birthday/BirthdayDial.astro` | Existing figure (it no longer rises) | The ring, drawn round from the top in zodiac order, then the decans, the arc of the noon Sun across the years and the Sun marker | The date's own tick at full strength |
| Rising sign | The one-day strip of risings | `src/pages/rising-sign/index.astro` | Existing figure | A cursor from midnight to midnight at one pace; each band lights and each pin arrives at its minute | The discs of the longest and shortest bands |
| Birth chart | The numbered anatomy wheel under "What you get" | `src/pages/birth-chart/index.astro` with `src/lib/birth-chart-anatomy-story.ts` | Existing figure (the shared `Wheel`, untouched) | The sign ring, drawn round from the rising degree, then the houses, then the planets in zodiac order; each numbered mark arrives with its part | The last aspect chord |
| Eclipses | Where each eclipse can be seen, on the astrocartography map's land dots | `src/components/sky/EclipseVisibilityMap.astro` (drawing and timing in `src/lib/eclipse-visibility.ts`, data from `scripts/build-eclipse-visibility.mjs`) | New plate | Solar: the dots that see the eclipse light in the order it reaches its maximum there, while the central path draws on the same clock. Lunar: the ring under the Moon first, then the dots outward from it, highest Moon first, since every place sees the same Moon at once | The greatest-eclipse ring (solar) |

### Before you build one

1. Does the page already have a figure for this data? Make that figure tell
   its story; do not add a second one.
2. Does the order of arrival say something true about the data? If not, use
   `draw` or `disc`.
3. One mark, a 1px line across the figure's middle; pieces are its later
   siblings.
4. Waiting states only under `html[data-entrance='on']` and `:not(.is-in)`;
   transitions only until `.is-done`.
5. Every delay comes from the data; the pass, closing beat included, ends by
   2.5 s.
6. Only `opacity`, `transform` and `stroke-dashoffset`. Words, controls and
   results never move.
7. Check the finished picture with reduced motion, without JavaScript, in
   print and at a fragment.
8. CSS in the body before the figure; nothing new fetched beside the hero.
9. Does it import or change a module a pinned bundle imports? Mirror the
   geometry instead, and test it against the rendered figure.
10. New inline SVG or new text in `<main>`? Date the page in the sitemap.

### Stories as short vertical clips

Every story above can also be exported as a silent 1080 x 1920 clip at
30 fps that ends on the brand end card, for posting:

```bash
npm run dev    # or: npm run build && npm run preview
node scripts/build-story-clips.mjs --base http://localhost:4321 --out ~/story-clips
node scripts/build-story-clips.mjs --base http://localhost:4321 --out ~/story-clips sign-guide:leo,virgo compatibility:cancer-pisces birthday:march-21
```

It has no npm script on purpose: `package.json` is hashed by the Phase 1
evidence contract (`tests/visual/phase1-evidence-contract.mjs`), and a new
script line would void the reviewed screenshots. With no story named, it
renders all twelve sign guides and one sample of
each other story (`STORIES` in `scripts/build-story-clips.mjs`). Each clip
runs 7.5 s: half a second of the waiting figure, the story, a hold on the
finished figure, then the published end card
(`public/assets/brand/end-card/`). Beside each MP4 it writes a JPEG of the
last story frame and `clips.json`.

- The figure is the page's own. Chromium opens the page as a phone, keeps
  the entrance runtime from starting that one story (its mark is never
  handed to IntersectionObserver), adds `.is-in` to the mark itself, pauses
  every transition that starts and draws each frame by setting their
  `currentTime`. Nothing on the site changes for visitors.
- The caption is the heading (or the first sentence of the caption) the
  page prints for that figure, read from the rendered page, in EB Garamond;
  under the figure is the page's address. Words stay out of the top 220 px
  and the bottom 320 px.
- It refuses a clip when the caption is missing or has a dash or words a
  clip never shows, when a word in the figure falls back from its
  self-hosted face, when an image has not loaded, when the story runs past
  2.6 s, or when the last frame is not the finished figure.
- Clips are deliverables, not site files: never commit them. The encodes
  are not byte-stable across platforms; `scripts/story-clips.test.mjs`
  checks the timeline, the plan and the caption rules.

## The ring turn

The one moment on a result, by the site owner's choice (28 November 2026):
when a full birth chart finishes, the lockup's tilted ring at the foot of the
Sun card turns once from the brand's own position, Libra in front, to bring
the person's Sun sign to the front, and then rests. It is the move the share
images make still (DESIGN.md, "Brand Lockup"), made once in front of the
person it was made for.

| Part | Rule |
| --- | --- |
| Where | The Sun card of the full chart (`/birth-chart/` and its translated pages), at the card's foot, level with the sign's link. Out of the flow (`position: absolute`, a fixed 42 x 24 px), so the card is the same size with it or without it. Not on the Moon sign and rising sign tools, the positions-only view a shared chart link opens, or any other calculator. |
| Which sign | `ringFront(chart.bodies, chart.input.timeKnown)` (`src/lib/ring-front.ts`), the rule every image made for one person follows. A Sun sign the chart does not settle (no birth time, born within a day's motion of a sign change) keeps the brand's ring, and nothing moves. |
| When | After the result's own entrance (the wheel settling, the three cards arriving) has finished, read from the result's running animations and capped at 1.6 s, so the turn is the last thing to move. A new chart starts again from the brand's ring. |
| How | One turn the shorter way round, every dot travelling along the ring's ellipse, growing and brightening as it comes forward, so the zodiac order holds throughout. 420 ms for no turn plus 360 ms for a half turn, scaled by the angle (480 ms for one sign, 780 ms for Aries, half way round), eased with `cubic-bezier(.23, 1, .32, 1)`. No loop, glow or sound. |
| What changes | The circles' `cx`, `cy`, `r` and `opacity` attributes, frame by frame, in a second group that is removed at the end. The resting circles are exactly `tiltedRingDots(front)`, never touched by the turn. Nothing outside the svg moves. |
| Reduced motion | The ring is drawn already turned. |
| Read aloud | Nothing: the ring is `aria-hidden`, since the Sun sign is named in the card beside it. It shows a sign and nothing about the birth. |
| Code | `src/lib/ring-turn.ts` (the geometry, held to `TILTED_RING_DOTS` by `ring-turn.test.ts`), `src/islands/RingTurn.tsx`, fetched when a full chart starts calculating, beside the engine, so the page's first load carries none of it. |

## The dial turn

By the site owner's request (9 December 2026), the phone sign card on Today
gives its picture depth: as the page scrolls, the clock face turns under the
sign's figure, which stays still, so the figure reads as a carved piece
standing above the dial.

| Part | Rule |
| --- | --- |
| Where | The stored or chosen sign's cards on Today (up to 760px wide; each of the three reading cards and the ending card). Nowhere else: the Signs tab had it too until its phone page became the sign dial (below). |
| How | The clock face turns 3.2 degrees clockwise about the centre of the circle its band of discs lies on, so the discs travel along the band and never come nearer the figure. The turn follows the page's scroll: at rest at the top of the page, turning between 120px and 480px of scrolling, while the card comes up from the foot of the first screen, and slowing to a stop (`cubic-bezier(.333, .667, .667, 1)`). Scrolling back turns it back. It does not follow the card's place on the screen, which moves with the height of each day's text above it. The figure and its cast shadow do not move. |
| What changes | The `rotate` of the card's `::before` only, on the compositor, driven by the page's own CSS scroll timeline. No script, no layout change. |
| Reduced motion, and browsers without scroll-driven animations | The still card, the only picture they fetch. |
| Code | `src/lib/sign-card-glide.mjs` (numbers and CSS, held to the still's placement by `sign-card-glide.test.ts`); the two picture layers come from `scripts/build-sign-art.mjs`. |

## Today's cards

By the site owner's approval (10 December 2026), a phone that remembers a
sign opens Today on that sign's reading as three cards in a row and an
ending card. The row swipes by its own native scroll, snapping card by card;
no script drags it. Next and Done move it one card with the browser's smooth
scroll, and with reduced motion they jump. Nothing else on the cards moves:
the clock face turns with the page's scroll as on the sign card (The dial
turn), not card by card, and an ending ring fills in place, without motion.
Code: `src/components/TodayCards.astro`, `src/lib/today/cards.mjs`.

A wide screen lays the same three passages out as one spread beside the
sign's painting (`src/styles/today-sign-spread.css`), and a saved chart's
reading as another beside its planet's picture. Nothing in either moves by
itself. A sign just picked opens its spread where the twelve notes were, and
the page's own smooth scroll brings it into view only as far as it is out of
it; choosing another changes the words and the painting in place. In a saved
chart's reading the picture and the line under the days change in 180 ms, as
on a phone.

The ending card's "Send today's card" (owner-approved, 10 December 2026)
opens a sheet from the bottom of the screen: it rises 32px into place as it
fades in, over 280 ms (`cubic-bezier(.22, 1, .36, 1)`), with its backdrop
fading in beside it, and the day's picture fades in once it has loaded. With
reduced motion the sheet and the picture simply appear. The sheet is a modal
dialog in the top layer, so nothing on the page moves when it opens. Code:
`src/lib/today/send-card.js`.

## Today's Moon

By the site owner's request (18 December 2026), Today opens on a phone with
the Moon as it is, and the days of its month to turn under it. Since 22
December 2026 it opens the same way at every width: a wide screen has the
large Moon beside the words and the whole month in one row. On a phone a
reader with a chart of their own ends the page by holding a press until the
light has crossed the day's Moon. Apart from the light at the opening,
everything here moves because the reader moved it.

| Part | Rule |
| --- | --- |
| Where | The top of `/today/`, English, and, below 920px, the section "Light today's Moon" after the reading, for a reader with a chart. Nowhere else. |
| The opening | Once, as the page loads, the light crosses the Moon from left to right in 1.1 s, or 1.4 s for the large one (`cubic-bezier(.23, 1, .32, 1)`). The words, the days and the button are there from the first frame. |
| Turning the days on a phone | A finger anywhere on the Moon, the words or the row of days scrolls the row natively, and it snaps day by day. The Moon's light moves with that scroll, so it is never ahead of the finger or behind it. The day's words change at once, at the halfway point, in the same places: nothing below moves. |
| On a wide screen, from 920px | The row of days stands still. As the pointer runs along it, the light on the Moon and the frame round the day run after it, closing the distance by the same share in the same time (about 80 ms), and go back to the chosen day when it leaves. The day's words change at once, in the same places. A click or a key chooses a day, and only then does the reading below turn to it. |
| A tap on a day, the link to the next Moon, eclipse or season, and "Back to today" | On a phone the browser's own smooth scroll; on a wide screen the same run as after the pointer. |
| The ring of signs round the Moon | As the day changes, the line at the Moon's place runs along the ring to its new degree in 440 ms, forward for a later day and back for an earlier one, and the sign it reaches lights up as the last one dims, in 220 ms. The ring itself never turns: for a reader with a chart it opens turned to their rising sign, and their symbols stand in it without an entrance. With a saved chart, a tap on the lit sign opens "Why this?"; a tap on another turns to the day the Moon gets there. |
| The white button | On a wide screen only. Scrolls smoothly to the signs, or to the reading. |
| "Light today's Moon" | While the press is held, the light crosses the Moon and a ring grows out to its line, evenly, over 900 ms. Letting go early takes both back in 200 ms. Lit, the Moon stands still. |
| What changes | `transform` and `opacity`, and the Moon's own picture, drawn again for each place between two days. No loop, glow, bounce or sound. As the press lights the day, a phone that can gives the one short tick that the sign cards give as they come to rest; never with reduced motion. |
| Reduced motion | No light crossing at the opening, and the days and the ring change at once; the Moon follows the reader's own swipe, as the page follows a scroll. While the press is held the Moon brightens in place. |
| Read aloud | The days are tabs: the arrow keys, Page Up, Page Down, Home and End move between them. The press is a button that a key, or a screen reader's own tap, completes at once, and the count of lit Moons is said in a polite status line. |
| Code | `src/components/TodayMoon.astro` (the opening), `src/components/MoonRing.astro` and `src/lib/today/moon-ring.ts` (the ring), `src/components/LightMoon.astro` (the press, and which days are lit in both), `src/lib/today/moon-face.js` (how the Moon is drawn, fetched once the page is at rest), `moon-days.ts` (the days and their words) and `moon-light.ts` (which days are lit), each held by its own test. |

## The chart reader

By the site owner's request (18 December 2026), a phone reads a birth chart
by turning it: "Read it in plain words" opens the wheel and its cards as one
full-screen reader. Everything in it moves because the reader moved it, the
opening aside, and the page under it never moves. From 920px "Start reading"
opens the same reader laid out for a wide screen: the whole chart stands
still at the left, and its card beside it.

| Part | Rule |
| --- | --- |
| Where | The dialog that the first button of a phone's birth chart opens, and the invitation between a wide screen's chart title and its big three (`/birth-chart/`, English). A beginner's result (docs/LEVELS.md) and the homepage's sample chart also show its whole wheel in the page, already in plain words and still: a tap on a symbol opens the dialog at that card, without the opening, and closing it puts the wheel back with what was read still lit. Nothing on the page itself moves, before or after. On the homepage a row of names brings up another famous person's chart in the same frame: the new wheel fades in over 260 ms, and at once with reduced motion. |
| The opening | Once for each chart. The chart stands for 360 ms the way astrologers write it; then its symbols, places and signs turn to plain words, once round the wheel, in 1.45 s; then the wheel comes close until its first slice hangs over the first card, in 950 ms. One pass, then still. A tap anywhere goes straight to the card. Opening the reader again carries on where it was left, without this. |
| The wheel and the cards | The cards are a row that scrolls natively and snaps card by card; the wheel turns with that scroll, so it is never ahead of the finger or behind it. A symbol further away is reached by the shorter way round in 620 ms, and the cards change under it. Between a card and the whole chart the wheel moves in or out in 950 ms. |
| On a wide screen | The wheel does not turn and every symbol keeps its place; the one being read grows. A light moves from slice to slice the shorter way in 620 ms, and over a chart's own houses it takes the width of the symbol's house on the way. A line draws itself from the symbol (240 ms), then round the rim into the card (620 ms, 160 ms later), once for each card. The cards slide in their own frame beside the chart. |
| A card | Turns over when tapped, in 680 ms, changing sides when it is edge on (40% of the way), and back a fifth faster. The answer stands still from the moment it faces the reader. |
| Simple and Advanced | The words change places in 320 ms, all at once; when a card is open its line fades in over 300 ms. The same symbols stay where they are. |
| The dialog | Fades in over 180 ms, and closes at once. |
| What changes | `transform` and `opacity`, on the compositor where the browser allows it, and on a wide screen the drawing of one thin line. Symbols and words stay upright as the wheel turns. No loop, glow, bounce, sound or vibration. |
| Reduced motion | The reader opens on the first card, and everything changes in place. |
| Read aloud | Each card is a labelled group with its own buttons, the cards off screen are inert, and what a tap changed is said in one polite status line. Left and right arrow keys move between cards, and Escape goes back to the whole chart, then to the page. |
| Code | `src/lib/chart-words/reader.ts` (behaviour), `css.ts` (the sheet), `wheel.ts` (the geometry, held by `wheel.test.ts`), `wire.ts` (where things stand on a wide screen, and the line, held by `wire.test.ts`), `sheet.ts` (the dialog), opened by `src/islands/ChartReveal.tsx`, which fetches all of it when one of its buttons is pressed. |

## The sign dial

By the site owner's request (18 December 2026), the Signs tab opens on a
phone with the twelve sign paintings on one dial: a swipe or a tap turns the
row of discs, and the painting, the sign's name and the day's reading turn
with it. Since 22 December 2026 a wide screen opens on the same dial, with
one large painting and all twelve discs in a row. Everything in it moves
because the reader moved it.

| Part | Rule |
| --- | --- |
| Where | The top of `/horoscopes/`, English. Nowhere else. |
| On a wide screen, from 920px | The row stands still. The disc in use stands up out of it, larger, with its neighbours leaning after it, and that rise travels along the row to the disc that was clicked, dragged to or reached by a key, closing the distance by the same share in the same time (about 95 ms). The new painting comes up over the last one in 640 ms, once it is there to be drawn. The sign's words come in once, 9px up in 440 ms, in the same places. |
| The discs on a phone | A row that scrolls natively and snaps sign by sign. Each disc rides a shallow curve, full size in the middle, smaller and fainter outwards. |
| The painting on a phone | The next sign's painting comes up over the one before it as far as the dial has turned, so it is never ahead of the finger or behind it and never dips to black. The pictures do not move. |
| The day's topic | Rolls by one line for each sign, tied to the same turn. The sign's name, its sentence and its links change at once, at the halfway point, in the same places: the button never moves. |
| A tap, or "Back to" a sign | On a phone the browser's own smooth scroll. |
| What changes | `transform` and `opacity`. No entrance, loop, glow, bounce, sound or vibration. The first paint already stands where the script will put it. |
| Reduced motion | A tap or a click jumps. On a phone the discs, painting and topic follow the reader's own swipe, as the page follows a scroll. |
| Read aloud | The discs are tabs: the arrow keys, Home and End move between the signs, and only the chosen sign's reading is there to read. |
| Code | `src/components/HoroscopeDial.astro`, `src/lib/horoscope-dial.ts` (the curve and the row, the order of the paintings and the words, held by `horoscope-dial.test.ts`). |

## Files

- `src/styles/motion.css`: the timings (`--motion-*` custom properties) and the
  three verbs.
- `src/components/Motion.astro`: the runtime. Two small inline scripts: one
  turns motion on (`html[data-entrance="on"]`) before marked elements are parsed,
  the other reveals each one once as it scrolls into view.

## Using it on a page

```astro
---
import Motion from '../components/Motion.astro';
---
<Base ...>
  <section class="section--tight container">
    <Motion />          <!-- once, inside the first section, before anything marked -->
    <svg data-enter="draw" aria-hidden="true">
      <circle class="motion-stroke" pathLength="1" ... />
    </svg>
    <a class="tile" href="/numerology/life-path/7/" data-enter="rise">
      <span data-enter="disc" aria-hidden="true">7</span>
      <span>Life Path 7</span>
    </a>
  </section>
</Base>
```

- Put `<Motion />` inside the first `<section>` or hero wrapper, never before
  it: its script tags would stop that section being `main`'s first child,
  which changes its top padding by 20 px.

- `draw` needs `pathLength="1"` and `class="motion-stroke"` on each stroke.
  A story drives its own strokes and may set `pathLength="1"` on them, or,
  when it must not add attributes to the figure (a shared component, a
  drawing whose sitemap fingerprint must stay), set `stroke-dasharray` and
  `stroke-dashoffset` in CSS from the strokes' real lengths, computed from the
  same geometry (the birth chart wheel, the birthday dial).
- Choreograph by hand with inline `--motion-i` (step index) or
  `--motion-delay` (extra delay).
- An island that adds marks after the page loads (never a result the person
  asked for) can call `window.zodiacsMotion?.scan(root)` after rendering them.

## Guarantees

- Without `<Motion />`, without JavaScript or Intersection Observer, with
  reduced motion and when printing, everything is simply shown. The first Tab
  on a page shows every marked element at once, so keyboard readers never
  wait on an entrance. The same goes for a reader who jumps within the page:
  an address with a `#`, a link to a section on the same page, or Back to one
  shows every marked element at once, so an in-page link always lands on
  content that is there. Any `#` in the address, a share link's included, and
  any script that writes `location.hash`, turns entrances off for the rest of
  that visit. So does a page the browser scrolls by itself before the reader
  has moved it: a search result's text link (`#:~:text=`, which never reaches
  `location.hash`), or a reload or Back that restores the old position.
- Marks already above the screen are shown at once. A jump without a `#`,
  such as End or a script scrolling the page, never leaves a mark it passed
  hidden: the next scroll frame shows it.
- The runtime picks marks up while the document is still parsing, so the
  first ones do not wait for the whole page. Elements show as soon as any
  part of them is on screen (threshold 0, as with `.reveal`), so a tall block
  never sits blank while someone reads it. A story's mark is a 1px line
  across the middle of its figure, so the story starts when that middle is on
  screen. The automatic stagger stops at
  four steps (at most 280 ms).
- If the runtime throws during startup, everything is shown at once. If the
  switch runs and the runtime never starts, it switches off after 3 seconds.
- Only `opacity`, `transform` and `stroke-dashoffset` change: no layout shift.
- Never mark the LCP element: the hero heading, a hero image or poster.
  Decorative inline SVG beside the hero heading (an emblem, a seal) may
  `draw` and `disc`, since it is never the largest paint.
- On `transitionend`, the runtime marks the element `.is-done` so its own
  hover transitions run without the entrance delay. A timer also settles
  draws, whose transitions run on their strokes.
- The attribute is `data-enter`, and the page switch is
  `html[data-entrance]`. `data-motion` belongs to `/thesis/` figures and the
  chart explorer, so it is never used for this.
- A marked element inside another marked element takes its parent's step
  (it inherits `--motion-i`), so a grid staggers by card, not by part.
- `.reveal` in `src/styles/base.css` stays as it is: the small heading
  entrance on pages that already use it.

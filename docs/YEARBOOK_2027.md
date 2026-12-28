# The 2027 almanac (ZOD-429 Track A)

`/2027-yearbook/` is a personal timing calendar for 2027: each month's pace,
the turning points that land on one chart, focus days and reset days, a
question for the month, a calendar file (.ics) and a print edition. Both switches default off.
The January edition stands on its own and devices already unlocked keep all
twelve months.

| Mode | PUBLIC_YEARBOOK_CHECKOUT_ENABLED | PUBLIC_YEARBOOK_CODES_ENABLED | What visitors can do |
| --- | --- | --- | --- |
| January | Off | Off | Read January, print it and download its calendar |
| Codes only | Off | 1 | Also enter a code, follow a gift link or finish a payment already made |
| Sales | 1 | Either | Also buy a personal edition or a gift |

During sales, “Give the 2027 Almanac” under the chart chooser opens an
offer with the one-time price, the minimum age of 13 and “Continue to Stripe”.
A buyer can give a code without entering any birth details.
A reader who already has their own edition can choose “Give it as a gift”
under the chooser. A recipient opening a gift sees no purchase prompt.
The personal offer still follows January. The hero never names a price.

The island imports code entry and recovery words from
`src/lib/yearbook/copy-codes.ts`. Only a sales build adds the prices and
offers from `src/lib/yearbook/copy-checkout.ts`. The page and its structured
data follow the sales switch alone (`src/lib/yearbook/page.ts`). With
checkout off the structured data marks the page `isAccessibleForFree` and
adds no Offer of its own, as `/astrocartography/` does; the built page
carries only the zero-price Offer `SEO.astro` gives every free application.
`scripts/check-dist.mjs` fails a checkout-off build whose page or JSON-LD
says $12 or checkout, or offers any price but 0.

Owner decisions this needs before the switch-on (AGENTS.md, "Anything that
needs Dias's yes"): the $12 price and its wording, the privacy page and terms
text for Stripe as payment processor and for sales pauses (see "The privacy
page and the terms" below), the environment variables and the production
switch itself.

## What it is made of

No new astronomy. The almanac composes three calculations the site already
publishes, for one chart, on the visitor's device:

| Part | Source | Where it runs |
| --- | --- | --- |
| Month pace (0 to 10) and the year score | `src/lib/year-score/core.ts` through `src/lib/year-score/browser.ts` (`scoreBirth`, from 1 January 2027) | main thread, lazy (`src/lib/yearbook/compute.ts`) |
| Turning points (returns, slow transits, eclipse hits, retrograde loops, ingresses) | `src/lib/year-sky/scan.ts` in the existing `src/islands/YearSky.worker.ts`, phrased by `src/lib/year-sky/moments.ts` | the 2027 sky's own worker, then main thread |
| Focus and reset days | `src/lib/good-days/find.ts` (`findGoodDays`, goal `launch`, three best days and the days to avoid, on the reader's clock, with the reader's own chart) | main thread, lazy, one month at a time |
| The shared sky (eclipses, stations, ingresses) | `src/lib/year-sky/general.ts` with `src/lib/nasa-instants.ts` | build time, in the page |

`src/lib/yearbook/compose.ts` sorts all of it into a cover and twelve month
spreads on the reader's clock and phrases each month
(`src/lib/yearbook/copy.ts`). It is engine-free and pure; the composer never
receives a birth date, time, place or name.

The engine coherence ledger needs no new row: no new module imports
`astronomy-engine`, an `@zodiacs/engine` entry point or `src/lib/engine/lite`,
and none computes the sky by hand. The good day finder runs on the main
thread, as `/good-days/` runs it, because a worker build inlines every dynamic
import (`astro.config.mjs`) and would carry the tzdb history shards past the
60 KB chunk budget.

### Files

- `src/components/yearbook/AlmanacPage.astro`: the page in every language
  (`privateSurface`, `clientUi`), the static "twelve chapters" of the shared sky,
  the method cards and the questions, with its switched words from
  `src/lib/yearbook/page.ts`. `src/pages/2027-yearbook/index.astro` and
  `src/pages/{es,pt,fr,it}/2027-yearbook/index.astro` each only name their
  language, and the English one its share card (see "Languages" below).
- `src/islands/Yearbook2027.tsx`: chooser, almanac (`AlmanacBook`) and tools
  in every build. Print and the calendar file wait, disabled and saying why,
  until every open month has its days (`AlmanacExports`, `printAlmanac`), so
  neither holds part of the year. A month's "Reading confidence" sits in the
  summary of "The sky behind" that month, beside the reading's basis, not
  beside its pace. The hero's button (`data-yearbook-start`) jumps to the
  chooser without a script; once the island runs, the same click opens the
  birth details, or brings a saved chart's Open button forward.
- `src/islands/Yearbook2027Checkout.tsx` supplies `CodeBox`, `UnlockPanel`
  and `GiftCard` where codes work. Only a sales build includes `DirectGift`
  and the personal `AlmanacOffer` after January.
- `src/lib/yearbook/keep-chart.ts`: with checkout on, the opt-in save of a
  typed chart and the note of which saved chart to open after paying.
- `src/components/yearbook/AlmanacEmblem.tsx`: the inline SVG mark (horizon,
  meridian, ecliptic at 23.44°, twelve month marks in the season sign hues;
  each mark grows with the month's pace and the horizon leans with the year),
  kept for the share card's generator. The page's own instruments are in
  "What it looks like" below.
- `src/lib/yearbook/`: `edition.ts`, `copy.ts`, `copy-checkout.ts`, `page.ts`,
  `guards.ts`, `compose.ts`, `compute.ts`, `calendar.ts`, `unlock.ts`,
  `checkout-client.ts`, `checkout-api.ts`, `keep-chart.ts`, `gift-card.ts`, `qr.ts`,
  `sky-marks.ts`, `specimen.ts`, `share.ts`, `emblem.ts`, `cover-card.ts`,
  the languages (`copy-es.ts`, `copy-pt.ts`, `copy-fr.ts`, `copy-it.ts`,
  `copy-de.ts`, `day-words.ts`, `plate-words.ts`, `specimen-locales.json`)
  and their tests (`yearbook.test.ts`, `checkout-api.test.ts`, `qr.test.ts`,
  `sky-marks.test.ts`, `specimen.test.ts`, `share.test.ts`,
  `cover-card.test.ts`, `day-words.test.ts`, `locales.test.ts`). `yearbook.test.ts` renders the island built both ways
  (`vi.stubEnv`) and holds each build's page words, questions and structured
  data; it also bundles the island with esbuild, the switch off, and fails on
  any `$12`, "checkout", "stripe" or "In the full almanac" in it.
- `src/styles/yearbook.css`: the page, the chooser, the almanac's text, the
  offer, the gift card and the print edition; `src/styles/yearbook-plate.css`:
  the instruments and their motion.
- The share card `public/assets/og/yearbook/v2/2027.jpg` (`OG_EN.yearbook` in
  `src/strings/seo.en.mjs`, drawn by `npm run data:og -- --only-yearbook-card`,
  checked by `scripts/verify-og-cards.mjs`, `src/lib/og-art-cards.test.ts`
  and `src/strings/seo.test.ts`). `v1/2027.jpg` stays published, unchanged,
  for links already shared.
- `src/pages/privacy/index.astro` and `src/pages/terms/index.astro`: the
  payment wording, behind the same switch, with `scripts/legal-pages-copy.test.mjs`;
  and on the privacy page, in every build, one paragraph on the almanac's
  January edition and its calendar file.
- `api/compatibility.ts` and `vercel.json`: the two API rewrites, and the
  cover card's three share rewrites (below).
- Quiet links: the English "More on 2027" list on `/your-2027-sky/`
  (`src/lib/year-sky/copy.ts`) and a short section on `/year-score/`
  (`almanacYearScoreSection`), which names January alone while checkout is off.
- `src/pages/sitemap.xml.ts` (the page and both pages that link to it,
  2026-12-08, ZOD-461 on 2026-12-10, the cover update on 2026-12-17 and the
  page's redesign on 2026-12-18, the terms 2026-12-07; the privacy page
  2026-12-07 and 2026-12-08), `scripts/check-dist.mjs` (sitemap total 1541,
  and the checkout-off guard on the built page),
  `api/_assistant/context.ts` (regenerated from the checkout-off description),
  `docs/claims/ledger.json` (claims `priv.yearbook-2027` and
  `priv.yearbook-2027-payment`, and their sentences).

## Languages (ZOD-537)

The almanac speaks six languages. English is the page everyone has had; four
are translated pages; German is staged.

| Language | Words | Page | State |
| --- | --- | --- | --- |
| English | `copy.ts` (`ALMANAC_WORDS`) | `/2027-yearbook/` | live, unchanged |
| Spanish | `copy-es.ts` | `/es/2027-yearbook/` | built, held back from search |
| Portuguese (Brazil) | `copy-pt.ts` | `/pt/2027-yearbook/` | built, held back from search |
| French | `copy-fr.ts` | `/fr/2027-yearbook/` | built, held back from search |
| Italian | `copy-it.ts` | `/it/2027-yearbook/` | built, held back from search |
| German | `copy-de.ts` | none | staged: words and tests only |

**How a language is added.** `ALMANAC_WORDS` in `copy.ts` is the shape
(`AlmanacWords`): every sentence, list, date format and sentence builder the
almanac uses. A language is one module that fills that shape and registers
itself (`defineAlmanacWords`); `almanacWords(locale)` hands it out and throws
for a language whose module was never loaded. `copy.ts` imports nothing at run
time, so the server's share function still loads it as it is. Language is a
parameter of everything that writes words: `composeAlmanac({ locale })`,
`almanacPage(switchOn, locale)`, `almanacCalendar` (from `edition.locale`),
`prepareYearbookCoverCard(cover, marks, locale)`, `composeSpecimen(clock,
slug, locale)` and `minorGuard(text, locale)`. Each defaults to English, and
English's results are the ones it gave before.

**Where the words come from.** Sign and planet names, the reading confidence
label and its note, the missing birth time line and the forecast line are
Your 2027 sky's own in each language (`src/lib/year-sky/copy-{es,pt,fr,it}.ts`),
so the two pages and their calendar files agree. The good day finder writes
English only, so `day-words.ts` reads each of its sentences into parts (the
Moon's sign and hours, an aspect, an eclipse, a retrograde) and each language
says the parts again from its own templates (`days` in its words). A sentence
the phrasebook cannot read becomes one plain line in that language, never the
finder's English; `day-words.test.ts` runs every day of 2027 through it for
two charts and fails on any sentence left unread. A reader under 18 gets each
language's own softened wording (`minorRules`).

**French punctuation.** The French words follow the site's rule for French
(`scripts/lib/french-typography.mjs`): a narrow no-break space, written
`\u202F` in `copy-fr.ts`, before `:` `;` `?` `!` and inside `« »`, so a mark
never starts a line of its own on a phone or in the print edition's columns.
`locales.test.ts` runs the site's own checker over them. The sentences the
almanac repeats from Your 2027 sky keep that page's spacing, which is a plain
space today; changing it there is a change to that page.

**What stays on the English page.** The three lines under "Where the dates
come from" are written in `src/pages/2027-yearbook/index.astro` itself (the
template's `method-more` slot), because the claims ledger
(`docs/claims/ledger.json`) lists two of them in that file; English's
`methodMore` is empty. A translated page's three lines come from its words,
and they say the shared sky's times are the ones the site's event pages
print without naming NASA JPL Horizons: that sentence is claim wording,
listed in the ledger for the English page only. Naming the source in a
translation means adding its sentence to the ledger under
`acc.event-times-nasa`, which needs Dias's yes. English also keeps no copy of
the share panel's words (`shareCard` is `null`): its page draws the site's
own panel, which says them itself.

**In the browser.** The island is one component. `Yearbook2027{Es,Pt,Fr,It}.tsx`
each import their language's words and re-export it, so a page ships only its
own language. Each view is handed its words as a prop (`words`), or reads them
from its edition's language (`almanacWords(edition.locale)`). None uses a
Preact context: a context would add Preact's context code to the two script
files every page of the site shares, and the almanac changes no page but its
own (`locales.test.ts` holds this). The English page keeps
the site's share panel (`StoryCardShare`); a translated page draws the same
panel from its own words (`CoverShare.tsx`) and links to its own address, with
no result link, because the share function's pages are English. The cover's sign
discs (17 December) take their labels and sign names from the same words
(`coverPlacements`, `signName`), and the story card drawn on the device takes
its two captions from them (`coverEclipses`, `ribbonKey.mercury`). The
server's preview pictures stay English.

**The redesigned page (21 December).** The Cosmic Void layout of the page is
the one template's, so every language wears it. Its words are in each
language's file like the rest: the example January's three groups
(`specimenFocus`, `specimenReset`, `specimenTurn`), the key under a month's
strip (`stripKey`), January's card among the chapters (`chapterJanuary`,
`chapterOpen`), the chapters' short dates (`shortDay`), each crest's season
(`season`) and the three method cards (`methodLede`, `methodSteps`). A method
card names the page its calculation comes from, linked while that page is
live; on a translated page a link to a page that language does not have yet
goes to the English one and says so.

**The checkout and the code panel are English only.** `ALMANAC_OFFER_LOCALES`
is `['en']` (`edition.ts`). `almanacPage` ignores the checkout switch for
every other language and the island reads both switches
(`PUBLIC_YEARBOOK_CHECKOUT_ENABLED` and `PUBLIC_YEARBOOK_CODES_ENABLED`) only
for English, so a translated page is the January edition in all three modes:
no price, offer, gift action, code box, gift card or locked month in its page,
questions, structured data or calendar file. A gift or reopen link is the
English page's address, so codes are entered there; a device that already
holds an unlock reads all twelve months on a translated page too. Translating
the checkout or the code panel means new price and payment wording, which
needs Dias's yes.
`locales.test.ts` holds each language to this, in its own words for price,
payment, purchase and unlock. `scripts/check-dist.mjs` reads the English page
only, so the same file reads the four built pages when a build is there (CI
builds before it runs the tests) and holds them to that script's rule: no
`$12` and no "checkout" in the page or its structured data, no price but the
zero one `SEO.astro` gives every free application, nothing of the offer drawn,
and the page still `noindex`. To run it by hand:

```bash
npm run build && npx vitest run src/lib/yearbook/locales.test.ts -t "built translated pages"
```

**Held back from search (release step, needs Dias's yes).** The four pages
are built and reachable by their address, but each is `noindex`, canonical to
itself, absent from the sitemap, and not offered by the language switch or as
an alternate of the English page. Releasing them means, in one change:

1. Add `/2027-yearbook/` to the routes each language has
   (`availableLocalesForPath`, `src/lib/i18n/index.ts`), which gives the
   language switch and the `hreflang` alternates.
2. Remove `noindex={!english}` from `AlmanacPage.astro`.
3. Add the four addresses to `src/pages/sitemap.xml.ts` and raise the totals
   in `scripts/check-dist.mjs`; extend its checkout-off guard to the four pages,
   and change the `noindex` line of the built-pages test in `locales.test.ts`.
4. Rerun `npx vite-node --script scripts/build-ai-local-pages.ts`, so the
   assistant's cards may link to them.
5. Give each page a share card in its language (the English card is used
   until then, and only the English page names one).

Links from a translated page to a tool that is English only (the Year Ahead
Score, the good day finder) carry `hreflang="en"` and the site's own cue,
"(for now in English)" in that language, as
`scripts/check-i18n-english-links.mjs` requires.

**German is staged.** `copy-de.ts` follows the German deck (`docs/i18n/staging/de/`,
which arrives with the German foundation and is not on `main` yet): `du`, weak nouns
in the sign phrases ("im Löwen", "im Schützen"), "Sternzeichen Krebs /
Jungfrau / Waage" where the bare name would read as the animal, the virgin or
the scales, no dashes, and none of the banned word families, denials
included. It has no page, no island and no route, and `core.ts` is untouched.
Before it gets one: Your 2027 sky needs German words (until then the staged
edition's shared sky and transit titles arrive in English, which is why
`minorRulesAlsoEnglish` is on for German), the site needs its German locale,
and the label "Deutungssicherheit NN %" is a proposal that needs Dias's yes,
as any wording of reading confidence does.

**The example January.** A translated page's first screen shows the same
example chart's January in its own language, from
`src/lib/yearbook/specimen-locales.json`. It is the composer's output, held
byte for byte by `locales.test.ts`; after a change to a language's words or
to the finder, rewrite it with:

```bash
UPDATE_YEARBOOK_SPECIMENS=1 npx vitest run src/lib/yearbook/locales.test.ts
```

**Scope allowance.** The four new pages sit in the frozen locale trees, so
this change carries `.github/phase1-scope-allowance.json`, naming exactly
those four files against the commit it was branched from.

## What it looks like

"The Observatory Folio" (design approved 2026-12-08): the almanac is an
instrument and a book at once. Every graphic is drawn from one geometry, the
horizon, the meridian, the ecliptic at 23.44° and the twelve seasons round a
ring with January at twelve o'clock, in the Cosmic Void palette with the
twelve sign hues as the only colour. The instruments use canvas and inline
SVG drawn from the page's own data. The printed plate stays sharp at any scale.

On 17 December 2026 Dias approved a midnight sky gradient on the cover
folio and the shared images. Since 18 December it belongs to the portrait
cover a reader shares (`cover-card.ts`) and its preview frame alone.

On 18 December 2026 the page was made more consumer friendly and brought
onto the site's own system: `tokens.css` surfaces, ink and hairlines, the
kit's buttons and pills, and the twelve sign hues as the only colour. Panels
sit on `--void-1` behind `--hair-2`, cards on the kit's faint fill, inputs on
`--void-0`. No starfield, coloured wash, glow or drop shadow lights the page,
and `yearbook.test.ts` fails on any other colour in either stylesheet's screen
rules, the preview frame aside. The one place to change a colour is a token.

The on-screen cover keeps "Your 2027", the settled signs with their discs,
the plate, and the score centred under it. The original signs sentence stays
in the reading order and on paper; the discs stay off paper.

Instrument Sans sets everything a reader uses, with JetBrains Mono only for
the strip's and the ribbon's numbers. The hero holds three things in order:
the words with one button, the turning plate, and an example January that
names its focus days, reset days and turning point. A month opens on one
panel that says it at a glance. The twelve chapters are a gallery in which
January is drawn larger and opens the chooser. The method is three short
cards. The print edition did not change: its block in both stylesheets
resets every size and surface the screen gives them, so a change to a screen
rule needs a look at the printed almanac too.

| Instrument | Where | File |
| --- | --- | --- |
| The Meridian Plate: stars, an engraved bezel, the seasons, Jupiter, Saturn and Uranus on their true 2027 paths, Neptune and Pluto still, the five eclipses and Mercury's three retrogrades, and a year cursor that turns once in 90 s, each eclipse glinting as it passes. Pointing at a season or using its twelve month links shows that month's shared dates and goes to its page or chapter | Hero | `src/components/yearbook/MeridianPlate.tsx`, `scenes/meridian-plate.ts` |
| The example January: one true January 2027 for an example chart, marked "An example", with its strip and its focus days, reset days and turning point each on a plain line | Hero | `src/components/yearbook/SpecimenFolio.astro` |
| The cover plate, under the signs on screen and above the title on paper (the horizon leaning with the year, every month's ray grown with its pace, in either edition) | The almanac's first page | `src/components/yearbook/CoverPlate.tsx`, `AlmanacEmblemPrint.tsx` |
| The cadence ribbon: pace by month for all twelve months as one line over the ordinary month, washed in each season's hue, with the eclipses above, Mercury's retrogrades below and a bar under each month in its character's ink (solid for focus, a hairline for even, dotted for reset, as its key draws them); a two-line readout over it names one month at a time | "Pace by month" | `src/components/yearbook/CadenceRibbon.tsx` |
| Each month's crest (its season's sign picture, a plain disc on paper, and a hairline in its hue to the season's name, nothing behind the name), its pace as a short bar with a notch at 5, and its rhythm strip (focus days as filled discs, reset days as rings, a planet over each turning point, its numbers set in CSS pixels so they read on a phone) with a key to the marks; the focus and reset lists wear the same discs and rings, and a track under each turning point shows the window it spans | Each month's page; the crest on each chapter | `ChapterCrest.tsx`, `PaceMeter.tsx`, `RhythmStrip.tsx`, `TurnTrack` in the island |

The shared sky on the instruments comes from `src/lib/yearbook/sky-marks.ts`:
each eclipse (from `eclipses.json`) and each retrograde loop (from the page's
NASA-refined table) by its month and how far through it, and the slow
planets' paths read from the engine at build time. Every edition holds all
twelve paces (the Year Ahead Score works them out on the device, and
/year-score/ shows them free), so the cover, the ribbon and the cover card
draw the year's whole shape; a month's spread (turning points, days and
question) stays with the months that are open, and choosing a closed month
on the ribbon goes to its chapter. The chapters carry a short key to their
marks (solar eclipse, lunar eclipse, Mercury retrograde).

The page reads first. On a phone the hero stacks the words and the button,
the example January, then the plate. The almanac runs: the cover with its
shortcuts ("Share cover", and with the year open "Add to calendar" and
"Print / PDF"), the year in brief and all year long, pace by month, the open
month spreads, then (checkout on, year closed) the reader's February and the
offer, then the calendar and print tools (the cover line behind a closed
"Add a gift line to the printed cover (optional)") and the cover card to
share. The floating Guide button stays off the page's screens up to 900px.
A focus day prints no "A good day for it" (only the finder's caution, "A
mixed day", when it has one); the cover sums up its tier in the almanac's
own words (`ALMANAC_WORDS.coverTier`) with "Scored from 0 to 10, where 5 is
an ordinary year."

The example folio's words are the composer's own: `src/lib/yearbook/specimen.ts`
runs the island's steps for a published People chart (birth time unknown,
cast for noon at the birthplace, as the island casts a date alone), on the
browser's ephemeris and the UTC clock, and
`node scripts/build-yearbook-specimen.mjs` commits the answer as
`src/data/yearbook-specimen.json` (`--check` fails when the composer's
answer moves; `src/lib/yearbook/specimen.test.ts` makes the same comparison
in CI). The folio and the file never name the person and hold no birth date,
time or place. Rerun the script whenever the composer, the copy or the
engine's answer changes.

Motion (transform, opacity and stroke-dashoffset only; on screen and without
a reduced-motion preference; never the entrance runtime's marks, since the
almanac is a result): the plate turns while it is on screen and the tab is
visible, and draws one still frame under reduced motion; the cover arrives
in five beats inside 700 ms ("locking your 2027 sky": the rule draws, the
horizon leans, the rays settle, the words arrive, a band of light crosses
once); each month's crest, strip and tracks settle as the month arrives; the
ribbon tells its story once as it comes into view, ending by 2.5 s
(`docs/MOTION.md`, "Stories"); and the gift card's light crosses its double
rule every 8 s, the one loop, which reduced motion turns off. These extend
the 200 ms arrival a result otherwise keeps, by the approved design.

Print: the cover centred in a double rule with its plate in one ink at 60 mm;
each month on its own page with a running head, its crest and its strip in
the season's deeper ink; the ribbon's line in ink without its wash; and the
gift card alone in its double rule with the brand lockup at its foot.

The print edition is set as a dossier (ZOD-537, the last part of the print
block in `src/styles/yearbook.css`): type in points, not screen pixels (the
cover as a title page, a month's takeaway at 12.5 pt, its notes at 9 pt);
lines the width of the sheet; the focus and reset days side by side; turning
points as ruled entries instead of cards; "The sky behind the month" as the
page's footnote; the year in brief as a contents page, each line ruled to its
date; the rest of the year in two columns with no month split; a page number
at the foot of every page but the cover (page margin boxes; a browser without
them prints the same pages unnumbered); and a colophon under the last rule
naming the edition and the page's address in its language. Words break by the
page's own language (`hyphens: auto` with each page's `lang`), never inside a
heading.

## The shareable cover card

Under the tools, "Share your 2027 cover" (`AlmanacShare` in the island, on
the site's `StoryCardShare`) gives every reader a cover to post or send on
1 January, with no name, cover line or birth detail on it or in its link:

- The story image, 1080 × 1920, is drawn on the reader's device only when
  they ask for it (`src/lib/yearbook/cover-card.ts`, loaded on the click, so
  the page's first load carries none of it). The borderless sky holds
  "The 2027 almanac", "My 2027", a row of sign discs, a 600 px plate, the
  year score centred by its ink, and its tier in the Sun sign's hue.
  The first disc loads all twelve pictures together. An unsettled Sun
  leaves the row out, uses Cancer's hue for the light and keeps the
  brand's usual ring. The cadence marks each month's pace in the season
  hue, with eclipses above and Mercury retrogrades below. The reading's
  basis follows the month initials. The lockup signs the card alone.
  The file is `zodiacs-2027-almanac-cover.png` for everyone.
  The 270 × 480 preview scales down on small screens. The waiting plate
  sits at the finished plate's centre. The status line reserves room for
  the link if the clipboard is unavailable.
- The link, `/share/2027-almanac/` (`src/lib/yearbook/share.ts`), carries
  `s` the Sun sign, `m` the Moon sign only when the chart settles it, `r` the
  rising sign only with the Moon (the big three's rule), `v` the year score as
  the cover prints it, `p` each pace the edition holds as a whole number
  from 0 to 10: all twelve, comma separated, in either edition (links made
  before ZOD-461 may carry January's alone, `p=7`, which still reads), and
  `c` the reading's confidence as the cover's basis prints it: `55` for a
  birth date, `70` with a birth time and place (`DAY_CONFIDENCES`,
  `src/ai-tools/reading-confidence.ts`). A rising sign takes a birth time and
  place, so `r` comes only with `c=70`. The page and both pictures print it
  as "Reading confidence NN%" beside the reading's basis, never beside the
  score or the tier (docs/positioning/site.md). A listed `ref` word is read
  and never passed on. Any other key, a repeated key, a missing `c` or a
  value off its pattern is not a cover: the page sends the browser to its
  clean address, or to its plain page, and the picture answers 400. A chart
  that does not settle its Sun sign still gets the card; its link is then
  the almanac's own page.
- The page and its two pictures are `yearbook-cover-link`,
  `yearbook-cover-image` and `yearbook-cover-story` in
  `src/server/result-preview.ts`, reached through `api/compatibility.ts` by
  three rewrites, so no function is added. The page's closing note is the
  reading's basis with its "Reading confidence NN%", and it explains what
  reading confidence means, as the horoscope and compatibility share pages
  do; the picture's alt text ends on the same basis, "Slow planets across
  2027. Reading confidence NN%." The preview picture, `/api/og/almanac-cover`,
  is a 1200 × 630 PNG drawn from the link and the committed eclipse and
  retrograde tables alone. The plate sits on the left. On the right are
  "The 2027 almanac", "My 2027", the signs, score, tier and cadence, then
  "Slow planets across 2027 · Reading confidence NN%" over the lockup turned to
  the Sun sign. It has no launch switch, since the page is live in every
  build, and neither the card, the page nor the pictures say anything about
  a price or the checkout. A query that is not a cover opens the plain page
  with the almanac page's own card, which offers no story picture.
- The share page also offers "Save the picture for your story", as the
  big three's and the personal day's share pages do, so the people a link
  reaches can post the cover too: `/api/og/almanac-cover-story`, from the
  cover's own query (a `ref` word is never carried on), saved as
  `zodiacs-2027-almanac-cover.png`, the device card's name. It is the
  device card drawn on the server, a 1080 × 1920 PNG from the link and the
  same tables. `src/lib/yearbook/cover-layout.ts` gives both renderers
  the baselines, sign placements, plate geometry from `emblem.ts` and
  cadence. The plate sits at (268, 584) at 544 px, the basis at 1646 px and the
  lockup at 1796 px. Reading words and data stay between 250 and 1700 px,
  with the brand lockup anchored lower at the foot.
  The server uses local sign discs and Noto Sans for data, with vector
  lighting and sparks. Only the device adds the seeded stars and film
  grain. Both picture routes return 405 for methods other than GET,
  400 for an invalid query and 503 if the tables or the renderer fail.
- The print edition leaves the card out (`src/styles/yearbook.css`).

## Privacy

- The chart comes from a chart saved in this browser (the single explicit
  "self" chart by default, read through `useProfile`, which never writes) or
  birth details typed into the existing `SharingBirthForm`. Birth details stay
  in the island's memory for the reading and are dropped when it is cleared.
  With checkout on, the offer shows typed readers one unticked choice above
  "Unlock for myself", "Save this chart so your full year opens automatically
  when you return"; only when it is ticked, and only on that button, is the
  chart saved through the site's own saved charts (`saveChart`), as any "Save
  this chart" on the site does. Nothing typed is stored otherwise.
- Before paying for yourself from a saved chart (or one just saved on
  request), the page notes that chart's id, and nothing else, in this tab's
  session storage (`zodiacs.almanac-2027.return`). Each "Unlock for myself"
  replaces the note, or clears it when there is no chart to note (unticked,
  or a save the browser or the account's access check refused, such as a full
  list of saved charts), so a note from an earlier visit to the payment page
  never opens another chart; paying goes ahead either way. Once the payment
  is confirmed, the note waits, unread, until this tab may read its saved
  charts: with account sync on, every page load starts with them locked until
  the account's access check decides, which can be after the payment is
  confirmed. When access is granted (`zodiacs:profile-access`), the page
  reads the note once, removes it and opens that chart with all twelve
  months; when the check settles without access, the note is removed and
  nothing opens. If the reader opens, picks or starts typing a chart of their
  own first, the note is removed and nothing opens over their choice
  (`openReturnChart` in `src/lib/yearbook/keep-chart.ts`).
- After a payment or a code, the code is shown to keep, with Copy code and
  "Email code to myself": a `mailto:` with no address whose subject and body
  hold only the code and its reopen link (`#gift=<code>`, either kind of
  code; `reopenUrl`, `codeEmailHref`).
- A birth date under 13, or still to come, is refused before anything loads
  (`src/lib/birth-date-policy.ts`); the good day finder refuses it again. A
  birth date under 18 gets no romantic wording (`src/lib/reading-guards.ts`).
- No request, link, file name or calendar entry carries a birth detail. The
  calendar file holds dates, plain readings, "Reading confidence NN%" labels,
  a reminder the day before on each focus day, reset day and turning point
  (none on the month notes on the 1st, as the page's note says) and one link
  (`https://zodiacs.org/2027-yearbook/`); every UID is a hash of
  what its event shows; the file names are the same for everyone
  (`zodiacs-2027-almanac-january.ics`, `zodiacs-2027-almanac.ics`). The print
  edition shows the reading, the signs it settles and an optional cover line
  the reader types; it never prints a birth date, time, place or the saved
  chart's name.
- The page is a `privateSurface`: no analytics script loads there. The
  checkout client calls `year_pack_unlocked` (kind) on an unlock, which is a
  no-op on this page and counts only if a future page that loads analytics
  uses the same client.
- The checkout sends only `{ kind }`; the verify call sends only
  `{ sessionId }` or `{ giftCode }`. Stripe Checkout itself collects the
  buyer's email and card on stripe.com; the site receives neither.
- The gift card's QR code holds one of two addresses and nothing else
  (`src/lib/yearbook/gift-card.ts`, `giftCardUrl`): the page with a real gift
  code after `#gift=` in the fragment, which browsers never send to a server,
  or the page's `#redeem` on the sample card. The For, From and note lines
  are printed on the paper only: never stored, sent or put in the code.
- A `#gift=` fragment (a scanned card, a sent gift or a reopen link, with a
  gift's code or a buyer's own) leaves the address as the page opens
  (`takeGiftHash`, `history.replaceState`), in every build, so the code is kept
  neither in the address bar nor in history. With either switch on, the page
  checks the code by itself, shows no price, offer or buy button while it
  does, greets the reader in the chooser ("Your 2027 almanac gift is open"),
  which the panel under it then does not repeat, and opens the birth details;
  a code that opens nothing fills the code box. With both switches off the page makes no request.
- An unlock a code opened here (from a link, a scanned card or the code box)
  is kept marked `redeemed`, on this device only; one a payment made here
  opened is not. Only an unmarked gift is the buyer's to send, so a gift's
  recipient never sees "Send the gift" or "Your code and gift card", after a
  reload too; an unlock kept before the mark existed reads as before.
- The calendar file and the print edition carry no birth detail, but their
  dates come from the chart, so whoever has them may be able to work out the
  birthday; the privacy page says so in every build (dated 8 December 2026).
- The cover card and its link carry the signs the chart settles, the year
  score and the paces as whole numbers, which the reader chooses to post;
  never a date, a time, a place, a name or the cover line. The share page
  has no script and is kept out of search, as every share page is.

## The unlock

- `POST /api/yearbook/checkout` and `POST /api/yearbook/verify` are rewritten
  to `api/compatibility.ts` (`__zodiacs_yearbook=checkout|verify`), so the
  twelve-function count is unchanged (`tests/api/runtime-imports.test.ts`).
- The same flags apply at build time for the page and at runtime for the
  handler. Only the exact string `1` enables a switch. Disabled actions
  return 404 before reading the request body.
- Code verification requires only the original `YEARBOOK_UNLOCK_SECRET`
  (at least 32 characters). A payment return also needs `STRIPE_SECRET_KEY`.
  Only new purchases read `YEARBOOK_PRICE_CENTS` (1200 when unset).
  A missing or invalid required setting gives a generic 503.
- Requests must be POST, `application/json`, 256 bytes at most, with an
  `Origin` naming the host serving the request (zodiacs.org, www, a Vercel
  deployment, or localhost outside production), https in production, and no
  `Sec-Fetch-Site` other than `same-origin`. Unknown keys are refused.
- `checkout` creates a Stripe Checkout Session over the REST API with native
  `fetch`: mode `payment`, one line item in USD, the metadata
  `product=almanac-2027`, `edition=2027`, `kind=self|gift`, `success_url`
  `/2027-yearbook/?session_id={CHECKOUT_SESSION_ID}#unlock` and `cancel_url`
  `/2027-yearbook/#unlock`. It answers `{ url }` and only ever a
  `checkout.stripe.com` address.
- `verify` with a session id reads the session from Stripe and unlocks only a
  `paid`, `complete` session carrying this product's metadata. With a code it
  checks the code's signature. It answers
  `{ unlocked: true, kind, edition: 2027, token, giftCode }`.
- Back from Stripe, the page asks `verify` with the session id and takes
  `?session_id=` out of the address (keeping `#unlock`) only once the answer
  is final: an unlock, or a 400, 402 or 403 refusal, which tells a payer to
  email admin@zodiacs.org with the day they paid and their checkout email, as
  the terms do. While the answer cannot be had (offline, 429, 5xx, an answer
  the device cannot read) the id stays in the address, so a reload asks
  again, and the page offers Try again (`confirmReturnedSession` in
  `src/lib/yearbook/checkout-client.ts`). No element answers to `#unlock`, so
  the page opens at its top while the panel under the chooser fills in below
  the first screen, then scrolls to it. A payment for yourself from a chart
  saved here opens that chart with all twelve months by itself, once this tab
  may read its saved charts, and never over a chart the reader chose while
  the payment was being confirmed (see "Privacy" above); a gift's
  buyer is led with "Send the gift" (the phone's share sheet, else the
  `#gift=` link copied, with words that name no one and no price) and "Print
  or save gift card", the almanac itself a quiet link.
- `token` is an HMAC-SHA256 signed pass (`base64url(payload).base64url(mac)`,
  payload edition, kind and day issued) that the device keeps under
  `zodiacs.almanac-2027.v1`. `giftCode` (`Z27S-…` for yourself, `Z27G-…` for a
  gift) is 80 bits of Crockford base32: a 24-bit nonce from the session id and
  a 56-bit HMAC tag. The same session always gives the same code; a code opens
  the almanac on any device, for whoever has it. Buying a gift keeps the
  personal recovery code alongside every gift bought here in the same device
  record. The `giftCodes` list includes earlier single-code purchases and
  ignores repeated payment returns. A redeemed gift is never added to it.
  Each code has its own copy and email actions. Each purchased gift also has
  its own send and print actions. Only the selected gift code goes on the card
  and in the gift link. Switching cards clears the previous card's optional lines.
- There is no database. Codes and passes are checked by signature alone, so a
  code is not single-use, and a pass cannot be revoked except by rotating
  `YEARBOOK_UNLOCK_SECRET` (which invalidates every code and pass issued).
- The reading is computed on the device, so the unlock is a gate on the
  device: the island checks the stored pass's shape and edition; only the
  server can check its signature (`verifyUnlockToken`). The free tools that
  feed the almanac stay free on their own pages.

## The gift card

- In the offer, "Preview the gift card" opens the card, inside the offer,
  with the sample code `Z27G-SAMPLE-2027`, which is not a code's shape and
  opens nothing, marked as a sample on screen and on paper, and a QR code to
  the page's `#redeem` (which opens the code box). Once a gift bought on this
  device is unlocked here, "Print or save gift card" opens the same card
  under the chooser with the real `Z27G-` code and a QR code to
  `#gift=<code>`, which opens the 2027 almanac directly when scanned.
- The QR code comes from `src/lib/yearbook/qr.ts`, loaded when the card opens:
  an ISO/IEC 18004 encoder (byte mode, level M, Reed-Solomon, all eight masks
  with the penalty rules, the four-module quiet zone, one SVG path), tested
  against the standard's published vectors and read back by an independent
  reader in `qr.test.ts`.
- "Print gift card" sets `data-yb-print="gift-card"` on the root, prints, and
  clears it on `afterprint` (or at the next touch or key press where a browser
  never says printing ended). With it, `@media print` shows the card alone,
  on one page, in dark ink on white; without it, printing leaves the card
  out and the almanac prints as before.

## The privacy page and the terms

Both pages carry the payment and code disclosures when either public switch
is `1` at build time. Both are dated 16 December 2026. Only a sales build
shows the price. During a pause the pages explain that existing codes still
work. The privacy page describes how codes are verified and kept on the
device. The terms keep the refund instructions available.
The privacy page says Stripe processes the $12 payment on its own checkout
page and handles the card and the receipt email under its own policy; that
the server opens the checkout with nothing about the visitor, uses only the
payment's status and the almanac it was for, answers with a signed unlock
reference and a code, and stores no record of the payment; that the return
address carries a checkout reference, which the host's request logs record
like any address and the page removes at once; and that no birth detail
reaches the server or Stripe. The terms set out the one-time payment, the
gift code, digital delivery and refunds by email to admin@zodiacs.org, and
their limitation of liability no longer calls the whole service free.
`scripts/legal-pages-copy.test.mjs` checks all three modes on both pages.

## Switch-on (needs Dias's yes)

1. Decide the price and the wording, and approve the privacy page and terms
   text for Stripe as payment processor and refunds, already in place behind
   the switch (re-date both pages, with their date pins and ledger records,
   if the wording changes).
2. In the Stripe dashboard (test mode first): no product setup is needed,
   since sessions carry their own `price_data`. Optional: a webhook is not
   used.
3. In the Vercel project, for **Preview** first: set
   `PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1`, `STRIPE_SECRET_KEY=sk_test_…` and
   `YEARBOOK_UNLOCK_SECRET` (`openssl rand -base64 48`). Redeploy, because the
   public flag is read at build time too.
4. On the preview: open January from a saved chart, read the February bridge
   and the offer after it, press "Unlock for myself", pay with Stripe's test
   card `4242 4242 4242 4242`, and check that the page returns with the
   session id, removes it from the address, unlocks, shows a `Z27S-` code with
   Copy code and Email code to myself, opens the saved chart by itself and
   fills the eleven months in order, with Print and the calendar file
   disabled until the twelfth is in. Repeat from typed details with the save
   choice ticked (the chart opens by itself) and unticked (nothing is saved;
   the chooser asks again). Cut the network before the return once:
   the id must stay in the address and Try again must confirm it once the
   network is back. Repeat with "Give it as a gift": the page leads with
   "Send the gift" and "Print or save gift card"; open the sent `#gift=` link
   in a private window and check that it opens by itself with no price shown.
   Check that a tampered code is refused (it fills the code box) and that the
   calendar file for the full year imports.
5. Optional: a Vercel Firewall rate-limit rule on `/api/yearbook/` (the
   handler does not count requests itself; codes are 56-bit signatures).
6. For **Production**, only with Dias's yes: the same three variables with a
   live key, then the post-merge check of the live site.

With owner approval, pause new sales by unsetting
`PUBLIC_YEARBOOK_CHECKOUT_ENABLED`, setting `PUBLIC_YEARBOOK_CODES_ENABLED`
to `1` and redeploying. Keep the original signing secret for existing codes
and the Stripe key for payment returns. Check a personal code and a gift
link on a fresh device. Confirm that earlier payments can still finish and
that every gift bought on this device can still be copied, shared and printed.
Check `/privacy/#almanac-payments` for Stripe verification, code handling and
local storage, and `/terms/#almanac` for delivery and refunds. Both sections
must remain visible without a price. New checkout requests must return 404.
With both switches off, both API actions return 404 and the payment sections
are hidden.

## Verifying

```bash
node scripts/phase1-scope-guard.mjs
npx vitest run --exclude '**/._*' src/lib/yearbook/ src/lib/year-sky/ src/lib/year-score/ \
  tests/api/runtime-imports.test.ts scripts/build-assistant-context.test.mjs \
  src/lib/motion-contract.test.ts src/lib/phase1-motion-layout-contract.test.ts \
  scripts/nav-stability.test.mjs scripts/engine-coherence.test.mjs scripts/claims-ledger.test.mjs \
  scripts/legal-pages-copy.test.mjs scripts/technical-audit-remediation.test.mjs tests/legal-identity.test.ts \
  src/lib/og-art-cards.test.ts src/strings/seo.test.ts \
  src/server/result-preview.test.ts src/server/result-preview.share-ref.test.ts \
  src/server/result-preview.launch-flags.test.ts src/components/StoryCardShare.test.tsx \
  tests/api/compute-api-vercel.test.ts
npm run check:consumer-boundary
npm run data:og:verify
```

After a build: `node scripts/report-bundles.mjs` (the page has no budget row
yet; its island loads the engine, the composer and the checkout client only
on demand) and `node scripts/check-dist.mjs`, then `locales.test.ts` again,
which reads the four built translated pages once a build is there (see
"Languages").

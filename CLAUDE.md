# zodiacs.org

The house rules shared by every coding agent (identity, draft pull requests
only, product rules, quality gates and the shared task board) live in
`AGENTS.md`. Read it first; it is imported here:

@AGENTS.md
@docs/positioning/common.md

Free astrology platform (Learn / Tools / Collect) built with Astro, with the
original token registry preserved as the "Collect" wing. Strategy:
`docs/STRATEGY.md`. Frontend design plugin stays enabled:

```json
{
  "enabledPlugins": {
    "frontend-design@anthropics": true
  }
}
```

## Repositories and hosting

The code lives under the `zodiacs-org` GitHub account: `zodiacs-org/site`
(this repo), `zodiacs-org/sdk`, `zodiacs-org/engine` and `zodiacs-org/app`.
`site` and `sdk` moved there from the `ZodiacsOfficial` GitHub organization on
2026-09-24. Vercel deploys production from `zodiacs-org/site` `main` (project
`zodiacs-org`) and the SDK site from `zodiacs-org/sdk` (project `sdk-zodia`).
The Vercel team slug is still `zodiacsofficial`, so preview hostnames keep
`-zodiacsofficial.vercel.app`. That is correct; don't "fix" it.

**Standing owner request:** never delete the `ZodiacsOfficial` organization,
and never create a repository named `site` or `sdk` in it. GitHub's redirects
from the old addresses keep older links working. Those links are in dated
records (`docs/`, `PLAN.md`, thesis evidence), in the immutable archives'
packed metadata, and anywhere else the old name was published. A new
repository with either name would take over its old address and break them.
New links use zodiacs-org. The site-check "stale repo" grep fails on old-org
GitHub URLs in the SDK and Registry pages.

## One design system, two content registers

Since the Part-Q retheme (owner-directed), the WHOLE site — Astro pages in
`src/` AND the registry wing (`public/registry/`, `public/thesis/`,
`public/archive/`, `public/sdk/`, discovery pages) — wears the dark
"Cosmic Void" system: void surfaces, EB Garamond display, Instrument Sans
body (wing pages may use EB Garamond body — museum register), JetBrains
Mono data, self-hosted fonts only (no Google Fonts anywhere), the 12
pastel sign hues as the only chroma. Warm Gilt is retired; do not
reintroduce gold accents anywhere.

The CONTENT boundary survives the visual merge:

1. **New surfaces** (`src/`): consumer astrology. **No token/market/crypto
   language or links.** The sanctioned cross-links into the wing are the
   CollectBand on sign guides (all released locales: EN/ES/FR/IT/PT) and on
   birthday pages, the records line on the birth-chart
   result (`ChartCalculator`, full mode), and the contextual saved-chart link
   to Registry Collection when `PUBLIC_REGISTRY_COLLECTION_ENABLED=1` — all in the records
   register, never market language. The owned, `noindex` social landing at
   `/bio/` may link to the consumer Astrofolio page in plain language; it never
   carries token, market, or acquisition copy. Two carve-outs: the in-`src/` wing lanes
   (canonical registry: `WING_ONLY_SOURCE` in
   `scripts/consumer-boundary-lib.mjs` — `src/pages/registry/`,
   `src/pages/terminal/`, `src/pages/astrofolio/how-to-buy/`, `src/pages/fomo/`
   (the Astrofolio-on-Fomo landing page), `src/exchange/`,
   `src/trade/`, the wallet/aura modules), which carry wing register under the
   scanner's own rules, and the legal pages (Privacy, Terms, Disclosure)
   carry the wallet/provider/market-risk disclosures that the Registry
   features legally require — disclosure language there is compliance text,
   not a boundary breach. Owner-approved navigation exception (2026-10-06): every primary navigation,
   including tools and shared-chart receivers, includes Astrofolio in the same
   position. This does not change the content or footer boundary. Desktop
   places Profile and Search before the divider, with Astrofolio alone on the
   right; mobile keeps its established order. The wing's nav label is "Astrofolio" in every
   locale; the owner-approved navigation description names the official Zodiac token
   collection before the click (2026-10-01, exact localized copy checked by the scanner); the footer column heading is "Registry". Wing URL topology (all
   permanent redirects, served by Vercel as 308): deep paths
   `/collect/:path` → `/registry/:path`, but bare `/collect/` →
   `/astrofolio/`; `/registry/exchange` → `/terminal/markets/`;
   `/registry/research` → `/terminal/research/`; `/terminal/pro/` →
   `/terminal/`. `vercel.json` is the authority — verify against it before
   citing a redirect.
2. **Wing** (`public/…` above, plus the in-`src/` wing lanes named by
   `WING_ONLY_SOURCE`): the registry catalogue keeps its museum
   voice, token content, and acquisition links — that register stays in
   the wing. Wing pages style themselves (inline blocks or
   `public/assets/discovery.css`); they still never link the hashed Astro
   bundle of `src/styles/tokens.css` (public HTML can't reference hashed
   assets) — they inline the same token VALUES instead. Don't link
   `discovery.css` into `src/` pages.

## Generated vs source (do not hand-edit generated output)

`public/sdk/index.html` is hand-authored source. Edit its content directly.
The navigation regions on it, `public/thesis/index.html`, and
`public/terminal/markets/index.html` are synchronized from `scripts/wing-nav.mjs`
by `node scripts/sync-wing-navigation.mjs` (predev/prebuild); edit the shared
navigation source and run the synchronizer, leaving the rest hand-authored.

- `public/developers/engine/reference/` ← `node scripts/build-engine-reference.mjs`
  (declarations of the digest-pinned archive the site vendors; `--check` verifies reproducibility;
  never edits the historical `public/sdk/engine/` reference). It retains the
  sanctioned compact TypeDoc sign-rail ending.
- `public/registry/{sign}/index.html` ← `node scripts/build-sign-pages.mjs`
  (data: `scripts/sign-data.mjs` + `public/registry/zodiacs.registry.json`)
- `public/archive/` (+ feeds) ← `node scripts/build-archive.mjs`
- `public/assets/gallery.js` ← `node scripts/build-shelf.mjs`
  (esbuild-bundled Three.js scene for the gallery band on `/registry/`;
  source `src/shelf/`, records baked from `sign-data.mjs` + the registry
  JSON — addresses are fetched live by the card, never baked in. The
  standalone `/registry/gallery/` page is retired; `vercel.json` 308s it
  to `/astrofolio/`)
- `src/shelf/figures.geometry.json` + `public/assets/sculptures/{512,768,1024}/`
  ← `node scripts/build-figure-assets.mjs` (silhouettes traced from
  `public/assets/nuggets/` and extruded by the gallery; the nuggets
  themselves are never touched). Deliberately NOT in the drift job: the
  traced geometry re-derives identically anywhere and is re-checked by
  `scripts/shelf-figures.test.mjs`, but the webp encodes are libvips output
  and are not byte-stable across platforms — same rule as the cabinet
  materials. The 768 tier is the phone size of /astrofolio/'s artwork (the
  gallery never loads it); `scripts/build-figure-assets.test.mjs` holds
  every tier to its size, its alpha and the hero's layout.
- `public/assets/app.js` ← `node scripts/build-app.mjs` (source `src/app.jsx`)
- `src/lib/email/inline-images.ts` ← `node scripts/build-email-inline-images.mjs`
  (the brand ring and the twelve 128px sign discs as base64, attached inline
  by cid: to the confirmation email so it still loads nothing remote;
  `--check` and `scripts/build-email-inline-images.test.mjs` catch drift)
- `public/assets/brand/tilted-ring.svg` + `tilted-ring@3x.png` ← `node
  scripts/build-brand-lockup-assets.mjs` (the lockup's ring as files, from
  `src/lib/brand-lockup.mjs`; the PNG is the email's inline ring. libvips
  output, so not in the drift job; `src/lib/brand-lockup.test.ts` checks the
  SVG. Rerun it, then the email images, when the ring changes)
- `public/registry/index.html` Aura marker region (meta flag + no-JS entry
  between the `registry-aura-entry` comments) ← stamped by
  `scripts/configure-registry-aura.mjs` (predev/prebuild) and
  `scripts/build-app.mjs` from `PUBLIC_REGISTRY_COLLECTION_ENABLED` in the SHELL
  env (plain-node generators don't read `.env` files — set the flag in the
  shell or the Astro/site halves will skew, which `check-dist` fails on).
  The committed state is always flag-OFF (`content="0"`, no entry): the CI
  drift gate regenerates with the flag unset. Never commit flag-on output.
- `public/assets/og/*.png` are the frozen legacy gilt cards (see `og/v2/`
  below). Their generator, `scripts/build-og-cards.mjs`, stays in the repo
  and is not run
- `public/assets/zodiac-icons/{48,128,400}/` ← `node scripts/build-icons.mjs`
  (sources in `public/assets/sdk/zodiac-icons/circle/` are SDK-public —
  keep byte-identical)
- `public/assets/sign-art/{sign}-{720,1200}.webp`,
  `public/assets/sign-card/{sign}-720.webp` and
  `public/assets/sign-card/{sign}-{dial-900,figure-720}.webp` ← `node
  scripts/build-sign-art.mjs --masters <dir>` (the twelve sign paintings since 2026-12-09, owner-approved
  from samples: one photographed clock face with its own clock hand, and each
  sign's sculpted figure, put together in code. The discs keep their
  photographed light and are repainted with the brand hue and the canonical
  glyph of the sign that sits there, so twelve backgrounds come from one
  picture, each with its own sign on the middle disc. `sign-card` is a closer
  cut of the same scene, the figure tucked up under the band, for the phone
  cards on /today/ and the Signs tab. The paintings are still: a clock hand
  that moved to the reader's disc and a Moon on the band were built and
  taken out again at the owner's request on 2026-12-09. On those two phone
  cards the clock face turns 3.2 degrees under the still figure over the
  first 240px of scrolling (CSS scroll-driven animation, no script), from
  the same card cut as two layers, `dial-900` (the clock face with spare
  picture round it) and `figure-720` (the figure and its shadows on a clear
  ground), which laid together make the still. Browsers without scroll-driven
  animations, and readers who ask for reduced motion, get and fetch only the
  still. The numbers and the CSS are in `src/lib/sign-card-glide.mjs`; the
  script refuses to write the layers if the turn would show the picture's
  edge on any card shape or bring a disc under a figure, and
  `src/lib/sign-card-glide.test.ts` holds the CSS to the still's placement.
  `<dir>` holds the
  generated originals, which are not in the repository;
  `docs/platform/zodiacs-ai/CARD-ART.md` names each one's source. libvips
  output, so not in the drift job. The 720px painting is the first picture a
  phone paints on a sign's guide and horoscope pages, so the script holds it
  under 33,000 bytes, stepping its quality down from 80 until it fits (at 46 KB
  the Aries horoscope pages missed the Lighthouse gate's 2.50 s);
  `scripts/build-sign-art.test.mjs` checks the ceiling. Rerun `scripts/build-sign-art-avif.mjs`
  after it. The daily shorts read these paintings when they run, and the
  assistant cards' daylight twins and the sign guide and horoscope share
  cards were redrawn from them on 2026-12-09 (`og/v9/` and the dated
  localized sign cards in `og/v8/`, below); the compatibility pair cards
  followed on 2026-12-10, in a layout owner-chosen from mockups that day and
  put together from the pieces this script keeps with `--cache <dir>`
  (`og/v9/pair/`, below), so every card family is on these paintings
  (`SIGN_PAINTING_REDRAWN` in `src/lib/og-art-cards.mjs`;
  `docs/platform/zodiacs-ai/CARD-ART.md` has the sizes))
- `public/assets/sign-art/{sign}-{720,960,1200}.avif` ← `node
  scripts/build-sign-art-avif.mjs` (AVIF copies of each sign's published
  1200px WebP painting, which stays untouched; the compatibility pair pages
  offer them to screens at 1.5x and above. libaom output is not byte-stable
  across platforms, so they are not in the drift job;
  `scripts/build-sign-art-avif.test.mjs` checks the set)
- `public/assets/art/hero/{name}-wide-{960,1440}.{avif,webp}` and
  `{name}-band-{780,1170}.{avif,webp}` ← `node scripts/build-hero-art.mjs
  --masters <dir>` (the photograph behind a page's headline,
  `src/components/art/HeroArt.astro`: the picture of that page's share card,
  owner-approved placements of 2026-11-29. From 1200px it stands at the right
  of a frame across the top of the page, behind the headline; below that it is
  a short band above the headline. It is out of the text flow, so nothing
  moves when it loads. The list, the alt text and each picture's phone cut are
  in `src/lib/hero-art.mjs`. Twenty pages. Sixteen show photographs: /eclipses/ `solar-eclipse`,
  /retrogrades/ `retrograde-loop`, /solar-return/ `sun-limb`, /lunar-return/
  `moonrise-sea`, /numerology/ `numerology-dial`, /occasions/ `dusk-crescent`,
  the /people/ hub `people-instant-photos`, the /birthday/ hub
  `birthday-candles`, /saturn-return/ `saturn-rings`, /moon-phase/
  `moon-phases`, /big-three/ `three-worlds`, /moon-sign/ `moon-crescent`,
  /mercury-retrograde/ `mercury-retrograde` (the owner's own picture, since
  2026-12-08), /full-moon-calendar/ `full-moon`,
  /transits/ `jupiter-moon-shadow`, /baby-zodiac/ `star-nursery`. Those pages
  no longer show the tool's small mark, numerology no longer shows its number
  emblem, and the last eight no longer show the crop of the homepage film
  (`HeroCrop`) that led their explainer halfway down; the crops stay
  published and stay on the other pages that use them. A picture can ask the
  wide layout for its own size and place (`wide` in the list; the People
  photographs do, to stay clear of the navigation), and one set smaller than
  its frame fades at its own edges. One picture asks for the banner layout
  instead (`layout: 'banner'`; `mercury-retrograde`, owner-chosen 2026-12-08
  in place of the side frame): from 920px it runs across the whole window
  behind the navigation as a 3:1 cut of the original's full width,
  `{name}-banner-{1440,1920}.{avif,webp}` in place of the wide cut, its box
  as tall as the first screen can spare so the headline, the intro and the
  status card follow below it in every language; below 920px it keeps the
  band, covering it. Its rules are in `src/components/art/hero-art-banner.css`,
  which HeroArt inlines only before a banner picture, so the other hero pages
  keep their bytes.
  Four show the site's own chart wheels: /compatibility/ `compatibility-wheels`,
  /group-charts/ `group-charts-wheels` and /chart-twins/ `chart-twins-wheels`
  (both through `SharingToolPage`'s `hero-art` slot; the chart twins pair added
  2026-12-03, owner-approved, in every language, in place of the crop of the
  homepage film halfway down that page) and the English /chart-of-the-day/
  hub `chart-of-the-day-wheel` (not its dated editions). The four wheel pictures'
  originals are the 2400 x 1600 canvases `npx vite-node --script
  scripts/build-wheel-art.ts --masters <dir>` writes, which leaves the published
  1200px card art alone.
  `<dir>` holds the full-size originals: for the wheels the 2400 x 1600
  canvases above, which that script draws again on demand, and for the
  photographs the 2528 x 1696 originals, which live on the
  storage branch `claude/art-masters-20261128`, never on `main`: always cut
  from them, never enlarge the 1200px share-card copies in
  `public/assets/art/`. `mercury-retrograde` is the owner's picture of
  Mercury under its retrograde loop, 1024 x 576, which is not in the
  repository; its original is derived from it by `node
  scripts/build-mercury-retrograde-master.mjs --source <the owner's jpg> --out
  <dir>`, which continues the picture's own sky above it, enlarges the result
  to 2528 x 1696 in `<dir>` (never committed) and writes the share card's
  copy, `public/assets/art/mercury-retrograde-1200.webp`. libvips and libaom
  output, so not in the drift job;
  `src/lib/hero-art.test.ts` checks the set, its sizes and that each picture
  has a page. The localized pages do not show these pictures yet)
- `public/assets/hero/zodiacs-hero-v7{,-av1}.mp4` and
  `zodiacs-hero-poster{,-mobile,-mobile-narrow,-ru,-ru-mobile}-v7.avif`
  come from `node scripts/build-vespro.mjs <Selection.mp4>`. The private
  C++ master runs for 83.3 seconds and contains twelve animated paintings.
  The builder verifies its digest. Use `--films-only` or `--posters-only` for
  a partial build. The six homepages use v7. Published share cards, Today
  and Learn retain their existing v6 assets.
- `public/assets/hero/zodiacs-hero-v6.mp4`, `zodiacs-hero-v6-av1.mp4` and
  `zodiacs-hero-poster{,-mobile,-mobile-narrow,-ru,-ru-mobile,-small}-v6.avif` with
  `zodiacs-hero-poster-v6.jpg` ← `node scripts/build-hero-film.mjs --source
  <clip.mp4>` (`--posters-only` writes the posters and leaves the films) (the previous homepage hero,
  approved on 2026-12-09 with the Cancer circle's glyph laid level, patched
  frame by frame with no new generation; `<clip.mp4>` is the generated clip
  after `python3 scripts/build-hero-clip-cancer.py`, which changes only pixels
  inside that circle. The film plays the clip forward and back, 10 s, as the
  earlier film did, and every poster is the clip's own first frame, so the
  film fades in without a change; the phone cuts are the middle of the frame,
  and the small poster, 720 x 405, is the whole frame for /today/'s phone band.
  The picture itself ← `node scripts/build-hero-picture.mjs`, the generated
  clock with a bronze ornament laid between the circles and the Cancer glyph
  laid level, which also writes the clip's start frame. The originals and the
  clip are not in the repository;
  `docs/platform/zodiacs-ai/CARD-ART.md` ("Homepage hero film") names their
  jobs, model and prompts. ffmpeg, libaom and libvips output, so not in the
  drift job; `scripts/build-hero-film.test.mjs` checks the set, its sizes and
  that the homes, /today/ and /learn/ use it. The earlier films and posters,
  v5 (the glyph as generated) included, stay published byte for byte. Since
  2026-12-10 (owner-approved that day) the homepage share card and the four
  localized homepage cards (`og/v8/home-20261210.jpg` and
  `og/v8/{es,fr,it,pt}/home-20261210.jpg`, below), /today/'s backdrop (the v6
  poster on wide screens, the small poster on phones, at the same positions,
  with a deeper shade beside the wheel on wide screens, in English and in
  every language) and /learn/'s closing picture (the v6 JPEG, set higher in
  its frame, `70% 20%`, so the figures above the discs stand whole) show v6;
  the hero crops (`src/lib/hero-crops.ts`) and the other cards of
  `build-og-void.mjs` keep the earlier poster until the owner decides)
- `public/assets/art/{today-sunrise,rising-star,half-moon,tools-armillary,birthday-form-candles}-{720,1200}.webp`
  ← `node scripts/build-page-art.mjs --masters <dir>` (five photographs that
  took the place of five of the 2026-11-07 brass paintings, owner-approved
  2026-11-29, each in the same frame at the same size: the Sun over the Earth
  in /today/'s band, a star over the sea behind /rising-sign/'s next-step
  card, the half-lit Moon in /birth-chart/'s "No birth time?" section and on
  /rising-sign/'s moon sign card, the armillary sphere on the /tools/ help
  card, twelve candles on the birthday pages' chart form; the localized pages
  that share those components follow. `<dir>` holds the full-size originals
  from the storage branch `claude/art-masters-20261128`; the cuts are in the
  script. The paintings they replaced stay published and stay in `ART`
  (`src/lib/art.ts`); since 2026-12-01 (owner-approved) none of the brass paintings is on a
  page: the profile's Today panel shows `today-sunrise`, its empty
  invitations list shows `profile-invitation-wheels-{720,1200}.webp` (the
  compatibility page's two chart wheels, from `scripts/build-wheel-art.ts`),
  and the compatibility pair pages draw each element's mark in code
  (`src/components/ElementMark.astro`) where the four element medallions
  stood. Every replaced file stays published. libvips output, so not in
  the drift job)
- `public/assets/birthday/eb-garamond-birthday-date-400-italic.woff2` ← `node
  scripts/build-birthday-date-font.mjs` (the birthday title's date face: the
  EB Garamond italic in `public/fonts/` cut by `pyftsubset` to the code points
  of the 366 dates, every layout feature, name record and hint kept. The page
  preloads it as an optional face ahead of the full italic. Byte-stable for a
  given fontTools and Brotli version (4.69.1 and 1.2.1 made it); `--check`
  rebuilds and compares, and `scripts/build-birthday-date-font.test.mjs` pins
  its digest. Rerun it when the month names or the italic change)
- `public/data/cities/` ← `node scripts/build-cities.mjs` (GeoNames, CC-BY)
- `src/data/astrocartography-land.json` ← `node scripts/build-astrocartography-land.mjs`
  (the 2-degree land dots the /astrocartography/ map draws, from the cities above;
  `--check` for drift, which the site-check drift gate runs)
- `src/data/sky.json` ← `node scripts/build-sky.mjs`
- `src/data/tz-names.json` (the zone names of the tzdb release that
  `@zodiacs/engine/geo` ships, names only, for spelling a name as tzdb does in
  `src/lib/time/zone-names.ts`; no generator. The zone histories and local
  mean time eras are the engine's, not the site's. When the engine moves to
  another release, take the names its history files carry;
  `src/lib/time/zone-case.test.ts` fails until the list matches them)
- `src/data/ingresses.json` ← `node scripts/build-ingresses.mjs` (refresh
  yearly with sky.json)
- `src/data/events-publication.json` and `src/data/events-publication-2028-2030.json`
  ← `npm run data:events:build` (the event pages the site publishes, with
  their readings; `data:events:verify` for drift). The first, 2026 to 2027,
  is bundled byte for byte into the AI tools and the published developer
  plugin, so it keeps its window; the second holds the 2028 to 2030 pages,
  published 2026-11-08. Site pages and scripts read both, joined, through
  `src/lib/events/site-publication.ts` (Node: `scripts/lib/events-publications.mjs`);
  the AI tools read `src/lib/events/publication.ts`. New event cards:
  `npm run data:og -- --only-events`
- `src/data/sun-ingresses.json` ← `node scripts/build-sun-ingresses.mjs`
  (the Sun's sign entries for the season pages, every season that begins
  from 2026 through 2040, by the same calculation as ingresses.json, whose
  Sun windows it matches to the millisecond; ingresses.json is bundled byte
  for byte into the AI runtime and the published developer plugin, so the
  seasons do not extend it. No timestamp, so `--check` catches drift; the
  site-check drift gate runs it)
- `src/data/moon-distances.json` ← `node scripts/build-moon-distances.mjs`
  (each new and full Moon in sky.json with the Moon's geocentric distance in
  whole km and the perigee and apogee on each side; astronomy-engine with one
  measured scale factor, held to JPL DE421 and Horizons by
  `scripts/build-moon-distances.test.mjs` and the fixtures from
  `scripts/moon-distances-de421.py`. It names no rule about close Moons;
  the supermoon rule (owner, 2026-11-12: a full Moon within 10% of its
  orbit's perigee to apogee range from perigee) is `src/lib/supermoon.ts`.
  sky.json stays untouched. No timestamp, so `--check` catches drift; the
  site-check drift gate runs it. Rerun it whenever sky.json is rebuilt)
- `src/data/retrograde-loop.json` ← `node scripts/build-retrograde-loop.mjs`
  (Mars's path through its 2027 retrograde for the loop plate on /retrogrades/:
  daily samples over sky.json's shadow span, longitude from the engine on
  DE440 as sky.json's stations, latitude from astronomy-engine, with the two
  stations as samples of their own. It refuses to write unless the path turns
  exactly at sky.json's stations, on NASA's station days. No timestamp, so
  `--check` catches drift; the site-check drift gate runs it. Rerun it
  whenever sky.json is rebuilt)
- `src/data/eclipses.json` ← `node scripts/build-eclipses.mjs` (refresh
  yearly with sky.json)
- `src/data/eclipse-visibility.json` ← `node scripts/build-eclipse-visibility.mjs`
  (where each eclipse in eclipses.json can be seen, on the land cells of
  astrocartography-land.json: astronomy-engine's local solar circumstances,
  the Moon's altitude through each lunar eclipse, and the central path. The
  caption names a continent only from cells where the eclipse is worth naming
  (a tenth of the Sun covered while it is up; the Moon up for a quarter of a
  partial or total lunar eclipse's umbral phase; the Moon up at maximum for a
  penumbral one) and the map draws the other visible cells dimmer; drawn
  at build time by the map on /eclipses/, `src/lib/eclipse-visibility.ts`,
  so nothing of it ships but the SVG. No timestamp, so `--check` catches
  drift; the site-check drift gate runs it. Rerun it whenever eclipses.json
  or the land dots are rebuilt. `scripts/build-eclipse-visibility.test.mjs`
  holds it to NASA's published paths, saved in
  `scripts/fixtures/eclipse-visibility/`)
- `src/data/birthdays.json` ← `node scripts/build-birthdays.mjs
  --write-frozen` (only when cutting an AI bundle release; pinned by
  `FROZEN_NOW_YEAR`, `FROZEN_GENERATED`, `FROZEN_SHA256` and `FROZEN_DELTAT` in
  `scripts/build-birthdays.mjs`). birthdays.json is bundled byte for byte into
  the AI tools, so it keeps its two decimals and stays frozen: every run
  recomputes it on astronomy-engine using the release's pinned `FROZEN_DELTAT`
  table (so routine engine clock updates do not force an AI bundle release) and
  checks it against the pinned values, failing on any difference. Only an
  explicit `--write-frozen` rewrites it on the installed engine's live clock (a
  release decision); update the printed pin constants in
  `scripts/build-birthdays.mjs` in the same release so `--check` holds. The
  website's annual "This year" Sun and Moon readings live in
  `src/data/birthdays-precise.json` on `@zodiacs/engine`'s DE440 pack, driven
  by its own `SITE_NOW_YEAR` so `node scripts/build-birthdays.mjs` can refresh
  the site yearly with `sky.json` without rewriting `birthdays.json` (in the
  same refresh, bump `BIRTHDAY_ANNUAL_READING_MODIFIED_AT` in
  `src/lib/birthday-degrees.ts` and `BIRTHDAY_DAY_UPDATED` in
  `src/world-times/updated.ts` so translated and English pages update
  `dateModified`, and record the new year's refresh date in
  `BIRTHDAY_ANNUAL_READING_DATES` in `scripts/engine-coherence.test.mjs`). It holds
  the noon-UTC degrees to six decimals, each checked to print the arcminute of
  the computed longitude, the site now-year Moon sign, and the cusp dates' year
  tables that the birthday pages print from (`src/lib/birthday-degrees.ts`),
  held to the frozen file and bisected as `sun-ingresses.json` is, so the two
  agree to the minute. Nothing is written unless both passes hold. No
  timestamp, so `--check` catches drift in either file; the site-check drift
  gate runs it. The English birthday hub takes 2026-11-29 (the photograph
  behind its headline) from `BIRTHDAY_HUB_UPDATED` and the date pages take
  2026-11-29 (the chart form's candles) from `BIRTHDAY_DAY_UPDATED`
  (`src/world-times/updated.ts`);
  every translated birthday page takes `BIRTHDAY_DE440_MODIFIED_AT`
  (`src/lib/birthday-degrees.ts`) for DE440 values and visible UTC lookup guidance
- `src/data/people-degrees.json` ← `node scripts/build-people-degrees.mjs`
  (each published person's placements recomputed to the full degree, checked
  against every stored value; the People pages print it rounded once, through
  `src/lib/people-degrees.ts`. people.json and the released copy are
  untouched; `--check` for drift)
- `src/data/transits-YYYY-MM.json` ← `node scripts/build-transits.mjs`
  (monthly cron: transits-monthly.yml)
- `api/_assistant/context.ts` ← `vite-node --script
  scripts/build-assistant-context.mjs` (committed assistant site guide)
- `plugins/zodiacs-sky/.codex-plugin/plugin.json` and `plugins/zodiacs-sky/.mcp.json` ← `scripts/build-ai-integrations.mjs` from the portable Sky manifest.
- `integrations/generated/chart-studio.mjs` ← `scripts/build-chart-studio.mjs`
  through `npm run ai:build`; standalone browser bundle with inline fonts/icons.
  Its sources are `src/ai-tools/studio/`; never edit the generated HTML string.
  Unpinned for 0.7.1 (`ui://zodiacs/chart-studio-v7.html`, approved 2026-12-03)
  so it builds directly from source on `@zodiacs/engine@3.0.0` with whole-sign
  houses as the default.
- `integrations/generated/horoscopes.mjs` ← `scripts/build-horoscope-panel.mjs`
  through `npm run ai:build`; the get_horoscope panel (sources
  `src/ai-tools/horoscope/`). It carries no reading data.
- `integrations/generated/readings-sky-events.mjs` ← `scripts/build-readings-panel.mjs`
  through `npm run ai:build`; the readings panel offered only with
  `ZODIACS_SKY_EVENTS_ENABLED=1` (`READINGS_SKY_EVENTS_URI`, for get_natal_chart),
  built from the same app with `src/ai-tools/readings-panel/views-sky-events.tsx`
  in place of `./views`, so `integrations/generated/readings.mjs` keeps its bytes.
  Its birth chart lists the lunar nodes, each body with its glyph.
- `integrations/generated/occasions.mjs` ← `scripts/build-occasions-panel.mjs`
  through `npm run ai:build`; the occasion tools' panel (sources
  `src/ai-tools/occasions-panel/`), offered only with `ZODIACS_OCCASIONS_ENABLED=1`.
  It carries no occasion data; `npx vite-node --script tests/ai-occasions-drive.ts` drives it in Chromium.
- `src/ai-tools/features/people-index.json` ← `node scripts/build-ai-people.mjs`
  (also run by `ai:build`, verified by `ai:check`): the compact index of the
  people the site's directory publishes, for the `find_chart_twins` and
  `get_famous_chart` tools; it never includes anyone `INDEXABLE_PEOPLE` leaves out.
- `src/data/horoscope-months.json` ← `node scripts/build-horoscope-months.mjs`
  (the published monthly horoscopes in `src/content/horoscopes/` as plain
  paragraphs, for the hosted `get_horoscope_period` tool, which
  `api/_ai/handler.ts` reads at call time like the window. A month is included
  only when all twelve signs are written, none is a draft and none has an em or
  en dash; rerun it whenever a month is written or edited. `--check` and
  `src/ai-tools/features/horoscope-period.test.ts` catch drift)
- `src/data/lunar-new-year.json` ← `node scripts/build-lunar-new-year.mjs`
  (Lunar New Year dates 1900 to 2101 for `get_chinese_zodiac`, from
  astronomy-engine new Moons and solar terms on China Standard Time, Beijing
  mean time before 1929; `--check` and
  `src/ai-tools/features/chinese-zodiac.test.ts`, which also holds it to
  published dates, catch drift)
- `src/data/horoscope-window.json` ← `vite-node --script
  scripts/build-horoscope-window.ts` (the daily workflow rebuilds it after the
  day's program; `verify-horoscope-window.ts --replay` checks it). It holds the
  editions for the day before, the day of and the day after the committed daily
  date; `api/_ai/handler.ts` reads it when a horoscope is asked for. Dated
  readings from 2026-12-10 name each house theme once (`HOUSE_THEME_ONCE_FROM`);
  earlier editions keep their words. `npx vite-node --script
  scripts/verify-horoscope-range.ts -- --from <date> --through <date>` replays
  and checks any span of editions.
- `api/_ai/runtime.mjs`, `plugins/zodiacs-developer/mcp/server.mjs` and the
  developer's portable `plugin.json`/`mcp.json` ← `npm run ai:build` (sources
  `src/ai-tools/` and the compatibility manifest). `integrations/packages/`
  ZIPs and manifest ← `npm run ai:package`. `npm run ai:check` checks drift.
  The hosted MCP at /mcp is switched on in production with
  `ZODIACS_MCP_ENABLED=1` and is the only hosted MCP server; its exact optional
  staging hostname is configured with `ZODIACS_MCP_STAGING_HOST`. See
  `docs/platform/zodiacs-ai/LAUNCH.md`.
- `api/_assistant/persona.ts` is Fable-authored source; edit it only via Fable.
- `public/assets/og/v2/` ← `node --experimental-strip-types
  scripts/build-og-void.mjs` (ALL share cards sitewide since Part Q — wing
  pages reference `v2/sign/{slug}.png` + `v2/share.png`; the 13 legacy gilt
  cards at `public/assets/og/*.png` are frozen and unreferenced — leave
  the files alone, don't regenerate or re-reference them. The People, event
  and Russian families keep 16-colour palettes with the lockup ring laid back
  in its own colours (`compactCard`), which is what holds the 28MB bundle and
  the Russian family's ceiling; after a run, restore the pinned
  `og/v2/registry.png` and `og/v2/registry/` from git)
- `public/assets/card-art/panel/` and `public/assets/card-art/share/` ←
  `node scripts/build-card-art.mjs` (small AVIF variants retained from the
  earlier inline panels, and JPEGs of the dark twins for the share images;
  current chat panels use the larger published art files directly. Sources are the sign panels, the
  cards' own pieces `public/assets/card-art/<name>-720.webp` and the daylight
  twins `public/assets/card-art/<key>-light-720.webp`, which `--masters <dir>`
  writes from 1536px source PNGs (the twelve sign twins since 2026-12-09:
  `--sign-twins <dir>`, which lays each sign's discs and figure from
  `build-sign-art.mjs --cache <dir>` on one generated daylight clock face,
  `clockface-daylight.png`, so they match the new paintings; CARD-ART.md has
  its job), and, for the Chinese zodiac share card,
  `share/chinese-<animal>-1600.jpg` from the animals' 1920px pieces in
  `public/assets/art/chinese-zodiac/` (`--chinese-zodiac` writes only those).
  libvips output, so not in the drift job;
  rerun it when a source changes, then `npm run ai:build`)
- `public/assets/card-art/photo/<key>-1200.webp` and
  `public/assets/card-art/share/photo-<key>-1200.jpg` ← `node
  scripts/build-card-art.mjs --photo-masters <dir>`, then `--photo-share`
  (the assistant cards' own pieces since 0.7.0, owner-chosen 2026-12-01 in
  place of the brass pieces, which stay published and unused: eight
  photographs, dark only, with no daylight twin. `<dir>` holds each generated
  original as `<key>-source.png` and, for the three kept from the site
  (numerology, milestones, sky-calendar), the full-size original from the
  storage branch `claude/art-masters-20261128`; the cuts are in the script.
  The two wheel pieces, `chart-twins` and `chart`, ← `npx vite-node --script
  scripts/build-wheel-art.ts --only card-art/photo`. libvips and Chromium
  output, so not in the drift job. The sign panels and the Chinese zodiac
  animals are unchanged. `docs/platform/zodiacs-ai/CARD-ART.md` has the
  sources; DESIGN.md has the rules, including the frame on the light theme)
- `src/data/ai-local-pages.json` ← `npx vite-node --script
  scripts/build-ai-local-pages.ts` (which site pages a card may link to in
  Spanish, Portuguese, French and Italian, read from the site's own record,
  `availableLocalesForPath`; a card's plain page links open the translated
  page when the host app reports one of those languages
  (`src/ai-tools/local-links.ts`), and its words stay English. The hosted
  server (`api/_ai/handler.ts`) reads it when a tool is called and sends it
  to the panels in the result's `_meta` as `zodiacs/localPages`, so a rerun
  changes only this data file: no panel, runtime or tool definition moves.
  Rerun it when a language or a translated page is released; `--check`, which
  the site-check drift gate runs, fails until you do.
  `src/ai-tools/local-pages.json` is the list the panels were built with at
  0.7.0, used only when a result brings none (the developer plugin's own
  server sends none). It is frozen: a change to it changes the panels' bytes
  and their addresses, and the script never writes it.
  `src/ai-tools/local-links.test.ts` holds both lists to the site)
- `public/assets/og/registry/v4/` (twelve lot cards, `hub.png` and the
  manifest) ← `npm run data:og -- --only-registry` (Chromium draws each
  lot's text plate and the hub card with the brand lockup;
  `scripts/build-registry-og.mjs` lays the canonical 1024px pastel icon and
  gold sculpture on each plate. The Registry hub and technical pages share
  `hub.png`. Not in the drift job: `verify-registry-og` checks the family,
  its icon and sculpture sources and the pages. The v3 family and the pinned
  v2 cards it was built on stay published, byte for byte, for links already
  shared; never overwrite them)
- `public/assets/og/v7/terminal.png` ← `npm run data:og -- --only-terminal-card`
  (Terminal's card: v6's desk from `build-astrofolio-identity.mjs` with the
  lockup's footer row; v6 stays published)
- `public/assets/og/v8/` (`home-20261210.jpg`, `sign/{slug}.jpg` and
  `horoscope/{slug}[-{surface}].jpg`) ← `npm run data:og -- --only-art-cards`
  (the art share cards, owner-chosen 2026-10-19: the homepage card, which is
  also the site's fallback, cut from the hero poster; the twelve sign guide
  cards on the sign art panels, each laid out as its page's hero with the
  sign's disc large and the names in EB Garamond; and each sign's seven
  horoscope cards in the same layout. JPEGs under 300 KB, the folder under
  12 MiB; paths, words, crop and the heroes' shade live in
  `src/lib/og-art-cards.mjs`, which `og-art-cards.test.ts` holds to the two
  heroes. Not in the drift job (Chromium and libvips output);
  `verify-og-cards` checks them. The v2 homepage, sign and horoscope cards
  stay published for links already shared, and the run rewrites only the v2
  manifest's fallback line. The homepage card carries the hero's headline
  (ZOD-449, 2026-12-07) and redraws alone with `--only-home-art-card`; since
  2026-12-10 it is cut from the v6 hero poster across its whole width at three
  quarters, nudged right, its left edge fading in from the void; the sign
  discs whose box comes within 12 px of the words' ink on a card are dimmed
  where they sit, as dim as the 2026-12-07 card's Cancer behind its words or
  dimmer, under a deeper shade behind the words, and the others keep their
  light (`HOME_ART_CARD_POSTER`, `HOME_ART_CARD_CROP`, `HOME_ART_CARD_FADE`,
  `HOME_ART_CARD_DIMMED`, `HOME_ART_CARD_TEXT_SHADE`). The cards it
  replaced, the 2026-10-19 card `home-20261019.jpg` and the 2026-12-07 card on
  the earlier poster `home-20261207.jpg` (`REPLACED_HOME_ART_CARDS`), stay
  published byte for byte, in the same folder's ceiling. Since 2026-12-09 the
  pages show the sign guide and horoscope cards drawn again on the new sign
  paintings, in `og/v9/` (below); the cards here on the earlier paintings,
  `sign/{slug}.jpg` and `horoscope/{slug}[-{surface}].jpg`, stay published
  byte for byte for links already shared (`REPLACED_SIGN_PAINTING_ART_CARDS`),
  counted in the same ceiling)
- `public/assets/og/v8/{es,fr,it,pt}/` (`home-20261210.jpg` and `sign/{slug}-20261209.jpg`)
  ← `npm run data:og -- --only-localized-art-cards` (the same art cards in each locale's own
  words; it never redraws the English ones). Their words come from
  `src/lib/og-art-cards.locales.mjs` ← `npx vite-node --script
  scripts/build-og-art-card-copy.ts` (`--check` for drift), which reads what
  the localized pages print (`src/lib/og-art-cards-copy.ts`);
  `og-art-cards.test.ts` holds both. Not in the drift job; `verify-og-cards`
  checks them, under their own 12 MiB ceiling. Each locale's homepage card is
  also that locale's fallback; since 2026-12-10 it is drawn on the v6 hero
  poster in the English card's cut, under a dated name (`homeArtCard`,
  `LOCALIZED_HOME_ART_CARD_STAMP`), and redraws alone with
  `--only-localized-home-art-cards`. The cards on the earlier poster,
  `home.jpg`, stay published byte for byte for links already shared
  (`REPLACED_LOCALIZED_HOME_ART_CARDS`), counted in the same ceiling. The 48 sign guide cards show the sign
  paintings of 2026-12-09, under dated names (`SIGN_PAINTING_CARD_STAMP`), and
  stay here as published; the Spanish and Portuguese horoscope cards drawn on
  them are in `og/v9/` (below). The cards on the earlier paintings,
  `sign/{slug}.jpg` and the Spanish and Portuguese `horoscope/{slug}.jpg`, stay
  published byte for byte for links already shared
  (`REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS`), counted in the same ceiling.
  No run draws a family that is still on the earlier paintings: `sign-art/`
  holds the new paintings, so a redraw would put new art under a published
  name. Since the pair cards moved to `og/v9/pair/` on 2026-12-10 no family
  is; a family marked so again in `SIGN_PAINTING_REDRAWN` is skipped by every
  run that reaches it, which says so (`onNewPaintings` in `build-og-void.mjs`;
  `scripts/build-og-void-kept-cards.test.mjs`))
- `public/assets/og/v9/` (`sign/{slug}.jpg`, `horoscope/{slug}[-{surface}].jpg`
  and `{es,pt}/horoscope/{slug}.jpg`, 120 cards) ← `npm run data:og --
  --only-v9-art-cards` (the English sign guide and horoscope cards and the
  Spanish and Portuguese daily horoscope cards drawn again on the sign
  paintings of 2026-12-09, owner-approved that day, in the same layout, words
  and JPEG quality as the v8 cards they replace; `--only-art-cards` and
  `--only-localized-art-cards` draw them with the rest. A folder of its own
  because the v8 cards they replace stay published byte for byte, counted in
  v8's ceilings, which would not hold both. Its ceiling is 12 MiB
  (`SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES`): the 10.16 MiB they weighed,
  rounded up to the next 2 MiB; each card stays under the art cards' 300 KB.
  Paths live in `src/lib/og-art-cards.mjs` (`SIGN_PAINTING_ART_CARDS`), which
  `og-art-cards.test.ts` holds. Not in the drift job (Chromium output);
  `verify-og-cards` checks them, the folder and its ceiling. The folder also
  holds the sign pair cards in `pair/`, under a ceiling of their own (below))
- `public/assets/og/v9/pair/{a}-{b}.jpg` (78 sign pairs, same-sign included)
  ← `npm run data:og -- --only-pair-art-cards --sign-art-cache <dir>` (the
  compatibility pair pages' cards on the sign paintings of 2026-12-09, in a
  layout owner-chosen from mockups on 2026-12-10: one clock face, not
  mirrored, with the two signs' discs lit on its band and the others dimmed,
  the two lit ones lifted a little (2026-12-10; the pair cards also have
  their own, lighter top edge shade, `PAIR_ART_CARD_SHADE`),
  and the two signs' figures beneath it in the order the lit discs read,
  facing each other (the left one mirrored), the same size, on one baseline;
  so in the 15 pairs whose band runs from Pisces to Aries the figures stand
  the other way round from the page's "{A} and {B}" (owner-approved
  2026-12-10), and the alt text names them as they stand; on the left, as
  before and in the page's order, the two discs, "Compatibility, {element}
  with {element}", "{A} and {B}", the line and the lockup's footer row.
  `<dir>` is the cache that `node
  scripts/build-sign-art.mjs --masters <dir> --cache <dir>` keeps
  (`plate-{sign}.png` and `cut-{sign}.png`), which is not in the repository;
  without it `--only-pair-art-cards` and `--only-art-cards` leave the
  published pair cards alone and say so. `scripts/lib/pair-art-card.mjs` puts
  the picture together and holds its geometry, the disc middles measured on
  the clock faces included; `scripts/pair-art-card.test.mjs` checks the plan
  for all 78 pairs (the clock face, the two lit discs and the order) and
  measures the discs again on the published paintings. Its ceiling is 6 MiB
  (`SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES`): the 5.14 MiB they
  weighed when first drawn, rounded up to the next 2 MiB; as published they
  weigh 5.27 MiB, and each card stays under the art cards' 300 KB. Not in the drift job (libvips and Chromium output);
  `verify-og-cards` checks them, the folder and the ceiling)
- `public/assets/og/v8/tool/chart-twins-20261203.jpg` ← `npm run data:og --
  --only-chart-twins-card` (the English /chart-twins/ page's art card,
  owner-chosen 2026-11-26 and redrawn 2026-12-03 (owner-chosen from mockups):
  two birth chart wheels of the same size side by side on the right,
  `public/assets/art/chart-twins-wheels-1200.webp` from
  `scripts/build-wheel-art.ts`, two published People charts that share a Sun
  and a Moon sign, never named on the card, with a faint glow in Pisces' hue
  and no filter, a Sun disc in Leo's hue and a Moon disc in
  Cancer's, the kicker, headline and line, and the lockup's footer row;
  `--only-art-cards` draws it with the rest. A JPEG under the art cards'
  300 KB budget, counted in the v8 folder's 12 MiB; words, art placement and
  shade live in `src/lib/og-art-cards.mjs`, which `og-art-cards.test.ts`
  holds to the page. Not in the drift job (Chromium output);
  `verify-og-cards` checks it. The /share/chart-twins/ page shows it when a
  link carries no share (`src/server/result-preview.ts`). The v2
  `og/v2/tool/chart-twins.png` and the 2026-11-26 card on the twin cameos
  painting, `og/v8/tool/chart-twins.jpg`, stay published byte for byte for
  links already shared (`REPLACED_CHART_TWINS_ART_CARDS`, counted in the same
  ceilings))
- `public/assets/og/v8/{es,fr,it,pt,ru}/tool/chart-twins-20261203.jpg` ← `npm run
  data:og -- --only-localized-chart-twins-cards` (the same card on the
  Spanish, French, Italian, Portuguese and Russian chart twins pages,
  owner-approved 2026-11-26, with the localized route in the footer;
  `--only-localized-art-cards` draws them with the rest and neither redraws
  the English one. A long headline line steps down to the English card's
  measure. Spanish, French, Italian and Portuguese take the headline and line
  from their `og.tools.chart-twins` card copy, the line without its word for
  "verified"; the kickers and the Russian words are written in
  `src/lib/og-art-cards-copy.ts`, and all reach the generator through
  `og-art-cards.locales.mjs`. The Russian card is a painting, so it sits here
  rather than in the 16-colour `og/v2/ru/` family, set in EB Garamond
  Cyrillic and Golos Text in the Russian frame; `/ru/chart-twins/` reaches it
  through the route's `artCard` in `src/strings/seo.ru.mjs`, and the v2
  `og/v2/ru/tool/chart-twins.png` stays in that family, published for links
  already shared, as do the 2026-11-26 cameo cards under the plain name
  `chart-twins.jpg`. Counted in the localized cards' 12 MiB; not in the drift
  job; `verify-og-cards` checks them)
- `public/assets/og/v8/thesis.jpg` ← `npm run data:og -- --only-thesis-art-card`
  (the thesis page's art card, owner-chosen 2026-11-27: the page's own
  painting of the old astronomical clock, `public/assets/art/zodiac-clock-1280.jpg`,
  on the right, fading into the void, and on the left the twelve canonical
  sign discs in one row, Aries to Pisces (the icons' 128px tier), the kicker,
  the headline "Why Zodiacs Matter" on two lines, the line, and the lockup's
  footer row; `--only-art-cards` draws it with the rest. The kicker and the
  line are the thesis film's first two sentences word for word, from
  `filmScript()` in `scripts/build-thesis-film.mjs`, and `og-art-cards.test.ts`
  holds them to it; words, art placement, shade and disc row live in
  `src/lib/og-art-cards.mjs`. A JPEG under the art cards' 300 KB budget,
  counted in the v8 folder's 12 MiB. Not in the drift job (Chromium output);
  `verify-og-cards` checks it. `public/thesis/index.html` names it in
  og:image, twitter:image and the Article's image with one alt text. The v2
  `og/v2/thesis.png` stays published, in the v2 family, for links already
  shared)
- `public/assets/og/v8/tool/{key}.jpg` and, for the thirteen first-round
  cards redrawn on 2026-11-28, `tool/{key}-20261128.jpg` (30 single page
  cards in use) ← `npm run
  data:og -- --only-art-page-cards`, or `--only-art-page-cards=<key>` for
  named cards alone, so the published ones keep their bytes (owner-delegated decisions, 2026-11-27:
  /birth-chart/ with its someone-else and three-dimensions pages, /today/,
  /rising-sign/, /big-three/, the /birthday/ hub, /tools/, the /learn/ hub
  only, /sky-calendar/, /saturn-return/, /c/ (`compatibility-invite`),
  /baby-zodiac/, /mercury-retrograde/ with its 2027 page, and /transits/;
  owner-chosen from mockups 2026-11-28: /moon-sign/, the /compatibility/ hub,
  the /horoscopes/ hub (the es and pt hubs too) and /numerology/, the three
  astrology cards with the thesis card's row of the twelve canonical sign
  discs above the kicker and the numerology card without it (numerology is a
  separate tradition); and, owner-approved mockups of 2026-11-28 (the third
  round, each with the same row of discs): /moon-phase/, /full-moon-calendar/
  and /eclipses/ (each with its 2027 page), /retrogrades/, /solar-return/,
  /lunar-return/, /your-sky-wrapped/, /learn/how-to-read-a-birth-chart/,
  /occasions/, /chart-of-the-day/ (its dated editions too), /group-charts/
  and the /people/ hub (each person's page keeps its own card); and,
  owner-directed 2026-12-08, /apps/chatgpt/ (`chatgpt`): the sky fact card's
  photograph of Mercury under its retrograde loop
  (`public/assets/card-art/photo/mercury-retrograde-1200.webp`) with the
  plugin's own picture (`plugins/zodiacs-sky/assets/icon-v3.png`) above the
  kicker in place of the row of discs.
  The thirteen first-round cards were redrawn (owner-approved, 2026-11-28)
  with the same words and type sizes, the row of discs on each, and new art:
  eleven generated photographs (Higgsfield: the Sun over the Earth's limb, a
  star rising over the sea, the Sun, Moon and Earth in a row, twelve pastel
  candles, a silver armillary sphere, a month of Moons, Saturn,
  two crescent Moons, a pastel star nursery, Mercury, Jupiter with a moon's
  shadow; the twelve candles, one per sign, also carry the 29 cusp birthday
  cards), for /birth-chart/ the full wheel with houses, angles and a transit
  ring, and for /learn/ the same wheel closer with four italic labels (signs,
  planets, houses, aspects). Replacing a published card: the redrawn card takes a new dated
  name beside the old one (`-20261128`, as the homepage card's
  `home-20261019.jpg`), pages and share fallbacks point at the new name, and
  the old file stays published byte for byte (`REPLACED_ART_PAGE_CARDS`,
  `REPLACED_BIRTHDAY_ART_CARDS`), checked by `verify-og-cards` and counted in
  its folder's ceiling. A card redrawn again takes a later date the same way
  (`RESTAMPED_ART_PAGE_CARDS`): the learn card is `tool/learn-20261130.jpg`,
  its "aspects" dot on an aspect line inside the house ring, and
  `tool/learn-20261128.jpg` stays published beside it; the Mercury
  retrograde card is `tool/mercury-retrograde-20261208.jpg` (2026-12-08), on
  the owner's picture of Mercury under its retrograde loop, the page's hero
  picture (`public/assets/art/mercury-retrograde-1200.webp`), and
  `tool/mercury-retrograde-20261128.jpg` stays published beside it.
  Their art: thirteen generated photographs (Higgsfield; a crescent Moon, the
  Venice clocktower's zodiac dial, a silver dial with a dark numbered ring,
  and for the third round the Moon's phases along an arc, a full Moon, a
  retrograde loop against the stars, a total solar eclipse, the Sun's limb in
  violet light, a Moon rising from the sea, Jupiter and Saturn, a star atlas
  under a loupe, a crescent Moon with the evening star, and four instant
  photographs of anonymous people with their faces hidden) cut to 1200px WebP
  in `public/assets/art/`, and three pictures of the site's own chart wheels
  (the compatibility hub's two, the chart of the day's one, the group
  charts' five, the birth chart card's full wheel and the learn card's
  labelled one: `compatibility-wheels-1200.webp`,
  `chart-of-the-day-wheel-1200.webp`, `group-charts-wheels-1200.webp`,
  `birth-chart-wheel-1200.webp`, `learn-chart-anatomy-1200.webp`, and the
  chart twins card's two wheels of the same size, `chart-twins-wheels-1200.webp`) ←
  `npx vite-node --script scripts/build-wheel-art.ts` (the real `Wheel.tsx`
  with published People charts, named in the script, never on the cards;
  the birth chart wheel draws the developer demo's published preset chart
  with Placidus houses and the sky of one fixed instant through the transit
  ring's `renderTransitOverlay`; the learn picture adds its labels in EB
  Garamond italic from `public/fonts/`, each dot placed on the part it names
  as found in the drawn wheel (a sign disc, a transiting planet, a house
  number, an aspect chord), so a change to the wheel moves the dots with it;
  it also draws two page pictures from the birth chart card's wheel, the
  birth chart page's closing panel (`birth-chart-closing-wheel`, dimmed to
  60% by the page) and the Learn cover (`learn-cover-anatomy`, the labelled
  wheel at 6:5, AVIF and WebP, owner-approved 2026-11-29), at the widths
  `src/lib/art.ts` serves;
  Chromium output, so not in the drift job; rerun it when the wheel or those
  charts change, then redraw the cards). One
  template, `artPageLayout` in `build-og-void.mjs`: the page's own painting on
  the right, a small accent in the sign hues or the canonical discs, kicker,
  two-line headline and line; every card's art, accent, words and alt text
  live in `src/lib/og-art-cards.mjs`, and `og-art-cards.test.ts` holds the
  words to the pages and their v2 cards. Counted in the English cards' 12
  MiB. The es/fr/it/pt pages that showed the English v2 card show the
  English art card; Russian keeps `og/v2/ru/`. `ogImageForPath` reads each
  tool's `artCard` in `seo.en.mjs`; the share fallbacks in
  `src/server/result-preview.ts` copy the paths and alts as literals
  (`SHARE_FALLBACK_ART_CARDS`), held equal by its test)
- `public/assets/og/v8/pair/{a}-{b}.jpg` (78 sign pairs, same-sign included;
  2026-11-27: the two sign paintings of the time facing each other, the first
  mirrored, the two discs, "Compatibility, {element} with {element}", "{A}
  and {B}"; its own 10 MiB ceiling). Since 2026-12-10 the pages show the
  cards in `og/v9/pair/` (above); these stay published byte for byte for
  links already shared (`REPLACED_PAIR_ART_CARDS`), checked by
  `verify-og-cards`, and no run draws them again: the paintings they were
  drawn on are no longer in `sign-art/`, and the layout that drew them is in
  git history
- `public/assets/og/v8/birthday/{month-day}-20261128.jpg` (the 29 cusp dates
  of `birthdays.json`) ← `npm run data:og -- --only-birthday-art-cards`
  (2026-11-27, redrawn 2026-11-28 on the birthday hub card's candles: both
  signs' discs, "{A} or {B}, by year", "Born on {date}"; its own 4 MiB
  ceiling, which also counts the sundial cards `birthday/{month-day}.jpg`,
  kept published for links already shared)
- `public/assets/og/v8/learn/chinese-zodiac/{animal}.jpg` (12) ← `npm run
  data:og -- --only-chinese-zodiac-art-cards` (2026-11-27: each animal's own
  painting with the guide's kicker, headline and line from
  `src/data/chinese-zodiac.ts`; its own 2 MiB ceiling; the localized animal
  pages keep their home cards). All four families: JPEGs under the art
  cards' 300 KB budget at the qualities in `ART_PAGE_CARD_QUALITY`, drawn
  with the rest by `--only-art-cards` (the pair cards only when it is given
  `--sign-art-cache <dir>`); not in the drift job (Chromium
  output); `verify-og-cards` checks each family, its folder and its ceiling.
  The v2 `og/v2/tool/*.png` and `og/v2/pair/*.png` cards stay published and
  verified, byte for byte, for links already shared, and the pages not in
  these rounds (the learn guides that borrow the learn card, the moon journal
  and the retrogrades for-you page that borrow theirs, the Russian pages and
  the rest) keep their current cards
- `public/assets/og/year-sky/v1/2027.jpg` ← `npm run data:og -- --only-year-sky-card`
  (the share card for /your-2027-sky/; words in `OG_EN.yearSky`. Not in the
  drift job (Chromium output); `verify-og-cards` checks it)
- `public/assets/og/astrofolio/v6/faces.jpg` ← `node
  scripts/build-astrofolio-share-card.mjs` (Astrofolio's one evergreen share
  card, owner-chosen 2026-09-24: Chromium paints the twelve sign frames of
  `public/assets/fomo/fomo-film-av1.mp4` around the wordmark band, signed
  with the brand lockup since v6. A JPEG under a 300 KB budget because it is
  a photograph; `verify-og-cards` checks it, and it is not in the drift job
  because Chromium's decode is not byte-stable across platforms. v5 and the
  seasonal `og/astrofolio/v4/{sign}.png` cards stay published for links
  already shared; the season stamp no longer rewrites the page's share image)
- `public/assets/brand/end-card/` ← `npm run data:end-card` (the two-second
  1080 × 1920 end card for short videos and its last frame: Chromium draws
  the ring settling into the lockup from `src/lib/brand-lockup.mjs`, and the
  system's ffmpeg encodes it. Not byte-stable, so not in the drift job;
  `scripts/end-card.test.mjs` checks it. Rerun it when the lockup changes)
- `public/assets/thesis/film/` ← `node scripts/build-thesis-film.mjs` (the thesis's
  32-second silent film "Why the zodiac lasts", 1280 × 720 in H.264 and AV1
  with its poster, and a 1080 × 1920 cut ending on the brand end card. Every
  number on screen is read from `public/thesis/thesis-charts.json` and
  `thesis-seasons.json` by `filmScript()`, which refuses to render when a
  sentence stops being true; each scene shows its source. Chromium draws each
  frame from its time alone and the system's ffmpeg encodes it. Not
  byte-stable, so not in the drift job; `scripts/thesis-film.test.mjs` checks
  it. Rerun it when those data files or the sign shapes change)
- `public/assets/pulse.json` / `distribution.json` ← weekly cron workflows
- `docs/phase5/people-pilot/index-demand.json` ← `node
  scripts/build-people-index-demand.mjs --refresh` (pinned twelve-month
  Wikimedia reader-demand proxy; offline drift check uses `--check`)
- `docs/phase5/people-pilot/copy/*.json` and `depth-report.json` ← `node
  docs/phase5/people-pilot/tools/compose-copy.mjs` (released copy is frozen;
  approved article fixes use `--migrate-articles`, and the offline frozen-copy
  invariant/depth-report check uses `--check`)
- `src/data/people.json` ← `node scripts/build-people-pilot.mjs` (sources:
  reviewed manifest, index policy, demand evidence, composed copy and
  computed charts; offline drift check uses `--check`)
- `public/registry/index.html` (the hub shell, beyond the Aura marker
  region above) ← `node scripts/build-registry-hub.mjs` (predev/prebuild;
  `--check` for drift)
- `public/astrofolio/index.html` story-first edition region (between the
  `astrofolio-edition` comments, ZOD-427) ← `scripts/astrofolio-edition.mjs`
  (committed on Leo, as the season bag is; `scripts/stamp-astrofolio-season.mjs`
  re-renders both for the season at postbuild. The hydrated half is
  `CampaignEdition` in `src/app.jsx`; `scripts/astrofolio-edition.test.mjs`
  holds the region to the renderer and the two halves to the same words)
- `BUILD-REPORT.md` (repo root) ← `node scripts/build-build-report.mjs` —
  generated output, and a test fixture for
  `scripts/trust-surface-consistency.test.mjs`; several other root docs
  (PLAN.md, SETUP.md, ZODIAC-GAMES.md) are also test-fixture-coupled, so
  never delete or rename a root doc without grepping the test suite first
- `public/precision-preview/{app,worker}.mjs` ← `node
  scripts/build-precision-preview.mjs` (sources `src/precision-preview/`,
  bundling the experimental runtime from `examples/precision-alpha`). Plain
  static files on purpose: nothing in the Astro graph imports them, so no
  consumer page's chunks can move because the preview exists, and
  `report-bundles.mjs` never sees them. `--check` for drift; the site-check
  drift gate runs it
- `i18n-additions.md` (repo root) ← `node scripts/build-i18n-additions.mjs`
- `api/_compute/local-time.mjs` + `local-time.d.mts` ← `node
  scripts/build-compute-local-time.mjs` (the site's local-time resolver from
  `src/lib/compute-api/local-time-source.ts`, bundled with its tables for the
  compute API's function; `--check` for drift, and
  `tests/api/compute-api-local-time.test.ts` rebuilds it byte for byte)
- `api/_compute/compute.mjs` + `compute.d.mts` ← `node
  scripts/build-compute-handler.mjs` (the compute API's handler from
  `src/lib/compute-api/handler.ts`, bundled with the engine and
  astronomy-engine's ESM build so the function loads no engine module at run
  time (F-58); `--check` for drift, and `tests/api/compute-api-bundle.test.ts`
  rebuilds it byte for byte and loads it without module syntax detection)
- `src/lib/compute-api/examples.json` ← `npx vite-node --script
  scripts/build-compute-examples.mjs` (the compute API's documented answers,
  run through the real handler; `tests/api/compute-api-openapi.test.ts` fails
  while it is stale). Its `cite` digests cover receipts that name the
  runtime's tzdb, so generate it on the Node major production runs (24.x)
- `src/data/developer-demo.json` ← `npx vite-node --script
  scripts/build-developer-demo.ts` (the answers /developers/demo/ opens with:
  its preset chart and Mercury questions run through the compute API's
  dispatch, and its two sample charts through the hosted `get_compatibility`
  tool; `--check` for drift, and `scripts/developer-demo.test.ts` runs the same
  comparison, accepting only the runtime a receipt names)
- `docs/platform/programme/LEDGER.md` ← `node scripts/programme-ledger.mjs`
  (source `docs/platform/programme/acceptance-ledger.json`; `--check` for drift,
  `--summary` for the completion figures)
- `src/data/natal-aspect-examples.json` ← `node
  scripts/build-natal-aspect-examples.mjs` (the natal planet-pair pages'
  evidence: synthetic UTC instants run through the birth chart calculation,
  two worked examples and all five feasible geometries per pair, hourly
  birth-time spans; `--check` for drift, CI runs it). The pages are released
  (`src/data/natal-aspects-publication.json`, reviewed 2026-10-25);
  `PUBLIC_NATAL_ASPECTS_PREVIEW=1` matters only if that record is withheld
  again; see `docs/natal-aspects/RELEASE.md`
- `src/data/nasa-event-instants.json` ← `python3
  scripts/build-nasa-event-instants.py` (the planets' sign ingresses,
  stations and the monthly catalogs' exact aspects solved on NASA JPL
  Horizons, DE441, to the second, each row with the engine instants it
  replaces, and the query URLs, retrieval times and SHA-256 of the responses;
  Mercury to Pluto 2025-11 to 2031-05, Jupiter to Pluto over ingresses.json's
  long horizons. It fetches the Horizons tables through
  `scripts/accuracy-audit/horizons_fetch.py`, which keeps the raw responses
  out of git; `--check` needs them on disk, so CI runs the offline
  `src/lib/nasa-instants.test.ts` instead. The pages print these times through
  `src/lib/nasa-instants.ts`; the data files, the event pages' ids and
  publication receipt, and the AI tools keep the engine's instants. Rerun it
  whenever a monthly catalog, ingresses.json, sky.json or the horoscope
  program gains an event, and fetch the responses again past 2031-05)

`public/sw.js` is a caching PWA worker (owner-approved 2026-07-15, WS4
merge decision). Strict invariants: HTML
navigations and wing pages are network-first (a live deploy always wins;
cache is only the offline fallback); `/registry/**.json` identity data is
NEVER served from cache — offline is an honest network failure, not an old
identity verdict; only hashed/immutable assets (`/_astro/`, fonts, icons)
and `/data/` shards are cache-first; caches are versioned per build
(`scripts/build-service-worker.mjs` stamps `CACHE_VERSION` between the
`@build` markers; activate deletes old caches); push stays behind the
build-time flag. Never make any HTML or registry-authority route
cache-first — a caching worker can serve stale static deploys.

CI re-runs the wing generators and fails on drift — always commit regenerated
output together with the source edit.

## Voice rules (new surfaces)

Plain, confident, warm, unadorned — how a literate person actually talks.
Never woo-woo, never salesy, no financial language outside the wing. Say what
the site does, not that it does it "properly"; state computed facts with
degrees and timestamps rather than boasting about them. Banned as smug tells:
"done/computed properly", "shows its work", "like a human", "no mush", "not
vibes", clever sentence-fragment headlines, and mono-caps eyebrow tags on
every section. Chrome should sound like `src/lib/interpretations.ts` — dry,
specific, calm. Canonical labels live in `docs/STRATEGY.md` §4.

## Design system (new surfaces)

"Cosmic Void": near-monochrome cool void + the twelve pastel disc hues as the
ONLY chroma. Display headlines are EB Garamond (`--font-serif`, the `.display`
utility / `.section-head h2`); body/UI is Instrument Sans; data is JetBrains
Mono. No decorative status dots, no gradient/aurora backgrounds, no gold
anywhere (Warm Gilt is retired sitewide). Reserve `.shell`/`.core` bezels
for elevated moments; grids of equal items use the light `.tile`. Kickers are
sentence-case serif-italic (`.kicker`), not mono-caps eyebrows.

The brand signs with one lockup sitewide, the wing included (owner-chosen
2026-10-19): the tilted twelve-dot ring and ZODIACS · ORG, drawn from
`src/lib/brand-lockup.mjs` (DESIGN.md, "Brand Lockup"). Phones keep
ZODIACS | ASTROFOLIO in the top bar, and the favicon and app icons keep the
flat ring (`BrandMark.astro`). No image or lockup draws a sentence-case
"Zodiacs.org" wordmark; published cards under pinned or dated names keep the
design they were published with. On an image made for one person the ring
turns to bring their Sun sign to the front, and only a sign their chart
settles (`tiltedRingDots`, `src/lib/ring-front.ts`); everything else keeps
the brand's own ring, Libra in front.

### Canonical site ending

Every full page ends with the Celestial Colophon footer. Astro pages inherit
`src/components/SiteFooter.astro` through `src/layouts/Base.astro`; static and
generated wing pages use `renderStaticFooter()` from
`scripts/site-footer.mjs`. The sole CSS source is
`src/styles/site-footer.css`; `npm run footer:sync` publishes its byte-identical
copy for static pages. Do not add bespoke full-page footers, dot-separated
language/legal text rivers, or a second footer stylesheet. Small embeds and
transactional or documentation shells may use the sanctioned
`zfooter--compact` variant. Generated TypeDoc pages retain their compact
`engine-sign-rail` ending, styled by `public/sdk/engine/assets/custom.css`;
that dense API-reference exception must stay visually aligned with the
Celestial Colophon and must not spread to product or editorial pages.
`npm run footer:check` enforces the shared sources, generated output, and the
static CSS copy.

## Engine

`src/lib/engine/` computes charts client-side (astronomy-engine + in-house
houses/aspects). `engine/full.ts` is the only BROWSER module allowed to
import `astronomy-engine` (bundle isolation — the homepage must never load
it). One server-only exception since the #108 hotfix:
`src/lib/engine/server-ephemeris.ts` (the calendar function's Node adapter,
CJS interop via createRequire). `scripts/report-bundles.mjs` enforces both
sides — the exact import allowlist AND a marker check that no browser
chunk ever carries astronomy-engine/createRequire; a CI parity test pins
server and browser ephemeris to 1e-12 agreement.
Accuracy is gated by `vitest` test vectors; run `npm test` after any engine
change. Timezone conversion (`src/lib/time/localToUtc.ts`) hands every wall
time to `@zodiacs/engine/geo`, which reads `Intl` from 1970 on and, before
1970, the tzdb history with backzone it ships, with a longitude or without
one; with a longitude, before the zone's local mean time era ended, it reads
the birthplace's own mean time (240 s per degree). Never hand-roll offsets or
keep a copy of the engine's tables. Every caller must
`await prepareLocalTime(date, timeZone)` first with the same date and zone: it
loads the resolver, which no page loads up front, and for a date up to 1970
the zone's history (`src/lib/time/localToUtc-callers.test.ts` checks the call
sites; its one listed exception is the frozen wallet chart, F-83). The compute
API bundles the same resolver (`scripts/build-compute-local-time.mjs`).

## Checks

Sky Watch's private preview lives in `src/ai-tools/watch/`. Its runtime
`integrations/generated/sky-watch.mjs` is generated by `npm run ai:build`;
never edit it manually. It defaults off, requires an authenticated preview
grant and refuses production enablement. See `docs/platform/zodiacs-ai/SKY_WATCH.md`
for lifecycle verification and the remaining OAuth/ChatGPT release gates.

```bash
npm run build && npm run check && npm test
node scripts/check-dist.mjs   # link/artifact integrity over dist/
```

Every build holds the daily edition to today's UTC date
(`editorial:daily:freshness` and `editorial:horoscopes:freshness` in
`prebuild`, `scripts/horoscope-freshness-lib.mjs`). From 00:00 UTC until the
day's edition lands, main still carries yesterday's. In that window an
ordinary pull request's own GitHub Actions checks accept an edition exactly one
day old and say so in a warning (`pullRequestEditionGraceDays`), so their
results are real; nothing else does: not the production build on Vercel, a
push to main, a dispatched or scheduled run, a local build, or a publishing
run's own `publish/` pull request. The merge stays blocked meanwhile: on a
pull request from any branch but `publish/`, whatever its base (one into
another branch can be retargeted to main without a new run), the last step of
Site Check's Build & Check, "Today's edition is on main (merge gate)", reads
main's `daily.json` as main is when the step runs and runs the daily gate on it
with `--strict`, so it fails while that edition is a day old. Build & Check is
a required check, so while it is red GitHub refuses the merge and auto-merge
waits. The step is skipped on pushes, dispatched runs and `publish/` pull
requests, so publishing's runs end as before. A merge in that window would
leave main's checks and the production build red, so the live site stays on
its previous deploy, and move main under the publishing run in flight, which
closes its pull request unmerged (`refuse_moved_base` in
`scripts/publish-through-pr.sh`) and leaves the day's edition to Dias. Nothing
in the pull request needs fixing: once the edition is on main, merge main into
the branch or re-run Build & Check. What the step does not cover: it reflects
the moment it ran, so a Build & Check that finished green before 00:00 UTC
stays green after it and a merge or auto-merge can still go ahead on it (read
main's edition again before merging after midnight); a pull request that edits
`site-check.yml`, `scripts/verify-daily-freshness.mjs` or
`scripts/horoscope-freshness-lib.mjs` runs its own copy of the step and of the
gate it runs; and from 22:00 UTC the evening before, while a pre-staged
edition's publishing run is in flight and main's edition is still current, it
passes, so a merge then still moves main under that run.

`.github/workflows/dependency-advisories.yml` runs Build & Check's dependency
audit on main at 12:41 and 19:41 UTC, ahead of the Daily Sky run, and keeps one
issue, "Dependency advisories will block the next daily edition", open while it
fails. A fix to `package-lock.json` has to carry the day's publication record
rebuilt on it, because the lockfile is in that record's generator digest, so it
lands with an edition (#1326, #1394).

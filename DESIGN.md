# Zodiacs.org Design Contract

This file is the brand contract for Open Design / Claude visual polish work on
the new Astro surfaces: homepage, learn, sign guides, calculators, horoscopes,
profile, and tools. The legacy Collect wing has its own handoff in
`DESIGNER_HANDOFF.md` and should not be restyled from this file.

## Core Feeling

Zodiacs.org should feel like a precise celestial tool with editorial restraint:
quiet, dark, literate, trustworthy, and slightly cinematic. It is not a crypto
landing page, not a generic astrology app, and not a loud SaaS funnel.

The approved homepage opening now follows the Ploy-style pattern:
one rounded video surface with the headline over the shaded part of the painting,
a short caption and two clear buttons. On phones the figure sits above the
headline in the same frame. Fit the painting and type to the visible height
so the primary action clears the navigation on short screens.

The headline names the result the visitor gets, following
`docs/positioning/site.md`. For this release the owner selected the twelve
animated signs as the opening film. The chart preview remains interactive.

## Visual System

- Background: cool near-black void, not blue-slate, purple, beige, brown, or
  gold.
- Chroma: the twelve pastel zodiac sign discs are the accent system. Avoid
  adding new accent families.
- Typography: Instrument Sans for UI and large sans hero display, EB Garamond
  for editorial section headings, JetBrains Mono only for computed data.
- Surfaces: use thin hairlines and restrained depth. Avoid nested cards,
  decorative blobs, aurora gradients, and ornamental status dots.
- Motion: slow, functional, and behind `prefers-reduced-motion`. Motion should
  never become the message.
- Imagery: real zodiac/celestial artifacts, chart surfaces, sign icons, and
  computed-result previews. No vague stock mysticism.

On 17 December 2026 Dias approved a midnight sky gradient for the 2027
Almanac cover on screen and for its shared images. The folio says
"Your 2027" and prints on white paper. Shared images say "My 2027"
and close with the lockup alone. The link travels with the share.

## Brand Lockup

One lockup wherever the brand signs its work (owner-chosen 2026-10-19): the
tilted twelve-dot ring and ZODIACS · ORG. Its numbers live in
`src/lib/brand-lockup.mjs`, and every surface draws from them.

- The ring: the twelve sign dots seen tilted, as a carousel on an ellipse,
  nearer dots larger and opaque, far ones small and faint, in deeper tones of
  the sign hues so it reads on dark and light surfaces (viewBox
  `-2 4 28 16`). It is 2.625 times the type size wide (7:4) and sits three
  quarters of the type size before the words. The signs go round it in
  zodiac order, Libra at the front and Aries at the back. It is still, with one exception: on the birth chart's
  Sun card it turns once to the Sun sign when the chart finishes (docs/MOTION.md,
  "The ring turn"). The
  site's nav and footer show it as one shared image,
  `/assets/brand/tilted-ring.svg`, rather than drawing it inline twice:
  inline, the two rings put the daily horoscope page a round trip past the
  Lighthouse gate's 2.5 s LCP.
- Your sign at the front: on an image or card made for one person the ring
  turns to bring that person's Sun sign to the front, keeping the zodiac
  order, so the opposite sign sits at the back (`tiltedRingDots(front)`).
  That is the chart cards and sheet, the solar return, the chart link
  preview, the compatibility card and preview (the first person's sign) and
  a Zodiac Games card (its sign), and the Sun card of a full birth chart; and in the assistant, the birthday,
  horoscope, two-chart, chart-twin and famous-chart cards and the birthday,
  horoscope and compatibility link previews. Only a sign the chart settles is used
  (`src/lib/ring-front.ts`): a chart without a birth time born near a sign
  boundary keeps the brand's own ring. Everything else, the nav, footers,
  OG cards and every image not made for one person, keeps Libra in front.
- The words: ZODIACS · ORG in EB Garamond 400 capitals at 0.2em tracking and
  line height 1. Live text is written "Zodiacs·org" and capitalised by the
  stylesheet, and its link is named "Zodiacs.org"; images draw the capitals.
  The dot (U+00B7) is muted, with 0.2em on either side so it sits centred
  between the words; ORG is weight 500, a step dimmer than ZODIACS.
- Sizes: 13px in the nav, on the cards and on the share pages; 16px in the
  footer; 20px on 1200 × 630 images and on the portrait export cards. Other
  formats scale from these.
- Everywhere, the wing included: the desktop nav, the footers, the share
  pages, every share and export image, the OG cards, emails and the assistant
  cards. Two exceptions, by the owner's choice (updated 2027-01-01): on phones
  the top bar keeps ZODIACS | ASTROFOLIO on wing routes while consumer astrology
  pages show ZODIACS alone (keeping Astrofolio in the menu, and in the footer on
  pages that are not tools), and the
  favicon, website install icons and the bio page's
  orbit emblem keep the flat ring (`BrandMark.astro`), which reads better
  small. Cards already published under a pinned or dated name keep the
  design they were published with, and a new family takes the lockup: the
  Registry's v4 lot and hub cards, Astrofolio's v6 Faces card and
  Terminal's v7 card (2026-10-19) replace the v3, v2, v5 and v6 files on the
  pages, and those stay published for links already shared. The homepage,
  the sign guides and the horoscopes moved to the art cards below.
- The Zodiacs plugin's profile picture is the twelve sign glyphs in coloured
  circles on the dark background, chosen by the owner on 7 November 2026 in
  place of the tilted ring of 27 October. It applies to the plugin only; the
  website favicon, install icons and bio emblem keep their existing flat
  ring. The 512 × 512 picture is `plugins/zodiacs-sky/assets/icon-v3.png`,
  and `scripts/build-plugin-avatar.mjs` copies it to a fresh versioned public
  address, `/assets/ai/brand/zodiacs-avatar-v3.png`. The `/apps/chatgpt/`
  share card shows it above its kicker, unchanged, as the listing does
  (owner-directed, 2026-12-08).
- In motion: the end card for short videos (`npm run data:end-card`), two
  seconds at 1080 × 1920 in which the ring spins, slows to the brand's own
  front and settles beside the words, a little above the middle of the
  frame, clear of the apps' side buttons.
- The dot belongs to the mark, so the rule against middle dots in copy does
  not apply to it. No image or lockup uses a sentence-case "Zodiacs.org"
  wordmark; in running text the name stays Zodiacs, or Zodiacs.org.

## Art Share Cards

The homepage, the twelve sign guides and their horoscopes share as art cards
(owner-chosen 2026-10-19): each is laid out the way its page opens, with the
names and the homepage headline in EB Garamond and the lockup in the footer
row.

- The homepage card keeps the full width of the v6 poster at three
  quarters of its size, nudged right so its left edge fades in from the void,
  the Sun medallion and the planets at the top, the sign discs from Cancer to
  Scorpio climbing to the top right with their figures above them, under the
  hero's scrim, with the hero's headline and the first half of its caption.
  A disc that comes within 12 px of a letter is dimmed where it sits, as the
  scrim dims the discs behind the words of the 2026-12-07 card, and a deeper
  shade lies behind the words; the discs clear of them keep their light. The
  localized cards use the same cut in their own words, each dimming the discs
  near its own words. Every page without a card of its own shows it too.
- A sign guide's card is its hero: the sign's art panel on the right in the
  hero's shade, and on the left the sign's pastel disc, drawn large (144 px,
  the owner's call, so it reads when a chat app shows the card small), the
  kicker ("The first sign of the zodiac"), the name, its one line and "The
  Sun sign for birthdays from …", the words the guide prints.
- Each sign's seven horoscope pages (today, tomorrow, the week, the month,
  love, career and the year) share in the same layout, with the horoscope's
  kicker and line in place of the guide's ("Daily horoscope", "What matters
  today, with one useful move.").
- JPEGs under 300 KB, because the art fills the picture, in
  `/assets/og/v8/` (`npm run data:og -- --only-art-cards`). Their paths,
  words, crop and the heroes' art and shade live in `src/lib/og-art-cards.mjs`,
  and tests pin the published crops and shading. The v2 homepage, sign and horoscope
  cards stay published for links already shared.
- The Spanish, French, Italian and Portuguese homepages, sign guides and
  (Spanish and Portuguese) daily horoscopes have the same cards in their own
  words, as their pages print them: the localized hero's headline and the
  first half of its caption; the sign's name, the first sentence of the
  guide's opening line and its dates (the localized heroes carry no kicker);
  and "Horóscopos" over "Aries hoy". A long line steps down until the column
  fits. Each locale's homepage card is its fallback too.

## Voice

Plain, calm, warm, and specific.

Use:
- "Get your free birth chart"
- "See your horoscope"
- "private in your browser"
- "birth date, time, and place"
- "what it means"

Avoid:
- "whole chart" as the emotional lead
- technical sky phrasing on consumer pages
- insider profile terminology in visible product copy
- crypto or market language outside `/registry/`
- hype, urgency, scarcity, financial framing
- "vibes", "mush", "like a human", "done properly", "shows its work"
- decorative mono-caps eyebrow labels on every section

## Homepage Polish Direction

Preserve the approved top hero structure:

1. Fixed nav pill above the hero.
2. Large rounded video frame. The astronomical clock shows the planets,
   zodiac figures and sign discs together. The source is named in `src/pages/index.astro`.
3. Poster fallback, a frame of the same film.
4. H1: one promise about the result the visitor gets. The words live in
   `src/pages/index.astro` and are pinned by
   `scripts/home-first-paint.test.mjs`; docs/positioning/site.md says
   what they must do.
5. Caption: what is free, what is private, what is in plain words.
   Precision describes the calculated positions only, never the readings.
6. Primary button to `/birth-chart/`.
7. Secondary button to `/horoscopes/`.
8. A zero-input example, a drawn chart or the sky ticker, visible within
   the first scroll on phones.

Polish may refine spacing, type scale, contrast, crop, responsive rhythm,
button treatment, and section-to-section flow. Do not replace the hero concept
with a split layout or a generic marketing section.

## Assistant Cards

The cards Zodiacs draws inside ChatGPT and Claude (the occasions panel's
seven cards in `src/ai-tools/occasions-panel/` and the horoscope panel in
`src/ai-tools/horoscope/`) are one family, built from the shared kit in
`src/ai-tools/card-kit/` (`parts.tsx`, `card.css`, `hue.ts`, `words.ts`).
Many people meet Zodiacs through a screenshot of one, so every card has to
read as Zodiacs on its first screen and stay legible at phone size.

Every card is a keepsake (owner-chosen 2026-10-18, direction C of the share
moments review, "the art as a keepsake"): its first screen is the art, the
signs, the title and the verdict with one action, and the rest folds away.
Since 0.7.4 (built 8 December 2026 at the owner's request, after the 0.7.3
card audit) the first screen is compact: at 760px wide with every fold
closed, each card fits 760px, and the daily horoscope, whose three
paragraphs stay readable at once, fits 1160px (`tests/ai-cards-qa.ts
--strict-074`). On that first screen each line is said once: the title is
never repeated as the verdict.
Anatomy, top to bottom (use only the parts a card needs, in this order):

1. The nameplate: the brand lockup (see Brand Lockup above) at 13px, the
   tilted twelve-dot mark (`card-kit/mark.tsx`) and ZODIACS · ORG, linking to
   zodiacs.org. Always first, inside the card, so a cropped screenshot still
   says where it came from. The mark is still: nothing on the card moves on
   its own.
2. The keepsake head: the hero art as a band across the top (see Artwork
   below), the pastel sign discs of the signs the card is about set inside
   its faded foot (one disc per sign, no outline and no shadow, 44px), then
   centred under them an italic EB Garamond kicker in the card's sign hue
   ("Two charts compared", "Life milestones"), a 36px serif title (names
   when the person gave them, otherwise the card's own title) and one or two
   muted meta lines. A forecast's or score's "Reading confidence NN%" label
   sits bold in the meta line, apart from its sentence, never inside the
   verdict; numerology and tarot never show one. A date, time and place in the meta line read as
   a sentence ("Saturday, 18 September 2027 at 16:30 in Lisbon, Portugal"), with
   the time and place in ink, exactly as the person gave them. Without a time
   the card says how the sky was read ("No time given, so the sky is read at
   noon UTC."). A card about no sign (life milestones, the sky calendar)
   shows no disc, and a Moon that changes sign that day shows none.
3. The hero row, centred: a figure when the card has a number, beside a 22px
   italic serif verdict, and one muted line, a single sentence, centred
   under them; the rest of that text opens the fold. A score is an 88px
   ring (92px at 530px and below) filled to the score with a conic sweep
   from the first sign's hue to the second's, the number in serif and "out
   of 100" under it, and the label "60 out of 100" for assistive
   technology. An age sits in a plain ring. Cards without a number show the
   verdict alone. A date search leads with the best day's rating as the
   verdict and the next two days in one line under it ("Then Sunday 13 June
   (82) and Friday 18 June (79)."), with every best day first in the fold.
   The good day finder keeps its ranked days above the hero row, in compact
   44px rings, because they are its answer. Two friends, family members or
   colleagues compared lead with how the two tend to interact and, when
   neither is a famous person, one question to ask each other ("Ask each
   other: ..."). Their card names communication as its one score, in the
   meta line, and shows no score ring, verdict, attraction or long-term
   stability, in the fold or its copy: those are read for partners.
   Next steps, between the hero and the fold: the answer's next step as one
   or two one-tap questions in the person's own words (`card-kit/chips.ts`),
   each at least 44px tall and at most 60 characters, two to a row on a wide
   card and one to a row on a phone. A tap sends the question to the chat as
   the person's own message (ChatGPT's `sendFollowUpMessage`, else MCP
   Apps' `ui/message`); where the host takes neither, the words are copied
   or shown to type. The next step's full sentence opens the fold.
4. The fold: one disclosure between hairlines, "More from this reading",
   with a muted line saying what it holds ("Both charts, the score in three
   parts, the 8 closest contacts and a copy of the card"), on one line with
   the label on a wide card and cut short with an ellipsis, and a plus that
   turns into a minus when open. It holds everything past the first screen,
   in this order where the card has them:
   - Sign chips (pastel disc, name, one detail line), two across, stacked at
     530px. The small pastel icon discs stay the mark for chips and list
     rows; they are never replaced by artwork.
   - Number tiles: up to three, flat tone, label under a serif number. No
     bars and no filled tracks.
   - Words: a serif insight line; reasons as a list between hairlines with
     small dots in the card's hue; facts as label and value rows with
     hairlines between rows only. Clock times and degrees are set in
     JetBrains Mono. Long lists show the first few rows and fold the rest
     behind their own disclosure ("4 more contacts").
   - Links to people's pages, then "Copy the card" as an underlined text
     button with its status line.
   The horoscope keeps its day and focus pills on one row (it wraps on a
   phone) and its reading open on the card, then its one-tap questions, then
   "Why this reading?" as its fold, holding the sky behind the reading and
   "Copy reading". Its sign picker opens the twelve signs 1.2 seconds after a
   sign-less result even when the host never says whether the reader is
   under 18, and the reading that comes back stays softened.
5. Actions, never more than two in view: the main one as a pill in ink with
   a small arrow in a circle ("Share the reading", "Share this birthday",
   "Share your chart twins", "Share this chart", "Share your milestone",
   "Open printable card", "Subscribe in your calendar app"), and a second as
   underlined text with an arrow ("Open both charts", "Open the 3 May page",
   "Share the sky calendar"). Both open on zodiacs.org. A card with a share
   link leads with it, except the sky calendar, whose first job is the
   subscription; its page link moves into the fold. The horoscope's share
   link follows the day, focus or week on screen.
6. The fine print in small muted text, then, outside the card, the panel's
   one-line privacy footer.

Story pictures (owner's picks, 2026-10-18): each share link's page offers
"Save the picture for your story", a 1080 × 1920 JPEG of the same result
(`/api/og/{kind}-story`, from the share query alone). The art runs across
the top and fades into the void; the lockup sits at 28px in a pill under the
apps' top bar (296px down); the words end 380px above the bottom, clear of
the reply bar, with the way to try it and the address. Compatibility shows
the score as a trophy (linked wheels, the discs, a 400px ring, the
verdict, the two Sun signs); the sky calendar shows its event as a quote (B: the
Sky dial, the event in large italic behind a rule); a date, a birthday and a
horoscope are keepsakes (C), a date keeping its score small, so a low score
never headlines a wedding. The drawn arrow stands in for the text arrow,
which the renderer's fonts lack.

Send today's card (owner-approved 2026-12-10, mockup 3 of ZOD-462): on a
phone, Today's ending card has one button, a pill in ink with a small arrow
in a circle, that opens a sheet with the horoscope story picture of the day
for the reader's sign. Send hands it to the phone's own share sheet (the
file and the link where the browser can share files, else the link, else
the link copied); "Save picture" keeps it; "Or send someone theirs" with the
twelve sign circles switches the sign. The sheet's script and the picture
load on the tap (`src/lib/today/send-card.js`). The link is the horoscope
share page's, with the sign and the date and nothing else. That page, for a
day's reading, is the friend's landing (`src/server/horoscope-landing.ts`):
the card that was sent (the sign's card painting, its circle, its name,
"Sent to you", the lead line in large type over the rest of the passage, and
"Sun-sign reading. Reading confidence 40%."), then "And yours?" with the
twelve signs in a grid of four, each opening Today on that sign
(`/today/?sun=leo`, which Today remembers as the picked sign and takes out
of the address). A week's, month's or year's link keeps the plain page.

Chart twins, a famous chart and a life milestone (owner's picks,
2026-10-18; built 2026-10-20). Their links carry no birth date: chart twins
carry the Sun sign and a settled Moon sign, and the server matches the
twins from the directory as the tool does; a famous chart carries the
person's slug; a milestone carries its kind, ordinal, age and first and last
days. Their previews keep the cards' frame. Chart twins (B) set the first
twin as a quote behind a rule in the Sun's hue, "Taurus Sun, like Audrey
Hepburn", in the birthday preview's words, with "14 famous people share
this Sun or Moon" under it; its story is a keepsake (C). A famous chart (A)
shows the name large, "Cancer Sun at 13.5°" in italic and "Painter, born 6
July 1907", on the Sun sign's panel, in its preview and its story. A life
milestone (A) shows the age in the cards' plain ring in the hue of the
sign its planet rules, the milestone ("First Saturn return"), whether it
is "Coming up" or "Under way now" on the day the link opens, and its dates;
its story is a keepsake (C) that keeps the ring small beside them. As with
the birthday's "A birthday", the pictures do not say "your" to the friends
who see them; only the way to try it does ("Find your chart twins", "When
is yours?"). On the chat cards a long pair of names steps the title down
(31px past 26 characters, 27px past 40; 29 and 25 at 530px and below), so
the main action stays on the card's first screen.

Artwork:

- Use one painting when a card is about one sign. For a birth chart,
  show the Sun, Moon and Rising signs with labels. Show the possible Moon
  signs when birth time matters and leave an unknown Rising sign unknown.
  A sign pair uses the orbit illustration from the compatibility guide.
  A comparison of two birth charts and Chart Twins use the linked wheels
  with the full rims visible above the badges. The wheels are illustrative.
  A cusp birthday shows candles and both possible sign badges. A solar
  return shows the Sun. Keep the paintings and their glyphs upright.
- Where a sign panel does not fit, the cards use their own pieces. Since
  0.7.0 (the owner's picks of 1 December 2026) these are photographs and
  chart wheels in the site's photographic look, not paintings, in
  `public/assets/card-art/photo/<key>-1200.webp`: `astrocartography` (the
  Earth, half day and half night), `retrograde` (a looped light painting),
  `good-days` (a planner with star stickers on three days), `vedic-signs` (a
  moon lamp with jasmine), `numerology` (the numbered dial), `milestones`
  (Saturn), `sky-calendar` (a month of Moons; also the occasions panel's
  empty state), `chart-twins` (two linked chart wheels, drawn by the site's
  own wheel) and `wedding` (photo booth strips of wedding day details, with
  no faces, so the card fits any couple),
  and `chart` (one whole chart wheel) for a chart card with no sign to show.
  The sky fact check (0.7.3; the owner's picks of 8 December 2026) shows
  `mercury-retrograde` (the owner's own picture: Mercury's cratered horizon
  under the loop of its retrograde) for Mercury's retrograde, `retrograde`
  for any other planet's, and `moon-phase` (the site's full Moon, cut close)
  for a Moon phase. The same picture of Mercury goes on the retrogrades for
  you card when Mercury leads it (since 0.7.4, always when Mercury alone is
  asked for), on an explainer about Mercury's retrograde, and on a Mercury
  retrograde's share image and story; Venus and Mars, and an explainer about
  retrogrades or stations in general, keep `retrograde` there.
  Good days and Vedic signs always show their own piece, with or without a
  birth date. A piece the site already had is kept only where it was made
  for the same subject (numerology, Saturn, the month of Moons, the full
  Moon); the rest are new, in two registers: quiet sky and object
  photographs, and direct flash still lifes with star stickers for the
  everyday answers. No gold or brass, a near-black ground, the subject
  centred, 3:2, no text, and people only as adults with their faces hidden;
  the owner's picture of Mercury keeps its own warm colours. The October 2026 brass illustrations are retired.
  Keep them out of designs, previews and future artwork selections.
  Sources and job ids are in
  `docs/platform/zodiacs-ai/CARD-ART.md`.
- A photograph has no daylight twin. On the dark host theme it fades into
  the card on every side, as the paintings do. On the light theme a dark
  picture cannot fade into a light card, so it sits whole in a rounded frame
  (16px), like a photograph laid on the card, and on a phone it keeps the
  card's side margins (`src/ai-tools/card-kit/photo-art.css`).
- Light and dark twins: every sign panel has a daylight
  twin with the same subject, figure, framing, camera and spotlight, painted
  on warm parchment and cream instead of the night: the dark one shows in
  the dark host theme and the daylight twin in the light theme. The twins'
  720px masters are `public/assets/card-art/<key>-light-720.webp`. The card carries both twins and
  the stylesheet shows one by the same host-theme rules as the colour tokens
  (`data-theme` from the host, else `prefers-color-scheme`), so nothing
  swaps after paint and the hidden twin is never decoded. The cards'
  own pieces are photographs with no twin: they keep their dark picture in
  both themes, framed on the light one (above).
- Faded edges, no frame: a painting fades into the card on every side in
  both themes, and a photograph does on the dark theme, through two crossed linear masks with an eased ramp
  (`mask-image` with the `-webkit-` prefix, `mask-composite: intersect`).
  There is no plate, radius, hairline, shadow or vignette around the art,
  and no edge of a picture shows. The ramps are set per layout with
  `--fade-l`, `--fade-r`, `--fade-t` and `--fade-b` (shares of the width and
  height), about a quarter on each side for a single panel. The dark twin is
  shown at saturate .92 and brightness .86, the daylight twin at saturate
  .94. It is decorative (empty alt, hidden from assistive technology) and
  no text is ever set over it; only the sign discs overlap its faded foot.
  In the keepsake head it runs across the top: on desktop, since 0.7.4, as a
  band up to 420px wide, centred, at 21:9 (a pair as two 7:6 panels); at
  530px and below it runs to the card's edges at 4:3 (a pair as two 4:5
  panels). It fades about a sixth on the sides and top and almost a third at
  the foot, where the discs sit. The picture the host theme shows loads at
  once, at high priority; the hidden twin is never fetched.
- Size budgets: following the owner's 26 October sharpness concern, the panels
  load only the visible art from immutable, owned `zodiacs.org/assets/`
  URLs. Dark sign panels use the 1200px AVIF, and the daylight twins and
  four card pieces use their 720px WebP masters. The art URL carries only
  the static piece name, never a person's name, birth details or score.
  The host resource policy allows that one origin. Since 0.7.4 the fonts
  load from it too: each face from `zodiacs.org/fonts/`, which the site
  serves with `Access-Control-Allow-Origin: *`, with the same bytes inline
  and added from script only for a face that fails (`scripts/lib/
  panel-fonts.mjs`), so a sandbox that allows no data: fonts has nothing to
  report. Sign discs, scripts and styles remain inline. This keeps the occasions
  and horoscope panel HTML near 338 KB and 324 KB respectively, below their
  600 KB build budget. Every image has its width and height set and decodes
  asynchronously. `node scripts/build-card-art.mjs` still makes the older
  400px and 480px AVIF variants and the dark JPEGs used by share images;
  the current chat panels use the larger published masters.
- Add a card photograph to `CARD_ART_PHOTOS` in `scripts/build-card-art.mjs`.
  Use `--photo-masters <dir> --only <key>` and `--photo-share --only <key>`,
  then check the panel and share image budgets. Document the source in
  `docs/platform/zodiacs-ai/CARD-ART.md`.
- Each share image uses one full-width illustration. Use linked wheels
  for comparisons and invitations, a single wheel for Big Three and cusp
  birthdays, and individual sign paintings for single-sign readings.
  On compatibility guides and their link previews the orbit drawing
  shows each sign once. The full-width share backgrounds keep the site's
  oval spotlight (ArtFrame's radial vignette), and a shade from the left
  (.94 of the void at the edge, .72 at 42% of the width, .1 from three
  quarters on) carries the words. This is the one place type sits over
  art: every line measures 5:1 or better against the art behind it, across
  all twelve sign panels and both pieces, with the longest kickers.

Colour and theme:

- Dark host theme: the Cosmic Void card, `#16191f` on `#0d0f13`, a 1px
  `#34394a` hairline, 18px radius (16px at 530px), 24px padding (20px/18px
  on phones), ink `#eef1f7`, muted `#a0a8ba`. The kicker and markers use the
  pastel hue itself.
- Light host theme: the same layout on white with `#d8dbe4` hairlines, ink
  `#161922`, muted `#565e72`. Kicker text uses a deeper tone of the same hue,
  computed in `hue.ts` to read at 4.5:1 or better on white; rings, discs and
  dots keep the pastels.
- A card's hue is its subject's sign: the Sun sign (two charts: the first
  person's Sun, then the second's), the sign a milestone's planet rules,
  Scorpio and Cancer for the sky calendar. No other chroma in the interface
  and no gold accents; the artwork's own brass stays inside the picture. The
  only gradients are the score ring's sweep and the art's edge fades.

Words: plain and specific, as on the site. Scores, ratings and forecasts are
stated plainly as astrology's reading; never a guarantee, and nothing about
money or health. No em or en dashes and no middle-dot separators in card
copy: ranges read "20:13 to 20:57", lists use commas. Text a card shows but
does not own (published people copy, sign table ranges, tool notes) passes
through `plain()` in `words.ts` at display time; the tools' output and the
released contract stay byte-for-byte. No zone IDs or ISO dates on a card.

Share images: `src/server/result-preview.ts` draws five cards' keepsakes at
1200x630, as the owner picked on 2026-10-18 (direction C for each): the art
across the whole picture, the brand lockup top left at 20px (the tilted
mark and ZODIACS · ORG, as on the cards), and at the bottom left the
pastel sign discs, the kicker in the first sign's hue, the serif title and
one line.

| Card | Image | Kicker, title, line |
| --- | --- | --- |
| Two charts | `/api/og/compatibility-image` | "Two charts compared", "Taurus and Leo" (Person A and Person B when a sign is not known), "60 out of 100. A good match, with some work to do"; never a name: an older link's first names are dropped |
| A date | `/api/og/occasion-image` | "The sky on the day", "Our wedding", "69 out of 100. A good day for it"; never names or a place: an older link's are dropped |
| A birthday | `/api/og/birthday-image` | "A birthday", "3 May birthdays", "Taurus Sun" (a cusp date: both signs, "On the cusp of Aries and Taurus"); with a famous birthday, "Taurus Sun, like Audrey Hepburn" |
| Sky calendar | `/api/og/sky-calendar-image` | "Sky calendar", "The sky in your calendar", "Mercury retrograde, Sat 24 Oct to Fri 13 Nov." (no disc: it names no sign, as on its card) |
| A horoscope | `/api/og/horoscope-image` | "Horoscope for Saturday 17 October", "Leo", the reading's own line for the sign ("For Leo, …") and "Sun-sign reading. Reading confidence 40%"; a month's or year's ("Horoscope for November 2026", "Horoscope for 2026") quotes the published reading's first sentence of 150 characters or fewer |
| The big three | `/api/og/big-three-image` | "The big three", then a row for each with its disc: "Leo Sun", "Aries Moon" or, in italic beside an empty ring, "Moon sign undetermined", and "Libra rising" only when it is known; the Sun's panel faces the Moon's when the Moon is settled |
| Chinese zodiac | `/api/og/chinese-zodiac-image` | "Chinese zodiac", "The Horse", "Its element is fire, and Horse years are yang" in italic (the animal's own element, from its Earthly Branch, the same in every year of it), the animal's traditional associations. Never a year: one asked about could be a birth year, and a year's element with its animal names the year. The animal's own piece (`public/assets/art/chinese-zodiac/`) is a plate on the right, drawn around where the animal stands, faded into the ground on its left; no disc |
| An invitation | `/api/og/invite-image` | "An invitation", "Compare our charts", "Taurus and Scorpio. Two birth charts, read together." on the two Sun signs' panels facing each other; its page leads to the private invite at `/compatibility/invite/` |

A card that shows a forecast or a score prints its "Reading confidence NN%"
(`src/ai-tools/reading-confidence.ts`) under its line in the cards' muted ink,
24px on the preview and 30px on the story: a horoscope's 40% whenever it
quotes a published reading, and a compatibility score's or a date's from the
link's own `c`, which carries only a value the rule gives for that reading
(55, 60, 70 or 75 for two charts; 55 or 70 for a day). A link made before the
label opens as it did, without one. The big three, the Chinese zodiac and an
invitation forecast nothing and carry no label. Their stories with two panels
fade out above the panels' lower edge.

Their links (`src/lib/share-results.ts`, `src/ai-tools/share-links.ts`)
carry only what the picture shows, and the server checks the last three
against the site's data before drawing: the birthday table (a link naming
a sign the date never has is refused), the sky calendar's events, and the
published horoscope window, whose line it quotes, so no text travels in a
link. A birthday's link carries the month and day, never the year; its
picture names the first famous person the site publishes for the date, as
the date's page lists them (oldest first), with "like" only when the line
names the Sun sign they had, and its page links their chart. A
horoscope that has left the window keeps its picture with the sign's dates
as the line; a link to a day or week after the window's latest is refused,
since nothing is published for it yet, and a week's link names its Monday.
The scores' parts, the date's place and a reading's first passage stay on
the share page and in the link's title and description. They are sent as
JPEG at quality 90, about 90 to 130 KB: as PNG the full-width
art comes to 650 to 850 KB, over WhatsApp's 600 KB limit for a link preview
image. Every line measures 5:1 or better against the art behind it, across
all twelve signs.

Checks before a card change ships: `node scripts/build-card-art.mjs` when
art changes, then `npm run ai:build`, `npm run ai:package`,
`npm run ai:check`, `npm run ai:test`, both browser drives
(`tests/ai-occasions-drive.ts`, `tests/ai-horoscope-drive.ts`),
`tests/ai-cards-qa.ts` (contrast, art in the theme's twin, faded on every
side, with no text over it, overflow,
keyboard, reduced motion), and full-length captures of every card at 760px
and 390px in both themes with `tests/ai-cards-capture.ts` (share images:
`tests/ai-share-images-capture.ts`). Each panel stays self-contained (no
network requests) and under its 600 KB build budget; motion stops under
`prefers-reduced-motion`.

## Guardrails

- Keep `src/lib/engine/full.ts` as the only direct `astronomy-engine` importer.
  The homepage must not load the ephemeris bundle.
- Do not edit generated output directly.
- Do not pull legacy Collect styling into new Astro pages.
- Do not introduce a third-party visual framework for this polish pass.
- Preserve accessibility: one H1, keyboard-visible buttons, readable contrast,
  reduced-motion behavior, and no content trapped inside decorative media.

## Verification

Run these before handoff:

```bash
npm run check
npm run build
npm test
node scripts/check-dist.mjs
node scripts/report-bundles.mjs
```

Also visually inspect:

- Desktop: 1280 x 720 and 1440 x 900.
- Mobile: 390 x 844 and 430 x 932.
- Reduced motion enabled.
- Homepage first viewport with the next section peeking below.

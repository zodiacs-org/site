# Card art

The assistant cards' own artwork, beside the site's twelve sign panels
(`public/assets/sign-art/`). Each piece is kept as a 720px master,
`public/assets/card-art/<name>-720.webp`. The sky calendar, milestones and
twins pieces also have 1200px masters made from their original Higgsfield
portrait files. `node scripts/build-card-art.mjs`
makes the small variants the panels inline and the JPEGs the share images
read. The rules for using art on cards are in `DESIGN.md` ("Assistant
Cards", Artwork).

## The cards' own pieces since 0.7.0: photographs and chart wheels

Dias chose these on 1 December 2026 in place of the brass pieces below. Each
is one dark picture with no daylight twin, in
`public/assets/card-art/photo/<key>-1200.webp`, with a share copy in
`public/assets/card-art/share/photo-<key>-1200.jpg`.

| Piece | Picture | Used on | Source |
|---|---|---|---|
| `astrocartography` | The Earth, half day and half night | The astrocartography card | Higgsfield job 08d8a7f7-d3bd-4396-8e69-87cffdd4261c |
| `retrograde` | A looped light painting ending in one bright point | Every retrograde but Mercury's: the retrogrades for you card, share image and story for Venus and Mars, and the sky fact check's card for any other planet | Higgsfield job 8ef1a665-603c-4167-9739-b6aed44e490e, with the site's `retrograde-loop` picture as its shape reference |
| `mercury-retrograde` | Mercury's cratered horizon under the loop of its retrograde, the Milky Way at the upper right | Mercury's retrograde (0.7.3): the sky fact check's card, the retrogrades for you card when Mercury leads it, and the retrogrades for you share image and story | The owner's own picture, supplied on 8 December 2026 (1024 x 576; to rebuild, name it `mercury-retrograde-source.jpg`). Its loop sat too near the top for the card's top fade, so 62 rows of its own sky go above it (`PHOTO_SKY`) before the 3:2 cut around the centre; the loop then sits between 20% and 28% of the height |
| `good-days` | An open planner with star stickers on three days | The good days card, with or without a birth date | Higgsfield job 2d5f659f-e654-40db-8aaf-d7d8b35de3bf |
| `vedic-signs` | A moon lamp with jasmine and star confetti | The Vedic signs card, whichever sign leads | Higgsfield job 2d1b4025-d1cf-4cf4-a5ca-6b3362a02cad |
| `wedding` | Two photo booth strips of wedding day details: linked hands with rings, a bouquet, confetti, two rings on a palm. No faces | Wedding and anniversary cards and their share images | Higgsfield job 26415831-9fad-4472-9529-e6454fd3805d. The owner's second pick, on 1 December 2026, in place of strips showing a couple (job 35683863-60cc-42cf-8029-931b598c368d), so the card fits any couple |
| `numerology` | The numbered silver dial | The numerology card | Kept from the site: `numerology-dial`, cut from 30% of its width to the right edge |
| `milestones` | Saturn and its rings | The life milestones card and its share image | Kept from the site: `saturn-rings`, cut from 34% |
| `sky-calendar` | A month of Moons | The sky calendar card and its share image, the occasions panel's empty state, share images with no Sun sign | Kept from the site: `moon-month-grid`, cut from 37% |
| `moon-phase` | The full Moon, close, its limb at the left | The sky fact check's card for a Moon phase (0.7.3) | Kept from the site on 8 December 2026: `full-moon`, the /full-moon-calendar/ photograph (`art/hero/full-moon-wide-1440.webp` is its whole frame), cut from 30% |
| `chart-twins` | Two linked chart wheels | The chart twins card and its share image | `scripts/build-wheel-art.ts`: two published charts with the same Sun and Moon signs |
| `chart` | One whole chart wheel | A chart card with no sign to show, and the readings and feature panels' empty states | `scripts/build-wheel-art.ts`: the birth chart card's wheel |

The generated photographs follow the recipe of the site's photographs of
28 November 2026: Higgsfield, 3:2 at 2k (each job's record holds the
generator and its settings), a prompt that
opens "Fine art ... photograph, centred composition:", names the subject, and
closes with "Background pure near-black (#050608)", the palette (silver, pale
periwinkle and the pastel hues, no gold and no orange) and "No text, no
logos, no watermark". The everyday answers (good days, Vedic signs, weddings)
use the direct flash still life register of the People page picture, with
holographic star stickers. People appear only as adults with their faces
hidden. A piece the site already had is kept only where it was made for the
same subject; its full-size original is on the storage branch
`claude/art-masters-20261128`. The generated originals are not in the
repository (the job ids above find them in the Higgsfield history), and
neither is the owner's picture of Mercury. The website's Mercury retrograde
pages show the same picture: `scripts/build-mercury-retrograde-master.mjs`
derives their hero's original and their share card's picture from it.

To rebuild: put each generated original in a folder as `<key>-source.png`
beside the four site originals (`numerology-dial.webp`, `saturn-rings.webp`,
`moon-month-grid.webp`, `full-moon.webp`) and the owner's picture as
`mercury-retrograde-source.jpg`, run `node scripts/build-card-art.mjs --photo-masters
<folder>`, then `npx vite-node --script scripts/build-wheel-art.ts --only
card-art/photo` for the two wheels, then `node scripts/build-card-art.mjs
--photo-share`, then `npm run ai:build`. `--only <key>,<key>` after either
`--photo-masters <folder>` or `--photo-share` writes just those pieces, so a
new piece needs only its own original. A changed picture under the same
name does not change a panel's bytes, so decide whether cached copies matter
before reusing a name.

The first round of options for these cards, fifteen brass paintings, was
rejected by the owner and is not used anywhere.

## Vespro sign panels and link previews, 14 December 2026

The twelve panels come from the approved film's studio layers. Aries, Taurus,
Gemini and Leo use Loggia. The other eight use Volta. The C++ compositor
keeps the beaded pastel symbol and figure together, even when the wall
moves independently in a phone card. The active homepages request muted
inline playback after the poster paints and the frame is visible. Reduced
motion, constrained data and a saved pause leave the sources detached.

To reproduce the stills, unpack the private Vespro panels studio archive.
Compile panels.cpp with C++20 and the CoreGraphics, CoreFoundation, ImageIO
and Accelerate frameworks on macOS. Run the executable beside input/.
Selection.tsv lists the final studio layers and pairs.txt preserves the
left-to-right order from pairArtLeftToRight. The resulting masters/
contains a 1800 by 1200 panel for each slug, a shallower phone composition
and its two layers, 78 upright diptychs and a wide band for Today and Learn.
Use these commands from the site checkout with the master directory as DIR.

    node scripts/build-vespro-panels.mjs "$DIR"
    node scripts/build-sign-art-avif.mjs
    npm run data:og -- --only-home-art-card
    npm run data:og -- --only-localized-home-art-cards
    npm run data:og -- --only-vespro-guides
    npm run data:og -- --only-v10-art-cards
    npm run data:og -- --only-pair-art-cards --sign-art-cache "$DIR"
    npm run data:og:verify

V10 contains the sign, horoscope and pair cards. Localized guides and
homepage previews use dated v8 names. Earlier preview URLs keep their own
files. The clock-based builders and sources below document the previous
edition. Do not use them to refresh the current sign art.

## The twelve sign paintings (2026-12-09, archived)

The site's sign paintings (`public/assets/sign-art/`) and the closer cut the
phone cards show (`public/assets/sign-card/`, still and in two layers) are put together by
`node scripts/build-sign-art.mjs --masters <dir>` from pieces generated on
Higgsfield (model `nano_banana_3`, PNG, thinking level high). The originals
are not in the repository. Each can be downloaded again from its job and
saved in `<dir>` under the name below.

| File in `<dir>` | What it is | Job |
| --- | --- | --- |
| `plate.png` | The clock face with its band of ten discs and its hand, 8k | `590ba50e-80ec-4815-9a03-386e895b9a10` |
| `fig-aries.png` | Ram | `1c587991-80a2-439d-9a4a-bc173aebc3ad` |
| `fig-taurus.png` | Bull | `78db2dab-712b-4cc3-9726-9d458632bc60` |
| `fig-gemini.png` | Twins | `219664ae-c2e5-4cc1-8fc3-9d51a900674f` |
| `fig-cancer.png` | Crab | `e9a23979-7dc1-4bae-9208-3f26204bbc3a` |
| `fig-leo.png` | Lion | `6159d065-1e4b-46da-a1b1-ea6ca0ddfa5b` |
| `fig-virgo.png` | Maiden with wheat | `cb01273e-33ee-41a9-8d11-eb443f4e5fec` |
| `fig-libra.png` | Scales alone, no figure | `d56a6b70-5515-4927-b2e7-6d29fdda2130` |
| `fig-scorpio.png` | Scorpion | `946df1af-1a9f-4a1b-b985-5146924eed20` |
| `fig-sagittarius.png` | Centaur archer | `647c79e8-7669-448d-abae-a9704011358e` |
| `fig-capricorn.png` | Sea-goat | `74d4a46b-2570-4955-9d0c-e939b4b6ea4c` |
| `fig-aquarius.png` | Water bearer | `a0b0a79b-ddfc-4e61-8e85-6a8d5724a726` |
| `fig-pisces.png` | Two fish | `e5c6d796-f453-4ebc-9bc8-ca037cc68a4f` |

Each figure was generated at 4k from that sign's earlier painting as the
reference image, with this prompt (the bracketed parts per sign):

> The same sculpted bas-relief [figure] as in the reference image ([colours
> and parts], [facing]), isolated: lifted off its plate and photographed
> alone against a pure, flat, featureless black background, hex 000000. Same
> three-quarter view as the reference. The whole figure is in frame with a
> clear black margin on every side, nothing cropped. Soft museum raking light
> from the upper left, crisp fine detail. No plate, no stars, no ring, no
> lines, no scrollwork, no shadow or glow on the background, no text.

What the script does with them:

- Cuts each piece out of its black background.
- Finds the ten discs on the clock face, keeps each disc's photographed
  light (gloss, edge shading, focus) and repaints it with the brand hue and
  the canonical glyph (`public/assets/sdk/zodiac-icons/circle/`) of the sign
  that sits there. The generated discs had wrong hues and uneven glyphs;
  painted this way every run of signs along the band is exact.
- Sets the figure under the band, over its cast shadow. The clock hand is
  the photograph's own and stays where it was photographed.
- Writes the phone card a second time as two layers: the clock face alone
  with spare picture round the card's cut (`<sign>-dial-900.webp`), and the
  figure with its shadows on a clear ground (`<sign>-figure-720.webp`). Laid
  one on the other they make the still card. On Today and the Signs tab, in
  browsers with scroll-driven animations and for readers who have not asked
  for reduced motion, the clock face turns 3.2 degrees clockwise under the
  still figure over the first 240px of scrolling, about the centre of the
  circle its band of discs lies on; on a 390px phone the discs travel about
  37px in the first 170px. The figure's shadow stays with the figure. Every
  other browser and reader gets the still card, and only it is fetched. The
  script refuses to write the layers if the turn would show an edge of the
  picture on any card shape or bring a disc under a figure;
  `src/lib/sign-card-glide.mjs` holds the numbers and the CSS
  (owner request, 2026-12-09).

Three more pieces were generated for a Today card whose hand moved to the
reader's disc with a Moon on the band, built and taken out again at the
owner's request on 2026-12-09. The script does not use them: the clock face
without its hand (`b1d235db-fec1-41a6-ba93-6346fd1ac0b3`), the hand alone
(`b23c91d8-d343-44f3-853a-e1e5ad8d2c5d`) and the Moon alone
(`ce49bced-9fe9-46c1-a793-40ce5a4e9ebf`).

Rules the pictures follow, from the owner's review of the samples: dark, in
the manner of the earlier paintings; flat discs with no raised rims, each
carrying its sign; an arrow hand, as on the homepage; aged bronze, never
gold accents; Libra is the scales alone.

The daily shorts (`scripts/build-daily-shorts.mjs`, which the event shorts
share) read the 1200px painting each time they run, so they show these
paintings; since 2026-12-09 they draw it from 160 px above the frame, so the
figure stands where the earlier figures stood and the sign's own disc on
the band passes above the top edge, clear of the lockup. The assistant
cards show them too: the dark panels load the paintings themselves, and the
sign panels' daylight twins were put together from the same pieces on
2026-12-09 (below). Of the share cards, the sign guide and horoscope cards
in English, Spanish, French, Italian and Portuguese show these paintings,
and since 2026-12-10 so do the compatibility pair cards (next section).

### The share cards on these paintings

A redrawn share card never replaces a published one under the same name:
the published card stays byte for byte for links already shared, counted in
its folder's ceiling. On 2026-12-09 every card family drawn on the sign
paintings was drawn again and measured. The new cards are about 10% heavier
than the ones they replace, because the band of discs adds detail. Only the
localized sign guides fitted beside their published cards, so they took
dated names in the same folder; for the English sign guides and horoscopes
and the Spanish and Portuguese horoscopes the owner approved, the same day,
a folder of their own, `og/v9/`, with its own ceiling:

| Family | Cards | Published (v8) | Drawn again | Where | Ceiling | Done |
| --- | --- | --- | --- | --- | --- | --- |
| es, fr, it, pt sign guides | 48 | 3.70 MiB | 4.06 MiB | `og/v8/{locale}/sign/{slug}-20261209.jpg` | v8 localized, 10.66 of 12 MiB | yes |
| English sign guides | 12 | 0.94 MiB | 1.04 MiB | `og/v9/sign/{slug}.jpg` | v9, 10.16 of 12 MiB | yes |
| English horoscopes | 84 | 6.63 MiB | 7.27 MiB | `og/v9/horoscope/{slug}[-{surface}].jpg` | the same | yes |
| es, pt daily horoscopes | 24 | 1.67 MiB | 1.86 MiB | `og/v9/{locale}/horoscope/{slug}.jpg` | the same | yes |
| Sign pairs | 78 | 5.43 MiB | 5.27 MiB | `og/v9/pair/{a}-{b}.jpg`, in a new layout (2026-12-10) | v9 pairs, 5.27 of 6 MiB | yes |

`npm run data:og -- --only-v9-art-cards` draws the v9 folder alone, and
`--only-art-cards` and `--only-localized-art-cards` draw it with the rest.
The v9 ceiling, `SIGN_PAINTING_ART_CARDS_MAX_TOTAL_BYTES`, is what the 120
cards weighed rounded up to the next 2 MiB. The v8 cards they replaced stay
in v8 under their plain names (`REPLACED_SIGN_PAINTING_ART_CARDS`,
`REPLACED_LOCALIZED_SIGN_PAINTING_ART_CARDS`), so v8's English cards still
weigh 11.19 of 12 MiB and its localized cards 10.66 of 12 MiB.

Every card drawn again stayed under the 300 KB a card may weigh (the
largest was 97 KB), at the same JPEG quality as before. The sign and
horoscope layout needs no change for these paintings: each figure shows
whole. The pair layout did not: it mirrored the first painting, so the
band's glyphs read backwards, and the two figures met or overlapped in the
middle (Cancer with Cancer, Taurus with Cancer). So the pair cards waited a
day for a layout of their own.

### The pair cards (2026-12-10)

Dias chose the pair layout from mockups on 2026-12-10. Each card shows one
clock face, not mirrored, so its glyphs read the right way round. It is the
painting of the sign halfway between the two signs, the shorter way round
the zodiac, so the pair's two discs sit either side of the middle disc; those
two are lit and every other disc is dimmed under a soft circle of the void,
the two lit ones lifted a little (Dias's pick, 2026-12-10: the others dimmed
at 58%, the lit ones brightened by 1.25, and a lighter shade along the card's
top edge, numbers in `PAIR_ART` and `PAIR_ART_CARD_SHADE`). A
sign with itself takes its own clock face, with its one disc lit. Below the
band the two figures stand in the order the lit discs read, facing each
other, the left one mirrored, sized to the same area, on one baseline, as
close as a 24 px gap allows, and made a little smaller at a time until both
stand clear of the band. The words on the left are as before.

`scripts/lib/pair-art-card.mjs` puts the picture together from the pieces
`node scripts/build-sign-art.mjs --masters <dir> --cache <dir>` keeps: the
twelve clock faces (`plate-{sign}.png`) and the twelve figures cut out
(`cut-{sign}.png`), none of them in the repository. `npm run data:og --
--only-pair-art-cards --sign-art-cache <dir>` draws the 78; without the
cache no run draws them. The disc middles were measured on the twelve
clock faces, which differ only where the discs are. The mockups placed them
at even angles round the band, which left a bright edge beside some dimmed
discs, because the band is photographed in perspective, so the cards use the
measured places. `scripts/pair-art-card.test.mjs` checks the plan for all
78 pairs and measures the discs again on the published paintings.

In 15 pairs the shorter way round runs from Pisces to Aries, so the band
reads the two signs in the other order from the page. Dias said yes on
2026-12-10 to the figures following the band there too, so discs and figures
read the same way: on the Gemini and Aquarius card the Aquarius disc is on
the left and the water bearer stands on the left, under it. The card's words
(the headline, the two small discs above the kicker) keep the page's order,
and the alt text names the figures left to right as they stand
(`pairArtLeftToRight` in `src/lib/og-art-cards.mjs`).
`scripts/pair-art-card.test.mjs` names the 15.

The 78 cards weigh 5.27 MiB in `og/v9/pair/`, under a ceiling of their own,
6 MiB (`SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES`), and the largest is
74 KB. The cards on the earlier paintings stay in `og/v8/pair/` under their
plain names (`REPLACED_PAIR_ART_CARDS`), 5.43 of 10 MiB.

## Homepage hero film (2026-12-09)

The homepage hero in every language (English, the translated homes and the
Russian home) shows the picture Dias approved on 2026-12-09, as a poster
with a short film that fades in over it, the way the earlier film did. The
film and posters in use are v6: the film approved on 2026-12-09 with the
Cancer circle's glyph laid level, patched frame by frame in the approved
clip, with no new generation. v5, with the glyph as generated, stays
published. None of the originals are in the repository; each can be
downloaded again from its job.

| Step | What it is | Job or script |
| --- | --- | --- |
| Picture | The clock face, 10880 x 6120 PNG: Higgsfield `nano_banana_3`, 8k, 16:9, thinking level high, three reference images (the earlier clock face, the sign figures, the disc order) | `7a70eecb-a9ee-44df-ab2e-c9cd409bf5ca` ("hero13") |
| Ornament | One bronze star with a scroll on each side, 5440 x 3060 PNG, same model at 4k | `66f87eb5-1cd6-4eb2-8f85-1babd58ee653` |
| Approved picture | The ornament laid into each of the six gaps between the circles (screen blend) and the Cancer glyph laid again (next row), every other pixel untouched | `node scripts/build-hero-picture.mjs --picture <hero13.png> --ornament <ornament.png> --out <hero.png> --start-frame <start.jpg>`; with `--keep-cancer` it reproduces the picture approved on 2026-12-09, the v5 film's start frame, pixel for pixel |
| Cancer glyph | The picture turns every glyph with the band, and at the Cancer circle the canonical glyph turned that way (31 degrees) reads as the number 69. The script fills it in from the enamel round it, keeping the enamel's light and grain, and lays the canonical glyph from `public/assets/sdk/zodiac-icons/circle/cancer.png` again, level with the circle's long axis (6 degrees off level in the picture), foreshortened as the circle is, in the same ink, at Gemini's and Leo's stroke weight and with the photograph's edge measured at that spot. Only pixels inside the circle change | `cancerGlyph` in the same script, its numbers in `CANCER` |
| Start frame | The approved picture at 3840 x 2160, JPEG quality 95 with no chroma subsampling, uploaded to Higgsfield | written by `--start-frame` above |
| Clip | Kling 3.0 (`kling3_0`), image to video from the start frame, mode `4k`, 5 s, 16:9, sound off, cfg 0.5, no prompt enhancement: 3840 x 2160, 121 frames at 24 fps | `e50a3bc1-8ced-4f28-9d43-e2ab47698965` |
| Cancer glyph in the clip | The clip was made from the picture with the 69, so every frame gets the same fix, with no new generation: the script follows the Cancer circle through the clip (one homography a frame, then moved by the generated glyph's own offset), fills the glyph in from that frame's enamel, so the glint that crosses the circle keeps moving, and lays the canonical glyph where the picture script lays it, in that frame's ink and with the edge the generated glyph has in that frame. Only pixels inside the circle change; every other pixel of every frame decodes as the approved clip's, which the script checks. The result is lossless H.264 (qp 0), the same size, frame rate and frame count. Needs python3 with numpy and opencv-python-headless (pip), and ffmpeg | `python3 scripts/build-hero-clip-cancer.py --source <clip.mp4> --out <clip-cancer.mp4>`, its numbers in `CLIP`, `CANCER`, `TRACK`, `FOLLOW` and `PATCH` |
| Film and posters | v6: the clip with the Cancer glyph laid level, forward and back, 240 frames, 10 s, H.264 and AV1 at 1920 x 1080; posters cut from its first frame (v5 was cut the same way from the clip as generated) | `node scripts/build-hero-film.mjs --source <clip-cancer.mp4>` |

The picture's prompt:

> A real photograph of a monumental antique astronomical clock face: the same
> object as reference image 1, with the same deep black enamel, aged dark
> bronze, low warm museum lighting, rich blacks and crisp photographic
> sharpness. Closer and looser framing than reference 1: the camera is
> nearer, so the zodiac ring sweeps through the frame as one broad arc from
> the lower left to the upper right and only seven signs are in view; the
> rest of the ring runs out of frame. Inner band: seven flat pastel enamel
> discs set flush into the black band, with no raised rims, collars or frames
> around them, each carrying its black zodiac glyph, in true order exactly as
> in reference image 3: Taurus, Gemini, Cancer, Leo, Virgo, Libra, Scorpio.
> Middle band: one large sculpted bas-relief figure above each disc, in cream
> and soft pastel enamel with aged bronze details, exactly the figures of
> reference image 2: bull, twins, crab, lion, maiden holding wheat, a plain
> pair of balance scales with no ribbons and no person, scorpion. Outer band,
> upper left: four large planets as polished pastel enamel spheres set into
> the band, each as large as a zodiac disc: a crescent Moon, Venus, banded
> Jupiter, ringed Saturn, leading up to the bronze Sun face at the top. Lower
> right: the inner dial, with two long slender bronze clock hands tipped with
> arrowheads sweeping out from the centre, one of them crossing the ring and
> pointing at the Leo disc. The far left of the frame is calmer and darker.
> Deep rich blacks, strong contrast, fine crisp detail, gentle depth of field
> at the far edges. A photograph, not a painting. No text, no lettering, no
> numerals.

The ornament's prompt:

> A single small flat ornament photographed straight on against a pure,
> flat, featureless black background, hex 000000: one aged dark bronze
> eight-pointed star in the centre, flanked on the left and right by a fine
> slim symmetrical engraved bronze scroll flourish, like a filigree inlay
> from an antique astronomical clock. Wide and low: the whole ornament is
> about four times wider than tall and fills most of the frame width. Dim
> warm museum light, aged dark bronze with soft worn highlights, not shiny,
> not yellow gold. Flat inlay, almost no relief. Nothing else in the frame,
> no shadow or glow on the background, no text.

The clip's prompt:

> Slow, smooth cinematic camera move over an antique astronomical clock in a
> dark room. The camera glides gently and steadily along the curved zodiac
> band in a slight arc, as if the great dial turns a few degrees. A soft warm
> glint of light travels slowly across the aged bronze and along the flat
> pastel sign circles. The clock itself stays exactly as in the image: every
> circle keeps the same zodiac symbol, crisp and unchanged; the relief
> figures, the planets in the outer ring, the sun face and the two arrow
> hands keep their exact shapes. Calm, quiet, slow. No new objects, no text,
> no people, no camera shake, no flicker.

How it moves, like the earlier film: the camera turns slowly along the band
in a slight arc while a soft glint of light passes from circle to circle,
then the film plays back to its first frame (the earlier film was made the
same way, 5 s forward and 5 s back). Every circle's symbol was checked frame
by frame and stays crisp and unchanged. The same prompt on Kling 4.0 at 4k
(job `9a51b86f-3b7b-418e-8974-6c78b3bacd9c`) was not used: it moved twice as
fast and the picture darkened to half its brightness over the clip. The two
clips cost 75 credits.

Rules the picture follows, from the owner's review: dark; flat sign circles
with no raised rims, each carrying its symbol; planets in the outer ring;
arrow hands like the earlier hero; aged bronze, never gold. The film must not
change the picture.

Since 2026-12-10 the homepage's share card and the four localized homepage
cards (`og/v8/home-20261210.jpg` and `og/v8/{es,fr,it,pt}/home-20261210.jpg`:
the v6 poster across its whole width at three quarters, nudged 54 px right
and fading in from the void at its left edge, under the hero's scrim, the
discs that come within 12 px of a card's words dimmed where they sit and a
deeper shade behind the words), /today/'s backdrop (the v6 poster on
wide screens, with a deeper shade beside the wheel, and its whole frame at
720 x 405, `zodiacs-hero-poster-small-v6.avif`, on phones) and /learn/'s
closing panel (the v6 JPEG) show the v6 picture. The crops of the earlier
poster (`src/lib/hero-crops.ts`, also the homepage's three pillar pictures)
and the other cards drawn by `scripts/build-og-void.mjs` still use the
earlier poster, `public/assets/hero/zodiacs-hero-poster.jpg`, which stays
published with the earlier films and every earlier poster, v5 included, as do
the 2026-12-07 share card and the localized `home.jpg` cards cut from it.

## The brass pieces (until 0.6.9), published and no longer used

| Piece | Used on |
|---|---|
| `wedding-hero` | Wedding and anniversary cards and their share images |
| `sky-calendar-hero` | The sky calendar card, the occasions panel's empty state, share images with no Sun sign |
| `milestones-hero` | The life milestones card |
| `twins-hero` | The chart twins card |
| `chinese-<animal>` | The Chinese zodiac share card and its story: the site's own twelve animal pieces (`public/assets/art/chinese-zodiac/<animal>-1920.webp`), kept 16:9 as `card-art/share/chinese-<animal>-1600.jpg` with the share images' dimming (`node scripts/build-card-art.mjs --chinese-zodiac`). No new art: the renderer draws each piece around where its animal stands (`CHINESE_FOCUS` in `src/server/result-preview.ts`) |

Every prompt ends with the same style line, so new pieces match: painterly,
dimmed, one warm spotlight, brass clockwork dials, pastel accents, a frontal
slightly elevated camera, no people and no text.

- **wedding-hero:** An ornate brass clockwork astrolabe dial with interlocking rings, a spotlit bouquet of pale white flowers and two gold wedding rings resting on it, golden-hour glow, peach and lavender accents. Painterly oil-painting style, dimmed overall to about 36 percent brightness with a single warm spotlight on the focal object, ornate antique brass clockwork dials, soft pastel accents, deep shadowed vignette, frontal slightly elevated camera angle, no people, no text, no letters, no numbers.
- **sky-calendar-hero** (since 2026-10-18, Sky dial): an antique astronomical dial, pastel stones round its rim, a pearl crescent Moon and a pearl disc on its hand. Higgsfield job b2c33f1a-7ae7-40bc-bc6e-89fef52d4d52, daylight twin afaafecf-99ab-4932-9de4-209e03c814e8.
- **milestones-hero** (since 2026-10-18, Hourglass): an hourglass of pastel pearl sand in a brass frame, circled by Saturn's engraved gold ring, a few gold stars. Higgsfield job 38c52cdd-b6cb-4de4-824d-887cd91e1643, daylight twin a9e18d38-6b42-4d17-9c16-d14b89508c20.
- **twins-hero** (since 2026-10-18, Twin cameos): two pearl cameo portraits facing each other in ornate gold frames, joined by a small gold star, on dark velvet scattered with gold stars. The one piece with faces, owner-approved. Higgsfield job c849e054-932c-4f0e-a427-731940cfa9f0, daylight twin 4ed01c9b-8289-468b-b2a1-7217b150099f.

The owner replaced the earlier sky calendar, milestones and twins pieces on
2026-10-18, choosing each from three new options generated in Higgsfield as
portrait pieces for the share moments review (their prompts were not kept;
the job ids above find them in the Higgsfield history). Their 720px masters
are 3:2 crops around the subject. The earlier pieces' prompts were:

The three portrait originals and their daylight twins are 1536x2736. To
rebuild their 1200x800 masters, download each job above into a local folder
as `<key>-source.png` or `<key>-light-source.png`, then run
`node scripts/build-card-art.mjs --hires-masters <folder>`. The builder uses
the chosen crop for each piece. Run `node scripts/build-card-art.mjs` next to
regenerate their 1200px share JPEGs. The original PNGs are not published.

- earlier **sky-calendar-hero:** A brass clockwork orrery with small pastel planets on curved arms above a dark dusk horizon, a spotlit crescent moon, faint stars, a ring of twelve tiny pastel dots on its base. Painterly oil-painting style, dimmed overall to about 36 percent brightness with a single warm spotlight on the focal object, ornate antique brass clockwork dials, soft pastel accents, deep shadowed vignette, frontal slightly elevated camera angle, no people, no text, no letters, no numbers.
- earlier **milestones-hero:** A spiral of nested brass gears receding into depth like the passing of years, a single spotlit lavender gear at the centre, mint and peach glints. Painterly oil-painting style, dimmed overall to about 36 percent brightness with a single warm spotlight on the focal object, ornate antique brass clockwork dials, soft pastel accents, deep shadowed vignette, frontal slightly elevated camera angle, no people, no text, no letters, no numbers.
- earlier **twins-hero:** Two identical small antique brass clockwork dials side by side on a dark velvet surface under one shared warm spotlight, their hands aligned at the same angle, pastel mint and lilac enamel inlays. Painterly oil-painting style, dimmed overall to about 36 percent brightness, deep shadowed vignette, frontal slightly elevated camera angle, no people, no text, no letters, no numbers.

## Daylight twins

Every piece, the twelve sign panels included, has a daylight twin for the
light host theme, kept as `public/assets/card-art/<key>-light-720.webp`. Each
twin was generated from its dark piece as the reference image (1536x1024),
with this prompt, so the pair matches:

> Repaint the attached reference image as its daylight twin. Keep exactly the
> same subject, figure, composition, framing, camera angle, scale and
> spotlight position, so the two read as a matched pair. Change only the
> palette and lighting: a bright daylight scene on warm parchment and cream
> with soft gold light and gentle warm shadows instead of the night sky and
> darkness. Keep any pastel zodiac sign icon colours the same. Painterly,
> refined, soft. No people, no text, no letters, no border, no frame. The
> edges of the image should be calm and low detail so it can fade into a
> cream card.

The Libra twin was made a second time with "Keep the woman figure holding
the scales exactly as in the reference" added, to keep its sign's figure.
`node scripts/build-card-art.mjs --masters <dir>` turns the source PNGs into
the 720px masters.

That was how the twelve sign twins were made until 2026-12-09. Since then
they are put together the way the paintings are, so each matches its new
painting: one daylight clock face with each sign's band of discs and its
figure laid on it. The clock face was generated once on Higgsfield (model
`nano_banana_3`, 4k, PNG, thinking level high, job
`d96e36ce-82bd-4648-b7ca-aea69dea0c20`, 4992x3328) from build-sign-art's
painted background with Libra on its middle disc as the reference, with this
prompt:

> Repaint the attached reference image as its daylight twin. Keep exactly the
> same composition, framing, camera angle and scale: the curved band across
> the top with its row of round discs, the small stars between them, the
> engraved star grid with its lines, the scrollwork ornaments and the long
> arrow clock hand at the upper right, every element in the same place and
> the same size. Change only the palette and lighting: a bright daylight
> scene, a warm parchment and cream clock face lit by soft daylight with
> gentle warm shadows, instead of the black night. Engraved lines, stars,
> scrollwork and the clock hand in pale aged bronze and soft warm pewter,
> never gold, no yellow gilding, no shine. Keep the round discs, their
> colours and their sign glyphs exactly as they are. Painterly, refined,
> soft. No people, no text, no letters, no border, no frame. The edges of the
> image should be calm and low detail so it can fade into a cream card.

It cost 2 credits. A first try with a mask over the discs failed on
Higgsfield's side and was not charged. The generated face keeps the
background's geometry to the pixel, so the code lays each sign's discs on
it: each disc takes the brand hue and canonical glyph build-sign-art painted
there, at the daylight disc's brightness and with its light and rim, and
the figure's cut-out stands where the painting has it, lifted a little,
over two soft warm shadows. To rebuild, save the job's PNG as
`clockface-daylight.png` beside build-sign-art's `--cache` output
(`plate-<sign>.png` and `cut-<sign>.png`), run `node
scripts/build-card-art.mjs --sign-twins <dir>`, then `node
scripts/build-card-art.mjs` for the panel AVIFs and the share JPEGs. The
twins keep their names, so the panels' bytes do not change; the files carry
no long cache rule, so a cached copy is checked again on its next load, the
same as the dark paintings they pair with.

## Vespro homepage film, December 2026

The v7 film combines the original Zodiacs pastel icons and painted sign
figures with beaded rings and seven existing generated cutouts. The C++
render reposes the Taurus painting, animates each figure and composites
the backgrounds. Loggia appears behind Aries, Taurus, Gemini and Leo.
The other signs use Volta.

The frescoes are public-domain works. The following links identify the
reproductions in the studio source register, including their individual
credit and licence records. The numbers refer to plates in the private
project. The compositions crop, mirror and recolour those plates.
The supplied reference for plate 120 has no separate photo licence
record in the project.

### Michelangelo · Sistine Chapel

- 4 · [The Creation of the Sun and the Moon, Michelangelo (1508-1512)](https://commons.wikimedia.org/wiki/File:The_Creation_of_the_Sun_and_the_Moon%2C_Michelangelo_%281508-1512%29.jpg)
- 5 · [Michelangelo, Separation of the Earth from the Waters 00](https://commons.wikimedia.org/wiki/File:Michelangelo%2C_Separation_of_the_Earth_from_the_Waters_00.jpg)
- 7 · [Adam na restauratie](https://commons.wikimedia.org/wiki/File:Adam_na_restauratie.jpg)
- 9 · [Michelangelo, Creation of Eve 00](https://commons.wikimedia.org/wiki/File:Michelangelo%2C_Creation_of_Eve_00.jpg)
- 16 · [Даниил](https://commons.wikimedia.org/wiki/File:%D0%94%D0%B0%D0%BD%D0%B8%D0%B8%D0%BB.jpg)
- 17 · [Joel (Michelangelo)](https://commons.wikimedia.org/wiki/File:Joel_%28Michelangelo%29.jpg)
- 20 · [Ezekiel](https://commons.wikimedia.org/wiki/File:Ezekiel.jpg)
- 23 · [CumaeanSibylByMichelangelo](https://commons.wikimedia.org/wiki/File:CumaeanSibylByMichelangelo.jpg)
- 26 · [DelphicSibylByMichelangelo](https://commons.wikimedia.org/wiki/File:DelphicSibylByMichelangelo.jpg)
- 27 · [LibyanSibyl SistineChapel](https://commons.wikimedia.org/wiki/File:LibyanSibyl_SistineChapel.jpg)
- 120 · The Last Judgment, from the reference supplied for the project.

### Raphael Rooms

- 99 · [Raphael - Ceiling of the Selling Room](https://commons.wikimedia.org/wiki/File:Raphael_-_Ceiling_of_the_Selling_Room.jpg)
- 100 · [Raphael - Ceiling of the Room of Eliodorus](https://commons.wikimedia.org/wiki/File:Raphael_-_Ceiling_of_the_Room_of_Eliodorus.jpg)
- 101 · [Perugino - Ceiling of the Room of Fire in the Borgo](https://commons.wikimedia.org/wiki/File:Perugino_-_Ceiling_of_the_Room_of_Fire_in_the_Borgo.jpg)

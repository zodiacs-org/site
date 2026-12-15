# Hindi font plan (staging)

Status: a plan only. No font file is added and nothing in `public/fonts/` or
`src/styles/tokens.css` changes in this pack. `scripts/new-locale/new-locale.test.ts`
expects Hindi to stay "not covered" until the font step, and it does.

## The problem

The site's self-hosted fonts (EB Garamond, Instrument Sans, JetBrains Mono,
plus the Russian Cyrillic faces) contain no Devanagari. `candidates.mjs`
records it: "Not covered. Needs a self-hosted Devanagari family that pairs with
the display serif." Without a font, a Hindi page falls back to whatever the
device has (Nirmala UI on Windows, Kohinoor Devanagari on Apple, Noto Sans
Devanagari on Android), which is readable but unmatched, and differs from device
to device.

## Rules this plan keeps

- **Self-hosted only.** Files live in `public/fonts/` and are served from
  zodiacs.org. No Google Fonts, no CDN, no other external font host, on any page.
- **OFL licensed**, with the licence text beside the files
  (`public/fonts/OFL-<family>.txt`), as for every current family. The footer's
  "फ़ॉन्ट लाइसेंस: SIL OFL 1.1" line already covers it.
- **Zero CLS.** The same pattern as the Russian faces: real faces declared with
  `font-display: swap` for ordinary pages, and the Phase 1 tier
  (`font-display: optional`, metric-matched fallbacks) for the latency-sensitive
  first screens, so a late font never moves the layout.
- **Nothing for other languages.** Every Devanagari `@font-face` carries a
  `unicode-range` for the Devanagari block only, so English, Spanish, Russian
  and every other locale download zero extra bytes: the browser fetches a face
  only when the page draws a character in its range.
- **One pair, not a zoo.** One display face (pairs with EB Garamond) and one
  text face (pairs with Instrument Sans). No Devanagari monospace.

## What was measured

The candidate families were downloaded from the npm registry as `@fontsource`
packages (their woff2 files are the Google Fonts builds, OFL 1.1), unpacked in
a scratch folder and inspected on 2026-12-15. Every candidate draws the glyph
sample and the hard cases: conjuncts (क्ष, त्र, ज्ञ, द्ध, श्र, ह्म), reph and
half forms, nukta letters (ज़, फ़, ड़), chandrabindu (पाँच), the danda "।".
None of them contains Latin digits, the degree sign or Latin letters in its
Devanagari file; those stay with the site's Latin faces, which is what we want.

Size of the Devanagari subset woff2 file as published (bytes):

| Family | Role | 400 | 500 | Variable (wght) | Note |
| --- | --- | ---: | ---: | ---: | --- |
| Noto Serif Devanagari | display | 50,952 | 54,764 | 126,864 | Modulated strokes, calm, sits well beside EB Garamond |
| Tiro Devanagari Hindi | display (alternative) | 98,828 | (none) | (none) | Has an italic (102,880), the most bookish; twice the size |
| Noto Sans Devanagari | text | 49,840 | 52,964 | 120,056 | The Android system face, so Android readers see no swap |
| Hind | text (alternative) | 74,936 | 71,192 | (none) | Rounder, widely used on Indian news sites |
| Mukta | text (alternative) | 99,352 | 106,128 | (none) | Larger |
| Eczar | display (alternative) | 46,040 | 50,788 | (none) | Strong contrast, more editorial than the site |
| Martel | display (alternative) | 45,396 | (none) | (none) | Single weight in the subset measured |

Published `unicode-range` of these subsets: `U+0900-097F, U+1CD0-1CF4,
U+1CF7-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839,
U+A8E0-A8FF, U+11B00-11B0A`.

## Recommendation

- **Display (`--font-serif` for Hindi):** Noto Serif Devanagari, static 400 and
  500 (about 106 KB for both). The variable file is larger than the two statics
  together, so it is not worth it for two weights.
- **Text (`--font-sans` for Hindi):** Noto Sans Devanagari, static 400 and 500
  (about 103 KB for both).
- **Mono:** none. Data (degrees, UTC times, counts) is Latin and stays in
  JetBrains Mono; Devanagari labels inside data rows use the text face.
- **Budget:** about 209 KB for all four faces before further subsetting, of
  which a typical page loads two (about 100 KB), and only on Hindi pages.
- **Further subsetting (optional, at the font step):** `pyftsubset` (fontTools)
  with `--layout-features='*'` and `--unicodes` set to the Devanagari block,
  ZWJ/ZWNJ and the dotted circle can drop the Vedic extensions and rare signs.
  The shaping tables (conjuncts, reph, half forms) must be kept whole; never
  subset by "characters used on the site" for Devanagari, because conjunct
  glyphs have no code point of their own. fontTools is not installed in this
  container; the step needs it and must check the result renders the sample
  sentences below in Chromium before committing.

## How it would be declared (at the font step, not now)

```css
@font-face {
  font-family: 'Noto Serif Devanagari';
  src: url('/fonts/noto-serif-devanagari-devanagari-400-normal.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF;
}
/* 500, and Noto Sans Devanagari 400 and 500, the same way. */

html:lang(hi) {
  --font-serif: 'EB Garamond', 'Noto Serif Devanagari', 'EB Garamond Fallback', 'Nirmala UI', 'Kohinoor Devanagari', Georgia, serif;
  --font-sans: 'Instrument Sans', 'Noto Sans Devanagari', 'Instrument Sans Fallback', 'Nirmala UI', 'Kohinoor Devanagari', system-ui, sans-serif;
  --font-nav-serif: same as --font-serif;
  --font-nav-sans: same as --font-sans;
}
```

- The Latin family comes first in each stack. Its `unicode-range` is Latin, so
  digits, degrees, "UTC", "Zodiacs.org" and "Astrofolio" are drawn by the site's
  own faces exactly as on English pages, and every Devanagari character falls
  through to the Devanagari face. One line can mix both without a visible seam
  because the two Noto faces were drawn to sit with Latin.
- The Phase 1 tier (`[data-local-typography]`, `[data-local-chrome-typography]`)
  gets a Hindi branch the way Russian has one: metric-matched system fallbacks
  only, so a cold load never swaps fonts in the first screen.
- File names follow the existing pattern: `<family>-devanagari-<weight>-normal.woff2`.

## Typography rules for Devanagari

- **No letter-spacing.** Tracking breaks the headline (शिरोरेखा) that joins
  the letters of a word. Every rule that sets `letter-spacing` on a kicker,
  label, button or heading needs `:lang(hi) { letter-spacing: 0 }`.
- **No italic, no faux bold.** Devanagari has no italic tradition and the
  chosen faces have no italic file. Set `font-synthesis: none` for `:lang(hi)`,
  and let `.kicker` and other serif-italic styles render upright in Hindi.
  Emphasis is weight 500, not slant.
- **No small caps or uppercase transforms.** Devanagari has no case;
  `text-transform: uppercase` is harmless but `font-variant: small-caps` must
  not fake anything.
- **Line height.** Devanagari has tall ascenders (ि, ी, ै, reph) and deep
  descenders (ु, ू, ृ). Body text needs `line-height` of at least 1.6, and
  single-line UI (chips, pills, tabs, the sky ticker) must be checked for
  clipped vowel signs. Fixed heights in `px` on those elements need a Hindi
  check at R1.
- **Size.** At the same `font-size`, Devanagari looks smaller than Latin
  because of the headline. Body text may need about 1.05 to 1.1 times the
  English size; decide on rendered pages, not here.
- **Line breaking.** Hindi breaks at spaces; no hyphenation dictionary is
  needed. Never break inside a conjunct; browsers do not, unless a fixed-width
  container forces `word-break: break-all`, which must not apply to `:lang(hi)`.

## Fallbacks and metrics

For the zero-CLS tier, measure and declare metric-matched local fallbacks:

| Platform | System face |
| --- | --- |
| Windows | Nirmala UI |
| macOS and iOS | Kohinoor Devanagari (Devanagari Sangam MN as second) |
| Android | Noto Sans Devanagari (system) |
| Linux | Noto Sans Devanagari or Lohit Devanagari, when installed |

`size-adjust`, `ascent-override` and `descent-override` are set so the
fallback occupies the same box as the web face, as the existing
`EB Garamond Fallback` and `Instrument Sans Fallback` faces do.

## Share cards and images

Share cards are drawn in Chromium by `scripts/build-og-void.mjs` and its
siblings, which load fonts from `public/fonts/` by file path. Hindi cards need
the same two faces passed to that renderer; no system font may be assumed on
the build machine. The Russian cards in `og/v2/ru/` and `og/v8/ru/` are the
precedent.

## What changes at the font step

1. Add the four woff2 files and `OFL-noto-serif-devanagari.txt` and
   `OFL-noto-sans-devanagari.txt` to `public/fonts/`.
2. Declare the faces and the `html:lang(hi)` overrides in `src/styles/tokens.css`.
3. `scripts/new-locale/font-coverage.mjs` today only reads files whose name
   contains `-latin-` and requires every one of them to draw the sample, so a
   Devanagari file would never count. It needs to check coverage per script
   (a candidate is covered when, for each character of its sample, some face
   in its stack draws it). Then flip Hindi's expectation in
   `scripts/new-locale/new-locale.test.ts` and the `fonts` note in
   `candidates.mjs` in the same pull request.
4. Check `scripts/report-bundles.mjs` budgets and `check-dist` font rules, and
   confirm the English homepage requests no Devanagari file (zero bytes added).

## Sample sentences for the render check

- राशिफल, जन्म कुंडली, लग्न राशि, चंद्र राशि, वृश्चिक, कुंभ, धनु
- क्षितिज, त्रिकोण, द्रेष्काण, श्रेष्ठ, ह्म, ज्ञान, प्रतियुति, दृष्टि
- ज़रूरी, फ़रवरी, पड़ना, बढ़ना, पाँच, हँसिया, आँख
- मंगल 15° 32′ मेष में, 21 दिसंबर 20:50 UTC। Zodiacs.org पर आपकी कुंडली।

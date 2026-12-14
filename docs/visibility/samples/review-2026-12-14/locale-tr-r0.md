# Turkish R0 foundation, held: review notes, 2026-12-14

Job: ZOD-514 (runbook steps 3 and 4). Stacked on the staging draft PR for
ZOD-513 (`chore/stage-tr-locale-scaffold`, draft PR #1439), merged with
`origin/main` at `f98f69c5`. Nothing here publishes Turkish: the catalog is
registered for lookup and held, and no `/tr/` route exists.

This is an AI pass over an AI draft. No native Turkish speaker has read the
catalog, glossary or deck (`CHECKLIST.md` still lists that review as waiting).

## Owner approval: recorded

Dias approved the three Turkish wording sets by delegation on 2026-12-14 (Linear
ZOD-514 and ZOD-416): the reading confidence label "Yorum netliği %NN" and its
note, the navigation description "Resmi Zodiac token koleksiyonu (İngilizce)",
and the three owner trust strings. The scanner passes two of the three trust
strings only by exact SHA-256 in `OWNER_TRUST_COPY_HASHES`
(`scripts/consumer-boundary-lib.mjs`), now commented as approved:

1. `trustFreeAnswer` (hashed)
2. `trustGamesScore` (not hashed: it carries no word the scanner flags)
3. `trustGamesIndependent` (hashed)

If the wording ever changes, replace the two hashes with the hashes of the new
text and update `src/lib/i18n/ui/tr.ts` and the staging catalog together
(`scripts/new-locale/new-locale.test.ts` holds them equal). The reading
confidence label and the navigation description are not wired to anything yet
and are not added to `isAstrofolioNavigationDescription`, because no Turkish
navigation exists.

The merge itself still follows the merge rule in `AGENTS.md`: an independent
review of the exact head commit from the master Claude account.

## Step 3: fonts

- Six `@fontsource` latin-ext `.woff2` files copied byte for byte into
  `public/fonts/`: EB Garamond 400, 500 and 400 italic (57,272, 64,664 and
  45,940 B), Instrument Sans normal and italic (11,144 and 11,648 B), JetBrains
  Mono (15,196 B). Sizes match the deck. OFL licences were already committed.
- `src/styles/tokens.css`: twelve `@font-face` rules, the six faces for the
  page families and the six for the Phase 1 `optional` aliases, each repeating
  its Latin pair's family, weight, style and display.
- **Deviation from the deck, on purpose.** The deck says to use @fontsource's
  full latin-ext `unicode-range`. These rules use only `U+011E-011F, U+0130,
  U+015E-015F` (Ğ ğ İ Ş ş). The deck was also slightly off about `ı`: it is
  already in the current Latin files (checked glyph by glyph), so it stays out
  of the range. Reason: the full range covers `œ`, which French pages print (42
  times in the French catalog), and the pinyin vowels in the Chinese zodiac
  guide. Those pages would start fetching about 57 KB they do not fetch today,
  against the requirement that existing locales load no extra bytes. Widening
  the range for Polish later is one line.
- `scripts/new-locale/font-coverage.mjs` now judges each face (family, weight,
  style) by the union of its `-latin-` and `-latin-ext-` files and takes
  `--require <code>`. Result: German, Polish and Turkish covered; Japanese and
  Hindi not. `node scripts/new-locale/font-coverage.mjs --require tr` exits 0.
- Zero extra bytes, checked two ways. `src/styles/tokens.latin-ext.test.ts`
  holds the range, the order, the display match and that no released catalog
  (en, es, pt, fr, it, ru) contains a code point in it. After the production
  build, none of the built HTML pages contains Ğ ğ İ Ş ş, so no existing page
  asks for a latin-ext file.
- Not done, by design: the server share-card fonts (`cards.ts`,
  `result-preview.ts`) already load the 500 latin-ext `.woff`; the 400 and
  italic ones are needed only when a Turkish card exists (R1). The home page's
  `Instrument Sans Body` FontFace in `Base.astro` is Latin only; the Turkish
  home page is an R1 matter.

## Step 4: R0 foundation

Added:

- `LOCALES` (in `core.ts`), `LOCALE_PATH_PREFIX.tr` and `LOCALE_META.tr` (as the
  deck proposes). **`LOCALE_META` is now exported from the new
  `src/lib/i18n/locale-meta.ts`**, which spreads the released table from
  `core.ts` and adds `tr`; the i18n index, `plural.ts`, `dates.ts` and the email
  page shell read that one. Reason: the published AI panels bundle `core.ts`,
  esbuild names minified identifiers by the letters in the code it bundles, and
  the panel fingerprints refuse any changed byte under a published panel
  address. Putting the `tr` line in `core.ts` (or any exported helper there)
  renamed identifiers in the horoscope and readings panels, with no change in
  meaning, and `npm run ai:build` stopped with "Panel ... changed: give it a
  new URI". A new address would change published tool definitions, which needs
  Dias. So `core.ts` keeps its table as published (comments, the `tr` entry in
  `LOCALES` and two `@ts-expect-error` lines are the only differences), and
  `ai:build` regenerates every panel, runtime and plugin byte for byte.
  `locale-meta.ts` builds its table with a pure `Object.assign` so the hosted
  AI runtime does not pick the table up either.
- `src/lib/i18n/ui/tr.ts`, generated from `catalog.json`: 453 keys, same order
  as English, `{placeholders}` equal, no dash glyphs.
- `STAGED_CATALOG_LOCALES` (in `src/lib/i18n/staged.ts`, for the same panel
  reason) and `STAGED_UI` (server module). `serverUiMessage('tr', key)`
  resolves; `tr` stays out of `RELEASED_LOCALES` and `CATALOG_LOCALES`, so
  every route generator, the sitemap, the hreflang policy, the selector and the
  island payloads still see five released and six catalog locales.
- `ENGLISH_ONLY_COPY.tr` (suffix, aria and badge as the deck gives). `englishOnlyCue('tr')`
  still returns nothing, as it does for staged Arabic, because no Turkish page
  renders it yet.
- `src/lib/i18n/turkish-case.ts`: `upperTr`, `lowerTr`, `capitalizeTr`,
  `compareTr`, `sortTr` over `toLocaleUpperCase('tr')`, `toLocaleLowerCase('tr')`
  and `Intl.Collator('tr-TR')`.
- The seven banned-term rules, once, in `src/lib/locale-expansion/turkish-rules.mjs`
  (copied from the glossary, held to it by a test): two feed
  `copy-rules.ts` (`BANNED.tr` and the Turkish English-leftover list, through a
  new `CopyRuleLocale` so `ExpansionLocale` and the horoscope renderers do not
  change), five feed `scripts/consumer-boundary-lib.mjs`. Every glossary
  must-match and must-not-match vector passes, including ALL-CAPS Turkish.
- Scanner behaviour: the Turkish rules run on Turkish sources only
  (`ui/tr.ts`, `src/strings/*.tr.mjs`, `locale-expansion/**/tr.ts` and
  `daily-tr.ts`, `src/locale-pages/tr/`); a Turkish source is read even when it
  holds none of the English probe words (so a lone `piyasa` or `cüzdan` is
  caught); `trustAddressGuide`, `trustAddressIntro`, `trustWalletNotice` and
  `footerCollectNote` are exempt by exact key in `tr.ts` and nowhere else. The
  language-neutral rules are unchanged.
- `.github/phase1-scope-allowance.json`, pinned to `origin/main` `f98f69c5`
  and listing exactly the twelve protected paths this change touches. If `main`
  moves before merge, re-pin it (the guard rejects a stale base).

Not done in this PR (the rest of checklist step 4, none of it reachable without
a Turkish page): `signInTr(slug)` and the `"{sign} burcunu oku"` template,
the `%NN` percent order in `MoonPhaseTool.tsx` and `reading-confidence.ts`,
`Intl.NumberFormat('tr-TR')` for degrees, the casing audit of existing
`toUpperCase` calls, `BIRTHDAY_ENGLISH_ENDINGS.tr`, the `SiteNav.astro` strings,
and the `BabyZodiac.tsx` cue. `src/locale-pages` is not one of the scanner's
source roots, so the Turkish entry pattern there takes effect only if that root
is added at R1.

## Checks

See the pull request for the run. Zero published Turkish routes was checked on
the built site, not only in source: no `dist/tr/`, no `/tr/` in either sitemap,
no `hreflang="tr"` and no `lang="tr"` in any page.

## Review points for a person

- The allowance names `src/lib/i18n/turkish-case.ts` and its test as protected
  paths because the whole of `src/lib/i18n` is frozen; a different home
  (for example `src/lib/turkish-case.ts`) would avoid that.
- Which `unicode-range` to ship: Turkish-only (here) or the full latin-ext range
  (deck), at the cost described above.

# Turkish: checklist from staging to release

Follow `docs/i18n/NEW-LOCALE-RUNBOOK.md`. Each step is its own draft PR.
Nothing in this folder is published: no route, sitemap, hreflang or selector
names `tr`, nothing under `src/` is touched, and
`scripts/new-locale/new-locale.test.ts` holds that boundary.

## Done (2026-12-14)

- [x] Scaffold and staging folder prepared (runbook step 1): created
  `docs/i18n/staging/tr/` with all 453 catalog keys from
  `src/lib/i18n/ui/en.ts` (including `GROWTH_UI_EN`), all 12 signs, 12
  planets/nodes, 5 aspects, 8 Moon phases, 12 houses and zero edits under `src/`
- [x] AI first draft (runbook step 2): `catalog.json` with all 453 keys written
  natively in informal `sen` Turkish, `glossary.json` filled with full Turkish
  case/apostrophe morphology and dotted/dotless-i safe banned-term patterns,
  and `COPY-DECK.md` written with register, TDK orthography,
  `toLocaleUpperCase("tr")` / `toLocaleLowerCase("tr")` engineering rules,
  `latin-ext` self-hosted font subsetting plan, honest English-seam rules and
  R0 code hooks
- [x] Font gap audited against installed `@fontsource` packages: confirmed the
  6 missing Turkish glyphs (`ğ`, `Ğ`, `ı`, `İ`, `ş`, `Ş`) and mapped the exact
  6 self-hosted `latin-ext` `.woff2` files across EB Garamond, Instrument Sans
  and JetBrains Mono (205,864 B total raw; zero external font hosts)
- [x] Automated verification on this folder, all passing:
  - `catalog.json` and `glossary.json` parse as valid JSON
  - 453 of 453 keys in the exact order of `src/lib/i18n/ui/en.ts`: 0 missing,
    0 extra, 0 empty `tr` values
  - 100% byte-exact `{placeholder}` parity across every key (22 parameterized keys)
  - Zero em dashes (`U+2014`), zero en dashes (`U+2013`), and zero dash glyphs
    (`U+2010` through `U+2015`, `U+2212`) in any of the four files under
    `docs/i18n/staging/tr/`
  - All 7 Turkish banned-term regexes in `glossary.json` pass 100% of their
    `mustMatch` and `mustNotMatch` vectors in Node 26 (including ALL-CAPS
    Turkish `I`/`İ` forms); scanning all 453 `catalog.json` strings flags only
    the 5 sanctioned trust/wing keys (`trustFreeAnswer`,
    `trustGamesIndependent`, `trustAddressGuide`, `trustWalletNotice`,
    `footerCollectNote`)
  - `git status` confirms ONLY files under `docs/i18n/staging/tr/` are added

- [x] Staging validator (ZOD-562): `node scripts/i18n-staging-check.mjs`
  (`--locale tr` for one language; no npm script, because `package.json` is in
  the Phase 1 evidence hash). It runs on every staged page and file here, and
  on `docs/i18n/staging/de/`. It checks dash glyphs and hyphenated number
  ranges, title and description length (60 and 155), the glossary's banned
  terms, the "X burcu" rule for Terazi, Yay, Kova and Balık (title,
  description, every H2 and every link text), zero "sürgün", a warning for
  "zararlı" beside dignity words (detriment is `zarar`, predicate
  `zarardadır`), H2, FAQ and link parity with the English twin, and the locked
  `pairHeadings` and `pairTitle` in `glossary.json` ("Bu çift nasıl işler",
  "Aşkta", "Nerede sürtüşme çıkar", "Neyle uzun sürer"; "{A} ve {B} burcu
  uyumu"). Run it before every page batch.
  - A staged page mirrors its twin's path (`pairs/aries-cancer.mdx` against
    `src/content/pairs/aries-cancer.mdx`; `rising/` against `learn/rising/`).
  - A page that translates an Astro page or data has no twin: put it in a
    folder that is not an English collection (`yearbook-2027/`, `hubs/`,
    `r1-horoscopes-moons/`) or write `twin: none` in its front matter. Parity
    is skipped for it and the run counts those pages.
  - `/learn/glossary/` links may be kept or left out of a translation.

## Waiting

- [ ] Keyword Planner volumes filled in `docs/visibility/keywords/tr.csv`
  (still TBD), including diacritic-free variants (`koc`, `boga`, `yengec`,
  `basak`, `oglak`, `balik`) per `docs/visibility/keywords/CANDIDATES.md`, and
  Turkish prioritized by Dias under the choice rule
- [ ] Native Turkish speaker review of `glossary.json`, `COPY-DECK.md` and
  `catalog.json` before any page is written (runbook step 2;
  `docs/visibility/samples/REVIEW.md` applies). Open questions for that reader:
  - `Kayıtlı haritalar` vs the longer `Kayıtlı doğum haritaları` for saved charts
  - `Yorum netliği %NN` for the reading confidence label (confirm it reads as
    specificity of input details rather than probability of outcome)
  - `Koleksiyon kanadı` vs `Koleksiyon bölümü` for the Collector's wing
  - `Widgets` vs `Widget'lar` for `footerWidgets`
  - `İkizler'de` vs `İkizler burcunda` in short chips (TDK plural proper-noun
    apostrophe preference)
  - `Plüton` (TDK standard) vs `Plüto`
- [ ] Dias's explicit yes on claim and trust wording before R0:
  - Reading confidence label `"Yorum netliği %NN"` and its explanation note
  - Astrofolio navigation description `"Resmi Zodiac token koleksiyonu (İngilizce)"`
  - Owner trust strings `trustFreeAnswer`, `trustGamesScore` and
    `trustGamesIndependent`
- [ ] Runbook step 3 (Fonts, separate draft PR): copy or subset the 6
  self-hosted `latin-ext` `.woff2` files from installed `@fontsource` packages
  (EB Garamond 400 normal, 500 normal, 400 italic; Instrument Sans variable
  normal & italic; JetBrains Mono variable normal) into `public/fonts/`, wire
  `unicode-range`-scoped `@font-face` rules in `src/styles/tokens.css` so
  existing locales download zero extra bytes and zero-CLS gates hold, check
  server share-card `.woff` coverage (`src/lib/share-cards/cards.ts`,
  `src/server/result-preview.ts`), and update `scripts/new-locale/font-coverage.mjs`
  so coverage evaluates the union of `-latin-` and `-latin-ext-` subsets per
  font face
- [ ] Runbook step 4 (R0 foundation, separate draft PR with Phase 1 freeze
  allowance):
  - Add `tr` to `LOCALES`, `LOCALE_META` (`htmlLang: 'tr'`, `intlLocale: 'tr-TR'`,
    `ogLocale: 'tr_TR'`, `languageName: 'Türkçe'`) and `LOCALE_PATH_PREFIX`
    (`'/tr'`)
  - Generate `src/lib/i18n/ui/tr.ts` from `catalog.json` and register `tr` in
    `src/lib/i18n/ui/server.ts`, keeping route-emitting `CATALOG_LOCALES` /
    `RELEASED_LOCALES` decoupled so zero `/tr/` routes are emitted at R0
    (assert both `serverUiMessage('tr', ...)` lookup AND zero `/tr/` routes)
  - Update `scripts/new-locale/new-locale.test.ts` to distinguish registered
    but unpublished locales while retaining publication, hreflang and
    zero-route assertions
  - Add `ENGLISH_ONLY_COPY.tr`, add `tr: ' (İngilizce)'` to
    `BIRTHDAY_ENGLISH_ENDINGS` in `src/lib/nav-tools.ts`, add `SiteNav.astro`
    Turkish strings, and wire the R0 hooks from `COPY-DECK.md` section 11
    (`signInTr(slug)`, `%NN` prefix formatting in `MoonPhaseTool.tsx` and
    `reading-confidence.ts`, `Intl.NumberFormat('tr-TR')`, `"{sign} burcunu oku"`
    sign-guide link template, `toLocaleUpperCase('tr')` /
    `toLocaleLowerCase('tr')` audit, `BabyZodiac.tsx` English cue)
- [ ] Boundary scanner and copy rules extended with Turkish banned terms:
  - Add `BANNED.tr` and Turkish `ENGLISH_LEFTOVER` (using `[ıI]` / `[iİ]` and
    `\p{L}` boundaries) to `src/lib/locale-expansion/copy-rules.ts`
  - Add Turkish-scoped `consumerBoundary` rules from `glossary.json` to
    `scripts/consumer-boundary-lib.mjs`, ensure `SOURCE_PROBE` and
    `extractAstro()` do not skip Turkish-only banned terms (`piyasa`, `borsa`,
    `cüzdan`, `blokzincir`, `kripto`), exempt only approved wing/registry keys
    by exact key, add `tr` + approved hashes to `isOwnerTrustStatement` /
    `OWNER_TRUST_COPY_HASHES`, and add the approved Astrofolio nav description
    to `isAstrofolioNavigationDescription`
- [ ] Runbook step 5 (R1 content, held): implement
  `src/lib/locale-expansion/{horoscope,lunation,zodiac-dates}/tr.ts`,
  `daily-copy` and daily renderer, add held entries to
  `src/data/locale-expansion-publication.json`, and add entry files under
  `src/locale-pages/tr/` previewed with `PUBLIC_LOCALE_EXPANSION_PREVIEW=tr`
- [x] Runbook step 5, first content batch (2026-12-14, ZOD-550): 12 sign guides
  and 12 rising profiles written natively as `draft: true` files under
  `guides/` and `rising/`, with `REVIEW-R1-GUIDES-RISING.md` listing the
  decisions and the questions for the native reader. Still held: nothing is
  under `src/`, and the `/tr/` links point at routes that do not exist yet
- [ ] Runbook step 6 (Native review): review generated sample sheet
  (`scripts/locale-expansion/sample-sheet.ts`) with a native Turkish reader
- [ ] Runbook step 7 (R2 release): release in small batches per
  `docs/visibility/RELEASE-PLAN.md` (AI review notes + independent review
  before merging each batch)

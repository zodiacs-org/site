# German: checklist from staging to release

Follow docs/i18n/NEW-LOCALE-RUNBOOK.md. Each step is its own draft PR.
Nothing in this folder is published: no route, sitemap, hreflang or selector
names `de`, and `scripts/new-locale/new-locale.test.ts` holds that.

## Done (2026-11-29)

- [x] Scaffold (runbook step 1): `npx vite-node --script scripts/new-locale/scaffold.ts de` wrote this folder: 453 catalog keys from `src/lib/i18n/ui/en.ts` with the growth keys, 12 signs, nothing under `src/` touched
- [x] Fonts verified: `node scripts/new-locale/font-coverage.mjs` reports "de: covered by the current fonts" (glyph sample äöüßÄÖÜ). Runbook step 3 has nothing to add for German
- [x] AI first draft (runbook step 2): `catalog.json` with every key translated, `glossary.json` filled, `COPY-DECK.md` written with the register, DACH, formatting, English-seam and banned-wording decisions
- [x] AI self-proofread: mechanical key, placeholder, dash, JSON, and banned-term checks verified (independent native-speaker review and independent PR review still pending)
- [x] Automated checks on this folder, all passing:
  - `catalog.json` and `glossary.json` parse as JSON
  - 453 of 453 keys, the same keys in the same order as the English catalog: 0 missing, 0 extra, 0 empty targets
  - every `{placeholder}` kept byte for byte
  - no em or en dash (no U+2010 to U+2015, no U+2212) in any of the four files
  - the banned-term patterns in `glossary.json` pass all their test vectors
  - `npx vitest run scripts/new-locale/new-locale.test.ts`: 3 of 3 pass
  - `node scripts/phase1-scope-guard.mjs`: PASS, protected scope untouched
  - `npx vitest run scripts/phase1-acceptance-evidence.test.mjs`: 5 of 5 pass

## Waiting

- [x] Locale chosen (2026-12-01, ZOD-392): German confirmed as the next locale under the delegated choice rule, starting with calculators first, then held prose families
- [x] Catalog parity and AI editorial audit refreshed against `origin/main` (2026-12-14, ZOD-510): 453 of 453 keys match current `src/lib/i18n/ui/en.ts` (0 added, 0 removed, 0 changed English source strings, 0 empty targets, 0 placeholder mismatches, 0 em/en dashes). See `docs/visibility/samples/review-2026-12-14/locale-de-staging-review.md`
- [ ] Optional native-speaker pass on open terminology preferences (`Gespeicherte Horoskope` vs `Gespeicherte Geburtshoroskope`, `Werkzeuge` vs `Tools`, `Deutungssicherheit`, `Sammlerflügel`); AI review pass is accepted for staging/release batches under the 2026-11-22 owner decision
- [ ] Dias's yes on wording that needs it before merging R0: the reading confidence label (`Deutungssicherheit NN %`) and its note (claim wording), the Astrofolio navigation description `Offizielle Sammlung der Zodiac-Token (auf Englisch)`, and the owner trust strings `trustFreeAnswer`, `trustGamesScore`, and `trustGamesIndependent`
- [ ] R0 foundation: add `de` to `LOCALES`, `LOCALE_META`, and `LOCALE_PATH_PREFIX` (`'/de'` in `src/lib/i18n/index.ts:48-58`) and create `src/lib/i18n/ui/de.ts` from `catalog.json`, registering `de` in the UI catalog registry (`src/lib/i18n/ui/server.ts`) and decoupling `serverUiMessage()` / `requireCatalogLocale()` lookup from route-emitting `CATALOG_LOCALES` / `RELEASED_LOCALES` (because `[returnLocale]/sky-calendar/index.astro`, calendar feeds, and other return-visit routes iterate `CATALOG_LOCALES` and would emit `/de/` routes prematurely; require `npm run check` plus tests at R0 asserting BOTH a successful German `serverUiMessage('de', ...)` lookup AND zero `/de/` routes in the build per `docs/i18n/NEW-LOCALE-RUNBOOK.md`). Update `scripts/new-locale/new-locale.test.ts:11-17` to distinguish registered-but-unpublished locales from unregistered candidates while retaining publication, hreflang, and zero-route assertions. These files are under the Phase 1 freeze, so the PR needs a one-time allowance. Also add the `ENGLISH_ONLY_COPY` entry (decoupled from route-emitting `PageLocale` if needed), add `' (auf Englisch)'` to `navToolLabelHasEnglishCue()` in `SiteNav.astro` (so the Birthday link never doubles the English cue), add the SiteNav strings, a German sign-guide link template for `ChartCalculator.tsx` and `explorer/Inspector.tsx` (such as `"Mehr über das Sternzeichen {sign}"` so German never renders `"Lesen Widder"`), and the code hooks in COPY-DECK.md sections 7, 8 and 10
- [ ] Boundary scanner and copy rules extended with this language's banned terms: extend `consumerSurfaceFiles()` in `scripts/consumer-boundary-lib.mjs` to scan German pages under `src/locale-pages/` via parent-directory filtering (or an optional root that does not throw `ENOENT` before R1 creates `src/locale-pages/de/`) and test the scanner both with and without `src/locale-pages/de/` present, add the German-scoped patterns in glossary.json ("bannedTerms") to `scripts/consumer-boundary-lib.mjs` (including symmetric German Zodiac/Registry/"Eintrag im Register" acquisition and wallet phrases on consumer surfaces, exempting only approved wing/registry catalog keys `trustAddressGuide`, `trustWalletNotice`, and `footerCollectNote` by exact source or catalog key), extend `extractAstro()` quoted-expression probing for German files so component props like `<Card title={'Aktienmarkt'} />` are scanned as well as plain HTML, introduce a dedicated copy-rule locale type in `src/lib/locale-expansion/copy-rules.ts` (for example `CopyRuleLocale = ExpansionLocale | 'de'`) so `BANNED.de` and `copyProblems('de', ...)` type-check and run at R0 without widening `ExpansionLocale` across R1 horoscope renderers, update `SOURCE_PROBE` in `scanConsumerBoundary()` (or add a German-scoped probe bypass) so German source files containing German-only banned terms like `Aktienmarkt`, `Fantokens`, or `Wallet` are not skipped by the early exit, verify with both HTML and Astro-expression fixtures running through the full `scanConsumerBoundary()` scanner (verifying file discovery, expression extraction, and term matching), add `de` in `isOwnerTrustStatement` with the approved strings' hashes, and add the navigation description in `isAstrofolioNavigationDescription`
- [ ] R1 content: pages built behind the locale expansion record, noindex
- [ ] Native review of the sample sheet
- [ ] R2 release: released in reviewed batches with AI review notes and an independent review (no weekly ceiling for translated twins of live English pages since 2026-12-03, ZOD-416)

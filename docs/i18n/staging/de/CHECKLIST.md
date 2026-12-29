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
- [x] Dias's yes on wording that needs it before merging R0 (approved by delegation 2026-12-14, recorded on ZOD-416 and ZOD-510): the reading confidence label (`Deutungssicherheit NN %`) and its note (claim wording), the Astrofolio navigation description `Offizielle Sammlung der Zodiac-Token (auf Englisch)`, and the owner trust strings `trustFreeAnswer`, `trustGamesScore`, and `trustGamesIndependent`
- [x] R0 foundation, code (2026-12-14, ZOD-510, draft PR #1436): `de` added to `LOCALES` (the only change to `core.ts`, which the published AI panels bundle), to the full metadata table in `locale-meta.ts` and to `LOCALE_PATH_PREFIX`; `src/lib/i18n/ui/de.ts` generated from `catalog.json` (held equal to it by `src/lib/i18n/ui/de.test.ts`); `de` registered in `STAGED_UI` in `src/lib/i18n/ui/server.ts` and reached through `STAGED_CATALOG_LOCALES` in `src/lib/i18n/staged.ts`, so `serverUiMessage('de', ...)` answers while `CATALOG_LOCALES`, `RELEASED_LOCALES`, `PageLocale` and every route list stay without `de` (zero `/de/` routes, asserted in `de.test.ts` and by a new staged-catalog gate in `scripts/check-dist.mjs`); `scripts/new-locale/new-locale.test.ts` tells the registered candidate apart from the four unregistered ones; `ENGLISH_ONLY_COPY.de` added (typed beside `PageLocale`, so `englishOnlyCue('de')` stays undefined); `' (auf Englisch)'` added to `navToolLabelHasEnglishCue()` (`src/lib/nav-tools.ts`); the SiteNav strings added under a `NavLocale` type; one-time `.github/phase1-scope-allowance.json` pinned to `origin/main` `a8b0845b`; `npm run ai:check` passes with no panel address or fingerprint change
- [ ] R0 hooks that wait for the first German page (R1), because no German page renders before then: the German sign-guide link template in `ChartCalculator.tsx` and `explorer/Inspector.tsx` (for example "Mehr über das Sternzeichen {sign}"), `de` in BabyZodiac's babyDateLink cue, the "Radix-Mond" hyphen join in `ProfileDashboard.tsx` and `TransitRing.tsx`, `Intl.NumberFormat('de-DE')` for `toFixed` output, and `lang="de"` with `hyphens: auto` on German pages (COPY-DECK.md sections 7 and 10). Each is a client island inside a route budget, so it lands with the page that renders it
- [x] Boundary scanner and copy rules extended (2026-12-14, ZOD-510): the five German rules from `glossary.json` run in `scripts/consumer-boundary-lib.mjs` on German sources only (`isGermanSource()`), German sources skip the English `SOURCE_PROBE` early exit, `extractAstro()` reads German expression props, `src/locale-pages/de/` is an optional root (scanned when present, skipped without `ENOENT` before R1), the wing keys `trustAddressGuide`, `trustWalletNotice` and `footerCollectNote` are exempted by exact file, key and wording, and `de` is in `isOwnerTrustStatement` and `isAstrofolioNavigationDescription` with the approved strings; `BANNED.de` and `ENGLISH_LEFTOVER_DE` in `src/lib/locale-expansion/copy-rules.ts` under `CopyRuleLocale = ExpansionLocale | 'de'`. Every glossary test vector runs in `scripts/consumer-boundary-lib.test.mjs` and `src/lib/locale-expansion/copy-rules.test.ts`, with HTML and Astro-expression fixtures through the full `scanConsumerBoundary()` with and without `src/locale-pages/de/`
- [ ] R1 content: pages built behind the locale expansion record, noindex
- [ ] Native review of the sample sheet
- [ ] R2 release: released in reviewed batches with AI review notes and an independent review (no weekly ceiling for translated twins of live English pages since 2026-12-03, ZOD-416)

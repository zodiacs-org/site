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

- [ ] Keyword Planner volumes in docs/visibility/keywords/de.csv (still TBD), with the variants from CANDIDATES.md, and the locale chosen by Dias. Under the delegated rule German is the default only if the volumes never arrive
- [ ] A native speaker reads the glossary, the copy deck and the catalog before any page is written (runbook step 2; the recommendation in docs/visibility/samples/REVIEW.md applies). Open questions for that reader:
  - "Gespeicherte Horoskope" or the longer "Gespeicherte Geburtshoroskope" for saved charts
  - "Werkzeuge" or "Tools" in the navigation
  - "Deutungssicherheit" for the reading confidence label
  - "Sammlerflügel" for the collector's wing
- [ ] Dias's yes on wording that needs it, before R0: the reading confidence label and its note (claim wording), the Astrofolio navigation description "Offizielle Sammlung der Zodiac-Token (auf Englisch)", and the owner trust strings trustFreeAnswer, trustGamesScore and trustGamesIndependent
- [ ] R0 foundation: LOCALES, LOCALE_META and the catalog (catalog.json becomes src/lib/i18n/ui/de.ts), registering `de` in `CATALOG_LOCALES` and the `UI` registry in `src/lib/i18n/ui/server.ts` (without adding `de` to `RELEASED_LOCALES` or exposing routes, so `serverUiMessage()` and `PageLocale` typing for `ENGLISH_ONLY_COPY` accept `de`). These files are under the Phase 1 freeze, so the PR needs a one-time allowance. Also the ENGLISH_ONLY_COPY entry, the SiteNav strings and the code hooks in COPY-DECK.md sections 7, 8 and 10
- [ ] Boundary scanner and copy rules extended with this language's banned terms: add `src/locale-pages/de/` to `consumerSurfaceFiles()` scan scope in `scripts/consumer-boundary-lib.mjs` (currently `src/locale-pages/` is not scanned), add the German-scoped patterns in glossary.json ("bannedTerms") to both `scripts/consumer-boundary-lib.mjs` and `src/lib/locale-expansion/copy-rules.ts`, update `SOURCE_PROBE` in `scanConsumerBoundary()` (or add a German-scoped probe bypass) so German source files containing German-only banned terms like `Aktienmarkt` or `Fantokens` are not skipped by the early exit, verify with a fixture placed under `src/locale-pages/de/` running through the full `scanConsumerBoundary()` scanner (verifying both file discovery and term matching), add `de` in `isOwnerTrustStatement` with the approved strings' hashes, and add the navigation description in `isAstrofolioNavigationDescription`
- [ ] R1 content: pages built behind the locale expansion record, noindex
- [ ] Native review of the sample sheet
- [ ] R2 release: records released in batches of 10 pages a week or fewer

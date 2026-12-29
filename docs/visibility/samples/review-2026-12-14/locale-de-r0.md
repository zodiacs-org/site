# German (de) R0 foundation: review notes (2026-12-14)

Linear: ZOD-510 (parent ZOD-416). Historical notes for draft PR #1436, stacked on the staging sync and 453-key audit
(`locale-de-staging-review.md`). `origin/main` merged in at `a8b0845b`, which
the one-time Phase 1 allowance is pinned to.

The December 29 integration uses main `b69bbafb` after #1608. It preserves the newer Portuguese checks, uses the shared trust key list, and keeps the panel inputs from #1436. Read metadata through the i18n index, which includes the staged German entry. The historical results below describe #1436. The new branch has its own CI and review.

Runbook step 4 (`docs/i18n/NEW-LOCALE-RUNBOOK.md`), checklist
`docs/i18n/staging/de/CHECKLIST.md`. Every route stays absent: German is
registered for server-side catalog lookup and nothing else.

## Owner wording: approved by delegation (2026-12-14)

The delegated approval of all three German wording sets is recorded on Linear
ZOD-416 and ZOD-510 (2026-12-14). The strings are in the code as approved and
are exempted by exact text or hash only; other words later would change the
hashes and the navigation entry with them:

1. The reading confidence label and its note: `Deutungssicherheit NN %`
   (claim wording; COPY-DECK.md section 4). Nothing renders it at R0.
2. The Astrofolio navigation description
   `Offizielle Sammlung der Zodiac-Token (auf Englisch)`
   (`src/components/SiteNav.astro`, and its exact entry in
   `isAstrofolioNavigationDescription`).
3. The owner trust strings `trustFreeAnswer`, `trustGamesScore` and
   `trustGamesIndependent` in `src/lib/i18n/ui/de.ts`, whose SHA-256 values
   are added to `OWNER_TRUST_COPY_HASHES`:
   - `trustFreeAnswer` `bc7b088da7f6aed3cce3d74260c60332b11c2cda4cb8e2e3322d15a23746552c`
   - `trustGamesScore` `29d4b2171a53e98b7de0aa2d46a013c2ffeda44dc93e89436bd87bfc9c891a8e`
   - `trustGamesIndependent` `6e4aefe778c6fd4180885b653e4b632de49bc7c7053b64ab8e8e48512cf01116`

The merge still needs the strict merge rule (green checks, an independent
READY on the exact head, no open threads) and a re-pinned allowance if `main`
moves first.

## The published AI panels keep their bytes

`src/lib/i18n/core.ts` is bundled into the published MCP panels (through
`src/lib/signs.ts` and `src/ai-tools/features/birthday.ts`), whose bytes are
pinned to their addresses by `src/ai-tools/panel-fingerprints.json`. esbuild's
minified names follow the letters in the code it bundles, so the first version
of this change, which put the German metadata and the staged helpers in
`core.ts`, renamed identifiers in five panels and failed `npm run ai:check`.
As in the Turkish staging (PR #1445), `core.ts` now changes only its `LOCALES`
line and comments: the German metadata is in `src/lib/i18n/locale-meta.ts`
(which the i18n index exports as `LOCALE_META` and `localeHtmlLang`), and the
staged-catalog names are in `src/lib/i18n/staged.ts`. `npm run ai:check`
passes with no panel address or fingerprint change.

## What changed

| Area | Change |
| --- | --- |
| `src/lib/i18n/core.ts` | `de` in `LOCALES` only, with two `@ts-expect-error` notes where its own table and `localeHtmlLang()` do not know `de`. `CATALOG_LOCALES`, `RELEASED_LOCALES`, `SECTION_LOCALES` and `PageLocale` are unchanged. |
| `src/lib/i18n/locale-meta.ts` | The table for every known locale: core's entries plus `de` (`/de`, `de`, LTR, hreflang `de`, Intl `de-DE`, `de_DE`, "Deutsch"), and a `localeHtmlLang()` that knows `de`. `dates.ts`, `plural.ts` and `src/lib/email/server-page.ts` read it. |
| `src/lib/i18n/staged.ts` | `STAGED_CATALOG_LOCALES = ['de']`, `LookupLocale`, `isLookupLocale()`, `isStagedCatalogLocale()` and `requireLookupLocale()`. |
| `src/lib/i18n/index.ts` | `LOCALE_PATH_PREFIX.de = '/de'`; `LOCALE_META` and `localeHtmlLang` exported from `locale-meta.ts`, the staged names from `staged.ts`. No route list gains `de`. |
| `src/lib/i18n/ui/de.ts` | All 453 keys from `docs/i18n/staging/de/catalog.json`, in the English order, `satisfies UiCatalog`. |
| `src/lib/i18n/ui/server.ts` | `STAGED_UI = { de }` beside `UI`; `serverUiMessage()` answers a staged locale from `STAGED_UI` and every other from `UI` as before. `UI` (read as the renderable catalogs) and `clientUi()` (which still calls `requireCatalogLocale()`) are unchanged, so no client payload can carry German. |
| `src/lib/i18n/english-only.ts` | `ENGLISH_ONLY_COPY.de`: suffix " (derzeit nur auf Englisch)", aria "Inhalt derzeit nur auf Englisch", badge EN. Typed beside `PageLocale`, so `englishOnlyCue('de')` stays undefined until German pages exist. |
| `src/lib/nav-tools.ts` | `' (auf Englisch)'` in the Birthday cue endings, so "Geburtstag (auf Englisch)" never gets a second cue. |
| `src/components/SiteNav.astro` | German entries in every navigation map under `NavLocale = PageLocale | StagedCatalogLocale`, from `glossary.json` "navigation", plus four AI-drafted labels the glossary did not cover: "Dein Horoskop", "Beziehungen und Gefühle", "Gerade jetzt" (tool groups), "Werkzeuge durchsuchen", "Mobile Navigation". `profileLabel` uses the catalog's "Dein Profil". `normalizePageLocale()` still never answers `de`, so none of it renders. |
| `scripts/consumer-boundary-lib.mjs` | The five German rules from `glossary.json` (`bannedTerms.consumerBoundary`) run on German sources only (`isGermanSource()`: `ui/de.ts`, `src/strings/*de*`, `locale-expansion/**/de.ts`, `src/locale-pages/de/`, `src/pages/de/`), because shared data such as "MarkTwain" in `people.json` would trip the compounds. German sources skip the English `SOURCE_PROBE` early exit. `extractAstro()` reads German expression props. `src/locale-pages/de` is an optional root: scanned when present, skipped without `ENOENT` before R1. The wing keys `trustAddressGuide`, `trustWalletNotice` and `footerCollectNote` of `src/lib/i18n/ui/de.ts` are exempted by exact file and key. |
| `src/lib/locale-expansion/copy-rules.ts` | `CopyRuleLocale = ExpansionLocale | 'de'`, `BANNED.de` and `ENGLISH_LEFTOVER_DE` (case-insensitive), byte for byte from `glossary.json`. `ExpansionLocale` is not widened. |
| `scripts/check-dist.mjs`, `scripts/staged-catalog-locales.mjs` | A staged-catalog gate: the build fails on a `dist/de/` directory, a `/de/` sitemap or search entry, or any page with a `/de/` href, `hreflang="de"`, `og:locale` `de_DE` or `<html lang="de">`. |
| `.github/phase1-scope-allowance.json` | One-time allowance for the eleven protected `src/lib/i18n/` paths, pinned to `a8b0845b`. |

## Tests added or changed

- `src/lib/i18n/ui/de.test.ts`: `de.ts` equals `catalog.json` key for key;
  placeholders, empties and dashes; `serverUiMessage('de', ...)` answers in
  German; `de` is in no route, payload or selector list; for 40-odd paths
  (core tools, daily readings, sign guides, families, birthdays, Chinese
  zodiac, 404) `availableLocalesForPath`, `renderableLocalesForPath`,
  `localizePath` and both alternate-entry lists never give `/de/`; the
  English-seam cue; the nav cue; the SiteNav strings; and, after a build, no
  `dist/de/` and no German sitemap entry.
- `src/lib/locale-expansion/copy-rules.test.ts`: every `mustMatch` and
  `mustNotMatch` vector of `copyRules` and `englishLeftover`, the copy deck's
  house-voice rewrites, and the German catalog flags only `footerCollectNote`,
  `trustFreeAnswer` and `trustGamesIndependent`.
- `scripts/consumer-boundary-lib.test.mjs`: every vector of the five German
  rules as visible HTML; German-only scope; an Astro expression fixture
  (`<Card title={'Aktienmarkt'} />`); exact wing-key, trust-statement and
  navigation-description exemptions; and a full `scanConsumerBoundary()` run on
  a seeded tree without and then with `src/locale-pages/de/`, including
  German-only words ("Fantokens", "Aktienmarkt") the English probe would skip.
- `scripts/new-locale/new-locale.test.ts`: German is the only registered
  candidate; no candidate is in a publication entry, a route or catalog list,
  or the hreflang policy.
- `src/lib/i18n/index.test.ts`: the locale list with `de`, and
  `localizePath('de', '/tools/')` stays `/tools/`.
- `scripts/i18n-hreflang-policy.test.ts`: the hreflang policy covers every
  declared locale except staged catalogs, which have no entry at all.

## Checks run

Run on 2026-12-14 in a cloud session, on this branch with `origin/main`
`a8b0845b` merged in:

- `npm run ai:check`: passed, with no panel address or fingerprint change
  and nothing regenerated under `integrations/`, `api/` or `plugins/`.
- `npm run build`: passed, prebuild and postbuild included (`check-dist` with
  the staged-catalog gate, `check-i18n-english-links`, `seo-audit`,
  `report-bundles --fail`: budgets pass). `dist/de/` does not exist.
- `npm run check`: passed (consumer boundary clear over 2,988 source files,
  footer check, `astro check` 0 errors).
- `node scripts/check-dist.mjs`: passed (5,825 HTML files).
- `node scripts/phase1-scope-guard.mjs`: PASS, 11 protected paths covered by
  the one-time allowance pinned to `a8b0845b`.
- `npm run test:phase1:acceptance`: 18 of 18 exact-width captures, recaptured
  because the template source digest covers `src/lib/i18n` and `SiteNav.astro`.
  The English pages themselves render the same.
- `npm test`: 919 files pass. The two that fail, failing the same way on an
  unmodified `origin/main` checkout in this session, are unrelated:
  `tests/returns-worked-examples.test.ts` (6 tests; the clone is shallow, so
  the preregistration commit is not in its history) and
  `scripts/github-actions-trust-contract.test.mjs` (1 test; the sandbox's
  paths). CI is the authority.

## Left for R1 (no German page renders before then)

The code hooks in COPY-DECK.md sections 7 and 10 that live in client islands
inside route budgets: the German sign-guide link template in
`ChartCalculator.tsx` and `explorer/Inspector.tsx`, `de` in BabyZodiac's
babyDateLink cue, the "Radix-Mond" hyphen join in `ProfileDashboard.tsx`,
`Intl.NumberFormat('de-DE')` in place of `toFixed`, and `lang="de"` with
`hyphens: auto`. Each lands with the first page that renders it, together with
the route policy entry that makes `de` a `PageLocale`.

The optional native-speaker pass on the open terms (`Gespeicherte Horoskope`,
`Werkzeuge`, `Deutungssicherheit`, `Sammlerflügel`) is still open, and the five
AI-drafted navigation labels above join it.

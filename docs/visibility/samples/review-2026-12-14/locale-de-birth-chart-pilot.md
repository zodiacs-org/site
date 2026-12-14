# German (de) birth chart pilot: review notes (2026-12-14)

Linear: ZOD-519 (promoted from ZOD-510's suggestion, parent ZOD-416). Branch
`claude/locale-de-birth-chart-pilot`, stacked on the R0 foundation (draft PR
#1436, `claude/locale-de-r0-foundation`) with `origin/main` merged in at
`a8b0845b`, which the one-time Phase 1 allowance is pinned to. It inherits
#1436's isolation of staged German from the AI panels (`core.ts` as the panels
were built, the staged helpers in `staged.ts`, the German metadata in
`locale-meta.ts`) and keeps it: `npm run ai:check` passes with no change to
the panels, the AI runtime or the plugin bundles.

The first German consumer page, the birth chart calculator at
`/de/birth-chart/` ("Geburtshoroskop berechnen"), held behind the locale
expansion preview flag. A default build emits no `/de/` URL at all.

## Not to merge yet: Dias's yes is still needed

1. Everything PR #1436 waits for still applies here: the reading confidence
   label, the Astrofolio navigation description and the three owner trust
   strings (`trustFreeAnswer` shows in this page's footer).
2. Accuracy and claim wording: the page's third trust card ("Abgeglichen mit
   dem Himmel") and the FAQ answer "Wie genau ist dieser Rechner?" are German
   renderings of the published Spanish and Russian wording about NASA JPL
   reference data and the IANA time zone history. They claim nothing new, but
   accuracy wording needs Dias's yes in every language.
3. Every German string is AI drafted. A native reader should read the page,
   and especially the terms flagged below, before the family is released.
4. Releasing the page means setting `entries.de.birth-chart` in
   `src/data/locale-expansion-publication.json` to released with a reviewer
   and date. That is Dias's call (a production switch-on); this branch keeps it
   held.

## How to preview

```bash
PUBLIC_LOCALE_EXPANSION_PREVIEW=de npm run build
```

`=1` previews every held family, German included. The page is then built at
`/de/birth-chart/` with `<meta name="robots" content="noindex, follow">`,
`<html lang="de">` and `og:locale` `de_DE`. It is in no sitemap, no search
index and no hreflang set, and no other page links it: the footer's language
list on the English, Spanish, Portuguese, French, Italian and Russian birth
chart pages leaves German out, and the German page lists itself as the current
language only.

## What changed

| Area | Change |
| --- | --- |
| Held route | `birth-chart` family (`/birth-chart/`) and route in `src/lib/locale-expansion/policy.mjs`; `entries.de.birth-chart` held in `src/data/locale-expansion-publication.json` with its hold reason; entry `src/locale-pages/de/birth-chart.astro` (German FAQ, structured data with `inLanguage: de`, `noindex` from `isHeldPreview`). `scripts/i18n-hreflang-policy.mjs` knows the family's one path. |
| Page body | `LocalizedBirthChart.astro` gains `de` and a full German copy table. On the German page every link to an English page carries the English-seam cue (COPY-DECK §7): " (derzeit nur auf Englisch)" after prose links, " (auf Englisch)" after short labels (breadcrumb, sign guide links, the four next-step cards), with `hreflang="en"` and the tooltip. The released locales' links are unchanged. No email capture and no Guide line, as on the Russian page. |
| §10 hooks | `src/lib/locale-joins.ts`: `fixedDecimal` (German decimal comma through `Intl.NumberFormat('de-DE')`, every other locale keeps `toFixed`), `natalPointLabel` ("Radix-Mond", hyphen join), `signGuideLinkLabel` ("Mehr über das Sternzeichen Widder", never "Lesen Widder"), `germanEnglishSeam`. Used in `ChartCalculator`, `Inspector`, `ProfileDashboard` and `BabyZodiac` (English cue on the birthday link, as Russian has). |
| Sign labels | `src/lib/sign-labels.ts` answers German sign names, dates, essences, elements and modalities and hands every other locale to `src/lib/signs.ts` unchanged. `signs.ts` is in the daily publication's generator digest, so it is left byte for byte; the files on the German page's import path read these labels from `sign-labels.ts` instead. `src/lib/sign-display.ts` also stays as published (the AI runtime bundles it, and `/today/` would otherwise carry the German tables over its size budget); the German nav's sign menu reads its German dates in `section-signs.ts`. |
| Islands | German is a `LookupLocale` in the calculator's islands and their copy tables: tour, share dialog and positions sheet, saved records, birth calendar, calendar subscription, share and story cards, chart lens, 3D view, chart context, notices, install prompt. Planet, aspect and Moon phase names in `src/lib/i18n/astrology-labels.ts`, which answers German and hands every other locale to `astrology.ts`; `astrology.ts` stays as published because the AI runtime bundles it. |
| Chrome | German footer copy, mobile dock, nav tool labels, schema and breadcrumb labels (`src/strings/seo.ts`). The layout, SEO, nav and footer read `ShellLocale` (`PageLocale` plus the staged catalogs, in `src/lib/i18n/staged.ts`) so the held page renders its chrome in German; `PageLocale` in `core.ts` is unchanged, and no route list gains `de`. |
| Gate | `scripts/staged-catalog-locales.mjs` and `scripts/check-dist.mjs`: a default build still fails on any `dist/de/`, `/de/` href, `hreflang="de"`, `de_DE` or `<html lang="de">`. A preview build may build exactly the held preview pages, which must be noindex, outside the sitemap and search, carry no `hreflang="de"` and be linked from no other page. The held page registers no WebMCP agent tool. |
| Footer and nav | The footer's language list shows a staged locale only on its own page, so no released page links German. The German page has no footer email form. The free-answer trust link carries the English-seam cue in German only. On German pages the desktop nav gets wider first two tracks so "Sternzeichen" never runs into "Lernen". |
| Claims ledger | `docs/claims/ledger.json` lists the page's three new accuracy and time-history sentences under the same claims as their English, Spanish and Russian originals (`acc.jpl-gate`, `time.pinned-history`). |
| Allowance | `.github/phase1-scope-allowance.json` re-pinned to `a8b0845b` with the protected `src/lib/i18n/` paths this stack changes (#1436's and this branch's). If `main` moves, or #1436 merges first, it needs re-pinning. |

## Wording a native reader should check

- "Horoskopblatt" for the chart sheet (share dialog).
- "Rechenprotokoll" for the calculation record, kept apart from
  "Rechenbeleg" (receipt).
- "Sekte" for sect in the 3D view: the Hellenistic term, but everyday German
  reads it as "cult".
- "Finsternissaison", "Taghoroskop" and "Nachthoroskop".
- The sample reading's three short paragraphs and the four anatomy notes.
- "Gespeicherte Horoskope" (COPY-DECK §4 already lists it as open).

## Checks run

On this branch after merging #1436 at `fb143036` and main at `a8b0845b`,
2026-12-14, in a cloud sandbox:

- `npm run build` (default): passes. No `dist/de/`, no `/de/` URL in either
  sitemap, bundle budgets pass.
- `PUBLIC_LOCALE_EXPANSION_PREVIEW=de npm run build`: passes, with its own
  `check-dist` pass. In Chromium, `/de/birth-chart/` renders in German with
  `lang="de"` and `noindex`; a chart for Berlin, 15 May 1990, 14:30 shows its
  result in German with no console errors, on desktop and on a phone.
- `npm run ai:check`: passes, with #1436's isolation kept (no change to the
  seven panel fingerprints, the AI runtime or the plugin bundles).
- `npm run check`: 0 errors. `node scripts/check-dist.mjs`: OK, 5825 HTML
  files. `node scripts/phase1-scope-guard.mjs`: PASS.
- Phase 1 visual evidence recaptured (`npm run test:phase1:acceptance`, 18/18),
  because the template digest covers the changed shared source.
- `npm test`: 12,466 passed, 7 failed in two files this branch does not touch.
  `tests/returns-worked-examples.test.ts` (6) reads git history, and the
  sandbox's checkout is shallow; `scripts/github-actions-trust-contract.test.mjs`
  (1) checks a directory listing of the runner. CI on the pull request is the
  record for both.

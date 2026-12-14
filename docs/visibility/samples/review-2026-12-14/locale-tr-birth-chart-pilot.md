# Turkish first-page pilot, held: review notes, 2026-12-14

Job: ZOD-533 (runbook step 5, the first held Turkish page), the Turkish
counterpart of the German pilot ZOD-519. Stacked on the Turkish fonts and R0
foundation (`claude/locale-tr-fonts-and-r0`, draft PR #1445), merged with
`origin/main` at `a8b0845b`. Nothing here publishes Turkish.

This is an AI pass over an AI draft. No native Turkish speaker has read the
page copy (`docs/i18n/staging/tr/CHECKLIST.md` still lists that review).

## What it adds

- **Turkish formatting hooks**, `src/lib/locale-expansion/turkish-format.ts`,
  outside the frozen `src/lib/i18n/` tree, built on the R0 casing helpers
  (`src/lib/i18n/turkish-case.ts`, re-exported):
  - dates and times from `Intl` `tr-TR`: "8 Ekim 1995", "8 Ekim 1995 Pazar"
    (weekday last), "08.10.1995", a 24-hour clock "14:00";
  - ranges in words, "21 Mart ile 19 Nisan arası", never `formatRange`, whose
    `tr-TR` output carries an en dash between thin spaces (the test shows it);
  - numbers with a decimal comma ("1,3"), orbs "1,2°", positions in a sign
    "15° 01′" (truncated, as the English sample), coordinates "41,88° K,
    87,63° B";
  - percent before the number, "%72", and the approved label
    "Yorum netliği %70" for every value `src/ai-tools/reading-confidence.ts`
    gives (the English label is unchanged);
  - house ordinals ("7. ev", "yedinci ev"), the twelve signs in five cases
    ("Koç'ta", "Yengeç'e", "Balık'ın", "Koç burcu", "Koç burcunda"),
    `signInTr` (mirrors `signInRu`), `bodyInSignTr` ("Mars Koç'ta"), and the
    sign-guide link in Turkish word order, "Koç burcunu oku";
  - planets and aspects as the glossary writes them ("Plüton", "Üçgen",
    "Karşıt");
  - `assertNoDashTr`, through which every date formatter's output passes.
- **Tests**, `turkish-format.test.ts` (27): dotted and dotless i in both
  directions, no stray U+0307, each default-casing bug shown beside its fix,
  every sign, planet and aspect round-tripped through upper and lower case,
  Turkish collation (ı before i; ç, ğ, ö, ş, ü after their base letters),
  the `/iu` trap, all twelve months and seven weekdays, the sign table held to
  `glossary.json` case by case, vowel harmony and the voiceless consonants
  checked mechanically for all twelve locatives, and a sweep of a whole leap
  year of dates, every percentage 0 to 100 and every helper output for dashes.
- **The page copy**, `src/lib/locale-expansion/birth-chart/tr.ts`, informal
  "sen" throughout, and `tr.test.ts` (7): the Turkish copy rules
  (`copyProblems('tr')`: dashes, banned words, English leftovers, spacing),
  the five Turkish wing-vocabulary rules, no "siz", no "fal", no exclamation
  marks, sentence-case headings, no promised dates for English pages, and the
  sample sentences held to the sample chart (Güneş Terazi'de 10. evde, Ay
  Koç'ta 4. evde, yükselen Oğlak).
- **The held route**, `/tr/birth-chart/`: a `birth-chart` family in
  `src/lib/locale-expansion/policy.mjs` with its route, the entry
  `src/locale-pages/tr/birth-chart.astro`, and one held record entry,
  `tr.birth-chart` in `src/data/locale-expansion-publication.json`.
  `scripts/i18n-hreflang-policy.mjs` knows the family's one path and its base
  (en, es, pt, fr, it, ru), so a future release counts its hreflang blocks
  correctly; while held it adds nothing.

## How it stays held

- An ordinary build injects no Turkish route: the record holds the family
  unreleased, and `localeExpansionRoutes()` injects a held family only under
  `PUBLIC_LOCALE_EXPANSION_PREVIEW=tr` (or `=1`). A preview of other locales
  (`=es,pt`) builds no Turkish page either. `new-locale.test.ts` checks all
  three cases.
- Under the flag the page is `noindex, follow` (set on the page itself, not
  derived), so `SEO.astro` emits no hreflang or `og:locale:alternate`, and
  `isHeldPreview('tr', '/birth-chart/')` is true; it is in no sitemap.
- The page refuses to build if the record ever marks it released: Turkish
  is not a page locale yet, so a release needs Turkish chrome first, not just
  a record edit.
- `tr` stays out of `RELEASED_LOCALES`, `CATALOG_LOCALES`, `SECTION_LOCALES`
  and the active hreflang set (all still tested in `new-locale.test.ts`).
  `src/pages/tr/` does not exist; `src/locale-pages/tr/` holds only
  `birth-chart.astro`, and the test pins that list.
- `src/components/SiteFooter.astro` lists only page locales in its
  language links. Without that filter, a preview build put a "Türkçe" link on
  the released English, Spanish, Portuguese, French, Italian and Russian
  birth chart pages, which the R2 and English-link checks rightly refused.
  An ordinary build is unchanged: the held Turkish path is never renderable
  there.
- `scripts/check-dist.mjs` still fails on any `/tr/` output, except a held
  preview page that is `noindex`; the WebMCP locale prefix (in
  `src/lib/webmcp/calculator-tools.ts` and its check) learns `tr`, so the
  preview page registers the calculator tool as the other locales do.
- `npm run ai:check` passes with no panel byte or fingerprint change: nothing
  the panels bundle was touched (`core.ts`, `client.ts`, the catalogs).

## What is honestly still English on the pilot

- **The chrome** (navigation, footer, `<html lang="en">`): `Base.astro`
  normalizes any locale that is not a page locale to English. The Turkish
  content sits inside `<div lang="tr">`, so screen readers, hyphenation and
  CSS casing use Turkish rules there.
- **The calculator form**: the `ChartCalculator` island reads only a released
  client catalog (`requireCatalogLocale`), and the form says so in one plain
  line above it: "Hesaplama formu şimdilik yalnızca İngilizce." Making it
  Turkish means adding `tr` to `CATALOG_LOCALES` in `src/lib/i18n/core.ts`,
  which the published AI panels bundle byte for byte, so it belongs to the
  release step with new panel addresses.
- **Links to English pages** (the three sign guides, Methodology) keep a
  Turkish label and carry the R0 cue " (şimdilik yalnızca İngilizce)", with
  `hreflang="en"`.
- The sample wheel's sign titles inside the SVG stay English
  (`LocalizedSignTitles` has no Turkish table yet).

## Wording that needs Dias's yes before release

The accuracy and privacy answers restate the reviewed English and Russian
pages' claims in Turkish (NASA JPL comparison "derecenin yüzde biri
düzeyinde", the IANA history, local mean time before zone time, nothing sent
to a server). They add no claim, but accuracy wording is on the list in
`AGENTS.md`, so each needs his yes, and a native read, before the page is
released.

The accuracy answer carries the same caveat as the Russian page about the
older IANA records for places whose clocks later matched another city's (the
database's maintainers trust them less). Its three claim sentences are
recorded in `docs/claims/ledger.json` (`acc.jpl-gate`, `time.pinned-history`).

## Checks

Run on 2026-12-14 in a cloud container, Node 24, after the last source edit:

- `npm ci`: clean install.
- `npm run ai:check`: pass, no panel byte or fingerprint change.
- `npm run build` (no preview flag): pass, every postbuild check included;
  no `/tr/` output in `dist/`.
- `PUBLIC_LOCALE_EXPANSION_PREVIEW=tr npm run build`: pass. `/tr/birth-chart/`
  is `noindex, follow`, has no hreflang alternates, is in no sitemap, and its
  HTML holds no em or en dash. Checked at 1280px and 390px in Chromium with no
  page errors.
- `npm run check`: pass.
- `npm test`: 12,389 pass, 7 fail. The 7 (six in
  `tests/returns-worked-examples.test.ts`, one in
  `scripts/github-actions-trust-contract.test.mjs`) fail the same way on an
  untouched `origin/main` checkout in the same container: the first needs git
  history a shallow clone lacks, the second lists the container's own paths.
  CI is the judge for both.
- `node scripts/check-dist.mjs`: pass (5,825 HTML files).
- `node scripts/phase1-scope-guard.mjs`: pass, the allowance re-pinned to
  `a8b0845b`.
- Phase 1 evidence recaptured (`npm run test:phase1:acceptance`, 18/18), as
  the new files under `src/lib/` change the template digest. Only the
  manifest and `today-360.png` moved; that capture's text is unchanged and it
  is 45px shorter, from the page's live sky section rendering at a later hour.

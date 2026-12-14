# Adding the next locale (prepared, not published)

The candidates are German (`de`), Polish (`pl`), Turkish (`tr`), Japanese
(`ja`) and Hindi (`hi`). Part 2 of the locale expansion prepares the work
and publishes nothing. The choice waits for Keyword Planner volumes:
Part 5 writes `docs/visibility/keywords/{de,pl,tr,ja,hi}.csv`, and Dias
chooses.

## What exists now

- `src/lib/locale-candidates/candidates.mjs` holds each candidate's code,
  hreflang, Intl locale, script, direction, path prefix, Keyword Planner
  settings, font status and the register question for its copy deck. It
  contains no volumes or market sizes.
- `node scripts/new-locale/font-coverage.mjs` reports which candidates the
  self-hosted fonts can already draw. Today German is covered. Polish and
  Turkish need the latin-ext subsets of the same three families. Japanese
  and Hindi need a new self-hosted family.
- `npx vite-node --script scripts/new-locale/scaffold.ts <code>` writes
  `docs/i18n/staging/<code>/`:
  - `catalog.json`: every key of the English UI catalog with an empty target;
  - `glossary.json`: signs (with their grammatical cases), planets, aspects,
    Moon phases, houses and key terms;
  - `COPY-DECK.md`: the rules every locale follows plus this language's open
    decisions;
  - `CHECKLIST.md`.

  It touches nothing under `src/`.
- `scripts/new-locale/new-locale.test.ts` holds that no candidate appears in
  `LOCALES`, in the publication record or in the hreflang policy. The
  scaffold always produces a complete skeleton, and the font status stays as
  stated.

## From choice to release (each step a draft PR)

1. **Choose.** (Done on 2026-12-01: German, see the end of this file.)
   Dias picks the locale after the Keyword Planner volumes are
   in. Run the scaffold for it and commit the staging folder.
2. **Write the deck and glossary** natively. A native speaker reads them
   before any page is written (the review recommendation in
   `docs/visibility/samples/REVIEW.md` applies).
   Every staged page and file is then checked with
   `npm run i18n:staging:check` (`scripts/i18n-staging-check.mjs`: dashes,
   title and description length, banned terms, sign-name rules, H2, FAQ and
   link parity with the English twin, the locked pair headings and title).
3. **Fonts.** Add the self-hosted subsets the font check names. There are
   no external font hosts.
4. **R0 foundation.** Add the locale to `LOCALES` and `LOCALE_META` in
   `src/lib/i18n/core.ts`, turn `catalog.json` into
   `src/lib/i18n/ui/<code>.ts`, and add the language's banned terms to the
   boundary scanner (`scripts/consumer-boundary-lib.mjs`) and to
   `src/lib/locale-expansion/copy-rules.ts`. Every route stays absent. These
   files are under the Phase 1 freeze, so the PR needs a one-time allowance.
5. **R1 content, held.** Write the language modules of the locale expansion
   (`src/lib/locale-expansion/{horoscope,lunation,zodiac-dates}/<code>.ts`,
   `daily-copy`, and a daily renderer as `daily-ru.ts` does). Add the
   locale's entries to `src/data/locale-expansion-publication.json`, all
   held, and add the entry files under `src/locale-pages/<code>/`. Preview
   with `PUBLIC_LOCALE_EXPANSION_PREVIEW=<code>`.
6. **Native review** of the generated sample sheet
   (`scripts/locale-expansion/sample-sheet.ts`).
7. **R2 release** in small batches as `docs/visibility/RELEASE-PLAN.md`
   sets them (no weekly ceiling since 3 December 2026; each batch has AI
   review notes and an independent review before merging).

## The choice rule (decided 2026-11-09, delegated by Dias)

When Part 5's Keyword Planner volumes are in:

1. Sum each candidate's monthly volume over the five families (horoscope,
   compatibility, birth chart, Moon, sign meaning), variants included.
2. Discount Hindi by half for the horoscope and sign-meaning families:
   Indian search for these mostly means sidereal (Vedic) astrology, which
   the site does not compute.
3. Pick the highest total. On a tie within 10 percent, pick the candidate
   whose fonts are already covered (German), then the one that needs only
   latin-ext subsets (Polish, Turkish).
4. If the volumes never arrive, the default is German: its fonts are
   covered, its search market is large, and its copy needs no new script.

The choice still starts as a draft PR (step 1 above), so Dias
sees it before any page is written.

## The choice: German (decided 2026-12-01, delegated by Dias)

The Keyword Planner volumes have not arrived yet (every figure in
`docs/visibility/keywords/de.csv` is still TBD). Rather than wait for them,
the choice is made now on rule 4's default: the next locale is German. Asked on 2026-12-01, Dias delegated the choice to the
languages session, which confirmed it on outside evidence (third-party
estimates, not Keyword Planner): German head terms are mid-sized, its
calculator searches are clear, and one public table of ad rates by country
puts Germany highest of the candidates (an outside estimate, not checked
against the site's own income). Japanese demand is mostly other systems (tarot, animal and
four pillars readings), and Hindi demand is Vedic.

- German starts with the calculators only, as Russian did, and its prose
  families follow once the copy deck and glossary have had their review.
- It comes after the held Spanish, Portuguese, French and Italian pages are
  moving: depth in the released languages first.
- Polish, Turkish, Japanese and Hindi are not started, nor is Arabic
  (not one of the five candidates; it has a copy deck and no pages). When the
  Keyword Planner volumes arrive, the rule above orders what follows German.


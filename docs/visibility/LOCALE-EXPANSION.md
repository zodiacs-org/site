# Locale expansion: es, pt, fr and it (built, released in batches)

Part 1 of the visibility program in [FAMILIES.md](FAMILIES.md) (PR #924). It
completes the five high-volume families in Spanish, Portuguese, French and
Italian. Every new page was built **held**: a page is published only when
Dias releases it, family by family, in small reviewed batches
([RELEASE-PLAN.md](RELEASE-PLAN.md): no weekly ceiling since 3 December 2026,
by owner decision; each batch has AI review notes and an independent review
before merging). The table below shows what is released and what is still
held.

## What is built

As the release record (`src/data/locale-expansion-publication.json`) stands
after batch 7, 2026-12-13:

| Family | Paths (English twin) | es | pt | fr | it |
|---|---|---|---|---|---|
| Daily horoscope + hub | `/horoscopes/`, `/horoscopes/{sign}/` | live | live | 13 live | 13 live |
| Today | `/today/` | live | live | 1 live | 1 live |
| Tomorrow, week, month, love, work, 2027 | `/horoscopes/{sign}/{period}/` | 72 live | 72 live | 72 live | 72 live |
| Single full Moon | `/full-moon/{date}/` (every date the English publishes) | 2026-12-24 live, the rest held | 2026-12-24 live, the rest held | 2026-12-24 live, the rest held | 2026-12-24 live, the rest held |
| Single new Moon | `/new-moon/{date}/` | held | held | held | held |
| Zodiac dates | `/learn/zodiac-dates/` | 1 live | 1 live | 1 live | 1 live |

The Spanish and Portuguese daily horoscopes, hub and Today were live before
the record and are not in it; everything else in the table is released or
held there.

Sign guides, rising sign pages, the 78 pairs, the calculators and the sky
calendar hubs were already live in all four languages. What the English site
has in these families that the four languages still do not: the 26 event
pages under `/events/`, Mercury's dated retrograde pages, Venus and Mars
retrograde, the void-of-course Moon page, and the Learn reference pages
(houses, planets, aspects, placements). Those are the next build.

## How it is held

`src/data/locale-expansion-publication.json` has one entry per locale and
family. `src/lib/locale-expansion/policy.mjs` reads it once, for the pages,
the route integration, the sitemap, hreflang and the postbuild checks:

- **Held** (`released: false`, the committed state): the route is not
  injected, so the page is not built. No hreflang, no sitemap entry, no link
  in the language's own pages (those links fall back to English with
  `hreflang="en"` and the English-only cue).
- **Preview**: `PUBLIC_LOCALE_EXPANSION_PREVIEW=1` in the shell (not a `.env`
  file) builds every held family as `noindex` pages outside the sitemaps and
  hreflang, for review on a preview deploy. The flag cannot publish.
- **Released**: `released: true` with `reviewer` and `reviewedAt`, and
  `reviewType` (`native` or `ai`; a record without it counts as native). A release
  without both fails the build. The pages become indexable, join the locale
  sitemap through `alternatePathEntries`, get reciprocal hreflang with
  x-default, and the localized pages link to each other.

To release, flip one entry (12 pages for a horoscope period, 13 for the daily
family, 1 for today or zodiac dates, 62 for a whole Moon family, so Moon pages go out a few dates at a time through `paths`), in one small
pull request with AI review notes and an independent review before merging
([RELEASE-PLAN.md](RELEASE-PLAN.md): no weekly ceiling since 3 December
2026). `check-dist` and the
hreflang policy count released families automatically.

The Spanish, Portuguese, French and Italian Tools pages read the record too:
their "Also available in English" horoscope row names only the readings
(the daily edition, tomorrow, week, month, love, work, 2027) that the
language does not have yet, in the period switch's own labels, and the row
and its section are left out when there are none
(`src/lib/locale-expansion/english-only-horoscopes.ts`, held by its test).
Since batch 7 (2026-12-13) the row is empty in all four languages, so none of
the four pages has that section. The row needs no code change when the record
changes, but the page does change: a horoscope family released or held back
in one language changes that language's Tools page, which then needs that
day's date in `src/pages/sitemap.xml.ts`. Like the English Tools page, each
of the four lists its language's horoscopes hub among its tools, after Moon
phase, titled with the navigation's label and described with the
navigation's own words ("Lectures quotidiennes pour ton signe.").

The horoscope hubs and sign pages in those four languages follow the same
record. A hub's note on the longer readings names, in those labels, only the
ones the language does not have yet, linked to the English hub, and is left
out when there are none; a sign page's list of longer readings links each
released reading in the language and the rest to the English page with the
English-only cue (`src/lib/locale-expansion/sign-period-rows.ts`). Those
pages carry the day's edition date in the sitemap already, so a release
needs no other date for them. The translated birth chart pages tell the
chart tour whether the language's monthly horoscopes are released, so its
last card links the monthly page in that language once they are.

The browser drive for the daily pages (`tests/locale-discovery-drive.mjs`,
run by the Browser Evidence workflow) reads the same record: each daily
route's languages are the daily editions' base languages plus
`publishedLocalesForPath`, with each language's address and tag from
`LOCALE_META`. It clicks the language switch through every language Today,
the horoscope hub and a sign page are published in, and checks that the
Spanish, Portuguese, French and Italian homes' forecast links and each
translated Tools page's Today card lead where the record says. The words it
checks a page by are in its `LOCALE_COPY` table. A language that is new to
the daily pages needs a row there in the release pull request, and
`tests/locale-discovery-drive.test.mjs` fails until it has one. Before
ZOD-496 it reported two faults on the French and Italian pages:
the French navigation's labels overlapping from 1040px wide, and Tools pages
whose Today card still led to the English page.

## How the copy is written

Nothing is translated from English sentence by sentence.

- `src/lib/locale-expansion/horoscope/engine.ts` turns the English
  program's receipts (`src/data/horoscope-program.json`) into plain facts:
  a body in a sign and solar house on a day, or a dated event with its house.
  The monthly reads the transit catalog of the month the English monthly
  publishes, with NASA-refined times.
- `src/lib/locale-expansion/horoscope/{es,pt,fr,it}.ts` write each passage in
  that language from those facts, with their own house themes, first steps,
  sign lines and closers. Each localized passage keeps the English passage's
  receipts, so every language answers to the same evidence.
- The Moon pages (`lunation/`) and zodiac dates (`zodiac-dates/`) follow the
  same pattern from the events catalog and `src/lib/zodiac-dates.ts`.
- The French and Italian daily pages reuse the Spanish and Portuguese
  components. Their copy moved into `today-copy.ts` and `hub-copy.ts` beside
  `horoscope-copy.ts`, and the fr/it strings live in
  `src/lib/locale-expansion/daily-copy/`. The daily reading text itself was
  already written for fr and it in `src/lib/i18n/daily-reading.ts`.

Register: Spanish tú, Portuguese você (pt-BR), French tu, Italian tu,
matching the existing daily readings.

## Checks

- `src/lib/locale-expansion/copy.test.ts`: every passage, heading, month,
  Moon page and chrome string in every written locale passes
  `copyProblems()` (`copy-rules.ts`): no dashes, no template leaks, no
  leftover English, nothing about investing, betting, guarantees, diagnoses
  or market and crypto words. One passage per English passage with its
  receipts; signs read differently from each other (shingle Jaccard under
  0.75); titles 60 characters or fewer; the reading confidence label in each
  language.
- `src/lib/locale-expansion/policy.test.ts`: the record is committed held; a
  release needs a reviewer; preview builds but never publishes; no route is
  injected while held.
- `scripts/i18n-hreflang-policy.test.ts`: the block arithmetic for released
  families.
- `npm run check:consumer-boundary` scans the new copy like any consumer
  source.

## Native review

`npx vite-node --script scripts/locale-expansion/sample-sheet.ts` writes
[samples/es.md](samples/es.md), [samples/pt.md](samples/pt.md),
[samples/fr.md](samples/fr.md) and [samples/it.md](samples/it.md): one sign's
every period, the month, a full and a new Moon and the zodiac dates text,
with the English beside each and a reviewer checklist. The copy was written
by AI and no native speaker has read it. By owner decision (2026-11-22) an
AI review pass is accepted for now in place of a native read, and each
release records it (see the gate in [RELEASE-PLAN.md](RELEASE-PLAN.md)).

## The one frozen file

The hreflang and rendering policy lives in `src/lib/i18n/index.ts`, which
`scripts/phase1-scope-guard.mjs` freezes. The change there is one hook,
`withExpansion()`, that adds released (or previewed) locales to a path's set
and changes nothing while every family is held. The guard needs a one-time
allowance. Dias delegated that decision on this pull request (see
[RELEASE-PLAN.md](RELEASE-PLAN.md)), and the allowance is committed as
`.github/phase1-scope-allowance.json`, in the shape below, with `baseCommit`
re-pinned to `main` each time `main` is merged in.

```json
{
  "version": 1,
  "id": "locale-expansion-hook-2026-11-09",
  "baseCommit": "<the PR's base commit>",
  "protectedPaths": [
    "src/lib/i18n/index.ts"
  ]
}
```

## Russian (part 2, built, held)

Russian joins the same record as a fifth locale, with every family held,
including three it lacked that es, pt, fr and it already publish:

| Family | Russian pages |
|---|---|
| Daily horoscope + hub, today | 14 |
| Tomorrow, week, month, love, work, 2027 | 72 |
| Full and new Moon pages (2026 to 2030) | 124 |
| Zodiac dates | 1 |
| Sign guides (`sign-guide`): already built at `/ru/{sign}/` as noindex; a release makes them indexable | 12 |
| Rising-sign profiles (`rising-profile`) | 12 |
| Compatibility pairs (`compatibility-pair`) | 78 |

- The daily reading comes from `src/lib/locale-expansion/daily-ru.ts`, beside
  the frozen renderer, with the same line selection and receipts.
- The copy follows `docs/i18n/RU-COPY-DECK.md`, with one exception: the deck's
  spaced em dash. The house rule bans dashes, so the Russian copy uses commas,
  colons and full stops instead.
- The guide and share blocks have no Russian, so the Russian daily pages
  leave them out, as the existing Russian pages do.
- `signInRu()` writes «во Льве»: Russian puts «во» before Льве. The live
  rising calculator, the horoscope event labels, the explorer inspector, the
  sky ticker, the chart calculator, the Moon phase tool, the baby zodiac tool
  and the Russian birth chart all use it, within their bundle budgets.
- The independent review of the Russian copy is in
  `samples/review-2026-11-09/ru.md`, and every item is applied.

Russian's release status (#924, decision 1) was delegated to the agent and
is decided in [RELEASE-PLAN.md](RELEASE-PLAN.md#russian-decided-2026-11-09-delegated-by-dias):
released through the same batches, after the other four locales'
computed batches, sign guides first. Since 2026-12-01 the Russian entries
are on hold (see that section). This part builds and holds the pages;
it releases nothing.

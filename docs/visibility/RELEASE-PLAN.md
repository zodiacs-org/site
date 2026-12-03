# Locale expansion release plan (decided 2026-11-09)

Dias delegated three decisions on PR #926 to the agent: the freeze-guard
allowance, the release batching and native review. This file records the
batching. The other two decisions are in the PR description and in
[LOCALE-EXPANSION.md](LOCALE-EXPANSION.md).

## The rule

- **At most 40 translated pages in any rolling 7 days**, counting every
  locale together, since 2026-12-01 (see "Translated pages go out at up to 40
  a week" below; the first plan was 10). Fixes to pages already live do not
  count.
- **One batch is one small pull request** that edits only
  `src/data/locale-expansion-publication.json`: `released: true`, `reviewType`,
  `reviewer`, `reviewedAt`, and, for part of a family, `paths` (the English paths being
  released). `check-dist`, hreflang and the sitemaps follow the record by
  themselves, so the batch PR shows exactly which pages go live. The record
  rejects a `paths` entry from another family.
- **Nothing is released before #926 merges**, and every batch PR goes through
  the usual draft, CI, review and merge-log path.
- **Slots are kept each week for the next Moon page** (2 of 10 in the first
  plan, 8 of 40 now: a full and a new Moon in four locales), released at
  least 10 days before the date in all four locales. Moon pages are
  computed facts with short prose, and their search interest peaks in the
  days before the date.

## Order and reasons

1. **Computed pages first.** These are zodiac dates, today, and the upcoming
   full and new Moons. Their sentences mostly state calculated facts (dates,
   times, degrees, houses), so a wording slip costs least. The copy rules and
   the independent AI review cover them well.
2. **Spanish and Portuguese periods next.** The order is week, month,
   tomorrow, then love, work and 2027. This is #924's top cell: the
   largest family, and the daily pages in these languages already show the
   pipeline works.
3. **French and Italian daily, then their periods.** These are the biggest
   build, with no published history yet. They wait until the Spanish and
   Portuguese periods show movement in Search Console.
4. **Moon pages for dates already past go last.** Their search value is low,
   and they exist mainly so that previous and next links stay in one
   language.

## The first six batches

| Week | Pages | Count |
|---|---|---|
| 1 | zodiac dates es, pt, fr, it; today fr, it; full Moon 2026-11-24 es, pt, fr, it | 10 |
| 2 | new Moon 2026-12-09 es, pt, fr, it; full Moon 2026-12-24 es, pt (fr and it in week 3); horoscope hub fr, it; weekly es (aries, taurus) | 10 |
| 3 | full Moon 2026-12-24 fr, it; weekly es (gemini to capricorn, 8 signs) | 10 |
| 4 | new Moon 2027-01-07 es, pt; weekly pt (aries to scorpio, 8 signs) | 10 |
| 5 | new Moon 2027-01-07 fr, it; weekly es (aquarius, pisces); weekly pt (sagittarius to pisces, 4 signs); monthly es (aries, taurus) | 10 |
| 6 | full Moon 2027-01-22 es, pt; monthly es (gemini to capricorn, 8 signs) | 10 |

The table is the first plan, at 10 a week; since 2026-12-01 a week carries
up to 40 pages in the same order (see below), so these six batches are about
a week and a half. The order continues the same way after them. The whole set is 816 pages: 197 each in Spanish and
Portuguese, 211 each in French and Italian. Each locale's Moon families
follow every full and new Moon the English publishes, 62 of each from 2026
to 2030. At 10 a week that was about 82 weeks; at 40 it is about 21. The Moon pages for dates
in 2028 to 2030 come due in date order, so they never wait at the back.

## No 2026 yearly pages (ZOD-31)

The localized 2026 yearly horoscopes (12 pages in each of the four
languages, 48 in all) are out of the set. At 10 pages a week, with the years
last, they could not publish before 2026 ends, and a new page about a year
that is over is thin. The English 2026 pages are unchanged. The record
refuses a yearly family released with a review date after its year.

## Translated pages go out at up to 40 a week (decided 2026-12-01, delegated by Dias)

This replaces the decision of 2026-11-10 to keep these pages at 10 a week.
Asked on 2026-12-01 whether to lift the cap, Dias delegated the decision to
the languages session.

- **The rule.** A translation of a page already live in English may be
  released at up to 40 pages in any rolling 7 days, all languages together.
  Every other net-new indexable page keeps the Growth OS limit of 10
  (`docs/growth/README.md`, rule 5, which names this exception). The two
  are counted apart: a week holds at most 40 translations and at most 10
  other new pages.
- **Reasons.** No batch has been released yet, so there is no evidence
  from either pace. At 10 a week the 816 held pages
  take about 82 weeks, and the dated ones (the 2027 yearly horoscopes, each
  Moon page) lose their value while they wait. The English twins are already
  live, so these pages add languages, not new kinds of page. At
  40 a week the set takes about 21 weeks.
- **What does not change.** Each batch is still one small pull request, still
  needs Dias's own yes before it merges, and still passes the gate below.
  The order above holds; a week now carries about four of the old batches.
  The Moon rule scales with it: the next full and new Moon go out in all four
  languages at least 10 days before the date.
- **Review point.** After the first 160 translated pages, or four weeks
  from the first batch if that comes sooner, the plan is looked at again
  with Search Console: indexed share, impressions and any quality signal. If the
  pages are not being indexed, the pace drops back to 10.

## Gate for each batch

- A release needs a review record. By owner decision (2026-11-22), an AI review pass is accepted for now in place of a native speaker's read (`reviewType: "ai"`, with `reviewer` reading "AI review" and no model name). No paid native review is planned.
- `npx vitest run src/lib/locale-expansion` passes, along with the full CI.
- For a family's first batch in a language: the independent review notes in
  [samples/REVIEW.md](samples/REVIEW.md) are applied, and the sample sheet is
  regenerated.
- After merge and deploy: one live page from the batch is checked for
  `index`, self-canonical, reciprocal hreflang and its sitemap entry. The
  batch is logged in the merge log issue.

## Russian (decided 2026-11-09, delegated by Dias)

**On hold since 2026-12-01 (delegated by Dias):** the Russian entries stay
held until it is checked whether Russian traffic can earn ad income at all.
The 22 live Russian pages are unchanged. The plan below is what applies if
the hold is lifted.

Russian is released through the same plan, inside the same weekly limit,
and never ahead of the Spanish, Portuguese, French and Italian computed
batches it would compete with. Its 313 held pages wait behind the first six
batches above.

- **Order.** The 12 sign guides first, two a week: they are already built at
  `/ru/{sign}/` and only change from noindex to indexable. Then zodiac dates,
  today and the next Moon pages, then the daily hub and signs, then the
  periods in the order above, then the rising profiles and the 78 pairs,
  which carry the most prose.
- **Reasons.** The Russian pages pass the same copy rules and the same
  independent review as the other four locales, and the existing Russian
  calculators already earn Russian search traffic. Holding Russian back
  entirely would leave built, reviewed pages unused; releasing it ahead of
  the others would spend the weekly cap on the locale with the least
  evidence so far.
- **Gate.** The same per-batch gate applies. Before the first Russian batch,
  the review notes in `samples/review-2026-11-09/ru.md` stay applied, and
  the sample sheet `samples/ru.md` is regenerated. The pairs and profiles go out on the same
  AI review record as the rest (owner decision, 2026-11-22); nothing is
  bought.

Dias can reverse this at any time by leaving the Russian entries held; no
batch PR releases Russian without the usual draft, CI, review and merge
path.

# Locale expansion release plan (decided 2026-11-09)

Dias delegated three decisions on PR #926 to the agent: the freeze-guard
allowance, the release batching and native review. This file records the
batching. The other two decisions are in the PR description and in
[LOCALE-EXPANSION.md](LOCALE-EXPANSION.md).

## The rule

- **No weekly ceiling** (owner decision, 3 December 2026, recorded on
  ZOD-416). Each batch is one small pull request with AI review notes and an
  independent review before merging. The first plan allowed 10 translated
  pages a week, and from 2026-12-01 to 2026-12-03 the limit was 40 (see "No
  weekly ceiling for translated pages" below).
- **One batch is one small pull request** that edits only
  `src/data/locale-expansion-publication.json`: `released: true`, `reviewType`,
  `reviewer`, `reviewedAt`, and, for part of a family, `paths` (the English paths being
  released). `check-dist`, hreflang and the sitemaps follow the record by
  themselves, so the batch PR shows exactly which pages go live. The record
  rejects a `paths` entry from another family.
- **Nothing is released before #926 merges**, and every batch PR goes through
  the usual draft, CI, review and merge-log path.
- **The next Moon pages come first when they are due**: a full and a new
  Moon in four locales, released at least 10 days before the date in all
  four locales. Moon pages are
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

The table is the first plan, at 10 a week. With no weekly ceiling the
batches keep the same order and go out as each one is reviewed. The whole
set is 816 pages: 197 each in Spanish and Portuguese, 211 each in French and
Italian. Each locale's Moon families follow every full and new Moon the
English publishes, 62 of each from 2026 to 2030. The Moon pages for dates in
2028 to 2030 come due in date order, so they never wait at the back.

## No 2026 yearly pages (ZOD-31)

The localized 2026 yearly horoscopes (12 pages in each of the four
languages, 48 in all) are out of the set. At 10 pages a week, with the years
last, they could not publish before 2026 ends, and a new page about a year
that is over is thin. The English 2026 pages are unchanged. The record
refuses a yearly family released with a review date after its year.

## No weekly ceiling for translated pages (owner decision, 3 December 2026)

Translated pages have no weekly ceiling (owner decision, 3 December 2026,
recorded on Linear ZOD-416). This replaces the limit of 40 translated pages
in any 7 days (2026-12-01), which itself replaced the first plan's 10 a week
(2026-11-10).

- **The rule.** A translation of a page already live in English has no
  weekly ceiling. Every other net-new indexable page keeps the Growth OS
  limit of 10 (`docs/growth/README.md`, rule 5, which names this exception).
- **What changes in how a batch merges.** A batch no longer waits for
  Dias's own yes. Dias delegated batch 1 on 1 December 2026 (ZOD-390), and
  on 3 December 2026 (ZOD-416) set review-gated merging for every batch: a
  batch merges once it has AI review notes and an independent review, under
  the merge rule in `AGENTS.md`.
- **What does not change.** Each batch is still one small pull request and
  still passes the gate below. The order above holds. The Moon rule holds:
  the next full and new Moon go out in all four languages at least 10 days
  before the date.
- **Watching the results.** Search Console is still read for the released
  pages: indexed share, impressions and any quality signal. If the
  translated pages are not being indexed, that goes to Dias.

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

**Batch 1 hold lifted (delegated approval of 2026-12-14, ZOD-416 and
ZOD-511):** Dias's delegated owner approval, recorded on ZOD-416 and ZOD-511
on 2026-12-14, lifts the 2026-12-01 hold for Russian Release Batch 1 only: the
12 sign guides, zodiac dates and today (14 pages), with AI review notes in
`samples/review-2026-12-14/ru-release-batch-1.md`. For this batch it
explicitly supersedes the two-at-a-time order under "Order" below: the 12 sign
guides go out together with zodiac dates and today. The usual independent
review on the exact head commit and every required check still apply, and the
pull request stays a draft until they pass. Every other Russian family stays
held, and the 2026-12-01 hold continues for them until it is lifted again.

Russian is released through the same plan, in the same kind of batches,
and never ahead of the Spanish, Portuguese, French and Italian computed
batches it would compete with. Its 313 held pages wait behind the first six
batches above.

- **Order.** The 12 sign guides first, two at a time (Batch 1 is the one
  exception, released whole by the approval above): they are already built at
  `/ru/{sign}/` and only change from noindex to indexable. Then zodiac dates,
  today and the next Moon pages, then the daily hub and signs, then the
  periods in the order above, then the rising profiles and the 78 pairs,
  which carry the most prose.
- **Reasons.** The Russian pages pass the same copy rules and the same
  independent review as the other four locales, and the existing Russian
  calculators already earn Russian search traffic. Holding Russian back
  entirely would leave built, reviewed pages unused; releasing it ahead of
  the others would put first the locale with the least evidence so far.
- **Gate.** The same per-batch gate applies. Before the first Russian batch,
  the review notes in `samples/review-2026-11-09/ru.md` stay applied, and
  the sample sheet `samples/ru.md` is regenerated. The pairs and profiles go out on the same
  AI review record as the rest (owner decision, 2026-11-22); nothing is
  bought.

Dias can reverse this at any time by leaving the Russian entries held; no
batch PR releases Russian without the usual draft, CI, review and merge
path.

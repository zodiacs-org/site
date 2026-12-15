# Turkish R1 review notes: horoscopes, Today and Moon pages (ZOD-563)

Status: AI draft with mechanical verification (2026-12-14). Every file is
`draft: true`, `locale: 'tr'`, and nothing here is published or wired into the
site. No native Turkish reader has read these pages yet; that read is runbook
step 6 and comes before any release batch (`CHECKLIST.md`,
`docs/visibility/samples/REVIEW.md`).

## What is in this batch

47 files (46 drafts and this note), all under `docs/i18n/staging/tr/r1-horoscopes-moons/`.

- `horoscopes/hub.mdx`: the `/tr/horoscopes/` hub shell.
- `horoscopes/shared-strings.mdx`: shared labels (period switch, sky-row
  templates, event title patterns, reading confidence label and note).
- `horoscopes/{daily,weekly,monthly}/{sign}.mdx` (36): the shells for each sign
  and period, with an MDX comment where the day's reading goes.
- `today.mdx`: the `/tr/today/` framing (lede, planets table, retrogrades,
  aspects, further tools, FAQ).
- `moons/new-moon.mdx`, `moons/full-moon.mdx`: the dated-page templates with a
  title and description for each of the 12 signs.
- `moons/supermoons.mdx`: a proposal, not a template. There is no English
  supermoon page, so it is marked `status: proposal` for Dias to decide (see
  "Pages with no English twin" below).
- `moons/void-of-course-moon.mdx`, `moons/eclipses.mdx`.
- `retrogrades/mercury-retrograde.mdx`. Venus and Mars have no hub page in
  English (only dated event pages), so they are not drafted here.
- `zodiac-dates.mdx`: the `/tr/learn/zodiac-dates/` page with the 2026 and 2027
  ingress table.

These are chrome, templates and explainers. The daily, weekly and monthly
readings themselves come from the passage writers and are not drafted here.
The tomorrow, love, career and 2027 shells are not in this batch.

Sources were left untouched, and so was everything under `src/`, `public/` and
`.github/`.

## Shape of the files

| Item | Rule applied | Result |
| --- | --- | --- |
| Frontmatter | `locale: 'tr'`, `draft: true`, `published` and `updated` 2026-12-14 | 46 of 46 |
| `title` | 60 characters or fewer, checked with the longest placeholder fill (longest: 51) | 46 of 46 |
| `description` | 155 characters or fewer, same worst-case fill (longest: 154) | 46 of 46 |
| Per-sign titles and descriptions (`signPages` in the Moon templates) | same limits | 24 of 24 |
| Dashes | zero em dashes, en dashes, or any U+2010 to U+2015 and U+2212 glyph; no spaced hyphen used as a dash | 46 of 46 |
| Register | "sen" throughout, no formal "siz" | 46 of 46 |
| "sürgün" | none (these pages mention no detriment; if one is added, the term is "zarar" and "zarardadır") | 46 of 46 |
| Forbidden wording | the `glossary.json` banned-term, English-leftover and consumer-boundary patterns return zero hits | 46 of 46 |
| Links | every link starts with `/tr/`, no absolute URLs | 46 of 46 |
| Sign names | "burcu" with Terazi, Yay, Kova and Balık in every title, description, h1 and `signPages` entry | 46 of 46 |
| Percent | `%NN`, the percent sign before the number | 46 of 46 |
| Letters | full `ç ğ ı İ ö ş ü`, straight apostrophes only, no combining dot above | 46 of 46 |
| Dates and ranges | "14 Aralık 2026", "21 Mart ile 19 Nisan arası", 24-hour time, UTC kept | 46 of 46 |

No suffix is attached directly to a `{placeholder}`; the templates use forms
such as `{signIn}` that the renderer fills with the right case from the
glossary.

## Decisions taken in this batch

1. **Reading confidence.** "Yorum netliği %40" and a one-line note, following
   COPY-DECK. The wording needs Dias's yes, since it counts as claim wording
   (`AGENTS.md`). The shells carry it as a placeholder value, not a forecast.
2. **Titles.** Daily "{Sign} burcu günlük yorumu: {date}", weekly "... haftalık
   yorumu: {date} haftası", monthly "... aylık yorumu: {month}". "Burç yorumu",
   never "fal".
3. **Supermoon (proposal only).** Written as "Süper Ay", with "yerberi" and
   "yeröte", and the site's rule stated in plain words: a full Moon whose
   distance is within the first 10% of the perigee-to-apogee range, measured
   from perigee (owner decision 2026-11-12). The text does not credit the rule
   to any one author, because the site's rule is its own wording. The table
   lists only Moons still ahead as of 2026-12-14 (24 Dec 2026, 22 Jan 2027,
   20 Feb 2027); 24 Nov 2026 has passed and is left out. The 13 December 2027
   Moon is borderline and is not marked. The file has `status: proposal`: no
   Turkish template promises a supermoon marker, because no English page prints
   one.
4. **Retrogrades.** "retro" and "retroda" in running text. Only Mercury is
   drafted, because only Mercury has an English hub (`/mercury-retrograde/`,
   with its 2027 page). Its 2027 table is 9 Feb to 3 Mar, 10 Jun to 4 Jul and
   7 Oct to 28 Oct. English Venus and Mars have dated event pages only
   (`src/pages/{venus,mars}-retrograde/[date].astro`); the all-planet view is
   `/retrogrades/`, which links from the Mercury page. The first draft's Venus
   and Mars hub pages were removed in this revision.
5. **Metaphors replaced rather than translated.** The "car slowing down"
   comparison for Mercury was dropped because it explained the wrong thing; the
   Turkish text says that Earth overtakes the planet and it only looks as if it
   moves backwards.
6. **Void-of-course Moon** is "Boşlukta Ay", with a one-sentence definition
   first, then the plain statement that it is an astrology convention and not a
   physical event.
7. **Eclipses.** Eye safety is stated before any astrology. Types are Güneş
   tutulması and Ay tutulması, with "tam", "parçalı", "halkalı" and
   "yarı gölgeli". A total lunar eclipse is the Moon entering the Earth's dark
   full shadow completely, not crossing its centre.
8. **Shells are one template.** The 36 sign shells were generated from one
   template with the glossary sign forms. If the wording changes, change all 12
   of a period together.

## Questions for the native Turkish reader

Language and terms:

1. **"Süper Ay"** against "süperay" or "süper ay" as a common noun, and
   "yerberi" and "yeröte" against the more everyday "en yakın" and "en uzak
   nokta".
2. **Hybrid eclipse.** "Hibrit tutulma" or "melez tutulma"? Also "halkalı" for
   annular and "yarı gölgeli" for penumbral.
3. **"Boşlukta Ay"** as the term for the void-of-course Moon. Turkish astrology
   sites also write "Boş Ay" or "Ay boşlukta". Which should the site use?
4. **"Yorum netliği %40"** reads as a plain label, but check that "netlik" says
   "how specific the details were" and not "how certain it is".
5. **"Burç yorumları"** for the breadcrumb and hub title, and the period labels
   "Aşk" and "Kariyer".
6. **"Doruk"** for the culmination point of a lunation, chosen to avoid a clash
   with "kavuşum" (conjunction).
7. **Sentence length.** The Today lede and the planets table topics are short
   by design. Do they read too clipped?
8. **Idioms chosen by the writer:** "gece tarafındaki her yerden" (every place
   on the night side of Earth), "%10'luk dilim", "Kural sabittir".
9. **Plural proper nouns and the apostrophe**, "İkizler'de", as in the other
   Turkish batch (open item in `CHECKLIST.md`).

## Content points for the editors, not the reader

- **Links point to pages that do not exist yet.** Most links are `/tr/...`
  because that is the form the pages will have at release. Targets that stay
  English use the English path and the cue from `COPY-DECK.md` section 8
  ("(şimdilik yalnızca İngilizce)"): `/transits/` on Today and the CSV on Zodiac
  Dates. Two links that sit behind launch flags in English
  (`/good-days/`, `/retrogrades/for-you/`) were removed. At R2, any other
  target that is still English needs the cue before the batch ships.
- **Türkiye's clock.** Türkiye is UTC+3 all year, so the pages say that events
  after 21:00 UTC fall on the next day in Türkiye, not the US note. A line that
  prints "Türkiye saatiyle" next to UTC on every event page would need one
  formatter at R2.
- **Tüm Burç evleri.** The house-system label follows `glossary.json`.
- **Placeholders and data.** The shells carry `{date}`, `{month}`, `{sign}`,
  `{signIn}` and MDX comments where the reading goes. The renderer fills them;
  nothing here is a finished daily reading.
- **Snapshot data.** The supermoon table, the 2027 retrograde tables and the
  zodiac ingress times are copies of `src/data/` as of 2026-12-14. Production
  should render them from the data files, not from these pages. The Mercury 2027
  days are the engine's UTC days and match NASA's days; only the hours on the
  live English pages come from the refined table.
- **Pages with no English twin.** The English site has no supermoon page and no
  Venus or Mars retrograde hub, and no New Moon hub (only `/new-moon/{date}/`).
  The Turkish batch no longer links to any of them. `moons/supermoons.mdx` stays
  as a marked proposal; if Dias wants supermoons as a feature, the English page
  (rule in `src/lib/supermoon.ts`) comes first and the claim wording is approved
  once for every language.
- **Frontmatter schema.** Like the guides batch, the content collections have no
  `locale` or `draft` fields for `tr`. Moving these files into `src/` is an R0
  and R2 job. This PR touches no schema.
- **Dates.** `published` and `updated` are the drafting date. Reset them at
  release.
- **Mechanical re-check.** After any edit, re-run the same checks: dash glyphs,
  the `glossary.json` banned-term and English-leftover patterns, title and
  description length with the longest placeholder, "burcu" on Terazi, Yay, Kova
  and Balık, and `/tr/` on every link.

## Idea for Dias

Turkish readers searching for the Moon often ask about days, not events:
"bugün Ay hangi burçta" ("which sign is the Moon in today"). A small "Ay
bugün" line on the Today page, already computed for the Moon sign, would answer
it in one glance and could link to the Full Moon and New Moon dates below it.
It needs one hook at R2 and nothing in this batch.

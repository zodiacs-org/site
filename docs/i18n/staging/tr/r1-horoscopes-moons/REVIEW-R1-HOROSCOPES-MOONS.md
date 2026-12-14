# Turkish R1 review notes: horoscopes, Today and Moon pages (ZOD-563)

Status: AI draft with mechanical verification (2026-12-14). Every file is
`draft: true`, `locale: 'tr'`, and nothing here is published or wired into the
site. No native Turkish reader has read these pages yet; that read is runbook
step 6 and comes before any release batch (`CHECKLIST.md`,
`docs/visibility/samples/REVIEW.md`).

## What is in this batch

48 files, all under `docs/i18n/staging/tr/r1-horoscopes-moons/`.

- `horoscopes/hub.mdx`: the `/tr/horoscopes/` hub shell.
- `horoscopes/shared-strings.mdx`: shared labels (period switch, sky-row
  templates, event title patterns, reading confidence label and note).
- `horoscopes/{daily,weekly,monthly}/{sign}.mdx` (36): the shells for each sign
  and period, with an MDX comment where the day's reading goes.
- `today.mdx`: the `/tr/today/` framing (lede, planets table, retrogrades,
  aspects, further tools, FAQ).
- `moons/new-moon.mdx`, `moons/full-moon.mdx`: the dated-page templates with a
  title and description for each of the 12 signs.
- `moons/supermoons.mdx`: written as a section of the full Moon calendar
  (`/tr/full-moon-calendar/#super-ay`), because there is no standalone English
  supermoon page.
- `moons/void-of-course-moon.mdx`, `moons/eclipses.mdx`.
- `retrogrades/{mercury,venus,mars}-retrograde.mdx`.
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
| Frontmatter | `locale: 'tr'`, `draft: true`, `published` and `updated` 2026-12-14 | 48 of 48 |
| `title` | 60 characters or fewer, checked with the longest placeholder fill (longest: 51) | 48 of 48 |
| `description` | 155 characters or fewer, same worst-case fill (longest: 154) | 48 of 48 |
| Per-sign titles and descriptions (`signPages` in the Moon templates) | same limits | 24 of 24 |
| Dashes | zero em dashes, en dashes, or any U+2010 to U+2015 and U+2212 glyph; no spaced hyphen used as a dash | 48 of 48 |
| Register | "sen" throughout, no formal "siz" | 48 of 48 |
| "sürgün" | none (these pages mention no detriment; if one is added, the term is "zarar" and "zarardadır") | 48 of 48 |
| Forbidden wording | the `glossary.json` banned-term, English-leftover and consumer-boundary patterns return zero hits | 48 of 48 |
| Links | every link starts with `/tr/`, no absolute URLs | 48 of 48 |
| Sign names | "burcu" with Terazi, Yay, Kova and Balık in every title, description, h1 and `signPages` entry | 48 of 48 |
| Percent | `%NN`, the percent sign before the number | 48 of 48 |
| Letters | full `ç ğ ı İ ö ş ü`, straight apostrophes only, no combining dot above | 48 of 48 |
| Dates and ranges | "14 Aralık 2026", "21 Mart ile 19 Nisan arası", 24-hour time, UTC kept | 48 of 48 |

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
3. **Supermoon.** Written as "Süper Ay", with "yerberi" and "yeröte", and the
   site's rule stated in plain words: a full Moon whose distance is within the
   first 10% of the perigee-to-apogee range, measured from perigee (owner
   decision 2026-11-12). The text does not credit the rule to any one author,
   because the site's rule is its own wording. The dated table is a snapshot as
   of 2026-12-14 (24 Nov 2026, 24 Dec 2026, 22 Jan 2027, 20 Feb 2027); the
   13 December 2027 Moon is borderline and is not marked.
4. **Retrogrades.** "retro" and "retroda" in running text. The Mercury 2027 table
   is 9 Feb to 3 Mar, 10 Jun to 4 Jul and 7 Oct to 28 Oct; Venus runs 3 Oct to
   14 Nov 2026, 10 May to 22 Jun 2028 and 16 Dec 2029 to 26 Jan 2030; Mars runs
   10 Jan to 1 Apr 2027 and 14 Feb to 5 May 2029. These are the engine's UTC
   days from `src/data/`.
5. **Metaphors replaced rather than translated.** The "car slowing down"
   comparison for Mercury was dropped because it explained the wrong thing; the
   Turkish text says that Earth overtakes the planet and it only looks as if it
   moves backwards. Mars is explained the same way, with the note that its
   retrograde coincides with its brightest period.
6. **Void-of-course Moon** is "Boşlukta Ay", with a one-sentence definition
   first, then the plain statement that it is an astrology convention and not a
   physical event.
7. **Eclipses.** Eye safety is stated before any astrology. Types are Güneş
   tutulması and Ay tutulması, with "tam", "kısmi", "halkalı" and
   "yarı gölgeli".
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

- **Links point to pages that do not exist yet.** Every link is `/tr/...`
  because that is the form the pages will have at release. Until `tr` is
  released these routes are absent, so the English-seam cue in `COPY-DECK.md`
  section 8 ("(şimdilik yalnızca İngilizce)") is applied only where the target
  is known to stay English: the personal-comparison link on Today and the CSV
  link on Zodiac Dates. At R2, any other target that is still English only
  needs the cue added before the batch ships.
- **Placeholders and data.** The shells carry `{date}`, `{month}`, `{sign}`,
  `{signIn}` and MDX comments where the reading goes. The renderer fills them;
  nothing here is a finished daily reading.
- **Snapshot data.** The supermoon table, the 2027 retrograde tables and the
  zodiac ingress times are copies of `src/data/` as of 2026-12-14. Production
  should render them from the data files, not from these pages. The Mercury 2027
  days are the engine's UTC days and may differ by hours from the NASA-refined
  values shown on the live English pages.
- **No standalone supermoon route.** The English site has no supermoon page, so
  the Turkish text lives as a section of the full Moon calendar
  (`/tr/full-moon-calendar/#super-ay`). The Full Moon template links to it.
- **No New Moon hub.** English has only `/new-moon/{date}/`; the Turkish batch
  mirrors that.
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
"bugün Ay hangi burcta" ("which sign is the Moon in today"). A small "Ay
bugün" line on the Today page, already computed for the Moon sign, would answer
it in one glance and could link to the Full Moon and New Moon dates below it.
It needs one hook at R2 and nothing in this batch.

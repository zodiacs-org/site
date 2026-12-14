# Review note: Turkish 2027 Almanac and hub drafts (ZOD-564)

Status: draft for a native Turkish reviewer. Nothing here is live. Every file is
`draft: true`, `locale: tr`, and sits under `docs/i18n/staging/tr/`. Nothing in
`src/`, `public/` or `.github/` was touched.

## What is in this pull request

| Where | What |
| --- | --- |
| `yearbook-2027/almanac-page.md` | The `/tr/2027-yearbook/` page: headline, chooser, how it works, six FAQ answers, more links. |
| `yearbook-2027/almanac-words.json` | The whole Turkish word set for the almanac tool (hero, chooser, month cards, composer lines, reflection questions, print and share labels), mirroring `ALMANAC_WORDS` in `src/lib/yearbook/copy.ts`. |
| `yearbook-2027/ics-print-labels.json` | Calendar file (ICS) and print labels: calendar name, event titles, file-name proposals, example events, share-card notes. |
| `yearbook-2027/chapters/{sign}.md` (12) + `index.json` | One 2027 chapter per sign, `/tr/horoscopes/{sign}/2027/`. |
| `hubs/compatibility-hub.md` | "Burç uyumu" hub page (H1, FAQ, 12 sign rows linking all 78 pairs, invite and form choices). |
| `hubs/compatibility-pairs.json` | Title and description for all 78 pairs (78 unique titles, 78 unique descriptions). |
| `hubs/compatibility-hub-index.json` | Index of the hub's sections and links. |
| `hubs/learn-index.md` | `/tr/learn/` index: five lessons, the library groups. |
| `hubs/learn-hubs.json` | Meta and body copy for the Learn hubs: planets, houses, aspects, placements, zodiac dates, communication, how to read a birth chart, glossary page. |
| `hubs/glossary-core-terms.json` | `/tr/learn/glossary/`: 24 core terms (22 core entries from `src/data/context-help.ts` plus Sun sign and Moon sign) and the five dignity terms. |

## How I read "12-sign 2027 chapters"

The brief was ambiguous: it could mean the almanac's twelve monthly chapters or
twelve sign chapters. I wrote **one yearly 2027 chapter per sign**, matching the
English yearly 2027 horoscope route. The twelve monthly chapters are covered by
the almanac's word set (month names come from `Intl`, so nothing is hard-coded).
If you meant the monthly chapters, tell me and I will add them.

## What is generated and what is hand-written

Facts in the sign chapters are generated from the repository's own data and are
in UTC: the Sun's season times (`sun-ingresses.json`), eclipses on a sign or its
opposite (`eclipses.json`), Mercury's three retrograde windows
(`nasa-event-instants.json` / `sky.json`), and the slow planets' positions and
stations (`ingresses.json`, `sky.json`). I checked the aspect relation of each
slow planet to each sign (for example Uranus in Gemini squares Pisces all year,
and Jupiter in Virgo from 26 July 04:49 UTC opposes Pisces) in code, not by
hand. The reading itself (character, love, work, home, a question to ask) is
hand-written, hedged astrology: no fate, health, money or market language.
Dates are given by the UTC day, and each chapter says so.

## Deviations and decisions that need a yes

1. **zarar / zarardadır.** You asked for "zarar / zarardadır" for detriment. The
   existing `glossary.json` says "zararlı". I used your form
   ("Venüs Koç burcunda zarardadır") and left `glossary.json` alone. It should be
   changed there, or this reversed, before release.
2. **"Yorum netliği %NN".** Used as the Turkish for the Reading confidence label,
   placed beside the basis (%40 Sun sign only, %55 date only, %70 date, time and
   place), never beside a verdict. The wording is Dias's call.
3. **No price anywhere.** Checkout wording is left out on purpose. The page makes
   no mention of buying.
4. **Calendar and print file names** are ASCII proposals
   (`zodiacs-2027-almanak.ics`, `zodiacs-2027-almanak-ocak.ics`,
   `zodiacs-2027-almanak-kapak.png`). They need new constants in
   `src/lib/yearbook/edition.ts` at release.
5. **Branch name.** The session's default branch was `claude/zen-edison-t2v1v5`;
   I used the one in the brief, `claude/tr-2027-almanac-and-hubs`.
6. **Orbs in the glossary** are the engine's real values: conjunction 8 (10 with
   the Sun or Moon), sextile 4 (5), square 7 (8), trine 7 (8), opposition 8 (10);
   transits 3.

## Questions for the native reviewer

- Month names: following TDK, a month that is not part of a date is lowercase
  with no apostrophe ("ocak ayının", "şubattan aralığa"); dated forms stay
  capitalised ("26 Temmuz tarihine kadar"). Please confirm.
- Hub title "Burç uyumu" against the navigation label "Uyum"; I never use "aşk uyumu".
- Pair titles follow the locked pattern "{A} ve {B} burcu uyumu", including same-sign
  ("Koç ve Koç burcu uyumu"), the same as the 78 pair pages. Note that under this
  pattern Terazi, Yay, Kova and Balık read bare in the first name ("Terazi ve Yay
  burcu uyumu"); "burcu" follows the pair.
- Cover chips use colon labels without "burcu". Fine, or add it?
- Product names: "Önündeki Yıl Puanı", "2027 gökyüzün", "iyi gün bulucu",
  "almanak" (against "almanağın"), "Toparlanma günü" for the reset day,
  "tempo" for the monthly pace.
- Always "X burcu" for Terazi, Yay, Kova and Balık in titles, descriptions and
  first links. I applied it to all twelve for consistency.
- Learn: the ev slugs on `/tr/learn/houses/` are placeholders that follow the
  English pattern. Real slugs belong to the R0 release.

## Links that do not exist yet

Every link is `/tr/...`, as asked. Several targets will only exist once the
Turkish release steps (R0, R1, R2) land: `/tr/your-2027-sky/`, `/tr/year-score/`,
`/tr/good-days/`, `/tr/eclipses/2027/`, `/tr/mercury-retrograde/2027/`,
`/tr/transits/`, `/tr/compatibility/` and its pair pages,
`/tr/horoscopes/{sign}/2027/`, the Learn pages and `/tr/{sign}/`. Two links in
the almanac page carry comments saying they show only when their feature flag is on.

## Checks I ran on these files

A small script (not committed) read all 22 files and checked: no em or en
dashes; every title plus " | Zodiacs.org" at most 60 characters and every
description at most 155; every page `draft: true` and `locale: "tr"`; every
internal link starts with `/tr/`; no external links; the Turkish banned-term
expression from `glossary.json` finds nothing; Terazi, Yay, Kova and Balık never
appear bare in a chapter or pair title or description; all JSON parses.

Not available in this cloud session: `/workspace/orchestra/BOARD.md` does not
exist, so I did not update a board row.

## Ideas for Dias

1. A Turkish share card for the almanac cover (the same twelve-disc row the
   English cards use) so the page shares well from day one.
2. A short search-demand check on the pair queries ("koç boğa uyumu"), including the spellings people type without Turkish letters (for example "balik" for "balık"), before the 78 pair titles are fixed.

## Changes after the independent review (head 5838c79e)

1. The 78 pair titles, descriptions, anchors and hub links now use the locked
   pattern "{A} ve {B} burcu uyumu".
2. Scorpio: "Jüpiter'in dönüşü" is now "Jüpiter'in kareden sekstile geçişi".
3. "Karşıt" is no longer used as a noun: "karşıt açı kuruyor" and
   "Satürn / Uranüs / Jüpiter karşıtlığı" in the chapters and index.
4. Five almanac word fixes: Moon support, none mixed, Mars pressure,
   mechanics personal, chaptersLede (now equal to the page text).
5. Learn and glossary fixes: houses description (money back in, "kat planı"),
   the communication Mars line ("akşam yemeğine kadar sönen parlama"),
   placement ("Güneş ve Ay dahil on gezegenin"), and the Moon sign entry
   (about two birthdays in five fall on a sign boundary, so time decides only then).
6. TDK month spelling fixed in the page, words and calendar labels.
7. The glossary file no longer names "zararlı".

Still open from the review, for Dias and the native reader: the forecast wording
("öngörüsüdür; kesin bir sonuç vaat etmez" against "bir sonucu önceden söylemez"),
"Yorum netliği %40" in the chapter descriptions, Türkiye time (TSİ) beside UTC
for the 19 and 21 February dates, the flag-gated links, the "Uyum hakkında"
section, and the calques the reviewer listed.

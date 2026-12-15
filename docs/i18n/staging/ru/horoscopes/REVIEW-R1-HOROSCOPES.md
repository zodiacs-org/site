# Russian R1 review notes: horoscopes hub and 36 sign shells (ZOD-568)

Status: staging drafts. Nothing here is published, wired into `src/` or
served. All 37 files carry `draft: true` and `locale: 'ru'`. The words are an
AI draft with mechanical checks only (below). No native Russian speaker has
read them yet, and nothing in the files or this note claims one has.

## What is in this folder

| Path | Count | English page it follows |
| --- | --- | --- |
| `index.md` | 1 | `src/pages/horoscopes/index.astro` (hub) |
| `daily/{sign}.md` | 12 | `src/pages/horoscopes/[sign]/index.astro` |
| `weekly/{sign}.md` | 12 | `src/pages/horoscopes/[sign]/weekly/index.astro` |
| `monthly/{sign}.md` | 12 | `src/pages/horoscopes/[sign]/monthly/index.astro` |

Target addresses: `/ru/horoscopes/`, `/ru/horoscopes/{sign}/`,
`/ru/horoscopes/{sign}/weekly/`, `/ru/horoscopes/{sign}/monthly/`. Sign slugs
stay English, as on the Spanish, French, Italian and Portuguese pages.

## Shape

A shell is the page chrome with the dated reading left out. Each sign shell
follows the region order of `src/components/HoroscopeProgramPage.astro`:
header (crumbs, kicker, h1, caption, sign facts), period switch, sign rail,
reading (meta line, intro, sections, reading confidence line, non-prediction
note, "behind this reading" details, share, Guide prompts), the sky beside the
reading, the chart invitation, "more for this sign", "read another sign" and
three FAQ answers. The hub follows the English hub: header, sign picker,
twelve cards, confidence line, note, Guide prompts, details.

Anything dated or computed is a `{{field}}` for the horoscope program to fill
(dates, the intro line, the reading sections, the sky rows, the teaser on each
hub card). Everything else is written text.

Same-period links: the rail and the "Другие знаки" grid on each page link all
twelve signs for that page's own period (daily to daily, weekly to weekly,
monthly to monthly). The current sign is bold text, not a link, so each list
has 11 links.

## Wording decisions

- Register: «ты» throughout, as asked. Imperatives are second person singular
  («Читай», «Построй», «Открой»). Gendered forms are avoided («Карта уже
  сохранена?», not a past tense with a gendered ending).
- Reading confidence: «Уверенность прочтения 40%», the label the live Russian
  horoscope module already uses (`confidence` in
  `src/lib/locale-expansion/horoscope/ru.ts`). The note gives all three
  levels (40, 55, 70) as the English note does and says plainly that the
  number is not the chance of anything happening.
- Non-prediction note on every sign page and on the hub: «Положения планет
  рассчитаны, а их смысл остаётся астрологической трактовкой. Бери из
  прогноза то, что помогает подумать, и не принимай его за предсказание
  событий.»
- «во Льве» (the Leo pages use it twice, the Cancer pages once), «в квадратуре»
  and «в трине» in the "behind this reading" text, «ёлочки» for every quoted
  label.
- Sign facts follow `src/data/ru-guides.test.ts`: «с 21 мар по 19 апр» (not a
  dash range), «кардинальный знак», the modern ruler the English page shows
  (Pluto, Uranus, Neptune).
- Houses are explained once per page with the page's own sign, so the example
  is true on any date: planet in the sign is the 1-й дом, planet in the next
  sign is the 2-й дом.
- Where a dash would sit between a subject and its predicate, the sentence
  uses a verb, a colon or a comma instead. The word «это» does not appear in
  any file.
- Titles run 50 characters at most (limit 60) and descriptions 143 at most
  (limit 155), counted in characters. Titles carry no date so the longest sign
  name still fits; the program can add the period when it publishes.

## Left out on purpose

- Tomorrow, love, career, 2026 and 2027 rows and links. Those pages have no
  Russian version, and the brief allows `/ru/` links only. The "more for this
  sign" list shows the other two of daily, weekly and monthly, plus the sign
  guide at `/ru/{sign}/`.
- The RSS link and the "Today" full-sky link. There are no Russian feeds and no
  `/ru/today/`. The sky link points at `/ru/transits/` (today's sky against a
  chart) as the nearest real Russian page.
- Structured data, the sky-wheel image and the sign art credit. They come from
  the page template, not from copy.

## Questions for the owner

1. **«ты» against «вы».** The Russian deck (`docs/i18n/RU-COPY-DECK.md`), the
   UI catalog (`src/lib/i18n/ui/ru.ts`) and the live Russian reading module
   all address the reader as «вы» («ваш знак», «ваша карта»). These shells use
   «ты». If they ship as written, the page chrome, the subscription form and
   the generated readings would mix registers on one page. One side has to
   move before R2.
2. **Dashes.** The deck (`RU-COPY-DECK.md:11-12`) sets `spaced em dash ( — )`
   as house style; the brief and `AGENTS.md` ban em and en dashes. These
   drafts follow the ban. The deck's own line needs updating when the ban
   becomes the Russian rule too. (This quotation is the one place in this
   folder that carries the character, because it quotes the deck as written.)
3. **Guide and subscription blocks.** The shells name them as components. Their
   Russian copy is the catalog's (in «вы»), and whether Guide runs on Russian
   pages is not decided here.
4. **Title dates.** The live module puts the period in the title through
   `range()` (`ru.ts:113`), for example «Лев: гороскоп на неделю с 14 по 20
   декабря». Shell titles omit it. With the shells' « | Zodiacs.org» suffix the
   longest case, «Близнецы: гороскоп на неделю с 28 сентября по 4 октября |
   Zodiacs.org», is 69 characters against the limit of 60, so the program
   cannot simply append the period.

## Checks run

Mechanical, over the hub and the 36 shells (script kept outside the repository; this review note itself carries one em dash, inside the deck quotation in question 2):

- front matter has `draft: true` and `locale: 'ru'`
- no em dash, en dash, figure dash, horizontal bar or minus sign, no spaced
  hyphen, no double hyphen
- the word «это» does not occur
- no «вы» forms (вы, вас, вам, ваш…) and no «в Льве»
- title 60 characters or fewer, description 155 or fewer (and 60 or more)
- every link starts with `/ru/`; no absolute URL
- every sign page links the other 11 signs for its own period, in both the
  rail and the grid
- every sign page and the hub carry «Уверенность прочтения 40%» and the
  non-prediction sentence; every sign page carries «в квадратуре»
- no token, market or crypto vocabulary
- «ё» kept («ещё» only), no straight or German-style quotes

Result: all 37 files pass.

Repository gates (`npm ci`, `npm run build`, `npm run check`, `npm test`,
`node scripts/check-dist.mjs`): see the pull request description for the
outcome of each run.

## Not checked

- A native read. Natural flow, case endings and the choice of «ты» wording are
  unreviewed beyond the mechanical rules above.
- The shells have not been rendered. They are copy for the page template, not
  pages, so there is nothing to build from them yet.

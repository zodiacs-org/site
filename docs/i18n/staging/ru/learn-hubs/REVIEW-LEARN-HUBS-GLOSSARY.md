# Russian Learn hubs and glossary: editorial review, 2026-12-14

Job: ZOD-566. These are staging drafts. Nothing under `src/`, `public/` or
`.github/` changed, no route, sitemap, hreflang or selector names them, and
every file carries `draft: true` and `locale: 'ru'`.

The drafts were written by an AI pass against the English sources. A second AI
pass then read them cold, as a demanding native Russian editor, next to the
English. Neither pass is a native speaker's read, and a native review is still
owed before anything is published.

## What is here

| File | Route it will serve | English source |
| --- | --- | --- |
| `index.md` | `/ru/learn/` | `src/pages/learn/index.astro`, `src/islands/LearningPath.tsx`, `src/lib/learn-topics.ts` |
| `planets.md` | `/ru/learn/planets/` | `src/pages/learn/planets/index.astro` |
| `houses.md` | `/ru/learn/houses/` | `src/pages/learn/houses/index.astro` |
| `aspects.md` | `/ru/learn/aspects/` | `src/pages/learn/aspects/index.astro` |
| `placements.md` | `/ru/learn/placements/` | `src/pages/learn/placements/index.astro` |
| `glossary.md` | `/ru/learn/glossary/` | `src/pages/learn/glossary/index.astro`, `src/data/glossary.ts`, `src/data/context-help.ts` |

The glossary has all 145 English terms, one for one. It was generated from the
English file's own structure (a dump of `GLOSSARY` from `src/data/glossary.ts`)
plus the Russian text, and the generator refuses to write if any of these
differ from English: the set of slugs, whether a term has a plain definition,
a calculation receipt or a link, and every `related` slug. The anchors (`#sun`,
`#birth-chart` and so on) are the English slugs, so links between pages and
from other surfaces keep working.

## Where the task and the repository disagree

1. **Register.** The task asks for the informal «ты». `RU-COPY-DECK.md`, the
   Russian catalog and the published Russian sign and rising guides all use the
   formal «вы» («ваша карта», «вашего рождения»). The drafts follow the task, so
   they will read differently from the rest of `/ru/`. The owner should decide
   once, for the whole locale, before any of this is published. Switching is
   mechanical: the second-person words are few (about 40 across all files).
2. **Dashes.** The deck sets a spaced em dash as the house style. The task and
   `AGENTS.md` (the rule is "no em dashes or en dashes in copy") say none. The drafts have
   none, anywhere, in any file. Where the deck's own text used one (the twelve
   sign essences, the date ranges), `index.md` rewrites it with a colon, a
   conjunction or a plain hyphen, and says so.

## Terminology decisions

All of these follow `RU-COPY-DECK.md` §14 and the bilingual table in
`docs/I18N-RU-AR-FABLE-HANDOFF.md` §8 unless noted. The calls that the deck
does not settle:

| English | Russian used | Why |
| --- | --- | --- |
| rising sign | Восходящий знак (aliases: рисинг, знак асцендента) | The deck uses «Асцендент» for both the point and the sign. The glossary has to tell them apart, so the point stays «Асцендент (ASC)» and the sign is «Восходящий знак». |
| placement | Положение | The deck's «Положение» (position). «Планета в знаке» is the hub heading. |
| sect | Секта карты, with a one-line note that the word is the Latin *secta* and not a religious group | «Секта» is the established term in traditional astrology but reads badly to a general reader. The note stays in the definition. A native editor may prefer another word. |
| outer planets | Высшие планеты (alias: внешние планеты) | «Высшие» is the common Russian astrological term for Uranus, Neptune and Pluto. |
| essential dignity | Эссенциальное достоинство | Matches the traditional-astrology term; the deck has only «Достоинство» on its own. |
| solar return | Солнечное возвращение (alias: соляр) | Keeps the deck's «Возвращение» family; «соляр» is the working-astrologer word and is searchable. |
| modality | Модальность (aliases: крест, качество) | The deck lists the three words but not the group name. |
| polar fallback | Полярная замена | No established term. It names what happens: Placidus is replaced by whole-sign houses. |
| void-of-course Moon | Луна без курса | Standard Russian term. |
| IC (Imum Coeli) | Kept in Latin, in its own last group «Латиница» | Per the deck, IC stays IC. It is the only Latin-initial term; UTC is filed as «Всемирное время (UTC)» under В. |
| «Положение» examples | Солнце во Льве, Венера в Тельце, две планеты в квадратуре | The task's case checks. Every «Лев» in the prepositional case takes «во». |

Dignities are «обитель, экзальтация, изгнание, падение», as the deck sets them.
Each of the four entries has a short Sun example added (Sun in Leo, Aries,
Aquarius, Libra). The English entries have none; the examples are standard and
match the engine's table, but they are an addition and can be dropped.

## Engine facts checked, not copied from memory

- **Orbs.** Read from `ASPECTS` in `@zodiacs/engine` (through
  `src/lib/engine/aspects.ts`): conjunction 8° (10° with the Sun or Moon),
  sextile 4° (5°), square 7° (8°), trine 7° (8°), opposition 8° (10°). The
  glossary receipts and the table in `aspects.md` carry these numbers and the
  3° active-transit orb (`TRANSIT_ORB`). The Russian receipts are the English
  ones translated, so the English page and the Russian page cannot disagree.
- **Bodies.** The ten bodies are Sun, Moon, Mercury, Venus, Mars, Jupiter,
  Saturn, Uranus, Neptune and Pluto, in that order, with their `RULER_SIGN`
  disc colours (Leo, Cancer, Gemini, Taurus, Aries, Sagittarius, Capricorn,
  Aquarius, Pisces, Scorpio). The glossary has one entry for each, plus the two
  lunar nodes.
- **Numbers kept as in English.** 0.02-day forward-speed check, about 13° a day,
  ±23.44° declination limit, 1° and 1.5° parallel orbs, 66.56° polar limit,
  three or more bodies for a stellium. Decimals are written with a comma in
  running Russian text and in the receipts (23,44°, 1,5°, 0,02 суток, 66,56°).
  The deck says numbers keep their existing format, but the editor read below
  found the point jarring in Russian prose; if the owner prefers the point,
  it is one search and replace in `glossary.md`.

## Limits of these drafts

- **The target pages do not exist yet.** The drafts link only to `/ru/...`, as
  asked. Existing Russian pages: `/ru/birth-chart/`, `/ru/rising-sign/`,
  `/ru/moon-sign/`, `/ru/moon-phase/`, `/ru/saturn-return/`, `/ru/transits/`,
  `/ru/compatibility/`, `/ru/methodology/` and the twelve `/ru/{sign}/` guides.
  Not yet Russian pages, so the links dead-end until they are published:
  `/ru/learn/planets/{slug}/` (10), `/ru/learn/houses/{slug}/` (12),
  `/ru/learn/aspects/{slug}/` (5), `/ru/learn/placements/...`,
  `/ru/learn/how-to-read-a-birth-chart/`, `/ru/learn/communication/`,
  `/ru/learn/zodiac-dates/`, `/ru/birthday/`, `/ru/retrogrades/`, `/ru/eclipses/`,
  `/ru/full-moon-calendar/`, `/ru/void-of-course-moon/`, `/ru/big-three/`,
  `/ru/birth-chart/three-dimensions/` and `/ru/ask/`. `RU-COPY-DECK.md` §16 says
  a Russian page never links an English page silently; if any of these ships
  after the hubs, the link must be stripped or carry the «пока по-английски»
  suffix.
- **Not drafted.** The natal aspect pairs section that the English aspects hub
  shows only when its flag is on (`NatalAspectsHubSection`); the 12 planet, 12
  house and 5 aspect guide pages themselves; the six Learn guides the index only
  links to.
- **Counts.** The English index prints live counts (guides, glossary terms,
  minutes). The drafts keep these as `{n}` tokens with the three Russian plural
  forms listed, because the current two-form helper cannot count in Russian
  (deck §12).
- **Frontmatter.** `title` and `description` are the page's own, without the
  site name, in the same way as the published Russian pages. All six titles are
  at most 60 characters and all six descriptions at most 155 (measured by a
  script, not by eye). The glossary title carries a `{count}` token, measured
  here as three digits.
- **Not touched.** `src/data/learn-translations.json`, any route, any config,
  `src/content/learn-i18n/ru/`.

## Editorial read: findings and what was done

A second AI pass read all six files cold next to the English, as a native
editor would, and did not edit anything. Its mechanical checks were clean
(no dashes, no «вы», no stray quotes, no missing «ё», all 145 slugs, every
orb, every prepositional-case sign name including «во Льве»). Its wording
findings were applied:

- Wrong or misleading meaning: «семительной схемы» (not a word) became «схемы
  управления семи тел»; «перейти между директным и ретроградным» became «сменить
  директное движение на ретроградное или наоборот»; «отработанную сильную
  сторону» (used up) became «натренированную»; the eighth-house line «что
  должно» became «Общее, долги и пережитое»; «план жизни» for the English
  "floor plan" became «планировка» in the houses description and «Поэтажный
  план жизни» in the index; «может показаться» became «может отобразиться»;
  the composite chart now says the symbolic points sit at midpoints between the
  matching positions of the two charts; «знак Льва» became «знак Лев».
- Calques reworded: «проводка карты» (wiring) became «схема связей карты»;
  «концы» for Pluto became «завершения»; «в одной карте» became «в конкретной
  карте»; «то, кто ты» now reads «говорит о том, кто ты»; «твои Солнце, Луна»
  became «твоё Солнце, твоя Луна»; «Дому нужно твоё время» became «Для домов
  нужно твоё время»; «Длинное чтение» became «Для вдумчивого чтения»; the
  nested «погода» inside a quoted description was rephrased without inner
  quotes.
- Duplicated shipped copy removed: the live Russian runtime already prints
  sign dates as «с 21 мар по 19 апр» and ships its own sign essences and
  picture alts (`src/lib/i18n/ru-runtime/server.ts`, `src/lib/hero-crops.ts`).
  `index.md` now copies the runtime's dates and essences word for word and no
  longer carries its own alt table. Note the runtime's essences for Aries
  («Первый со старта, прямой…») and Aquarius («Свой угол зрения. И дверь…»)
  differ from the deck's; the draft follows the runtime, which is what readers
  see today.
- Decimal commas, as above.

Left as is, on purpose: «движок» for the calculation engine (the Russian
catalog already uses «движок v»), «Мажорный аспект» as the headword with
«основной аспект» as a search alias, «Асцендент во Льве» as the example name
for the rising sign.

## Where this can still be wrong

- Regional idiom and how the «ты» register lands with Russian readers: not
  caught by an AI read.
- «Секта карты», «Полярная замена» and «Высшие планеты» are judgement calls
  (see the terminology table).
- The Russian role and theme lines on the hubs are new translations of English
  strings that live in the English guide pages' frontmatter. When the planet,
  house and aspect guides are translated, their frontmatter must reuse these
  lines word for word, or the hubs and the guides will drift.

## Checks

Run on this branch (results in the pull request description):

- `node` script over the six drafts: `draft: true` and `locale: 'ru'` present,
  titles 39 to 50 characters (limit 60), descriptions 130 to 151 (limit 155),
  zero em, en or minus dashes, no straight or curly double quotes, no «вы»
  forms, no absolute URLs, every link target under `/ru/` (or an in-page anchor
  or a sibling file).
- Glossary generator: 145 of 145 slugs, plain-definition, receipt and link
  parity with `src/data/glossary.ts`, every `related` slug resolves.
- `git diff --stat origin/main`: only files under
  `docs/i18n/staging/ru/learn-hubs/`; nothing under `src/`, `public/` or
  `.github/`.
- `npm ci && npm run build && npm run check && npm test` and
  `node scripts/check-dist.mjs`: see the pull request for the outcome of each.

# Russian release batch 1: AI review, 2026-12-14 (ZOD-511)

**Status: release approved by delegation, pending independent review and checks.** Dias's delegated owner approval of 2026-12-14 (Linear ZOD-416 and ZOD-511) lifts the 2026-12-01 hold on Russian for these three families only, and supersedes the two-at-a-time order in `docs/visibility/RELEASE-PLAN.md` for this batch. This is a draft pull request until an independent review returns READY on its exact head commit and every required check is green. No agent merges it.

Scope: `ru` `sign-guide` (12 pages, `/ru/{sign}/`), `zodiac-dates` (1 page, `/ru/learn/zodiac-dates/`) and `today` (1 page, `/ru/today/`). In `src/data/locale-expansion-publication.json` each is `released: true`, `reviewType: "ai"`, `reviewer: "AI review"`, `reviewedAt: "2026-12-14"`. Every other Russian family stays held.

Reviewer: an AI review pass, reading as a Russian editor would. It is not a native speaker's read. It was made by the session that applied the fixes below, so it is **not** the independent review the merge rule asks for. That review is still to come and must read the exact head commit itself.

## What was read

The fourteen pages, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`, base commit `ea4db51b`, edition of 14 December 2026) before the fixes, and again from a normal build after them: title, description, headings, body, the reading confidence line, the sky list, the sign table, the FAQ, the breadcrumbs and the structured data. One sign guide (Leo, the «во Льве» case) was also read in full from `src/data/ru-guides.ts`. The zodiac dates and today pages were read beside their English twins in the same build.

The other Russian held families (daily hub and signs, the 72 period pages, the 124 Moon pages, 12 rising profiles, 78 pairs) were scanned in the preview build for the same rules. They are not released here.

## Computed facts checked against the English twin

| Fact | English page | Russian page | Match |
|---|---|---|---|
| Sun's entry into each sign, 2026 and 2027 (24 UTC times) | the table on `/learn/zodiac-dates/` | the same table, same order | yes |
| Longitude band of each sign (12) | 0° to 360° in 30° steps | the same | yes |
| Sign date ranges (12) | 21 Mar to 19 Apr, and so on | «с 21 мар по 19 апр», and so on | yes |
| Today: Sun | 22°30′ Sagittarius | «Солнце 22°30′ Стрелец» | yes |
| Today: Moon | 21°41′ Aquarius, 24% lit | «Луна 21°41′ Водолей», «освещено 24%» | yes |
| Today: event times in the sky list | 20:50, 01:28, 18:22, 08:53, 20:24, 12:59, 06:05 UTC | the same seven, same order | yes |
| Next lunations | full Moon 24 Dec, new Moon 7 Jan | «Полнолуние 24 дек.», «Новолуние 7 янв.» | yes |

Two differences, neither a computed fact: the English zodiac dates page prints an "Updated … 15:42 UTC" stamp the Russian page does not, and the English today page carries a saved-chart comparison (a private feature that stays in English) with a "23:59" label.

## Rules checked

| Rule | Result |
|---|---|
| Zero em or en dashes | 180 found on the twelve sign guides (see finding 1), fixed. Zodiac dates and today: none. The shared navigation line for the Astrofolio link and the footer sentence about Astrofolio are owner-approved exact copy on every page of every language and were left alone. |
| «во Льве» | No «в Льве» on any built Russian page, held families included (preview build). «во Льве» appears on 48 pages. `ru-guides.test.ts` holds the sign guides to it. |
| Localized breadcrumbs | Sign guides and zodiac dates: Russian. Today: the second crumb read "Today" (finding 5), fixed. All held families that write their own crumbs are Russian («Лунный календарь», «Полнолуние во Льве», «Гороскопы», «Асцендент во Льве»). |
| Tools links | All fourteen pages link `/ru/tools/` (the header and the tools list); none links the English `/tools/` except through the language switcher. |
| No crypto, market or guarantee claims | Clean. The only token words are the sanctioned ones: the navigation label, the footer sentence, and on sign guides the records-register band (label «Реестр», text «Лев: одна из двенадцати записей.») with its link marked as English-only. One «без гарантий» in the Aries guide was a guarantee word (finding 2), changed. A «ставка» hit on a held pair page is «Выставка» (an exhibition). |
| Indexable, self-canonical, hreflang, sitemap (normal build) | All fourteen pages: no `noindex`, canonical to themselves, seven alternates including `ru` and `x-default`, each alternate links back to the Russian page, each in the sitemap. |

## Findings and changes

| # | Text as built | Problem | Change |
|---|---|---|---|
| 1 | All twelve sign guides: «Лев — фиксированный знак огня. Управитель — Солнце.», «Главная сила знака — …», «Дар знака — …», «Трудность — …», «Солнечный знак — только начало.», «Глубокое направление Льва — …», «Тень Льва — не моральный недостаток.», «Практика роста — …», «Этот гид — точка входа.»; the records band «Лев — одна из двенадцати записей.»; the quick-compatibility panel «Связь двух солнечных знаков — только начало.»; the share texts «Лев — полный гид» | About fifteen dashes on each page (180 over the twelve), in the body, the FAQ answers and their structured data, the band, the panel and the X, Telegram and mail share links | Colons where a label introduces a phrase («Дар знака: …», «Лев: фиксированный знак огня. Управитель: Солнце.»), and a plain verb where it does not («Солнечный знак лишь открывает разговор.», «Тень Льва вовсе не моральный недостаток.», «Этот гид служит точкой входа.»). The guide test now fails on any dash in the copy or the page |
| 2 | Aries house line: «право попробовать без гарантий» | A guarantee word on a consumer page | «право на ошибку» |
| 3 | Every sign: «Область карты со знаком Лев указывает на область, где хочется …» | «область» twice in one sentence | «Участок карты со знаком Лев указывает на область, где хочется …» |
| 4 | Every sign: «Овен, Стрелец и Весы часто поддерживают его радость, огонь и удовольствие от обмена. Это часто даёт более свободный обмен.» | «часто» twice and «обмен» three times in two sentences | «Рядом с ними обычно проще быть собой.» |
| 5 | `/ru/today/` structured data: breadcrumb «Zodiacs.org > Today» | The page's own visible crumb says «Сегодня»; the structured data fell back to English because Russian had no label for the segment | `today: 'Сегодня'` (and `horoscopes: 'Гороскопы'`, which the held Russian daily pages would have hit on release) in the Russian breadcrumb labels; the breadcrumb test holds both |

## Side effects of releasing `/ru/today/`, and what they changed

Releasing Today makes it a door in Russian, which touched four places that were written for a Russian site without it. All four are fixed in this branch and covered by tests.

| # | Where | What happened | Change |
|---|---|---|---|
| 6 | Russian Tools hub (`/ru/tools/`) | The Today row linked the English `/today/` | Row now links `/ru/today/` with a Russian title and promise («Сегодня») |
| 7 | Mobile tab bar | The first door was Главная; with Today released it becomes Сегодня on every Russian page (the bar picks it up by itself, as in Spanish) | Tab-bar test now expects `/ru/today/` as the Today door and none on `/ru/` |
| 8 | Desktop navigation | The Today track is 52px wide (sized for «Hoy»). «Сегодня» is about 80px and overlapped «Основы EN» on every Russian page from 1100px up (measured at 1100, 1280, 1440, 1920) | Russian gets its own track set (`128px 82px 84px 108px minmax(0, 1fr)`, class `nav--today-ru`); `scripts/nav-stability.test.mjs` pins it. Re-measured after the change |
| 9 | Browser evidence drive (`tests/locale-discovery-drive.mjs`) | Russian has no Birthday door, so the Russian mobile menu has six rows, not seven; the drive's Russian edition date reads «14 декабря 2026 г.» | Drive data and its test updated for Russian only; other languages unchanged |

The browser drive was run in full against this branch and against a clean build of main. On main it passes 314 and fails 5, all in French and Italian (the Tools hub Today row is still English in both, and the French desktop navigation has the same overlap Russian had). Those five are not caused by this batch and are not touched here. On this branch the Russian failures it added were the four above. After the fixes the drive shows the same five French and Italian failures as main and none in Russian.

Because the navigation file is one of the sources the Phase 1 screenshot receipt covers, its hash moved, so the 18 Phase 1 acceptance captures (`docs/acceptance/phase1/screenshots/`) and their manifest were retaken with `npm run test:phase1:acceptance` on this build, as earlier navigation changes did. The English pages in them do not change by design; the picture files differ because the capture is retaken on a newer edition and a different machine.

## Left as it is, for Dias

- **Dashes on eleven live Russian pages** that are not held families: baby zodiac, chart twins, compatibility, disclosure, methodology, moon phase, moon sign, privacy, saturn return, sky calendar and transits. The release plan keeps the live pages unchanged, so this batch does not touch them.
- **The navigation line** «Официальная коллекция токенов Зодиака — на английском» (and its four siblings in es, pt, fr and it) carries a dash. It is the owner-approved exact copy (2026-10-01) the boundary scanner checks, so only Dias can change it.
- Copy is template-built for the sign guides: the character, love, work and shadow sections share their sentence frames across the twelve signs, with each sign's phrases filled in. The words read cleanly in every sign, but a Russian reader who opens several guides will see the same shapes. That is a tone question for a native reader, not a rule problem.

## Gate

- `npx vitest run src/lib/locale-expansion src/data/ru-guides.test.ts src/strings` and the hreflang and i18n tests pass; the pinned counts moved only where Russian joined (released batches, 20 injected routes, the sign guides' and today's alternates).
- One-time Phase 1 allowance for `src/lib/i18n/index.test.ts`, pinned to main `f191a5014e729757b191aa98cac36806b6c578d0` (the tip when this branch last merged main, 2026-12-15; `.github/phase1-scope-allowance.json` holds the same SHA).
- After merge and deploy: check one live page from the batch for `index`, self-canonical, reciprocal hreflang and its sitemap entry, and log the batch in the merge log issue (#879).

## Second review's fixes (2026-12-15)

The wave 2 review (ZOD-542, on `b05020e4`) asked for two changes, both made after merging main `f191a501`:

- **Sitemap dates.** `/ru/tools/` and `/ru/birth-chart/` changed (their Today links now open `/ru/today/` with a plain label, and the tools hub describes that row) but kept 2026-12-11. They, `/ru/`, the twelve released guides and `/ru/learn/zodiac-dates/` now take 2026-12-15, the edition this was built with (`RU_RELEASE_BATCH_1_PAGES` in `src/pages/sitemap.xml.ts`).
- **Visible English-only cue on `/ru/today/`.** The shared Today component gave links to English pages `hreflang="en"` and a tooltip, but no visible words. Every such link now also prints the locale's cue after its label («(пока по-английски)», from `src/lib/i18n/english-only.ts`): «Все гороскопы», the twelve «{Знак}: гороскоп на сегодня», «Все даты ретроградности» and the «Затмения» card. Links that open a translated page print nothing extra, so the Spanish, Portuguese, French and Italian Today pages keep their words.

Not changed: the month abbreviations on `/ru/today/` («с 22 ноя по 21 дек» beside «24 дек.») come from date formatting shared with the Russian pages already live, so evening them out would re-date those pages too. It is left for a separate change.

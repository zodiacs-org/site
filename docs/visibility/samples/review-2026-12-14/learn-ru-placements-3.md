# Russian Learn placements, batch 3: Uranus, Neptune and Pluto (ZOD-536)

**Status: held as drafts (`draft: true`), AI reviewed. Nothing publishes.** The 36 articles sit in `src/content/learn-i18n/ru/placements/`, are not in `src/data/learn-translations.json`, not in any sitemap, and no route reads them (`src/pages/ru/` has no `learn/`). Per ticket ZOD-536 this is the last batch of the Russian Learn set (159 articles in all). This branch holds the 27 core articles from #1441 and the 12 `rising` guides plus these 36; the earlier Russian placement batches are not on this branch, so the 159 total is the ticket's figure, not something this branch can show on its own.

This stacks on `claude/learn-ru-core-1` (pull request #1441, which lets the content schema accept `locale: 'ru'`), merged with the latest `origin/main`.

Reviewer: an AI pass, not a native speaker. The articles were written by six parallel AI sessions (one per planet half), each then re-read by an editor session that had not written them, side by side with the English twin in `src/content/learn/placements/`. A final read and fixes by the session that ran the job followed. A native Russian read is still owed.

## The drafts were not Russian

The 36 files in `drafts/learn-i18n/ru/placements/uranus|neptune|pluto-in-*.mdx` on `origin/drafts/learn-i18n-ru` (PR #1177) are byte-identical to the English sources (checked with `cmp`, 36 of 36). There was nothing to polish, so this batch is a full native rewrite in Russian, not an edit of a draft. The drafts branch was fetched and left untouched.

## What was done

1. Branch `claude/learn-ru-placements-3` cut from `origin/claude/learn-ru-core-1`, then merged with `origin/main` (clean, no conflicts).
2. 36 articles written to `src/content/learn-i18n/ru/placements/{uranus,neptune,pluto}-in-{sign}.mdx`: `kind: placement`, `locale: ru`, `draft: true`, `published: 2026-11-15` (as the other Russian drafts), `updated: 2026-12-14`.
3. Terminology follows RU-COPY-DECK section 14 (read from `origin/claude/ru-copy-deck-and-live-dashes`): «вы», mandatory «ё», «квадратура», «трин», «оппозиция», «внешние планеты», «личные планеты», «поколенческий знак», «обитель, экзальтация, изгнание, падение», «во Льве».
4. Links are the English file's links with the `/ru/` prefix: the planet page, the sign page, `/ru/birth-chart/`. The 24 `/learn/glossary/#...` links are dropped (there is no Russian glossary; the word stays as plain text). The `/ru/learn/planets/...` targets exist as drafts, not routes, as in the core batch.
5. `src/data/learn-translations.json`, routes, sitemaps and the English files are not touched.

## What the editors found and changed

| # | Found in the first writing | Change |
|---|---|---|
| 1 | Copula dashes dropped without rephrasing, in nearly every file: «Овен первый ход», «Ностальгия это фирменный туман», «Лев это знак личности», «Территория Весов это соглашение» | Recast with a verb, a colon, «это» or a new sentence: «Овен это знак первого хода», «Ностальгия служит фирменным туманом», «Лев и есть знак личности», «Территория Весов: соглашение, то есть партнёрство». The Taurus opening («Телец самый упорный защитник…») now reads «Никто в зодиаке не защищает существующий порядок вещей упорнее Тельца» |
| 2 | «когорта» for "cohort" throughout (calque) | «поколение», «сверстники», «возрастная группа»; none left |
| 3 | Imperatives where the English only describes («Ждите когорту…») | Descriptive statements; none left |
| 4 | Odd or invented phrases: «рубильник зажигания», «текучка», «кубышка», «хозяйство» (portfolio), «слабое место» (failure mode), «целина», «штампы в паспорте», «посаженное в землю» | «замок зажигания», «постоянная смена», «накопительство», «круг забот», «типичный сбой», «земля, которую вашему поколению выпало вскопать», «визы в паспорте», «закопанное» |
| 5 | Outright errors: «планета погребённого на своей земле» (nonsense), «Отзывы бракованной продукции» (read as product reviews), «не есть ли смысл вообще», «институтам, которые она видела» (wrong gender for «поколение») | Rewritten or corrected |
| 6 | Sign ingress phrasing: «возвращался к Близнецам», «ко Льву», forms where a motion verb needs «в знак» | «в знак Близнецов», «в знак Льва», or the accusative after «вошёл в» («вошёл в Рак», «в Весы не вернётся», which is correct Russian for motion into a sign) |
| 7 | Year-range hyphens between two four-digit years («1996-2003», «1912-1914») | «с 1996 по 2003 год», «с 1912 по 1914 год». Where the English itself writes «2025-26», «2032-33» or «2039-40» the Russian keeps the same short hyphen form |
| 8 | Year checks bent the wording («в восьмидесятые и девяностые годы» instead of «1980-х и 90-х», «December 1988» reworded) | The scratch validator now compares the set of years, so natural decade forms are legal; a few of the earlier choices remain where they read well (see flag 2) |
| 9 | Three FAQ questions were firmer than the English («Делает ли Уран в Рыбах человека духовным?», «Приносит ли ... удачу?») | Back to the English meaning: «Уран в Рыбах: это духовное положение?», «Уран в Стрельце: это счастливое положение?» |
| 10 | «Нептун во Льве», «Плутон во Льве»: all checked | 27 occurrences of «во Льве», none of «в Льве» |

## Follow-up after the independent review of the first push

The independent review of head `9a74a7f23` passed the 36 files on schema, dashes, «во Льве» and section 14, and asked for 13 sentences where a deleted dash had left a bare «X это Y» (11 in its table, two flagged as borderline). All 13 are reworded in the deck's way (a verb, «считается», a colon, or a recast sentence), and one more of the same kind found by a scan of all 36 files (`uranus-in-gemini`, «Уран в Близнецах это транзит») is fixed with them:

| File | Before | After |
|---|---|---|
| `uranus-in-aries` | «а Овен это знак первого хода» | «а Овен считается знаком первого хода» |
| `uranus-in-leo` | «самовыражение это право, а не привилегия» | «самовыражение считается правом, а не привилегией» |
| `uranus-in-leo` | «Риск, который называет традиция, это не столько высокомерие, сколько выступление…» | «Традиция видит риск не столько в высокомерии, сколько в выступлении…» |
| `uranus-in-leo` | «Дар это тот же ток» | «Дар заключается в том же токе» |
| `uranus-in-leo` | «Живые носители это люди, родившиеся…» | «Среди живых это положение носят люди, родившиеся…» |
| `uranus-in-leo` | «а дом, историю человека» | «а дом рассказывает историю человека» |
| `uranus-in-pisces` | «её носители это подростки…» | «её носят подростки…» |
| `uranus-in-pisces` | «Растворение это ещё и способ бегства» | «Растворение служит ещё и способом бегства» |
| `uranus-in-sagittarius` | «Удача это дело Юпитера» | «Удачей занимается Юпитер» |
| `uranus-in-scorpio` | «Проект этого поколения это раскрытие» | «Проект этого поколения: раскрытие» |
| `neptune-in-leo` | «а Лев это знак, где сцена…» | «а Лев остаётся знаком, где сцена…» |
| `neptune-in-pisces` | «Общий идеал здесь это сама эмпатия» | «Общий идеал здесь состоит в самой эмпатии» |
| `uranus-in-virgo` | «в шестом доме это сама работа, в двенадцатом это невидимые рутины» | «в шестом доме пересматривают саму работу, в двенадцатом невидимые рутины» |
| `uranus-in-gemini` | «Уран в Близнецах это транзит, а не наследство» | «Уран в Близнецах остаётся транзитом, а не наследством» |

The scan listed every «это» between two words in the 36 files (64 hits). The rest are ordinary demonstratives («это положение», «ли это совпадение») or a real «это» in the sentence («в худшем случае это бегство»); none is left that is a dropped dash. Earlier in this note, the first table's row 1 says the copula repairs were all done; with these, that is now true.

## Facts the Russian preserves

Every ingress, station and era date in the 36 articles, the orbital periods (Uranus about seven years a sign, Neptune about 14, Pluto 12 to 31) and the generation windows. The scratch validator holds the set of four-digit years in each Russian file equal to the English twin's. The Pluto editor checked the ingress sequences (the slides between signs) against the English and found no difference. No ephemeris was recomputed for this batch, so the dates are as good as the English source.

## Content boundary

No token, market, crypto, investment, betting-tip, health-prediction or guarantee language; a search for «гарантир», «токен», «рынок», «инвест», «крипт» finds nothing. «Здоровье» appears only as Virgo's own theme, as in the English (Pluto in Virgo's FAQ «связан со здоровьем?» answers «Отчасти», about what the generation rebuilt, with no prediction). Placements are framed as generation-level signatures with the personal reading in the house and aspects, as the English does. The Taurus and Capricorn articles speak of children born in the era in the same general terms as the English; no named child, no birth data, no romance framing. No «Reading confidence» label appears because these articles carry no scored forecast.

## Flags for the owner and for a native reader

1. **English-source doubts** (the Russian follows the English; an English editor should look first):
   - Uranus in Virgo says the next era "doesn't open until 2046" in the opening, while its FAQ gives October 2045 for the first crossing. Both are kept as in English.
   - Neptune in Virgo and in Pisces say Neptune has "no classical dignities" while Pisces still gives it modern rulership. Read as: no classical dignity, a modern rulership.
   - Uranus in Taurus FAQ is titled for a "child's chart". It is a general explainer, but a reviewer at the under-13 line may want to see it.
2. **Wording choices to check by a native reader:** «зумеры», «миллениалы», «поколение Икс», «поколение Альфа» (no Latin letters, so no «поколение Z»); «в восьмидесятые и девяностые годы» in Pluto in Aries; «бунт с разрешением на строительство» (Uranus in Capricorn, "rebellion with a permit"); «маленькое умирание» for "a small death" (Uranus in Leo, chosen to avoid the erotic reading of «маленькая смерть»); «родной знак Урана» for "home sign" (Uranus in Aquarius, to avoid clashing with «обитель»).
3. **Dates.** `published` is 2026-11-15 like the other Russian drafts, `updated` is 2026-12-14. The English twins carry their own dates (for example 2026-07-05 and 2026-10-16). Decide before release whether a Russian page carries its own dates.
4. **Deck gap.** The deck has no entry for generation names or for «поколенческий знак» beyond section 14.2. If the generation names above should be locked, they belong in section 14.
5. **Still English-only destinations.** The Russian Learn routes do not exist, so every `/ru/learn/planets/...` link is a forward reference, as in the core batch.

## Ideas for Dias

- A Russian "Внешние планеты по знакам" overview page, one table of the era dates of Uranus, Neptune and Pluto in all twelve signs, linking each of these 36 articles. It would give the batch a landing page and a clean internal-link source. Half a day once the Learn routes exist.
- Lock the generation names in deck section 14 now («зумеры», «миллениалы», «поколение Икс», «поколение Альфа»); the next Russian batches will otherwise choose them again.

## Checks

- A scratch validator (not committed): per file, `kind`, `locale: ru`, `planet`, `sign` from the file name; `draft: true`; title at most 60 and description at most 155 characters; FAQ count equal to the English; H2 count equal; no dash characters (U+2012 to U+2015, U+2212); no «в Льве»; no «квадрат»; no «ты» forms; no capital «Вы» mid-sentence; missing-«ё» list; banned-term list (тригон, конъюнкция, противостояние, стояние, социальные и высшие планеты, гарантир); no English planet or sign names in prose; every link starts with `/ru/`; no glossary link; the three expected links present; the set of years equal to the English; body length between 0.72 and 1.3 of the English. All 36 pass. Totals: 11,703 Russian words against 12,946 English, titles 27 to 47 characters, descriptions 133 to 153, 143 FAQ items.
- Site gates (`npm run build`, `npm run check`, `npm test`, `node scripts/check-dist.mjs`) are reported in the pull request description.

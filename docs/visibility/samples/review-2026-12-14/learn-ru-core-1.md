# Russian core Learn articles (planets, houses, aspects): AI review, 2026-12-14 (ZOD-512)

**Status: held as drafts (`draft: true`), AI reviewed. Nothing publishes.** The 27 articles are moved into `src/content/learn-i18n/ru/{planets,houses,aspects}/`, edited, and kept out of every route. They are not in `src/data/learn-translations.json`, not in the sitemap and not linked from any page. Russian Learn routes do not exist yet (`src/pages/ru/` has no `learn/`), so the `/ru/learn/...` links inside the articles are forward references and lead nowhere until those routes ship.

Reviewer: an AI review pass, reading as a demanding native Russian astrology editor would, article by article, each beside its English twin in `src/content/learn/`. The text was edited by several AI sessions in parallel (planets in two groups, houses in two groups, aspects), then every finished file was read again in full by one reader, who made a second round of fixes. This is not a review by a native speaker; the drafts' own README still says no native speaker has read them, and that stays true.

Base: `origin/main` at `ea4db51b8` (Daily sky: 2026-12-14). Source of the drafts: `origin/drafts/learn-i18n-ru` at `97d718e59` (PR #1177), fetched and left untouched.

## What was read

All 27 articles, every visible word: title, description, role or theme line, every FAQ question and answer, every paragraph and heading.

- Planets (10): sun, moon, mercury, venus, mars, jupiter, saturn, uranus, neptune, pluto
- Houses (12): first to twelfth
- Aspects (5): conjunction, sextile, square, trine, opposition

About 18,000 words of Russian beside about 18,000 words of English prose. Against the drafts, 5 to 28 percent of words changed per article (median about 13 percent); the structure, facts and links did not move.

## What was done to the files

1. Copied the 27 files from the drafts branch to `src/content/learn-i18n/ru/`, same paths.
2. Added `draft: true` after `updated:` in each file. Nothing else in the frontmatter changed, and the `published` and `updated` dates are untouched (see "For the owner").
3. One line in `src/content.config.ts`: `localizedLearnBase.locale` now accepts `'ru'` beside `es`, `pt`, `fr` and `it`. Without it `astro sync` and the build fail on every ru planet and house file ("expected one of es|pt|fr|it"). The Spanish routes filter `locale === 'es' && !draft`, so a Russian draft cannot reach a page. The aspects folder is not matched by the collection's glob (`{planets,houses,placements}`), so those five files are not schema-checked; they follow the same frontmatter and length rules anyway.

## Findings and changes

### Cross-cutting (every file)

| # | Draft as received | Problem | Change |
|---|---|---|---|
| 1 | All 27 address the reader as «ты» (345 forms of ты, тебя, твой and so on; one stray «вы» in a house file) | The site's Russian (RU-COPY-DECK, 55 «вы» forms; the 12 published `rising` articles, 260 «вы» forms) writes «вы». Learn would read as two voices | Every form converted to «вы», with imperatives and verbs re-conjugated («Спроси» to «Спросите», «построй» to «постройте», «ты становишься» to «вы становитесь»). Plural «вы» also removes gendered past forms for the reader («видел тебя в усталости» became «когда вы устали, проголодались»). Generic impersonals rewritten too («не ответишь», «не увидишь») |
| 2 | 35 certain missed «ё» (назовет, свое, дает, несет, легкий, надежные, четвертом, разделенный, козел, приручен...) and more «все/всё», «ее/её» | Deck rule: «ё» wherever pronounced | All restored. The checker's remaining hits are all false positives (вперёд, надёжен, очерёдность, чем, тем, все meaning everyone) |
| 3 | The square aspect is «квадрат» in 31 lines (titles, FAQ, link text, body) | The site's term is «квадратура» (`aspectLabel('ru', 'square')`, tested in `ru.test.ts`; deck §14; the pair pages) | «квадрат» is «квадратура» everywhere, with the case fixed in each sentence («квадратура Сатурна к Солнцу», «Марс в квадратуре к Сатурну») and the aspects titles and link text matched |
| 4 | Copula dashes dropped without rephrasing: bare «Оппозиция единственный аспект...», «Венера с Сатурном как нежность», «Солнце в оппозиции к Луне характерный пример» | The house rule bans the em dash, and the draft's fix (deleting it) left punctuation errors | Rephrased with «это», a colon, a comma or a recast sentence. No new dash, en dash or spaced hyphen in any file (scripted) |
| 5 | «светила» used loosely, «Самая быстрая планета» for the Moon, «малый малефик» and «большой малефик» unglossed | «светила» means the Sun and Moon only; the Russian reader does not know «малефик» | Planets are «планеты», the Moon is «второе светило». «малефик» is glossed once in Mars and Saturn («малой / главной неблагоприятной планетой») |
| 6 | Phrases translated word for word: «многих счастливых возвращений» (a non sequitur in Russian), «панцирь с живым существом», «ревизия венерианских счетов», «менее воспитанный» (for "less housebroken") | Calques that read as translation, or lost the image | Rewritten as a Russian editor would say it (see per-article table). «many happy returns» is quoted and glossed because Russian has no counterpart |
| 7 | Sign cases | The prompt asked for «во Льве» and the rest | Checked in every sentence: во Льве, в Тельце, в Раке, в Деве, в Весах, в Скорпионе, в Стрельце, в Козероге, в Водолее, в Рыбах, в Овне, в Близнецах; «управляет Львом», «отдают Рыб Нептуну»; в/во, с/со, к/ко agree with the following sound. No error found in the final text |
| 8 | Titles and descriptions | Must fit the schema (title 60, description 155) | All titles 38 to 59 characters, all descriptions 130 to 155 |
| 9 | Links | Targets must stay valid | The link targets of every file match the English twin one for one, with the `/ru` prefix (scripted). The single unprefixed target is `/mercury-retrograde/` in Mercury: there is no Russian page and `/ru/tools/` links the English one the same way, with `hreflang="en"` |

### Per article

| Article | What changed beyond 1 to 4 above |
|---|---|
| planets/sun | «родового гнезда» was wrong for "homestead" (now «собственного очага»); «транзитное Солнце» to «движущееся Солнце» as in the English; retrograde FAQ sentence rebuilt; «many happy returns» quoted and glossed |
| planets/moon | Restored "operator inside the shell" («панцирь, в котором сидит оператор»); «сорока процентах» is now "40 процентах" as in the English figure; «сильными раковыми... положениями» (not Russian) became «сильными положениями в Раке или сильной Луной»; the phase paragraph's copula elision recast («новолуние называют их соединением»); "one day in three" kept |
| planets/mercury | «Меркурий единственная планета...» (a dash casualty) recast; «стоянка» became «стационарная точка»; the gender-split pronouns for Mercury and Venus replaced by names; the ending ("a mandatory proofreading season") kept as a hedge |
| planets/venus | «ревизия венерианских счетов» became «проверка венериной бухгалтерии»; «Стрижку лучше отложить на потом» kept; hedge «склонны напоминать о себе» for "documented habit" |
| planets/mars | «малый малефик» glossed; the sentence "ranking it one rung friendlier than Saturn on the list of planets nobody invited" untangled; «менее приручённого родственника»; "heat, applied or leaking" now «жар, который либо вложен в дело, либо уходит впустую»; the strategy advice sentence no longer ends on a dangling «что» |
| planets/jupiter | Fixed the English's finance metaphor on the Russian side: «инвестор» became «меценат», «наращивает активы» became «приумножает нажитое», «проспект» became «условия» (see Flags); 12-year ritual paragraph recast |
| planets/saturn | «долг» for "duty" read as debt, now «обязанности»; «скелетами» read as skeletons in the closet, now «каркасами»; «большой малефик» glossed; "compounds" rendered without «сложный процент» |
| planets/uranus | «если жизнь не подведёт» reversed the joke, now «если жизнь согласится сотрудничать»; title and description rebuilt around "disruption"; the FAQ sentence with elided verb now says «добавляет» |
| planets/neptune | «самообман» replaced "wishful thinking" (now «принятие желаемого за действительное»); «тоска по несбыточному» added "unattainable", which the English never says, so «томление» throughout; the dangling Uranus comparison grammaticalized |
| planets/pluto | «Плутон во Льве» and the other case forms checked; description rebuilt to hold the 12 to 31 years span; two elided clauses given their «а» |
| houses/first | «сталкиваются» (sounds hostile) became «встречаются»; «У Плацидуса» became «В системе Плацидуса» |
| houses/second | «оплаченный счёт» (paid bill) became «выставленный клиенту счёт» (the invoice you send); the Jupiter line "on the walk home from receiving them" restored as «не дойдя до дома»; the opening sentence about values and resources untangled |
| houses/third | The FAQ's subject «такой человек» is now «ум» (the English subject is the mind); Scorpio's "before you told anyone" restored |
| houses/fourth | «середина неба» to «Середина неба» (deck §14); "stop performing one" now means the entrance, not the performance as such |
| houses/fifth | Elisions and the diagnostic sentence («затих именно этот дом») rebuilt; «ставки по мелочи» kept (see Flags) |
| houses/sixth | Long unwrapped paragraphs rewrapped like the others; Libra and Pisces sentences made explicit; the "see a doctor" FAQ kept word for word in meaning |
| houses/seventh | One English closing sentence was missing («The pattern is there either way, waiting for someone to sit down across from it»); restored; «в картах по системе целых знаков» sentence given its verb |
| houses/eighth | "owed" had become «взятое в долг» (borrowed). It is «разделено, задолжано и унаследовано/пережито» in the theme, the FAQ and the intro; the Venus line "intimacy is a first language, and so, sometimes, is other people's spending" rewritten |
| houses/ninth | Jupiter "reliably" at a distance had been weakened to «как правило» (now «неизменно»); "doesn't ground you" had become a house-arrest image (now «не приковывает вас к месту») |
| houses/tenth | The frontmatter order matched to the other files (`kind`, `locale`, `house`); «профессиональный актив» became «профессиональное преимущество»; the review-of-your-work calque replaced |
| houses/eleventh | "on track for" had been rendered «по инерции» (a judgement the English does not make); now «и так идёте» |
| houses/twelfth | "hidden opposition" had become «тайные враги»; the FAQ now says «скрытые противники» (the seventh house's own English says "hidden enemies belong to the twelfth", and its Russian keeps «тайные враги»); «назовёшь» removed from the description |
| aspects/conjunction | The Moon and Mars hair-trigger, the Venus and Saturn "vetting" jokes recast; «узнаёте» in the closing sentence matched to its clause |
| aspects/opposition | "50/50" restored («компромисс 50/50»; the draft had dropped it); "splitting the difference" is «делить разницу пополам»; «уход в себя» (added introversion) became «отступление»; copula damage repaired |
| aspects/sextile | The title carries the English point again («лёгкости, которой надо пользоваться»); the FAQ's circular last sentence replaced |
| aspects/square | «окупаются» (a payback claim the English does not make) became «с возрастом только выигрывают»; «Трин подарок. Квадратура абонемент...» recast without a dash |
| aspects/trine | «через четыре знака» became «на расстоянии четырёх знаков» (via four reads as three between); the draft's «счастливой судьбой» became «жизнью под счастливой звездой» |

### Facts the Russian preserves from the English

Planet and sign rulerships, exaltations and falls (kept as the English states them, «ослаблен» for "at a disadvantage"), cycle lengths (Mercury 88 days, Venus 225 days, Mars 26 months, Jupiter 12 years and 1 year per sign, Saturn 29.4 years and the returns at 29, 58 and 87, Uranus 84 years and the 21, 42, 63 and 84 quarters, Neptune 165 years, Pluto 248 years and 12 to 31 years per sign), orbs (conjunction and opposition 8 and 10, square and trine 7 and 8, sextile 4 and 5), aspect angles, house numbers and themes, the dates of the discoveries (Uranus 1781, Neptune 1846, Pluto 1930, the 2006 reclassification) and the US Pluto return of 2022. The scripted digit comparison against the English flags only numbers the Russian spells out in words («сорока процентах» is now a digit again, "50/50" is back).

## Content boundary

No token, market, crypto, investment, betting-tip or guarantee language. Words checked by search in all 27 files: гарантия, токен, крипто, рынок, биржа, инвест, капитал, актив, акция, прибыль, проспект; none remains. Forecast wording keeps the English hedges («обычно», «как правило», «склонны», «может описывать»). The Russian does not make an English hedge firmer or a pattern into a promise («окупаются» and «неизменно подводят» style slips found in the drafts were fixed to the English strength). Numerology and tarot do not appear. No age or children framing beyond the fifth house's own list of themes.

## Flags for the owner and for a native reader

Nothing below was softened or strengthened in Russian; each is a decision for Dias or for the English source.

1. **Betting vocabulary in the fifth house.** The English says the fifth-house person "bets a modest five dollars" and lists "low-stakes gambling" among its games; the Russian keeps «ставит скромные пять долларов» and «ставки по мелочи». It is a description of pleasure, not a tip, but the word is on the content line. The second option is to change both languages to a card game or a lottery ticket without stakes.
2. **Finance metaphor in Jupiter.** The English runs "investor", "prospectus" and "build assets". The Russian now says «меценат» and «приумножает нажитое». If the owner prefers the English to move off finance as well, it is a three-sentence change in `src/content/learn/planets/jupiter.mdx` and `houses/second-house.mdx`.
3. **Eighth and twelfth houses.** Mortality, "the diagnosis outlived", divorce, "self-undoing" and Saturn's dread ("naming it turns out to be most of the cure") are in the English as traditional labels. Kept; «лекарства» is figurative, not «лечение». A reviewer at the no-health-predictions line may want a second look at "diagnosis outlived".
4. **Relationship generalisations in the seventh house.** "Saturn marries late, seriously, or both" and "first you marry your descendant, then you argue with it" are stated flatly in the English and kept so.
5. **Questions of astrology fact in the English source** (the Russian follows the English; these need an English editor first):
   - Mercury FAQ says it is "the only planet with two modern rulerships". Venus also rules two signs, and the claim is wrong or at least ambiguous.
   - Venus says the retrograde comes "every 18 months". The synodic period is about 19 months (584 days).
   - Mars says the Mars return comes "every two years". It is about 1.88 years.
   - Sun says Sun-sign has "nine other placements", while its FAQ says "roughly a dozen" placements in a chart.
   - Moon says the Moon changes sign mid-day "one day in three"; with 2.5 days per sign it is nearer two in five.
   - Neptune's line that a Sun and Neptune aspect person has been asked "where did you just go?" "like their cohort neighbor Uranus never was" makes no sense as written (a planet cannot be asked). The Russian renders it as a comparison with the neighbour planet and keeps the Uranus link.
   - The two uses of "inner planets" and "outer planets" (Uranus, Neptune, Pluto) are «личные планеты» and «внешние планеты» here, while one published rising article says «высшие планеты». A line in the deck, §14, would settle it.
6. **«Крест» for modality** (opposition and square) is the Russian astrologer's word, but the deck and the published pair pages say «кардинальный, фиксированный, мутабельный». The square names all three; the opposition only says «одному кресту». Pick one.
7. **Dates.** The drafts carry `published: 2026-11-15` and `updated: 2026-11-15`; the English twins carry their own (for example sun: 2026-07-05 and 2026-10-16). The dates were left alone. Decide before release whether a Russian page carries its own dates.
8. **Copy that is not in the deck.** «малефик», «соляр», «Середина неба (MC)» are used as in the deck or glossed on first use; the deck has no entry for «малефик» or for «личные» and «внешние» planets.
9. **Pages the articles link to.** Every `/ru/learn/...` link (the hub, planets, houses and aspects) points at a route that does not exist yet; these articles are the content for it. `/ru/birth-chart/`, `/ru/rising-sign/`, `/ru/moon-sign/`, `/ru/moon-phase/`, `/ru/saturn-return/` and the twelve sign pages exist in `src/pages/ru/`.

## Ideas for Dias

- A Russian "Houses at a glance" page, one line per house with its theme and a link, would give the 12 house articles one landing page and a natural internal-link source for search. Half a day of writing plus translation.
- Settle the Russian astrology vocabulary once, in RU-COPY-DECK §14: «квадратура», «крест» or «модальность», «малефик», «личные» and «внешние планеты», «светила». Ten minutes, and the next batch (placements, 144 articles) will not re-decide them one file at a time.

## Checks

- `verify_ru.py` (a scratch script, not committed): for each article, no em dash, en dash or spaced hyphen; no ты-form; `draft: true` and `locale: ru`; frontmatter keys match the English twin; title at most 60 and description at most 155; FAQ count, heading count and link multiset equal to the English; digits compared. All 27 pass.
- `yo_check.py` (scratch): candidate ё list; only false positives left.
- Full gates as run on this branch are in the pull request description.

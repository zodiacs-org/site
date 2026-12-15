# Russian Learn placements, batch 1: Sun, Moon, Mercury, Mars: AI review, 2026-12-14 (ZOD-534)

**Status: held as drafts (`draft: true`), AI reviewed. Nothing publishes.** The 48 articles sit in `src/content/learn-i18n/ru/placements/`, kept out of every route. They are not in `src/data/learn-translations.json`, not in any sitemap and not linked from any page. `src/data/learn-translations.json`, routes and sitemaps were not touched. Russian Learn routes do not exist yet, so the `/ru/learn/...` links inside the articles are forward references.

Reviewer: an AI review pass reading as a demanding native Russian astrology editor would, article by article, each beside its English twin in `src/content/learn/placements/`. Four sessions edited in parallel, one per planet; four fresh sessions then read every file again line by line (a second, copy-editing round); the whole set was then scanned by script and sampled by one reader. This is not a review by a native speaker, and a native read is still owed.

Base: this branch is stacked on `origin/claude/learn-ru-core-1` (PR #1441, which lets `learnTopicsLocalized` accept `'ru'`), merged with `origin/main` at `a8b0845ba`. Source of the drafts: `origin/drafts/learn-i18n-ru` at `97d718e59` (PR #1177), fetched and left untouched. Terminology: `docs/i18n/RU-COPY-DECK.md` §14 from `origin/claude/ru-copy-deck-and-live-dashes` (PR #1454), read with `git show`; that branch was not checked out or changed.

## What was read

All 48 articles, every visible word: title, description, 4 FAQ questions and answers each (192 in all), every paragraph and heading. About 19,000 words of Russian beside the English twins.

| Planet | Pages (twelve signs each) |
|---|---|
| Sun | `sun-in-aries` to `sun-in-pisces` |
| Moon | `moon-in-aries` to `moon-in-pisces` |
| Mercury | `mercury-in-aries` to `mercury-in-pisces` |
| Mars | `mars-in-aries` to `mars-in-pisces` |

## What was done to the files

1. The first commit holds the 48 drafts exactly as received, with only `draft: true` added after `updated:`. The second commit is the editorial pass, so `git diff` between them shows every change.
2. Frontmatter after the pass: `kind`, `locale: ru`, `planet`, `sign`, `title`, `description`, `faq`, `published: 2026-12-14`, `updated: 2026-12-14`, `draft: true`. The drafts' dates (2026-11-15) were replaced by the date of this pass; the English twins carry their own (see the flags).
3. No other file in `src/` changed: no routes, no `learn-translations.json`, no sitemap, no `content.config.ts` (PR #1441 already did that).

Against the drafts, 13 to 46 percent of body words changed per article (median 30): Sun about 20, Moon 32, Mercury 30, Mars 34. The structure, facts, headings and links did not move.

## Findings and changes

### Cross-cutting

1. **Register.** The drafts spoke to the reader as «ты» in every one of the 48 files (236 «ты/тебя/твой» forms and 31 imperatives such as «Построй» and «Сравни»). §14.1 requires «вы». All were rewritten, with verbs and endings agreeing, not just pronouns.
2. **Dashes.** The drafts had none, but a blind removal had left sentences without the punctuation or verb a dash carried («Поводы для гнева это несправедливость», «Письмо с жалобой маленький шедевр», «этот Марс лучший спарринг-партнёр»). About 170 such sentences (the four second-pass editors counted them by category) were rebuilt by the §14.1 patterns (colon, a real verb, commas around an insert, parentheses). Zero U+2014 and U+2013 in all 48 files, titles, descriptions and FAQ included.
3. **«ё».** 23 slips in the drafts (ещё, её, идёт, живёт, пришёл and similar) were fixed. A scripted candidate list and a second human-style read found no more; the words flagged by the heuristic that remain are correctly spelled without «ё» («него», «неё», «смешной», «останется», «тяжелее»).
4. **«во Льве».** Never «в Льве» (checked by search, zero hits). Signs after «в» follow `signInRu()`.
5. **Locked terms (§14).** «квадратура» (no occurrence of «квадрат» as the aspect), «трин», «оппозиция», «соединение», «орбис», «личные планеты», «светила», «асцендент», «ретроградный». Dignity words appear only where the English names the idea: Mars uses «обитель» (Aries, Scorpio), «экзальтация» (Capricorn), «изгнание» (Taurus, Libra) and «падение» (Cancer). Where the English only says a placement is hard («steepest terrain», «a hard climb»), the Russian does not add a technical term (Sun in Libra and Aquarius, Moon in Taurus, Scorpio and Capricorn, Mercury in Sagittarius and Pisces).
6. **Title and description limits.** Every title is at most 58 characters and every description at most 155 (the schema's limits are 60 and 155). The drafts' titles and descriptions were read as Russian headlines and rewritten where they were clipped translations.
7. **Voice.** Calm and specific, no fate language, no «гарантирует». Placements «описывают», «показывают», «часто связывают с». Anger and conflict (Mars) are described, never promised or recommended.
8. **Links.** Each article keeps the English twin's links in the same paragraphs (the planet, the sign guide, the birth chart or the Moon sign calculator, compatibility). Where the English opens with a glossary link, the Russian points at `/ru/learn/planets/{planet}/`, as the drafts did, because no Russian glossary exists. `/mercury-retrograde/` is written without the `/ru/` prefix, as in the approved `ru/planets/mercury.mdx`, because there is no Russian page for it.

### Per planet

- **Sun (12).** Heaviest repairs were the «ты» register and the FAQ answers that compare the Sun sign with the same sign rising («Асцендент во Льве…», «Асцендент в Раке…», «Асцендент в Скорпионе…»), which had lost their verbs. Leo keeps its title «Солнце во Льве: созданы, чтобы их видели».
- **Moon (12).** Second pass rebuilt about 50 sentences, mostly bare «X это Y» predicates and noun-phrase gaps, and replaced a run of bare «значит» with «означает». Intro links to the Moon were checked against the English (Capricorn had lost one and got it back). The italic asides in Pisces were checked and are valid.
- **Mercury (12).** The English's workplace and group-chat jokes were rendered by meaning, not literally (the "roast", "anything alphabetical" and "report to the incident channel" lines). The Taurus FAQ's "an Aries Sun with Mercury in Taurus" reads as a Sun sign. The Capricorn title's "executive summary" is «краткая сводка для руководства».
- **Mars (12).** Mars is the old «малый малефик», but none of the 12 English files raises that, so the Russian adds no gloss and no malefic language. Two units were localized: "five more pounds a month" became «плюс пара килограммов в месяц» (Taurus), and "a quote that begins «you know what?»" was set in the «вы» register («А знаете что?»).

### Facts the Russian preserves from the English

Sign dates in the Sun FAQs (for example Leo about 23 July to 22 August, Taurus about 20 April to 20 May), "within one sign of the Sun" for Mercury, the three Mercury retrogrades a year of about three weeks, the Moon changing sign about every 2.5 days, and the domicile and opposition remarks are carried as the English states them. No astronomical claim was added or removed.

## Content boundary

No token, market, crypto, investment, betting-tip or guarantee language; none is in the English twins, and none was introduced. Forecast wording keeps the English hedges («обычно», «как правило», «склонны», «может»). Relationship lines read the placement, not a verdict. Where an English article points to the compatibility page (the Mars articles), the Russian does too. No numerology or tarot. No child or under-18 framing.

## Flags for the owner and for a native reader

Nothing below was softened or strengthened in Russian; each is a decision for Dias or for the English source.

1. **Moon FAQ proportions disagree across the twelve English files.** Each "does my birth time matter?" answer states its own share of birthdays that land on a switch day: about a third (Sagittarius), "two in five" (most), "two in three" (Gemini, Cancer, Aquarius) and "just over half" (Capricorn). The Moon changes sign about every 2.5 days, so the true share is nearer two in five. The Russian follows each English file; an English editor should harmonise them first, then the Russian follows in a minute.
2. **Mars FAQ on anger and conflict.** Several English answers describe anger as «holding a record», «a cold war», «leaving suddenly». They are descriptions of temperament, kept as written; a reviewer at the no-guarantees line may want a second look at the Mars in Scorpio answer on "broken confidence" (Russian «разглашённая тайна»).
3. **Dates.** The drafts carried `published: 2026-11-15`; the English twins carry their own dates (for example Sun in Leo 2026-07-05 and 2026-10-16). These files carry 2026-12-14. Decide before release whether a Russian page carries its own dates or the English ones.
4. **English metaphors turned into plain Russian.** «Луна в Рыбах… ставит у двери дежурного», «диплом, который получают по ночам в течение четырёх лет» (Mars in Scorpio, the English "the degree finished at night across four years") and «гнев, который собирает доказательства» (Mars in Libra, the English "builds a case"). A native reader may prefer other images; the meaning matches.
5. **Gender and person.** Russian forces a gender the English avoids. Where the English says "someone", "they" or "a Pisces", the Russian uses the neutral «человек» or the sign's own form (the FAQ question «Почему я не чувствую себя Рыбой?» in Sun in Pisces is singular and feminine because the sign name is). A native reader may want a plural.
6. **Pages the articles link to.** Every `/ru/learn/...` link points at a route that does not exist yet; these articles are the content for it. `/ru/birth-chart/`, `/ru/moon-sign/`, `/ru/compatibility/` and the twelve sign pages exist in `src/pages/ru/`.
7. **Terminology outside the deck.** None needed adding to §14 in this batch.

## Ideas for Dias

- A Russian Learn page "Марс по знакам: как злятся двенадцать Марсов": one table with the temper line from each of the 12 Mars articles and a link to each. It needs no new facts, only a hub page and one navigation link; the same shape works for the Moon's "what it needs" lines. Half a day.
- A short English edit of the Moon FAQ proportions (flag 1) would also fix the Spanish and French copies in one go, since they follow the English figures.

## Checks

- Scan script (scratch, not committed), for each of the 48 files: no em dash or en dash; no «ты» forms or imperatives; no «в Льве»; no «квадрат» as an aspect; no banned terms («тригон», «конъюнкция», «противостояние», «гарантирует»); no capital «Вы» mid-sentence; `draft: true`, `locale: ru`; title at most 60 and description at most 155 characters; at least 3 FAQ items; no stray Latin script; candidate «ё» list reviewed by hand. All pass.
- Structure check against the English twins: heading count, link count and FAQ count equal in all 48 files; planet and sign keys match; no trailing spaces; files end with one newline.
- Full gates as run on this branch (`npm ci`, `npm run build`, `npm run check`, `npm test`, `node scripts/check-dist.mjs`) are in the pull request description.

## Follow-up (2026-12-15)

After the independent review of `d1bd8aac` (READY, with language notes for the native read), main `f191a501` was merged in and four of its notes were applied, since each was a clear error rather than a matter of taste:

- `moon-in-cancer.mdx` description: «забота, которой нужно, куда идти» was not grammatical; now «забота, которой нужен адресат».
- `mercury-in-aquarius.mdx` description: «мышление образцами» (a calque of "patterns") is now «мышление закономерностями», as the body says.
- `mercury-in-capricorn.mdx` title: «резюме для руководства» is now «краткая сводка для руководства».
- `moon-in-libra.mdx`: «сохраняет воздух гладким» is now «не создаёт ряби», and «предпочтения служат сведениями, нужными отношениям для работы, а не помехами…» is now «предпочтения не помехи, которыми надо управлять, а сведения, без которых отношениям не обойтись».

Still for Dias: the «(пока по-английски)» cue on the twelve `/mercury-retrograde/` links (decide it once with the approved Mercury page) and the `published:` dates, which differ from batch 2 (2026-12-14 here, 2026-11-15 there). All 48 files stay `draft: true`.

The Phase 1 acceptance captures were retaken on this branch: the screenshot receipt hashes `src/content.config.ts`, which the base branch (#1441) edits to accept `ru`, so the stored manifest no longer matched and five CI jobs failed on that one test. Nothing on the captured pages changes.

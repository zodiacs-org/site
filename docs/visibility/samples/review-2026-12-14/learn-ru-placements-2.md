# Russian Learn placements, batch 2: editorial review, 2026-12-14

Job: ZOD-535. Stacked on `claude/learn-ru-core-1` (PR #1441, which enables
`'ru'` in `learnTopicsLocalized`). Reviewer: an AI pass reading as a demanding
native Russian editor. It did not write the drafts. This is not a native
speaker's read; a native review is still owed before any of these go live.

## What was read

Thirty-six placement articles, Venus, Jupiter and Saturn in the twelve signs,
each read in full (frontmatter, FAQ and body) next to its English twin in
`src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/ru/placements/` on `drafts/learn-i18n-ru` (PR #1177, head
`97d718e59`), read with `git show`; that branch was not checked out or changed.
Terminology follows section 14 of the locked deck
(`docs/i18n/RU-COPY-DECK.md` on `claude/ru-copy-deck-and-live-dashes`).

The final files are in `src/content/learn-i18n/ru/placements/`, all
`draft: true`. `src/data/learn-translations.json`, routes and sitemaps are not
touched, so nothing here is published or linked.

## Defects found in every draft

- **Register.** All 36 drafts addressed the reader as «ты». The deck requires
  «вы» in lowercase. Every address, imperative and hidden verb form
  («вступаешь», «чувствуешь») is converted, and the invitation sentences now
  use the polite imperative.
- **«ё».** Several drafts (Cancer, Libra and Sagittarius in Venus, Cancer,
  Sagittarius and Aquarius in Saturn) carried almost no «ё». Restored
  throughout, and every word containing «е» was scanned again against the
  «ё» list.
- **Front matter.** The drafts had no `draft: true`. Added, with `updated`
  set to 2026-12-14.
- **Glossary link.** The English lead links the planet to
  `/learn/glossary/#...`. No Russian glossary exists, so, as in the Spanish
  twins, that link is dropped and the planet page link is kept once.

## Defects fixed by article (the substantive ones)

- Venus: the «ты» sentence in Aries and the clumsy «ждать распродажи» joke;
  Taurus «забирает назад»; Virgo «спустило колесо» replaced with the
  tyre-pressure image; Aquarius sentence with Водолей wrongly in the genitive;
  Sagittarius «settle» joke rebuilt around «осесть»; Pisces «служение» for
  devotion became «преданность».
- Jupiter: the draft's «юпитерианское» (a calque) replaced; gapped clauses in
  Libra rebuilt; Aquarius «изгнание» used for exile removed so it does not
  collide with the locked dignity term (now «добровольная ссылка»); Virgo
  «считают его изгнанием» corrected to «называют это изгнанием» to match the
  English; the dignities of Cancer (экзальтация), Sagittarius and Pisces
  (обитель), Gemini and Virgo (изгнание) and Capricorn (падение) checked
  against the English.
- Saturn: Aries «слушать просьбы притормозить» corrected to what the English
  says; Cancer, Leo and Pisces second-person forms and idioms fixed
  («против шерсти», «тихая гавань»); Scorpio «транш» (a finance word) removed;
  Pisces «обследует» changed to «осматривает» to avoid a medical tone;
  Capricorn now states that Saturn rules the sign, as the English does.

## Checks run on all 36 files

- No em dash and no en dash anywhere (title, description, FAQ, body).
- No «в Льве» anywhere; every Leo mention uses «во Льве».
- No «ты» forms, no «Вы» in mid-sentence, no «квадрат» as a word (only
  «квадратура»), no «тригон», «противостояние» or «конъюнкция».
- Title at most 60 characters (longest 55); description at most 155
  characters (longest 154).
- Frontmatter parses; `kind`, `locale`, `planet` and `sign` match the English
  twin; FAQ count and H2 count and order match the English for every file.
- Every link starts with `/ru/` and points to a route pattern already used by
  the shipped Russian planet files: the planet page, the sign page,
  `/ru/birth-chart/`, `/ru/compatibility/`, and `/ru/saturn-return/` in the
  Saturn articles.
- No guarantee wording («гарантирует», «обязательно сбудется»), no
  token, market or crypto language, no health or money predictions.
  «Бенефик» and «малефик» are not used in these 36 articles, so no gloss was
  required.
- Facts compared with the English: which Sun signs can hold Venus (never more
  than two signs away), the retrograde examples (2020, 2021 to 2022, 2023,
  2025), Jupiter's twelve-year cycle, Saturn's 29,4-year cycle, about 2,5
  years per sign, the return ages (27 to 30, about 58 and 87), the compatible
  signs. No mismatches.

## Soft claims made softer

The English has a few absolutes about people. The Russian keeps the meaning
and says «как правило», «чаще других», «многие», «нередко» where the English
says "always", "every time", "most people" or "reliably": Venus in Aries,
Cancer, Capricorn, Scorpio and Taurus; Jupiter in Taurus, Cancer, Capricorn
and Sagittarius; Saturn in Gemini, Libra, Scorpio and Pisces.

## For a native reviewer

- Venus in Scorpio's description keeps «верность как валюта» from the
  English. It is a figure of speech, not market language, but worth a look.
- Saturn in Scorpio's first FAQ answer keeps «друг, который не вздрагивает от
  диагноза» from the English. It describes composure, not a health claim.
- The shipped `ru/planets/venus.mdx` says Venus is weakened in Aries, Scorpio
  and Virgo. These placement pages follow the English: «изгнание» for Aries
  and Scorpio, «падение» for Virgo. The two pages describe the same facts in
  different words, no change needed.
- The English "Venus in Leo" lead ("If you're wondering whether this person
  likes you, they don't") reads as a verdict on a person. The Russian keeps
  the joke; a one-line rewrite in the English source would keep both aligned
  with the voice rules.

## Ideas

- A short Russian glossary page would let every placement's first planet
  mention link to a term entry, as the English does, instead of repeating the
  planet link.
- Saturn articles could carry a visible line pointing to the Saturn return
  calculator in the FAQ, which the English FAQ already mentions.

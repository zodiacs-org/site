# Italian Learn placements, Venus, Jupiter and Saturn: AI editorial review, 2026-12-14 (ZOD-526)

**Status: staged, not live. All 36 files carry `draft: true`. AI reviewed, not read by a native speaker.**

Reviewer: an AI review pass, reading as a demanding native Italian astrology editor would: `tu` register throughout, natural Italian phrasing, the dignity terms Italian astrologers use (`domicilio`, `esilio`, `esaltazione`, `caduta`), Italian quotation marks « » and the typographic apostrophe ’, no em or en dashes, nothing about tokens, markets, crypto, betting or guarantees, and internal links that resolve. It edited drafts that were written earlier and did not write them. This is not a review by a native speaker, and the list under "What a native speaker should still check" is where one should start.

## What this batch is

The 36 Italian placement drafts for Venus, Jupiter and Saturn from `drafts/learn-i18n-it` (PR #1175, ZOD-273), moved into `src/content/learn-i18n/it/placements/` with their file names kept:

| Planet | Files | English twin |
|---|---|---|
| Venus | 12: `venus-in-aries` to `venus-in-pisces` | `src/content/learn/placements/venus-in-*.mdx` |
| Jupiter | 12: `jupiter-in-aries` to `jupiter-in-pisces` | `src/content/learn/placements/jupiter-in-*.mdx` |
| Saturn | 12: `saturn-in-aries` to `saturn-in-pisces` | `src/content/learn/placements/saturn-in-*.mdx` |

Source: head of `drafts/learn-i18n-it` at `1dcec3ae5`, read with `git show` after a plain fetch. The branch was not checked out, not rebased and not modified. The first commit on this branch holds the 36 files byte for byte; the second holds every edit below, the `draft: true` line and these notes, so `git diff HEAD~1 -- src/content` shows exactly what the review changed.

## Why they stay drafts

`src/content.config.ts` already accepts `locale: it` for placements, but the Italian routes that render `learn-i18n/it/` are in ZOD-506 ([#1444](https://github.com/zodiacs-org/site/pull/1444), still open as a draft). Until it lands, nothing on `main` reads these files, and `draft: true` keeps them out of anything that reads the collection until the routes exist. With the flag on all 36, `origin/main` builds as before. Stacking this branch on #1444 is the step that turns them into pages, and it also needs the Italian placements listed in `src/data/learn-translations.json` and a release record, which are separate decisions and are not made here.

## What was read

Every one of the 36 files, in full (frontmatter, three or four FAQ answers, all three body sections), beside its English twin in `src/content/learn/placements/`: about 26,900 Italian words against 23,600 English (title, description, FAQ and body; Italian runs about 14% longer, which is normal). Nothing was sampled. Totals: 136 FAQ entries, 108 `##` sections, 156 internal links.

## Mechanical checks (all pass in the final state)

| Check | Result |
|---|---|
| Em and en dashes | 0 in 36 files |
| `voi`, `vostro`, `Lei` as address | 0 (the only `lei` hits are the pronoun for a city or a placement, "su di lei", "verso di lei") |
| Token, crypto, NFT, market, investment, betting, jackpot words | 0 |
| Guarantee words (`garanzia`, `garantito`) | 0 after the fixes below (3 files had one) |
| Titles at most 60 characters, descriptions at most 155 | all 36 (longest title 60, `venus-in-gemini`; longest description 155, same file) |
| FAQ count, `##` section count, internal link count against the English twin | identical in all 36 |
| Every number in the English twin appears in the Italian twin | yes; the one difference is "3 a.m." written « alle tre di notte » in `saturn-in-scorpio` |
| Decimal comma in 29,4 (Saturn's lap) | yes, in the two files that give it (`saturn-in-aries`, `saturn-in-gemini`), as the English twins do |
| Straight apostrophes in copy | 0 (all ’); one pair of curly double quotes in `saturn-in-sagittarius` became « » |
| Frontmatter against the placement schema (strict, `locale: it`), `planet` and `sign` against the file name and the English twin | checked by the build, see the end of this file |
| `draft: true` | 36 of 36 |

## Dignities, checked against the traditional table

The brief asks for exact terms, never a vague "svantaggio". Every file that names a dignity now uses the Italian term and the right sign.

| Planet | Domicilio | Esaltazione | Esilio | Caduta |
|---|---|---|---|---|
| Venere | Toro, Bilancia | Pesci | Ariete, Scorpione | Vergine |
| Giove | Sagittario, Pesci | Cancro | Gemelli, Vergine | Capricorno |
| Saturno | Capricorno, Acquario | Bilancia | Cancro, Leone | Ariete |

| File | Wording now | Verdict |
|---|---|---|
| `venus-in-aries` | « esilio » (opposite the Bilancia) | correct, no change |
| `venus-in-taurus`, `venus-in-libra` | « domicilio » | correct |
| `venus-in-scorpio` | « esilio » (opposite one of its home signs) | correct |
| `venus-in-virgo` | « caduta » | correct; now also says Pisces is where Venus is « esaltata » (the English only says "flows easily") |
| `venus-in-pisces` | « esaltazione » | correct; wording fixed (finding A2) |
| `jupiter-in-cancer` | « esaltazione » | correct |
| `jupiter-in-capricorn` | « caduta di Giove » | correct |
| `jupiter-in-gemini` | draft said « gli toglievano punti » | **fixed**: now « esilio », with the Sagittario named |
| `jupiter-in-virgo` | « in esilio » (opposite one of its home signs) | correct |
| `jupiter-in-sagittarius`, `jupiter-in-pisces` | « domicilio », « domicili » | correct |
| `saturn-in-aries` | draft said « a disagio » | **fixed**: now « caduta » |
| `saturn-in-cancer` | draft said « lavora contropelo » | **fixed**: now « esilio », opposite the Capricorno |
| `saturn-in-leo` | draft said « in contrasto » | **fixed**: now « esilio », opposite the Acquario |
| `saturn-in-libra` | draft said « tra le migliori » | **fixed**: now « esaltazione » named |
| `saturn-in-capricorn`, `saturn-in-aquarius` | « domicilio » / « uno dei due segni » | correct; Capricorn FAQ now names the domicilio |
| `jupiter-in-aquarius` | « esilio » was used in the plain sense of isolation | **fixed** (A3): a reader would take it for the dignity term |

The other 18 files name no dignity (Venus in Gemini, Cancer, Leo, Sagittarius, Capricorn, Aquarius; Jupiter in Aries, Taurus, Leo, Libra, Scorpio, Aquarius; Saturn in Taurus, Gemini, Scorpio, Sagittarius, Virgo, Pisces), and none of those is a dignity for that planet, so nothing is missing.

## Findings and changes

47 itemized replacements across 26 of the 36 files, plus the `draft: true` line in all 36. Ten files needed no change (`venus-in-aries`, `venus-in-aquarius`, `venus-in-libra`, `venus-in-sagittarius`, `jupiter-in-cancer`, `jupiter-in-pisces`, `saturn-in-gemini`, `saturn-in-virgo`, `saturn-in-aquarius`, `saturn-in-pisces`). The drafts were already strong; most changes are the places where a calque of the English slipped through.

### A. Meaning errors and dignity wording (fixed)

| # | File | Draft | Problem | Change |
|---|---|---|---|---|
| A1 | `jupiter-in-gemini`, `saturn-in-aries`, `saturn-in-cancer`, `saturn-in-leo`, `saturn-in-libra` | « gli toglievano punti », « a disagio », « lavora contropelo », « in contrasto », « tra le migliori » | The English hedges ("seat uncomfortably", "docked it points"); the Italian had no reason to. These are named dignities | « esilio », « caduta », « esilio », « esilio », « esaltazione », each with the opposite or home sign where the English leaves it out |
| A2 | `venus-in-pisces` FAQ | « l’unico segno in cui si dice che un pianeta dia il meglio di sé, e per Venere quel segno sono i Pesci » | Reads as the only sign in the zodiac. Every planet has exactly one | « per ogni pianeta c’è un solo segno in cui si dice che dia il meglio di sé, e per Venere sono i Pesci » |
| A3 | `jupiter-in-aquarius` | « un esilio che nessuno le ha davvero assegnato » | « esilio » is the detriment term, and Aquarius is not Jupiter's. The English means plain exile | « un isolamento che nessuno le ha davvero imposto » |
| A4 | `venus-in-virgo` | « la ricetta rinnovata » | Reads as a recipe. The English is a refilled prescription | « la ricetta medica rinnovata » |
| A5 | `jupiter-in-virgo` | « corregge la domanda la sera prima della scadenza » | « domanda » reads as a question. The English edits an application | « rivede la candidatura » |
| A6 | `jupiter-in-virgo` | « La versione matura lascia andare ciò che è abbastanza buono » | « lascia andare » reads as lets go of. The English "lets good enough ship" means release it | « consegna ciò che è abbastanza buono » |
| A7 | `jupiter-in-scorpio` | « La fortuna, detta onestamente, è tenuta più accesso » | « è tenuta » reads as "is obliged to". The English is staying power plus access | « è capacità di restare, più accesso » |
| A8 | `saturn-in-taurus` | « tutto ciò che è facile si presume nasconda la sua fattura » | « fattura » also means workmanship; the English is the hidden invoice | « nasconda il suo conto da pagare » |
| A9 | `venus-in-taurus` | « Ciò che la tradisce è la costanza » | « tradisce » reads as betrays. The English is "gives it away" | « La si riconosce dalla costanza » |
| A10 | `saturn-in-leo` description | « creatività giudicata con rigore da corte » | Unclear in Italian | « creatività giudicata da un tribunale » (also keeps it under 155) |

### B. Calques and grammar (fixed)

| # | File | Draft | Change |
|---|---|---|---|
| B1 | `venus-in-taurus` | « una stabilità su cui si può regolare un sistema nervoso » (calque of "set a nervous system by") | « su cui puoi regolare il sistema nervoso, come un orologio » |
| B2 | `venus-in-taurus` | « Avere caro sfuma nel tenere, e tenere nel possedere » | « Il tenere a una persona sfuma nel tenerla con sé, e questo nel possederla » |
| B3 | `venus-in-taurus` | « le fini che non ha scelto » | « le separazioni che non ha scelto » |
| B4 | `venus-in-taurus` | « la serie che amate entrambi » (pulled in a `voi`) and « visione » | « la sesta rivisione della serie che piace a entrambi » |
| B5 | `venus-in-taurus` | « dimostra amore restando », « L’olio d’oliva buono » | « mostra l’amore restando », « Il buon olio d’oliva » |
| B6 | `venus-in-cancer` | « un codice che si dà per scontato tu sappia leggere » | missing « che »: « per scontato che tu sappia leggere » |
| B7 | `venus-in-leo` | « Il dono è il trasporto totale » (« trasporto » is rapture) | « la dedizione totale » |
| B8 | `venus-in-gemini` | « il suono che ha l’interesse » | « il suono che l’interesse ha » |
| B9 | `venus-in-virgo` | « applicato ancora più duramente a sé stessi » (subject is « questa posizione ») and « come incontra la persona » | « a sé stessa », « come si incontra con la persona » |
| B10 | `venus-in-scorpio` | « Alcune posizioni trattano » and « le clausole in piccolo » | « negoziano », « le clausole scritte in piccolo » |
| B11 | `jupiter-in-gemini` | « getta una rete così larga e dentro c’è sempre qualcosa » (person slipped from `tu` to third, no « se ») | « se getti una rete così larga, dentro c’è sempre qualcosa » |
| B12 | `jupiter-in-taurus` | « secondo stagione » | « stagione dopo stagione » |
| B13 | `jupiter-in-leo` | « perché è così che vorrebbe il mondo » (no verb) | « che fosse il mondo » |
| B14 | `jupiter-in-capricorn`, `jupiter-in-aquarius` | « Gli antichi testi », « qualche cosa popolare sia buona » | « I testi antichi », « qualcosa di popolare sia buono » |
| B15 | `saturn-in-aries` | « una retta da pagare » (reads as a straight line) | « una retta scolastica » |
| B16 | `saturn-in-capricorn` | « e quella fu la prima rata della retta » (remote past in a present-tense article) | « e questa è stata la prima rata della retta » |
| B17 | `jupiter-in-sagittarius` | title « la crescita nel suo segno » (vague) | « la crescita a casa propria » (the English is "in its home sign") |
| B18 | `saturn-in-sagittarius` | “fammi vedere” (curly double quotes) | « fammi vedere » |
| B19 | `jupiter-in-aries`, `jupiter-in-leo` | « se stessa » in three places, « sé stessa » elsewhere | « sé stessa » throughout, one form across the set |

### C. Guarantee, market and money vocabulary

The rule is zero crypto, market, betting and guarantee language. Nothing in the 36 files touches tokens, markets, trading or betting. Six places came close and were changed; the English twin keeps its own wording and is not touched here.

| # | File | Draft | Change |
|---|---|---|---|
| C1 | `venus-in-capricorn` | « con garanzie insolitamente lunghe » (English: "unusually long warranties") | « ma con una durata insolitamente lunga » |
| C2 | `jupiter-in-taurus` | « non una garanzia » in the FAQ on whether Jupiter in Taurus means money | « non una certezza » |
| C3 | `jupiter-in-libra` | « non una garanzia » in the FAQ on a good marriage | « non una certezza » |
| C4 | `saturn-in-taurus` | « Il comfort viene garantito a tutti gli altri » | « assicurato » |
| C5 | `jupiter-in-leo` | « Al massimo dell’inflazione » (the image is a balloon, the word is economics) | « del gonfiore » |
| C6 | `saturn-in-scorpio` | « verificata a ogni tranche » (financial jargon) | « controllata a ogni scadenza » |

Kept, deliberately: the everyday money images that the English twin also uses to describe a placement's territory and habits. Saturn in Taurus talks about savings and a paycheck; Venus in Pisces has money drifting toward beauty and toward a sad story; Saturn in Capricorn has a « mutuo » and a « premio di produzione »; several files say « conto », « retta », « rata », « fatturabile » or « revisione contabile » as metaphor. None is advice, timing, a forecast or a product, and each stays as the English. The Jupiter in Taurus FAQ asks whether the placement means money and answers « Prendila come la descrizione di un appetito, non come la promessa di un reddito », which is the disclaimer the house rules want. `venus-in-scorpio` keeps « la lealtà come moneta » in its description, the Italian of "loyalty as currency" in the English description; if the consumer-boundary scanner ever adds Italian terms, this is the line to look at first.

No file contains a forecast stated as fact, a "Reading confidence" claim, an under-13 or under-18 reference, a health prediction, or a link out of the consumer boundary. Jupiter in Virgo mentions health only as a system worth studying, and Saturn in Virgo mentions medicine as a field of craft; neither predicts anything.

## Read and left as is

These were checked and kept. A native editor may disagree on a few.

- **Registers and rhythm.** The drafts keep the English articles' one-sentence-at-a-time openings and the dry, calm tone of `src/lib/interpretations.ts`. Italian sentences run longer than the English; the long ones with a parenthesis in the middle read as the English does and were left.
- **Articulated sign names.** « Venere in Toro », « Giove in Gemelli », « Saturno in Pesci »: no article after « in », as astrologers write them. Body text uses « il Toro », « i Gemelli », « lo Scorpione », « i Pesci » with the article. Consistent across the 36.
- **« Ritorno di Saturno » and « ritorno di Giove »** as the technical term, with « 29, 58 e 87 anni », « 12, 24, 36, 48 e 60 anni » and the decimal comma.
- **« Margine di crescita »** for "the growth edge". It reads well, and « margine » carries both « room » and « edge ». Kept in all 36.
- **« Il conto da pagare »** and **« Il prezzo »** for "the bill" and "the cost" in the In love sections: idiomatic and meant as metaphor, left.
- **Impersonal and second person.** A handful of passages move from « questa posizione » to a direct « tu » (« Di’ di sì a un numero sufficiente di soglie »). The English does the same.
- **Venus in Virgo FAQ title** « è una posizione sfavorevole? » is the English "a bad placement?"; it is the question, not the verdict, and the answer (« Faticoso non vuol dire rotto ») gives the correct reading, so « sfavorevole » stays as a reader's word.
- **Saturn in Aquarius, FAQ 2** says « Entrambi i domicili restano in uso ». « signorie » would also do; « domicili » matches the term used across the set.

## What a native speaker should still check

1. **Jupiter in Taurus, Saturn in Taurus and Jupiter in Virgo.** The short money and health passages (« conto di risparmio », « finanziare una vita comoda », « il corpo come un sistema che vale la pena studiare »). They are descriptive, but a native reader will know whether any of it reads as advice.
2. **Idioms that translate an English image.** « va a bottega » (apprentices), « fa il turno di notte » (this inspector works nights), « con referenze » (with references), « la fa pagare a ettaro » (charges by the acre), « restare a piedi in più città » (stranded in more cities). All are natural Italian to this reviewer, but each carries a risk of sounding translated.
3. **« Il tenere a una persona sfuma nel tenerla con sé »** (Venus in Taurus, B2) replaced a phrase that did not work; a native editor may prefer a lighter sentence.
4. **« retta scolastica » and « retta »** for "tuition" as a recurring image (Saturn in Aries and Capricorn): the English uses it too; check it sounds right in a cold read.
5. **« Partner » in the « In amore » sections** (not « compagno/a »). It matches the English and avoids gender, and it is a choice a native editor may want to make differently.

## Internal links

156 links across the 36 files, no external ones. Every link keeps the English twin's target, with the Italian prefix:

| Target | Count | On `main` today |
|---|---|---|
| `/it/learn/planets/{venus,jupiter,saturn}/` | 72 | not yet: these are the Italian planet articles, wired by ZOD-506 (#1444) and written in PR #1175 |
| `/it/birth-chart/` | 24 | yes (`src/pages/it/birth-chart/`) |
| `/it/compatibility/` | 12 | yes |
| `/it/saturn-return/` | 12 | yes |
| `/it/{aries … pisces}/` | 36 | yes (`src/pages/it/[sign]/`) |

The English twin links the first term to `/learn/glossary/#venus` and the like, which has no Italian page; the drafts point it at the Italian planet article instead, which is right, and it is the 72 links above that need ZOD-506 to resolve. They are in draft files, so nothing links to them from a live page.

## Verification

Run locally on this branch (2026-12-14):

- `npm ci`: passed.
- `npm run build`: passed (all prebuild verifiers and bundle budgets).
- `npm run check`: passed.
- `node scripts/check-dist.mjs`: passed.
- `npm test`: 12,314 passed, 4 failed in 2 files, both unrelated to this change. The same 4 fail on a clean `origin/main` in the same container:
  - `tests/returns-worked-examples.test.ts` (3 tests) reads the git history for the preregistration commit, and this container's clone is shallow, so the commit is not in range.
  - `scripts/github-actions-trust-contract.test.mjs` (1 test) lists a copied folder with `find` and finds an extra `pr/src/environ` file that this sandbox creates.
  CI runs on a full clone and should not show them. The 36 files are `draft: true`, so no Italian route renders them yet.

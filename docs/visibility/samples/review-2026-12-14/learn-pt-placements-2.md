# Portuguese (Brazil) Learn placements, batch 2: Venus, Jupiter, Saturn: AI editorial review, 2026-12-14 (ZOD-524)

**Status: staged, not live. All 36 files carry `draft: true`. AI reviewed, not read by a native speaker.**

Reviewer: an AI review pass, reading as a demanding native Brazilian Portuguese astrology editor would: `você` register throughout, natural pt-BR phrasing, the astrology terms Brazilian astrologers use, no em or en dashes, nothing that reads as tokens, markets, crypto, betting, investment or guarantees, and internal links that resolve. It edited drafts that were written earlier. This is not a review by a native speaker, and the list under "What a native speaker should still check" is where one should start.

## What this batch is

The 36 Portuguese placement drafts for Venus, Jupiter and Saturn from `drafts/learn-i18n-pt` (PR #1176), moved into `src/content/learn-i18n/pt/placements/` with their file names kept:

| Planet | Files | English twin |
|---|---|---|
| Venus | 12: `venus-in-aries` to `venus-in-pisces` | `src/content/learn/placements/venus-in-*.mdx` |
| Jupiter | 12: `jupiter-in-aries` to `jupiter-in-pisces` | `src/content/learn/placements/jupiter-in-*.mdx` |
| Saturn | 12: `saturn-in-aries` to `saturn-in-pisces` | `src/content/learn/placements/saturn-in-*.mdx` |

Source: `origin/drafts/learn-i18n-pt`, folder `drafts/learn-i18n/pt/placements/`, which holds 120 placement drafts (Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto and others). Only the 36 Venus, Jupiter and Saturn files are in this job. The branch was fetched and read with `git show`; it was not checked out and not modified. The first commit of this job holds the 36 files exactly as drafted, with one line added to each (`draft: true`, which the drafts did not have). The second commit holds every edit below, so the review diff shows only the changes.

## What was read

Every one of the 36 files, in full (frontmatter, every FAQ answer, every section), beside its English twin: about 27,800 Portuguese words against 24,900 English. Nothing was sampled. The reading was done article by article in the order Venus, Jupiter, Saturn, Aries to Pisces in each, with the English open next to the Portuguese.

## Mechanical checks (all pass in the final state)

| Check | Result |
|---|---|
| Em and en dashes | 0 in 36 files |
| `tu`, `teu`, `tua`, `contigo`, `vós` | 0. The register is `você` throughout |
| Portugal spelling and vocabulary (`facto`, `actual`, `equipa`, `ecrã`, `a fazer` for `fazendo`, and similar) | 0 |
| `mercado`, `lastro`, `juros`, `taxa de câmbio`, `aposta`, `garantia` | 0 after the edits (see group A for the seven places that had one) |
| Token, crypto, NFT, investment, betting words | 0 |
| Titles at most 60 characters, descriptions at most 155 | all 36 (longest title 58, longest description 155) |
| FAQ count, `##` section count, internal link set against the English twin | identical in all 36 |
| Frontmatter | `kind: placement`, `locale: pt`, `planet` and `sign` match the file name and the English twin, `draft: true`: 36 of 36 |
| Internal links | 156 links. Every `/pt/{sign}/` is a real sign page on `main`. `/pt/birth-chart/`, `/pt/compatibility/` and `/pt/saturn-return/` are Portuguese pages on `main`. `/pt/learn/planets/{venus,jupiter,saturn}/` are the pages ZOD-506 (#1444) adds, so they resolve once this job is stacked on it. The only difference from the English link set is that the English first mention links the glossary (`/learn/glossary/#venus`) and the Portuguese links the planet page |
| Spacing | no trailing spaces, every file ends with a newline |
| Dates and counts repeated from the English twins | checked, see "Facts checked" |

## Findings and changes

About 62 changed passages in 28 of the 36 files. Eight needed no change: `venus-in-taurus`, `venus-in-libra`, `venus-in-aquarius`, `jupiter-in-cancer`, `jupiter-in-leo`, `jupiter-in-scorpio`, `jupiter-in-sagittarius` and `jupiter-in-aquarius`. The changes fall into five groups.

### A. Finance, market and guarantee words (fixed)

The rule is zero market or money language on consumer pages. These were the places where the draft reached for it, mostly by translating an English figure of speech too literally.

| # | Where | Draft | Problem | Change |
|---|---|---|---|---|
| A1 | `jupiter-in-libra` FAQ | « não uma garantia » | "guarantee" | « não uma promessa » |
| A2 | `jupiter-in-taurus` FAQ | « não uma garantia » (the FAQ already ends « não como uma promessa de renda ») | "guarantee" | « não um resultado certo » |
| A3 | `venus-in-cancer` FAQ | « menos garantia sob demanda » for the English "reassurance on demand" | Wrong sense as well: a guarantee is not a reassurance | « menos confirmação sob demanda » |
| A4 | `venus-in-capricorn` FAQ | « com garantias de duração incomum » ("unusually long warranties") | Product warranty language | « com uma durabilidade fora do comum » |
| A5 | `saturn-in-capricorn` | « o esforço rende juros devagar … os juros começam cedo » for "effort compounds slowly" | Interest | « o esforço se acumula devagar … o acúmulo começa cedo » |
| A6 | `venus-in-gemini` | « uma taxa de curiosidade » ("curiosity fee") | Fee image | « um pedágio pago à curiosidade » (keeps the joke) |
| A7 | `jupiter-in-aries` | « uma taxa maior de tentativas rendendo em silêncio » ("attempt rate compounding") | Rate and yield | « uma frequência maior de tentativas, acumulando efeito em silêncio » |
| A8 | `venus-in-scorpio` description and body | « lealdade como moeda » ("loyalty as currency"); « liberado para exatamente uma conta de cada vez » ("one account at a time") | Currency, bank account | « lealdade como valor maior »; « uma pessoa de cada vez » |
| A8b | `saturn-in-scorpio` description and body | « confiança em parcelas »; « concedida em parcelas » ("in installments") | Installment plans | « confiança dada aos poucos »; « concedida aos poucos » |
| A9 | `saturn-in-leo` | « a moeda é a atenção » ("the currency is attention") | Currency | « o pagamento é em atenção » |
| A10 | `jupiter-in-pisces` | « a generosidade que não faz contas » (description); « dê sem contabilizar » | Accounting | « a generosidade que não anota nada »; « dê sem anotar » |
| A11 | `saturn-in-aquarius` | « o fundo de bolsas de estudo » ("scholarship fund"); « indiferentes ao crédito » | A fund; "crédito" reads as financial credit rather than recognition | « o programa de bolsas de estudo »; « indiferentes ao reconhecimento » |
| A12 | `saturn-in-libra` | « um mau negócio visto por dentro » ("a bad bargain") | Business | « uma troca injusta vista por dentro » |
| A13 | `venus-in-aries` | « esperar a liquidação » ("the sale") | Clearance sale, a retail and finance word in Portuguese | « esperar a promoção » |
| A14 | `jupiter-in-capricorn` | « o que ao menos garante que ele aconteça » | Not the noun, but the same root; reworded so a search for `garant` finds nothing in the batch | « o que ao menos faz com que ele aconteça » |

Left on purpose: the Taurus FAQ « promessa de renda » (it is the disclaimer, matching the English "not a promise of income"), « dívida » used as an emotional image (5 articles), « preço » and « custo » as section labels where the English says "the price" and "the cost" (several Venus articles), and « seguro » as the adjective "safe" or "secure" (never insurance). These are figures about feeling, not about money, and the English twins use the same ones.

### B. Meaning errors and ambiguity (fixed)

| # | Where | Draft | Problem | Change |
|---|---|---|---|---|
| B1 | `venus-in-gemini` | « Ele conversa com todo mundo como se fosse a pessoa mais interessante da sala » | The English means it treats each person as the most interesting one in the room. The Portuguese reads as if the placement itself is the most interesting | « como se cada um fosse a pessoa mais interessante da sala » |
| B2 | `venus-in-leo` | « a reserva com um plano por trás » | « reserva » reads as reticence, not a table booking | « a reserva no restaurante com um plano por trás » |
| B3 | `venus-in-cancer` | « A corte, vinda deste posicionamento, é como entrar aos poucos no cuidado de alguém » | « a corte » is the royal court; courtship is « o cortejo ». The English also says being absorbed into someone's care, not entering it | « O cortejo, vindo deste posicionamento, é ser absorvido aos poucos pelo cuidado de alguém: primeiro alimentado, sempre lembrado, e alvo de uma preocupação … » |
| B4 | `venus-in-virgo` | « a receita renovada » for "the refilled prescription" | « receita » alone is a recipe | « a receita médica renovada » |
| B5 | `venus-in-virgo`, `saturn-in-virgo`, `jupiter-in-virgo`, `jupiter-in-capricorn` | « padrão » for "standard" | In Portuguese « padrão » is first a pattern or default, so « O preço é o padrão » reads as "the price is the default" | « O preço é a régua. Ela é aplicada … »; « exigências » where the English is "standards"; title of `saturn-in-virgo` becomes « a régua por trás da régua »; « o nível de exigência mantido » in Jupiter in Capricorn |
| B6 | `saturn-in-aries` FAQ | « ouvir de pessoas que nunca foram rápidas na vida que é preciso ir mais devagar » | Garden-path sentence, three clauses in a row | « ouvir que é preciso ir mais devagar de gente que nunca foi rápida na vida » |
| B7 | `saturn-in-aries` FAQ | « O nó mais fundo » | In an astrology text « nó » means the lunar nodes | « A dificuldade mais funda » |
| B8 | `saturn-in-taurus` | « Ninguém entrega a Saturno em Touro a sua sensação de segurança » | « a sua » reads as "your" | « a sensação de segurança » |
| B9 | `saturn-in-taurus` | « As primeiras rodadas costumam incluir … instabilidade » | « rodadas » is rounds of a game; the English "early rounds" means early years of life | « Os primeiros anos » |
| B10 | `saturn-in-capricorn` description | « … e a questão: para que serve o topo? » | Two colons and a question inside a meta description | « … e a pergunta sobre para que serve o topo. » |
| B11 | `saturn-in-leo` description | « criação com padrão rigoroso » for the English "held to a court standard" | « padrão » again, and vague | « trabalho medido por uma régua rígida » |
| B12 | `saturn-in-pisces` title | « compaixão com uma margem » for "with a shoreline" | « margem » also means profit margin and page margin; the body says « litoral » | « compaixão com um litoral » |
| B13 | `jupiter-in-aries` FAQ | « As lacunas no histórico vêm da resistência » ("endurance") | « resistência » reads as opposition or refusal | « da falta de fôlego » |
| B14 | `jupiter-in-gemini` | « nunca, nem uma vez, disse estar satisfeito » for "reported feeling full" | « satisfeito » is "pleased" | « avisou estar saciado » |
| B15 | `saturn-in-gemini` FAQ | « os explicadores que as pessoas de fato entendem » | « explicadores » is a coinage and the clause is hard to parse | « as pessoas cujas explicações todo mundo de fato entende » |
| B16 | `saturn-in-libra` FAQ | « um raro jeito para compromissos » | Unidiomatic | « uma rara habilidade para compromissos » |
| B17 | `saturn-in-scorpio` FAQ | « o tempo emocional alheio » for "other people's weather" | « tempo » is time or weather; here it reads as time | « o clima emocional alheio » |
| B18 | `venus-in-sagittarius` FAQ | « a resposta que vale levar em conta » for "worth acting on" | "Take into account" is weaker than the English | « a resposta que vale a pena seguir » |
| B19 | `venus-in-sagittarius` FAQ | « quase sempre no fim do outono » for "most often in the late fall" | « quase sempre » is "almost always", which is stronger than the English and not true across a retrograde year | « na maioria das vezes » |
| B20 | `venus-in-cancer` | « o humor acompanhado do outro lado da casa » | « acompanhado » reads as "accompanied" | « o humor percebido do outro lado da casa » |

### C. Portuguese grammar and idiom (fixed)

| # | Where | Draft | Change |
|---|---|---|---|
| C1 | `saturn-in-leo`, `saturn-in-pisces` | « até você vê-los trabalhar »; « até você vê-la afundar » (indicative after « até », which takes the subjunctive) | « até que você os veja trabalhar »; « até que você a veja afundar » |
| C2 | `saturn-in-cancer`, `saturn-in-aquarius` FAQ | « Por volta dos 27 aos 30 anos » (a range introduced by « por volta de ») | « Entre os 27 e os 30 anos » |
| C3 | `saturn-in-sagittarius` | straight quotation marks round « só acredito vendo », while every other quoted thought in the 36 files is in italics | `*só acredito vendo*` |
| C4 | `venus-in-aries` | « a língua nativa de Vênus » | « a língua materna de Vênus » |
| C5 | `venus-in-aries` | « partido tomado » in a list of chivalrous acts (« tomar partido » is the idiom, the participle alone reads clipped) | « lado escolhido » |
| C6 | `venus-in-gemini` | « pelo charme no ambiente » | « pelo charme que ele espalha pelo ambiente » |
| C7 | `venus-in-leo` | « A conta fica com essa Vênus, os aniversários são … » | « A conta é dela, os aniversários são … » |
| C8 | `venus-in-scorpio` | « O sinal é a intensidade seletiva » for "The tell is" | « O que entrega é a intensidade seletiva » |
| C9 | `venus-in-gemini` description | « e por que o tédio é a única coisa que ela não sabe esperar passar » | « e o tédio, único problema que ela não aguenta esperar passar » (shorter, same meaning) |
| C10 | `venus-in-cancer`, `venus-in-sagittarius`, `venus-in-pisces` | The section on what the placement costs began « A conta é … » / « A conta são … » ("the bill"). Read as a bill or invoice, and it breaks the label that the other Venus articles use | « O custo é … » / « O custo são … » |

### C2. Second pass after the independent review (same day)

| # | Where | Change |
|---|---|---|
| C11 | The H2 that follows the opening in 12 files (`Como se manifesta` in `jupiter-in-cancer`, `jupiter-in-taurus`, `saturn-in-aquarius`, `saturn-in-gemini`, `saturn-in-leo`, `saturn-in-sagittarius`, `venus-in-aquarius`, `venus-in-cancer`, `venus-in-gemini`, `venus-in-sagittarius`, `venus-in-taurus`; `Como ele aparece` in `saturn-in-taurus`) | All 36 now use `## Como aparece`, to match the sibling batch (#1459) |
| C12 | `venus-in-pisces` FAQ | « o único signo em que se diz que um planeta faz o melhor trabalho possível » is now « para cada planeta há um só signo em que se diz que ele faz o melhor trabalho possível », which says plainly that every planet has one such sign |

### D. Terminology made consistent

| # | Change | Places |
|---|---|---|
| D1 | The dignity words are standardised: « domicílio » (rulership), « exaltação » or « exaltado », « detrimento (ou exílio) », « queda ». Two articles said « exílio (ou detrimento) » while `jupiter-in-virgo` said « detrimento ». The first mention now gives « detrimento » with « exílio » as the alternative, as the English does | `venus-in-aries`, `venus-in-scorpio` |
| D2 | Kept as they were: « mapa astral » for "birth chart" (60 uses, 0 of « carta natal »), « retorno de Saturno » and « retorno de Júpiter » (the established terms), « sinastria », « casa » for the astrological house, « hemisfério norte » where a season is named (the drafts already adapt « midsummer » to « solstício de junho » and « in summer » to « no meio do ano », which is right for Brazil) | all 36 |

### E. Length limits (fixed)

Three descriptions went over 155 characters in the course of the edits above and were shortened in the same pass: `saturn-in-leo`, `saturn-in-capricorn` and `saturn-in-scorpio` now start « Saturno em … no mapa astral: » (without « O que significa »). `venus-in-scorpio` was cut from 156 to 154 by the A8 change.

## What a native speaker should still check

1. **« posicionamento » as the word for "placement".** It appears about 184 times in the 36 files. It is correct and consistent, but a Brazilian editor may want « posição » or « configuração » in a few places for rhythm. Not changed, because a swap in some articles and not others would break the consistency of the set.
2. **Pronouns after « posicionamento ».** The drafts use « este posicionamento » (masculine) and then refer back to the planet (« essa Vênus », « este Saturno »). It reads consistently to this reviewer, but a native editor should confirm no sentence has an « ele » or « ela » that points to the wrong noun.
3. **« exílio » versus « detrimento ».** Both are used in Brazil; the set now leads with « detrimento ». If the house style prefers « exílio », it is a find and replace in 4 files.
4. **Idiom density.** The drafts carry many English figures of speech into Portuguese. Where one clearly did not travel it was rewritten (groups A and B). A native ear may find more.
5. **« você » as a direct object** (« encanta você », « apoia você », « trata você »). It is correct and avoids the colloquial « te », which sits oddly in an editorial register. A native editor may prefer « te » in some of the shorter FAQ answers.

## Facts checked

The Portuguese repeats these from the English twins. They were recomputed with `astronomy-engine`, hourly, and all hold.

| Claim | In the article | Computed |
|---|---|---|
| Venus spent four months in Leo in 2023 | `venus-in-leo` FAQ | 5 June to 9 October 2023 |
| Venus spent four months in Gemini in 2020 | `venus-in-gemini` FAQ | 3 April to 7 August 2020 |
| A retrograde gave Aries two visits in 2025: February to late March, then late April to early June | `venus-in-aries` FAQ | 4 February to 27 March, 30 April to 6 June 2025 |
| Venus crossed Pisces twice in 2025 | `venus-in-pisces` FAQ | 3 January to 4 February, 27 March to 30 April 2025 |
| A retrograde stretched Capricorn to four months, November 2021 into March 2022 | `venus-in-capricorn` FAQ | 5 November 2021 to 6 March 2022 |
| Saturn takes 29.4 years, returns near 27 to 30, 58 and 87; Jupiter takes close to 12 years, returns near 12, 24, 36, 48 and 60 | all Saturn and Jupiter articles | holds |

## Observations on the English twins (not changed in this job)

- None of the 36 English twins contains a betting, market or investment image that needed an English change. The English « compounding » (`saturn-in-capricorn`, `jupiter-in-aries`) and "curiosity fee" (`venus-in-gemini`) are figures that the Portuguese now avoids; the English pages keep them.
- The English first mention of the planet links the glossary (`/learn/glossary/#venus`); the Portuguese links the planet page, because there is no Portuguese glossary. If a Portuguese glossary is added, those 36 first links should follow the English.

## Going live

These files stay `draft: true` so `main` builds without them until the Portuguese Learn routes of ZOD-506 (#1444) are in. To publish after that:

1. Remove `draft: true` from the 36 files.
2. Add the 36 paths (`/learn/placements/venus-in-aries/` and so on) to the `pt` list in `src/data/learn-translations.json`, which drives hreflang, the sitemap and the fallback exclusions.
3. Run `npm run build && npm run check && npm test` and `node scripts/check-dist.mjs`.
4. A native Brazilian Portuguese read of the list above, before the pages go out.

Nothing in this job changes the English pages, the Portuguese rising pages, `learn-translations.json`, any route, or any generated file.

## Build and test results (2026-12-14, node 22, on `origin/main` a8b0845ba)

| Command | Result |
|---|---|
| `npm ci` | passed |
| `npm run build` | passed (content schema accepted all 36 files; no Portuguese placement page is built while they are drafts) |
| `npm run check` | passed: 0 errors, 0 warnings |
| `node scripts/check-dist.mjs` | passed: 5825 HTML files, registry intact |
| `npm test` | 12,314 passed, 4 failed in 2 files. The same 4 fail on a clean checkout of `origin/main` here: 3 in `tests/returns-worked-examples.test.ts` (they read git history, and this container's clone is shallow) and 1 in `scripts/github-actions-trust-contract.test.mjs` (an extra `environ` file in this sandbox's copy). Not caused by this change, which only adds content files and this note. CI on the pull request is the real verdict |

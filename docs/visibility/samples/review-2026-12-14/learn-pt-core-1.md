# Portuguese core Learn articles, batch 1: AI review, 2026-12-14 (ZOD-507)

**Status: staged as drafts, AI reviewed, not live.** The 27 core Learn articles (10 planets, 12 houses, 5 aspects) moved from `drafts/learn-i18n/pt/` on `drafts/learn-i18n-pt` (PR #1176, left untouched) into `src/content/learn-i18n/pt/{planets,houses,aspects}/`. Each file carries `draft: true`, so `origin/main` builds and tests exactly as before and no page is published. Routes and the `learn-translations.json` listing belong to ZOD-506 (`claude/learn-i18n-routes-pt-fr-it`); publishing is the separate flip described at the end.

Reviewer: an AI review pass, reading as a demanding native Brazilian Portuguese astrology editor would (você register, natural pt-BR phrasing, accurate astrology terms). It did not write the translation. This is not a review by a native speaker, and the drafts folder's own README says no native speaker has read these yet.

## What was read

All 27 articles, every visible word (frontmatter title, description, role or theme, every FAQ question and answer, and the body), each beside its English twin in `src/content/learn/{planets,houses,aspects}/`, about 21,500 Portuguese words against 19,100 English. Links were checked against a full build. Every edit below was made at the source file; the originals are still on `origin/drafts/learn-i18n-pt`.

Overall verdict: **mostly natively written.** The draft is faithful, keeps the English structure, FAQ order and link targets, uses você throughout, spells in Brazilian Portuguese (leem, óptico, fato, equipe), and handles astrology terms correctly (sextil, quadratura, trígono, orbe, cúspide, signos inteiros, Placidus, Fundo do Céu, Meio do Céu, descendente, grande benéfico, maléfico menor, exaltado). It also made several good judgement calls that this review kept: "investor" became "mecenas" and "prospectus" became "proposta" on the Jupiter page, so no investment vocabulary appears; "hair trigger" became "pavio curto"; "makeover" became "banho de loja"; "granting it tenure" became "estabilidade". Five articles needed no change (Pluto, 4th house, 6th house, 8th house, sextile). The other 22 took 51 changed lines in total, almost all calques, ambiguity or a stiff phrase.

## Findings and changes

| # | Article | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | houses/twelfth | FAQ: "Esses posicionamentos costumam amadurecer muito depois que a pessoa começa a prestar atenção neles." | Reads as "long after the person starts paying attention". The English says they mature dramatically once the owner pays attention. A real meaning error | "amadurecer de forma notável assim que a pessoa começa a prestar atenção neles" |
| 2 | houses/twelfth | Title, description, FAQ and body use "autodestruição" for "self-undoing" (5 places) | Much heavier than the English, and it can read as self-harm on a page for general readers. The published Spanish page already says "autosabotaje" | "autossabotagem" in all five places (same length, so the title and description limits still hold) |
| 3 | planets/mars | "Essa é a arena em que você compete, saiba ou não mais alguém que existe uma disputa." | Garbled word order | "mesmo que ninguém mais saiba que existe uma disputa" |
| 4 | aspects/trine | "O trígono é a ladeira abaixo do mapa astral" | "Ladeira abaixo" means decline or ruin in Portuguese ("ir ladeira abaixo"); the English means effortless downhill flow | "O trígono é a descida do mapa astral" |
| 5 | houses/second | "A casa 2 dá nome ao seu lastro" | "Lastro" is also the backing of a currency or asset, a market word on a consumer page | "dá nome à sua âncora, seja qual for a forma que ela tome" |
| 6 | houses/second | "E há a questão da confiança, aquilo em que você se apoia" | "Confiança" reads as trust in people; the English means what you can rely on | "E há a questão do apoio: aquilo em que você se escora quando o chão se mexe" |
| 7 | houses/second, houses/third | "as compras do mercado funcionam como autocuidado"; "a ida ao mercado" | `scripts/check-consumer-boundary.mjs` flags "mercado" as market vocabulary (2 violations in the first `npm run check`); the repo's rule has no exception for supermarkets | "as compras da semana"; "a ida à farmácia" |
| 8 | planets/saturn | "os juros começam a render" | Interest is more openly financial than the English "compounding" | "o esforço acumulado começa a render" |
| 9 | planets/mars | "numa taxa de câmbio de mais ou menos um para um" | Currency language; the English has "exchange rate" but the Portuguese phrase is more literal about money | "mais ou menos na base de um para um" |
| 10 | planets/jupiter | Title and FAQ: "vontade de mais" | Can be misread as "vontade demais" (too much will); the English is "appetite for more" | "apetite por mais" in both (title is now 60 characters, at the limit) |
| 11 | planets/uranus | "os pais de ninguém entendem" | Calque of "nobody else's parents understand" | "que pai nenhum entende" |
| 12 | planets/uranus | "descontínuas, não deriva, mas salto" | Telegraphic, hard to parse | "descontínuas: não uma deriva, mas um salto" |
| 13 | planets/uranus, planets/neptune | "Faça o seu mapa" | The other seven calls to action say "Calcule o seu mapa" | "Calcule o seu mapa" (all nine now match) |
| 14 | planets/neptune | "…do zodíaco, que tradicionalmente era território de Júpiter" | The clause can attach to the zodiac instead of Pisces | "…do zodíaco, tradicionalmente território de Júpiter" |
| 15 | planets/neptune | "o sabor particular das suas decepções" | "suas" reads as the reader's disappointments; the English means the era's | "das decepções dela" |
| 16 | planets/neptune | "você estava onde agora?" | Calque of "where did you just go?" | "onde você foi parar agora?" |
| 17 | houses/eleventh | "a casa 11 é *para que* você quer o título" | Ungrammatical in Portuguese | "a casa 11 é o *porquê* do título" |
| 18 | houses/eleventh | "mais próximo de um juramento do que de um conhecimento" | "Conhecimento" means knowledge, not acquaintanceship | "de uma relação de conhecidos" |
| 19 | houses/eleventh | "a rede ampla e curiosa" | The English "odd" is "inusitada"; "curiosa" means inquisitive | "ampla e inusitada" |
| 20 | houses/tenth | "o outro genitor" / "o genitor que definiu o lar" | "Genitor" is legal register and stiff for this site's voice | "o outro dos seus pais"; "quem definiu o lar" |
| 21 | houses/third | "Os irmãos vêm primeiro…, e com eles as irmãs" | "Irmãos" already covers sisters, so it reads as redundant | "Os irmãos e as irmãs vêm primeiro…, junto com os primos…" |
| 22 | houses/third | "deixa um recado de voz" | Not how Brazilians say it | "manda um áudio" |
| 23 | houses/fifth | "passatempos que ganham padrões" | "Padrões" is patterns; the English is "acquire standards" | "ganham critérios próprios" |
| 24 | houses/fifth | "sendo o pai, a mãe (ou a tia…)" | Missing "ou" | "o pai ou a mãe" |
| 25 | houses/first | "A casa 1 de cada uma é diferente." | Flat; the English is "Their first houses disagree." | "As primeiras casas delas discordam." |
| 26 | houses/seventh | "O sentido está justamente nessa oposição." | "Justamente" twice in neighbouring sentences | "O ponto está nessa oposição." |
| 27 | houses/ninth | "dependem do horário de nascimento" | Every other article says "hora de nascimento" | "da hora de nascimento" |
| 28 | planets/sun | "um doze avos da resolução" | Calque of "one-twelfth of the resolution" | "enxerga só um doze avos do quadro" |
| 29 | planets/moon | "um centro macio bem defendido" | Calque of "soft center" | "um núcleo sensível bem protegido" |
| 30 | planets/moon | "Quem já viu você… conheceu a sua Lua." | Past tense; the English is present | "conhece a sua Lua" |
| 31 | planets/moon | "Lua nova", "Lua cheia" (3 places) | The opposition article writes "lua cheia" lower case; the phase takes lower case in Portuguese | "lua nova", "lua cheia" |
| 32 | planets/mercury | "cada trem perdido" | Trains are not the everyday Brazilian image | "cada ônibus perdido" |
| 33 | planets/mercury | "calculadas de estação a estação" | "Station to station" meant stationary point to stationary point; "estação" reads as seasons, which this page also discusses | "de um ponto estacionário ao seguinte" |
| 34 | planets/venus | "as coisas que valem ser guardadas" | Ungrammatical | "que valem a pena guardar" |
| 35 | planets/venus | "essas retrogradações se repetem … o padrão inteiro se repete" | Same verb twice in one sentence | "essas retrogradações ocorrem em cinco pontos…" |
| 36 | aspects/conjunction | "de onde vê-los funcionar" | Stiff | "de onde observá-los funcionar" |
| 37 | aspects/opposition | "uma polaridade vivida através dos outros" | "Através de" for "through" is the calque the earlier review also flagged | "vivida por meio de outras pessoas" |
| 38 | aspects/square | "ele passa a ser *aproveitado*" | Weak for "harnessed" | "*canalizado*" |
| 39 | aspects/trine | "mas todo mundo não faz isso?" | Stilted for "doesn't everyone?" | "mas não é assim com todo mundo?" |
| 40 | aspects/opposition (description) | "a 180° na roda", which after finding 37 made the description 158 characters | Over the 155 limit the localized schema applies once aspects are wired; the independent review caught it | "a 180°" (150 characters) |

The edited paragraphs were not re-wrapped, so a few lines are longer than the 72-column wrap of the surrounding text. Markdown renders them the same.

## Checks run

- **Dashes:** zero em dashes and zero en dashes in the 27 files (grep for both characters).
- **Token, market, crypto, betting, investment, guarantee wording:** the repo's own scanner (`scripts/check-consumer-boundary.mjs`, covers `src/content`) is clear on 2,937 files after its first run found two (finding 7). A wider grep also finds none. What remains is figurative or a plain life-area label, as in English: the second and eighth houses name money, debts and taxes as life areas; Venus, Saturn and Neptune use "livro-caixa", "auditoria" and "fatura" as metaphors, as the English does ("ledger", "audit", "invoice"). The fifth house says "aposta uns trocados" and "aposta de baixo risco" about recreational play, as the English does ("bets a modest five dollars", "the low-stakes gamble"); neither is a tip or a claim. Nothing promises an outcome.
- **Product rules:** the sixth house's "A casa 6 prevê doenças?" still answers no and sends the reader to a doctor, as required. Nothing is framed as romance for anyone under 18. No birth details are placed in links.
- **Frontmatter:** titles 44 to 60 characters (limit 60), descriptions 136 to 155 for planets and houses (limit 155) and 147 to 155 for aspects (limit 155, the localized schema limit once aspects are wired), every article has at least three FAQ answers. The planet and house files validate against `learnTopicsLocalized` (the build syncs them). The aspect files match the English aspect schema (`kind`, `aspect`, `angle`, `theme`) but `learnTopicsLocalized`'s glob does not load `aspects/` on `origin/main`.
- **Links:** all 44 distinct internal links resolve in the built site. The sign pages, birth chart, rising sign, moon sign, moon phase, saturn return and Mercury retrograde pages exist in Portuguese. The `/pt/learn/...` targets are today the "Esta página ainda não foi traduzida" fallback pages from `src/pages/pt/[...slug].astro`; they become real articles when these files go live.
- **Terminology kept deliberately:** "em desvantagem" for the English "at a disadvantage" (the classical terms are exílio/detrimento and queda, but the English chooses the plain wording and the Portuguese mirrors it); house articles say "casa 7" while planet articles say "sétima casa" in running text, and both read naturally.

## Gates

Run on base `ea4db51b8` (origin/main, Daily sky 2026-12-14) with the 27 files in place:

- `npm ci` and `npm run build`: pass. The 27 drafts produce no page; `/pt/learn/...` stays on the existing fallback.
- `npm run check`: pass (after fixing the two "mercado" hits, finding 7).
- `node scripts/check-dist.mjs`: OK, 5,825 HTML files.
- `npm test`: 12,312 passed, 4 failed in two files, none related to this change. `tests/returns-worked-examples.test.ts` (3 tests) needs git history this shallow checkout does not have ("the preregistration commit is in no range of this history"). `scripts/github-actions-trust-contract.test.mjs` (1 test) sees an extra `pr/src/environ` entry in this sandbox. Both fail the same way with the 27 files moved aside, which is the tree of `origin/main`; they need a rerun on CI, where the history and the environment are complete.

## For Dias, not changed here

1. **English claim, both languages:** the Mercury article says it is "the only planet with two modern rulerships". Venus rules Taurus and Libra, so this is not right. The Portuguese is faithful to it. Correcting it is accuracy-claim wording, so it needs a yes, and it should change in English and Portuguese together.
2. **Dates:** `published` and `updated` stay as drafted (2026-11-15). They will print as `dateModified` once live, so set them on the day each batch is published.
3. **Native read:** the strict rule needs a native speaker's read before these go live, per the drafts README. This note is an AI review only.

## Publishing later (the one-line flip)

1. Land ZOD-506 first: the Portuguese Learn routes, the `aspects/` glob and `kind: 'aspect'` in the `learnTopicsLocalized` schema, and the `pt` list in `src/data/learn-translations.json`.
2. Delete the line `draft: true` from each of the 27 files (it sits directly under `updated:`), or set it to `false`.
3. List the 27 paths under `pt` in `src/data/learn-translations.json` and rebuild. The Spanish routes refuse to build when a published file is not listed, or the reverse; expect the Portuguese routes to do the same.

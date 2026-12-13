# Portuguese tomorrow, love, career and 2027 horoscopes: AI review, 2026-12-04 (ZOD-448)

**Status: released on 2026-12-13 (ZOD-448 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-tomorrow`, `horoscope-love`, `horoscope-career` and `horoscope-2027` for `pt` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-04). The release waited from 4 to 13 December, so the pages were built again on the edition of 13 December 2026 and read again before it (below). Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (Brazilian Portuguese, você). It did not write the copy. This is not a review by a native speaker.

## What was read

The forty-eight Portuguese pages of the four families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt npm run build`) on the edition of 4 December 2026, each beside its English twin: `/pt/horoscopes/{sign}/tomorrow/` (5 December 2026), `/pt/horoscopes/{sign}/love/` and `/pt/horoscopes/{sign}/career/` (4 December 2026) and `/pt/horoscopes/{sign}/2027/`. Title, description, kicker, headings, body, the reading confidence line, the sky list, the method line, the link labels, the FAQ and the structured data.

As for Spanish, every sentence the writers (`src/lib/locale-expansion/horoscope/pt.ts`) can print was rendered: each body in every sign and house, direct and retrograde, in every passage of the tomorrow, love and career pages; every event kind on those pages; and forty synthetic years per sign with every kind of event in every month, for the 2027 writer. Reduced to templates (sign, planet, house theme, article and contraction as slots), 217 distinct templates were read, every one with each of the twelve house themes behind it, so that each contraction ("no", "na", "nos", "nas", "ao", "à", "pelo", "pelas") could be checked against the gender and number of the item it joins.

## Computed facts checked against the English twin

The same script as for Spanish compared every date and UTC time on each page with the English twin: every day the English reading names is on the Portuguese page, and every UTC time the English page prints is in the Portuguese sky list. Dates use "1º" for the first of the month ("1º de abril"), and the sky list prints "10 de janeiro de 2027, 12:59 UTC". No degree or decimal is printed on these pages.

| Fact | English | Portuguese | Match |
|---|---|---|---|
| Tomorrow | 5 December 2026, Moon in Scorpio | "Amanhã a Lua passa por Escorpião, na sua oitava casa" (Aries) | yes |
| Planets tomorrow | Mercury, Venus in Scorpio; Mars in Virgo; Saturn retrograde in Aries | "Saturno segue retrógrado em Áries" | yes |
| Love and career, 4 December | Venus in Scorpio, Moon in Libra; Mercury, Mars or Saturn; Sun in Sagittarius | the same bodies, signs and houses | yes |
| 2027 | Mars retrograde in Virgo 10 Jan (12:59 UTC); five eclipses (6 Feb, 20 Feb, 18 Jul, 2 Aug, 17 Aug); Jupiter into Virgo 26 Jul (04:49); Saturn direct in Aries 24 Dec (02:46) | the same days, signs and minutes; "1º de abril" for Mars direct in Leo | yes |

## Findings and changes

Seven findings, fixed at the source.

| # | Text as built | Problem | Change |
|---|---|---|---|
| 1 | 2027, "Amor, amizade e acordos claros": "Em 6 de fevereiro, acontece um eclipse solar em Aquário." again, word for word from "De janeiro a março" | Every themed section repeated the quarters' dated sentences | The themed sections name their dates once: "As datas que contam aqui são 6 de fevereiro (eclipse solar em Aquário) e 1º de abril (Marte retoma o movimento direto em Leão)." |
| 2 | Tomorrow, Aries: "Com a Lua em Escorpião e Mercúrio em Escorpião, o dia termina no dinheiro compartilhado, nas dívidas e na confiança íntima." | The sign twice, and "o dia termina no dinheiro" says the day ends inside the money | "Com a Lua e Mercúrio em Escorpião, o centro do dia continua sendo o dinheiro compartilhado, as dívidas e a confiança íntima." |
| 3 | Tomorrow, two houses: "o dia termina entre dois assuntos: de um lado, …; do outro, …" | The day does not end between two subjects; it is split | "o dia se divide entre dois assuntos: de um lado, …; do outro, …" |
| 4 | Career, Cancer: "O trabalho também olha para o trabalho do dia a dia, os hábitos e as suas rotinas." | "O trabalho … o trabalho do dia a dia" in the sixth house | "Na vida profissional, também entram em jogo o trabalho do dia a dia, os hábitos e as suas rotinas." (every theme is a plural list, so "entram" agrees). A first fix read "No trabalho, também entram em jogo …", which the independent review caught opening the same way as the first passage's "No trabalho, Câncer rende …"; the frame no longer names work |
| 5 | Love, Aries: "… os relacionamentos e os acordos de igual para igual. A relação pede trato de igual para igual; escute antes de responder." | "de igual para igual" twice in two sentences | "Na relação, escutar antes de responder vale mais do que ter razão." |
| 6 | 2027 opening, Leo: "Vale olhar de novo para os seus recursos, o que você valoriza e o que traz estabilidade e corrigir o que for preciso." | The theme ends in "e …", so "… estabilidade e corrigir" reads as one more item of the list | "Vale olhar de novo para os seus recursos, o que você valoriza e o que traz estabilidade; corrija o que for preciso." The same wording can appear on the weekly and monthly pages (released); none of the current editions uses it, so no live page changes today |
| 7 | 2027 FAQ: "Quando ele é atualizado? É recalculado todos os dias …" | On a year page the reader asks what the page covers | "Que período ele cobre? Cobre todo o ano de 2027, de 1º de janeiro a 31 de dezembro, com as datas em UTC." |

Also in the three dates of the year: "(acontece um eclipse solar em Aquário)" is now "(eclipse solar em Aquário)", as a noun inside the parentheses.

After the independent review of the pull request (head aee63623):

- 2027, "Trabalho, dinheiro e uma autoridade que se sustenta": the lead "No trabalho e no dinheiro, meça …" was followed by the sign's line, which for five signs also opens "No trabalho, …". The lead now reads "Para o trabalho e o dinheiro, meça a sua capacidade, os prazos e o que você entrega, não só a vontade."
- Love, Virgo: "gesto" three times on one page ("qualquer gesto grandioso", "gestos pequenos e precisos", "um gesto, uma ajuda"). The house lines now read "Uma conversa simples vale mais que qualquer declaração grandiosa." and "O carinho aparece no que é concreto: uma ajuda, um favor, um tempo dedicado."
- `no-repeats.test.ts` compares a sentence's first three words without punctuation, and on the Spanish and Portuguese career pages no two sentences may open with the same phrase before a comma. Both checks fail on the earlier wording.

Agreement and contractions ("na sua oitava casa", "Vênus segue retrógrada", "Vênus fica retrógrada", "faz oposição ao Sol", "à 01:…" against "às …"), "você" throughout, "1º" for the first of the month, no dashes and no leftover English: right. The year page already kept a memory of the meanings it had given, so no meaning repeats; the repeats were the dated sentences of the themed sections (finding 1). No money advice, betting, health or guarantee wording; the love copy speaks to an adult about "a outra pessoa" or "vocês" and never addresses a child. Every one of the forty-eight pages carries "Confiança da leitura 40%" once, with the approved note "o quanto são detalhados" unchanged.

## Read again on the edition of 13 December 2026

As for Spanish, the forty-eight Portuguese pages were built again on main 3e11e862 with this branch, on the edition of 13 December 2026 (tomorrow is 14 December), and read again: two full pages of each family in the built HTML (Libra and Leo tomorrow, Virgo and Taurus love, Aries and Scorpio career, Leo and Capricorn 2027) and every passage of all twelve signs as the writers print them for this edition. The 4 December fixes are in the built text ("segue retrógrado", "Amanhã" on the first position only, "Na vida profissional, também entram em jogo", the themed sections' dates in one sentence, "Para o trabalho e o dinheiro", "Uma conversa simples vale mais que qualquer declaração grandiosa."). No dash, no leftover English, and "Confiança da leitura 40%" once on each of the forty-eight pages.

| # | Seen | Problem | Fix |
|---|---|---|---|
| 1 | Tomorrow, Libra: "Isso traz para o primeiro plano o prazer, o romance e o que você cria por gosto. Separe um tempo para algo que você faça só por gosto, sem pensar no resultado." | The fifth house's first step said its own theme's "por gosto" again | "Separe um tempo para algo que você faça só porque quer, sem pensar no resultado." |
| 2 | Second house: "Pense no que você valoriza de verdade e deixe isso guiar a próxima escolha." and "Repare no que traz estabilidade ao seu dia e proteja isso primeiro." after "… o que você valoriza e o que traz estabilidade" | Both lines echoed their own theme | "Deixe que as suas prioridades, e não a pressa, guiem a próxima escolha." and "Repare no que mantém o seu dia de pé e proteja isso primeiro." |
| 3 | Career, Scorpio: "Organize processos e prazos; a constância rende mais que o esforço pontual. No trabalho, Escorpião rende quando pode investigar a fundo." | "rende" twice in a row, as the Spanish Cancer page had on 4 December; the fourth house's second line ("trabalho levado para lá rende menos") could meet the sign's "rende" too | "a constância conta mais que o esforço pontual" and "levar trabalho para lá custa mais do que parece" |
| 4 | 2027, all twelve pages: the first and the last quarter opened with the same frame | Three opening frames for four quarters | A fourth: "Nestes três meses, o destaque vai para …" |
| 5 | 2027, Leo, "De janeiro a março": "O foco destes meses está nos seus recursos, no que você valoriza e no que traz estabilidade. … Hora de revisar os seus recursos, o que você valoriza e o que traz estabilidade … Traz uma mudança de rumo nos seus recursos, no que você valoriza e no que traz estabilidade …" | A quarter could name one house theme three times, and the opening's first date was explained again in the first quarter | A quarter names each house theme once (its opening names its own) and an event is explained once on the page; a later date in a house the quarter has named stands with its date alone |
| 6 | Love, a day when Venus and the Moon are in one sign (all twelve signs ended alike on five of the days the test samples in 2026 to 2030, on "Não é preciso resolver tudo hoje; basta não esconder.") | The same cause as in Spanish: sign plus the Moon's house is one number for every sign | The closers turn with the sign and the day of the month |
| 7 | Love: "Não é preciso resolver tudo hoje; basta não esconder." and "Repare se a resposta da outra pessoa deixa o espaço de vocês mais leve." | "esconder" had no object, and the second line was a calque | "Não é preciso resolver tudo hoje; basta não calar o que você sente." and "Ouça a resposta da outra pessoa antes de tirar conclusões." |
| 8 | 2027, Capricorn, "De julho a setembro": "Em 9 de julho, Netuno fica retrógrado em Áries. Em 18 de julho, …" | With fix 5 a date with no meaning after it said nothing of which part of life it touches | Such a date now says where it falls, in a few words and in forms that turn on the page: "…, no campo das amizades e dos grupos", "…, de novo no campo do lar e da família", "…, nesse mesmo campo". The house is the event's own, as in the meanings. |
| 9 | 2027, all twelve pages ended on "Em cada uma, anote o que mudou e o que você quer manter." | The same last sentence for every sign | A question for each sign after it: "E uma pergunta pensada para Capricórnio: que compromisso você aceitou e qual poderia ter recusado?" |

Fixes 6 to 9 came from the same second reading as the Spanish fixes 7 to 10 (ZOD-492). The 2027 FAQ already said which period the page covers: the built Leo page answers "Que período ele cobre?" with "Cobre todo o ano de 2027, de 1º de janeiro a 31 de dezembro, com as datas em UTC."

The tests are the Spanish ones: `no-repeats.test.ts` fails on each of these before the fix, and its check of last sentences and dated sentences runs for both languages (in Portuguese, before fixes 6 and 9, ten pages ended alike for all twelve signs, and 985 dated sentences said nothing of where they fall). Fixes 1 and 2 can change released pages too (the weekly and monthly pages close with the same lines): on this edition fix 1 changes the weekly pages of Cancer, Virgo and Libra and the monthly page of Leo. Those pages change with this release anyway and take a new sitemap date, 2026-12-13. Fixes 6 to 9 change only pages this release adds.

## Found and not changed

- As in Spanish, a 2027 quarter can list several dates with no meaning once the page has used every wording of that event kind; the dates are right and no meaning repeats, and since fix 8 each such date says where it falls.
- The tomorrow page's second position sentence carries no "amanhã" ("Mercúrio está em Escorpião, na sua oitava casa."); the page, its title and its kicker are about tomorrow, and the Spanish now does the same.
- The tomorrow page's closing still names both house themes again ("o dia se divide entre dois assuntos: de um lado, …; do outro, …"), as written on 4 December. The English dated readings name each house theme once since 2026-12-10 (`HOUSE_THEME_ONCE_FROM`); the Portuguese writer does not yet.
- A career page says "… está em Sagitário, na sua nona casa" twice when Mercury and the Sun share a sign (Aries, 13 December); "também" on the second would read better.
- With fix 5 a year quarter lists more dates with no meaning; each date is right, stands in the sky list with its time and, since fix 8, says where it falls.

## What an AI review cannot catch

Tone and what a reader in São Paulo or Recife would find stiff are beyond an AI review; grammar, agreement, contractions and every number are not. Templated copy repeats across days for one sign; the first reader report of odd wording should be fixed at the source.

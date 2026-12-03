# Portuguese (Brazil): AI review of the first release batch, 2026-12-01 (ZOD-390)

Reviewer: an AI review pass, reading as a demanding native editor of Brazilian Portuguese would. It did not write the copy. This is not a review by a native speaker.

**Release status.** Of the two pages read here, only `/pt/full-moon/2026-12-24/` is released in this batch. `/pt/learn/zodiac-dates/` was reviewed and fixed with it, and stays held until the AI tools' list of translated pages (`src/ai-tools/local-pages.json`) can be regenerated after the connector freeze.

## What was read

Two pages, every visible word, taken from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt,fr,it`): title, description, headings, body, table, FAQ, structured data, link labels and the navigation and footer around them. Each was read beside its English twin.

- `/pt/learn/zodiac-dates/` beside `/learn/zodiac-dates/`
- `/pt/full-moon/2026-12-24/` beside `/full-moon/2026-12-24/`

`/pt/today/` is already published and is not in this batch.

## Computed facts checked against the English twin

| Fact | English | Portuguese | Match |
|---|---|---|---|
| Full Moon instant | 01:28 UTC, 24 December 2026 | 01:28 UTC, 24 de dezembro de 2026 | yes |
| Full Moon position | 2°13′ Cancer | 2°13′ de Câncer | yes |
| Previous and next full Moon | 24 Nov 2026, 22 Jan 2027 | 24 de novembro de 2026, 22 de janeiro de 2027 | yes |
| Local times in the FAQ | | Brasília 22:28 on 23 December (UTC−3); mainland Portugal 01:28 (UTC in winter) | yes, checked by hand |
| 24 Sun ingresses, 2026 and 2027 | table | table | all 24 dates and times identical |
| Aries 2026 in the new FAQ answer | 2026-03-20 14:45 UTC | 20 de março de 2026, 14:45 UTC; Brasília 11:45, Portugal 14:45 | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | "porque o ano não tem um número exato de dias" | The point is a whole number of days | "um número inteiro de dias" (`zodiac-dates/pt.ts`) |
| 2 | "o ano do calendário e o ano solar não batem ao minuto" | European construction; reads oddly in Brazil | "não coincidem minuto a minuto" |
| 3 | "num momento diferente", "numa tabela", "num signo ou no outro", "numa hora diferente, e às vezes num dia diferente", "nasci numa cúspide", "O seu Sol está num signo só", "com as suas datas" | Contractions and the article before the possessive lean European; written Brazilian Portuguese prefers "em um", "em uma" and the bare possessive | "em um momento diferente", "em uma tabela", "em um signo ou no outro", "em uma hora diferente, e às vezes em um dia diferente", "nasci em uma cúspide", "Seu Sol está em um signo só", "com suas datas" |
| 4 | FAQ "Quando começa Áries em 2026?" answered with how to convert UTC, not the date | The answer does not answer the question | "O Sol entra em Áries em 20 de março de 2026, às 14:45 UTC. No horário de Brasília, são 11:45; em Portugal continental, 14:45." from the same data as the table (`zodiac-dates/pt.ts`, `zodiac-dates/aries.ts`) |
| 5 | "Contada a partir do seu signo solar (...), esta Lua cai numa área diferente" | Dangling participle, a calque of "Counted from"; "numa" as above | "Contando a partir do seu signo solar (...), esta Lua cai em uma área diferente" (`lunation/pt.ts`) |
| 6 | "Preciso do meu mapa astral para ler?" | "ler" with no object reads as "to read at all" | "Preciso do meu mapa astral para interpretar esta Lua?" |
| 7 | House 2 note "o que dá estabilidade a você" | Clumsy object placement | "o que traz estabilidade" (`horoscope/pt.ts`, shared by the horoscope pages) |

Register (você), the 1º for the first of the month and "à 01:28" are right. No dashes, no leftover English in the copy, nothing about money advice, betting, health or guarantees, nothing romantic about minors. The Moon page carries "Confiança da leitura 40%".

## Found and not changed

- The reading confidence note says "O número diz o quanto são específicos os dados da leitura". The word order is stiff; "indica quão detalhados são" would be smoother. Left as it is: how the confidence label is explained is disclaimer wording, which needs Dias's yes, and the same wording is live on the Portuguese year pages.
- The navigation description of Astrofolio (`src/components/SiteNav.astro`) contains an em dash. Owner-approved navigation copy outside this job's files, already live.
- The localized zodiac dates table shows only the modern ruler, where the English shows modern and classical (`LocalizedZodiacDates.astro`, outside this job's files).
- The Moon page is shorter than the English (no supermoon note, Cold Moon name or distances); nothing it says contradicts it. Its structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, or what a reader in São Paulo would find odd. The first reader report of odd wording should be fixed at the source.

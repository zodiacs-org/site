# Spanish: AI review of the first release batch, 2026-12-01 (ZOD-390)

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the copy. This is not a review by a native speaker.

**Release status.** Of the two pages read here, only `/es/full-moon/2026-12-24/` is released in this batch. `/es/learn/zodiac-dates/` was reviewed and fixed with it, and stays held until the AI tools' list of translated pages (`src/ai-tools/local-pages.json`) can be regenerated after the connector freeze.

## What was read

Two pages, every visible word, taken from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt,fr,it`): title, description, headings, body, table, FAQ, structured data, link labels and the navigation and footer around them. Each was read beside its English twin.

- `/es/learn/zodiac-dates/` beside `/learn/zodiac-dates/`
- `/es/full-moon/2026-12-24/` beside `/full-moon/2026-12-24/`

`/es/today/` is already published and is not in this batch.

## Computed facts checked against the English twin

| Fact | English | Spanish | Match |
|---|---|---|---|
| Full Moon instant | 01:28 UTC, 24 December 2026 | 01:28 UTC, 24 de diciembre de 2026 | yes |
| Full Moon position | 2°13′ Cancer | 2°13′ de Cáncer | yes |
| Previous and next full Moon | 24 Nov 2026, 22 Jan 2027 | 24 de noviembre de 2026, 22 de enero de 2027 | yes |
| Local times in the FAQ | | Madrid 02:28 (UTC+1 in December); Mexico City 19:28 on 23 December (UTC−6) | yes, checked by hand |
| 24 Sun ingresses, 2026 and 2027 | table | table | all 24 dates and times identical |
| Aries 2026 in the new FAQ answer | 2026-03-20 14:45 UTC | 20 de marzo de 2026, 14:45 UTC; Madrid 15:45, Mexico City 08:45 | yes (Spain moves to summer time on 29 March) |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | "porque un año no tiene un número exacto de días" | The point is that the year is not a whole number of days; "exacto" says something else | "porque un año no dura un número entero de días" (`zodiac-dates/es.ts`) |
| 2 | FAQ "¿Cuándo empieza Aries en 2026?" answered "La tabla da el minuto exacto en UTC. Para tu hora local, suma o resta la diferencia de tu zona horaria." | The answer does not answer the question | The answer now gives the date and time from the same data as the table, with peninsular Spain and Mexico City: "El Sol entra en Aries el 20 de marzo de 2026, a las 14:45 UTC. En la España peninsular son las 15:45; en Ciudad de México, las 08:45." (`zodiac-dates/es.ts`, `zodiac-dates/aries.ts`) |
| 3 | Column "Entrada del Sol 2026" | Missing preposition | "Entrada del Sol en 2026" |
| 4 | "Contada desde tu signo solar (...), esta Luna cae en una zona distinta para cada signo." | Dangling participle, a calque of "Counted from"; "zona" where the notes say "casa" | "Si se cuenta desde tu signo solar (...), esta Luna cae en una casa distinta para cada signo." (`lunation/es.ts`) |

Grammar, agreement, register (tú) and the "a la 01:28" form are right. No dashes, no leftover English in the copy, nothing about money advice, betting, health or guarantees, nothing romantic about minors. The Moon page carries "Confianza de lectura 40%".

## Found and not changed

- The reading confidence note says "La cifra dice cuán específicos son los datos de la lectura". "Indica" would read more naturally. Left as it is: how the confidence label is explained is disclaimer wording, which needs Dias's yes, and the same wording is already live on the Spanish year pages.
- The navigation description of Astrofolio (`src/components/SiteNav.astro`, line 33) contains an em dash before "en inglés". It is owner-approved navigation copy outside this job's files, already live on every Spanish page.
- The localized zodiac dates table shows only the modern ruler (Plutón for Escorpio, Urano for Acuario, Neptuno for Piscis); the English shows modern and classical. Not wrong, but less. The table is drawn by `LocalizedZodiacDates.astro`, outside this job's files.
- The Spanish full Moon page does not carry the English page's supermoon note, the Cold Moon name or the distances. It is shorter by design, and nothing it says contradicts the English.
- The Moon page's structured data says `dateModified` 2026-10-16, while the English page says 2026-11-23. Not copy; noted for whoever owns the component.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, register drift between Spain and Latin America, or what a reader in Madrid or Mexico City would find odd. The first reader report of odd wording should be fixed at the source.

# Italian: AI review of the first release batch, 2026-12-01 (ZOD-390)

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the copy. This is not a review by a native speaker.

**Release status.** All three pages read here are released. `/it/full-moon/2026-12-24/` was released on 2026-12-03 in the first batch (#1324, ZOD-390). `/it/learn/zodiac-dates/` and `/it/today/` were reviewed and fixed with it and released on 2026-12-03 in the second batch (ZOD-418).

## What was read

Three pages, every visible word, taken from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt,fr,it`): title, description, headings, body, tables, FAQ, the twelve daily sign notes, structured data, link labels and the navigation and footer around them. Each was read beside its English twin. Today was read for the 2026-12-01 edition, the one the build carries.

- `/it/learn/zodiac-dates/` beside `/learn/zodiac-dates/`
- `/it/today/` beside `/today/`
- `/it/full-moon/2026-12-24/` beside `/full-moon/2026-12-24/`

## Computed facts checked against the English twin

| Fact | English | Italian | Match |
|---|---|---|---|
| Full Moon instant and position | 01:28 UTC, 2°13′ Cancer | 01:28 UTC, 2°13′ del Cancro | yes |
| Previous and next full Moon | 24 Nov 2026, 22 Jan 2027 | 24 novembre 2026, 22 gennaio 2027 | yes |
| Moon FAQ local time | | Italy 02:28 (ora solare, UTC+1) | yes, checked by hand |
| 24 Sun ingresses | table | table | all 24 dates and times identical |
| Aries 2026 in the new FAQ answer | 2026-03-20 14:45 UTC | 20 marzo 2026, 14:45 UTC; Italy 15:45 | yes (ora legale starts 29 March) |
| Today: ten bodies | Sun 9°17′ Sag … Pluto 3°34′ Aqu, Saturn, Uranus, Neptune Rx | same ten degrees, signs and motions | yes |
| Today: Moon | 12°20′ Virgo, 47% lit, 22.2 days, last quarter | 12°20′ Vergine, 47%, 22,2 giorni, ultimo quarto | yes |
| Today: coming up, retrogrades, aspects | nine events, the table, four of six aspects | same events, times, degrees and orbs | yes |
| Today: twelve sign notes | houses counted from each sign | each note's receipt names the same body and house | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | Title "Oggi, il cielo del 1° dicembre 2026" | Awkward order for a title | "Il cielo del 1° dicembre 2026" (`daily-copy/it.ts`) |
| 2 | "che cosa ha rappresentato per tradizione ogni posizione"; "che cosa hanno rappresentato per tradizione i loro segni"; "Ogni corpo con ciò che ha rappresentato per tradizione." | Passato prossimo where the meaning is a standing tradition; a calque of "has traditionally stood for" | "rappresenta per tradizione", "rappresentano per tradizione" |
| 3 | Retrograde table: "Venere dal 3 ott al 14 nov, ora diretto"; station title "torna diretto" | Venere is feminine; the string is shared by every planet | ", di nuovo in moto diretto" and "riprende il moto diretto", which agree with every planet (the event line already says "riprende il moto diretto") |
| 4 | "Gli astrologi leggono da sempre questi tratti come un tempo di revisione" | "tratti" is ambiguous (features or stretches) | "questi periodi" |
| 5 | Moon page: "Ariete: casa 4, la casa, la famiglia e la tua vita privata." | "casa 4, la casa" repeats the word in two senses | House 4 theme "l’ambiente domestico, la famiglia e la tua vita privata" (`horoscope/it.ts`, shared by the horoscope pages) |
| 6 | "Contata dal tuo segno solare (...), questa Luna cade" | Grammatical as it stood (the participle agrees with "questa Luna"); reworded only to match the Spanish construction ("Si se cuenta desde…") | "Se si conta dal tuo segno solare (...), questa Luna cade" (`lunation/it.ts`) |
| 7 | "perché un anno non dura un numero esatto di giorni" | The point is a whole number of days | "un numero intero di giorni" (`zodiac-dates/it.ts`) |
| 8 | Column "Ingresso del Sole 2026" | Missing preposition | "Ingresso del Sole nel 2026" |
| 9 | FAQ "Quando comincia l’Ariete nel 2026?" answered with offsets, not the date | The answer does not answer the question | "Il Sole entra in Ariete il 20 marzo 2026 alle 14:45 UTC, cioè alle 15:45 in Italia." from the same data as the table (`zodiac-dates/it.ts`, `zodiac-dates/aries.ts`) |

The tu register, articulated prepositions ("dell’Ariete", "all’1 apr"), "1°" for the first of the month, "Mobile" and "Governatore" (as the rest of the Italian site writes them) and "Fiducia della lettura 40%" are right. No dashes or leftover English in the copy, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

## Found and not changed

- The reading confidence note says "Il numero dice quanto sono specifici i dati": "specifici" is a calque; "dettagliati" would be more natural. Left as it is: how the confidence label is explained is disclaimer wording, which needs Dias's yes. (The existing test also bars any word for accuracy or precision there.)
- On Today, from shared files outside this job (`src/lib/i18n/daily-reading.ts`, `src/lib/i18n/ui/it.ts`, `LocalizedToday.astro`):
  - the fourth house line "la tua quarta casa: la casa, la famiglia e le fondamenta private della tua vita" repeats "casa";
  - the eighth house line ends "e ciò che si unisce", which is vague;
  - the receipts print "Luna 12.3° Vergine" with a decimal point; Italian writes "12,3°" (fixed in ZOD-418);
  - under "Perché questa lettura" the line "letto dalle case solari del tuo segno." starts in lower case, as a fragment (fixed in ZOD-418: it starts with a capital);
  - also fixed in ZOD-418: the provenance note printed the edition date as "2026-12-03" (now "3 dicembre 2026"), and the sky line read "12 UTC" (now "12:00 UTC", as the rest of the page);
  - "Saturno: Responsabilità e crescita nel lungo periodo" repeats Giove's "crescita"; it follows the English ("long-term growth"), so it was left.
- The navigation description of Astrofolio (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.
- The zodiac dates table shows only the modern ruler (`LocalizedZodiacDates.astro`).
- The Moon page is shorter than the English (no supermoon note, Cold Moon name or distances); its structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, or what a reader in Milan or Naples would find odd. Today changes every day, so this read covers the templates as they rendered on 2026-12-01, not every sentence a future edition can produce. The first reader report of odd wording should be fixed at the source.

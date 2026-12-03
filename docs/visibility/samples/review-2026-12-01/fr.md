# French: AI review of the first release batch, 2026-12-01 (ZOD-390)

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the copy. This is not a review by a native speaker.

**Release status.** All three pages read here are released. `/fr/full-moon/2026-12-24/` was released on 2026-12-03 in the first batch (#1324, ZOD-390). `/fr/learn/zodiac-dates/` and `/fr/today/` were reviewed and fixed with it and released on 2026-12-03 in the second batch (ZOD-418).

## What was read

Three pages, every visible word, taken from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt,fr,it`): title, description, headings, body, tables, FAQ, the twelve daily sign notes, structured data, link labels and the navigation and footer around them. Each was read beside its English twin. Today was read for the 2026-12-01 edition, the one the build carries.

- `/fr/learn/zodiac-dates/` beside `/learn/zodiac-dates/`
- `/fr/today/` beside `/today/`
- `/fr/full-moon/2026-12-24/` beside `/full-moon/2026-12-24/`

## Computed facts checked against the English twin

| Fact | English | French | Match |
|---|---|---|---|
| Full Moon instant and position | 01:28 UTC, 2°13′ Cancer | 01:28 UTC, 2°13′ du Cancer | yes |
| Previous and next full Moon | 24 Nov 2026, 22 Jan 2027 | 24 novembre 2026, 22 janvier 2027 | yes |
| Moon FAQ local times | | Paris and Brussels 02:28 (UTC+1); Québec 20:28 on 23 December (UTC−5) | yes, checked by hand |
| 24 Sun ingresses | table | table | all 24 dates and times identical |
| Aries 2026 in the new FAQ answer | 2026-03-20 14:45 UTC | 20 mars 2026, 14:45 UTC; France 15:45; Québec 10:45 (summer time from 8 March) | yes |
| Today: ten bodies | Sun 9°17′ Sag … Pluto 3°34′ Aqu, Saturn, Uranus, Neptune Rx | same ten degrees, signs and motions | yes |
| Today: Moon | 12°20′ Virgo, 47% lit, 22.2 days, last quarter | 12°20′ Vierge, 47 %, 22,2 jours, dernier quartier | yes |
| Today: coming up | nine events 4 to 25 Dec with times | same nine, same times and degrees | yes |
| Today: retrogrades | table and the Venus end on 14 Nov | same | yes |
| Today: aspects | six within 3°, four shown, same orbs | same | yes |
| Today: twelve sign notes | houses from the Virgo Moon, counted from each sign | each note's receipt names the same body and house | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | Title "Le ciel du jour, 1 décembre 2026"; also the description, "12 h UTC, 1 décembre 2026.", "le 1 décembre 2026" in the retrograde line and the method note | The first of the month is "1er" in French | "1er décembre 2026" in every string the copy writes (`daily-copy/fr.ts`) |
| 2 | Coming up: "Vénus entre en Scorpion / Depuis Balance", "Depuis Scorpion", "Depuis Sagittaire" | The sign needs its article | "Depuis la Balance", "Depuis le Scorpion", "Depuis le Sagittaire" |
| 3 | Retrograde table: "Vénus du 3 oct. au 14 nov., de nouveau direct"; station title "redevient direct" | Vénus is feminine, so "direct" is wrong for her; the string is shared by every planet | ", de nouveau en mouvement direct" and "reprend un mouvement direct", which agree with every planet (the horoscope copy already says "reprend sa marche directe") |
| 4 | Zodiac dates table: "Nord: printemps · Sud: automne" | French needs a space before the colon | A no-break space after "Nord" and "Sud" in the copy, so the page prints "Nord : printemps · Sud : automne" (`zodiac-dates/fr.ts`) |
| 5 | Column "Entrée du Soleil 2026" | Missing preposition | "Entrée du Soleil en 2026" |
| 6 | FAQ "Quand commence le Bélier en 2026 ?" answered with offsets, not the date | The answer does not answer the question | "Le Soleil entre dans le Bélier le 20 mars 2026 à 14:45 UTC, soit 15:45 en France et en Belgique, et 10:45 au Québec." from the same data as the table (`zodiac-dates/fr.ts`, `zodiac-dates/aries.ts`) |
| 7 | "Comptée depuis ton signe solaire (...), cette Lune tombe" | Grammatical as it stood (the participle agrees with "cette Lune"); reworded only to match the Spanish construction ("Si se cuenta desde…") | "Si l’on compte depuis ton signe solaire (...), cette Lune tombe" (`lunation/fr.ts`) |

Tutoiement, elision, guillemets, the space before ? and !, "Pleine Lune" (as the rest of the French site writes it) and "Confiance de lecture 40 %" are right. No dashes or leftover English in the copy, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

## Found and not changed

- The reading confidence note says "Le chiffre dit à quel point les données de la lecture sont spécifiques": "spécifiques" is a calque. Left as it is: how the confidence label is explained is disclaimer wording, which needs Dias's yes.
- On Today, from shared files outside this job (`src/lib/i18n/daily-reading.ts`, `src/lib/i18n/ui/fr.ts`, `LocalizedToday.astro`):
  - the eighth house line "l’argent partagé, les dettes, l’intimité et ce qui s’entremêle": "ce qui s’entremêle" is vague;
  - the receipts print "Lune 12.3° Vierge" with a decimal point; French writes "12,3°" (fixed in ZOD-418);
  - under "Pourquoi cette lecture" the line "lu à partir des maisons solaires de ton signe." starts in lower case, as a fragment (fixed in ZOD-418: it starts with a capital);
  - "Maître: Jupiter" lacks the space before the colon (fixed in ZOD-418, with a narrow no-break space, as the other colons on the page);
  - the dated line "Mardi 1 décembre 2026" and the chips "1 déc." print "1" for "1er" (fixed in ZOD-418, also in the retrograde table and the sky line);
  - also fixed in ZOD-418: the provenance note printed the edition date as "2026-12-03"; it now reads "3 décembre 2026".
- The navigation description of Astrofolio (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.
- The zodiac dates table shows only the modern ruler (`LocalizedZodiacDates.astro`).
- The Moon page is shorter than the English (no supermoon note, Cold Moon name or distances); its structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, or what a reader in Lyon, Brussels or Montréal would find odd. Today changes every day, so this read covers the templates as they rendered on 2026-12-01, not every sentence a future edition can produce. The first reader report of odd wording should be fixed at the source.

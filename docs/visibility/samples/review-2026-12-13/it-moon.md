# Italian Moon pages: AI review, 2026-12-13 (ZOD-493)

Reviewer: an AI review pass, reading as a demanding native editor would (Italian as the site writes it: tu, articulated prepositions, "1°" for the first of a month). It did not write the original copy; it wrote the fixes below, so those fixes have had no second read. This is not a review by a native speaker.

**Status: released on 2026-12-14 (ZOD-493 stage 2), AI reviewed.** Stage 1 fixed the copy at the source; stage 2 released `/it/new-moon/2027-01-07/` and `/it/full-moon/2027-01-22/` through `paths` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-14). The `new-moon` entry lists only `/new-moon/2027-01-07/`, and the `full-moon` entry lists `/full-moon/2026-12-24/` (released 2026-12-03, ZOD-390, reviewed in [review-2026-12-01/it.md](../review-2026-12-01/it.md), its copy read again here) and `/full-moon/2027-01-22/`; every other Moon date stays held. The new Moon family had never been released in Italian; this was its first release review. Both families cover 62 dates from 2026 to 2030 and later batches add dates, so the writer was read for every date, not only the two pages.

## What was read

Every visible word of these pages, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`): title, description, kicker, breadcrumb, headings, body, fact tiles, the reading confidence line, the twelve sign notes, the neighbour links, the method line, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/it/new-moon/2027-01-07/` and `/it/full-moon/2027-01-22/`, the two pages of the batch
- the next four of each family: new Moons of 6 February, 8 March, 6 April and 6 May 2027; full Moons of 20 February, 22 March, 20 April and 20 May 2027 (an annular solar eclipse, a penumbral lunar eclipse, a Moon at 0°36′ and one at 29°13′ of Scorpio)
- the live `/it/full-moon/2026-12-24/`, for consistency
- `/it/new-moon/2026-12-09/`, a date already past
- `/it/full-moon/2026-02-01/` and the pages beside it, for the first of a month

A script also rendered the writer (`src/lib/locale-expansion/lunation/it.ts`) for all 124 Moons (62 full, 62 new) and every template branch: each sign, each eclipse kind in the catalog (solar annular, total and partial; lunar total, partial and penumbral), the three Moons on the first of a month (full Moons of 1 February and 1 May 2026, new Moon of 1 June 2030), hours 00 and 01, Moons near a sign's edge, and dates on either side of the clock changes in Italy.

**Tense.** The English pages use a timeless present even for past dates. The Italian does the same ("La Luna nuova del 9 dicembre 2026 è esatta alle 00:51 UTC") and has no future forms, which a test now holds. The past new Moon of 9 December reads correctly.

## Computed facts checked against the English twin

A script compared all 124 built Italian pages with their English twins (date in the kicker, the fact tile and the title, UTC time, degree, sign, and the second FAQ answer) and the local time of the first FAQ answer with `Intl` for Rome on each date. No difference.

| Fact | English | Italian | Match |
|---|---|---|---|
| New Moon | 7 January 2027, 20:24 UTC, 17°18′ Capricorn | 7 gennaio 2027, 20:24 UTC, 17°18′ del Capricorno | yes |
| Full Moon | 22 January 2027, 12:17 UTC (NASA JPL DE441), 2°14′ Leo | 22 gennaio 2027, 12:17 UTC, 2°14′ del Leone | yes |
| Neighbours | new: 9 Dec 2026, 6 Feb 2027; full: 24 Dec 2026, 20 Feb 2027 | 9 dicembre 2026, 6 febbraio 2027; 24 dicembre 2026, 20 febbraio 2027 | yes |
| FAQ local time | | new: Italy 21:24 (ora solare, UTC+1); full: 13:17 | yes (`Intl`) |
| Across a clock change | | 6 April 2027, 23:51 UTC: "alle 01:51 del giorno dopo in Italia, dove in quel periodo vale l’ora legale (UTC+2)" | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | New Moon, every sign: "In Capricorno la Luna nuova apre un ciclo che riguarda la responsabilità, gli obiettivi e il tempo. Funziona meglio un primo passo piccolo che una lunga lista di buoni propositi." then "Scrivi una sola intenzione e riprendila alla Luna piena successiva, circa due settimane dopo." | The lead has just said "Comincia un ciclo … fissare un’intenzione piccola e concreta": "ciclo" and "intenzione" come twice and the small first step is said twice. The twelve signs' pages were the same text with three nouns changed (shingle similarity up to 0.60 between two signs) | "In Capricorno la Luna nuova mette al centro la responsabilità, gli obiettivi e il tempo. Come primo passo, scegli un traguardo per i prossimi mesi e segna in agenda la data in cui inizi a lavorarci." and "Annota quello che decidi e riprendilo alla Luna piena successiva, a metà strada." (fix 6 changes its last words) Each sign has its own first step (`FIRST_STEP`); the most alike two signs now share 0.29 |
| 2 | "Questa Luna nuova coincide con un’eclissi di Sole anulare, perciò di solito la si legge come un inizio più marcato del solito." Lunar: "un’eclissi di Luna di penombra" | The adjective belongs to "eclissi": "eclissi anulare di Sole", "eclissi penombrale di Luna"; "di solito … del solito" says "usual" twice | "Questa Luna nuova coincide con un’eclissi anulare di Sole, perciò in astrologia la si legge come un inizio più marcato del solito." Lunar: "Questa Luna piena coincide con un’eclissi penombrale di Luna, perciò in astrologia la si legge come una chiusura più netta del solito." (totale, parziale, anulare, penombrale) |
| 3 | Full Moon: "Non serve prendere grandi decisioni proprio quel giorno: la Luna piena porta chiarezza, e la settimana dopo serve ad aggiustare le cose con calma." | "serve … serve" in one sentence; "chiarezza" and "proprio" repeat the lead ("si vede con chiarezza", "il Sole proprio di fronte") | "Non serve prendere grandi decisioni quel giorno stesso: la Luna piena fa luce, e nella settimana che segue puoi aggiustare le cose con calma." |
| 4 | Full Moon: "… e dire ad alta voce quello che sai già." | The lead has just said "quello che è partito con la Luna nuova precedente" | "… e dire ad alta voce ciò che sai già." |
| 5 | Full Moon of 1 February 2026: kicker "1 febbraio 2026", fact tile "1 febbraio 2026, 22:09 UTC", and "Luna piena · 1 febbraio 2026" in the links of the pages either side, while the title and text say "1° febbraio 2026" (also 1 May 2026 and the new Moon of 1 June 2030) | The page printed those dates through the shared `dayMonthYear()`, which has no Italian ordinal | The Italian copy now gives its own day (`day` in `LunationCopy`, optional), which `LocalizedLunationPage.astro` uses when a language has one: "1° febbraio 2026". The other languages have none, so their pages, Russian included, are unchanged |
| 6 | New Moon, every sign: "Annota quello che decidi e riprendilo alla Luna piena successiva, a metà strada." | Found by the independent review of the batch (2026-12-14): "a metà strada" names the place, not the time; the other three languages say when the full Moon comes ("unos quince días después", "uns quinze dias depois", "une quinzaine de jours plus tard"). "circa due settimane dopo" repeats the lead's "circa quattro settimane", and "una quindicina di giorni" repeats "giorni" on the Gemini pages | "Annota quello che decidi e riprendilo alla Luna piena successiva, mezzo mese dopo." The full Moon comes half a lunar month after the new Moon (15 days from 7 to 22 January 2027) |

The tu register, the articulated prepositions ("a 17°18′ del Capricorno", "dell’Acquario", "dei Pesci"), "In Capricorno", "Fiducia della lettura 40%" and "ora solare" and "ora legale" are right. Titles are 50 characters or fewer before the site name, descriptions 160 or fewer. No dashes or leftover English, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

**The live page.** `/it/full-moon/2026-12-24/` changes in its reading: "… e dire ad alta voce ciò che sai già." (was "quello che sai già") and "Non serve prendere grandi decisioni quel giorno stesso: la Luna piena fa luce, e nella settimana che segue puoi aggiustare le cose con calma." (was "Non serve prendere grandi decisioni proprio quel giorno: la Luna piena porta chiarezza, e la settimana dopo serve ad aggiustare le cose con calma."). Its dates are not on the first of a month, so fix 5 does not reach it. With the release, its next full Moon link also goes to `/it/full-moon/2027-01-22/` in place of the English page.

**Two more live pages.** With the release, `/it/full-moon-calendar/` links its 2026-12-24 and 2027-01-22 rows to the Italian pages, without the English-only `hreflang` and title, and its note under the first year reads "Le date con un link aprono la pagina dell’evento, in inglese se non è ancora tradotta." (was "Le date con un link aprono la pagina dell’evento, per ora in inglese."), since a linked date no longer always opens in English. `/it/moon-phase/` gains a list of the Italian Moon pages the record releases, under the heading "Calendario lunare" (the Moon pages' own breadcrumb) and with their calendar link. Listed there, each stays three clicks from the homepage after the Today page's list of the coming month has passed its date; `scripts/check-dist.mjs` now checks that for every translated Moon page in the sitemap.

## Found and not changed

- **Needs Dias's yes (claim wording).** The method line says "Il momento esatto e la posizione sono calcolati con il motore astronomico del sito." For the 2027 full Moons, 22 January included, the instant printed is NASA JPL's, from DE441, and the English twin says so. On 22 January the site engine's instant is 1.5 s earlier, the same minute; over the twelve 2027 full Moons the two differ by up to 3.4 s, and on 15 October 2027 the minute itself differs (NASA 13:47, engine 13:46; `src/data/nasa-event-times-2027.json`). A fix is a change to how accuracy is described, so it waits.
- The method line says "Gli orari sono in UTC." while the first FAQ answer gives the time in Italy, labelled. Left: method wording.
- The reading confidence note says "quanto sono specifici i dati della lettura": "specifici" is a calque ("dettagliati" would be more natural), as the 2026-12-01 review noted. Left: disclaimer wording, which needs Dias's yes.
- The breadcrumb's "Calendario lunare" opens the full Moon calendar on new Moon pages too; the English new Moon page's parent is Sky events. The shared component decides where the crumb points (`LocalizedLunationPage.astro`); left.
- The full Moon pages of two signs still share most of their reading (shingle similarity up to 0.70). That is the released wording; it stays under the 0.75 ceiling the horoscope program uses, and the test now holds it there.
- The Moon pages are shorter than the English: no traditional name, no distance or supermoon note, no five-city time table, no planets nearby or stations to come. Their structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, repeats and calques, and a script can check every number. It does not reliably catch tone, or what a reader in Milan or Naples would find odd in an astrology reading. The fixes above were written by the same pass that reviewed them. The first reader report of odd wording should be fixed at the source.

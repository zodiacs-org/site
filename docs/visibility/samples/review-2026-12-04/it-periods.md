# Italian weekly and monthly horoscopes: AI review, 2026-12-04 (ZOD-447)

**Status: released on 2026-12-04 (ZOD-447 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-weekly` and `horoscope-monthly` for `it` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-04). The love family and the other periods stay held. Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (Italian as the site writes it: tu, articulated prepositions, "1°" for the first of a month). It did not write the copy. This is not a review by a native speaker.

## What was read

The twenty-four Italian pages of the two families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`) for the week of 30 November to 6 December 2026 and the month of December 2026: title, description, kicker, breadcrumb, headings, body, the reading confidence line, the sky list, the method line, the period switch, the link labels, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/it/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/weekly/` beside `/horoscopes/{sign}/weekly/`
- `/it/horoscopes/{sign}/monthly/` beside `/horoscopes/{sign}/monthly/`

The pages change every week and every month, so every sentence the writers can print was read as well. A script rendered the weekly and monthly writers (`src/lib/locale-expansion/horoscope/it.ts`) for all twelve signs over synthetic months holding every event kind: each planet's ingress into every sign (fast and slow), retrograde and direct stations for every planet but the Sun (Venere feminine), new and full Moons, solar and lunar eclipses, the five aspects with both bodies in one house and in two, with the Sun and the Moon as either body; the weekly opening with and without a midweek Moon, in one month and across two; dates on the 1st, 8th and 11th ("il 1°", "l’8", "dall’8", "all’11"); and the chrome for every sign, with each article (l’Ariete, il Toro, i Gemelli, la Vergine, lo Scorpione). Every distinct sentence was read (2,082 before the fixes; 610 shapes once house, sign, planet and date are set aside).

## Computed facts checked against the English twin

| Fact | English | Italian | Match |
|---|---|---|---|
| Week | 2026-11-30 to 2026-12-06 (Monday to Sunday, UTC) | dal 30 novembre al 6 dicembre | yes |
| Moon through the week | noon-UTC positions: Leo (Mon 30 Nov), Libra (Thu 3 Dec), Scorpio (Sun 6 Dec) | Leone; "Entro giovedì è già passata nel settore …"; "A fine settimana la Luna illumina il settore …" | yes. Snapshots, not ingresses: no day is named for an ingress (`weekly-opening.test.ts`) |
| Sun trine Saturn | 30 Nov 2026, 06:05 UTC | 30 novembre alle 06:05 UTC | yes |
| Houses (weekly) | Leo: Moon 1, 3, 4; Sun trine Saturn joins 5 and 9 | Leo: casa 1, 3, 4; piacere e creatività, studio e viaggi | yes, and Aries, Taurus, Scorpio by hand |
| Month | December 2026 | dicembre 2026 | yes |
| New Moon | 9 Dec, 00:51 UTC, Sagittarius | 9 dicembre alle 00:51 UTC, Sagittario | yes |
| Full Moon | 24 Dec, 01:28 UTC, Cancer | 24 dicembre alle 01:28 UTC, Cancro | yes |
| Stations | Saturn direct 10 Dec (Aries), Neptune direct 12 Dec (Aries), Jupiter retrograde 13 Dec (Leo) | the same days and signs; 23:31, 22:18, 00:56 UTC in the sky list | yes |
| Ingresses | Venus into Scorpio 4 Dec, Mercury into Sagittarius 6 Dec, Sun into Capricorn 21 Dec, Mercury into Capricorn 25 Dec | the same | yes |
| Aspects in the sky list | the month's transit catalog (`transitsFor`), which the English page is written from | the same thirteen at the same minutes | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | December, every sign, "Pianeti che cambiano passo": "Il 10 dicembre Saturno torna diretto in Ariete. Quello che era rimasto in sospeso torna a muoversi, a cominciare dalla tua immagine. Il 12 dicembre Nettuno torna diretto in Ariete. Quello che era rimasto in sospeso torna a muoversi, a cominciare dalla tua immagine." | The same sentence twice in a row on all twelve monthly pages (and "Per le prossime settimane l’attenzione va alla carriera …" twice under "Cambi di segno", for the Sun on the 21st and Mercury on the 25th): the variant depended on the date alone, and nothing checked the page | The month and the week now keep track of what they have said, as the French writer does: a wording already on the page moves to the next one (`eventMeaning` with `used`, keyed by wording, not house). Two more wordings for fast ingresses, one more for each lunation, so a busy month never runs out (`horoscope/it.ts`) |
| 2 | Weekly opening: "… comincia con la Luna in Leone, che mette in luce il piacere, l’amore e ciò che crei per il gusto di farlo; entro giovedì si è già spostata sulla coppia e sugli accordi a due, e si chiude sulle risorse in comune." | A semicolon and then ", e"; "si chiude" has no clear subject (the week or the Moon); "spostata sulla coppia" reads as the Moon moving onto the couple; the full house list is printed again by the next passage | "… comincia con la Luna in Leone, nel settore del piacere e della creatività. Entro giovedì è già passata nel settore della coppia e degli accordi a due. A fine settimana la Luna illumina il settore delle risorse in comune." (one sentence per stretch, the Moon as subject, short forms; still no ingress day) |
| 3 | Monthly opening: "Dicembre 2026 per l’Ariete, con le case contate dal tuo segno solare, che fa da prima casa, come negli oroscopi mensili." | States a rule about every monthly horoscope; it is this site's method | "Dicembre 2026 per l’Ariete. Le case si contano dal tuo segno solare, che fa da prima casa." |
| 4 | Sky list: "Arriva la Luna nuova in Sagittario · 9 dicembre 2026, 00:51 UTC", "C’è un’eclissi di Sole in …"; on the first of a month "1 marzo 2027" | A list row in the middle of a sentence (batch 4 fixed the same in Spanish); the first of a month is "1°" everywhere else on the Italian site | "Luna nuova in Sagittario", "Luna piena in …", "Eclissi di Sole in …", "Eclissi di Luna in …"; "1° marzo 2027" in the sky list and in the weekly kicker (`LocalizedHoroscopePeriod.astro`, Italian only) |
| 5 | Full Moon: "Giunge a maturazione qualcosa che cresceva da tempo, e riguarda l’ambiente domestico, …" | ", e riguarda" is a loose afterthought | "Giunge a maturazione ciò che cresceva da tempo intorno all’ambiente domestico, alla famiglia e alla tua vita privata." |
| 6 | Headings "Le lune del mese", "Pianeti che cambiano passo" | "Le lune" reads as several moons; "cambiare passo" is to change pace, not direction | "Le lunazioni del mese", "Pianeti che cambiano direzione" |
| 7 | "Alla Vergine basta migliorare bene una cosa sola, …" | "Migliorare bene" is clumsy and blurs the point (batch 4 fixed the Spanish twin) | "Alla Vergine basta fare bene una cosa sola, senza correggere tutto il resto." |
| 8 | Weekly title, shortened over 60 characters: "Oroscopo settimanale per l’Ariete, dal 30 novembre" | "Dal 30 novembre" reads as "since 30 November", with no end | "Oroscopo per l’Ariete, settimana del 30 novembre" ("settimana dell’8 marzo", "del 1° marzo") |
| 9 | FAQ: "Ogni frase rimanda al dato su cui si basa"; "quello del mese successivo esce il giorno 1" | The sentences do not cite anything, the list does; "il giorno 1" is bureaucratic | "Ogni frase poggia su un dato del cielo, e l’elenco che segue la lettura li riporta tutti; …"; "… esce il primo del mese." |
| 10 | Aspect in one house: "L’aspetto cade tutto in un ambito: …" | "Cade tutto in un ambito" is awkward | "L’aspetto resta in un solo ambito: …" |

Read and right: the tu register throughout; the article of every sign and the articulated prepositions in every template ("dell’Ariete", "allo Scorpione", "dai Gemelli", "sulla coppia", "dall’8 al 14 marzo"); "Venere retrograda", "torna diretta" beside "Mercurio retrogrado", "torna diretto"; "Luna nuova" and "Luna piena" as the released Italian full Moon page writes them; "quadratura", "trigono", "sestile", "si oppone a", "si congiunge a"; the decimal comma (no decimals are printed on these pages). No dashes, no leftover English; nothing about money advice, betting, health or guarantees (the second and eighth houses name money and debts as life areas, as every locale does); nothing romantic aimed at minors (the fifth house names "l’amore" as a life area, as in English). Every one of the twenty-four pages carries "Fiducia della lettura 40%" once, with its approved note.

## Independent review correction (B1)

The independent review of #1358 found that the "Aspetti esatti" paragraph still repeated itself on all twelve December pages: "Mette in relazione due ambiti: …" four times, and "C’è attrito: aggiusta una cosa prima di forzarne un’altra." twice (two squares). Stage 1 keyed an aspect's wording by the whole sentence, houses included, so two aspects of one type never collided. An aspect's meaning is now a frame (its houses) and a tone (its type), each chosen from its own set by wording, not house (`src/lib/locale-expansion/horoscope/fresh.ts`): four frames for two houses, three for one, three tones per aspect type, each opening on different words; the dated fact always stays, and a meaning the page has used up is left out. Two eclipses in one month now share one pool of wordings. `horoscope/no-repeats.test.ts` now renders every catalog month from 2026 to 2030 for all twelve signs in es, pt, fr, it and ru, with the monthly writer and with weeks cut from the same catalog for the weekly writer, and fails if a page says a sentence twice or a paragraph opens two undated sentences with the same three words.

Leo, December 2026, as built: "Il 4 dicembre alle 07:02 UTC Mercurio forma una quadratura con Giove. In gioco, da un lato, la casa e la famiglia; dall’altro, la tua immagine. C’è attrito: aggiusta una cosa prima di forzarne un’altra. Il 4 dicembre alle 19:28 UTC Marte forma una quadratura con Urano. Mette in relazione due ambiti: da una parte i tuoi valori, dall’altra le amicizie e i gruppi. Meglio correggere un dettaglio che spingere più forte. Il 7 dicembre alle 10:15 UTC Mercurio forma un trigono con Nettuno. L’aspetto collega il piacere e la creatività allo studio e ai viaggi. Le cose scorrono: buon momento per avanzare senza strappi. L’8 dicembre alle 10:29 UTC Mercurio si oppone a Urano. Il legame passa tra il piacere e le amicizie. Serve un equilibrio tra due richieste contrarie."

## Found and not changed

For the owner (disclaimer wording, not changed here): none. The reading confidence note ("… quanto sono dettagliati i dati …") is the approved wording on main.

For a later job:

- The monthly "Aspetti esatti" section writes only the month's first four aspects, while the sky list holds all of them (recorded for every locale).
- The sky list keeps the other rows as sentences ("Mercurio forma una quadratura con Giove", "Venere entra in Scorpione"); only lunations and eclipses became nouns, as in Spanish. Nouns throughout ("Ingresso di Venere in Scorpione", "Mercurio in quadratura con Giove") would read more like a list.
- The weekly kicker prints "30 novembre 2026 · 6 dicembre 2026", the shared kicker of every locale.
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.

Live pages: the module's exports that live pages read (`THEME`, `prep` and `withArticle` on the Italian full Moon page, the confidence label and note on the daily pages) did not change, and the built text of every live page outside the two families is unchanged before and after (frozen-clock comparison).

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, articulated prepositions and calques, and can check every number. It does not reliably catch tone, or what a reader in Milan or Naples would find stiff; the house themes are short lists that a native editor may want to phrase differently. Templated copy also repeats: a reader who follows the week and the month for one sign will meet the same advice lines often. The first reader report of odd wording should be fixed at the source.

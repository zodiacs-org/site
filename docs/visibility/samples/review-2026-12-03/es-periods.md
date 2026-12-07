# Spanish weekly and monthly horoscopes: AI review, 2026-12-03 (ZOD-433, stage 1)

**Status: released on 2026-12-03 (ZOD-433 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-weekly` and `horoscope-monthly` for `es` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-03). The love family and the other periods stay held. Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (Spanish as the site writes it: es-419, tú). It did not write the copy. This is not a review by a native speaker.

## What was read

The twenty-four Spanish pages of the two families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt npm run build`) for the week of 30 November to 6 December 2026 and the month of December 2026: title, description, kicker, headings, body, the reading confidence line, the sky list, the method line, the link labels, the FAQ and the structured data. Each was read beside its English twin.

- `/es/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/weekly/` beside `/horoscopes/{sign}/weekly/`
- `/es/horoscopes/{sign}/monthly/` beside `/horoscopes/{sign}/monthly/`

There is no separate weekly or monthly hub in either language: the period pages are reached from the sign's daily page (`/es/horoscopes/{sign}/`, already live), whose "Semana" and "Mes" links point at the English pages, with the cue "Semana y mes, por ahora en inglés", until these families are released; the links and the cue switch on their own then.

The pages change every week and every month, so the templates every edition can print were read as well, not only this week's and this month's text. A script rendered the monthly and weekly writers (`src/lib/locale-expansion/horoscope/es.ts`) for all twelve signs over synthetic months holding every event kind: each planet's ingress into every sign, retrograde and direct stations, new and full Moons, solar and lunar eclipses, and the five aspects with both bodies in one house and in two, with the Sun and the Moon as either body; and the weekly opening with and without a midweek Moon. Every distinct sentence was read (643 of them).

## Computed facts checked against the English twin

| Fact | English | Spanish | Match |
|---|---|---|---|
| Week | 2026-11-30 to 2026-12-06 (Monday to Sunday, UTC) | del 30 de noviembre al 6 de diciembre | yes |
| Moon through the week | noon-UTC positions: Leo (Mon 30 Nov), Libra (Thu 3 Dec), Scorpio (Sun 6 Dec); "moves through partners by Thursday, and closes on shared finances" | Leo; "hacia el jueves ya está en Libra"; "la semana termina con la Luna en Escorpio" | yes. These are snapshots, not ingresses: the Moon entered Libra on Wednesday 2 December, about 21:00 UTC, and Scorpio on Saturday 5 December, about 05:00 UTC, so the text names no day on which it enters or arrives (see the stage 2 correction below) |
| Sun trine Saturn | 30 Nov 2026, 06:05 UTC (NASA 06:05:38) | 30 de noviembre, 06:05 UTC | yes |
| Houses (weekly) | Aries: Moon 5, 7, 8; Sun trine Saturn joins 9 and 1 | Aries: casa 5, 7, 8; viajes con imagen | yes, and Taurus, Virgo, Scorpio by hand |
| Month | December 2026 | diciembre de 2026 | yes |
| New Moon | 9 Dec, 00:51 UTC, Sagittarius | 9 de diciembre, 00:51 UTC, Sagitario | yes |
| Full Moon | 24 Dec, 01:28 UTC, Cancer | 24 de diciembre, a la 01:28 UTC, Cáncer | yes |
| Stations | Saturn direct 10 Dec (Aries), Neptune direct 12 Dec (Aries), Jupiter retrograde 13 Dec (27.0° Leo) | the same days and signs; 23:31, 22:18, 00:56 UTC in the sky list | yes (NASA instants) |
| Ingresses | Venus into Scorpio 4 Dec, Mercury into Sagittarius 6 Dec, Sun into Capricorn 21 Dec, Mercury into Capricorn 25 Dec | the same | yes |
| Aspects in the sky list | thirteen in the month's transit catalog (`transitsFor`, NASA instants), which the English page is written from | the same thirteen at the same minutes | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | Weekly opening: "empieza con la Luna en Leo (…); hacia el jueves pasa a Libra (…); y termina en Escorpio (…)." | A semicolon before "y"; with no subject, "pasa" and "termina" read as the week, not the Moon; "pasa a Libra" hacia el jueves dates an ingress the data does not give | "empieza con la Luna en Leo (…). Hacia el jueves ya está en Libra (…), y la semana termina con la Luna en Escorpio (…)." (`weekly`; see the stage 2 correction) |
| 2 | "A Virgo le basta con mejorar una cosa bien hecha, no con corregirlo todo." | "Mejorar una cosa bien hecha" means improving something already done well, the opposite of the point | "A Virgo le basta con mejorar una cosa y hacerla bien; no hace falta corregirlo todo." (`KEY.virgo`, also on the tomorrow and 2027 pages) |
| 3 | Slow-planet ingress (template): "A partir de ahí, el dinero, lo que posees y lo que te da estabilidad pide otra forma de hacer las cosas." | Three-part subject with a singular verb | "A partir de ahí, conviene cambiar la forma de llevar el dinero, …" |
| 4 | New Moon: "Buen momento para empezar algo en el dinero compartido, las deudas y la confianza íntima." | "Empezar algo en las deudas" does not say anything | "Buen momento para empezar algo nuevo en lo que toca al dinero compartido, …" |
| 5 | Monthly opening: "Como en todo horóscopo mensual, tu signo solar ocupa la casa 1." | States a rule about every monthly horoscope; it is this site's method | "Las casas se cuentan desde tu signo solar, que ocupa la casa 1." |
| 6 | FAQ: "Cada frase cita el dato en el que se apoya" | The sentences do not cite anything; the list under the reading does | "Cada frase se apoya en un dato del cielo, y la lista que sigue a la lectura los muestra todos; …" |
| 7 | Sky list: "Llega la Luna nueva en Sagitario · 9 de diciembre de 2026, 00:51 UTC" | A list row in the middle of a sentence ("llega"); the Portuguese list already uses nouns | "Luna nueva en Sagitario · …"; eclipses "Eclipse de Sol en …", "Eclipse de Luna en …" |
| 8 | Second house: "mira si tu día les deja sitio" | "Dejar sitio" is peninsular; es-419 says "espacio" | "… les deja espacio." |
| 9 | Monthly kicker "Mes", under a breadcrumb that already ends in "Mes" | Says nothing; the weekly kicker gives the dates | The month: "Diciembre de 2026" (`LocalizedHoroscopePeriod.astro`, every locale's monthly page) |

Same module, outside these two families (the love horoscope, held): "cuida el espacio que compartís" and "propón un plan que os haga reír" were vosotros forms in an es-419 text. Now "que comparten" and "que los haga reír a los dos".

Register (tú throughout, no vosotros on these pages), agreement of "Venus retrógrada", "a la 01:28" against "a las 00:51", "Luna llena" and "Luna nueva" capitalized as the released full Moon page writes them, "cuadratura", "trígono", "sextil" and "se opone a", the contractions "al" and "del" in every template, and the week's dates are right. No dashes, no leftover English in the copy; nothing about money advice, betting, health or guarantees (the second and eighth houses name money and debts as life areas, as every locale does); nothing romantic aimed at minors (the fifth house names romance as a life area, as in English). Every one of the twenty-four pages carries "Confianza de lectura 40%".

## Stage 2 correction (independent review of #1348)

Stage 1's fix 1 read "Hacia el jueves, la Luna pasa a Libra (…), y el domingo llega a Escorpio (…)". The weekly opening rests on the Moon's noon-UTC positions for Monday, Thursday and Sunday, not on its ingresses: the Moon entered Libra on Wednesday 2 December (about 21:00 UTC) and Scorpio on Saturday 5 December (about 05:00 UTC), so "el domingo llega" was false, and the same error would have recurred every week. The opening now says no more than the English ("moves through … by Thursday, and closes on …"): "Hacia el jueves ya está en Libra (…), y la semana termina con la Luna en Escorpio (…)." The Portuguese, French, Italian and Russian openings, built from the same snapshots, had the same weakness ("por volta de quinta-feira, passa para", "no fim da semana, chega", "Vers jeudi, elle passe", "verso giovedì si sposta", "Ближе к четвергу Луна переходит", "К концу недели Луна приходит") and now read "já está", "est déjà", "entro giovedì si è già spostata", "К четвергу Луна уже". `horoscope/weekly-opening.test.ts` holds every locale and sign to it: the opening never names the day of the last snapshot, and a weekday it names comes with "already".

## Correction after release (ZOD-447, 2026-12-04)

The independent review of #1358 found the same repeats on the live Spanish monthly pages: "Hay fricción entre las dos áreas; ajusta una antes de forzar la otra." twice under "Aspectos exactos" (two squares), and "Durante las próximas semanas, el foco está en …" for every fast ingress under "Cambios de signo". The meaning of an event was chosen with no memory of the page (the fast-planet ingress had a single wording). The Spanish writer now keeps track of what a page has said, by wording rather than house (`src/lib/locale-expansion/horoscope/fresh.ts`), with more wordings for fast ingresses, lunations, aspect frames and aspect tones; the first event of each kind keeps the wording it had, and the dated fact always stays. `horoscope/no-repeats.test.ts` now renders every catalog month from 2026 to 2030 for all twelve signs in es, pt, fr, it and ru, with the monthly writer and with weeks cut from the same catalog for the weekly writer, and fails if a page says a sentence twice or a paragraph opens two undated sentences with the same three words.

Leo, December 2026, "Aspectos exactos", as built: "El 4 de diciembre, a las 07:02 UTC, Mercurio forma una cuadratura con Júpiter. Conecta el hogar, la familia y tu vida privada con tu imagen, tus comienzos y la impresión que causas. Hay fricción; ajusta una cosa antes de forzar otra. El 4 de diciembre, a las 19:28 UTC, Marte forma una cuadratura con Urano. De un lado están el dinero, lo que posees y lo que te da estabilidad; del otro, las amistades, los grupos y los planes de futuro. Una tensión pide un ajuste, no un empujón. El 7 de diciembre, a las 10:15 UTC, Mercurio forma un trígono con Neptuno. El vínculo pasa por el placer y los viajes. Las cosas fluyen; buen momento para avanzar sin forzar. El 8 de diciembre, a las 10:29 UTC, Mercurio se opone a Urano. Entran en juego el placer, el romance y lo que creas por gusto, por un lado, y las amistades, los grupos y los planes de futuro, por otro. Hay dos tirones contrarios; busca el punto medio."

## Found and not changed

For the owner (disclaimer wording, not changed here):

- The confidence note reads "La cifra dice cuán específicos son los datos en los que se apoya la lectura (aquí, solo el signo solar), no la probabilidad de que algo pase." It is correct Spanish; "Indica qué tan detallados son los datos…" would read more naturally in es-419. The same wording is live on other Spanish pages, and how the label is explained is Dias's to approve. **Stage 2, owner-approved (ZOD-416, 3 December 2026):** "cuán específicos" became "qué tan detallados", nothing else in the note changed, on these period pages and on the Spanish full and new Moon pages, which share the sentence (`horoscope/es.ts`, `lunation/es.ts`); the released `/es/full-moon/2026-12-24/` changes with it. The year sky and seasons pages word their notes differently and keep them.

For stage 2 or a later job:

- The monthly "Aspectos exactos" section writes only the month's first four aspects (this December, 4 to 8 December), while the sky list holds all thirteen. Nothing it says is wrong, but the heading reads as the whole list. The English monthly is hand-written and picks its own. A heading such as "Primeros aspectos exactos del mes", or a choice by weight rather than by date, is a structural change and is left for a decision.
- If the English weekly's opening passage ever rests on fewer than two Moon positions, the Spanish writer would open with its midweek line ("A mitad de semana, …"). It does not happen in the current program and the opening passage has always carried the Moon's path; a guard would be a small change in `weekly`.
- The weekly kicker prints the range as "30 de noviembre de 2026 · 6 de diciembre de 2026". Correct, but long; it is the shared kicker of every locale.
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live on every Spanish page.

Live pages: none of these changes reaches a released page. `format.ts` changed only for Portuguese, and the visible text of every built Spanish full Moon, new Moon and zodiac dates page is unchanged before and after.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, register drift between Spain and Latin America, or what a reader in Mexico City, Bogotá or Buenos Aires would find stiff. Templated copy also repeats: a reader who follows the week and the month for one sign will meet the same advice lines often. The first reader report of odd wording should be fixed at the source.

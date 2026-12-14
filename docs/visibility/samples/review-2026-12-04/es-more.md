# Spanish tomorrow, love, career and 2027 horoscopes: AI review, 2026-12-04 (ZOD-448)

**Status: released on 2026-12-13 (ZOD-448 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-tomorrow`, `horoscope-love`, `horoscope-career` and `horoscope-2027` for `es` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-04). The release waited from 4 to 13 December, so the pages were built again on the edition of 13 December 2026 and read again before it (below). Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (Spanish as the site writes it: es-419, tú). It did not write the copy. This is not a review by a native speaker.

## What was read

The forty-eight Spanish pages of the four families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt npm run build`) on the edition of 4 December 2026: title, description, kicker, headings, body, the reading confidence line, the sky list, the method line, the link labels, the FAQ and the structured data. Each was read beside its English twin.

- `/es/horoscopes/{sign}/tomorrow/` (5 December 2026) beside `/horoscopes/{sign}/tomorrow/`
- `/es/horoscopes/{sign}/love/` and `/es/horoscopes/{sign}/career/` (4 December 2026) beside their English twins
- `/es/horoscopes/{sign}/2027/` beside `/horoscopes/{sign}/2027/`

The pages change with every edition, so every sentence the writers (`src/lib/locale-expansion/horoscope/es.ts`) can print was rendered as well: for all twelve signs, each body (Sun, Moon, Mercury to Pluto) in every sign and house, direct and retrograde, as the first, second and third passage of a tomorrow page and as either passage of a love or career page; every event kind (each planet's ingress into every sign, retrograde and direct stations, new and full Moons, solar and lunar eclipses, the five aspects in one house and in two) on those pages; and forty synthetic years per sign holding all of those events in every month of the year, for the 2027 writer. The rendered sentences were reduced to their templates (sign, planet, house theme and ordinal as slots) and every distinct template was read (572 before the fixes).

## Computed facts checked against the English twin

The localized pages are written from the English program's receipts, passage for passage, so each fact is the English page's fact. A script compared every date and UTC time on each of the 96 Spanish and Portuguese pages with its English twin in the same build: every day the English reading names is on the localized page, and every UTC time the English page prints is in the localized sky list. The only differences are the English wheel caption's "noon UTC on December 4, 2026", which the localized pages do not carry, and the FAQ's "1 de enero al 31 de diciembre".

| Fact | English | Spanish | Match |
|---|---|---|---|
| Tomorrow | 5 December 2026, noon UTC | 5 de diciembre de 2026 | yes |
| Moon tomorrow | Scorpio (waning crescent) | "Mañana la Luna está en Escorpio"; casa 8 for Aries, 7 for Taurus, 1 for Scorpio | yes |
| Planets tomorrow | Mercury in Scorpio (Aries, Leo), Venus in Scorpio (Taurus, Virgo), Mars in Virgo (Gemini, Libra), Saturn retrograde in Aries (Cancer, Scorpio) | the same, "Saturno sigue retrógrado en Aries" | yes |
| Love, 4 December | Venus in Scorpio, Moon in Libra | the same bodies, signs and houses | yes |
| Career, 4 December | Mercury in Scorpio, Mars in Virgo or Saturn retrograde in Aries; Sun in Sagittarius | the same | yes |
| 2027, first date | Mars stations retrograde in Virgo, 10 January 2027, 12:59 UTC | el 10 de enero; 12:59 UTC in the sky list | yes |
| 2027 eclipses | solar in Aquarius 6 Feb (15:59), lunar in Virgo 20 Feb (23:12), lunar in Capricorn 18 Jul (16:03), solar in Leo 2 Aug (10:06), lunar in Aquarius 17 Aug (07:13) | the same days, signs and minutes | yes |
| 2027 stations | Uranus direct 8 Feb, Mercury retrograde 9 Feb, Mercury direct 3 Mar, Mars direct 1 Apr, Jupiter direct 13 Apr, Pluto retrograde 8 May, Mercury retrograde 10 Jun, Mercury direct 4 Jul, Neptune retrograde 9 Jul, Saturn retrograde 9 Aug, Uranus retrograde 15 Sep, Mercury retrograde 7 Oct, Pluto direct 18 Oct, Mercury direct 28 Oct, Neptune direct 15 Dec, Saturn direct 24 Dec | the same days and signs | yes |
| 2027 ingress | Jupiter into Virgo, 26 July 2027, 04:49 UTC | el 26 de julio; 04:49 UTC | yes |
| Three dates | 10 January, 26 July, 24 December | the same | yes |

## Findings and changes

Ten findings, all fixed at the source (`src/lib/locale-expansion/horoscope/es.ts`).

| # | Text as built | Problem | Change |
|---|---|---|---|
| 1 | 2027, "De abril a junio": "El 1 de abril Marte retoma su marcha directa en Leo. Las decisiones aplazadas sobre el placer, el romance y lo que creas por gusto pueden avanzar de nuevo. El 13 de abril Júpiter retoma su marcha directa en Leo. Las decisiones aplazadas sobre el placer, el romance y lo que creas por gusto pueden avanzar de nuevo." | The year writer chose an event's meaning with no memory of the page: the same sentence twice in one paragraph, and the opening's meaning again in the first quarter | The page remembers what it has said (`fresh.ts`, as the monthly writer does since ZOD-447): each meaning comes in a wording the page has not used, and when the wordings run out the dated fact stands alone |
| 2 | 2027, themed sections: "El 6 de febrero hay un eclipse de Sol en Acuario. Algo da un giro en las amistades, …" again under "Amor, amistad y acuerdos claros", word for word from "De enero a marzo" | Every themed section repeated the quarters' dated sentences and their meanings | The themed sections name their dates once, in one sentence: "Las fechas que cuentan aquí son el 6 de febrero (eclipse de Sol en Acuario) y el 1 de abril (Marte retoma su marcha directa en Leo)." |
| 3 | Tomorrow: "Mañana Saturno retrógrado está en Aries, en tu décima casa." (also "Saturno retrógrado está en …" on love and career) | Word order of a translation; Spanish says the planet is still retrograde | "Saturno sigue retrógrado en Aries, en tu décima casa." ("Venus sigue retrógrada" agrees) |
| 4 | Tomorrow: "Mañana la Luna está en Escorpio, … Mañana Mercurio está en Escorpio, …" | "Mañana" opened every position sentence of the page | Only the page's first position says "Mañana"; the page is about tomorrow throughout |
| 5 | Tomorrow: "La Luna en Escorpio y Mercurio en Escorpio siguen marcando el día." | The sign said twice | "La Luna y Mercurio en Escorpio siguen marcando el día." Bodies in one sign are grouped, here and in "Con la Luna y …, …" |
| 6 | Career, Cancer: "El trabajo también mira hacia el trabajo diario, los hábitos y tus rutinas." | "El trabajo … el trabajo diario" whenever the second passage falls in the sixth house | "En lo laboral, también entran en juego el trabajo diario, los hábitos y tus rutinas." (the themes are all plural lists, so "entran" agrees with every house) |
| 7 | Love, second passage: "Di lo que necesitas con una frase sencilla." on all twelve signs on 4 December | The closer rotated by sign plus house, which is the same number for every sign when the Moon is in one sign | The house's own line comes first (Taurus: "El amor también está en lo cotidiano: repartir tareas sin llevar la cuenta."), the closers only when it has been said |
| 8 | Love, Aries: "… la pareja y los acuerdos de igual a igual. La pareja pide trato de igual a igual; escucha antes de responder." | "de igual a igual" twice in two sentences whenever the seventh house's line follows its theme | "En la relación, escuchar antes de responder vale más que tener razón." |
| 9 | 2027, three dates: "el 6 de febrero (hay un eclipse de Sol en Acuario)" | A clause with a verb inside parentheses | Lunations and eclipses go in as nouns: "(eclipse de Sol en Acuario)", "(Luna llena en Leo)" |
| 10 | 2027 FAQ: "¿Cuándo se actualiza? Se recalcula cada día con el mismo cielo que usa la edición diaria." | On a year page the reader asks what the page covers | "¿Qué periodo cubre? Cubre todo 2027, del 1 de enero al 31 de diciembre, con las fechas en UTC." (the tomorrow, love and career pages keep the daily answer) |

Also: the tomorrow closer "Prepara esta noche el primer paso, y el día empezará más ligero" lost its comma before "y".

After the independent review of the pull request (head aee63623):

- 2027, "Trabajo, dinero y una autoridad que dure": the lead "En el trabajo y el dinero, mide …" was followed by the sign's line "En el trabajo, Aries rinde …" on all twelve pages. The lead now reads "Para el trabajo y el dinero, mide la capacidad, los plazos y lo que entregas, no solo las ganas." `no-repeats.test.ts` now compares a sentence's first three words without punctuation, so "En el trabajo y" and "En el trabajo," count as one opening, and fails on the old lead.
- Love, Pisces: "la confianza íntima. La confianza crece cuando …" in adjacent sentences. The eighth house's line now reads "La cercanía crece cuando hablas de lo que de verdad te importa."
- Career, Cancer: "Cáncer rinde …" and "la constancia rinde más que …" on one page. The sixth house's line now reads "Ordena procesos y plazos; la constancia cuenta más que el esfuerzo puntual."

Register (tú, no vosotros), "Venus retrógrada", "a la 01:…" against "a las …", "Luna llena" and "Luna nueva" capitalized, the contractions "al" and "del", and the dates are right. No dashes and no leftover English in the copy; no money advice, betting, health or guarantee wording (the second and eighth houses name money and debts as life areas, as every locale does). The love copy is written to an adult reader about a partner or "la otra persona" and never addresses a child; the fifth house names romance as a life area, as in English. Every one of the forty-eight pages carries "Confianza de lectura 40%" once, and the approved note "qué tan detallados" unchanged.

`src/lib/locale-expansion/horoscope/no-repeats.test.ts` now also renders the tomorrow, love, career and year writers of all five locales (the current program for every sign, every third day of 2026 to 2030 and the years 2027 to 2030) and fails if a page says a sentence twice or a paragraph opens two undated sentences with the same three words. The French and Italian year writers (held families) failed it in the same way and got the same page memory; no released page in any language changes (the weekly and monthly text of all five locales is identical before and after, checked writer against writer).

## Read again on the edition of 13 December 2026

The release waited from 4 to 13 December while main moved 44 commits (merged into the branch as 41068aa01). The forty-eight Spanish pages were built again on main 3e11e862 with this branch, on the edition of 13 December 2026 (tomorrow is 14 December), and read again: two full pages of each family in the built HTML (Libra and Capricorn tomorrow, Pisces and Aries love, Cancer and Leo career, Leo and Gemini 2027) and every passage of all twelve signs in the four families as the writers print them for this edition. The 4 December fixes are in the built text: "sigue retrógrado", "Mañana" on the first position only, bodies in one sign said together, "En lo laboral, también entran en juego", the themed sections' dates in one sentence, "¿Qué periodo cubre?", "Para el trabajo y el dinero", "La cercanía crece …" and "la constancia cuenta más …". No dash, no leftover English, and "Confianza de lectura 40%" once on each of the forty-eight pages.

| # | Seen | Problem | Fix |
|---|---|---|---|
| 1 | Tomorrow, Libra: "Eso pone en primer plano el placer, el romance y lo que creas por gusto. Dedica un rato a algo que hagas solo por gusto, sin pensar en el resultado." | The fifth house's first step said its own theme's "por gusto" again in the next sentence | "Dedica un rato a algo que hagas solo porque quieres, sin pensar en el resultado." |
| 2 | Tomorrow, Capricorn: "… el dinero, lo que posees y lo que te da estabilidad. … Con la Luna en Acuario y Venus en Escorpio, lo que te da estabilidad no siempre es lo que más se ve; …" (six 2027 pages close a quarter with the same line) | The second house's refinement echoed its own theme | "Lo importante no siempre es lo que más se ve; revisa tus prioridades con calma." |
| 3 | Career, second house: "Fíjate en qué tareas te dan estabilidad y cuáles solo te ocupan tiempo." after "… lo que te da estabilidad" | The same echo on the career page | "Fíjate en qué tareas te hacen avanzar y cuáles solo te ocupan tiempo." |
| 4 | Love, Pisces: "El clima emocional se mueve hacia el descanso, el retiro y lo que se mueve por dentro." | "se mueve" twice in one sentence | "El clima emocional se inclina hacia …" |
| 5 | 2027, all twelve pages: the first and the last quarter opened with the same frame | The writer had three opening frames for four quarters | A fourth: "Estos tres meses ponen en primer plano …" |
| 6 | 2027, Leo, "De enero a marzo": "El foco de estos meses está en el dinero, lo que posees y lo que te da estabilidad. El 10 de enero Marte se detiene … Toca revisar el dinero, lo que posees y lo que te da estabilidad … El 20 de febrero hay un eclipse de Luna en Virgo. Marca un giro en el dinero, lo que posees y lo que te da estabilidad …" | A quarter could name one house theme three times (each of the twelve pages named one theme four or five times in all), and the opening's first date was explained again in the first quarter | A quarter names each house theme once (its opening names its own) and an event is explained once on the page; a later date in a house the quarter has named stands with its date alone |
| 7 | Love, a day when Venus and the Moon are in one sign (all twelve signs ended alike on 54 of the days the test samples in 2026 to 2030, for instance on "Fíjate en si la respuesta de la otra persona hace el espacio compartido más fácil.") | The closers turned with the sign and the Moon's house, which add up to the same number for every sign; and that line was a calque | The closers turn with the sign and the day of the month, and the line reads "Escucha la respuesta de la otra persona antes de sacar conclusiones." |
| 8 | Love: "No hace falta resolverlo todo hoy; basta con no esconderlo." | "lo" pointed at nothing | "No hace falta resolverlo todo hoy; basta con no callar lo que sientes." |
| 9 | 2027, Leo, "De octubre a diciembre": "El 7 de octubre Mercurio se detiene y empieza a retroceder en Escorpio. El 18 de octubre Plutón …" | With fix 6 a date with no meaning after it said nothing of which part of life it touches | Such a date now says where it falls, in a few words and in forms that turn on the page: "…, en el terreno del hogar y la familia", "…, de nuevo en el terreno de los mensajes y el entorno", "…, en ese mismo terreno". The house is the event's own, as in the meanings. |
| 10 | 2027, all twelve pages ended on "En cada una, anota qué cambió y qué quieres mantener." | The same last sentence for every sign | A question for each sign after it, chosen not to repeat what the sign's page already says: "Y una pregunta pensada para Leo: ¿a quién le diste el mérito que le tocaba?" |

Fixes 7 to 10 came from a second reading prompted by the French and Italian review (ZOD-492). The 2027 FAQ already said which period the page covers: the built Leo page answers "¿Qué periodo cubre?" with "Cubre todo 2027, del 1 de enero al 31 de diciembre, con las fechas en UTC."

`no-repeats.test.ts` now also fails when two quarters of a year page open alike (the year writers of all five locales failed it before fix 5; the French, Italian and Russian year pages are held), when a Spanish or Portuguese quarter names one house theme twice, when a sentence on a Spanish or Portuguese tomorrow, love or career page says a word of five letters or more twice (the figures that do it on purpose aside: "de igual a igual", "deja que el juego sea juego", one's own money against "el dinero compartido"), and when a Spanish or Portuguese career page says "rinde" or "rende" more than once. A further check fails when a Spanish or Portuguese page's last sentence is the same for all twelve signs (before fixes 7 and 10: the 2027 page, the four sampled years and 54 sampled love days in Spanish; the 2027 page, the four years and five love days in Portuguese) or when a dated sentence of a 2027 quarter neither says where it falls nor is followed by its meaning (938 Spanish and 985 Portuguese sentences before fix 9, over the 2027 page and the years 2027 to 2030 of all twelve signs). Each check fails on the writers before these fixes.

Unlike the stage 1 fixes, fixes 1 and 2 can change released pages: the same first steps and refinements close the weekly and monthly pages. On this edition fix 1 changes four Spanish pages (the weekly pages of Cancer, Virgo and Libra and the monthly page of Leo) and the same four Portuguese ones. Fixes 7 to 10 change only the love and 2027 writers, so only pages this release adds. All forty-eight Spanish and Portuguese weekly and monthly pages change with this release anyway (their period links now go to the translated pages) and take a new sitemap date, 2026-12-13.

## Found and not changed

- The 2027 quarters can list several dates with no meaning once the page has used every wording of that event kind (Aries, July to September: four of eight dates carry one). Each date is still right, and a meaning is never repeated; more wordings per event kind would fill them. Since fix 9 each such date at least says where it falls.
- A quarter's heading is the Spanish writer's own choice of the most frequent house and can differ from the English heading (Leo, October to December: "mensajes y entorno" where the English repeats "Study and wider horizons"). Both rest on the same dates.
- The description says "posiciones, lunas y fechas exactas" on every period page, including tomorrow and 2027; it is shared chrome with the released weekly and monthly pages.
- A career page says "… está en Sagitario, en tu novena casa" twice when Mercury and the Sun share a sign (Aries, 13 December). Both sentences are right; "también" on the second would read better.
- With fix 6 a quarter lists more dates with no meaning (Leo, April to June: three of four). Each date is right and stands in the sky list with its time, and since fix 9 says where it falls.
- The 2027 pages still name a theme in the opening and again in the first quarter's opening when the first date falls in the quarter's main house (Leo: the second house). The English dated readings name each house theme once since 2026-12-10 (`HOUSE_THEME_ONCE_FROM`); the localized writers do it only inside a year quarter.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement and calques, and can check every number. It does not reliably catch tone, register drift between Spain and Latin America, or what a reader in Mexico City, Bogotá or Buenos Aires would find stiff. A reader who follows the tomorrow, love and career pages for one sign will meet the same advice lines often; the first reader report of odd wording should be fixed at the source.

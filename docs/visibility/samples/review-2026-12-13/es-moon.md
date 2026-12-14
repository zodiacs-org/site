# Spanish Moon pages: AI review, 2026-12-13 (ZOD-493)

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the original copy; it wrote the fixes below, so those fixes have had no second read. This is not a review by a native speaker.

**Status: released on 2026-12-14 (ZOD-493 stage 2), AI reviewed.** Stage 1 fixed the copy at the source; stage 2 released `/es/new-moon/2027-01-07/` and `/es/full-moon/2027-01-22/` through `paths` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-14). The `new-moon` entry lists only `/new-moon/2027-01-07/`, and the `full-moon` entry lists `/full-moon/2026-12-24/` (released 2026-12-03, ZOD-390, reviewed in [review-2026-12-01/es.md](../review-2026-12-01/es.md), its copy read again here) and `/full-moon/2027-01-22/`; every other Moon date stays held. The new Moon family had never been released in Spanish; this was its first release review. Both families cover 62 dates from 2026 to 2030 and later batches add dates, so the writer was read for every date, not only the two pages.

## What was read

Every visible word of these pages, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`): title, description, kicker, breadcrumb, headings, body, fact tiles, the reading confidence line, the twelve sign notes, the neighbour links, the method line, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/es/new-moon/2027-01-07/` and `/es/full-moon/2027-01-22/`, the two pages of the batch
- the next four of each family: new Moons of 6 February, 8 March, 6 April and 6 May 2027; full Moons of 20 February, 22 March, 20 April and 20 May 2027 (an annular solar eclipse, a penumbral lunar eclipse, a Moon at 0°36′ and one at 29°13′ of Scorpio)
- the live `/es/full-moon/2026-12-24/`, for consistency
- `/es/new-moon/2026-12-09/`, a date already past

A script also rendered the writer (`src/lib/locale-expansion/lunation/es.ts`) for all 124 Moons (62 full, 62 new) and every template branch: each sign, each eclipse kind in the catalog (solar annular, total and partial; lunar total, partial and penumbral), the first of a month, hours 00 and 01, Moons near a sign's edge, and dates on either side of the clock changes in Spain.

**Tense.** The English pages use a timeless present even for past dates ("On December 9 the Moon passes between Earth and the Sun"). The Spanish does the same ("La Luna nueva del 9 de diciembre de 2026 es exacta a las 00:51 UTC") and has no future forms, which a test now holds. The past new Moon of 9 December reads correctly.

## Computed facts checked against the English twin

A script compared all 124 built Spanish pages with their English twins (date in the kicker, the fact tile and the title, UTC time, degree, sign, and the second FAQ answer) and the local times of the first FAQ answer with `Intl` for Madrid and Mexico City on each date. No difference.

| Fact | English | Spanish | Match |
|---|---|---|---|
| New Moon | 7 January 2027, 20:24 UTC, 17°18′ Capricorn | 7 de enero de 2027, 20:24 UTC, 17°18′ de Capricornio | yes |
| Full Moon | 22 January 2027, 12:17 UTC (NASA JPL DE441), 2°14′ Leo | 22 de enero de 2027, 12:17 UTC, 2°14′ de Leo | yes |
| Neighbours | new: 9 Dec 2026, 6 Feb 2027; full: 24 Dec 2026, 20 Feb 2027 | 9 de diciembre de 2026, 6 de febrero de 2027; 24 de diciembre de 2026, 20 de febrero de 2027 | yes |
| FAQ local times | | new: Spain 21:24, Mexico City 14:24; full: 13:17, 06:17 | yes (`Intl`) |
| Across a clock change | | 6 April 2027, 23:51 UTC: "es la 01:51 del 7 de abril" (UTC+2) | yes |
| The dates themselves | each English path date is the UTC day of its instant | the same 124 dates | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | New Moon, every sign: "En Capricornio, la Luna nueva abre un ciclo para la responsabilidad, las metas y el tiempo. Funciona mejor con un primer paso pequeño que con una lista larga de propósitos." then "Escribe una sola intención y revísala en la Luna llena siguiente, unas dos semanas después." | The lead has just said "Es el inicio de un ciclo … fijar una intención pequeña y concreta": "ciclo" and "intención" come twice and the small first step is said twice. "abre un ciclo para" is a calque. The twelve signs' pages were the same text with three nouns changed (shingle similarity up to 0.63 between two signs) | "En Capricornio, la Luna nueva pone el acento en la responsabilidad, las metas y el tiempo. Para empezar, elige un objetivo para los próximos meses y apunta en el calendario la fecha del primer paso." and "Anota lo que decidas y revísalo en la Luna llena siguiente, unos quince días después." Each sign has its own first step (`FIRST_STEP`); the most alike two signs now share 0.31 |
| 2 | "Esta Luna nueva coincide con un eclipse de Sol, así que su efecto se suele leer como un comienzo más marcado de lo habitual." | The kind of eclipse is not named (the English says "Annular solar eclipse"); "se suele … de lo habitual" says "usual" twice; "su efecto" speaks of an effect where the page reads a tradition | "Esta Luna nueva coincide con un eclipse anular de Sol, y en astrología se lee como un comienzo más marcado de lo habitual." Lunar: "Esta Luna llena coincide con un eclipse penumbral de Luna, y en astrología se lee como un cierre más rotundo de lo habitual." (total, parcial, anular, penumbral) |
| 3 | Sagittarius topic "el sentido, los viajes y las creencias" | "el sentido" alone is vague | "el sentido de las cosas, los viajes y las creencias", as the other three languages say it. Held pages only |
| 4 | Method line on the 2027 full Moons, 22 January included: "El momento exacto y la posición se calculan con el motor astronómico del sitio. Las horas están en UTC." | Those pages print NASA JPL's instant (DE441), and the English twin says so under the time: "This time is NASA JPL's, from its DE441 ephemeris." The line named the engine as the source of a time that is NASA's | Decided on 14 December 2026 by the session, under Dias's delegation of that day: where the page prints NASA's instant, by the English page's rule (the catalog event carries `committed`), "La posición se calcula con el motor astronómico del sitio. El momento exacto es el de NASA JPL, tomado de sus efemérides DE441. Las horas están en UTC." The English sentence's "This time" becomes "El momento exacto", the label of the time's own tile, because the line sits at the foot of the page. Where the time is the engine's the line is unchanged. `lunation-copy.test.ts` holds both |

The tú register, "a la 01:28" and "a las 20:24", "en la España peninsular, que en esa fecha va una hora por delante de UTC", "Confianza de lectura 40%" and the sign prepositions ("a 17°18′ de Capricornio", "En Capricornio") are right. Titles are 50 characters or fewer before the site name, descriptions 160 or fewer. No dashes or leftover English, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

**The live page.** `/es/full-moon/2026-12-24/` changes in one place, with the release: its next full Moon link goes to `/es/full-moon/2027-01-22/` in place of the English page, without the English-only `hreflang`. The full Moon reading, the lead and the FAQ are as released, and the eclipse note and the Sagittarius topic do not reach it.

**Two more live pages.** With the release, `/es/full-moon-calendar/` links its 2026-12-24 and 2027-01-22 rows to the Spanish pages, without the English-only `hreflang` and title, and its note under the first year reads "Las fechas con enlace abren la página del evento, en inglés si aún no está traducida." (was "Las fechas con enlace abren la página del evento, por ahora en inglés."), since a linked date no longer always opens in English. `/es/moon-phase/` gains a list of the Spanish Moon pages the record releases, under the heading "Calendario lunar" (the Moon pages' own breadcrumb) and with their calendar link. Listed there, each stays three clicks from the homepage after the Today page's list of the coming month has passed its date; `scripts/check-dist.mjs` now checks that for every translated Moon page in the sitemap.

**Decided on 14 December 2026.** Two decisions on these pages were taken by the session under Dias's delegation of 14 December 2026. The method line now names the source of the time the page prints (fix 4): `/es/full-moon/2027-01-22/` prints NASA's 12:17 UTC (12:17:23, the engine in the same minute) and says so; the live `/es/full-moon/2026-12-24/` and the new `/es/new-moon/2027-01-07/` print the engine's instants (01:28 and 20:24 UTC; NASA's table has no row for either) and keep the engine line. On 15 October 2027 the page prints NASA's 13:47; the engine instant NASA's table keeps beside it, 13:46:59.502, would print 13:46 (sky.json since its DE440 rebuild of 2026-11-23, and the October 2027 monthly catalog the page is named by, now give 13:47:00.655), and the line names NASA there too. The reading confidence note already has the approved "qué tan detallados" and stays as it is. So no live Spanish page changes with these decisions; the 22 January page is new in this batch.

## Found and not changed

- The method line says "Las horas están en UTC." while the first FAQ answer gives Spanish and Mexican times, each labelled. Left: method wording.
- The full Moon pages of two signs still share most of their reading (shingle similarity up to 0.70). That is the released wording; it stays under the 0.75 ceiling the horoscope program uses, and the test now holds it there.
- The reading confidence note ("La cifra dice qué tan detallados son los datos de la lectura") already uses the words Dias approved for the daily horoscope on 3 December 2026 (ZOD-416). Checked again on 14 December 2026 under the decision below; unchanged.
- The breadcrumb's "Calendario lunar" links to the full Moon calendar, whose title is "Calendario de lunas llenas", on new Moon pages too (the English new Moon page's parent is Sky events). That is the shared component's design (`LocalizedLunationPage.astro`); left.
- The Moon pages are shorter than the English: no traditional name ("Wolf Moon"), no distance or supermoon note, no five-city time table, no planets nearby or stations to come. Their structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, repeats and calques, and a script can check every number. It does not reliably catch tone, or what a reader in Madrid or Mexico City would find odd in an astrology reading. The fixes above were written by the same pass that reviewed them. The first reader report of odd wording should be fixed at the source.

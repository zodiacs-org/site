# Portuguese Moon pages: AI review, 2026-12-13 (ZOD-493)

Reviewer: an AI review pass, reading as a demanding native editor would (Brazilian Portuguese as the site writes it, with você). It did not write the original copy; it wrote the fixes below, so those fixes have had no second read. This is not a review by a native speaker.

**Status: released on 2026-12-14 (ZOD-493 stage 2), AI reviewed.** Stage 1 fixed the copy at the source; stage 2 released `/pt/new-moon/2027-01-07/` and `/pt/full-moon/2027-01-22/` through `paths` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-14). The `new-moon` entry lists only `/new-moon/2027-01-07/`, and the `full-moon` entry lists `/full-moon/2026-12-24/` (released 2026-12-03, ZOD-390, reviewed in [review-2026-12-01/pt.md](../review-2026-12-01/pt.md), its copy read again here) and `/full-moon/2027-01-22/`; every other Moon date stays held. The new Moon family had never been released in Portuguese; this was its first release review. Both families cover 62 dates from 2026 to 2030 and later batches add dates, so the writer was read for every date, not only the two pages.

## What was read

Every visible word of these pages, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`): title, description, kicker, breadcrumb, headings, body, fact tiles, the reading confidence line, the twelve sign notes, the neighbour links, the method line, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/pt/new-moon/2027-01-07/` and `/pt/full-moon/2027-01-22/`, the two pages of the batch
- the next four of each family: new Moons of 6 February, 8 March, 6 April and 6 May 2027; full Moons of 20 February, 22 March, 20 April and 20 May 2027 (an annular solar eclipse, a penumbral lunar eclipse, a Moon at 0°36′ and one at 29°13′ of Scorpio)
- the live `/pt/full-moon/2026-12-24/`, for consistency
- `/pt/new-moon/2026-12-09/`, a date already past, at 00:51 UTC

A script also rendered the writer (`src/lib/locale-expansion/lunation/pt.ts`) for all 124 Moons (62 full, 62 new) and every template branch: each sign, each eclipse kind in the catalog (solar annular, total and partial; lunar total, partial and penumbral), the first of a month, hours 00 and 01, Moons near a sign's edge, and dates on either side of the clock changes in Portugal.

**Tense.** The English pages use a timeless present even for past dates. The Portuguese does the same ("A Lua nova de 9 de dezembro de 2026 é exata à 00:51 UTC") and has no future forms, which a test now holds. The past new Moon of 9 December reads correctly.

## Computed facts checked against the English twin

A script compared all 124 built Portuguese pages with their English twins (date in the kicker, the fact tile and the title, UTC time, degree, sign, and the second FAQ answer) and the local times of the first FAQ answer with `Intl` for São Paulo and Lisbon on each date. No difference.

| Fact | English | Portuguese | Match |
|---|---|---|---|
| New Moon | 7 January 2027, 20:24 UTC, 17°18′ Capricorn | 7 de janeiro de 2027, 20:24 UTC, 17°18′ de Capricórnio | yes |
| Full Moon | 22 January 2027, 12:17 UTC (NASA JPL DE441), 2°14′ Leo | 22 de janeiro de 2027, 12:17 UTC, 2°14′ de Leão | yes |
| Neighbours | new: 9 Dec 2026, 6 Feb 2027; full: 24 Dec 2026, 20 Feb 2027 | 9 de dezembro de 2026, 6 de fevereiro de 2027; 24 de dezembro de 2026, 20 de fevereiro de 2027 | yes |
| FAQ local times | | new: Brasília 17:24, Portugal 20:24; full: 09:17, 12:17 | yes (`Intl`) |
| Across a clock change | | 6 April 2027, 23:51 UTC: Portugal "00:51 do dia 7 de abril" (summer time) | yes |
| Fixed offsets the FAQ states | | "três horas a menos que o UTC, sem horário de verão desde 2019"; Portugal "UTC no inverno, uma hora a mais no verão" | yes on all 124 dates; a test now holds both |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | New Moon, every sign: "Em Capricórnio, a Lua nova abre um ciclo para a responsabilidade, as metas e o tempo. Funciona melhor com um primeiro passo pequeno do que com uma lista longa de metas." then "Escreva uma única intenção e volte a ela na Lua cheia seguinte, umas duas semanas depois." | "metas" twice in two lines on the Capricorn pages; after the lead's "É o começo de um ciclo … definir uma intenção pequena e concreta", "ciclo" and "intenção" come twice and the small first step is said twice; "abre um ciclo para" and "Funciona melhor com" are calques. The twelve signs' pages were the same text with three nouns changed (shingle similarity up to 0.64 between two signs) | "Em Capricórnio, a Lua nova chama a atenção para a responsabilidade, as metas e o tempo. Na prática, escolha um objetivo para os próximos meses e marque no calendário a data do primeiro passo." and "Anote o que você decidir e volte a isso na Lua cheia seguinte, uns quinze dias depois." Each sign has its own first step (`FIRST_STEP`); the most alike two signs now share 0.31 |
| 2 | "Esta Lua nova coincide com um eclipse solar, por isso costuma ser lida como um começo mais marcado do que o normal." | The kind of eclipse is not named; "costuma … do que o normal" says "usual" twice; "começo" repeats the lead | "Esta Lua nova coincide com um eclipse solar anular, e na astrologia ela é lida como um início mais marcado do que o normal." Lunar: "Esta Lua cheia coincide com um eclipse lunar penumbral, e na astrologia ela é lida como um fechamento mais forte do que o normal." (total, parcial, anular, penumbral) |
| 3 | Breadcrumb "Calendário de luas cheias / Lua nova em Capricórnio" | On a new Moon page it reads as if the new Moon were one of the full Moons | "Calendário lunar", as the Spanish, French and Italian pages say. The link still opens the full Moon calendar. This changes the live 2026-12-24 page (below) |
| 4 | "A Lua nova de 9 de dezembro de 2026 é exata às 00:51 UTC" (also the full Moon of 19 June 2027 at 00:44) | Zero hour is singular, as one o'clock is ("à zero hora", "à 01:28", which the writer already did) | "é exata à 00:51 UTC", in the lead, the description and the FAQ |
| 5 | Scorpio's topic, on every Scorpio full and new Moon page: "a confiança, o que é dividido e o que se transforma" | Found by the independent review of the batch (2026-12-14): "dividido" also reads as "split"; the meaning is what two people share, as the English Scorpio themes say ("shared money, trust") and the other three languages do ("lo compartido", "ce qui se partage", "ciò che si condivide") | "a confiança, o que é compartilhado e o que se transforma". No released page shows it: the released Moons are in Cancer, Capricorn and Leo |
| 6 | Method line on the 2027 full Moons, 22 January included: "O momento exato e a posição são calculados pelo motor astronômico do site. Os horários estão em UTC." | Those pages print NASA JPL's instant (DE441), and the English twin says so under the time: "This time is NASA JPL's, from its DE441 ephemeris." The line named the engine as the source of a time that is NASA's | Decided on 14 December 2026 by the session, under Dias's delegation of that day: where the page prints NASA's instant, by the English page's rule (the catalog event carries `committed`), "A posição é calculada pelo motor astronômico do site. O momento exato é o do JPL da NASA, tirado de suas efemérides DE441. Os horários estão em UTC." "This time" becomes "O momento exato", the label of the time's own tile, because the line sits at the foot of the page; "do JPL da NASA" as the Portuguese birth chart page writes it. Where the time is the engine's the line is unchanged. `lunation-copy.test.ts` holds both |

The você register, "à 01:28" and "às 20:24", "No horário de Brasília", "Confiança da leitura 40%" and the sign prepositions ("a 17°18′ de Capricórnio", "Em Capricórnio") are right. Titles are 50 characters or fewer before the site name, descriptions 160 or fewer. No dashes or leftover English, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

**The live page.** `/pt/full-moon/2026-12-24/` changes in two places. The review's fix: the breadcrumb reads "Calendário lunar" where it read "Calendário de luas cheias", in the visible link, its `aria-label` and the structured data's breadcrumb. With the release, its next full Moon link goes to `/pt/full-moon/2027-01-22/` in place of the English page. Nothing else on it changes.

**Two more live pages.** With the release, `/pt/full-moon-calendar/` links its 2026-12-24 and 2027-01-22 rows to the Portuguese pages, without the English-only `hreflang` and title, and its note under the first year reads "As datas com link abrem a página do evento, em inglês se ainda não estiver traduzida." (was "As datas com link abrem a página do evento, por enquanto em inglês."), since a linked date no longer always opens in English. `/pt/moon-phase/` gains a list of the Portuguese Moon pages the record releases, under the heading "Calendário lunar" (the Moon pages' own breadcrumb) and with their calendar link. Listed there, each stays three clicks from the homepage after the Today page's list of the coming month has passed its date; `scripts/check-dist.mjs` now checks that for every translated Moon page in the sitemap.

**Decided on 14 December 2026.** Two decisions on these pages were taken by the session under Dias's delegation of 14 December 2026. The method line now names the source of the time the page prints (fix 6): `/pt/full-moon/2027-01-22/` prints NASA's 12:17 UTC (12:17:23, the engine in the same minute) and says so; the live `/pt/full-moon/2026-12-24/` and the new `/pt/new-moon/2027-01-07/` print the engine's instants (01:28 and 20:24 UTC; NASA's table has no row for either) and keep the engine line. On 15 October 2027 the page prints NASA's 13:47; the engine instant NASA's table keeps beside it, 13:46:59.502, would print 13:46 (sky.json since its DE440 rebuild of 2026-11-23, and the October 2027 monthly catalog the page is named by, now give 13:47:00.655), and the line names NASA there too. The reading confidence note already has the approved "o quanto são detalhados" and stays as it is. So no live Portuguese page changes with these decisions; the 22 January page is new in this batch.

## Found and not changed

- The method line says "Os horários estão em UTC." while the first FAQ answer gives Brasília and Portugal times, each labelled. Left: method wording.
- The breadcrumb's "Calendário lunar" is broader than the title of the page it opens ("Calendário de luas cheias 2026 a 2030"), as in the other three languages; the English new Moon page's parent is Sky events. The shared component decides where the crumb points (`LocalizedLunationPage.astro`); left.
- The full Moon pages of two signs still share most of their reading (shingle similarity up to 0.70). That is the released wording; it stays under the 0.75 ceiling the horoscope program uses, and the test now holds it there.
- The reading confidence note ("O número diz o quanto são detalhados os dados da leitura") already uses the words Dias approved for the daily horoscope on 3 December 2026 (ZOD-416). Checked again on 14 December 2026 under the decision below; unchanged.
- The Moon pages are shorter than the English: no traditional name, no distance or supermoon note, no five-city time table, no planets nearby or stations to come. Their structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, repeats and calques, and a script can check every number. It does not reliably catch tone, or what a reader in São Paulo or Lisbon would find odd in an astrology reading. The fixes above were written by the same pass that reviewed them. The first reader report of odd wording should be fixed at the source.

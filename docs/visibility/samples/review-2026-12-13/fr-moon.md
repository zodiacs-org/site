# French Moon pages: AI review, 2026-12-13 (ZOD-493)

Reviewer: an AI review pass, reading as a demanding native editor would (French as the site writes it: tu, "Nouvelle Lune" and "Pleine Lune" with capitals, the narrow no-break space before high punctuation). It did not write the original copy; it wrote the fixes below, so those fixes have had no second read. This is not a review by a native speaker.

**Status: released on 2026-12-14 (ZOD-493 stage 2), AI reviewed.** Stage 1 fixed the copy at the source; stage 2 released `/fr/new-moon/2027-01-07/` and `/fr/full-moon/2027-01-22/` through `paths` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-14). The `new-moon` entry lists only `/new-moon/2027-01-07/`, and the `full-moon` entry lists `/full-moon/2026-12-24/` (released 2026-12-03, ZOD-390, reviewed in [review-2026-12-01/fr.md](../review-2026-12-01/fr.md), its copy read again here) and `/full-moon/2027-01-22/`; every other Moon date stays held. The new Moon family had never been released in French; this was its first release review. Both families cover 62 dates from 2026 to 2030 and later batches add dates, so the writer was read for every date, not only the two pages.

## What was read

Every visible word of these pages, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`): title, description, kicker, breadcrumb, headings, body, fact tiles, the reading confidence line, the twelve sign notes, the neighbour links, the method line, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/fr/new-moon/2027-01-07/` and `/fr/full-moon/2027-01-22/`, the two pages of the batch
- the next four of each family: new Moons of 6 February, 8 March, 6 April and 6 May 2027; full Moons of 20 February, 22 March, 20 April and 20 May 2027 (an annular solar eclipse, a penumbral lunar eclipse, a Moon at 0°36′ and one at 29°13′ of Scorpio)
- the live `/fr/full-moon/2026-12-24/`, for consistency
- `/fr/new-moon/2026-12-09/`, a date already past

A script also rendered the writer (`src/lib/locale-expansion/lunation/fr.ts`) for all 124 Moons (62 full, 62 new) and every template branch: each sign, each eclipse kind in the catalog (solar annular, total and partial; lunar total, partial and penumbral), the first of a month ("1er"), hours 00 and 01, Moons near a sign's edge, and dates between the clock changes in North America and in Europe, which fall on different Sundays.

**Tense.** The English pages use a timeless present even for past dates. The French does the same ("La Nouvelle Lune du 9 décembre 2026 est exacte à 00:51 UTC") and has no future forms, which a test now holds. The past new Moon of 9 December reads correctly.

## Computed facts checked against the English twin

A script compared all 124 built French pages with their English twins (date in the kicker, the fact tile and the title, UTC time, degree, sign, and the second FAQ answer) and the local times of the first FAQ answer with `Intl` for Paris and Montreal (Québec) on each date. No difference.

| Fact | English | French | Match |
|---|---|---|---|
| New Moon | 7 January 2027, 20:24 UTC, 17°18′ Capricorn | 7 janvier 2027, 20:24 UTC, 17°18′ du Capricorne | yes |
| Full Moon | 22 January 2027, 12:17 UTC (NASA JPL DE441), 2°14′ Leo | 22 janvier 2027, 12:17 UTC, 2°14′ du Lion | yes |
| Neighbours | new: 9 Dec 2026, 6 Feb 2027; full: 24 Dec 2026, 20 Feb 2027 | 9 décembre 2026, 6 février 2027; 24 décembre 2026, 20 février 2027 | yes |
| FAQ local times | | new: France and Belgium 21:24, Québec 15:24; full: 13:17, 07:17 | yes (`Intl`) |
| Between the clock changes | | 22 March 2027, 10:43 UTC: France "une heure d’avance (heure d’hiver)", 11:43; Québec "quatre heures de retard (heure d’été)", 06:43 | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | New Moon, every sign: "En Capricorne, la Nouvelle Lune ouvre un cycle pour les responsabilités, les objectifs et le temps long. Mieux vaut un premier petit pas qu’une longue liste de bonnes résolutions." then "Note une seule intention et reviens-y à la Pleine Lune suivante, environ deux semaines plus tard." | The lead has just said "Elle ouvre un cycle d’environ quatre semaines, le moment classique pour poser une intention modeste et concrète": "ouvre un cycle" and "intention" come twice and the small first step is said twice; "un cycle pour" is a calque. The twelve signs' pages were the same text with three nouns changed (shingle similarity up to 0.62 between two signs) | "En Capricorne, la Nouvelle Lune met l’accent sur les responsabilités, les objectifs et le temps long. Pour commencer, fixe un cap pour les prochains mois et inscris dans ton agenda la date du premier pas." and "Note ce que tu décides et reviens-y à la Pleine Lune suivante, une quinzaine de jours plus tard." Each sign has its own first step (`FIRST_STEP`); the most alike two signs now share 0.33 |
| 2 | "Cette Nouvelle Lune coïncide avec une éclipse de Soleil : on la lit d’ordinaire comme un départ plus marqué que d’habitude." | The kind of eclipse is not named; "d’ordinaire … que d’habitude" says "usual" twice | "Cette Nouvelle Lune coïncide avec une éclipse annulaire de Soleil : en astrologie, on y lit un départ plus marqué que d’habitude." Lunar: "Cette Pleine Lune coïncide avec une éclipse pénombrale de Lune : en astrologie, on y lit une clôture plus nette que d’habitude." (totale, partielle, annulaire, pénombrale) |
| 3 | "Pleine Lune en Cancer : 24 décembre 2026", "Confiance de lecture 40 %", "À quelle heure a lieu la Pleine Lune du 24 décembre 2026 ?" with an ordinary space | The released French horoscopes and Today put a narrow no-break space (U+202F) before : ; ? ! and % (`frenchSpacing`, ZOD-416); here a line could break before the colon or question mark | The writer's output goes through the same `frenchSpacing` (now exported from `horoscope/fr.ts`, unchanged). The text reads the same; the space no longer breaks. `copy.test.ts` expects "Confiance de lecture 40 %", as its horoscope test already did |
| 4 | Full Moon: "C’est le bon moment pour constater des résultats, finir ce qui traînait et dire tout haut ce que tu sais déjà." | The lead has just said "C’est le moment le plus lumineux du cycle" | "Elle invite à constater des résultats, à finir ce qui traînait et à dire tout haut ce que tu sais déjà." |
| 5 | Link "Calendrier des Pleines Lunes" | The page it opens is "Calendrier des pleines lunes 2026 à 2030" | "Calendrier des pleines lunes" |

The tu register, "à 17°18′ du Capricorne", "En Capricorne", "1er" for the first of a month, "heure d’hiver" and "heure d’été" and "Confiance de lecture 40 %" are right. Titles are 50 characters or fewer before the site name, descriptions 160 or fewer. No dashes or leftover English, nothing about money advice, betting, health or guarantees, nothing romantic about minors.

**The live page.** `/fr/full-moon/2026-12-24/` changes in three ways: the narrow no-break space before every ":" "?" and "%" (title, lead, the second reading paragraph, all twelve sign notes, the confidence line and the three FAQ questions; the words do not change); the reading's second sentence is now "Elle invite à constater des résultats, à finir ce qui traînait et à dire tout haut ce que tu sais déjà."; and the calendar link reads "Calendrier des pleines lunes". With the release, its next full Moon link also goes to `/fr/full-moon/2027-01-22/` in place of the English page.

**Two more live pages.** With the release, `/fr/full-moon-calendar/` links its 2026-12-24 and 2027-01-22 rows to the French pages, without the English-only `hreflang` and title, and its note under the first year reads "Les dates avec un lien ouvrent la page de l’événement, en anglais si elle n’est pas encore traduite." (was "Les dates avec un lien ouvrent la page de l’événement, pour l’instant en anglais."), since a linked date no longer always opens in English. `/fr/moon-phase/` gains a list of the French Moon pages the record releases, under the heading "Calendrier lunaire" (the Moon pages' own breadcrumb) and with their calendar link. Listed there, each stays three clicks from the homepage after the Today page's list of the coming month has passed its date; `scripts/check-dist.mjs` now checks that for every translated Moon page in the sitemap.

## Found and not changed

- **Needs Dias's yes (claim wording).** The method line says "Le moment exact et la position sont calculés par le moteur astronomique du site." For the 2027 full Moons, 22 January included, the instant printed is NASA JPL's, from DE441, and the English twin says so. On 22 January the site engine's instant is 1.5 s earlier, the same minute; over the twelve 2027 full Moons the two differ by up to 3.4 s, and on 15 October 2027 the minute itself differs (NASA 13:47, engine 13:46; `src/data/nasa-event-times-2027.json`). A fix is a change to how accuracy is described, so it waits.
- The method line says "Les heures sont en UTC." while the first FAQ answer gives French and Québec times, each labelled. Left: method wording.
- The reading confidence note says "à quel point les données de la lecture sont spécifiques": "spécifiques" is a calque ("détaillées" would be more natural). Left: disclaimer wording, which needs Dias's yes.
- Full Moon pages still lean on the colon: one in the lead, one in the eclipse note where there is one, one in "Inutile de prendre de grandes décisions le jour même : …". Grammatical; left once fix 4 took out the one in between.
- The breadcrumb's "Calendrier lunaire" opens the full Moon calendar on new Moon pages too; the English new Moon page's parent is Sky events. The shared component decides where the crumb points (`LocalizedLunationPage.astro`); left.
- The full Moon pages of two signs still share most of their reading (shingle similarity up to 0.69). That is the released wording; it stays under the 0.75 ceiling the horoscope program uses, and the test now holds it there.
- Outside this job: the French zodiac dates page (`src/lib/locale-expansion/zodiac-dates/fr.ts`) does not use `frenchSpacing` either.
- The Moon pages are shorter than the English: no traditional name, no distance or supermoon note, no five-city time table, no planets nearby or stations to come. Their structured data says `dateModified` 2026-10-16, the English 2026-11-23.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, repeats and calques, and a script can check every number. It does not reliably catch tone, or what a reader in Lyon, Brussels or Montreal would find odd in an astrology reading. The fixes above were written by the same pass that reviewed them. The first reader report of odd wording should be fixed at the source.

# French weekly and monthly horoscopes: AI review, 2026-12-04 (ZOD-447)

**Status: released on 2026-12-04 (ZOD-447 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-weekly` and `horoscope-monthly` for `fr` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-04). The love family and the other periods stay held. Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (French as the site writes it: tu, a narrow no-break space before « : ; ? ! % »). It did not write the copy. This is not a review by a native speaker.

## What was read

The twenty-four French pages of the two families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`) for the week of 30 November to 6 December 2026 and the month of December 2026: title, description, kicker, breadcrumb, headings, body, the reading confidence line, the sky list, the method line, the period switch, the link labels, the FAQ and the structured data. Each was read beside its English twin in the same build.

- `/fr/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/weekly/` beside `/horoscopes/{sign}/weekly/`
- `/fr/horoscopes/{sign}/monthly/` beside `/horoscopes/{sign}/monthly/`

The pages change every week and every month, so every sentence the writers can print was read as well, not only this week's and this month's text. A script rendered the weekly and monthly writers (`src/lib/locale-expansion/horoscope/fr.ts`) for all twelve signs over synthetic months holding every event kind: each planet's ingress into every sign (the fast planets, Jupiter and the slow planets), retrograde and direct stations for every planet but the Sun, new and full Moons, solar and lunar eclipses, and the five aspects with both bodies in one house and in two, with the Sun and the Moon as either body; the weekly opening with and without a midweek Moon, in one month and across two; the first of a month in every date; and the chrome (titles, descriptions, FAQ, sky rows) for every sign and for months that elide ("d’avril", "d’octobre"). Every distinct sentence was read (1,860 before the fixes; 537 shapes once house, sign, planet and date are set aside).

## Computed facts checked against the English twin

| Fact | English | French | Match |
|---|---|---|---|
| Week | 2026-11-30 to 2026-12-06 (Monday to Sunday, UTC) | du 30 novembre au 6 décembre | yes |
| Moon through the week | noon-UTC positions: Leo (Mon 30 Nov), Libra (Thu 3 Dec), Scorpio (Sun 6 Dec) | Lion; "Jeudi, elle est déjà dans le secteur …"; "La semaine s’achève avec la Lune dans le secteur …" | yes. Snapshots, not ingresses: no day is named for an ingress (`weekly-opening.test.ts`) |
| Sun trine Saturn | 30 Nov 2026, 06:05 UTC | 30 novembre, à 06:05 UTC | yes |
| Houses (weekly) | Aries: Moon 5, 7, 8; Sun trine Saturn joins 9 and 1 | Aries: maison 5, 7, 8; voyages et études, image | yes, and Taurus, Virgo, Scorpio by hand |
| Month | December 2026 | décembre 2026 | yes |
| New Moon | 9 Dec, 00:51 UTC, Sagittarius | 9 décembre, à 00:51 UTC, Sagittaire | yes |
| Full Moon | 24 Dec, 01:28 UTC, Cancer | 24 décembre, à 01:28 UTC, Cancer | yes |
| Stations | Saturn direct 10 Dec (Aries), Neptune direct 12 Dec (Aries), Jupiter retrograde 13 Dec (Leo) | the same days and signs; 23:31, 22:18, 00:56 UTC in the sky list | yes |
| Ingresses | Venus into Scorpio 4 Dec, Mercury into Sagittarius 6 Dec, Sun into Capricorn 21 Dec, Mercury into Capricorn 25 Dec | the same | yes |
| Aspects in the sky list | the month's transit catalog (`transitsFor`), which the English page is written from | the same thirteen at the same minutes | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source, `horoscope/fr.ts`) |
|---|---|---|---|
| 1 | "… à partir du ciel calculé : écrit …", "Quelle semaine couvre-t-il ?", "Deux domaines sont en jeu : …" (149 places) | An ordinary space before « : ; ? ! », so a line can start with the mark; the released French daily copy and the shared labels already use U+202F | U+202F before those marks in everything the module renders (`frenchSpacing` at export, as `daily-copy/fr.ts`); the confidence label already had it |
| 2 | Weekly opening: "… s’ouvre avec la Lune en Lion, qui éclaire le plaisir, les amours et ce que tu crées par goût. Jeudi, elle est déjà dans le secteur du couple et des accords d’égal à égal. La semaine se termine dans le secteur des ressources partagées, des dettes et de la confiance intime." | The three full house lists are printed again, word for word, by the next three passages ("Les premiers jours, porte ton attention sur le plaisir, les amours et …"); "la semaine se termine dans le secteur" makes the week sit in a sector | "… s’ouvre avec la Lune en Lion, dans le secteur du plaisir et de la créativité. Jeudi, elle est déjà dans le secteur du couple. La semaine s’achève avec la Lune dans le secteur des ressources partagées." (short forms, the Moon as subject; still no ingress day) |
| 3 | Monthly opening: "Ton signe solaire est lu comme la première maison, à la manière des horoscopes mensuels." | States a rule about every monthly horoscope; it is this site's method (batch 4 fixed the same in Spanish) | "Les maisons sont comptées depuis ton signe solaire, qui occupe la première maison." |
| 4 | December, Aries, "Changements de signe": "… Mercure entre en Sagittaire. Pendant les semaines qui suivent, l’attention se porte sur les voyages … Le 21 décembre, le Soleil entre en Capricorne. Pendant les semaines qui suivent, l’attention se porte sur la carrière …" | The same sentence frame twice in one paragraph: the check against repeats compared whole sentences, so a different house let the same wording through | The check compares the wording, not the house (`variantKey`); the fast-planet ingress has two more wordings ("Jusqu’au prochain changement de signe, l’accent est mis sur …", "Pour quelques semaines, … passent au premier plan.") so a month of five ingresses never runs out |
| 5 | "Le projecteur se déplace vers les ressources partagées …" | A calque of "the spotlight shifts" | "Les projecteurs se tournent vers …" |
| 6 | Sky list: "Le Soleil entre en Capricorne", "Saturne reprend sa marche directe en Bélier" beside "Soleil trigone Jupiter", "Nouvelle Lune en Sagittaire" | One list, two grammars: sentences with and without the article among noun rows | Nouns throughout: "Entrée du Soleil en Capricorne", "Entrée d’Uranus en …", "Station directe de Saturne en Bélier", "Station rétrograde de Jupiter en Lion" |
| 7 | FAQ: "Chaque phrase renvoie à la donnée sur laquelle elle s’appuie" | The sentences do not cite anything; the list under the reading does (batch 4 fixed the same in Spanish) | "Chaque phrase s’appuie sur une donnée du ciel, et la liste qui suit la lecture les donne toutes ; …" |

Read and right: the tu register throughout; the article and gender of every sign ("le Bélier", "la Vierge", "les Gémeaux", "les Poissons" with plural verbs in "Pour les Gémeaux, …"); contractions and elisions in every template ("du foyer", "aux amitiés", "d’Uranus", "Horoscope Bélier d’avril 2027"); "1er" on the first of a month in the text, the sky list, the title and the kicker; "Nouvelle Lune" and "Pleine Lune" capitalized as the released French full Moon page writes them; "carré", "trigone", "sextile", "s’oppose à", "forme une conjonction avec"; "retires-en" (the euphonic s is right). No dashes, no leftover English; nothing about money advice, betting, health or guarantees (the second and eighth houses name money and debts as life areas, as every locale does); nothing romantic aimed at minors (the fifth house names "les amours" as a life area, as in English). Every one of the twenty-four pages carries "Confiance de lecture 40 %" once, with its approved note.

## Independent review correction (B1)

The independent review of #1358 found that the "Aspects exacts" paragraph still repeated itself on all twelve December pages: the frame "Deux domaines sont en jeu : …" four times, and "Les deux domaines se frottent : ajuste l’un avant de forcer l’autre." twice (two squares). Stage 1 keyed an aspect's wording by the whole sentence, houses included, so two aspects of one type never collided. An aspect's meaning is now a frame (its houses) and a tone (its type), each chosen from its own set by wording, not house (`src/lib/locale-expansion/horoscope/fresh.ts`): four frames for two houses, three for one, three tones per aspect type, each opening on different words; the dated fact always stays, and a meaning the page has used up is left out. Two eclipses in one month also shared a pool only per type ("Un tournant pour …" twice); they now share one. `horoscope/no-repeats.test.ts` now renders every catalog month from 2026 to 2030 for all twelve signs in es, pt, fr, it and ru, with the monthly writer and with weeks cut from the same catalog for the weekly writer, and fails if a page says a sentence twice or a paragraph opens two undated sentences with the same three words.

Leo, December 2026, as built: "Le 4 décembre, à 07:02 UTC, Mercure forme un carré avec Jupiter. Deux domaines sont en jeu : d’un côté le foyer, la famille et ta vie privée, de l’autre ton image, tes initiatives et ta façon de te présenter. Une tension demande un réglage plutôt qu’un passage en force. Le 4 décembre, à 19:28 UTC, Mars forme un carré avec Uranus. L’aspect relie tes valeurs, ce que tu possèdes et ce qui te rassure aux amitiés, aux groupes et à tes projets d’avenir. Mieux vaut corriger un détail que pousser plus fort. Le 7 décembre, à 10:15 UTC, Mercure forme un trigone avec Neptune. Le lien se fait entre le plaisir et les études. Tout s’enchaîne plus facilement que d’habitude : profites-en pour avancer. Le 8 décembre, à 10:29 UTC, Mercure s’oppose à Uranus. D’une part le plaisir, les amours et ce que tu crées par goût, d’autre part les amitiés, les groupes et tes projets d’avenir : les deux sont concernés. Plutôt que de choisir un camp, cherche ce qui peut satisfaire l’un et l’autre."

The second independent review noted that the opposition pair said "les deux" in two sentences in a row ("… : les deux sont concernés. Plutôt que de choisir un camp, cherche ce qui peut satisfaire les deux."); the tone now ends "… satisfaire l’un et l’autre."

## Found and not changed

For the owner (disclaimer wording, not changed here): none. The reading confidence note ("… à quel point les données de la lecture sont détaillées …") is the approved wording on main.

For a later job:

- The monthly "Aspects exacts" section writes only the month's first four aspects (this December, 4 to 8 December), while the sky list holds all of them. The same structural point is recorded for Spanish and Portuguese; a heading such as "Premiers aspects exacts du mois", or a choice by weight, is left for a decision.
- The weekly kicker prints "30 novembre 2026 · 6 décembre 2026", the shared kicker of every locale.
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.

Live pages: the module's exports that live pages read (`THEME` and `of` on the French full Moon page, the confidence label and note on the daily pages) did not change, and the built text of every live page outside the two families is unchanged before and after (frozen-clock comparison).

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, typography and calques, and can check every number. It does not reliably catch tone, or what a reader in Lyon, Brussels or Montreal would find stiff; the house themes in particular are short lists that a native editor may want to phrase differently. Templated copy also repeats: a reader who follows the week and the month for one sign will meet the same advice lines often. The first reader report of odd wording should be fixed at the source.

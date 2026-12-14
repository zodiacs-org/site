# German core Learn articles: editorial review, 2026-12-14

Linear: ZOD-552. Branch: `claude/de-learn-core-27`.

Scope: the 27 core Learn articles (10 planets, 12 houses, 5 aspects), written in
`docs/i18n/staging/de/learn/{planets,houses,aspects}/`, one file per English twin in
`src/content/learn/`. About 19,600 German words, frontmatter included.

Method: each article was written natively in German from its English twin (same
facts, same sections, same links, new sentences), then edited by a second pass that
read every file beside its English source. Both passes were AI passes. **This is not
a native human review.** The staging checklist (`CHECKLIST.md`) still asks for a
native speaker before anything is released.

Verdict: **natively written and ready for a native read.** Register is `du`
throughout, terminology follows `COPY-DECK.md` and `glossary.json` (Geburtshoroskop,
Aszendent, Häuserspitze, Orbis, Domizil, Exil, Erhöhung, Fall, Konjunktion, Sextil,
Quadrat, Trigon, Opposition, Saturnwiederkehr, rückläufig), and jokes were found again
in German rather than carried over.

## Release status

- Every file has `draft: true` and `locale: de`. Nothing here is published or wired
  into the site: there is no German Learn route, `/de/` URL, sitemap entry or hreflang.
- The files live in `docs/`, not in `src/content/learn-i18n/de/`, on purpose. The
  content collection `learnTopicsLocalized` only accepts `es`, `pt`, `fr` and `it`
  and only the `planets`, `houses` and `placements` folders, so aspects need a schema
  change anyway. Moving the files and widening the schema belong to the R1 route work.
- Zero `src/` edits. Zero overlap with #1479 to #1482.

## What was checked on all 27

| Check | Result |
|---|---|
| Em dash, en dash or other dash glyph (U+2010 to U+2015, U+2212), frontmatter and body | none |
| `title` at most 60 characters, `description` at most 155 | all pass (titles 42 to 60, descriptions 133 to 155) |
| Frontmatter keys | same as the English twin plus `locale: de` and `draft: true`; `kind`, `planet`, `house`, `aspect` and `angle` values unchanged |
| FAQ entries | same count and order as the English twin (4 for planets, 3 for houses and aspects) |
| Internal links | every English link appears with `/de` in front, same slug and anchor; no other link; checked by script |
| German banned-term patterns (invest*, Aktie, Börse, Wette, Lotto, Glücksspiel, garant*, Krypto*, Blockchain, Token, Markt*, diagnos*, *krankheit, heil*, Therapie) and the English-leftover pattern, from `glossary.json` | no hits |
| Watch list (Schicksal, vorherbestimmt, "mit Sicherheit", versprochen, kosmische Energie, Schwingung, manifestieren, Seelenverwandter, Zwillingsflamme, spekulieren) | none |
| "Sternzeichen" first for Krebs, Jungfrau, Waage | link text and first mention carry it; Krebs never beside health words, Jungfrau never near sexuality or minors, Waage never near body weight |
| Gender | neutral wording ("Menschen", "wer", "Kolleginnen und Kollegen" only where a person noun is needed); no star, colon or underscore |
| Reading confidence label | not applicable: these are explainers, not forecasts; the English twins carry none |
| Under-13, health and "no predictions" lines | kept. The sixth house says plainly that a Geburtshoroskop is not a medical statement and replaces no advice from a doctor; the twelfth house names hospitals only as a traditional theme and says it is not a statement about your health |

## Numbers the engine and the sky fix

| Claim | English | German now | Why |
|---|---|---|---|
| Orbs | 8 and 10 (conjunction, opposition), 7 and 8 (square, trine), 4 and 5 (sextile) | the same | held to `ASPECTS` in `@zodiacs/engine` (`orb`, `luminaryOrb`); the English was already right |
| Moon in a sign | "every 2.5 days" | etwa 2,3 Tage (description, FAQ, body) | 27,3 days / 12 |
| Moon changes sign mid-day | "one day in three" | etwa zwei von fünf Tagen | 12 to 13° a day over a 30° sign is about 43 percent |
| Mercury retrograde | "three times a year" | drei- bis viermal im Jahr, je etwa drei Wochen, rund ein Fünftel der Zeit | some years have a fourth |
| Venus retrograde | "every 18 months" | etwa alle 19 Monate, gut sechs Wochen, etwa 7 Prozent der Zeit | synodic period 584 days |
| Venus eight-year pattern | "almost to the day" | "jeweils knapp zwei Tage früher" | five synodic periods fall about two days short of eight years |
| Mars lap | "about two years" | etwa 1,9 Jahre | |
| Saturn return ages | "29, 58, 87" | 29, 58 und 88 | 29,4 years gives about 29, 59, 88; the site's own `/saturn-return/` page uses 29, 58 and 88, so the German follows it |
| Pluto 1930 to 2006 | "seventy years" | gut siebzig Jahre | it is 76 |

## Edits made on top of the straight carry-over

| # | File | English | Problem | German now |
|---|---|---|---|---|
| 1 | planets/sun, moon, venus, mars, jupiter, saturn | "at a disadvantage in ..." | one vague phrase for two different dignities | Exil and Fall each on the right sign: Sonne Exil Wassermann, Fall Waage; Mond Exil Steinbock, Fall Skorpion; Venus Exil Widder und Skorpion, Fall Jungfrau; Jupiter Exil Zwillinge und Jungfrau, Fall Steinbock; Saturn Exil Krebs und Löwe, Fall Widder (Fall added, the English omits it) |
| 2 | planets/mercury (FAQ) | "the only planet with two modern rulerships" | wrong: Venus has two as well (Stier, Waage) | "wie Venus über zwei Zeichen" |
| 3 | planets/mercury | Earth's sight line "swings past Mercury like a passed car" | roles reversed: the inner planet overtakes Earth | two orbits overtaking each other, like the train next to yours when yours starts to move |
| 4 | planets/mercury | "the re- prefix" (revise, reconnect, reread, repair) | the prefix pattern does not exist in German | re-found on "noch einmal": noch einmal lesen, noch einmal anrufen, überarbeiten, reparieren |
| 5 | planets/sun | "Retrograde motion is a trick of perspective that only applies to bodies Earth can lap" | loose | retrograde arises when Earth overtakes a planet or is overtaken; Sun and Moon always run forward |
| 6 | planets/sun | "Many happy returns ... in civilian clothing" | the idiom does not exist in German | "jeder Geburtstag ist eine Sonnenwiederkehr, nur mit Kerzen und Kuchen" |
| 7 | planets/moon | "the shell with the operator inside" | image does not carry | "die Schale, hinter der jemand aufmerksam Wache hält" |
| 8 | planets/mars, saturn | "lesser malefic", "greater malefic" | no neutral German term | "kleiner" and "großer Unglücksbringer", the traditional pair; Jupiter keeps "großer Wohltäter" |
| 9 | planets/mars | "banks the coals", "low-stakes cousin", "exchange rate" | money and gambling images | "legt die Glut unter die Asche", "kleiner Verwandter", "eins zu eins" |
| 10 | planets/venus | "one portfolio" | financial word | "als ein Ressort" |
| 11 | planets/jupiter | "the investor ... rereads the prospectus", "debts, waistlines" | finance image (banned stem) and a body-weight remark | same joke with an optimist who still reads the fine print; "Schulden und Zusagen, die man besser nicht gegeben hätte" |
| 12 | planets/jupiter | "more often than probability strictly allows, they do" | reads as a promise to the reader | framed as what the tradition reports |
| 13 | planets/saturn | "skeletons" | evokes skeletons in the closet | "Knochenbau" |
| 14 | planets/uranus | "predates the midlife-crisis cliché by some centuries" | untrue: Uranus was found in 1781 | claim dropped; "fällt freundlicher aus als das Schlagwort" |
| 15 | planets/neptune | "like their cohort neighbor Uranus never was" | garbled comparison | rewritten with the same Uranus link: both are generational planets |
| 16 | planets/pluto | "stays done" | sounds like a forecast | framed as an old observation |
| 17 | houses/fifth-house | "bets a modest five dollars", "the low-stakes gamble", "risk taken for fun", "plays for keeps", "scoreboard" | betting and stake imagery, none allowed on this page | a round of badminton, a board game, mini golf, trying something new; "Ausprobieren aus Lust"; FAQ test "wenn niemand dafür zahlt und niemand die Punkte zählt" (a plain test of motive, no stake); Skorpion "nimmt selbst Brettspiele ernst" |
| 18 | houses/fifth-house | Virgo cusp example sitting beside children and romance | Jungfrau must not sit near that text | swapped for Steinbock, same meaning |
| 19 | houses/fifth-house | "working diagnostic" | diagnos* is banned | "brauchbarer Gradmesser" |
| 20 | houses/sixth-house | "habits, not your diagnoses", "illness", "fate", "how workplace unhappiness gets diagnosed" | diagnos*, Krankheit and Schicksal are banned and the page must not read as medical | "Gewohnheiten, keine Befunde"; "als Tun und nicht als Los"; "so lässt sich ein Großteil der Unzufriedenheit im Job erklären"; added the plain sentence that a Geburtshoroskop replaces no medical advice |
| 21 | houses/sixth-house | "editor" skill | "Redaktion" means the newsroom | "Talent für Lektorat, Terminplanung und das Instandsetzen fremder Abläufe" |
| 22 | houses/second-house, eighth-house | "budgets like an engineer", "the account with two logins", "the tax bill", Saturn "durable competence with money" | financial wording or a promise about money | money kept as a theme only, no advice; "führt sein Haushaltsbuch wie ein Ingenieur"; Saturn builds "belastbare Gelassenheit" |
| 23 | houses/second-house | "your ballast" | "Ballast" is negative in German | "deinen Anker" |
| 24 | houses/seventh-house | "first you marry your descendant, then you argue with it" | reads as a forecast about marriage | "erst verliebst du dich in deinen Deszendenten, dann streitest du mit ihm", as a pattern; "Saturn bindet gern spät, ernsthaft oder beides" |
| 25 | houses/eighth-house | "the diagnosis outlived" | health word, banned stem | "der überstandene Krankenhausaufenthalt", as a theme only |
| 26 | houses/twelfth-house | "self-undoing", "most of the cure" | no German term; Heilung is banned and reads as a medical claim | "Selbstsabotage" (also in the title), "der halbe Weg" |
| 27 | houses/twelfth-house | hospitals, monasteries, prisons | health wording rule | kept as the traditional list, plus one added sentence: "Das ist ein Themenfeld und keine Aussage über deine Gesundheit." |
| 28 | houses/first-house | "first casualty of an unknown birth time" | military image does not carry | "verliert man ihn als Erstes"; the four-minutes-per-degree and a-new-sign-every-two-hours claims were checked and kept |
| 29 | houses/ninth-house | "granting tenure" | no German counterpart | "bevor er ihr eine feste Stelle gibt" |
| 30 | aspects/conjunction | "hair trigger" | no direct twin | "kurze Zündschnur" |
| 31 | aspects/sextile | "a moving walkway" | German has a precise word | "Rollsteig" |
| 32 | aspects/trine | "charmed life", "good health feels like nothing" | no German twin; health comparison | "ein Leben unter einem guten Stern"; "so wie sich ruhiges Atmen nach nichts anfühlt" |
| 33 | aspects/square | "builds more character than any trine", "runs your life" | overclaims | title "Das Quadrat: 90° Reibung, die etwas aufbaut"; "gibt den Takt vor" |
| 34 | aspects/sextile, trine, opposition | "two, four, six signs of separation" | ambiguous (steps or signs between) | "zwei, vier, sechs Zeichen weiter" |
| 35 | aspects/opposition | "50/50 compromise", "full weight on one end" | anglicism; Gewicht near Waage | "dauerhafter Kompromiss in der Mitte"; "volle Aufmerksamkeit" |
| 36 | all | person nouns (astrologer, partner, rival, editor, translator, chair) | generic masculine | neutral wording or pairs, no star |
| 37 | all | "Reading" (the noun), "chart" | anglicisms | Deutung, Horoskop, Geburtshoroskop |

## For the native reader

- "Unglücksbringer" and "Wohltäter" for the lesser and greater malefic and the
  benefic: traditional but not sure to be the term a German astrologer reaches for first.
- "Selbstsabotage" for the twelfth house's "self-undoing", and the added health
  sentence on that page.
- The Venus FAQ names the Fall in "Sternzeichen Jungfrau" in one plain dignity sentence.
  It sits away from the love wording. Sensitivity reviewer: please glance at it.
- "Widder gegenüber Sternzeichen Waage" (opposition) follows the deck rule that
  Waage is always "Sternzeichen Waage" at its link and first mention, and reads a
  little heavy.
- "Saturn-Return" appears once, in parentheses, on the Saturn page ("auch Saturn-Return
  genannt"), as `COPY-DECK.md` allows; everywhere else it is Saturnwiederkehr.
- Planet and sign names carry the deck's choices (Merkur, Neptun, im Löwen, in den
  Zwillingen); the rest is idiom and rhythm only a native ear will settle.

## Corrections the English sources would profit from

The German differs from the English in these places on purpose. The English files are
not touched here (zero `src/` edits).

- planets/mercury: "the only planet with two modern rulerships" (Venus has two);
  retrograde "three times a year" (three to four).
- planets/moon: "2.5 days" (2.3); "one day in three" (about two in five).
- planets/venus: "every 18 months" (19); "almost to the day" (two days short).
- planets/saturn: ages "58, 87" against the site's own `/saturn-return/` page, which
  says 58 and 88.
- planets/uranus: the "predates the cliché by centuries" line.
- planets/mars: "two years" (1,9 years).
- the "at a disadvantage" phrase on sun, moon, venus, jupiter and saturn.

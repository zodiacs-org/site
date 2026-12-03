# French daily horoscopes: AI review, 2026-12-03 (ZOD-419, stage 1)

**Status: released on 2026-12-03 (ZOD-419 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released the family in `src/data/locale-expansion-publication.json` (`horoscope-daily`, reviewType `ai`, reviewedAt 2026-12-03) and fixed the items below that stage 1 could only report. Publishing is covered by Dias's delegation (ZOD-390, ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the copy. This is not a review by a native speaker.

## What was read

The thirteen French pages of the twenty-six in this batch (the Italian ones are in `it-daily.md`), every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`) for the 2026-12-03 edition: title, description, headings, body, the daily notes and their receipts, the sky panel, the wheel's label and caption, the FAQ, structured data, link labels and the navigation around them. Each was read beside its English twin for the same edition.

- `/fr/horoscopes/` beside `/horoscopes/`
- `/fr/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/` beside `/horoscopes/{sign}/`

The pages change every day, so the templates that every edition can print were read as well, not only the 2026-12-03 text:

- the daily notes (`src/lib/locale-expansion/daily-fr-it.ts`): the house line for each body and all twelve houses, the ingress line for every planet into every house, the New and Full Moon lines, the retrograde and direct stations, the five exact aspects (with the Sun and the Moon and without), the quiet-sky fallback, and every receipt. `daily-fr-it.test.ts` renders all of them for all twelve signs;
- the page copy (`src/lib/locale-expansion/daily-copy/fr.ts`, `horoscope` and `hub`): every string and function, for a masculine, a feminine and a plural sign (Bélier, Vierge, Gémeaux) and for the first of a month;
- the dated forms the edition rules give these phrases once an edition is no longer current (`src/lib/edition-freshness.ts`), for 1, 8 and 11 December.

## Computed facts checked against the English twin

| Fact | English | French | Match |
|---|---|---|---|
| Edition | 2026-12-03, noon UTC | 3 décembre 2026, 12 h UTC | yes |
| Moon | 8°35′ Libra, waning crescent, 27% lit | 8°35′ Balance, dernier croissant, éclairée à 27 % | yes |
| Mercury | 25.7° Scorpio | 25,7° Scorpion | yes |
| Mars, Sun (not in the English notes) | 2°50′ Virgo, 11°19′ Sagittarius (English sky panel) | 2°50′ Vierge, 11°19′ Sagittaire | yes |
| Houses | counted from each sign | Aries: Moon 7, Mercury 8, Mars 6, Sun 9; Gemini: 5, 6, 4, 7; Scorpio: 12, 1, 11, 2 | yes, each by hand |
| Twelve sign date ranges | Mar 21 to Apr 19 … Feb 19 to Mar 20 | du 21 mars au 19 avr. … du 19 févr. au 20 mars | all twelve identical |
| Events | none on 2026-12-03 | none | yes |

The French notes cover up to four houses (Moon, then Mercury, Venus, Mars and the Sun into unused houses) where the English edition writes three sections; that is the design of the localized editions, and each French note keeps the same house, body, template and evidence as the Spanish and Portuguese ones (`daily-fr-it.test.ts`).

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | Receipts "Lune 8.6° Balance · maison 7" | French writes a decimal comma | "Lune 8,6° Balance · maison 7" in every receipt |
| 2 | Eighth house "l’argent partagé, les dettes, l’intimité et ce qui s’entremêle" | Vague; the English says "trust" | "… l’intimité et la confiance" |
| 3 | Seventh house "les relations et les personnes qui te font face" | "Qui te font face" also reads as people who confront you | "les relations et les personnes avec qui tu traites d’égal à égal" |
| 4 | Station "Vénus redevient direct dans ta … maison" (template) | Vénus is feminine; the same slip batch 1 fixed on Today | "Vénus reprend un mouvement direct dans ta … maison", which agrees with every planet; the receipt reads "Vénus : station directe, 8,0° Scorpion" |
| 5 | Station "… maison : invite à revoir …", "… : remet en mouvement …" (template) | A verb with no subject after the colon | "… maison : le moment de revoir …", "… : le moment de remettre en mouvement …" |
| 6 | Ingress "Soleil entre aujourd’hui dans ta … maison" (template) | The Sun needs its article | "Le Soleil entre aujourd’hui …" |
| 7 | Aspect "Soleil en opposition avec Lune devient exact aujourd’hui : cet aspect est collectif, et le relevé en indique l’heure." (template) | No articles; the planet, not the aspect, "devient exact" | "Le Soleil et la Lune sont en opposition : l’aspect devient exact aujourd’hui. Il concerne tout le monde, et le relevé en indique l’heure." |
| 8 | Hero line and description "4 notes lues à partir des maisons solaires du signe" | "Lues à partir de" is a calque of "read from" | "4 notes tirées des maisons solaires du signe" |
| 9 | Guide card "ce que les Gémeaux signifie", "ce que les Poissons signifie" | Plural signs need a plural verb | "signifient" for Gémeaux and Poissons |
| 10 | Rising card "Le Bélier comme signe ascendant : celui qui se levait à l’horizon est à ta naissance." | "À l’horizon est" reads as the verb "être"; the sentence seems to break | "… : le signe qui se levait à l’horizon oriental au moment de ta naissance." |
| 11 | Space before ":", ";", "?", "!" and "%" in the page copy and the notes was an ordinary space (the shared labels on the same page already used a narrow no-break space) | A line can start with a colon or a question mark; the rest of the French site (sign guides, homepage, `src/lib/i18n/ui/fr.ts`) uses U+202F | U+202F before those marks in every string of `daily-copy/fr.ts` (applied once at export) and in the notes |
| 12 | Title, description, hub title, dateline, stamp and method line, wheel label and caption: "1 décembre" on the first of a month | The first of the month is "1er" | "1er décembre" in every date the page copy writes (and "jeudi 1er décembre" where a weekday comes first) |

Where they come from: 1 to 7 are the daily notes. They were rendered by the shared module `src/lib/i18n/daily-reading.ts`, which also renders the live Spanish and Portuguese pages; the French notes now come from `src/lib/locale-expansion/daily-fr-it.ts`, as the Russian notes come from `daily-ru.ts`, so the live pages keep their words. 8 to 12 are in `src/lib/locale-expansion/daily-copy/fr.ts`. The phrases the edition rules date are kept word for word, and the test renders the dated form of each.

Tutoiement (as on the rest of the French site), elision, the typographic apostrophe, "Pleine Lune" and "Nouvelle Lune" capitalized as the site writes them, the article of each sign, "Dernier croissant", the twelve date ranges and "Confiance de lecture 40 %" are right. No dashes and no leftover English in the copy; nothing about money advice, betting, health or guarantees (the second and eighth houses name money as a life area, as every locale does); nothing romantic aimed at minors. Every sign page carries the reading confidence label.

## Found and not changed

For the owner (disclaimer wording, not changed here):

- The reading confidence note said "… les données de la lecture sont spécifiques …", a calque of "specific". **Stage 2, owner-approved (ZOD-416):** "… sont détaillées …" on the daily horoscope (`horoscope/fr.ts`); nothing else in the note changed. The Moon, seasons and year sky pages keep their own copy of the note.
- "Confiance de lecture 40 %" used an ordinary space, so the line could wrap before "%". **Stage 2, owner-approved:** a narrow no-break space on the daily horoscope label.
- The hub cards print each sign's first note without a reading confidence label (the English hub prints its teasers without one too). Whether a teaser of a forecast needs the label is a product decision.

Outside the files this job may change (each renders on these pages):

- "Maître: Mars" in the hero facts lacked the space before the colon. **Fixed in stage 2:** `LocalizedHoroscope.astro` uses the locale colon (`labelled` in `src/lib/locale-format.ts`): "Maître : Mars".
- Under "Pourquoi cette lecture" the line "lu à partir des maisons solaires de ton signe." started in lower case. **Fixed by ZOD-418** (`sentenceStart` in `DailyLocaleReading.astro`).
- On the first of a month the hero kicker, the period chip and each hub card printed "1 décembre". **Fixed in stage 2:** `formatDate` (`src/lib/i18n/dates.ts`) writes "1er" in French, as `withFrenchFirstDay` does.
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, calques and typography, and can check every number. It does not reliably catch tone, or what a reader in Lyon, Brussels or Montréal would find stiff or odd; the house themes in particular are short lists that a native editor may want to phrase differently. The pages change every day: this review covers every template the notes can print and the 2026-12-03 edition as built, not the combination of words on every future day. The first reader report of odd wording should be fixed at the source.

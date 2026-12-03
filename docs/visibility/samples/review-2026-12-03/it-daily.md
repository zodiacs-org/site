# Italian daily horoscopes: AI review, 2026-12-03 (ZOD-419, stage 1)

**Status: released on 2026-12-03 (ZOD-419 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released the family in `src/data/locale-expansion-publication.json` (`horoscope-daily`, reviewType `ai`, reviewedAt 2026-12-03) and fixed the items below that stage 1 could only report. Publishing is covered by Dias's delegation (ZOD-390, ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would. It did not write the copy. This is not a review by a native speaker.

## What was read

The thirteen Italian pages of the twenty-six in this batch (the French ones are in `fr-daily.md`), every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=1 npm run build`) for the 2026-12-03 edition: title, description, headings, body, the daily notes and their receipts, the sky panel, the wheel's label and caption, the FAQ, structured data, link labels and the navigation around them. Each was read beside its English twin for the same edition.

- `/it/horoscopes/` beside `/horoscopes/`
- `/it/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/` beside `/horoscopes/{sign}/`

The pages change every day, so the templates that every edition can print were read as well, not only the 2026-12-03 text:

- the daily notes (`src/lib/locale-expansion/daily-fr-it.ts`): the house line for each body and all twelve houses, the ingress line for every planet into every house, the new and full Moon lines, the retrograde and direct stations, the five exact aspects (with the Sun and the Moon and without), the quiet-sky fallback, and every receipt. `daily-fr-it.test.ts` renders all of them for all twelve signs;
- the page copy (`src/lib/locale-expansion/daily-copy/it.ts`, `horoscope` and `hub`): every string and function, for signs with each article (l’Ariete, il Toro, i Gemelli, la Vergine, lo Scorpione) and for the first of a month;
- the dated forms the edition rules give these phrases once an edition is no longer current (`src/lib/edition-freshness.ts`), for 1, 8 and 11 December ("Il 1° dicembre", "L’8 dicembre", "L’11 dicembre": right).

## Computed facts checked against the English twin

| Fact | English | Italian | Match |
|---|---|---|---|
| Edition | 2026-12-03, noon UTC | 3 dicembre 2026, 12:00 UTC | yes |
| Moon | 8°35′ Libra, waning crescent, 27% lit | 8°35′ Bilancia, falce calante, illuminata al 27% | yes |
| Mercury | 25.7° Scorpio | 25,7° Scorpione | yes |
| Mars, Sun (not in the English notes) | 2°50′ Virgo, 11°19′ Sagittarius (English sky panel) | 2°50′ Vergine, 11°19′ Sagittario | yes |
| Houses | counted from each sign | Aries: Moon 7, Mercury 8, Mars 6, Sun 9; Scorpio: 12, 1, 11, 2 | yes, each by hand |
| Twelve sign date ranges | Mar 21 to Apr 19 … Feb 19 to Mar 20 | dal 21 mar al 19 apr … dal 19 feb al 20 mar | all twelve identical |
| Events | none on 2026-12-03 | none | yes |

The Italian notes cover up to four houses where the English edition writes three sections; that is the design of the localized editions, and each Italian note keeps the same house, body, template and evidence as the Spanish and Portuguese ones (`daily-fr-it.test.ts`).

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | FAQ answer "Comincia da lo Scorpione come segno solare", and "da il Toro", "da i Gemelli", "da l’Ariete" on the other pages | The preposition must contract with the article | "Comincia dallo Scorpione", "dal Toro", "dai Gemelli", "dall’Ariete" |
| 2 | Guide card "che cosa significa i Gemelli", "che cosa significa i Pesci" | Plural signs need a plural verb | "che cosa significano i Gemelli", "… i Pesci" |
| 3 | Rising card "Scorpione come segno ascendente, quello che sorgeva all’orizzonte est al momento della nascita." | No article at the start of the sentence; "della nascita" is vague | "Lo Scorpione come segno ascendente: quello che sorgeva all’orizzonte est al momento della tua nascita." |
| 4 | Hero line "4 note dalle sue case solari, …" | The hero prints the part of the description after the colon on its own, where "sue" has no referent | "4 note dalle case solari del segno, …" (description and hero) |
| 5 | Footnote "Usalo per riflettere, non come la previsione di un fatto." | "Lo" could refer to "il loro significato" or to the reading | "Usa questa lettura per riflettere, …" |
| 6 | Sky panel detail "Retrogrado." | Wrong for Venere, which is feminine | "In moto retrogrado.", which agrees with every planet |
| 7 | Receipts "Luna 8.6° Bilancia · casa 7" | Italian writes a decimal comma | "Luna 8,6° Bilancia · casa 7" in every receipt |
| 8 | Fourth house "la tua quarta casa: la casa, la famiglia e …" | "Casa" twice in two senses (batch 1 fixed the same theme in `horoscope/it.ts`) | "l’ambiente domestico, la famiglia e le fondamenta private della tua vita" |
| 9 | Eighth house "il denaro condiviso, i debiti, l’intimità e ciò che si unisce" | Vague; the English says "trust" | "… l’intimità e la fiducia" |
| 10 | Station "Venere staziona in moto diretto nella tua … casa: rimette in moto …"; "staziona in moto retrogrado" (template) | "Moto … in moto" twice; and the Today page already says it another way | "Venere riprende il moto diretto …: rimette in movimento …"; "Venere diventa retrograda", "Mercurio diventa retrogrado", as the Today page; receipts "stazione diretta", "stazione retrograda" |
| 11 | Ingress "Sole entra oggi nella tua … casa e porta lì l’attenzione: …" (template) | The Sun needs its article; "porta lì" is clumsy | "Il Sole entra oggi nella tua … casa e porta l’attenzione su questi temi: …" |
| 12 | Aspect "Sole in opposizione con Luna raggiunge oggi il punto esatto: è un aspetto collettivo e qui sotto trovi l’ora esatta." (template) | No articles; "esatto" twice | "Il Sole e la Luna sono in opposizione: l’aspetto diventa esatto oggi. Riguarda tutti, e il riferimento ne indica l’ora." |
| 13 | Title, description, hub title, dateline and stamp: "1 dicembre" on the first of a month | The first of the month is "1°", as the rest of this copy already writes after a preposition | "1° dicembre" in every date the page copy writes |

Where they come from: 7 to 12 are the daily notes. They were rendered by the shared module `src/lib/i18n/daily-reading.ts`, which also renders the live Spanish and Portuguese pages; the Italian notes now come from `src/lib/locale-expansion/daily-fr-it.ts`, as the Russian notes come from `daily-ru.ts`, so the live pages keep their words. 1 to 6 and 13 are in `src/lib/locale-expansion/daily-copy/it.ts`. The phrases the edition rules date ("La Luna attraversa oggi", "oggi") are kept, and the test renders the dated form of each.

The tu register (as on the rest of the Italian site), articulated prepositions ("dell’Ariete", "dallo Scorpione"), "Falce calante", "Governatore" (as the rest of the Italian site writes it), the twelve date ranges and "Fiducia della lettura 40%" are right. No dashes and no leftover English in the copy; nothing about money advice, betting, health or guarantees (the second and eighth houses name money as a life area, as every locale does); nothing romantic aimed at minors. Every sign page carries the reading confidence label.

## Found and not changed

For the owner (disclaimer wording, not changed here):

- The reading confidence note said "Il numero dice quanto sono specifici i dati …", a calque of "specific". **Stage 2, owner-approved (ZOD-416):** "… quanto sono dettagliati i dati …" on the daily horoscope (`horoscope/it.ts`); nothing else in the note changed. The Moon, seasons and year sky pages keep their own copy of the note.
- The hub cards print each sign's first note without a reading confidence label (the English hub prints its teasers without one too). Whether a teaser of a forecast needs the label is a product decision.

Left as it is:

- Seventh house "le relazioni e le persone che hai di fronte" is less natural than "le persone con cui tratti alla pari", but it does not read as hostile the way the French did; a native editor's call.
- "Saturno: responsabilità e crescita nel lungo periodo" (Today) repeats Giove's "crescita"; it follows the English.

Outside the files this job may change (each renders on these pages):

- Under "Perché questa lettura" the line "letto dalle case solari del tuo segno." started in lower case. **Fixed by ZOD-418** (`sentenceStart` in `DailyLocaleReading.astro`).
- On the first of a month the hero kicker prints "Martedì 1 dicembre 2026", the period chip "1 dic" and each hub card "1 dicembre 2026": these dates come straight from `formatDate` (`src/lib/i18n/dates.ts`), whose first-day ordinal covers Portuguese only.
- Once an edition is no longer current, the hub button "Leggi oggi →" was dated to "Leggi il 3 dicembre 2026 →", which reads as "read on 3 December". **Fixed in stage 2:** `src/lib/edition-freshness.ts` dates it "Leggi l’edizione del 3 dicembre 2026 →" ("dell’8", "dell’11" elided).
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, calques and typography, and can check every number. It does not reliably catch tone, or what a reader in Milan or Naples would find stiff or odd; the house themes in particular are short lists that a native editor may want to phrase differently. The pages change every day: this review covers every template the notes can print and the 2026-12-03 edition as built, not the combination of words on every future day. The first reader report of odd wording should be fixed at the source.

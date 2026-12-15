# German placement Learn articles, batch 1: editorial review, 2026-12-14

Linear: ZOD-556. Branch: `claude/de-learn-placements-1`.

Scope: the 48 placement articles for the Sun, Moon, Mercury and Mars in the twelve
signs, written in `docs/i18n/staging/de/learn/placements/`, one file per English twin
`src/content/learn/placements/{sun,moon,mercury,mars}-in-*.mdx`. About 22,100 German
body words (35,500 words with frontmatter), 192 FAQ entries (four per file).

Method: each article was written natively in German from its English twin (same facts,
same sections, same links and FAQ order, new sentences), in four parallel passes (one
per planet) under one shared brief, then checked by script and read again beside the
English. **All passes were AI passes. This is not a native human review.** The staging
checklist (`CHECKLIST.md`) still asks for a native speaker before anything is released.

Verdict: **natively written and ready for a native read.** Register is `du` throughout,
terminology follows `COPY-DECK.md`, `glossary.json` and the core batch
(`REVIEW-LEARN-CORE.md`), and jokes were found again in German rather than carried over.

## Release status

- Every file has `draft: true` and `locale: de`. Nothing here is published or wired into
  the site: no German Learn route, `/de/` URL, sitemap entry or hreflang exists.
- The files live in `docs/`, not in `src/content/learn-i18n/de/`, as the core batch does.
  Moving them and widening the `learnTopicsLocalized` schema to `de` belong to the R1
  route work.
- Zero `src/` edits.
- `COPY-DECK.md`, `CHECKLIST.md` and `glossary.json`, which this review cites, are not on
  this branch or on `main` yet. They live on the R0 foundation pull request
  [#1436](https://github.com/zodiacs-org/site/pull/1436) (branch
  `claude/locale-de-r0-foundation`, `docs/i18n/staging/de/`). Read them there until it
  merges. The core batch review (`REVIEW-LEARN-CORE.md`) is on `claude/de-learn-core-27`.
- Published and updated dates are `2026-12-14` (the day the German draft was written),
  not the English dates.

## What was checked on all 48

| Check | Result |
|---|---|
| Em dash, en dash or other dash glyph (U+2010 to U+2015, U+2212), whole file | none |
| Dash standing in as " - " or "--" in copy | none |
| `title` at most 60 characters, `description` at most 155 | all pass (titles 35 to 60, descriptions 141 to 155) |
| Frontmatter | `kind`, `planet`, `sign` identical to the English twin, then `locale: de`, `published`, `updated`, `draft: true`; same keys in the same order in every file |
| FAQ entries | four per file, same count and order as the English twin |
| Internal links | every English link appears with `/de` in front, same slug, same anchor, same count; no other link (checked by script against the English twin) |
| H2 headings | three per file; the first and last are identical in all 48 and the middle one comes from one fixed map (below) |
| German banned-term patterns from `glossary.json` (invest*, Aktie, Börse, Wette, Lotto, Glücksspiel, garant*, Krypto*, Blockchain, Token, Markt*, diagnos*, *krankheit, heil*, Therapie) and the English-leftover pattern | no hits |
| Watch list (Schicksal, vorherbestimmt, "mit Sicherheit", versprochen, kosmische Energie, Schwingung, manifestieren, Seelenverwandte, Zwillingsflamme, spekulieren, exklusiv, gratis) | none |
| Dignity words | only Domizil, Exil, Erhöhung and Fall (plus "Würde" for the group); no Schaden, Detriment or Exaltation |
| "Sternzeichen" for Krebs, Jungfrau, Waage | title, description, every link text pointing to the sign's guide or glossary entry and the first mention in the body carry it, in the 12 files for those signs, and every link to those three guides anywhere in the 48 files has it in its text (checked by grep) |
| Sign wordplay and neighbours | Krebs never beside health or body words, Jungfrau never beside sexuality, minors or "rein", Waage never beside weight, scales or weighing (the Libra pages avoid abwägen, Gewicht and Waage-Wortspiele; the fixed heading "Wie es Entscheidungen abwägt" on the Mercury in Libra page is the one place the heading map forces "abwägen") |
| Gender | neutral wording ("Menschen mit ...", "wer", "jemand", "die Person"); pairs only where a person noun was needed; no star, colon or underscore |
| Address | `du` / `dein`; no "Sie" as address |
| Quotes and punctuation | „…“ and ‚…‘ only; no straight quotes |
| Reading confidence label | not applicable: these are explainers; the English twins carry none |
| Under-13, health, "no predictions" lines | kept; relationship answers describe patterns and point to a Horoskopvergleich, they promise nothing |
| Length against the English twin | body 100 to 114 percent (no file shorter than its twin) |

The shared validator (`validate.py`, a scratch tool not committed) ran over the whole
folder with 0 errors and 0 warnings. It had a bug on first use (it scanned the raw
frontmatter, so `---` and `kind: placement` tripped it); it was fixed before the final run.

## The one heading scheme

Every file has exactly three H2 sections. The first and the last are the same text in
all 48; the middle one is the German of the English heading, with one German text per
English text.

| Position | English | German |
|---|---|---|
| first, all 48 | How it shows up | So zeigt es sich |
| last, all 48 | The growth edge | Wo es wachsen kann |

Middle headings by planet (each English text maps to one German text, used once or in
every file that shares it): Sun: Was es zum Lebendigsein braucht, Identität bei der
Arbeit, Der Aufstieg von innen, Wovon es sich nährt, Was das Gesehenwerden bringt,
Identität in Gesellschaft, Die eigene Form behalten, Wofür die Unruhe gut ist, Woraus es
seine Kraft zieht, Identität im eigenen Takt, Wohin die Nützlichkeit fließt, Wärme mit
Verzögerung. Moon: In Beziehungen (six files), Was es zum Geborgensein braucht (two),
Was es von seinen Menschen braucht, Was dazugehört, sich sicher zu fühlen, Woraus sich
Geborgenheit zusammensetzt, Wie es liebt. Mercury: Wie es argumentiert, In
Besprechungen und E-Mails, Im Gespräch, Im Gespräch und bei der Arbeit, Wie es
Geschichten erzählt, Wie es Entscheidungen abwägt, Wie es Dinge erklärt, In der Debatte,
Wie es zuhört, Wie es entscheidet, Bei der Arbeit und im Schreiben, Bei
Meinungsverschiedenheiten. Mars: Wut aus Prinzip, Wie es kämpft, Der Streit von der
Seite, Kalte, saubere Wut, Der Wortkrieg, Die Respektgrenze, Das Temperament vor
Gericht, Wut unter Wasser, Das reinigende Gewitter, Das lange Gedächtnis, Die Wut, die
einmal im Jahrzehnt kommt, Wut, zu Rückmeldung redigiert.

Anger is "Wut" on every Mars page (never Zorn or Ärger).

## Dignities, the one table

The English only hints at dignities ("best seat", "hard climb", "steepest ground",
"classical texts call it detriment"). The German names the right one, once, and does not
blur Exil and Fall. Classical rulerships; a planet in any other sign is not given a
dignity.

| Planet | Domizil | Erhöhung | Exil | Fall | Named on |
|---|---|---|---|---|---|
| Sonne | Löwe | Widder | Wassermann | Waage | sun-in-leo, -aries, -aquarius, -libra |
| Mond | Krebs | Stier | Steinbock | Skorpion | moon-in-cancer, -taurus, -capricorn, -scorpio |
| Merkur | Zwillinge, Jungfrau | Jungfrau | Schütze, Fische | Fische | mercury-in-gemini, -virgo ("Domizil und Erhöhung zugleich"), -sagittarius, -pisces ("Exil und Fall zugleich") |
| Mars | Widder, Skorpion (klassisch; modern an Pluto gegeben) | Steinbock | Waage, Stier | Krebs | mars-in-aries, -scorpio, -capricorn, -libra, -taurus, -cancer |

Mars in den Zwillingen says plainly that tradition gives it neither a Würde nor a
Schwäche, so no dignity is invented.

## Numbers the sky fixes

| Claim | English | German now | Why |
|---|---|---|---|
| Moon in a sign | "two and a half days" (all twelve Moon pages) | "etwa 2,3 Tage" | 27,3 days around the zodiac, divided by 12 |
| Birthdays the date alone settles | "two in three", "just over half", "roughly a third", "two in five", "the remaining third" (twelve pages, four different shares) | the same sentence on all twelve: bei etwa drei von fünf Geburtstagen genügt das Datum, bei etwa zwei von fünf entscheidet die Uhrzeit | the Moon changes sign during about 2 of 5 calendar days (1 in 2,28), as the core batch fixed |
| Mercury retrograde | "three times a year", "three windows" (all twelve Mercury pages) | "drei- bis viermal im Jahr" (or "drei bis vier Fenster") | some years have a fourth; each lasts about three weeks |
| Mercury and the Sun | "never more than one sign from the Sun" | kept | Mercury stays within 28° of the Sun, so within one sign; every "Sun in X can have Mercury in Y" claim was checked against that and holds |
| Sun date ranges | "From about March 21 to April 19" and the other eleven | "etwa 21. März bis 19. April" and so on, with "bis" | all twelve were checked against the Sun's real ingresses and are right to the day |
| September equinox | "day and night exactly level" | "annähernd gleich lang" | the equinox is a moment; day and night are only about equal |
| "Bright half of the year" and "longest day or night" | stated without a hemisphere | "auf der Nordhalbkugel" where the claim depends on it | the claim holds for the north only |
| Mars lap and retrograde figures | none given | none added | nothing to fix |

## Edits made on top of the straight carry-over

Condensed from the four planet notes; the full per-file tables were kept by the writers.

| # | Where | English | Problem | German now |
|---|---|---|---|---|
| 1 | all Moon | "Moon in Cancer: ... occasionally for wetter" | weather and wet pun does not carry | "näher am Wasser gebaut, als einem lieb ist" |
| 2 | moon-in-libra, sun-in-libra, mars-in-libra, mercury-in-libra | scale, weight, balance and "weighs" wordplay | Waage must never sit beside weighing or body weight | no scale or weight image anywhere; sun-in-libra uses "Gleichgewichtssinn" and "Schlagseite"; the title of moon-in-libra says "Frieden als Grundbedürfnis" (a first draft said Körperbedürfnis, changed to keep body words away from Waage) |
| 3 | sun-in-cancer, moon-in-cancer, mars-in-cancer, mercury-in-cancer | allergy, injuries, corrosive, case history, exhaustion, "crab moves sideways" | health or body words beside Krebs, and a wordplay on the sign | "Lieblingstasse, die ungefragt bereitstand", "Kränkungen", "zermürbend", "Aktenlage", no animal image on the Mars page |
| 4 | sun-in-virgo, moon-in-virgo, mars-in-virgo, mercury-in-virgo | medicine, health, prescription, treatment, surgical, tenderness, triage, forensic | medical or intimate images beside Jungfrau | "Wissenschaft", "nachbestellter Vorrat", "Gegenmittel", "haarscharf", "Zuneigung", "Rangfolge", "lückenlos" |
| 5 | sun-in-scorpio, mars-in-pisces, mercury-in-scorpio | therapy, surgery, therapists, "deleted as therapy" | Therapie is a banned stem; medical register | "Forschung, Recherche, Ermittlungsarbeit", "zur eigenen Beruhigung gelöscht", "Lektorinnen und Lektoren, Interviewende und Beratende" |
| 6 | sun-in-scorpio | "real stakes" | stake is gambling vocabulary | "echte Folgen" |
| 7 | sun-in-sagittarius, sun-in-gemini | "misdiagnosed", "diagnostic" | diagnos* banned | "falsch eingeordnet", "ein Hinweis" |
| 8 | moon-in-sagittarius | "treated as a symptom" | "Symptom" on the watch list | "Warnzeichen" |
| 9 | mars-in-leo | "the apology that heals" | heilen banned | "die etwas wieder in Ordnung bringt" |
| 10 | mars-in-gemini, mars-in-libra | "sparring", "cheap shots" | fight-sport images | "Frotzeleien", "Sticheln", "unfaire Tricks" |
| 11 | mars-in-scorpio, mars-in-sagittarius | "handing out ammunition", "cannon" | weapon imagery | "als böte man Angriffsfläche"; "Kanone" and "Knall" kept only as images of volume |
| 12 | mercury-in-gemini, mars-in-aries | "home-field advantage" | calque | "Heimspiel"; "Heimvorteil" |
| 13 | mercury-in-pisces | "reread, revise, resend" with the re- prefix | the prefix pattern does not exist in German (same fix as the core Mercury page) | "noch einmal zu lesen, zu überarbeiten und noch einmal abzuschicken" |
| 14 | mercury-in-pisces | "comes home from Texas with an accent" | Texas does not carry | "Aus einer Woche in Bayern kommt er mit dem Dialekt zurück" |
| 15 | mercury-in-leo | "the roast that flatters" | English word | "die Neckerei, die schmeichelt" |
| 16 | mercury-in-virgo | "style guide", "editor" | English word; "Redaktion" means the newsroom | "Stilhandbuch", "Lektorat" |
| 17 | sun-in-capricorn | "receipts", "Workaholics?" | modern idiom with no twin; "arbeitssüchtig" is health-adjacent | "Belege" with a short gloss; "Arbeiten Menschen mit Sonne im Steinbock zu viel?" |
| 18 | sun-in-aries | "allergic to waiting", "politeness budget" | allergy wording; money image | "wenig geduldig mit allem, was warten heißt", "Vorrat an Höflichkeit" |
| 19 | all twelve Sun pages | "Why don't I feel like a Taurus?" | "wie ein Stier fühlen" does not work in German and needs a person noun | "Warum erkenne ich mich nicht im Stier wieder?" |
| 20 | nine Mercury pages (aries, taurus, cancer, leo, virgo, libra, capricorn, aquarius, pisces) | "I'm a Pisces", "I'm a Leo" | German does not say "Ich bin Fische" in this register | "Meine Sonne steht in den Fischen" |
| 21 | moon-in-aquarius, mars-in-aquarius | "control tower", "internal board of principles" | calques | "Flugsicherung" and "Turm", "Gremium aus Prinzipien" |
| 22 | all | person nouns (partner, friend, rival, editor, manager, teacher, astrologer) | generic masculine | neutral wording or pairs, no star |
| 23 | all | "Reading", "chart", "placement" | anglicisms | Deutung, Horoskop and Geburtshoroskop, Platzierung |
| 24 | moon-in-capricorn | "famously better at fifty than at fifteen" | stated as fact with no source | "Von diesem Mond heißt es, er sei mit fünfzig besser dran als mit fünfzehn" |

## Titles

Titles follow `{Planet} im {Zeichen}: {hook}` (`Merkur in den Zwillingen`, `Sonne im
Löwen`). For Krebs, Jungfrau and Waage they read `{Planet} im Sternzeichen {Zeichen}:
...`, as the deck requires; for the other nine the plain form was kept so the hook has
room inside 60 characters (the deck recommends "Sternzeichen" there, it does not
require it). Descriptions open with "Was {Planet} im {Zeichen} im Geburtshoroskop
bedeutet: ..." and carry "Sternzeichen" for the same three signs.

## Changes after the independent review

An independent review of this pull request asked for these fixes, all applied:

- Dative: "zwei von fünf Geburtstagen" (was "Geburtstage") in `moon-in-aquarius` and
  `moon-in-leo`, FAQ 4.
- The English "build a case" is a calque that collides with the dignity term Fall. In
  `mars-in-libra` the title is now "Wut, die Belege sammelt" and the FAQ says "die Wut
  sammelt Belege". In `mars-in-aquarius` the three uses of "Fall" (FAQ 3 and the two in
  the body) became "Beleg für die allgemeine (Kränkung)", "die Sache" and "eine
  Begründung". Two idiomatic legal uses remain on purpose and do not mean a dignity:
  "den Fall neu aufzurollen" (`mars-in-gemini`) and "der Fall wird ohne neue Beweise nicht
  ..." (`mercury-in-libra`). Say so if a native reader wants them gone too.
- "das Verfolgen" as a noun was clumsy: now "das Streben" in `mars-in-libra` (twice),
  `-aquarius`, `-gemini`, `-pisces` (twice) and `-scorpio`.
- `mars-in-libra`: "Sport hat hier einen Terminkalender mit Gesellschaft" became "Auch
  beim Sport sucht dieser Mars Gesellschaft: ... wo jemand mit auf dem Platz steht."
- `moon-in-virgo` closing: "dass auch die Fürsorge, die zurückkommt, keine Bedingungen
  kennt" (was "dass die eingehende es auch nicht ist").

## For the native reader

- "Wechseltag" (Moon pages, FAQ 4) for the day on which the Moon changes sign: a
  coinage; is there a better word?
- "näher am Wasser gebaut" (Moon in Krebs lead) for the English weather pun: idiomatic,
  but maybe too jokey for the register.
- "Fürsorge" for care throughout; "Pflege" was avoided because of Krebs and Jungfrau.
- "Erstsprache" in the title of Merkur in der Jungfrau ("Genauigkeit als Erstsprache"):
  "Muttersprache" did not fit in 60 characters; modern but maybe too clinical.
- Sun titles: "Identität auf lange Sicht" (Steinbock), "wer gesehen wird, wärmt" (Löwe),
  "das ausgleichende Selbst" (Waage): titles or slogans? Also "Zündschloss" (Widder) and
  "Belege" (Steinbock).
- Fixed Mars headings "Der Wortkrieg", "Das Temperament vor Gericht" and "Wut, zu
  Rückmeldung redigiert" beside "Wut" in the body; war metaphors on Mars pages
  ("kalter Krieg mit besten Umgangsformen", "ein ganzer Krieg drinnen") are kept from the
  English.
- "Heimvorteil" (Mars in Widder) against "Heimspiel" (Merkur in den Zwillingen): football
  register, check it does not read as a match report.
- "Kalt und amtlich" (Mars in Steinbock FAQ): "amtlich" may sound stiff.
- "Fall des Mondes" and "Exil" are used without a glossary link because the English has
  none; readers new to dignities may need the explanation the core planets pages give.
- "Waage" and "Krebs" as repeated "Sternzeichen ..." in running text read a little heavy
  (the deck rule; sensitivity reviewer: please glance at the Jungfrau and Krebs pages).

## Corrections the English sources would profit from

The German differs on purpose in these places. The English files are not touched here
(zero `src/` edits).

- All twelve `moon-in-*`: FAQ on whether the date settles the Moon sign. "two and a half
  days" should be 2,3, and the shares ("two in three", "just over half", "a third", "two
  in five") contradict each other; right is about three of five by date, two of five by
  hour.
- All twelve `mercury-in-*`: "three times a year" should be three to four.
- `sun-in-libra`, `sun-in-aquarius`, `sun-in-aries`, `sun-in-leo`; `moon-in-taurus`,
  `-scorpio`, `-capricorn`, `-cancer`; `mercury-in-sagittarius`, `-pisces`, `-virgo`;
  `mars-in-aries`, `-taurus`, `-libra`: the dignity is hinted at but never named
  (Fall, Exil, Erhöhung, Domizil); "steepest ground" (Scorpio) and "harder seat"
  (Capricorn) hide the difference between Fall and Exil.
- `sun-in-libra`: "day and night exactly level" is only about level; `sun-in-aries` and
  `-pisces`: "bright half of the year" holds for the north only.
- `moon-in-capricorn`: "famously better at fifty than at fifteen" has no source.
- `mars-in-scorpio`: "Every injury kept current is attention the actual target never
  receives" does not say which target is meant.
- `mercury-in-gemini` FAQ: compatibility stated as fact ("matches the appetite"); "tends
  to" would be safer.
- `sun-in-scorpio`, `sun-in-capricorn`, `sun-in-sagittarius`: "therapy", "stakes",
  "workaholics" and "misdiagnosed" sit in a banned or medical register in other locales.

## Not done, on purpose

- No `src/` change, no route, no sitemap or hreflang entry, no collection schema change.
- No German FAQ structured data or link checker: the placement links point at `/de/...`
  pages that do not exist until the R1 route work, exactly as in the core batch.

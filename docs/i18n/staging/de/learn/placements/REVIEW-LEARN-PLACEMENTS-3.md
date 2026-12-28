# German Learn placements, batch 3: Uranus, Neptune and Pluto, review note, 2026-12-14

Job: ZOD-558. Branch `de-learn-placements-3`. Reviewer: an AI pass
that read every German file in full next to its English twin, as a demanding
native German editor would (`du` register). It is not a native speaker's
read; a native review is still owed before anything is released.

## What was written

Thirty-six articles (Uranus, Neptune and Pluto, each in the twelve signs),
translated and then rewritten sentence by sentence in German rather than
carried over word for word. They sit in
`docs/i18n/staging/de/learn/placements/`. Nothing under `src/` changed: no
German route, content collection entry, sitemap line or hreflang exists, so
`main` builds exactly as before. Every file carries `draft: true` and
`locale: 'de'`.

Each article keeps the English structure (opening paragraph, "So zeigt es
sich", a middle section with its own title, "In deinem eigenen
Geburtshoroskop"), the same number of FAQ entries (four, three for Pluto in
Gemini) and the English facts.

| File | Future German page | English source |
|---|---|---|
| `uranus-in-aries.mdx` | `/de/learn/placements/uranus-in-aries/` | `/learn/placements/uranus-in-aries/` |
| `uranus-in-taurus.mdx` | `/de/learn/placements/uranus-in-taurus/` | `/learn/placements/uranus-in-taurus/` |
| `uranus-in-gemini.mdx` | `/de/learn/placements/uranus-in-gemini/` | `/learn/placements/uranus-in-gemini/` |
| `uranus-in-cancer.mdx` | `/de/learn/placements/uranus-in-cancer/` | `/learn/placements/uranus-in-cancer/` |
| `uranus-in-leo.mdx` | `/de/learn/placements/uranus-in-leo/` | `/learn/placements/uranus-in-leo/` |
| `uranus-in-virgo.mdx` | `/de/learn/placements/uranus-in-virgo/` | `/learn/placements/uranus-in-virgo/` |
| `uranus-in-libra.mdx` | `/de/learn/placements/uranus-in-libra/` | `/learn/placements/uranus-in-libra/` |
| `uranus-in-scorpio.mdx` | `/de/learn/placements/uranus-in-scorpio/` | `/learn/placements/uranus-in-scorpio/` |
| `uranus-in-sagittarius.mdx` | `/de/learn/placements/uranus-in-sagittarius/` | `/learn/placements/uranus-in-sagittarius/` |
| `uranus-in-capricorn.mdx` | `/de/learn/placements/uranus-in-capricorn/` | `/learn/placements/uranus-in-capricorn/` |
| `uranus-in-aquarius.mdx` | `/de/learn/placements/uranus-in-aquarius/` | `/learn/placements/uranus-in-aquarius/` |
| `uranus-in-pisces.mdx` | `/de/learn/placements/uranus-in-pisces/` | `/learn/placements/uranus-in-pisces/` |
| `neptune-in-aries.mdx` | `/de/learn/placements/neptune-in-aries/` | `/learn/placements/neptune-in-aries/` |
| `neptune-in-taurus.mdx` | `/de/learn/placements/neptune-in-taurus/` | `/learn/placements/neptune-in-taurus/` |
| `neptune-in-gemini.mdx` | `/de/learn/placements/neptune-in-gemini/` | `/learn/placements/neptune-in-gemini/` |
| `neptune-in-cancer.mdx` | `/de/learn/placements/neptune-in-cancer/` | `/learn/placements/neptune-in-cancer/` |
| `neptune-in-leo.mdx` | `/de/learn/placements/neptune-in-leo/` | `/learn/placements/neptune-in-leo/` |
| `neptune-in-virgo.mdx` | `/de/learn/placements/neptune-in-virgo/` | `/learn/placements/neptune-in-virgo/` |
| `neptune-in-libra.mdx` | `/de/learn/placements/neptune-in-libra/` | `/learn/placements/neptune-in-libra/` |
| `neptune-in-scorpio.mdx` | `/de/learn/placements/neptune-in-scorpio/` | `/learn/placements/neptune-in-scorpio/` |
| `neptune-in-sagittarius.mdx` | `/de/learn/placements/neptune-in-sagittarius/` | `/learn/placements/neptune-in-sagittarius/` |
| `neptune-in-capricorn.mdx` | `/de/learn/placements/neptune-in-capricorn/` | `/learn/placements/neptune-in-capricorn/` |
| `neptune-in-aquarius.mdx` | `/de/learn/placements/neptune-in-aquarius/` | `/learn/placements/neptune-in-aquarius/` |
| `neptune-in-pisces.mdx` | `/de/learn/placements/neptune-in-pisces/` | `/learn/placements/neptune-in-pisces/` |
| `pluto-in-aries.mdx` | `/de/learn/placements/pluto-in-aries/` | `/learn/placements/pluto-in-aries/` |
| `pluto-in-taurus.mdx` | `/de/learn/placements/pluto-in-taurus/` | `/learn/placements/pluto-in-taurus/` |
| `pluto-in-gemini.mdx` | `/de/learn/placements/pluto-in-gemini/` | `/learn/placements/pluto-in-gemini/` |
| `pluto-in-cancer.mdx` | `/de/learn/placements/pluto-in-cancer/` | `/learn/placements/pluto-in-cancer/` |
| `pluto-in-leo.mdx` | `/de/learn/placements/pluto-in-leo/` | `/learn/placements/pluto-in-leo/` |
| `pluto-in-virgo.mdx` | `/de/learn/placements/pluto-in-virgo/` | `/learn/placements/pluto-in-virgo/` |
| `pluto-in-libra.mdx` | `/de/learn/placements/pluto-in-libra/` | `/learn/placements/pluto-in-libra/` |
| `pluto-in-scorpio.mdx` | `/de/learn/placements/pluto-in-scorpio/` | `/learn/placements/pluto-in-scorpio/` |
| `pluto-in-sagittarius.mdx` | `/de/learn/placements/pluto-in-sagittarius/` | `/learn/placements/pluto-in-sagittarius/` |
| `pluto-in-capricorn.mdx` | `/de/learn/placements/pluto-in-capricorn/` | `/learn/placements/pluto-in-capricorn/` |
| `pluto-in-aquarius.mdx` | `/de/learn/placements/pluto-in-aquarius/` | `/learn/placements/pluto-in-aquarius/` |
| `pluto-in-pisces.mdx` | `/de/learn/placements/pluto-in-pisces/` | `/learn/placements/pluto-in-pisces/` |

None of the German routes exists yet. The paths are where the pages will live
once the German placement route is built.

## Rules and how each was checked

A script (`check-de.mjs`, kept outside the repo) read all 36 files. All
passed.

| Rule | Result |
|---|---|
| `draft: true`, `locale: 'de'`, `kind`, `planet`, `sign` as in the English | 36 of 36 |
| `title` at most 60 characters | 36 of 36 (longest 53) |
| `description` at most 155 characters | 36 of 36 (longest 155, Uranus in Libra) |
| FAQ count equals the English (at least 3) | 36 of 36 |
| `du` register, no formal address | 36 of 36 |
| Quotation marks: German „…“ only, none straight, none English | 36 of 36; most articles use none in prose |
| Zero em dashes, en dashes or other dash glyphs (U+2010 to U+2015, U+2212) | zero in all files and in this note |
| H2s: first is "So zeigt es sich", last is "In deinem eigenen Geburtshoroskop", one translated middle H2 | 36 of 36 |
| Links all start `/de/`; one planet link, one sign link, one birth chart link per article | 36 of 36 |
| Zero `/learn/glossary/` links (the English opening links to the glossary; those were dropped, the planet name stays as plain text) | zero |
| No token, market or finance words; the word "Portfolio" appears nowhere | confirmed, Pluto in Taurus included |
| Every year and every day-of-month in the English appears in the German, and nothing extra | 36 of 36 |
| No model name and no co-author trailer in any file | confirmed |

## Facts the owner called out

- **Uranus in Aries, 2011 to 2019.** The German keeps the English framing
  exactly: first crossing May 2010, settled March 2011, ran to May 2018,
  final pass ending March 2019, "born between 2011 and 2019". Both 2011 and
  2019 are in the description, the opening and the closing section.
- **Uranus in Capricorn, December 1988.** The settled run begins "Dezember
  1988" in the FAQ and the opening, as in the English. Uranus in Sagittarius
  carries the matching end: final pass May to December 1988.
- **Pluto in Taurus, "portfolio".** The English "heaviest portfolio" became
  "das schwerste Aufgabenfeld". No financial word in any Pluto article.
- The English "2025-26", "2032-33" and "2039-40" ranges, which the English
  writes with a hyphen, became "2025 und 2026" and so on in German, so no
  dash character is used.

## Terminology decisions (consistent across all 36)

- Signs: Widder, Stier, Zwillinge, Krebs, Löwe, Jungfrau, Waage, Skorpion,
  Schütze, Steinbock, Wassermann, Fische, with the usual article forms
  ("im Widder", "in den Zwillingen", "in der Waage").
- Neptun (German spelling), Uranus, Pluto. Genitive without an apostrophe
  ("von Uranus", "Plutos Bahn").
- Birth chart: "Geburtshoroskop". Open question for a native reader: whether
  "Radix" or "Geburtsbild" reads better to astrology readers. "Geburtshoroskop"
  is what a general searcher types.
- Dignities: "Würden" (as in "klassische Würden", "Würdentabellen") and "Exil"
  for detriment. Uranus, Neptune and Pluto keep the English claim: no
  classical dignity. Modern rulership is stated as the English states it.
  "Heimatzeichen" is used once, for Uranus in Aquarius, and the same page
  says plainly that this is not a dignity.
- "verklären" for the English "romanticize" and "Nebel" for "fog" are used
  the same way in all Neptune pages.
- "Jahrgang" or "Generation" for "cohort"; the sociological "Kohorte" is not
  used anywhere. Inclusive wording by rephrasing ("Menschen", "wer ... geboren
  ist"), no Sternchen.
- Generation labels: "Generation X", "Generation Y oder Millennials",
  "Generation Z", "Generation Alpha", "Stille Generation". "Greatest
  Generation" stays in German quotes (Pluto in Cancer) because German has no
  settled term.

## English source problems (not changed here)

The German follows each English page. These are flagged for Dias and the
English owner. Two touch claim wording, so they are not touched.

- Uranus in Aries: the English opening said the era "ran from 2011 to 2018"
  and the closing section "born between 2011 and 2019". #1478 fixes it in
  English; the German now says 2011 to 2019 in all three places.
- Uranus in Gemini: opening says the sign is kept "until 2033", the FAQ says
  "until August 2032" with a last pass in May 2033. Kept.
- Uranus in Leo: description says the next era begins "2040", FAQ has the
  first crossing in August 2039. Uranus in Virgo: opening "2046", FAQ first
  crossing October 2045. Both count the settled start; kept.
- Neptune in Sagittarius: the FAQ says the cohort is now "early forties to
  mid-fifties"; someone born in November 1970 is 56 in December 2026.
- Pluto in Gemini: the FAQ says the era "was ending as the twentieth century
  opened" and the body "already in Gemini when the twentieth century
  opened"; the FAQ answers "Barely" for living carriers though the youngest
  would be 112.
- Pluto in Pisces: the English said "about seventeen years" for March 2043,
  which is 16 years and three months from today. #1478 fixes it in English;
  the German now says "sechzehn".
- Children: Uranus in Taurus, Cancer and Gemini, Neptune in Aries and Pisces,
  Pluto in Capricorn and Aquarius speak to a parent reading a child's chart or
  to a reader who may be a child. No name, birth date or reading is asked for,
  and the German adds nothing the English lacks. Flagged against the
  under-13 rule in `AGENTS.md`; Pluto in Capricorn's last paragraph is the one
  most worth rewording in the English.

## Changes made in the editorial pass after the drafts

Three drafters wrote 12 files each against the same brief; I then read all 36
in full. Changes:

1. Uranus in Aries FAQ: "Man nennt diese Verbindung allerdings gern laut"
   became "Die Astrologie nennt diese Verbindung allerdings gern laut" (the
   English subject is astrologers, not "one").
2. Uranus in Gemini: "mit einem nächsten Vorbild" became "mit einem Vorbild".
3. Uranus in Pisces: "der Uranus-im-Skorpion-Typ ... der Uranus-im-Wassermann-Typ"
   read like a typology; now "Wo Uranus im Skorpion bloßlegt und Uranus im
   Wassermann neu ordnet".
4. Neptune in Gemini: "große Skeptiker" (generic masculine) became "große
   Skeptikerinnen und Skeptiker".
5. Neptune in Aries: "seit 2025 geboren" is not German; now "2025 oder später
   geboren".
6. Neptune in Pisces: "aus demselben Hahn" (a tap) became "aus derselben
   Quelle".
7. Pluto in Scorpio and Pluto in Capricorn FAQ: "Sie ist eine geteilte, und das
   nimmt das meiste persönliche Gewicht" had no noun; now "Sie ist eine
   geteilte Stellung, und das nimmt ihr das meiste persönliche Gewicht".
8. Pluto in Sagittarius: the compound "Plutolehrplan" became "Lehrstück über
   Macht".
9. Pluto in Leo: "Führung, die zur Besetzung altert" (obscure) became
   "Führung, die im Amt alt wird".

## Second pass: fixes after the independent review (head 63d115b)

The independent review returned NEEDS FIXES. Everything blocking is done:

1. **Sternzeichen rule** for Krebs, Jungfrau and Waage, as batch 1 (#1488)
   writes it ("Mars im Sternzeichen Krebs"). Applied in all nine pages
   (`{uranus,neptune,pluto}-in-{cancer,virgo,libra}`): title, description,
   every FAQ question, the link text ("Sternzeichen Krebs", "des
   Sternzeichens Waage"), the first mention in the answers and the body, and
   the running "im Sternzeichen ..." mentions. Titles stay at 60 characters or
   fewer: Neptune in Virgo became "der Traum vom Nützlichen" and Uranus in
   Cancer "das Zuhause hält nicht still" to make room. The other 27 pages
   (the other nine signs) are unchanged by this rule.
2. **Four wrong words:** "abtreiben ... Taubheit" became "abdriften ...
   Abstumpfung" (Uranus in Pisces); "handgreiflichstes" became "greifbarstes"
   (Neptune in Taurus); "Lesung" became "Deutung" (Neptune in Leo);
   "Rückgriffen" became "Rückläufen" (Pluto in Leo).
3. **Five meaning and grammar faults:** "ob früher oder künftig" for the
   English "past or future" (Pluto in Taurus); "traten dem bei, was es gab"
   (Uranus in Aquarius); "ihn" for the Jahrgang (Uranus in Cancer); the dative
   apposition in Neptune in Libra now hangs on the right noun ("Es benennt das
   gemeinsame Ideal, in dem sie träumt, und die gemeinsame Unschärfe, mit der
   sie lebt"); Pluto in Virgo's sentence now has its verb.
4. **English slips not copied:** Uranus in Aries says 2011 to 2019 in the
   opening too, and Pluto in Pisces says "sechzehn" in the FAQ and the
   opening. The two Libra subtitles are no longer identical: Pluto in Libra is
   now "Fairness als Machtfrage"; Uranus in Libra keeps "Partnerschaft neu
   verhandelt".

Polish from the same review: "Spannweite" (wingspan) became "Bandbreite" in
Pluto in Aries, Taurus, Cancer and Scorpio; the year pairs from English
hyphen ranges now read "2025/26", "2032/33" and "2039/40"; "festigt sich" is
gone from Neptune in Leo and Virgo; "die offene Kante", "das tiefe Ende" and
"Kenn deinen Platz" were replaced; Uranus in Aries no longer has "zweiter
Akte" and "Mittelstück"; "rund zwei Jahrtausende" in Pluto in Taurus; Pluto in
Libra keeps the English hedge ("nicht ohne Zusammenhang"); Neptune in
Capricorn keeps "zum größten Teil"; Neptune in Virgo's description now says
the placement, not the generation, returns in 2092. Prose was re-wrapped to
about 76 columns in the 23 files that changed.

Left for the series, not decided here: whether the heading is "In deinem
eigenen Geburtshoroskop" or "... Horoskop" (the shared table in #1472
proposes the shorter form); whether bare "Horoskop" or "Geburtshoroskop" is
used throughout (batch 2 avoids the bare word); and the `published` and
`updated` dates (2026-12-14 here, the English dates in #1493).

## Page chrome and links

- Every link starts `/de/`. The routes `/de/learn/planets/{uranus,neptune,pluto}/`,
  `/de/birth-chart/` and the twelve `/de/{sign}/` pages do not exist yet, so
  the links are correct for when German is released and dead until then.
  Nothing links to these drafts, so no reader meets a dead link now.
- No link carries a birth date, time, place or name. No token, market or
  crypto link.
- `published` and `updated` are both 2026-12-14, the day of the German text.
  The English carries 2026-07-05 and 2026-10-16.

## Per-file notes from the drafting pass

Each block gives the real editorial decisions for one article: the English
phrase, the German chosen, and the facts checked. They were written by the
drafters; I checked them against the files.

### Uranus

#### uranus-in-aries
- Edited: "treats permission as paperwork filed after the fact" became "behandelt Erlaubnis wie Papierkram, der erst nachgereicht wird"; "universal solvent" became "Patentlösung"; the "door was load-bearing" joke (a door does not bear load in German) became "ohne nachzusehen, ob die verschlossene Tür einen Grund hatte".
- Edited: "class photograph" kept as "Klassenfoto" (it works in German); "fuel gauge" kept as "Tankanzeige".
- Facts checked against the English: first crossing Mai 2010, settled März 2011, "ran through" Mai 2018, final pass März 2019, next era 2094, "Born between 2011 and 2019" (kept both "2011" and "2019").
- Heading: "The argument with permission" became "Der Streit um die Erlaubnis".
- Source oddity: the opening says the era "ran from 2011 to 2018" while the last section says "Born between 2011 and 2019". I kept each sentence as it is (the 2019 comes from the final pass ending March 2019).

#### uranus-in-taurus
- Edited: "patient sabotage of the word secure" became "das geduldige Untergraben des Wortes „sicher“"; "at a gardener's tempo" became "im Takt eines Gärtners"; "compost the old rather than torching it" kept as "kompostiert, statt es zu verbrennen".
- Edited: "modern astrologers read" became "die moderne Astrologie liest" (avoids a gendered plural).
- Facts: Mai 2018, März 2019, April 2026 (opening and FAQ agree), "cohort begins with the 2018 births" kept.
- Source oddity: the English says the era "closes" in April 2026 while Gemini's page says Uranus settled in Gemini only in April 2026 (first crossing July 2025). Not a contradiction, just an overlap; kept as written.
- Heading: "What gets rebuilt" became "Was neu aufgebaut wird". "Money" is kept as a Taurus theme (Geld) as in the English, with no market wording.

#### uranus-in-gemini
- Edited: "connective tissue" (medical in German) became "durch alles, was Menschen miteinander verbindet"; "in strollers" became "sitzt heute noch im Kinderwagen"; "static" in the FAQ became "Störgeräusche".
- Edited: the English dash style "2025-26" and "2032-33" became "seit 2025 und 2026" (description) and "bis 2032 und 2033" (last section), since the brief forbids dash glyphs. This is a small rewording, not a new fact.
- Facts: Juli 2025, April 2026, bis August 2032, letzter Durchgang Mai 2033; previous era 1942 bis 1948, August 1941, Juni 1949; "more than seventy-five years" kept as "mehr als fünfundsiebzig Jahre".
- Heading: "What this generation rewires" became "Was diese Generation umbaut" (a literal "neu verdrahtet" reads as electrician German). Title changed from "rewiring of how we talk" to "Sprache und Lernen im Umbau" for the same reason.
- Source oddity: the opening says the sign is kept "until 2033" while the FAQ says "until August 2032, with a final retrograde pass ending in May 2033". Both are kept as written; "bis 2033" in the opening is "letzten Durchgang eingeschlossen".

#### uranus-in-cancer
- Edited: "belonging practiced as a verb" became "Zugehörigkeit als etwas, das man tut" (no grammar metaphor); "the nest built to be portable" kept as "das Nest, das tragbar gebaut ist".
- Edited: "mid-century cohort" is rendered "Jahrgang der Jahrhundertmitte"; I first wrote "um 1950" and removed it because it adds a year the English does not name.
- Facts: 1949 bis 1955, August 1948, Juni 1956; next: August 2032, Mai 2033, bis 2039, Anfang 2040; "born after 2033" kept.
- Heading: "What gets renegotiated" became "Was neu verhandelt wird".
- Source oddity: the last section says "you're likely of the mid-century cohort yourself, reading a parent's or grandparent's chart". A mid-century-born reader reading a parent's chart is plausible but the grandparent case is only plausible for the next generation; I kept the English logic and phrased it as "Eltern- oder Großelternteils".

#### uranus-in-leo
- Edited: "courtship" became "Liebeswerben" (German "Brautwerbung" would be archaic); "the warmth under the wattage" became "die Wärme unter dem Scheinwerferlicht"; "the founding wing of the family's eccentricity" became "der Zweig der Familie, der die Exzentrik begründet hat".
- Edited: "doubles down" in the FAQ became "setzt noch einmal auf schöpferisches Wagnis".
- Facts: 1956 bis 1961, August 1955, August 1962; next: August 2039, Mai 2040, Ende 2045, letzter Durchgang 2046. "2039-40" in the English last section became "2039 und 2040".
- Heading: "The right to an audience" became "Das Recht auf ein Publikum".
- Source oddity: the description says the next era begins "in 2040" while the FAQ has the first crossing in August 2039 and the sign settled in May 2040. I kept "ab 2040" in the description, as the English does.

#### uranus-in-virgo
- Edited: dropped the glossary link on "placement" in the opening as well; "an aunt who reorganized every kitchen" kept as "die Tante, die jede Küche umräumte"; "a mentor's" became "des Menschen, der dich einmal angelernt hat" (no gendered noun).
- Edited: "the critic's engine running past the point of usefulness" kept as "der Motor des Kritikers, der über den Punkt hinaus läuft, an dem er nützt"; "a new regimen every quarter" became "einen neuen Plan pro Vierteljahr" ("Regime" sounds political).
- Facts: 1962 bis 1968, November 1961, Mitte 1969; next: Oktober 2045, Juli 2046, Dezember 2051, September 2052. The opening says the next era "doesn't open until 2046" (kept, "erst 2046").
- Heading: "What the cohort overhauls" became "Was dieser Jahrgang überholt".
- Source oddity: the opening says "the next doesn't open until 2046" while the FAQ has a first crossing in October 2045; the English counts the settled start. Kept both. Uncertain for a native reader: "Dosierungen" next to "Ernährungspläne" reads slightly medical; it is in the English ("dosages"), so I kept it.

#### uranus-in-libra
- Edited: "furniture" image kept ("Mobiliar der Waage") because it works in German; "a draft with room in the margins" kept as "Entwurf mit Platz am Rand"; "the pairing nobody sanctioned" became "das Paar, das niemand gutgeheißen hat".
- Edited: the English description says "this page's computed record"; the straight apostrophe is gone: "in den berechneten Daten dieser Seite".
- Facts: 1969 bis 1974, September 1968, September 1975 (retrograde pass); next: Dezember 2051, September 2052, bis November 2058, Mitte 2059. Opening: "late 1968 and 1975" kept as "zwischen Ende 1968 und 1975".
- Heading: "Rewriting the agreements" became "Die Abmachungen neu fassen". Title "the renegotiation of partnership" became "Partnerschaft neu verhandelt".
- The description is exactly 155 characters.

#### uranus-in-scorpio
- Edited: "files a report" became "legt einen Bericht vor"; "it stops charging admission" became "nimmt aber keinen Eintritt mehr"; "say the quiet part at full volume" became "das sonst Verschwiegene in voller Lautstärke auszusprechen".
- Edited: "shared money" is "gemeinsames Geld" and "shared resources" is "gemeinsame Mittel", as Scorpio themes, no market language.
- Facts: November 1974, "summer of 1975 back in Libra" kept as "den Sommer 1975 wieder in der Waage", September 1975 bis Februar 1981, final retrograde pass November 1981; next: November 2058, August 2059, bis 2065.
- Heading: "What gets unearthed" became "Was ans Licht kommt".
- Source oddity: the FAQ says the sign was held "to February 1981, with a final retrograde pass ending that November"; the opening says the same. No conflict, but the title-level description calls 1981 "the era that closed", which is the final pass year. Kept.

#### uranus-in-sagittarius
- Edited: "first toe across" (the English idiom the brief names) became "erster Übertritt"; "check it against the horizon" kept as "am Horizont zu prüfen"; "an opening bid" became "einen ersten Vorschlag" (the bidding image would sound like a market).
- Edited: "credentials" became "Abschlüsse und Titel"; "churn" became "Rastlosigkeit"; "checkpoint" became "Prüfstation".
- Facts: Februar 1981, November 1981 bis Februar 1988, Mai bis Dezember 1988, next 2065. "late thirties and forties" kept as "in den späten Dreißigern und in den Vierzigern". Uranus opposition "around 42" kept.
- Heading: "What this generation questions" became "Was diese Generation infrage stellt".
- Source oddity: the opening says "late 1981 to 1988 ... final pass ending that December", where "that December" is December 1988; I wrote "Dezember 1988" to make it unambiguous.

#### uranus-in-capricorn
- Edited: "rebellion with a permit" became "Rebellion mit Baugenehmigung"; "earns its keep" became "seinen Platz verdient"; "employee of the year quietly drafting the exit" became "die Auszeichnung als Mitarbeiter des Jahres und im Stillen schon das Kündigungsschreiben".
- Edited: "the urge to condemn the mountain" became "den Berg zu verurteilen" (a mild stretch of the English; the German image is less technical).
- Facts: first crossing Februar bis Mai 1988; "settled from that December" is written "fest ab Dezember 1988" and the FAQ says "von Dezember 1988 bis April 1995"; final pass Juni 1995 bis Januar 1996; next 2072.
- Heading: "What the cohort restructures" became "Was dieser Jahrgang neu ordnet". Title "the remodel of authority" became "der Umbau der Autorität".

#### uranus-in-aquarius
- Edited: "the sign modern astrology hands to Uranus" became "weist die moderne Astrologie Uranus zu"; "Eleven signs are places Uranus visits; Aquarius is the address" kept with "Adresse"; "its street address is yours" became "die genaue Adresse ist deine".
- Edited: "the panel on this page shows none" became "die Würdenübersicht auf dieser Seite keine anzeigt"; Uranus has no classical dignity and the German says so ("Klassisch nicht"). The modern claim is kept: Wassermann is the "Heimatzeichen von Uranus", Saturn the traditional ruler. I did not use "Domizil" for Uranus, to avoid reading as a dignity.
- Facts: erster Übertritt April bis Juni 1995, fest Januar 1996 bis März 2003, letzter Durchgang September bis Dezember 2003, next 2079.
- Heading: "What this generation redesigns" became "Was diese Generation neu entwirft".
- Open question: "Heimatzeichen" versus "Domizil im modernen Sinn" for the modern home sign. I chose the plain word; the team may want one rule across the three outer planets.

#### uranus-in-pisces
- Edited: "the way fog takes a coastline" became "wie Nebel eine Küstenlinie verschluckt"; "compassion with office hours" became "Mitgefühl mit Sprechzeiten"; "a keel" kept as "Kiel", "rudder" as "Ruder".
- Edited: "identity is treated as a medium, not a verdict" became "Identität gilt als Ausdrucksmittel, nicht als Urteil".
- Facts: erster Übertritt März bis September 2003, fest Dezember 2003 bis Mai 2010, letzter Durchgang August 2010 bis März 2011, next 2087; "earlier in 2003" kept.
- Heading: "What the cohort dissolves" became "Was dieser Jahrgang auflöst".
- Wording: "der Uranus-im-Skorpion-Typ" read slightly typological in the draft; changed in the editorial pass (see change 3 above).

### Neptune

General: no quotation marks occur in the prose at all (the English quoted
only "simple" in Taurus; I rewrote it without quotes). Glossary links dropped
in every opening paragraph. Day numbers with "Mai" (22. Mai 2038, 12. Mai
2052) are correct but check-de.mjs does not list "Mai" in its German month
pattern, so it reports a false "day numbers differ" for taurus and gemini.
The same checker flags "/de/birth-chart/" as a "link param" (it matches the
word "birth"): false positive in all 12 files.

#### neptune-in-aries
- Edited: "backed into Pisces for one last winter, and settled in for good" became "wich noch einen letzten Winter lang in die Fische zurück und bleibt seit dem 26. Januar 2026 dauerhaft"; dates kept: 30. März 2025, 22. Oktober 2025 bis 26. Januar 2026, Mai 2038, Oktober 2038 bis März 2039.
- "Where the Pisces cohort just before them absorbed everything, this one aims" became "Der Fische-Jahrgang davor nahm alles in sich auf, dieser hier hat ein Ziel im Blick" ("Kurs nehmen" avoided because of the brief's ban on "Kurs").
- "the one who went first and explained later" became a gender-free verb list: "Menschen, die gründen, sich freiwillig melden, vorangehen und erst danach erklären".
- "installed in real time" became "Die Ideale entstehen, während wir zusehen". "Watch the era's advertising" kept as "Achte auf die Werbung dieser Jahre".
- Middle heading "The glamour and the fog" became "Glanz und Nebel".

#### neptune-in-taurus
- Edited: "fog with ..." imagery kept; "The corrective is built into the sign. Actual ground, actual bread, actual hands." became "Das Gegenmittel liegt im Zeichen selbst: der Boden, das Brot, die Hände, wie sie sind" (no "wirklich/echt").
- English put "simple" in quotes; German says "das schlichte Leben ... ist selbst ein Luxus" without quotation marks.
- "a great-great-grandparent's chart, a founder's, a favorite dead novelist's" became "im Horoskop von Ururgroßeltern, einer Gründerfigur oder eines Menschen, dessen Bücher du liebst und der längst gestorben ist" to avoid gendered nouns.
- Facts checked: 22. Mai 2038, Oktober 2038 bis März 2039 (Widder), bis Juli 2051, Oktober 2051 bis Mai 2052, previous era "vor 1900", next cohort ab 2038, "bis 2051" in the body.
- Heading: "What it romanticizes, what it blurs" became "Was es verklärt, was es verwischt". "Verklären" is my standing word for "romanticize" across all files.

#### neptune-in-gemini
- Edited: title "the dream in the wires" became "der Traum in den Leitungen" (Draht in the body for "wire"); not a calque of a German idiom, but it reads naturally as old telegraph and cable image.
- "the static" in the middle heading became "Glanz und Rauschen".
- "the correspondent, the broadcaster, the wit" became "den Bericht aus der Ferne, die Radiostimme, die Schlagfertigkeit" (things, not gendered persons).
- "mint great skeptics" became "bringen auch große Skeptikerinnen und Skeptiker hervor" (the drafted generic masculine was changed in the editorial pass; no colon or star forms).
- Dates checked: Juli bis Oktober 2051, 12. Mai 2052, Juli 2065, Januar bis Mai 2066, previous era last pass until Mai 1902, start "vor 1900". Body keeps "von Mai 2052 bis 2065" as the English.

#### neptune-in-cancer
- Edited: "ducks back into Gemini for a few months of 2066" became "taucht 2066 für einige Monate in die Zwillinge zurück" (the verb keeps the image of the English).
- "the childhood remembered warmer than the thermometer recorded" kept as an image: "die Kindheit, die man wärmer erinnert, als das Thermometer sie gemessen hat".
- Middle heading "Nostalgia and its edits" became "Nostalgie und ihre Retuschen" ("Retusche" carries the editing metaphor better than "Bearbeitung"; the body then says "sie ist Bearbeitung").
- Dates checked: 3. Juli 2065, Januar bis Mai 2066, bis September 2078, Januar bis Juli 2079; previous 1902 bis 1914, first crossing Mitte 1901, last returns into Mai 1916.
- "fourth house, doubly so" became "im vierten Haus verdoppelt".

#### neptune-in-leo
- Edited: "Glamour is Neptune's native product" became "Glamour ist das Hausprodukt des Neptun" (the German "Hausprodukt" is a mild pun on home sign; check if too cute for a native reader).
- "the third act tends to arrive with the house lights still down" became "der dritte Akt kommt oft, wenn im Saal noch kein Licht angegangen ist".
- "the generation whose portraits hang furthest down the hall" kept as "bei der Generation, deren Porträts am weitesten hinten im Flur hängen".
- "Late nineties" kept: "geboren Ende der 1920er-Jahre, sind jetzt Ende neunzig".
- Dates checked: 1. September 2078, Januar bis Juli 2079, bis September 2092, März bis Juli 2093; previous 1916 bis 1928, first crossings from Ende 1914, final pass until Juli 1929.
- Description shortened to fit 155 characters (now "so wird sie persönlich").

#### neptune-in-virgo
- Edited: "the sign that reads labels" became "im Zeichen, das Etiketten liest"; opening reworded to "Jungfrau-Jahre" so the sentence does not stack prepositions.
- "the regimen instead of the meal" became "der Plan statt der Mahlzeit" (German "Regime" would sound political).
- Kept the dignity claim exactly: Neptun hat in keinem Zeichen klassische Würden, die Jungfrau ist nicht sein Exil im traditionellen Sinn; "note for the tables" became "Anmerkung für die Würdentabellen". "Würde" is my word for the English "dignity" in running text, with "Exil" for detriment as in the brief.
- "at the server's expense" became "auf Kosten derer, die dienen" (avoids the English pun on "server").
- Dates checked: September 2092 bis März 2093, 5. Juli 2093, "über 2100 hinaus"; previous 1929 bis 1942, first crossing September 1928, final pass until August 1943.

#### neptune-in-libra
- Edited: "marriages and treaties held together by sheer sustained idealism" became "Ehen und Abkommen, die allein durch anhaltenden Idealismus zusammenhalten".
- "surfacing years later with interest" became "Jahre später umso heftiger wiederkehrt" because "Zinsen" is finance language.
- "peace and quiet" became "Frieden und Stillhalten".
- "a long peace kept at unclear price" became "ein langer Frieden, dessen Kosten nie klar benannt wurden".
- Dates checked: 1943 bis Ende 1955, first crossing Oktober 1942, settled from August 1943, final retrograde pass until Oktober 1956, "165 Jahre", not before 2100.
- Heading "What harmony costs" became "Was Harmonie kostet".

#### neptune-in-scorpio
- Edited: "drawer of things it would rather not discuss" became "Schublade mit den Dingen, über die sie lieber nicht spricht", the opening image kept.
- "permanent resident" became "Dauergast"; "reaches for the light switch" kept as "zum Lichtschalter greifen".
- "the analyst, the mystic, the artist who went too far and reported back" became thing-nouns in the FAQ: "die Analyse, die Mystik, die Kunst, die zu weit ging und davon berichtete" (avoids gendered persons).
- Dates checked: 1957 bis 1970, first crossings from Dezember 1955, settled August 1957 bis Januar 1970, final retrograde pass until November 1970.
- Heading: "What the era romanticized" became "Was die Epoche verklärte". Description shortened to 155 or below.

#### neptune-in-sagittarius
- Edited: "Sagittarian Neptune can wear beliefs like passport stamps" became "trägt Überzeugungen wie Stempel im Reisepass"; "the promised land visited and found ordinary" became "das gelobte Land, besucht und gewöhnlich gefunden".
- "guide and guru, conviction and costume" became "Wegweiser und Guru, Überzeugung und Verkleidung".
- "keep you packing" became "das dich weiter packen lässt".
- "the teacher unmasked" became "die entlarvte Lehrperson" (no gendered form).
- Facts checked: Januar bis Mai 1970, ab November 1970, 19. Januar 1984, Juni bis November 1984, "vierzehn Jahre".
- Source oddity: the English says the cohort "now runs from its early forties to its mid-fifties". Born November 1970 is 56 in December 2026, so "Mitte fünfzig" is approximate; kept as the English says.

#### neptune-in-capricorn
- Edited: "fog with letterhead" became "Nebel mit Briefkopf" (works in German as is); "go translucent on schedule" became "planmäßig durchsichtig wurden".
- English "what demographers call millennials" became "was man als Generation Y oder Millennials bezeichnet" (no sociological jargon beyond the common terms).
- "The invoice" in the tenth house became "mit der üblichen Rechnung dazu"; kept as a mild image, not finance advice.
- "ambition with its fog burned off" became "Ehrgeiz, von dem der Nebel abgebrannt ist".
- Facts checked: 19. Januar 1984, Juni bis November 1984 Schütze, 29. Januar 1998, August bis November 1998; title says 1984 bis 1998, body "zwischen 1984 und Anfang 1998".
- Heading "The glamour of competence" became "Der Glanz der Kompetenz".

#### neptune-in-aquarius
- Edited: "Technology is not a tool in this imagination; it is weather" became "Technik ist in dieser Vorstellung kein Werkzeug, sondern Wetter".
- "the feed's agreement" became "die Zustimmung im Netz", FAQ "den Konsens der sozialen Medien" (no "Feed").
- "the parish or the union hall" became "die Gemeinde oder die Gewerkschaft".
- "a partner who is also a cause" became "einen Menschen an der Seite, der zugleich ein Anliegen ist".
- Facts checked: 29. Januar 1998, Rückzug in den Steinbock August bis November 1998, 4. April 2011, August 2011 bis 3. Februar 2012; opening "Januar 1998 ... Februar 2012".
- Heading: "The crowd and the fog" became "Die Menge und der Nebel".

#### neptune-in-pisces
- Edited: "the same tap" became "aus derselben Quelle"; "the levees" kept as "Deiche".
- "the artist, the healer, the friend" became noun phrases: "die Kunst, das Heilen, die Freundschaft" (no gendered persons).
- Rulership claim kept as in the English: moderne Astrologie ordnet Neptun die Herrschaft über die Fische zu, Jupiter herrschte zuerst, Neptun hat keine klassische Würde, "Neptun unverdünnt, nicht Neptun erhöht". I did not call it a Domizil, because the English does not.
- Dates checked: 4. April 2011 bis August 2011, 3. Februar 2012 bis 30. März 2025, 22. Oktober 2025 bis 26. Januar 2026; body "erstmals im April 2011, blieb ab Februar 2012, zog am 30. März 2025 ab".
- Heading "The fog at home" became "Der Nebel zu Hause". The line "friends who exist and friends who half do" became "Freundschaften mit Menschen, die es gibt, und mit solchen, die es halb gibt".

### Pluto

General decisions for all 12 files
- "Pluto's" and similar genitives rephrased or written "Plutos" (no apostrophe), e.g. "Plutos Spannweite", "Plutos berechnete Daten".
- Generation labels: "Gen X/Z/Alpha" written "Generation X/Z/Alpha", "Silent Generation" as "Stille Generation", "baby boom" as "Babyboom", "millennial" as "Millennials". "Greatest Generation" is kept as an English proper name in German low-high quotes (Cancer), since there is no settled German term. Uncertain for a native reader: it could also be "die Kriegsgeneration", but that is a different, narrower label, so I left the English name.
- "cohort" never used: "Jahrgang", "Generation" or a plain relative clause. "the individual work" became "die Arbeit am Einzelnen" (house and aspects), used in the same form in several files for consistency.
- Every FAQ list has the same number of entries as the English (Aries 4, Taurus 4, Gemini 3, Cancer 4, Leo 4, Virgo 4, Libra 4, Scorpio 4, Sagittarius 4, Capricorn 4, Aquarius 4, Pisces 4). I scripted a check that every year and every "Month D, YYYY" / "Month YYYY" in the English source appears in the German file in the German form.
- Glossary links in the opening paragraphs are dropped (plain "Pluto"); exactly one planet-page link, one sign-page link and one birth-chart link per file.
- Frontmatter has `locale: 'de'` and `draft: true` added; published/updated are both 2026-12-14 as the brief says (the English files carry 2026-07-05 and later updated dates).

#### pluto-in-aries
- Edited: "That gap makes this page unusual: it describes your ancestors, or children two generations ahead, nobody in between" became "Sie beschreibt entweder deine Vorfahren oder Kinder, die erst in zwei Generationen zur Welt kommen, und niemanden dazwischen".
- Edited: "Aries hands a Pluto generation the bluntest power" turned into "gibt einer Plutogeneration die unmittelbarste Macht"; "bluntest" had no good German equivalent that stays dry, "unmittelbarste" says the same (power to start things without mediation).
- Edited: "the pioneer who clears ground other people get to build on" became "die Pionierarbeit, die Boden freiräumt, auf dem andere bauen dürfen" (no gendered noun).
- Edited: "parish records" is "Kirchenbücher", the German term for exactly this source; "twelve-year sprint ... through Scorpio" is "Zwölf-Jahres-Spurt ... durch den Skorpion".
- Checked: 17. Juni bis 11. Juli 2066, April bis September 2067, 23. Februar 2068, Juni 2095, März 2097 all as in the English FAQ and body.

#### pluto-in-taurus
- Edited: "the heaviest portfolio" is "das schwerste Aufgabenfeld" as the brief asks. The word Portfolio does not appear anywhere in the 12 files (checked by script).
- Edited: "questions about soil and labor are power questions wearing work clothes" replaced with "Machtfragen sind, auch wenn sie als Sachfragen auftreten" (same job: power hidden in plain matters, no clothing image).
- Edited: "reserves" in the Taurus values list is "Vorräte" (not a finance word); "a foundation and a hoard" is "ein Fundament und ein Hort".
- Edited: dignity FAQ keeps the English claim exactly: no classical dignity in any sign, some modern writers call Taurus the "Exil" by symmetry with Scorpio, this site assigns only the modern rulership of Scorpio. "Detriment" is "Exil" as in the brief, "dignities" is "Würden".
- Edited: "the previous crossing ended in the nineteenth century, next begins with two brief passes in 2095 and 2096, settling March 2097" kept; "cohort" avoided with "Jahrgang mit Pluto im Stier".
- Source oddity: the English FAQ says "It first touches Taurus from June 9 to September 20, 2095" while Aries says Pluto stays in Aries "until June 2095"; these agree (Aries leaves in June, Taurus is touched from 9 June), so no real conflict. Kept as written.

#### pluto-in-gemini
- Edited: "the sheer speed of the word" is "die schiere Geschwindigkeit des Wortes"; "case file" ("every generation since has inherited the case file") is "die Akte", short and legal enough.
- Edited: "lives on paper" became "existiert heute nur noch auf Papier"; "genealogy work that eventually hands everyone a birth date" became "Ahnenforschung, die früher oder später jedem ein Geburtsdatum ... in die Hand gibt".
- Edited: "doubled back twice as it crossed the border with Cancer" is "kehrte beim Übergang zum Krebs zweimal um"; dates 10. September 1912, 26. Mai 1914, Oktober 1912 bis Juli 1913, Dezember 1913 bis 26. Mai 1914 match the English FAQ.
- Edited: "Barely" (is anyone alive) is "Kaum", as in the English.
- Source oddity: the FAQ answer says "The era was ending as the twentieth century opened" while the body says "Pluto was already in Gemini when the twentieth century opened" and the sign was left only in 1914. Both are kept as written. Also "Barely" and "among the very oldest people on earth": those born in spring 1914 would be 112 in 2026, so "kaum" is generous; kept as the English has it.

#### pluto-in-cancer
- Edited: "treating walls as a moral project" became "indem sie Mauern zu einem moralischen Vorhaben machte"; "the household that raised the household" became "die Familie, die die Eltern großzog" (the English line is a riddle; this is the clear reading of it).
- Edited: "kept the door open and the soup warm regardless of who knocked" is "hielt die Tür offen und die Suppe warm, wer auch immer anklopfte", kept the image because it is not an English idiom.
- Edited: "Twenty-seven years" is written out ("siebenundzwanzig Jahre") in the body, as the English does; FAQ uses "Siebenundzwanzig Jahrgänge". Kept 1912 to 1939, Mai 1914, Oktober 1937, 14. Juni 1939.
- Edited: "Americans call the Greatest Generation" is "was man in den USA die Greatest Generation nennt", with the name in German quotes.
- Source oddity: the English says "The generation ... drew Pluto in the sign of home" (opening); I rendered it as "kam mit Pluto im Zeichen des Zuhauses zur Welt" instead of the lottery image "drew".

#### pluto-in-leo
- Edited: "moved the throne" is "verrückte den Thron" (to shift, a natural German verb for this); "importance mostly arrived through station" is "Bedeutung kam meist durch Stand".
- Edited: "the spotlight that won't release, leadership aging into occupancy" became "das Rampenlicht, das nicht loslässt, Führung, die im Amt alt wird" (the drafted "zur Besetzung altert" was too dense; changed in the editorial pass).
- Edited: "spend on purpose" is "gezielt einsetzen" (dropped the spending image to stay clear of money language).
- Edited: "selfish placement" FAQ title is "selbstsüchtige Stellung"; dates 7. Oktober 1937, 14. Juni 1939, Oktober 1956, Januar bis August 1957, April bis Juni 1958 match.
- Edited: "the cohort that turned individuality into infrastructure" is "der Jahrgang, der Individualität zur Infrastruktur machte".

#### pluto-in-virgo
- Edited: "trading the spotlight for the wiring behind it" is "tauschte das Rampenlicht gegen die Verkabelung dahinter"; "marketing decks" in the FAQ is "Marketingpräsentationen".
- Edited: "criticism as a permanent address ... the health regimen as a second job" is "Kritik als Dauerwohnsitz ... das Gesundheitsprogramm als zweiter Beruf".
- Edited: "Where the Leo generation asked to be seen, this one asked to see the manual" is "Wo die Generation mit Pluto im Löwen gesehen werden wollte, wollte diese die Gebrauchsanweisung sehen."
- Edited: the English title "taking the system apart" is "das System auseinandernehmen"; the closing line "the sign explains the generation's toolkit, the house says where you were handed it" is kept.
- Checked: 20. Oktober 1956, 10. Juni 1958, 5. Oktober 1971, 17. April bis 30. Juli 1972, sixteen years.

#### pluto-in-libra
- Edited: "Divorce went from scandal to paperwork" is "Die Scheidung wurde vom Skandal zum Behördengang" ("Papierkram" read like a joke).
- Edited: "custody schedules" is "Sorgerechtsregelungen"; "every option held open past its expiration" is "jede Möglichkeit, die über ihr Verfallsdatum hinaus offen gehalten wird".
- Edited: the English "weight balanced" is "Gewichte ausgeglichen", "Fairness ... is not the absence of power but its most careful distribution" is kept as a closing aphorism.
- Edited: description rewritten (133 characters) because the first draft ran 158.
- Checked: 5. Oktober 1971 bis April 1972, 30. Juli 1972, 5. November 1983, 18. Mai bis 28. August 1984; thirteen years.

#### pluto-in-scorpio
- Edited: "buried things ... operating on home ground" is "Planet des Vergrabenen, auf heimischem Boden am Werk"; "sprint end of its range" is "Sprintende seiner Spannweite".
- Edited: "discusses therapy, attachment styles, and family patterns over coffee, in the tone their grandparents kept for the weather" is "beim Kaffee ... in dem Ton, den ihre Großeltern für das Wetter hatten". "Bindungsstile" is the standard German term in psychology.
- Edited: "a secret, which corrodes, and privacy, which doesn't" is "ein Geheimnis, das zerfrisst, und Privatsphäre, die es nicht tut".
- Edited: rulership FAQ keeps the claim: modern astrology gives Scorpio to Pluto, classical to Mars, both in use, Pluto holds no classical dignity, so a modern fit and not an ancient title.
- Source oddity: the opening says "Only one living generation has Pluto in the sign modern astrology gives it to rule", which is true but the FAQ and the body also say "Twelve years" and "about a dozen years" while 1983 to 1995 with the 1995 final pass is nearer twelve to thirteen; kept as written.

#### pluto-in-sagittarius
- Edited: "load-bearing" question is "eine tragende" Frage; "passport-stamp approach to ideas" is "Ideen sammeln wie Stempel im Reisepass"; "the view from nowhere" is "den Blick von nirgendwo", the German title of Thomas Nagel's book and the usual term, which a German reader will recognize.
- Edited: "the pulpit, the lectern, the byline" is "Kanzel, Pult, Autorenzeile".
- Edited: "worn lightly" is "leicht getragen"; "a Pluto curriculum" became "ein Lehrstück über Macht" (the drafted compound "Plutolehrplan" was too playful; changed in the editorial pass).
- Edited: the opening is split from the English chain "settled in that November ... returning once from June to November of that year" into shorter sentences; dates 17. Januar 1995, November 1995, Januar 2008, Juni bis November 2008.
- Edited: the English "Gen Z" overlap line is "Generation Z"; "whoever is naming generations that year" is "die, die in dem Jahr gerade Generationen benennen".

#### pluto-in-capricorn
- Edited: "turned eighteen this year" and "turned eighteen in 2026" both kept (FAQ: "Die Ältesten wurden 2026 achtzehn").
- Edited: "Distrust isn't this generation's rebellion. It's the weather it was raised in." is "Misstrauen ist nicht die Rebellion dieser Generation. Es ist das Wetter, in dem sie aufwuchs."
- Edited: "extend trust to track records, never to titles" is "Vertrauen nach dem bisherigen Tun vergeben, nie nach Titeln" (a "Leistungsbilanz" sounded like accounting).
- Edited: "your particular kid" is "dein Kind im Besonderen"; kept the English's address to parents.
- Checked: 26. Januar 2008, Juni bis November 2008 (the body says "that summer"; the FAQ gives June to November), November 2008 bis März 2023, 19. November 2024.
- Source oddity: the body says Pluto "stepped back into Sagittarius once that summer", while the FAQ gives June to November; "Sommer" and "Juni bis November" are both kept as each sentence has it. Also the last paragraph speaks to someone who is "a 2008 to 2024 birth reading this", i.e. possibly a child; I kept the sentence because it only restates the sign meaning, but it could be reworded.

#### pluto-in-aquarius
- Edited: "Pluto here moves the power question from the top of the tower to the shape of the network" is "verschiebt hier die Machtfrage von der Spitze des Turms auf die Gestalt des Netzes"; "Power in the plural" heading is "Macht im Plural".
- Edited: "machine intelligence" is "künstliche Intelligenz", the established German term; "previews" is "Vorstöße".
- Edited: the long English final paragraph (a parenthesis inside a parenthesis chain) was split into two sentences about the eleventh and fifth house; the content is the same.
- Checked: 19. November 2024, bis März 2043, letzter Durchgang bis 19. Januar 2044, März bis Juni 2023, Januar bis September 2024, "unter vier Jahre alt".
- Source oddity: the opening says "stays until 2043" and the FAQ "until March 2043, with a final pass ending January 19, 2044"; consistent, and the description says "until 2044". Kept. The line "worth checking which of your houses Aquarius occupies" assumes sign equals house; kept.

#### pluto-in-pisces
- Edited: "a field guide filed in advance" is "ein Bestimmungsbuch, das im Voraus angelegt wurde" (a Bestimmungsbuch is the German field guide for plants and birds).
- Edited: "which imagined things (stories, faiths, futures) get to organize real life" is "welche vorgestellten Dinge (Geschichten, Religionen, Zukunftsbilder) das gelebte Leben ordnen dürfen" ("Glaube" for faith elsewhere, "Religionen" here to avoid repeating it).
- Edited: "name the territory, then wait for the people" is "das Gebiet benennen und dann auf die Menschen warten".
- Edited: "As a transit, quite possibly" is "Als Transit gut möglich".
- Source oddity: the FAQ says the previous crossing "ended about two centuries ago"; that agrees with the late 1700s to early 1800s, kept. Also, "The first of those births arrive about seventeen years from now" sits beside the opening "March 9, 2043, about seventeen years from now"; fine from December 2026 (16 years and three months), so "siebzehn" is slightly high. Kept as the English says.

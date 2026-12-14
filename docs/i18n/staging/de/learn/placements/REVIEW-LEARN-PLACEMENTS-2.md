# Review notes: German Learn placements, batch 2 (ZOD-557)

Venus, Jupiter and Saturn in the twelve signs: 36 drafts. Batch 1 (Sun, Moon,
Mercury, Mars) is separate. Nothing here is published: every file has
`draft: true`, and there is no `de` locale, route or content entry yet, so
nothing under `src/` changed and the site is byte for byte what main builds.

## What was done

Each article was written from the English source in
`src/content/learn/placements/`, then edited a second time by a different
pass, against the English, as native German rather than as a translation.
Facts, dates, durations and the order of ideas are the English's. German
phrasing, images and sentence rhythm are not: idioms were replaced, English
noun chains broken up, and the dry, plain voice kept.

Length: the German bodies are 99 to 111% of the English bodies (average 106%).
Front matter keeps `kind`, `planet`, `sign`, `published` and `updated` as in
English, adds `locale: de` and `draft: true`.

## Rules checked by script (all 36 files pass)

| Rule | Result |
| --- | --- |
| `draft: true`, `locale: de` | all 36 |
| `title` at most 60 characters | longest 60 (saturn-in-aquarius) |
| `description` at most 155 characters | longest 155 (venus-in-scorpio, jupiter-in-capricorn) |
| FAQ entries | same count and order as the English |
| `du` register | no `Sie`, `Ihr` or `Ihnen` as address |
| Quotation marks | `„…“` only, no straight or English quotes, no `«»` |
| Dashes | no em dash, no en dash anywhere |
| `Was steht … für?` calque | none (`Wofür steht …?`, `Was bedeutet …?`, `Ist …?`, `Wann …?` instead) |
| Links | all internal links start with `/de/`; every English link kept except glossary links |
| Planet link | exactly one `/de/learn/planets/{planet}/` per article |
| Recurring H2s | `Wie es sich zeigt`, `Die Wachstumsaufgabe`, `In der Liebe` in all files |
| Dignity words | `Domizil`, `Exil`, `Erhöhung`, `Fall` only; none of Detriment, Exaltation, Wohnsitz |
| Model or tool names | none |

The checker is not committed (it lived outside the repository); the table is
a record of what was run.

## Decisions a native reviewer should confirm

1. **Dignity words.** Where the English names a dignity it is named with the
   one German word: Venus in Libra and Taurus (Domizil), Venus in Aries and
   Scorpio (Exil), Venus in Virgo (Fall), Jupiter in Cancer (Erhöhung),
   Jupiter in Virgo (Exil), Jupiter in Capricorn (Fall). "Fall" collides with
   the everyday word, so on first use it is marked as the technical term
   (`„im Fall“`, "der Fachbegriff"). Where the English only says "its own
   sign" or "one of its home signs", the German does not add a dignity word
   (for example Jupiter in Gemini, Saturn in Capricorn).
2. **Prepositions.** im Widder, im Stier, in den Zwillingen, im Krebs, im
   Löwen, in der Jungfrau, in der Waage, im Skorpion, im Schützen, im
   Steinbock, im Wassermann, in den Fischen, in titles, descriptions and FAQs.
3. **Glossary links dropped.** The English opens each article with a
   `/learn/glossary/#planet` link. No German glossary route exists, so those
   links (one per article) are plain text in German, as in the Italian batch.
   The planet's own page link stays, once per article.
4. **`Venus` retrograde cadence.** The placement articles never state the
   cycle (they say "about once a year" for a sign visit), so the German
   states none either. If a cadence is ever added, it is about 19 months
   (584 days between retrogrades). The English planet page,
   `src/content/learn/planets/venus.mdx`, says "every 18 months" in its
   description, FAQ and body. That is the English side, not touched here:
   see the ideas below.
5. **Titles and subtitles are rewritten, not calqued.** A few that deserve an
   ear: "Saturn im Schützen: Glaube mit Fahrprüfung", "Jupiter in der Jungfrau:
   Vertrauen ins Reparierbare", "Venus im Stier: Liebe, die hält" (plays on
   holding and lasting where the English says "love you can hold"),
   "Saturn in den Fischen: Mitgefühl mit Ufer", "Jupiter im Schützen: Wachstum
   im eigenen Domizil".
6. **Wordplay that does not carry over.** Venus in Sagittarius, English
   "settle" (settle down and settle for) is `sich einrichten`, glossed once
   as sich niederlassen und sich abfinden. "Advanced course" (Venus in Taurus,
   Venus in Virgo) became "Kür" and "hohe Schule". Both are judgement calls.
7. **One-off middle headings** (the three recurring H2s are fixed above):
   Jupiter: Der weite Kreis, Anfangen, Der wachsende Tisch, Das verdiente Ja,
   Lernen und Gespräch, Wachsen mit Publikum, Wachsen in Gesellschaft, Die
   offene Hand, Der lange Lehrplan, Wohin die Tiefe führt, Was sich
   ansammelt, Die nützlichen Künste. Saturn: Abstand und Pflicht, Bremse und
   Motor, Mauern und Türen, Was der Aufstieg kostet, Vom Reden zum Handwerk,
   Aufmerksamkeit oder Respekt, Das Gewicht des Ja, Wo das Wasser auf die
   Mauer trifft, Überzeugung unter Last, Der Preis der Kontrolle, Der leere
   Vorratsschrank, Wenn die Genauigkeit sich gegen dich wendet. Venus has none
   (three recurring headings only, as in the English).
8. **Coinages and idioms to hear read aloud:** "Heimspiel", "Lehrgeld"
   (tuition), "Strichliste" (running tally), "Das Handwerk liefert ab",
   "Saturn führt hier zurück in sein eigenes Zeichen" (Saturn Capricorn, the
   Saturn return). Two earlier coinages were replaced before this review:
   "Zeig-mal-her-Verhältnis" is now the „Beweis es mir“ stance, and "Flanke
   des Bergs" is now "Seite des Bergs".

## Differences from the English in substance

None intended. Each pass was told to add and drop nothing. The first writer of
four Jupiter files (Cancer, Gemini, Capricorn, Leo) padded them with short
images the English does not have, to satisfy a length check that had a bug
(it compared the body to the whole English file, front matter included). The
second pass removed those; the Gemini body is now 99% of the English body.
Small wording adjustments exist where German forces a choice (gender-neutral
phrasing such as "Menschen mit dieser Platzierung", "wer … hat"; "Geburtshoroskop" for the
chart, "Horoskop" never alone). A native read should still
compare against the English for any sentence that reads as new.

## Not done, on purpose

- No `src/` edit, no `de` locale registration, no route, no entry in
  `src/data/learn-translations.json`, no sitemap or hreflang change.
- No staging of batch 1 (Sun, Moon, Mercury, Mars) or any other planet.
- The English sources were not changed.

## To publish later (not part of this PR)

German is not yet in `LOCALES` (`src/lib/i18n/core.ts`) or in the
`localizedLearnBase` enum in `src/content.config.ts`; the placements would move
to `src/content/learn-i18n/de/placements/` after a native read, with the
route and `learn-translations.json` entry added by the release PR (each step
needs Dias, per the locale runbook). Links already point to `/de/…`, which
the release adds.

## Ideas for Dias

1. The English Venus page says retrograde "every 18 months" in three places
   (`src/content/learn/planets/venus.mdx`, description, FAQ and body). The
   figure is about 19 months (a retrograde every 584 days). It is a small
   fix to the English, but it is an accuracy claim, so it waits for your
   yes; the German planet article should follow whichever number you pick.
2. Each placement page could carry one line saying in which years the planet
   is in that sign (Saturn's return window falls in the sign for about
   two and a half years of births). The computed windows already exist; a
   line like "Saturn im Steinbock: Geburtsjahre 2017 bis 2020" would answer
   the question people actually search first. It needs a small component and
   your approval of the wording.

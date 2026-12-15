# German Learn hubs and glossary: editorial review, 2026-12-14

Linear: ZOD-569. Branch: `claude/de-learn-hubs-and-glossary`.

Scope: the `/de/learn/` index, the four Learn hubs (Planets, Houses, Placements,
Aspects) and `/de/learn/glossary/`, written in `docs/i18n/staging/de/learn-hubs/`:

| File | English twin | Words |
|---|---|---|
| `learn-index.mdx` | `src/pages/learn/index.astro`, `src/islands/LearningPath.tsx`, `src/lib/learn-topics.ts` | about 1,640 |
| `planets.mdx` | `src/pages/learn/planets/index.astro` | about 600 |
| `houses.mdx` | `src/pages/learn/houses/index.astro` | about 710 |
| `aspects.mdx` | `src/pages/learn/aspects/index.astro` | about 510 |
| `placements.mdx` | `src/pages/learn/placements/index.astro` | about 680 |
| `glossary.mdx` | `src/pages/learn/glossary/index.astro`, `src/data/glossary.ts`, `src/data/context-help.ts` | about 9,540 (145 terms) |

Method: each file was written natively in German from its English twin (same
structure, same facts, same links, new sentences). The glossary was generated from a
German source table by a script that refuses to write unless all 145 English slugs
are covered and each term keeps its plain definition, receipt and guide link exactly
where the English has one. Everything is AI-written. **This is not a native human
review.** A native speaker still has to read these before anything is released.

Verdict: **natively written and ready for a native read.** Register is `du`
throughout, quotes are „…“, ranges use "bis".

## Release status

- Every file has `draft: true` and `locale: de`. Nothing here is published or wired
  into the site: there is no German Learn route, `/de/` URL, sitemap entry or hreflang.
- The files live in `docs/`, not in `src/content/`, on purpose, as in ZOD-552. A hub
  is a page of lists and strings, not a content-collection article, so each file holds
  its page strings as front matter (with the English source named in comments) and a
  short German body for the intro paragraphs. Turning them into the German page
  components belongs to the R1 route work.
- Zero edits to `src/`, `public/` or `.github/`. Only new files under
  `docs/i18n/staging/de/`.
- Titles are stored without the " | Zodiacs.org" suffix the English pages append; the
  layout adds it.

## What was checked

All by script over every file (`learn-index`, `planets`, `houses`, `aspects`,
`placements`, `glossary`):

| Check | Result |
|---|---|
| Em dash, en dash or other dash glyph (U+2010 to U+2015, U+2212), and " - " used as a dash | none |
| `title` at most 60 characters, `description` at most 155 | all pass (titles 41 to 55, descriptions 140 to 151; the glossary title is checked with its `{count}` expanded) |
| `draft: true`, `locale: de` | all six |
| Front matter parses as YAML | all six |
| Internal links | every `href` and Markdown link starts with `/de/` (or is an in-page `#` anchor); glossary links go to `/de/learn/glossary/#...` |
| Straight quotes in copy | none; German quotes „…“ only |
| German banned-term patterns (invest*, Aktie, Börse, Wette, Lotto, Glücksspiel, garant*, Krypto*, Blockchain, Token, Markt*, diagnos*, *krankheit, heil*, Therapie) | no hits |
| English-leftover pattern | hits only on slug and id values (`retrograde`, `return`, `signs`), which are English by design (the routes and stored progress use them); no hit in any visible string |
| Watch list (Schicksal, vorherbestimmt, "mit Sicherheit", versprochen) | none |
| "Sternzeichen" first for Krebs, Jungfrau, Waage | titles, headings, chip and tile text, link labels and the first mention on each page carry it (see "Open questions" for what stays bare) |
| Glossary parity with English | 145 of 145 slugs, none missing, none extra; plain definition, receipt and guide link present exactly where the English has them |
| Planets | exactly ten, Sonne and Mond included, in the English order |
| Dignities | Domizil, Erhöhung, Exil, Fall |
| Placement headings | "So zeigt es sich" / "Was es zum Lebendigsein braucht" / "Wo es wachsen kann" |

## Repository gates (run on this branch, 2026-12-14)

| Command | Result |
|---|---|
| `npm ci` | passed |
| `npm run build` | passed (exit 0, schema validation 0 errors, bundle budgets pass) |
| `npm run check` | passed (0 errors, 0 warnings, 122 hints) |
| `node scripts/check-dist.mjs` | passed (5,825 HTML files, registry intact) |
| `npm test` | 12,501 passed, **4 failed**, 134 skipped. All four are unrelated to this change, which adds only files under `docs/` |

The four failures: three in `tests/returns-worked-examples.test.ts` ("the preregistration
commit is in no range of this history": the cloud checkout is a shallow clone, so the
git history those tests read is missing), and one in
`scripts/github-actions-trust-contract.test.mjs` (an extra `pr/src/environ` file in the
sandbox copy). They were not re-run on `main` from this environment; CI on the pull
request is the check that counts.

## Numbers the engine fixes

Orbs were read from `ASPECTS` in `src/lib/engine/aspects.ts` (the code that draws the
chart), not from memory, and written as data on the aspects hub and in the glossary
receipts:

| Aspect | Exact | Orb | With Sun or Moon |
|---|---|---|---|
| Konjunktion | 0° | 8° | 10° |
| Sextil | 60° | 4° | 5° |
| Quadrat | 90° | 7° | 8° |
| Trigon | 120° | 7° | 8° |
| Opposition | 180° | 8° | 10° |

An active transit uses 3° (`TRANSIT_ORB`), also stated in the "Orbis" receipt. These
match the English glossary and the ZOD-552 articles.

## Terminology decisions

Decks and articles already staged use these terms, so the hubs follow them:
Geburtshoroskop, Aszendent, Orbis, Häuserspitze, Qualität (kardinal, fix,
veränderlich), Stillstand, Zeichenwechsel, Rückläufigkeit, Saturnwiederkehr, Synastrie,
Domizil, Erhöhung, Exil, Fall.

New in this ticket, to confirm with a native reader:

- **Sect** is "Tag- und Nachtzugehörigkeit" (alias "Sekte"), and the sect light is
  "Leitlicht". "Sekte" alone reads as cult in German.
- **Rising sign** is "Aszendentenzeichen" where the sign is meant and "Aszendent (AC)"
  where the angle is meant.
- **Zodiac season** is "Zeichenzeit", **eclipse season** is "Finsternisperiode",
  **void of course** is "Mond ohne Kurs", **ingress** is "Zeichenwechsel".
- **Solar return** is "Sonnenwiederkehr (Solarhoroskop)".
- **Modality** is "Qualität", to match the signs' core articles.
- The role and theme lines on the Planets, Houses and Aspects hubs reuse the German
  lines of the core articles (ZOD-552), so a hub row and its article say the same.

## Deviations and additions over the English

- **Aspects hub:** the orb and the luminary orb are added as data to each row. The
  English page gets them from the engine at build time.
- **Placements hub:** one sentence is added naming the three section headings the
  placement articles use, so a reader sees what each page holds.
- **Glossary:** all 145 terms are translated, not only the 22 core-level ones. Sign
  entries are headed "Sternzeichen X" and sorted under the sign's own name, so
  "Sternzeichen Krebs" files under K.
- **Learn index:** the sign taglines (English: one line of `essence` per sign) are
  rewritten in German, not translated word for word. The two long reads and the topic
  descriptions are translated from `learn-topics.ts`.
- **Stored progress ids** (`signs`, `planets`, `planets-houses`, `aspects`,
  `big-three`) stay English: the saved-chart practice reads them.

## Open questions for a native reader

1. **Sternzeichen on bare lists.** Krebs, Jungfrau and Waage carry "Sternzeichen" in
   titles, headings, chips, tiles, link text and the first mention. Inside a list of
   signs in a definition ("Wasser ist das Element von Krebs, Skorpion und Fischen" and the
   day and night sign entries) they stay bare, because the list context is
   unambiguous and nine "Sternzeichen" prefixes would read as noise. Say if you want
   them everywhere.
2. **Chip and tile prefix.** On the hubs only Krebs, Jungfrau and Waage take the
   prefix, so one row of twelve chips has three longer ones. The alternative is
   "Sternzeichen" on all twelve or on none; the rule in the brief points at the first.
3. **Taglines.** The twelve sign lines are new German copy and the part most worth a
   native ear.
4. **"Leitlicht"** for the sect light is a coinage; "Sektlicht" and "Tag- oder
   Nachtlicht" were the alternatives.

## Not covered

- `NatalAspectsHubSection` on the aspects hub (the natal planet-pair pages): its
  strings and links belong to the natal-aspects release, which has no German pages.
- The alt texts of the hero crops (`heroCropAlt`) and the Learn cover picture are
  written only where the page prints them as strings; new pictures for German are out
  of scope.
- Search, Guide and chat strings.

## Dependencies

- The hub rows link to the 27 core articles (ZOD-552) and to the placement articles
  (ZOD-556 to ZOD-558). Those branches are not merged yet, so until they are, links
  from these hubs point at staging files that do not exist on `main`. The hubs reuse
  the core articles' German role and theme lines, so a change there needs the same
  change here.
- Slugs stay English, as the existing locale routes do (`/it/learn/planets/moon/`).

## Ideas for Dias

- **A "Wo anfangen?" card on the glossary.** The English page has a starter row of
  fifteen terms; for a German reader who has never seen a Horoskop the first screen
  could show the six words in the lesson order (Zeichen, Planet, Haus, Aspekt,
  Aszendent, Orbis), each with its one-line definition. About an hour once the German
  route exists.
- **Say the register out loud.** A short audio read of each hub intro, recorded by a
  German native speaker, would double as the review: they hear every sentence once.

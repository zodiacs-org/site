# German copy deck (staging)

Locale `de`, path prefix `/de`, hreflang `de`, Intl `de-DE`, LTR, Latin script.

Status: staging only. Nothing in this folder is published or wired into the site.
The catalog, the glossary and this deck are an AI draft with mechanical
verification (2026-11-29). No native speaker has read them yet; that review
comes before any page is written (CHECKLIST.md).

## Rules carried over from every locale

- Written natively in Deutsch, never translated sentence by sentence.
- No em or en dashes. Use commas, colons, full stops or parentheses, and "bis" for ranges.
- No token, market or crypto words on consumer pages. The boundary scanner needs this language's terms added before the first page (section 9 and `glossary.json`).
- No promises about fate, health, money or relationships. No betting, investment or medical advice.
- `{token}` placeholders stay byte-exact, and "Zodiacs.org" is never translated.
- Forecasts carry the reading confidence label in this language.

## Decisions for this language

- Register: informal "du", decided for this deck. It matches the es, fr and it
  catalogs (tú, tu, tu) and the plain, warm house voice. Print horoscope media
  in German mostly use "Sie"; online astrology and the apps people grew up with
  use "du", and a site that speaks to one reader at a time about their own chart
  reads colder in "Sie". Section 1 has the details.
- Fonts: covered by the current self-hosted Latin subsets.
  `node scripts/new-locale/font-coverage.mjs` reported "de: covered by the
  current fonts" on 2026-11-29 (glyph sample äöüßÄÖÜ in every `-latin-` file).
  No new font files are needed.
- Keyword Planner: language German; locations Germany; Austria; Switzerland.
  Add the variants from `docs/visibility/keywords/CANDIDATES.md` before
  comparing: "horoskop {sign} 2027" beside "jahreshoroskop {sign} 2027", and
  "{a} und {b} liebe".
- Spelling: standard German as written in Germany (`de-DE`), with ß. Section 2
  covers Austria and Switzerland.

## 1. Register and voice

- "du", "dich", "dir", "dein" in lower case, also in emails. "ihr", "euch",
  "euer" when two or more people are addressed (trustPairIntro: "Eure
  Unterschiede"). Never "Sie" as address; "Sie" only as the pronoun "they"
  (shareNote: "Sie werden nicht an uns gesendet").
- Buttons and form actions take the infinitive, as German interfaces do:
  "Horoskop speichern", "Link kopieren", "Abonnement bestätigen".
- Calls to action that speak to the reader take the du imperative:
  "Berechne dein kostenloses Geburtshoroskop", "Finde deinen Aszendenten".
- Errors say what happened and what to do, in that order: "Das Ortsverzeichnis
  konnte nicht geladen werden. Prüfe deine Verbindung und versuche es noch
  einmal."
- Plain, warm, calm and specific, the way `src/lib/interpretations.ts` sounds in
  English. State computed facts with degrees and times rather than praising
  them. No exclamation marks in chrome.
- Not "richtig berechnet", "zeigt, wie es rechnet", "keine Floskeln", "kein
  Bauchgefühl" or any other German twin of the banned English tells; no clever
  fragment headlines; kickers in sentence case.
- Headings in sentence case. German capitalizes nouns anyway; nothing else is
  capitalized for effect.
- People: prefer neutral wording ("die Person", "wer", "man", "jede Person mit
  dem Link"). No gender star, colon or underscore. Where a sentence needs a
  person noun, use the pair or rephrase ("so wie man ein Horoskop in der
  astrologischen Praxis liest" instead of "wie ein Astrologe").
- The reflective register of every locale: the sky describes and invites,
  never decides. "kann", "lädt ein", "fällt leichter", never "wird passieren".

## 2. Spelling and DACH conventions

- Orthography of the Rat für deutsche Rechtschreibung (the 2006 reform as
  amended), checked against Duden. ß after long vowels and diphthongs
  (außerdem, schließen, weiß, groß), ss after short vowels (dass, muss).
- One German for three countries. hreflang stays `de` (not `de-DE`), so a single
  page serves Germany, Austria and Switzerland; Intl stays `de-DE`.
- Switzerland writes ss for ß and spaces thousands with an apostrophe
  (1'234.5). Swiss readers read ß without trouble, so the copy ships in
  `de-DE`. A separate `de-CH` variant is not planned; if one is ever made it
  needs more than a mechanical ß to ss pass (vocabulary and number formats).
- Austria says "Jänner" for January (Intl `de-AT` prints it). The site prints
  `de-DE` dates, so "Januar"; Austrian readers accept it.
- Avoid regional words that one of the three countries does not use: "heuer"
  (say "dieses Jahr"), "Jänner", "parkieren", "Matura". Prefer words common to
  all three: "Geburtstermin", "Zuhause", "Postfach".
- Search language: the sign-meaning queries put "sternzeichen" first, because
  Krebs, Jungfrau and Waage are everyday words (`CANDIDATES.md`). See section 3.

## 3. Signs, planets and the pieces code joins

- Sign names: Widder, Stier, Zwillinge, Krebs, Löwe, Jungfrau, Waage, Skorpion,
  Schütze, Steinbock, Wassermann, Fische. Every case, article, element,
  modality and compound is in `glossary.json`.
- In prose, decline with the article: im Widder, im Löwen, in der Jungfrau, in
  der Waage, in den Zwillingen, in den Fischen. Löwe and Schütze are weak
  nouns: "im Löwen", "den Schützen", never "im Löwe".
- Where code appends a nominative sign name after a fixed piece of text, the
  piece ends in "im Zeichen" and the sign stays nominative: "Mond im Zeichen
  Krebs", "Sonne im Zeichen Fische". The catalog keys built this way: readIn,
  moonIn, babySunSingle, babySunNearEdge with babySunNearEdgeTail,
  babySunSplitA with babySunSplitOr and babySunSplitTail, recordChartSun.
- Where a sign would be the subject of a verb, plural signs (Zwillinge, Fische)
  would need a plural verb. The catalog avoids this: "Das Zeichen {sign} gehört
  zu den Zwölf" (recordChartBody) and "{sign} gibt es auch als kanonischen
  Eintrag im Register der Zwölf" (recordOneOfTwelve, where CollectBand puts the
  sign name first).
- Other joins: "Horoskop {sign}" (todayHoroscopeLink), "Die kommende Woche für
  das Sternzeichen {sign}." (emailCapturePersonalTitle), "Lies, wie {a} und {b} zusammenpassen"
  (pairingCta), "{a} und {b} vergleichen" (compareSavedHeading).
- "Sternzeichen" first: titles, headings, meta descriptions, link text and the
  first mention on a page say "Sternzeichen Krebs", "Sternzeichen Jungfrau",
  "Sternzeichen Waage", always. Recommended in titles for the other nine. No
  wordplay with these three, Krebs never beside health vocabulary, Jungfrau
  never in anything about sexuality or a minor, Waage never beside body weight.
- Planets without article in astrological prose (Merkur steht im Widder),
  except Sonne and Mond (die Sonne, der Mond). Neptun, never "Neptune". The
  nodes: aufsteigender and absteigender Mondknoten.
- Aspects: Konjunktion, Sextil, Quadrat, Trigon, Opposition. Table shorthand
  "Saturn Quadrat Mond"; prose "Saturn steht im Quadrat zum Mond".

## 4. Terminology decisions

| English | German | Why, and what was set aside |
| --- | --- | --- |
| chart | Horoskop | German astrology calls the chart itself Horoskop ("Horoskop berechnen"). "Chart" is an anglicism. |
| birth chart | Geburtshoroskop | The searched term (geburtshoroskop berechnen). "Radix" only as a technical prefix. |
| saved charts | Gespeicherte Horoskope | Open question for the native reader: "Gespeicherte Geburtshoroskope" is longer but never read as saved forecasts. |
| horoscope (forecast) | Horoskop, by period | Tageshoroskop, Wochenhoroskop, Monatshoroskop, Jahreshoroskop. |
| reading | Deutung | "daily reading" is Tageshoroskop; "year-ahead reading" is Jahresausblick. Never "Reading". |
| rising sign | Aszendent | The searched term (aszendent berechnen). Weak noun: den Aszendenten. |
| Sun sign / Moon sign | Sonnenzeichen / Mondzeichen | "Sternzeichen" for the zodiac sign in general. |
| Saturn return | Saturnwiederkehr | Many readers search "Saturn-Return"; a page may say once "auch Saturn-Return genannt". Ordinals are feminine: Erste, Zweite, Dritte, Vierte Wiederkehr. |
| return chart | Wiederkehrhoroskop | Solar return is Solarhoroskop. |
| compatibility | Kompatibilität | Covers friends, family and colleagues, so not "Partnerhoroskop". Two charts in detail: Horoskopvergleich. |
| retrogrades (page) | Rückläufige Planeten | "Merkur rückläufig" is the everyday phrase; "direktläufig" for direct. |
| Tools (navigation) | Werkzeuge | Native; "Tools" is in Duden but reads as English. "Rechner" for one calculator. |
| Learn (navigation) | Lernen | Parallel to the footer's "Astrologie lernen". |
| applying / separating | sich bildend / sich lösend | Plain; "applikativ" and "separativ" are jargon. |
| orb | Orbis | The German astrological term. |
| dignity, domicile, exaltation, detriment, fall | Würde, Domizil, Erhöhung, Exil, Fall | Nouns, so capitalized even mid-line. |
| angles | Achsen | AC, DC, MC, IC. |
| cusp (house) | Häuserspitze | A birthday between two signs is a Zeichengrenze, never "Cusp". |
| natal (prefix) | Radix | Needs a hyphen join in code (section 10): "Radix-Mond". |
| engine | Rechenkern | The package keeps its name `@zodiacs/engine`. |
| calculation receipt | Rechenbeleg | |
| Reading confidence NN% | Deutungssicherheit NN % | Proposal. The label is claim wording and needs Dias's yes. No-break space before %. |
| Collector's wing | Sammlerflügel | The museum metaphor kept. |
| Registry (in prose) | das Register | "Registry" stays as the footer heading only. |
| Thesis / Archive / Disclosure | These / Archiv / Offenlegung | |

The note that explains the confidence label, proposed with it (matching
`src/ai-tools/reading-confidence.ts`): "Die Deutungssicherheit zeigt, welche
Angaben für die Deutung vorliegen: 40 % nur mit dem Sonnenzeichen (ohne Datum),
55 % mit Geburtsdatum, wenn Uhrzeit oder Ort fehlt, 70 % mit Datum, Uhrzeit und
Ort zusammen, plus 5 Prozentpunkte bei einem benannten Kontakt unter 1° Orbis
(höchstens 95 %). Sie ist nicht die Wahrscheinlichkeit, dass etwas eintritt."
Numerology and tarot answers carry no label and say "Numerologie ist eine eigene
Tradition und keine Astrologie." (tarot likewise).

## 5. Dates, times, numbers and degrees

What `Intl` prints for `de-DE`, checked on Node 26 on 2026-11-29:

| Kind | Form |
| --- | --- |
| Full date | Sonntag, 29. November 2026 |
| Long date | 29. November 2026 |
| Table date | 29.11.2026 |
| Time | 14:32, written "14:32 Uhr" in prose; 24-hour clock, never am or pm |
| UTC | "12 Uhr UTC", "um 12:00 Uhr UTC", "Weltzeit (UTC)" in explanations |
| Percent | 70 % with a no-break space (U+00A0), as DIN 5008 asks |
| Decimal | 1,3 (comma) |
| Thousands | 1.234 |
| Lists | Anna, Ben und Clara (`Intl.ListFormat`, no serial comma) |
| Degrees | 3°, 15° 32′, no space between number and ° |
| Ordinals | 1. Haus, erstes Haus |
| Ages | mit etwa 29 Jahren |

- Ranges are written with "bis": "21. März bis 19. April", "von 1800 bis 2199".
  `Intl.DateTimeFormat.prototype.formatRange` in `de-DE` joins with U+2013 (an
  en dash) between thin spaces, so German pages must not print its output.
- Weekday and month names come from `Intl`; never hard-code them in copy.
- Code that formats a number with `toFixed` prints a full stop ("1.2°"); German
  needs `Intl.NumberFormat('de-DE')` ("1,2°"). See section 10.

## 6. Punctuation and typography

- Quotes „…“ (U+201E, U+201C), inner quotes ‚…‘. Never straight quotes in copy.
- Ellipsis as one character (…), no space before it in loading states
  ("Wird berechnet…"), as in the other catalogs.
- After a colon, a full sentence starts with a capital ("Die Sonne wechselt an
  diesem Datum das Zeichen: Bei der Geburt kann sie ..."); a fragment does not.
- Compounds and the Ergänzungsstrich use the ASCII hyphen: "Ganzzeichen-Häuser",
  "Geburts- und Horoskopdaten". Never a dash glyph.
- No space before ! ? : ; (unlike French).
- Genitive of names: write "die Geburtsdaten von {name}", which works for names
  ending in s, x or z without an apostrophe.
- Units: "1080×1350 Pixel", "ein paar Kilometer" (spelled out in prose).

## 7. The honest English-seam label

A German page never links an English destination silently. The link keeps its
German label and carries one plain, present-tense cue:

| Use | German |
| --- | --- |
| Suffix after a label | " (derzeit nur auf Englisch)" |
| Tooltip and aria | "Inhalt derzeit nur auf Englisch" |
| Navigation badge | EN |
| Compact form for short labels | " (auf Englisch)" |

- It states the present fact and promises nothing: never "bald", "demnächst",
  "in Kürze", "folgt", "kommt bald", "coming soon", and no date or month.
  "vorerst" was set aside because it hints that a German version will follow.
- Catalog keys that carry the cue today: birthday ("Geburtstag (auf
  Englisch)", the compact form, as es, fr, it and pt do), recordViewLink and
  recordChartLink (the Registry is English-only). At R0, add `' (auf Englisch)'`
  to `navToolLabelHasEnglishCue()` in `SiteNav.astro` (or drop the suffix from
  the `birthday` key) so the renderer never appends a second English cue.
- babyDateLink carries no cue in the catalog: BabyZodiac adds the cue in code
  for ru only, so R0 adds `de` there while the birthday pages stay English.
- Proposed `ENGLISH_ONLY_COPY` entry for R0:
  `de: { suffix: ' (derzeit nur auf Englisch)', aria: 'Inhalt derzeit nur auf Englisch', badge: 'EN' }`.

## 8. Consumer pages and the wing

- Consumer surfaces carry no token, market, crypto, wallet or buying words.
- Keys in this catalog that belong to the wing or to the sanctioned bridges,
  in the records register: buyWithFomo, trustAddressGuide, trustAddressIntro,
  trustWalletNotice, footerCollectNote, recordLabel, recordOneOfTwelve,
  recordViewLink, recordChartSun, recordChartBody, recordChartLink and the
  trustGames keys. They name the independent service in full ("den unabhängigen
  Dienst Jupiter") so the reader never takes it for the planet.
- trustFreeAnswer, trustGamesScore and trustGamesIndependent are owner-approved
  trust copy in every locale. Once Dias approves the German text, R0 adds `de`
  to `isOwnerTrustStatement` and the SHA-256 of each approved string to
  `OWNER_TRUST_COPY_HASHES`. Two of them name "Token", which the live scanner
  flags until then; nothing else in the catalog trips its rules.
- Astrofolio navigation description, proposed: "Offizielle Sammlung der
  Zodiac-Token (auf Englisch)". It uses parentheses, as the Chinese entry does,
  because the house rule forbids the dash the es, fr, it, pt and ru entries
  carry. It is owner-approved copy in every locale and the scanner checks the
  exact text, so it needs Dias's yes and an exact entry in
  `isAstrofolioNavigationDescription`. The nav label itself stays "Astrofolio",
  the footer heading "Registry".
- The other SiteNav strings outside the catalog are proposed in
  `glossary.json` under "navigation" (developers, the three destination lines,
  search and menu labels, the self-name "Deutsch").

## 9. Banned wording

The exact patterns, written for German compounds and umlauts, are in
`glossary.json` under "bannedTerms" with test vectors: what each must catch and
what it must leave alone. JavaScript's `\b` treats ä, ö, ü and ß as non-word
characters, so the German patterns use `\p{L}` lookarounds instead.

| Category | Banned (pattern families) | Left alone on purpose |
| --- | --- | --- |
| Investing and finance | investieren, Investition, Geldanlage, Anlageberatung, Finanzberatung, Rendite, Aktie, Börse | Geld, Gehalt, gemeinsames Geld (money as a life area, as es allows "el dinero compartido"), Geldbörse |
| Betting and gambling | Wette, wetten, Sportwetten, Buchmacher, Glücksspiel, Lotto, Lotterie, Casino, Jackpot | Wetter, Wetterlage, Wettbewerb, Wettkampf, wettmachen |
| Guarantees | Garantie, garantiert, gewährleisten | Gewähr (legal "ohne Gewähr" is wing or legal text) |
| Health | Diagnose, Krankheit, Erkrankung, heilen, Heilung, Heilmittel, Therapie | heilig, heilsam, Abteilung |
| Token, market, crypto | Token, Markt, Märkte and every compound (Aktienmarkt, Arbeitsmarkt), Krypto, Kryptowährung, Blockchain | bemerkt, markant, markiert, Kryptografie, kryptisch |

- Scope: the compound patterns run on German sources only. Shared data would
  trip them: `src/data/people.json` carries "MarkTwain", which a
  case-insensitive "markt" pattern matches. The language-neutral rules keep
  running on every file and already catch "Token".
- English leftovers: the German check is case-insensitive, because German
  capitalizes nouns, and adds chart, reading, rising, retrograde, return, sign,
  daily, weekly and monthly to the shared list.
- Watched by the reviewer, not by a pattern (each has an innocent use):
  Schicksal, vorherbestimmt, "sicher" as a forecast, "mit Sicherheit",
  versprochen, krank, Symptom, Gewicht, Diät, Kredit, Zinsen, spekulieren,
  kosmische Energie, Schwingung, manifestieren, "das Universum schickt",
  Seelenverwandter, Zwillingsflamme, "jetzt zugreifen", "nur heute", exklusiv.
  Prefer "kostenlos" to "gratis".
- Rewrites in the house voice:
  - "Heute ist garantiert dein Glückstag!" becomes "Heute fällt dir vieles
    leichter. Nimm dir die Aufgabe vor, die du aufgeschoben hast."
  - "Das Universum schickt dir eine Botschaft." becomes "Der Mond steht heute
    in deinem siebten Haus. Ein offenes Gespräch fällt leichter als sonst."
  - "Merkur rückläufig: Unterschreib bloß nichts!" becomes "Merkur ist ab
    {datum} rückläufig. Lies wichtige Nachrichten zweimal, bevor du sie
    abschickst."
- Children and teenagers: no reading for a named child under 13, and nothing
  for anyone under 18 framed as romance or attraction (`src/ai-tools/under-13.test.ts`).

## 10. Hooks R0 needs in code

The catalog strings read correctly on their own. A few joins in code need a
German branch, the way Russian has one:

- `ProfileDashboard.tsx` builds "{natal} {planet}". German needs "Radix-Mond"
  (a hyphen, no space): join `de` with a hyphen.
- `orb.toFixed(1)` and other `toFixed` calls print "1.2°"; German needs
  `Intl.NumberFormat('de-DE')`.
- `MoonPhaseTool.tsx` prints "{n}% beleuchtet". Acceptable; "{n} %" with a
  no-break space would follow DIN 5008.
- `BabyZodiac.tsx` adds the English cue to babyDateLink for ru only (section 7).
- Never print `formatRange` output on German pages (section 5).
- `ChartCalculator.tsx` joins "{aspectsFound} - {n} {found}" with an ASCII
  hyphen: "Aspekte - 14 gefunden" reads fine.
- Plurals: German has one and other, like English (`Intl.PluralRules`), so the
  singular and plural keys are enough and no `tp` forms are needed.
- Long compounds (Profilsynchronisierung, Horoskopsignatur) need `lang="de"` on
  the page so the browser can hyphenate with `hyphens: auto` on narrow screens.
- Upper-casing turns ß into SS ("STRASSE"); German headings are never
  upper-cased for effect anyway.
- `LOCALE_META.de`, proposed: `{ pathPrefix: '/de', htmlLang: 'de', dir: 'ltr', hreflang: 'de', intlLocale: 'de-DE', ogLocale: 'de_DE', languageName: 'Deutsch' }`.

## 11. Catalog notes

- `catalog.json` holds all 453 keys of the English catalog (`en.ts` with the
  growth keys), each with a German target. None is empty, every `{placeholder}`
  is kept byte for byte, and no string contains an em or en dash.
- Twelve targets read the same as the English, all on purpose: navCollect
  (Astrofolio) and footerRegistry (Registry) are brand-locked; footerSdk (SDK),
  footerWidgets (Widgets), placidus (Placidus), position (Position), optional
  (optional), element (Element), name (Name), personA and personB (Person A,
  Person B) are the German words; skyMoonOn is placeholders only.
- Fragment keys and how code joins them:

| Keys | Rendered |
| --- | --- |
| readIn + sign | Sonne im Zeichen Löwe |
| chartRuler, planet, readIn, sign, planetSteering | Horoskopherrscher: Mars im Zeichen Widder - der Planet, der deinen Aszendenten lenkt. |
| chartSavedBeforeLink, chartSavedLink, chartSavedAfterLink | Auf diesem Gerät in deinen Horoskopen gespeichert. Alle gespeicherten Horoskope findest du hier in deinem Profil. |
| babySunNearEdge + sign + babySunNearEdgeTail | ... kann die Sonne auch im Zeichen Jungfrau stehen (das Geburtsdatum entscheidet). |
| babySunSplitA + sign + babySunSplitOr + sign + babySunSplitTail | ... kann sie im Zeichen Löwe oder Jungfrau stehen, je nach Uhrzeit. ... |
| planets + babyRetroBody | Merkur · Saturn, diese Planeten sind rund um den Geburtstermin rückläufig. ... |
| compareNoTimeNotice + names + moonMiddayEstimate | Keine Geburtszeit für Anna und Ben, deshalb ist dieser Mond für 12 Uhr mittags geschätzt. ... |
| saturnReturnHeading with first to fourth | Erste Wiederkehr, Zweite Wiederkehr |
| sign + recordOneOfTwelve | Löwe gibt es auch als kanonischen Eintrag im Register der Zwölf. |

- The email placeholder is "du@example.com": example.com is reserved for
  examples, so no real mailbox is suggested.

## Glossary

See `glossary.json` in this folder: the twelve signs with all four cases,
article, "im Zeichen" form, person nouns, compounds, element, modality and
search form; planets, aspects and Moon phases with their articles; the twelve
houses; key terms; brand-locked names; the English-seam label; navigation
proposals; and the banned-term patterns with their test vectors.

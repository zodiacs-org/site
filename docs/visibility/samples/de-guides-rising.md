# German sign guides and rising-sign profiles: sample sheet

ZOD-539, written 2026-12-14. Stacks on the German foundation (ZOD-510, pull request 1436).

**Nothing here is published.** The 12 sign guides and the 12 Aszendent profiles are complete and held. No `/de/` page is built from them, and `src/data/de-guides.test.ts` fails if that changes without a decision.

| Set | Where the text lives | Size |
| --- | --- | --- |
| 12 sign guides | `src/data/de-guides.ts` | about 1,200 words each: 2 opening paragraphs, 9 sections, 6 questions |
| 12 Aszendent profiles | `src/content/learn-i18n/de/rising/{sign}.mdx` | about 860 words each: 3 sections, 4 questions |

Both sets were written in German from `docs/i18n/staging/de/COPY-DECK.md` and `glossary.json`. They are not translations of the English, Spanish or Russian text; they follow the same structure and the same astrology.

## For the reviewer

Please read at least one guide and one profile in full, then mark each line. Quote any sentence you would rewrite and add your version.

- [ ] Reads as written in German, not translated
- [ ] "du" throughout, warm and plain, never "Sie"
- [ ] Astrology terms are the ones German readers use (Geburtshoroskop, Aszendent, Horoskopherrscher, Häuser, Aspekte, Zeichengrenze, Ganzzeichen-Häuser, Himmelsmitte)
- [ ] Cases are right: "im Löwen", "des Schützen", "den Aszendenten", "in den Zwillingen"
- [ ] "Sternzeichen Krebs", "Sternzeichen Jungfrau" and "Sternzeichen Waage" at the first mention and in every title, heading and question
- [ ] Nothing reads as advice about money, health, betting or guarantees
- [ ] No sentence about the sign Krebs could be read as about illness; none about Jungfrau as about sexuality; none about Waage as about body weight
- [ ] Each sign sounds like itself and not like the sign before it

## Sample 1: sign guide, Löwe

Chosen because Löwe is a weak noun: every case but the nominative takes -n.

**Title:** Sternzeichen Löwe: Datum, Eigenschaften und Bedeutung

**Description:** Sternzeichen Löwe (23. Juli bis 22. August): Eigenschaften, Liebe, Stärken und die Bedeutung des Zeichens in deinem Geburtshoroskop.

> Der Löwe steht im Hochsommer, wenn das Licht am kräftigsten ist. Die Tradition liest das Zeichen als Wärme, Ausdruck und Großzügigkeit: als den Wunsch, etwas von sich zu zeigen und anderen dabei Mut zu machen.
>
> In einem Geburtshoroskop zeigt der Löwe, wo du gesehen werden willst. Dort gestaltest du gern, spielst, übernimmst Verantwortung und hinterlässt eine erkennbare Handschrift.

**Sternzeichen Löwe: Charakter und Eigenschaften**

> Der Löwe ist ein fixes Feuerzeichen, sein Herrscher ist die Sonne. Menschen mit starker Löwe-Betonung treten herzlich und selbstbewusst auf, loben gern und stehen zu dem, was sie lieben. Die Treue des Zeichens ist beständig: ein gleichmäßiges Feuer, kein Strohfeuer.

**Sonne, Mond und Aszendent im Löwen**

> Die Sonne im Löwen steht in ihrem Domizil: sichtbare Lebendigkeit, Freude am eigenen Werk und der Wunsch, ganz anwesend zu sein. Der Mond im Löwen zeigt Gefühle, die Anerkennung, Wärme und einen Ort brauchen, an dem Herzlichkeit nicht als übertrieben gilt. Der Aszendent im Löwen gibt der Welt als ersten Eindruck eine ausdrucksstarke, einnehmende Art, die man so schnell nicht übersieht.

**Was ist, wenn ich mich in der Beschreibung des Löwen nicht wiederfinde?**

> Das ist normal. Aszendent, Mond, weitere Planeten, Häuser und enge Aspekte verändern deutlich, wie sich ein Sonnenzeichen zeigt. Sieh dir zuerst dein vollständiges Geburtshoroskop an.

- [ ] OK as is    - [ ] Needs changes (notes below)

## Sample 2: sign guide, Sternzeichen Krebs

Chosen because Krebs is an everyday word. Every heading leads with "Sternzeichen Krebs", and the running text says "Krebs-Geborene" or "das Zeichen" where "der Krebs" as the subject could be misread.

Headings, in order: Sternzeichen Krebs: Charakter und Eigenschaften · Sternzeichen Krebs in der Liebe · Sternzeichen Krebs in deinem Geburtshoroskop · Sternzeichen Krebs im Alltag · Sternzeichen Krebs: Beziehungen und Vertrauen · Sternzeichen Krebs: Arbeit und Richtung · Sonne, Mond und Aszendent im Sternzeichen Krebs · Sternzeichen Krebs: Schatten und Entwicklung · Was das Sternzeichen Krebs selten laut sagt

> Das Sternzeichen Krebs ist ein kardinales Wasserzeichen, sein Herrscher ist der Mond. Krebs-Geborene nehmen Stimmungen früh wahr, erinnern sich lange und zeigen Zuneigung durch Fürsorge: ein gedeckter Tisch, eine Nachfrage, ein Platz, an den man zurückkehren kann. Nach außen wirken sie oft zurückhaltend, bis sie wissen, woran sie sind.

**Sternzeichen Krebs: Schatten und Entwicklung**

> Die Schattenseite eines Zeichens ist kein moralischer Makel. Oft ist sie eine Strategie, die einmal geholfen hat und inzwischen von allein anspringt. Im Sternzeichen Krebs heißt das oft: schweigen und sich zurücknehmen, wo ein offener Satz die Lage geklärt hätte.

**Wer passt zum Sternzeichen Krebs?**

> Mit den Sternzeichen Skorpion, Fische und Stier fällt vieles leichter, weil dort Tiefe und das Bedürfnis nach Vertrauen oft verstanden werden. Für eine tragfähige Aussage über zwei Menschen lohnt sich der Vergleich beider Geburtshoroskope.

- [ ] OK as is    - [ ] Needs changes (notes below)

## Sample 3: Aszendent profile, Schütze

File: `src/content/learn-i18n/de/rising/sagittarius.mdx`

**Title:** Aszendent Schütze: offen, direkt und unterwegs

**Description:** Was der Aszendent im Schützen bedeutet: ein offener, zuversichtlicher erster Eindruck, ein von Jupiter geführtes Horoskop und deine Häuser.

**Was bedeutet der Aszendent im Schützen?**

> Der Aszendent ist das Zeichen, das im Augenblick deiner Geburt am östlichen Horizont aufstieg, und er beschreibt den ersten Eindruck. Mit dem Schützen an dieser Stelle kommst du offen auf Menschen zu: breites Lachen, großer Schritt und ein ehrliches Wort, das manchmal schneller ist als die Höflichkeit. Menschen fassen rasch Vertrauen zu dir und haben nach fünf Minuten das Gefühl, dich schon länger zu kennen.

**Das Auftreten**

> Die Stärke liegt in deiner Zuversicht. Du traust Menschen und Vorhaben von vornherein etwas zu, und diese Haltung überträgt sich: In deiner Nähe wirkt vieles möglich, was eben noch kompliziert schien. Die Kehrseite ist die Ungeduld mit allem Engen. Einzelheiten langweilen dich, eine Zusage ist schnell gegeben und später nicht immer zu halten, und ein offenes Wort kommt manchmal härter an, als du es gemeint hast.

**Ein von Jupiter geführtes Horoskop**

> In Ganzzeichen-Häusern, der Voreinstellung des Rechners, liegt das zehnte Haus, das Haus von Berufung und öffentlicher Rolle, beim Aszendenten im Schützen im Sternzeichen Jungfrau. Ein großzügiger Eingang und eine öffentliche Rolle, die Genauigkeit verlangt: Im Beruf wirst du oft an der Sorgfalt gemessen, die dein Auftreten gern überspringt, und bist darin besser, als du denkst. In Placidus-Häusern beginnt das zehnte Haus an der Himmelsmitte (MC), und die kann auch im Nachbarzeichen liegen: Das hängt von der geografischen Breite und der genauen Geburtszeit ab.

- [ ] OK as is    - [ ] Needs changes (notes below)

## Sample 4: Aszendent profile, Sternzeichen Jungfrau

File: `src/content/learn-i18n/de/rising/virgo.mdx`

**Title:** Aszendent im Sternzeichen Jungfrau: erst hinsehen

> Es gibt Menschen, die beim Hereinkommen den schiefen Bilderrahmen bemerken und ihn im Vorbeigehen gerade rücken. Niemand hat sie darum gebeten, und alle sind froh darüber. Sehr oft steht bei ihnen der Aszendent im Sternzeichen Jungfrau.

**Warum wirkt der Aszendent im Sternzeichen Jungfrau so kritisch?**

> Veränderliche Erde am Aszendenten sieht zuerst, was noch nicht stimmt: den schiefen Rahmen, den Tippfehler, die offene Frage. Gemeint ist das selten als Urteil, eher als Angebot, etwas besser zu machen. Es hilft, zuerst zu sagen, was gelungen ist, und danach, was fehlt.

- [ ] OK as is    - [ ] Needs changes (notes below)

## Choices a reviewer may want to overrule

- **Titles of the three everyday words.** "Aszendent im Sternzeichen Krebs: behutsam ankommen", not "Aszendent Krebs: …". The deck asks for "Sternzeichen" in every title for these three. The other nine use the searched form, "Aszendent Widder: …".
- **Sign as a subject.** "Der Widder", "der Löwe", "die Zwillinge" act as subjects. For Krebs, Jungfrau and Waage the text says "Krebs-Geborene", "Jungfrau-Geborene", "Waage-Geborene" or "das Zeichen".
- **Dates.** Widder 21. März bis 19. April through Fische 19. Februar bis 20. März, the same ranges as the English guides. Every guide says the Sun does not change signs at the same hour each year.
- **Rulers.** Skorpion: "in der Tradition Mars, in der modernen Astrologie Pluto". Wassermann: Saturn and Uranus. Fische: Jupiter and Neptun. The profiles read the traditional ruler as the Horoskopherrscher and say why (the outer planet stays in one sign for years).
- **Second house.** Named as a house only, with no money vocabulary. The guides and profiles never mention money, possessions, health or the body.
- **Sentences shared by all twelve.** The guides share about four sentences in ten (the method notes that follow each point: what a birth chart adds, the sign boundary, the closing thought). The other locales' guides are built the same way. The profiles share about one sentence in seven (what an ascendant is, Placidus and the Himmelsmitte). Everything about the sign itself is written for that sign.

## What the test checks on every run

`npx vitest run src/data/de-guides.test.ts` reads all 24 texts and fails on:

- a missing guide, section, paragraph or question; a title over 60 or a description over 155 characters; a profile whose frontmatter would not fit the collection schema
- a wrong date range, element, modality or ruler; a whole-sign house (second, third, seventh, tenth) in the wrong sign
- "im Löwe", "im Schütze", "den Aszendent", "im Jungfrau", a planet with an article
- any dash, exclamation mark, straight quote, "Sie" or "Ihr" as address, gender star or colon
- English left in the text; words about health, money, betting, guarantees, tokens or markets; fate and "universe" vocabulary
- Krebs in a sentence with health words, Jungfrau with sexuality, Waage with body weight, Schütze with weapons
- a bare "Krebs", "Jungfrau" or "Waage" in a title, heading, question or link, or as the first mention on a page
- two signs sharing a paragraph, or a sentence said twice in one text
- any page, component or script that starts to import the guides, any profile without `draft: true`, any German rising-sign route

## How the texts are held, and what a release would take

Held today by four separate locks:

1. No page imports `src/data/de-guides.ts` (`DE_GUIDES_DRAFT = true`).
2. Every profile carries `draft: true`.
3. The `learnLocalized` collection loads the released languages only, so no page, hub, feed or sitemap can read the German folder (`src/content.config.ts`, see the note below).
4. `de` has no `rising-profile` record in `src/data/locale-expansion-publication.json`, so the route in `src/locale-pages/de/rising-profile.astro` is never injected.

A release, after a native read of this sheet, would need:

1. `de` added to the `learnLocalized` loader pattern and its `locale` list, and `draft: true` taken out of the twelve files.
2. German page chrome in `src/components/learn/LocalizedRisingPage.astro` (it has none yet) and a German sign-guide page that imports `germanGuideFor`.
3. The publication record for `de` (ZOD-538 owns that file).
4. The three link targets the profiles use to exist in German: `/de/{sign}/`, `/de/birth-chart/` (ZOD-519) and `/de/methodology/`. The method page has no German version yet; until it does, that link needs a decision.
5. The sentence "In Ganzzeichen-Häusern, der Voreinstellung des Rechners" checked against the German calculator's default at that time.

## One file outside the brief's list

The brief limited this work to the guides, the test, the twelve profiles, the held page and this sheet. One more file had to change, by one line: `src/content.config.ts`.

The `learnLocalized` collection accepted only `es`, `pt`, `fr`, `it` and `ru` as a profile's language, and it loaded every folder under `learn-i18n`. A file with `locale: de` in `learn-i18n/de/rising/` therefore stopped the build (confirmed with one test file before any text was written). The loader now names the released languages, so the German folder is left out. This is the smaller of the two possible changes: adding `de` to the language list instead would have pulled the drafts into the collection and required edits to the shared page component. The released languages load exactly the files they did before (60 of them).

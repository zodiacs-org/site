# Learn glossary: shared terms and placement headings (ZOD-545)

One table of the astrology terms and the standard placement headings that
every language's Learn pages use, so a term or a heading is spelled once per
language and stays that way across batches, authors and open pull requests.

Languages: `es`, `pt`, `fr`, `it`, `ru` (published or in flight) and `de`, `tr`
(staged, not published).

## Where this sits

- **The catalogs win for UI labels.** The terms in the table below were read
  from the live catalogs (`src/lib/i18n/ui/{es,pt,fr,it,ru}.ts`) and, for `tr`,
  from `docs/i18n/staging/tr/glossary.json`. When a catalog and this file
  disagree, fix this file in the same change; `scripts/learn-i18n-heading-consistency.test.mjs`
  compares the catalog column and fails on drift.
- **`ru` follows `docs/i18n/RU-COPY-DECK.md` §14** (astrology vocabulary:
  aspects, houses, `куспид`, `орбис`, `ретроградный`) and the dignity labels in
  its catalog table (§5). The Russian deck has no placement page headings yet,
  so the three `ru` headings below are proposals.
- **`de` and `tr` are staged proposals.** `tr` is read from the staged glossary
  on `main`. `de` is read from `docs/i18n/staging/de/glossary.json` on the
  unmerged `chore/stage-de-locale-scaffold` branch. Neither has been read by a
  native speaker. Nothing here publishes anything.
- Reader address follows each locale's catalog: informal singular in `es`,
  `fr`, `it`, `de` and `tr` (`tú`, `tu`, `tu`, `du`, `sen`), `seu` in `pt`,
  formal `вы` in `ru`. The `ownChart` headings below follow it.
- No em dashes or en dashes in any heading or sentence (see AGENTS.md).

## Terms

Running prose uses the lowercase form. A few catalog labels are capitalised
because they head a UI row (`Cúspide`, `Cuspide`, `Куспид`); the test compares
them case-insensitively. The "Catalog key" column names the key in
`src/lib/i18n/ui/*.ts` that the cell is checked against; `none` means the
term has no label key and is held by the Learn pages alone.

| Term | Catalog key | es | pt | fr | it | ru | de | tr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| domicile | `dignityDomicile` | domicilio | domicílio | domicile | domicilio | обитель | Domizil | yönetici |
| exile (detriment) | `dignityDetriment` | detrimento | detrimento | exil | esilio | изгнание | Exil | zararlı |
| exaltation | `dignityExaltation` | exaltación | exaltação | exaltation | esaltazione | экзальтация | Erhöhung | yücelim |
| fall | `dignityFall` | caída | queda | chute | caduta | падение | Fall | düşüş |
| orb | `orb` | orbe | orbe | orbe | orbe | орбис | Orbis | orb |
| cusp | `cusp` | cúspide | cúspide | cuspide | cuspide | куспид | Häuserspitze | ev girişi |
| placement | none | posición | posicionamento | position | posizione | позиция | Position | konum |
| aspect | none | aspecto | aspecto | aspect | aspetto | аспект | Aspekt | açı |
| retrograde | none | retrógrado | retrógrado | rétrograde | retrogrado | ретроградный | rückläufig | retro |

### Notes per term

- **domicile.** `tr` `yönetici` is the staged glossary's word (also `kendi
  burcunda`, "in its own sign"); it is the least settled cell in the table and
  needs the native reader first.
- **exile (detriment).** The English pages say "detriment". `es` and `pt` keep
  `detrimento`; `fr`, `it`, `ru` and `de` use the word for exile. Do not mix
  the two within one language: `fr` never writes `détriment`, `it` never
  writes `detrimento`, `es` and `pt` never write `exilio` or `exílio`.
- **exaltation.** `de` `Erhöhung` is the everyday word; `Exaltation` is the
  technical alternative the staged glossary allows once, with a gloss.
- **fall.** The dignity, not the verb. `fr` `chute`, `it` `caduta`, `es`
  `caída`, `pt` `queda`.
- **orb.** Masculine in `es` (`el orbe`, `los orbes`), `pt` (`o orbe`, `os orbes`),
  `fr` (`l'orbe`, `les orbes`), `it` (`l'orbe`, `gli orbi`) and `ru` (`орбис`,
  `орбисы`). Never feminine. `de` plural is `Orben`. Degrees keep no space:
  `3°`.
- **cusp.** Of a house: `cúspide` / `cuspide` / `куспид` / `Häuserspitze` /
  `ev girişi`. A birthday between two signs is not "cusp" in `de` and `tr`
  (`Zeichengrenze`, `burç sınırı`), as the staged glossaries already say.
- **placement.** A planet in a sign or house. `fr` prose uses `position`; the
  catalog also has `placement` in one string (`babyRisingBody`). New Learn
  prose says `position`. `pt` Learn pages use `posicionamento` (plural
  `posicionamentos`), not `colocação`.
- **aspect.** The five major aspects keep the names in each catalog (for
  example `fr` `conjonction`, `sextile`, `carré`, `trigone`, `opposition`);
  this file does not restate them.
- **retrograde.** Adjective for the planet (`Mercúrio retrógrado`, `Mercure
  rétrograde`, `Меркурий ретроградный`, `Merkur rückläufig`). The noun and the
  page label are the catalogs' (`Retrógrados`, `Rétrogrades`, `Retrogradi`,
  `Ретроградности`).

## Standard placement headings

Every placement page (`src/content/learn-i18n/{lang}/placements/*.mdx`) opens
its body with the **How it shows up** section and, where the page has them,
uses the **In relationships** and **In your own chart** sections under these
exact words. Placement pages also carry headings that belong to one placement
alone (for example `Cómo pelea`); those are free. A heading that says the same
thing as a standard one must use the standard words.

The test reads this table. Edit a cell here and the test follows it; edit a
page and the test fails unless the page matches the table.

| Slot | en | es | pt | fr | it | ru | de | tr |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `showsUp` | How it shows up | Cómo se nota | Como aparece | Comment ça se manifeste | Come si manifesta | Как это проявляется | So zeigt es sich | Nasıl ortaya çıkar |
| `relationships` | In relationships | En las relaciones | Nos relacionamentos | Dans les relations | Nelle relazioni | В отношениях | In Beziehungen | İlişkilerde |
| `ownChart` | In your own chart | En tu propia carta | No seu próprio mapa | Dans ton propre thème | Nel tuo tema | В вашей собственной карте | In deinem eigenen Horoskop | Kendi haritanda |

Status of the cells:

- **Live on `main`:** `es` `showsUp` and `relationships` (48 pages). The `es`
  `ownChart` cell has no page yet; it follows the `tú` register of the rest of
  the language.
- **Read from the open placement batches:** `pt`, `fr` and `it`. Those batches
  are still pull requests, so the three languages have no placement page on
  `main` yet. Where a batch uses several wordings for one slot, the cell holds
  the one most of its pages use (`pt` `Como aparece` over `Como se manifesta`
  and `Como ele aparece`; `fr` `Comment ça se manifeste` over `Comment cela se
  manifeste` and `Comment elle se manifeste`). Those batches need a pass to the
  standard words before they merge; the test names every page that differs.
- **Proposed, no pages:** `ru`, `de`, `tr`.

## How the test holds it

`scripts/learn-i18n-heading-consistency.test.mjs` scans every `.mdx` in
`src/content/learn-i18n/{es,pt,fr,it}/placements/`, published and `draft: true`
alike, and fails when:

1. a heading of any level contains an em dash or an en dash;
2. the first `##` heading of a page is not that language's `showsUp` heading;
3. a `##` heading says a standard slot's thing in other words (for example
   `pt` `Como se manifesta`) instead of the standard words;
4. a page repeats a `##` heading;
5. a page uses another language's standard heading (a copied Spanish page).

It also fails when this file loses a language or a slot, when a standard
heading would not match its own slot pattern, and when the catalog column of
the term table stops matching `src/lib/i18n/ui/*.ts`. A language with no
placement pages yet passes with nothing to scan.

When a language adds a new way to say a slot, add it to the slot patterns in
the test in the same change as the standard heading, not as an exception.

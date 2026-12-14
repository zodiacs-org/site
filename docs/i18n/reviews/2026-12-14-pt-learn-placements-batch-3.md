# Portuguese Learn placements, batch 3: Uranus, Neptune, Pluto (ZOD-529)

Review of 36 Brazilian Portuguese (`pt-BR`) placement articles, the last of the
147 Portuguese Learn articles (27 core, 48 batch 1, 36 batch 2, these 36).
Reviewed 2026-12-14.

- Source drafts: `drafts/learn-i18n/pt/placements/{uranus,neptune,pluto}-in-*.mdx`
  on `origin/drafts/learn-i18n-pt` (PR #1176).
- English originals: `src/content/learn/placements/` (there is no `en/` folder).
- Staged at `src/content/learn-i18n/pt/placements/`, all `draft: true`. See
  "Where the files live" below for why this is not `src/content/learn/pt/`.
- Not touched: `src/data/learn-translations.json`, routes, config. Nothing in
  this batch is routed or published; the Portuguese placement pages do not
  exist yet.

## How the pass was done

Each Portuguese file was read in full against its English original, then
edited. The drafts were already close to native `pt-BR`, so the edits are
targeted: 3 to 14 changed lines per file, all 36 touched. Nothing was added or
dropped; the Portuguese stays within 1.05 to 1.11 times the English length.

## Checks, all 36 files

- Em and en dashes in titles, descriptions, FAQs and prose: 0.
- Titles at most 58 characters (limit 60). Descriptions at most 155.
- FAQ count and order, `##` heading count and link count equal the English.
- Every year, month, age and sign order matches the English.
- European Portuguese markers (tu forms, "a" plus infinitive progressives,
  facto, contacto, equipa, actual, directo and similar): none left.

## Key edits

- **Northern-hemisphere seasons.** The drafts had quietly turned seasons into
  months ("o meio de 1975", "entre junho e julho de 2066"). Restored the
  English season, each marked "(no hemisfério norte)": Uranus in Aquarius
  (already marked) and Scorpio; Neptune in Aries, Taurus, Leo and Virgo; Pluto
  in Aries, Gemini, Libra, Sagittarius and Capricorn. Pluto in Sagittarius had
  "primavera do hemisfério norte"; normalised to the same parenthetical. No sign
  metaphor in the English leans on a season, so none was added.
- **Terminology.** "mapa natal" became "mapa astral"; "horário de nascimento"
  became "hora de nascimento"; house numerals became ordinals ("casa 7" to
  "sétima casa"); "primeira passagem, travessia, entrada" unified as "primeira
  entrada"; "era" used for a sign's era instead of "período, temporada, fase";
  "século dezenove" to "século XIX"; "coorte" to "recorte".
- **Headings and calls to action.** One heading set across all 36 ("Como
  aparece", "No seu próprio mapa"). The chart call to action is "Calcule um
  mapa astral" (the core drafts use both "Faça" and "Calcule"; this follows the
  product verb).
- **Calques and stiff phrasing.** For example Pluto: "a órbita dele é excêntrica
  a esse ponto" to "a órbita é bem excêntrica"; "sinal geracional" (reads as
  "signal") to "tema geracional"; Neptune: "plantas baixas" for "floor plans"
  to "projetos"; "eus lapidados" to "imagens pessoais curadas"; "depois de essas
  tabelas serem feitas" to "depois que essas tabelas foram feitas". Pluto in
  Gemini "Os mais jovens a ter esse posicionamento" now reads "Os últimos a ter
  esse posicionamento nasceram na primavera de 1914 (no hemisfério norte)".
- **Hedging brought back to the English.** Neptune in Aries "tem a obrigação de
  ter" (stronger than the English "assumed to owe") became "supostamente tem".
- **Consumer language.** Uranus in Sagittarius "mercado editorial" became "nas
  editoras" (no market language on consumer pages).
- **Descriptions.** Neptune in Libra (156 to 143) and Scorpio (158 to 155) were
  over or at the limit and were shortened.
- Kept on purpose: "exílio" for detriment (matches the published core), "Geração
  Z" and "millennials" as loanwords, "letras miúdas" (standard in Brazil).

## English source errors and concerns (English not edited; Portuguese kept faithful)

Factual or internal inconsistencies:

- **Uranus in Aries.** The intro says the era ran "2011 to 2018"; the
  description and "In your own chart" say 2011 to 2019. 2019 is only the final
  pass.
- **Uranus in Sagittarius.** Intro: "final pass ending that December" reads as
  December 1981 (nearest date is February 1981); the FAQ says December 1988.
  The Portuguese states 1988. "first toe across" is also odd.
- **Uranus in Cancer.** One muddled sentence: a mid-century cohort reader
  "preparing for a child born after 2033".
- **Neptune in Aries.** "one last winter": the window is 22 Oct 2025 to 26 Jan
  2026, mostly autumn in the north.
- **Neptune in Taurus.** "one winter back in Aries": the window is Oct 2038 to
  Mar 2039.
- **Neptune in Capricorn.** "Births inside those windows" includes the Aug to
  Nov 1998 return, but the intro and FAQ say "1984 to early 1998".
- **Pluto in Libra, Capricorn, Sagittarius.** "spring of 1972", "that summer"
  and "that spring" name only the start of dips that run into the next season
  (17 Apr to 30 Jul 1972; June to November; April to November 1995).
- **Pluto in Gemini.** "Barely" overstates it: the youngest carriers would be
  112. Suggest "Almost certainly not".

Will go stale (hardcoded to 2026): Pluto in Capricorn "turned eighteen this
year" and "in 2026"; Pluto in Aquarius "currently under four"; Pluto in Pisces
"about seventeen years from now" (twice).

Needs an owner decision (positioning and child rules, `AGENTS.md`):

- **Children under 13.** Pluto in Capricorn ("your particular kid", "Parents
  usually have the birth time on paperwork ... Run the birth chart") and Pluto
  in Aquarius ("the children of the era ... their birth times are still on the
  paperwork") invite parents to run charts for children who are mostly under
  13. Kept faithful here; both the English and Portuguese should change
  together.
- **Firm statements about whole cohorts**, kept as the English has them:
  Neptune in Pisces "will spend adulthood building the levees"; Pluto in
  Aquarius "the cohort born now will treat the shape of the collective as the
  thing that must be transformed" (about an unborn generation, stronger than
  the page's own "outline, not a forecast"); Neptune in Aries "whatever it
  sells, it will sell as bravery". None is a health, money, market, election or
  guarantee claim.

## For whoever publishes these

- **Where the files live.** The brief named `src/content/learn/pt/placements/`.
  That folder is read by the English `learn` collection (`**/*.mdx`), so Portuguese
  files there would load as English entries. Translations belong in
  `src/content/learn-i18n/{locale}/`, as the Spanish and French batches do
  (`src/content.config.ts`, `learnTopicsLocalized`).
- **Release steps** (not done here): list the 36 paths in
  `src/data/learn-translations.json`, add the `/pt/learn/placements/[slug]`
  route, remove `draft: true`, and set `published` and `updated` to the release
  date (all files still carry the drafting date, 2026-11-15, like the French batch).
- **Links to check at release.** `Uranus in Virgo` links
  `/learn/glossary/#placement` (no Portuguese glossary exists, so it opens the
  English one). Every other link points at Portuguese pages
  (`/pt/learn/planets/{uranus,neptune,pluto}/`, `/pt/{sign}/`, `/pt/birth-chart/`)
  that must exist by then.

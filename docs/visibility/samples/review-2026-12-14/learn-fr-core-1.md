# French core Learn articles, batch 1: AI editorial review, 2026-12-14 (ZOD-508)

**Status: staged, not live. All 27 files carry `draft: true`. AI reviewed, not read by a native speaker.**

Reviewer: an AI review pass, reading as a demanding native French editor would: `tu` register throughout, natural French phrasing, the astrology terms French astrologers use, no em or en dashes, nothing about tokens, markets, crypto, betting, investment or guarantees, and internal links that resolve. It edited drafts that were written earlier. This is not a review by a native speaker, and the list under "What a native speaker should still check" is where one should start.

## What this batch is

The 27 French core Learn drafts from `drafts/learn-i18n-fr` (PR #1174, ZOD-273), moved into `src/content/learn-i18n/fr/` with their paths kept:

| Folder | Files | English twin |
|---|---|---|
| `planets/` | 10: sun, moon, mercury, venus, mars, jupiter, saturn, uranus, neptune, pluto | `src/content/learn/planets/` |
| `houses/` | 12: first-house to twelfth-house | `src/content/learn/houses/` |
| `aspects/` | 5: conjunction, opposition, sextile, square, trine | `src/content/learn/aspects/` |

Source: head of `drafts/learn-i18n-fr` at `e1ecf060fc3a`. The branch was not fetched (its history is several GB) and not modified. The 27 files were read from it through the GitHub contents API, which returns the same bytes. The first commit holds them unchanged; the second holds every edit below.

## What was read

Every one of the 27 files, in full (frontmatter, four or three FAQ answers, every section), beside its English twin in `src/content/learn/`, about 22,000 French words against 19,000 English. Nothing was sampled.

## Mechanical checks (all pass in the final state)

| Check | Result |
|---|---|
| Em and en dashes | 0 in 27 files |
| `vous`, `votre`, `vos` | 0 (the only "vous" hits are inside "rendez-vous") |
| Token, crypto, NFT, market, investment, guarantee, betting words | 0 (see finding B for the one betting image that was removed) |
| Titles at most 60 characters, descriptions at most 155 | all 27 (longest title 60, longest description 155) |
| FAQ count, `##` section count, internal link set against the English twin | identical in all 27 |
| Every number in the English twin appears in the French twin | yes (the only differences are « maison 10 » for "tenth house") |
| Frontmatter against the planet, house and aspect schemas (strict, `locale: fr`), plus planet, house number, aspect and angle against the English twin | 27 of 27 |
| Internal links | 162 links: every `/fr/{sign}/` slug is a real sign; every `/fr/learn/{planets,houses,aspects}/…` target is one of these 27; every other target (`/fr/birth-chart/`, `/fr/rising-sign/`, `/fr/moon-sign/`, `/fr/moon-phase/`, `/fr/mercury-retrograde/`, `/fr/saturn-return/`, `/fr/learn/`) is a French page or the French catch-all on `main` |
| French typography | narrow no-break space (U+202F) before `: ; ? ! %` and inside « », as the live French rising pages set it; the drafts used plain spaces (265 places), now converted |

## Findings and changes

103 itemized replacements across 26 of the 27 files (the opposition article needed none), plus the typography conversion and the `draft: true` line in all 27. They fall into six groups.

### A. Meaning errors and unsafe claims (fixed)

| # | Where | Draft | Problem | Change |
|---|---|---|---|---|
| A1 | `houses/twelfth-house` (title, description, FAQ question and answer, body) | « perte de soi » for "self-undoing" | In French this means losing yourself, an identity loss. The English means defeats you cause yourself | « auto-sabotage » everywhere; the FAQ answer keeps the traditional English term once, in brackets |
| A2 | `planets/{sun,moon,venus,jupiter,saturn}` FAQ "what sign does it rule" | « en difficulté », « en position difficile », « en exaltation dans la Balance » | The English says "at a disadvantage", which covers two distinct dignities. French astrologers name them: **exil** (detriment) and **chute** (fall). The drafts were vague or wrong | Sun exalté en Bélier, en chute en Balance, en exil en Verseau. Moon exaltée en Taureau, en exil en Capricorne, en chute en Scorpion. Venus exaltée en Poissons, en exil en Bélier et en Scorpion, en chute en Vierge. Jupiter exalté en Cancer, en exil en Gémeaux et en Vierge, en chute en Capricorne. Saturne exalté en Balance, en exil en Cancer et en Lion. Checked against the traditional table |
| A3 | `planets/mercury` FAQ | "la seule planète à avoir deux domiciles dans l'astrologie moderne" | False: Venus also rules two signs (Taureau, Balance). The English says the same (see G2) | The uniqueness claim is dropped: « Mercure a deux domiciles » |
| A4 | `planets/saturn` last section | « quart de cycle après quart de cycle » | The English says "quarter by quarter". The draft invented a cycle-quarter meaning | « trimestre après trimestre » |
| A5 | `planets/sun` last section | « Souhaiter un bon anniversaire, c'est la même idée en civil » | The English joke rests on "many happy returns". "Bon anniversaire" has no "return" in it, so the sentence stated something untrue | « La formule anglaise "many happy returns" dit la même idée en civil » |
| A6 | `houses/first-house` | « Le degré ascendant avance environ toutes les quatre minutes » | Advances by what? One degree | « avance d'un degré environ toutes les quatre minutes » |
| A7 | `planets/neptune` FAQ | « Ni l'un ni l'autre, à coup sûr » | Reads "certainly neither". The English "neither, reliably" means not always one or the other | « Ni l'un ni l'autre, en tout cas pas systématiquement » |
| A8 | `planets/venus` | « un carré Vénus-Saturne a tendance à vouloir mériter un amour qu'il aurait pu simplement accepter » | The aspect becomes the subject that wants and accepts | « pousse à mériter un amour qu'on aurait pu simplement accepter » |
| A9 | `aspects/sextile` | « la langue qui vient vite » | Reads as the tongue. The English means a language that is picked up quickly | « la langue qui s'apprend vite » |

### B. Consumer-boundary and claim vocabulary

| # | Where | Draft | Change |
|---|---|---|---|
| B1 | `houses/fifth-house` | « mise cinq petits euros » and « le petit pari sans enjeu » (the English has "bets a modest five dollars" and "the low-stakes gamble") | « se lance un défi pour rien » and « le petit défi sans enjeu ». The rule is zero betting language; the English twin still carries it (see G5) |
| B2 | `planets/saturn` | « les intérêts commencent à s'accumuler » (the English "compounding") | « les efforts commencent à se cumuler », dropping the interest image |
| B3 | `planets/jupiter` | « le mécène qui dit oui avant d'entendre la question » for the English "investor" | Kept. « mécène » is the draft's own choice and already avoids investment language; no change needed |
| B4 | `houses/second-house`, `houses/eighth-house` | earned income, joint accounts, debt, taxes, inheritance, savings | Kept. These describe a house's territory; there is no advice, timing, prediction or product anywhere in the 27 files |

No file contains a forecast stated as fact, a "Reading confidence" claim, an under-13 or under-18 reference, a health prediction, or any link out of the consumer boundary. The sixth house FAQ keeps its "rien dans un thème astral ne remplace un vrai médecin" line, the eighth house keeps "Aucune maison n'est une condamnation".

### C. Terminology made consistent

| # | Change | Places |
|---|---|---|
| C1 | « signes entiers » phrased one way: « dans le système des signes entiers » (drafts had « en maisons signes entiers », « en maisons en signes entiers », « dans les thèmes en signes entiers ») | houses 4, 7, 10, 12 (7 places) |
| C2 | « Fond du Ciel » and « Milieu du Ciel » kept as the French names of IC and MC (houses 4 and 10); « descendant » and « ascendant » unchanged | none needed |
| C3 | « Le signe sur la cuspide » for every house heading and description (houses 2 and 11 said « en cuspide ») | 4 places |
| C4 | Titles of houses 1 and 12 gain « La maison N : » like the other ten | 2 |
| C5 | Rulership: « l'ancienne maîtrise » kept as a term in places, but « l'ancienne attribution » where "maîtrise" could be read as skill | Mars, Jupiter, Saturn |
| C6 | « planètes transsaturniennes » (jargon) became « planètes lointaines » | Uranus (2) |
| C7 | « les thèmes de Mercure » (could be read as charts) became « les domaines de Mercure » | house 3 (2) |
| C8 | « le boulot » became « le travail »; « conversation de groupe » became « groupe de discussion », as in house 3 | houses 6, 11 |
| C9 | « résolution » became « définition » (picture sense); « domicile » (a dignity term) became « demeure » where it meant "home" | Sun |
| C10 | « cycles avancés » became « études de troisième cycle » | house 9 |

### D. Natural French (the largest group)

Representative examples; the commit holds the rest.

- Sun: « ce qu'il te tend » → « ce qu'il te donne »; « ce à quoi tu *sers* » → « ce pour quoi tu es *là* »; « quoi qui ait mal tourné » (archaic) → « quoi qu'il ait pu arriver de fâcheux ».
- Moon: « c'est des trois celle qu'on oublie le plus souvent dans la conversation et celle qui, le plus souvent, la tranche » (opaque) → « celle qu'on oublie le plus souvent dans la conversation, alors que c'est elle qui tranche le plus souvent »; « avec une meilleure publicité » → « avec un meilleur service de presse »; « plus juste » → « plus exact » for "more accurate"; « la langue que parlent tes émotions » → « le dialecte ».
- Mars: « vers où le moteur est tourné » → « vers quoi »; « le timing rate » → « le tempo se dérègle »; « de la chaleur au lieu de progrès » → « plutôt que du progrès ».
- Venus: « au motif que » (legal) → « puisque »; « réputation plus lourde » (burdensome) → « plus grande »; « les horloges les plus nettes » → « les mieux réglées » for "tidiest".
- Pluto: « dont Pluton ou le Scorpion sont marqués » (ungrammatical) → « qui ont un Pluton ou un Scorpion très marqué »; « ce constat qui revient chez les astrologues » → « ce constat classique »; « rétrogradé » (puns on retrograde) → « déclassé » in the FAQ, as in the opening.
- Uranus: « la compagnie dans laquelle elle est arrivée » → « en quelle compagnie elle est arrivée »; « c'est tout ? » → « c'est donc tout ? » for "is this all there is?".
- Houses: « ton port » → « ton allure » (house 1); « maître de cérémonie » → « de cérémonies »; « fait un correcteur, un planificateur ou un réparateur naturel » → « un relecteur, un organisateur ou un dépanneur né des méthodes des autres » (house 6); « avant midi » → « avant le déjeuner » (house 3); « Certaines questions ne trouvent pas de réponse à distance de trajet quotidien » → « dans un rayon de trajet quotidien » (house 9); « ordonnancement » → « tour de rôle » (square).
- Gender and number: « Quand quelqu'un dit qu'il est Taureau » → « Quand on dit qu'on est Taureau » (Sun); « La maison 2 se gère sans personne » → « se gère seul » (house 8).

### E. French typography

265 spaces before `: ; ? ! %` and inside « » were plain spaces. The live French rising pages (`src/content/learn-i18n/fr/rising/`) and the site's French catalogs use the narrow no-break space (U+202F). All 27 files now do too, in frontmatter and body. YAML still parses (checked by the schema script).

### F. Left alone on purpose

- The "un jour sur trois" and "18 mois" figures below are the English twin's. They are kept word for word in French so the two stay twins; they are flagged for Dias rather than silently changed (accuracy wording is his decision).
- Roman-versus-Arabic house numbers: « maison 1 » to « maison 12 » is used throughout, as in the pages' schema (`house: 1`) and the live Spanish « La casa 1 ». Both forms are standard French.
- Curly apostrophes (`’`) and guillemets: kept, as in the live French rising pages. (The Spanish batches strip curly quotes; French typography needs them.)

## G. English-source problems found while comparing (not fixed here)

These sit in the English twins on `main`. Changing them alters how the site words a claim, so they wait for Dias's yes. Each is word for word in the French as well.

| # | Page | English text | Problem |
|---|---|---|---|
| G1 | `planets/moon` | "the Moon moves twelve to thirteen degrees a day, so on roughly one day in three it changes signs mid-day" | 13.2° a day against 30° a sign is a sign change every 2.3 days, so on roughly four days in nine, not one in three. French says « un jour sur trois » |
| G2 | `planets/mercury` FAQ | "the only planet with two modern rulerships" | Venus also has two (Taurus, Libra). The French drops the claim (A3) |
| G3 | `planets/venus` | "every 18 months" for the Venus retrograde | The synodic period is 584 days, 19.2 months. Fine as "about", the French follows |
| G4 | `planets/uranus` | "predates the midlife-crisis cliché by some centuries" | Uranus was found in 1781, the cliché dates from the 1960s: two centuries. Minor |
| G5 | `houses/fifth-house` | "bets a modest five dollars", "the low-stakes gamble" | Betting imagery on a consumer page, against the house rule. The French no longer has it (B1) |

## What a native speaker should still check

1. Idioms and wit that survive translation only if they land: « met le feu aux poudres » (Venus-Mars), « hauts en couleur » (Uranus), « tient la route à l'usage » (house 2), « au grand dam des joueurs du dimanche » (house 5), « dépanneur né » (house 6), « un bras de fer » for "standoff" (conjunction).
2. Register of the jokes against the site's voice (dry, calm): the drafts keep every English joke. A French editor may want one or two toned down.
3. Whether « maison 1 » (or « maison I ») and « signes entiers » (or « maisons égales / signes entiers ») are what French readers of this site expect.
4. « on » as the neutral subject in « Quand on dit qu'on est Taureau » and the generic masculine in « l'étudiant devient professeur », « les gens qui terminent ».
5. The twelve dignity phrases in A2, if a French astrologer prefers « en détriment » to « en exil ».

## Local verification

Run on the final state (branch tip after the typography commit), base `origin/main` at `ea4db51b`, Node 22 in a cloud container:

| Command | Result |
|---|---|
| `npm ci` | passed |
| `npm run build` | passed (exit 0; budgets, JSON-LD validation and chunk gates pass) |
| `npm run check` | passed (exit 0) |
| `npm test` | 12,309 passed, 7 failed in 2 files (`tests/returns-worked-examples.test.ts`, 6; `scripts/github-actions-trust-contract.test.mjs`, 1) |
| `node scripts/check-dist.mjs` | passed: 5,825 HTML files, registry intact |

The 7 failures are not caused by this change. The same two files fail with the same 7 tests on a clean checkout of `origin/main` in the same container. The first six need git history this shallow clone lacks (the preregistration commit is not in it); the seventh finds an extra `pr/src/environ` file that the sandbox injects. They should be green in CI's full clone.

The 27 files are `draft: true`, so none of them is routed or listed in the sitemap here, and the built site is the same as `main`'s. The aspect files are not loaded by `main`'s French collection at all (its glob has `planets`, `houses`, `placements`); they were checked with a strict script against the planet, house and aspect schemas instead.

## Going live

Not part of this change. After ZOD-506 (`claude/learn-i18n-routes-pt-fr-it`) is merged, or with this branch stacked on it, publishing the 27 pages is two edits:

1. Flip `draft: true` to `draft: false` in the 27 files (`sed -i 's/^draft: true$/draft: false/' src/content/learn-i18n/fr/{planets,houses,aspects}/*.mdx`).
2. Add the 27 English paths (`/learn/planets/sun/` …) under `"fr"` in `src/data/learn-translations.json`, which drives hreflang, the sitemap and the fallback exclusions.

ZOD-506 also needs the collection glob to include `aspects` for French (`learnTopicsLocalized` loads only `planets`, `houses` and `placements` on `main`). Both steps change what is public, so they wait for Dias's yes.

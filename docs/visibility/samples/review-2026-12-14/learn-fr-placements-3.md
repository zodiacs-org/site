# French Learn placements, batch 3: Uranus, Neptune and Pluto (ZOD-530), AI editorial review, 2026-12-14

**Status: staged, not live. All 36 files carry `draft: true`. AI reviewed, not read by a native speaker.**

Reviewer: an AI review pass, reading as a demanding native French editor would: `tu` register, natural idiomatic French, the terminology the French pages already on `main` use (`learn-i18n/fr/planets/`, `rising/`), no em or en dashes, nothing about tokens, markets, crypto, betting, investment or guarantees. It edited drafts written earlier. This is not a review by a native speaker; "What a native speaker should still check" is where one should start.

## What this batch is

The last 36 French Learn placement drafts from `drafts/learn-i18n-fr` (PR #1174, ZOD-273), Uranus, Neptune and Pluto in all twelve signs, moved to `src/content/learn-i18n/fr/placements/` with their file names kept (`{planet}-in-{sign}.mdx`). English twins: `src/content/learn/placements/`. The first commit holds the 36 files byte for byte as drafted; the second holds every edit below.

| Planet | Files | English twins |
|---|---|---|
| Uranus | 12 | `uranus-in-{sign}.mdx` |
| Neptune | 12 | `neptune-in-{sign}.mdx` |
| Pluto | 12 | `pluto-in-{sign}.mdx` (Gemini has 3 FAQs, as in the English) |

Source: `origin/drafts/learn-i18n-fr`, read with `git show`; the branch was not checked out or changed. `src/data/learn-translations.json` and every routing or config file are untouched.

### Where the files live (differs from the job brief)

The brief named `src/content/learn/fr/placements/`. That path does not exist on `main`: `src/content/learn/` is English only, and French (and Spanish) articles load from `src/content/learn-i18n/{locale}/{planets,houses,placements}/` (`learnTopicsLocalized` in `src/content.config.ts`). The files are there, beside the 27 French core drafts (ZOD-508) and the live Spanish placements. This note sits in `docs/visibility/samples/review-2026-12-14/`, where the French core review is, because `docs/i18n/reviews/` does not exist.

### Typography: U+202F, not U+00A0

The brief asked for `\u00a0` before `? ! : ;`. The French pages already on `main` use the narrow no-break space U+202F instead, everywhere: the live rising pages (236 of U+202F, 0 of U+00A0) and the planet drafts (220 and 0), and the French core review records the same decision. Using U+00A0 here would make the French pages disagree with each other, so these files use U+202F before `: ; ? ! %` and inside « », in the body and in every frontmatter title, description and FAQ question and answer. If U+00A0 is wanted after all, it is one replace over these 36 files (and the 27 core ones).

## What was read

All 36 files, in full (frontmatter, FAQs, every section), beside their English twins: about 25,000 French words. Nothing was sampled. Every date in the 36 articles was also checked against `src/data/ingresses.json`: first crossing, settled run, final pass and next era all match.

## Mechanical checks (final state, 36 of 36)

| Check | Result |
|---|---|
| Em and en dashes | 0 |
| `vous`, `votre`, `vos` | 0 |
| Token, crypto, market, investment, betting, guarantee words | 0 (the two scanner hits, « marche » and « garantir », are the verb "to walk" and « la paix qu'une conduite pleine de grâce est censée garantir », neither a claim) |
| Titles at most 60 characters, descriptions at most 155 | all 36 (longest description 155, longest title 56) |
| FAQ count, `##` section count, internal link count against the English twin | identical in all 36, except `uranus-in-virgo`, one link fewer (see below) |
| Every year in the English twin appears in the French twin | yes |
| Plain space before `: ; ? ! %` or inside « » | 0; U+00A0 used nowhere |
| `draft: true` as the last frontmatter line | 36 of 36 |
| First section heading | « Comment ça se manifeste » in all 36 (the drafts and the three editing passes mixed four forms; settled on this one after independent review) |

## Edits that changed meaning (the full list for each planet follows)

- **Wrong word, wrong sense:** « en couches » ("in labour", for diapers) in Uranus Gemini; « petite mort » (the French idiom for orgasm) in Uranus Leo; « maison » for "home" on a page about houses (Uranus Cancer); « domicile » used outside its dignity sense (Neptune Pisces, Pluto Scorpio and Virgo); « à rebours », « houlette », « matière », « anniversaires » (Pluto).
- **Money and gambling imagery removed:** « avec intérêts » (Neptune Libra), « a misé » (Pluto Cancer), « magot » (Pluto Taurus).
- **Dates and sequence:** Neptune Sagittarius had its farewell pass before the Capricorn settling; the dates make them simultaneous. « s'y installe » after a sign name pointed at the wrong sign (Neptune Aries and Taurus).
- **Forecasts softened:** « maîtriseront » (Uranus Gemini), « refusera » (Uranus Taurus, a reading about a child), « traitera » (Pluto Aquarius) became expectations or tendencies.
- **Terminology:** « thème natal » to « thème astral » (8 places, as the planet and rising pages), Neptune « prestige » / « mirage » to « glamour », « le travers » for "failure mode" in Pluto, centuries as « XIXe siècle », « ère » for an era, « exalté » for the dignity.

No file contains a forecast stated as a certainty about a person, a "Reading confidence" claim, health or financial advice, an under-13 or under-18 reference, or a link outside the consumer boundary.


## Uranus: itemized edits and findings

### Meaning errors, unsafe or off-register wording

| File | Draft | New | Why |
|---|---|---|---|
| gemini (section 2) | « une génération encore en couches » | « une génération qui porte encore des couches » | « en couches » means "in labour/postpartum" in French; the English is "in diapers" |
| leo (section 2) | « ressembler à une petite mort » | « ressembler à une disparition » | « la petite mort » is the French idiom for orgasm; the English "a small death" is not that |
| cancer (section 2) | « Où est la maison quand l’adresse ne cesse de changer ? » | « Où est le chez-soi … ? » | « maison » is also the astrological house; collides in a page about houses |
| cancer (section 2) | « Que doit-on à ceux qui nous ont élevés ? » | « Que dois-je à ceux qui m’ont élevé ? » | English is first person ("What do I owe the people who raised me?") |
| cancer (section 1) | « où tu as ta place et qui a sa place auprès de toi » | « où est ta place et qui fait partie des tiens » | "who belongs to you" was inverted |
| taurus (section 3, FAQ 4 area) | « montre quel domaine de la vie de l’enfant refusera le modèle standard » | « … tendra à refuser … » | forecast about a child stated as a certainty; softened (see English-source flag S5) |
| gemini (section 2) | « les enfants … maîtriseront … apprendront … traiteront » | « Ce qu’on en attend : que les enfants … maîtrisent … apprennent … traitent » | future indicative read as a prediction; now an expectation, as the English "The expectation:" frames it |
| taurus (section 1) | « Une génération … est censée ne rien tenir de tout cela pour acquis » | « On s’attend à ce qu’une génération … ne tienne rien de tout cela pour fixe » | "is expected to treat none as fixed", the draft changed the verb and the object |
| taurus (section 2) | « C’est l’un des rares signes où Uranus achève ce qu’il déracine » | unchanged in sense | kept (English: "the rare Uranus sign"), noted only as a native check |
| libra (title) | « le couple renégocié » | « le partenariat renégocié » | English "partnership" includes contracts and business; the FAQ speaks of « partenariat engagé » |
| libra (section 1) | « le couple démonté et redessiné » / « que « équitable » est une cible mouvante » | « le partenariat démonté et redessiné » / « que l’équité est une cible mouvante » | same; and the quoted adjective after « que » was ungrammatical |
| scorpio (FAQ 2) | « en novembre de la même année » | « en novembre 1981 » | the English "that November" leaves the year implicit; made explicit (checked: ingresses.json, 1981-11-16) |
| virgo (section 1) | « un meilleur » (procédure, feminine in French) | « une meilleure … annotée » | gender after « procédure » |

### Terminology made consistent

| File | Draft | New |
|---|---|---|
| all 12 | the first section heading was « Comment cette position se manifeste » / « Comment cela se manifeste » / « Comment ça se manifeste » / « Comment il se manifeste » (mixed within the 12) | « Comment ça se manifeste » everywhere (final form, after independent review) |
| all 12 | « fenêtres calculées » / « périodes calculées » / « période » for era | « périodes calculées » in FAQ, « ère » for an era throughout |
| leo, virgo, libra | « La période la plus récente / dernière période » | « L’ère la plus récente / dernière ère » |
| aquarius (FAQ 3) | « Uranus en Verseau est-il considéré comme une dignité ? » | « … compte-t-il comme une dignité ? » ("count as") |
| aquarius (FAQ 3) | « le domicile d’Uranus » | « le signe de domicile d’Uranus » (domicile is the dignity term; « demeure » is the non-dignity "home") |
| leo (section 2) | « le prestige est-il héréditaire » | « l’éclat est-il héréditaire » (English "glamour") |
| sagittarius (FAQ 1) | « le lointain » | « les distances » |
| sagittarius (FAQ 4) | « l’étudiant voyageur » | « l’érudit itinérant » ("wandering-scholar") |
| gemini (FAQ 3 question) | « Qu’a donné Uranus en Gémeaux par le passé ? » | « À quoi ressemblait Uranus en Gémeaux par le passé ? » |
| libra | « un dernier passage vers le milieu de 2059 » | unchanged |

### Natural French (representative rows; the commit holds the rest)

| File | Draft | New |
|---|---|---|
| aries | « La dernière ère en date s’est étendue » | « L’ère la plus récente s’est étendue » |
| aries | « de combien de permission on a besoin pour agir » | « de quelle permission il faut disposer pour le faire » |
| aries | « La tradition y lirait … » | « La tradition y verrait … » |
| aries | « une traînée de seconds actes laissés en plan » | « une traînée de nouveaux départs abandonnés en chemin » ("second acts") |
| aries | « prête à la révolte un tempérament vif » | « un caractère bouillant » ("a temper") |
| aries (FAQ 3) | « puisque la planète et le signe privilégient tous deux » | « parce que la planète comme le signe privilégient » |
| taurus | « Uranus n’a pas de dignités classiques pour l’évaluer » | « … qui permettraient de la noter » |
| taurus | « à demander à tout confort s’il est un abri ou un sédatif » | « à se demander, devant chaque confort, s’il est un abri ou un sédatif » |
| taurus | « épargnaient en vue d’un avenir connu » | « mettaient de côté en vue d’un avenir connu » (no savings language) |
| taurus | « montre … en maison 2, … renégocie la possession elle-même, en maison 4, elle rénove le foyer » (comma splice) | « … elle-même ; en maison 4, elle rénove le foyer » |

### Uranus: English-source problems (not fixed)

| # | Page | English text | Problem |
|---|---|---|---|
| S1 | `uranus-in-aries` | description « the 2011 to 2019 era »; body « The most recent era ran from 2011 to 2018 (first crossing in May 2010, final pass ending in March 2019) »; chart section « Born between 2011 and 2019 » | the era is dated two ways in one page: 2011 to 2018 (settled run, March 2011 to May 2018) and 2011 to 2019 (births). Not wrong, but inconsistent. The French follows |
| S2 | `uranus-in-virgo` | « the next doesn’t open until 2046 » | ingresses.json: first crossing October 2045 (the FAQ on the same page says October 2045); only the settled run starts July 2046. Same page, two dates |
| S3 | `uranus-in-libra` | « the next won’t arrive until 2052 » | first crossing December 2051 (FAQ says so); settled September 2052. Same kind of looseness |
| S4 | `uranus-in-gemini` | « the previous Gemini era closed in June 1949 … seventy-five years back » | June 1949 to July 2025 is 76 years, so "more than seventy-five" holds. No error, noted as checked |
| S5 | `uranus-in-taurus` | « which part of the child’s life will refuse the standard template »; FAQ « How do I read Uranus in Taurus in a child’s chart? » | a reading of a child's life stated with « will », and a page that tells parents to read a child's chart. Not a named child under 13, so within the product rule, but Dias may want « tends to ». The French now says « tendra à refuser » |
| S6 | `uranus-in-virgo` | « dosages », « a new regimen every quarter », « restlessness about health » | health vocabulary on a consumer page. Descriptive of a cohort's habits, no prediction, so left. The French turns « regimen » into « programme » |
| S7 | `uranus-in-libra` | FAQ « Does Uranus in Libra mean divorce? » | the answer is a clear no, so it stays; flagged only because it names divorce in a question heading |
| S8 | `uranus-in-aquarius` | FAQ « the panel on this page shows none » | assumes a dignity panel on the page. The French pages have no panel yet (no route wired for placements); true only once they do |
| S9 | `uranus-in-virgo` | first link `/learn/glossary/#placement` | there is no French glossary page. After independent review the French has plain text « position » instead of the link, so it no longer sends a French reader to the English glossary. The English twin keeps the link |
| S10 | scorpio, sagittarius | « a final retrograde pass ending that November », « final pass ending that December » | "that" refers to the year of the previous sentence; clear enough in English, so the French now names the year |

Dates checked against `src/data/ingresses.json` for every sign: first crossing, settled run, final pass, next era, all 12 pages and all FAQ answers. All match to the month.

### Uranus: idioms a native speaker should still check

- « le sabotage patient du mot « sécurité » » (taurus): "patient sabotage of the word 'secure'".
- « goulet d’étranglement » for "bottleneck" (aries), « avec permis de construire » (capricorn), « compost[er] l’ancien » (taurus), « au pas du jardinier ».
- « porte encore des couches » (gemini): fixed from « en couches », but « en poussette » in the first paragraph is playful; check the register.
- « ressembler à une disparition » (leo): replaces « petite mort »; a native may prefer another rendering of "feel like a small death".
- « elle cesse simplement d’admettre que le mur existe » (pisces), « une quille … un gouvernail … des heures de permanence » (pisces): metaphor chain.
- « le trafic / la circulation de l’information » and « capte les parasites » (gemini FAQ 4).
- « l’éclat est-il héréditaire » (leo) for "is glamour hereditary".
- « se fissurer » vs « se fendre » for "shear" (capricorn).
- « rédige un rapport » for "files a report" (scorpio); « à toute vitesse, sans vérifier si la porte était un mur porteur » (aries).
- « l’érudit itinérant » (sagittarius), a traditional-sounding rendering of "wandering scholar".
- Uranus « ère » vs « période » vs « cohorte » vs « génération »: used as in the live Uranus planet page; a native may prefer « classe d’âge » in places.
- Typography: the repo uses U+202F everywhere; the job brief said ` `. Kept U+202F (see report).

## Neptune: itemized edits and findings

### Meaning errors, unsafe or off-register wording

| File | Draft | New | Why |
|---|---|---|---|
| aries | « puis s’y est installé pour de bon » (after "Poissons") | « puis s’est installé en Bélier pour de bon » | "y" read as Poissons |
| aries | FAQ « et y reste désormais jusqu’en mai 2038 » (after "Poissons") | « puis reste en Bélier jusqu’en mai 2038 » | same ambiguity |
| taurus | « s’y installe jusqu’en 2051 » | « s’installe en Taureau jusqu’en 2051 » | "y" could be Bélier |
| libra | « ressurgir des années plus tard avec intérêts » | « ressurgir des années plus tard, en plus fort » | financial idiom ("with interest"); no money language on consumer pages |
| sagittarius | « en est sorti … avec un dernier passage d’adieu … avant de s’installer en Capricorne » | « en est reparti le 19 janvier 1984, avec un unique passage d’adieu de juin à novembre 1984, pendant son installation en Capricorne » | the draft put the farewell pass before the Capricorn settling; the dates make it simultaneous (Capricorn from 19 Jan 1984, back in Sagittaire 23 Jun to 21 Nov 1984) |
| virgo | « La prochaine cohorte commence à arriver en 2092 » / « pour l’histoire et les ancêtres » | « commence à naître » / « pour l’histoire et la généalogie » | "arriver" for a cohort is vague; "naître" is what the English means |
| pisces | « plutôt que Neptune en exaltation » | « plutôt que Neptune exalté » | dignity term as in the Planets batch (« exalté », « en exil », « en chute ») |
| scorpio | « un résident permanent » | « un habitant à l’année » | "résident permanent" reads as an immigration status |
| libra, taurus, others | « le brouillard … qui se forme autour de la valeur » (taurus) | kept | "valeur" is non-financial here (worth); no change |

No file contains a forecast stated as a certainty, a "Reading confidence" claim, advice about money, addiction, health or relationships, an under-13/under-18 reference, or any link out of the consumer boundary. The Pisces and Aquarius pages describe cohorts (2012 to 2025, 1998 to 2012) that include minors; they name no child and frame nothing as romance.

### Terminology made consistent

| File(s) | Draft | New |
|---|---|---|
| aries, taurus, cancer, leo, virgo, libra, scorpio, pisces (FAQ q/a or body) | « thème natal » (8 places) | « thème astral » (the planet page and the rising pages use « thème astral ») |
| aries, gemini, aquarius, capricorn, sagittarius, leo, virgo, scorpio (headings) | « Le mirage et le brouillard », « Le prestige et la friture », « Le prestige de la quête », « Le prestige de la compétence » (EN "glamour") | « Le glamour et le brouillard », « Le glamour et la friture », « Le glamour de la quête », « Le glamour de la compétence » (planet page already says « le glamour ») |
| 10 files | « idéalise » for EN "romanticizes" | « romance » / « romancé » where the English uses "romanticizes" (aries, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, aquarius, capricorn), so "idealizes" and "romanticizes" stay two words |
| pisces | « Le brouillard en domicile » | « Le brouillard chez lui » (« domicile » is a dignity term in the planets batch) |
| aries, taurus, cancer, virgo, gemini, sagittarius | « dans un signe » | « dans chaque signe » |
| scorpio | « Le prestige se concentre autour de » | « Le glamour se concentre autour de » |

### Natural French (representative rows; the commit holds the rest)

| File | Draft | New |
|---|---|---|
| aries | « décrire … ce qu’une génération entière va idéaliser, dissoudre et rêver » (`rêver` as transitive) | « … idéaliser, dissoudre, et ce qui peuplera ses rêves » (same pattern in gemini, cancer, scorpio, virgo, leo kept « ce dans quoi elle rêve ») |
| aries | « la génération Poissons juste avant elle » | « la génération Poissons qui la précède » |
| aries | « considère le courage comme une dette que chacun est tacitement censé payer » | « voie dans le courage une dette que tout le monde est tacitement censé acquitter » |
| aries | « le Neptune dans lequel nous vivons » | « le Neptune sous lequel nous vivons » |
| aries | « appelle ça un but » | « appelle ça une raison d’être » |
| aries | « si tu lis pour quelqu’un » | « si tu lis le thème de quelqu’un » |
| taurus | « Personne que tu as des chances de croiser ne la porte … » | « Parmi les gens que tu as des chances de croiser, personne ne la porte dans son thème » |
| taurus | « Le rêve pastoral oublie souvent la boue » (EN "rarely includes") | « fait rarement place à la boue » |
| taurus | « échappe à la mémoire vivante » / « apparaît dans les recherches » | « dépasse la mémoire vivante » / « on ne rencontre cette position que dans » |
| taurus | « juste en dehors des périodes calculées » | « juste avant les périodes calculées » (the era ended before the windows begin) |

### Neptune: English-source problems (not fixed)

| File | English text | Problem |
|---|---|---|
| neptune-in-libra, neptune-in-scorpio | "Neptune does not return to Libra before 2100" / "…to Scorpio before 2100" | True but loose. By 12 to 14 year signs it is about 2106 for Libra and about 2120 for Scorpio. `ingresses.json` ends in 2093, so the file cannot confirm it. Safe, but "before 2100" suggests 2100 |
| neptune-in-cancer | "even an approximate time places the sign and usually the house" | A time does not place the sign (the date does: Neptune stays in a sign about 14 years). Only the house depends on the time. French keeps « situe le signe » word for word |
| neptune-in-libra | "surfacing years later with interest" | Financial idiom on a consumer page. French has dropped it |
| neptune-in-capricorn | "with the usual invoice" (tenth-house Neptune) | Money image. French keeps « avec la facture habituelle » (the planet page on main already uses « une facture récurrente »), flag for Dias if the no-financial-language rule should apply |
| neptune-in-aquarius | "the swarm that funds the surgery" | Crowdfunding image. Kept as « finance l’opération »; not investment language |
| neptune-in-sagittarius, neptune-in-leo | "The cohort now runs from its early forties to its mid-fifties" / "now in their late nineties" | Ages are as of 2026 and will go stale; they need a yearly refresh like `sky.json` |
| neptune-in-aquarius | "They are the first generation for whom the network was not an invention but a given" | A claim about strangers, stated as fact. `common.md`: "A survey about strangers is not a fact about our readers" |
| neptune-in-cancer | "Neptune enters Cancer next on July 3, 2065" | Correct (ingresses.json 2065-07-03). All other dates in the 12 files match `ingresses.json` |
| all 12 | first link `/learn/glossary/#neptune` | The French drafts point to the planet page `/fr/learn/planets/neptune/` instead (the glossary has no French page), as instructed. The same link then appears twice in the first 100 words of most files |

### Neptune: idioms a native speaker should still check

1. « le grand bain du rêve » (scorpio title, EN "the deep end"), « la friture » (gemini heading, radio static), « le Neptune sous lequel nous vivons » (aries).
2. « la politesse comme banc de brouillard » (libra), « du brouillard avec un en-tête » (capricorn), « pour le meilleur et pour le plus flou » (aquarius), « un habitant à l’année » (scorpio).
3. « dont on donne la première » (leo), « pour te garder la valise prête » (sagittarius), « une fidélité à la joie » (leo), « le glamour » kept as an English loan (the planet page uses it).
4. « romancer » for "romanticize" (transitive, used 10 times: « Ce que cette génération romance ») versus « idéaliser ».
5. « thème astral » (all 12) against « thème natal » (the drafts), which some French astrologers prefer.
6. « Neptune exalté » and « n’est pas son exil » (pisces, virgo) against « en exil » and « en détriment ».
7. Register: the drafts keep every English joke (« croisade », « la salle se rallume », « fuite comme premier recours »). A French editor may want one or two toned down.

## Pluto: itemized edits and findings

### Meaning errors, unsafe or off-register wording

| File | Draft | New | Why |
|---|---|---|---|
| cancer | « un Pluton en maison 4 a **misé** encore davantage sur la maisonnée » | « un Pluton en maison 4 a **redoublé d’engagement envers le foyer** lui-même » | « miser » is gambling language; the English is "doubled down" |
| cancer | « la maisonnée qui a élevé la maisonnée » (FAQ 4) | « le foyer qui en a élevé un autre » | Literal calque of "the household that raised the household" read as a typo; meaning kept (grandparents' home raised the parents' home) |
| taurus | « la différence entre des fondations et un **magot** » | « …et un amas » | « magot » means a stash of money; the English "hoard" is about things kept for their own sake, and the page must not use money imagery |
| scorpio | description « la planète dans son **domicile** moderne » | « la planète dans son signe en astrologie moderne » | « domicile » is the dignity term (house of a planet); the core batch (C9) keeps it out of ordinary use. Also the description was 167 characters, now 155 |
| leo | « dans une matière intime qu’une génération si publique montrait rarement » | « dans ce qui est resté privé, ce qu’une génération si publique montrait rarement » | « matière » was a calque of "material" |
| aries | « un signe plus **tardif** » | « un signe plus loin dans le zodiaque » | "later sign" is zodiac order, « plus tardif » read as later in time |
| aries | « la lecture s’applique **à rebours** » | « ne vaut que rétrospectivement » | « à rebours » means backwards, against the grain |
| aries | « une position **lente** » ("any outer placement") | « une position de planète lointaine » | Dropped the meaning "outer"; same term as the core batch (C6) |
| aquarius | « la cohorte qui naît aujourd’hui **traitera** la forme du collectif… » | « **tendra à traiter** » | English states a forecast as a certainty about a generation not yet grown (see section 2, E5) |
| virgo | « sous sa **houlette** » (under its leadership) | « à son époque » (3 places: body and FAQ 4) | "on its watch" means during their time, not under their leadership; « houlette » credits the cohort with command |
| libra | « Treize années d’**anniversaires** » | « Treize années de naissances » | Calque of "birthdays" |
| capricorn | « ce sur quoi la sécurité se construit » | « les matériaux dont la sécurité est faite » | Closer to "what security is built from" |

### Terminology made consistent

| File | Change |
|---|---|
| all | Centuries now « XIXe siècle » / « XXe siècle » everywhere (the drafts mixed « XIXe siècle » in Aries with « dix-neuvième / vingtième siècle » in Taurus, Gemini, Cancer) |
| all | « Le travers » for every English "failure mode" (Aries had « La dérive », Sagittarius « Les écueils », Capricorn « L’écueil »); consistent with the core batch's « le travers » |
| virgo, sagittarius | « dates d’**ingrès** calculées » / « ingrès calculés de Pluton » → « entrées calculées » (Cancer, Leo already say « dates d’entrée »; plain word kept sitewide in these twelve) |
| cancer, leo | « génération silencieuse » written the same way in both |
| virgo | « critique comme **domicile** permanent » → « comme adresse fixe » (« domicile » is a dignity term) |
| sagittarius | « chantier commun » ("shared project") → « projet commun », so « chantier de rénovation » keeps its one meaning (the renovation image) |
| scorpio | « n’a aucune dignité classique nulle part » → « n’a aucune dignité classique, dans aucun signe » (same phrase as the Taurus FAQ) |
| taurus | « Pluton est-il en exil » kept: « exil » is the French name for detriment, as in the core batch (A2) |

### Natural French (representative rows; the commit holds the rest)

| File | Draft | New |
|---|---|---|
| aries | « (son orbite est à ce point excentrique) » | « (tant son orbite est excentrique) » (also libra: « tant son orbite est inégale », scorpio: « tant son orbite est excentrique ») |
| aries | « ce qu’un individu est autorisé à vouloir ouvertement » | « ce qu’un individu a le droit de vouloir à voix haute » ("want out loud") |
| aries | « le pouvoir le plus direct qui soit » | « le plus brut qui soit » ("bluntest") |
| aries | « façonnés par des gens qui agissaient d’abord » | « se faisaient entre les mains de gens qui agissaient d’abord » |
| aries | « est l’endroit où le signal générationnel devient ta matière » | « …où le signal générationnel te concerne en propre » |
| aries FAQ 1 | « vers le haut de la fourchette de Pluton » (ambiguous: high = long?) | « dans la partie lente de la fourchette de Pluton » |
| aries FAQ 1, cancer, leo, virgo, capricorn, pisces | « avec **des** derniers passages » | « avec **de** derniers passages » (adjective before a plural noun) |
| aries FAQ 4 | no opening sentence | « Parce que les thèmes survivent à leurs propriétaires. » (the English opens with "Charts outlive their owners") |
| taurus | « Le Taureau marque le haut de la fourchette de cette planète » | « se trouve à l’extrémité de la fourchette » |
| taurus | « L’orbite excentrique retient la planète… et marque le rapport » (the orbit was the subject of « marque ») | « L’orbite… retient la planète de 12 à 31 ans dans chaque signe, et chaque séjour marque le rapport » |

### Pluto: English-source problems (not fixed)

| # | File | English text | Problem |
|---|---|---|---|
| E1 | taurus | "the heaviest portfolio" | Financial register on a consumer page; the French uses « dossier » so nothing carries over |
| E2 | taurus, scorpio, every file | "12 to 31 years" per sign | Pluto's real stays run to about 33 years (Taurus 1851 to 1884, Gemini 1884 to 1914), and the Taurus article itself says "around three decades". Worth a check against the engine's own windows; the French keeps the English figures |
| E3 | libra | "this cohort’s committed relationships tend to hold", "Divorce went from scandal to paperwork", FAQ 4 "Many of its members grew up watching marriages end and concluded…" | Statements about how strangers lived; `docs/positioning/common.md` says a survey about strangers is not a fact about our readers. French keeps them word for word |
| E4 | cancer FAQ 4 | "the household that raised the household" | Unclear source sentence; French clarified it (« le foyer qui en a élevé un autre ») |
| E5 | aquarius, pisces | "the cohort born now will treat the shape of the collective as the thing that must be transformed", "Pluto in Pisces… will describe", "the Aquarius cohort now being born will do something with the network" | Forecasts about a generation stated as certain, though both pages call themselves an outline. Aquarius French softened to « tendra à traiter »; Pisces left as « fera » (the page says "an outline, not a forecast" straight after) |
| E6 | capricorn, aquarius | "your particular kid", "Parents usually have the birth time on paperwork… Run the birth chart", "For the children of the era… Run a birth chart either way… theirs" | Pages invite readers to run a chart for a child; the house rule is nothing about a child under 13 and no named-child readings (`AGENTS.md`). These are unnamed and general, but Dias may want the lines checked. French follows the English |
| E7 | capricorn | "The oldest… children turned eighteen this year", "Over the next two decades" | Dated language; stale after 2026. The English and French both need a yearly touch, or « cette année » replaced |
| E8 | capricorn, aquarius | Capricorn births "through late 2024" count as Gen Alpha; Aquarius calls its cohort "the one after Gen Alpha" and starts it in March 2023 | The two eras overlap in 2023 and 2024 (Pluto's final Capricorn passes against its Aquarius previews). The pages say so in different words; a note on the shared 2023 to 2024 births would help |
| E9 | sagittarius FAQ 3 | "overlaps closely with the group usually called Gen Z" | Gen Z is usually dated from 1997 (Pew), so 1995 to 2008 overlaps only in part |
| E10 | cancer FAQ 3 | "Most of what Americans call the Greatest Generation" | The Greatest Generation is usually dated 1901 to 1927; 1912 to 1939 holds only part of it. Loose |
| E11 | virgo | "Sixteen years of births" / "Sixteen years" in the description of 1956 to 1972 | The continuous run is about fifteen years (October 1956 to October 1971); sixteen counts the 1972 passes. Loose |
| E12 | leo FAQ 1 | "Anyone born inside those windows carries it" | Reads as "only those windows"; the placement also holds for the whole continuous run. Harmless but could mislead |

Dates checked against `src/data/ingresses.json`: every ingress, return and final-pass date in all 12 articles matches.

### Pluto: idioms a native speaker should still check

1. « le couple » for Libra's "partnership" (Libra file title, body and FAQ). Covers business partnerships less well than « l’association » or « la relation à deux »; kept as the draft chose.
2. « en bleu de travail » (Taurus, "wearing work clothes"), « un amas » for "hoard", « à son époque » replacing « sous sa houlette » (Virgo, Leo).
3. « la planète sur son propre terrain » (Scorpio title) against « la planète chez elle ».
4. « le point de vue de nulle part » (Sagittarius, Nagel's phrase), « des lettres de créance » for "credentials", « la signature sous le titre » for "byline".
5. « Pluton est-il en exil en Taureau ? » (detriment), as chosen in the core batch; some French astrologers prefer « en détriment ».
6. « la Greatest Generation » left in English in Cancer FAQ 3 (no settled French term), and « génération silencieuse », « génération X, Y, Z, Alpha » as usual French demographic labels.
7. « on » absent, « tu » throughout, « le moi » (Leo, Libra) as the noun for "the self".
8. « le travers » as the standing translation of "failure mode"; « le chantier de rénovation » in Sagittarius for "renovation".

## What a native speaker should still check (all three planets)

1. The jokes and metaphor chains the drafts kept from the English: « goulet d'étranglement », « au pas du jardinier », « la friture » (Neptune Gemini), « du brouillard avec un en-tête » (Neptune Capricorn), « le point de vue de nulle part » (Pluto Sagittarius). The site's voice is dry and calm; one or two may want toning down.
2. « le couple » (Pluto Libra) against « le partenariat » (Uranus Libra) for the English "partnership": the two passes chose differently. A native editor should pick one.
3. « romancer » (Neptune, transitive, ten times) for "romanticize", kept distinct from « idéaliser ».
4. « exil » and « chute » for detriment and fall, « exalté » for exaltation, as in the French core review (A2); some French astrologers prefer « détriment ».
5. « cohorte » against « génération » against « classe d'âge » for a birth cohort.
6. « glamour » kept as an English loan word, as the French Neptune page does.

## English-source problems across the three planets, for Dias

None of these is changed in the English, because they alter how the site words a claim. Each is word for word in the French unless noted.

1. **Dated ages and years:** Neptune Sagittarius and Leo ("early forties to mid-fifties", "late nineties") and Pluto Capricorn ("this year", "over the next two decades") are true in 2026 only. They need a yearly touch, or the wording should stop giving ages.
2. **Pluto's stay per sign:** every Pluto page says "12 to 31 years"; the real stays run to about 33 years. The numbers are the English twin's and are kept.
3. **Money images on consumer pages:** "the usual invoice" and "funds the surgery" (Neptune Capricorn, Aquarius), "the heaviest portfolio" (Pluto Taurus). The French has softened or replaced the last; the first two are kept as images, not advice.
4. **Statements about strangers stated as fact** (`docs/positioning/common.md`): Neptune Aquarius ("the first generation for whom the network was a given"), Pluto Libra (divorce, marriages ending).
5. **Pages that tell readers to run a chart for a child** (Pluto Capricorn and Aquarius; Uranus Taurus reads a child's life). They name no child, but the under-13 rule makes them worth a look.
6. **Loose dates:** "does not return before 2100" for Neptune in Libra and Scorpio (about 2106 and 2120), and Uranus Aries giving its era as both 2011 to 2018 and 2011 to 2019.
7. **A link with no French target:** Uranus Virgo links to `/learn/glossary/#placement` in English; the French glossary does not exist, so the French has plain text « position » (the only link the French twin lacks). All first-paragraph planet links point at the French planet pages.

## Local verification

See the pull request for the run of `npm ci`, `npm run build`, `npm run check`, `npm test` and `node scripts/check-dist.mjs`.

## Going live

Not part of this change. The French placement routes are not wired on `main` (`src/pages/es/learn/placements/` exists; the French equivalent does not), so none of these 36 files is routed or listed in the sitemap while `draft: true`. Publishing is two steps, both of which change what is public and wait for Dias's yes:

1. Flip `draft: true` to `draft: false` in the 36 files.
2. Add the 36 English paths (`/learn/placements/uranus-in-aries/` ...) under `"fr"` in `src/data/learn-translations.json`, with the French route in place (ZOD-506).

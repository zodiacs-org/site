# French placement articles, batch 2 (Venus, Jupiter, Saturn): AI editorial review, 2026-12-14 (ZOD-525)

**Status: staged, not live. All 36 files carry `draft: true`. AI reviewed, not read by a native speaker.**

Reviewer: an AI review pass, reading as a demanding native French editor would: `tu` register throughout, natural French phrasing, the dignity terms French astrologers use (`domicile`, `exaltation`, `exil`, `chute`, `signes entiers`), no em or en dashes, nothing about tokens, markets, crypto, betting, investment or guarantees, and internal links that resolve. It edited drafts that were written earlier. This is not a review by a native speaker, and the list under "What a native speaker should still check" is where one should start.

## What this batch is

The 36 French placement drafts for Venus, Jupiter and Saturn in the twelve signs, from `drafts/learn-i18n-fr` (PR #1174, ZOD-273), moved into `src/content/learn-i18n/fr/placements/` with their file names kept:

| Files | English twin |
|---|---|
| `venus-in-{aries … pisces}.mdx` (12) | `src/content/learn/placements/venus-in-*.mdx` |
| `jupiter-in-{aries … pisces}.mdx` (12) | `src/content/learn/placements/jupiter-in-*.mdx` |
| `saturn-in-{aries … pisces}.mdx` (12) | `src/content/learn/placements/saturn-in-*.mdx` |

Source: head of `drafts/learn-i18n-fr` at `e1ecf060fc3a`. The branch was not fetched (its history is several GB; a fetch stalled) and not modified. The 36 files, 188,240 bytes in all, were read from it by blob through the GitHub API, which returns the same bytes. The first commit holds them unchanged; the second holds every edit below; this note is the third.

None of the drafts carried `draft: true`. All 36 do now, so `origin/main` still builds the same site until the French Learn routes (ZOD-506, zodiacs-org/site#1444) land.

## What was read

Every one of the 36 files, in full (frontmatter, three or four FAQ answers, every section), beside its English twin in `src/content/learn/placements/`: about 29,600 French words (markup included) against 24,900 English. Nothing was sampled.

## Mechanical checks (final state)

| Check | Result |
|---|---|
| Em and en dashes | 0 in 36 files |
| `vous`, `votre`, `vos` | 0, except three allowed uses: « rendez-vous », and one « que vous aimez tous les deux » in `venus-in-taurus`, where « vous » means the reader and their partner together |
| Token, crypto, market, investment, guarantee, betting words | 0 (see finding B). The consumer-boundary scanner bans « marché », so none is left |
| Titles at most 60 characters, descriptions at most 155 | all 36, counted after the typography change |
| FAQ count, `##` section count, internal link set against the English twin | identical in all 36 |
| Every number in the English twin appears in the French twin | yes |
| `draft: true` | exactly once in each of the 36 |
| Frontmatter against the `learnTopicsLocalized` placement schema (`kind: placement`, `locale: fr`, planet, sign, FAQ of at least 3) | 36 of 36, and the build loads the collection |
| Internal links | `/fr/{sign}/` (12 real signs), `/fr/learn/planets/{venus,jupiter,saturn}/`, `/fr/birth-chart/`, `/fr/compatibility/`, `/fr/saturn-return/`. The three planet pages are in `src/content/learn-i18n/fr/planets/` (batch 1) |
| French typography | narrow no-break space (U+202F) before `: ; ? ! %` and inside « », in the body and in the title, description and FAQ values. The drafts used 643 plain spaces. YAML keys, URLs and link targets are untouched. The converter is idempotent and a second run changes nothing |
| Section headings | the 24 Jupiter and Saturn files all read « Comment ça se manifeste » (15 files had « cela », « cette position » or « il »); the 12 Venus files read « Comment elle se manifeste » |

## Findings and changes

98 logged replacements across 34 of the 36 files (Jupiter in Cancer and Jupiter in Leo needed no wording change), plus one description cut, the heading harmonisation, the typography conversion and the `draft: true` line. They fall into the groups below.

### A. Dignities named correctly (fixed)

The English twins say a planet is "at a disadvantage" or "does not sit comfortably", which covers two different dignities. French astrologers name them, so the French now does.

| # | File | Draft | Change |
|---|---|---|---|
| A1 | `saturn-in-aries` | « jugent Saturne mal à l'aise ici » | « placent Saturne en chute ici » (Saturn is in fall in Aries) |
| A2 | `saturn-in-cancer` | « va à contre-courant » | « place Saturne en exil ici, à contre-courant » (opposite its domicile Capricorn) |
| A3 | `saturn-in-leo` | « placent Saturne à contre-courant en Lion » | « parlent d'exil pour Saturne en Lion » |
| A4 | `saturn-in-libra` | « classaient cette position parmi les meilleures » | « parlent d'exaltation et classaient… » |
| A5 | `saturn-in-capricorn` | « sur son propre terrain » | « sur son propre terrain, en domicile » |
| A6 | `jupiter-in-gemini` | « leur retirait des points » | « parlent d'exil : Jupiter se trouve ici à l'exact opposé du Sagittaire » |
| A7 | `jupiter-in-sagittarius` | « dans son propre signe » | « dans son propre signe, en domicile » |
| A8 | `jupiter-in-pisces` | « ancien domicile » | « domicile traditionnel » (description) and « l'ancienne attribution » in the body, not « maîtrise », which can read as skill |
| A9 | `venus-in-pisces` | « le seul signe où une planète est censée donner le meilleur » | « pour chaque planète, l'unique signe où elle est censée donner le meilleur d'elle » (exaltation is one sign per planet, not one sign overall) |

Checked against the traditional table. Venus: domicile Taureau and Balance, exaltation Poissons, exil Bélier and Scorpion, chute Vierge. Jupiter: domicile Sagittaire and Poissons, exaltation Cancer, exil Gémeaux and Vierge, chute Capricorne. Saturne: domicile Capricorne and Verseau, exaltation Balance, exil Cancer and Lion, chute Bélier. The other dignity statements in the 36 files (for example Saturn in Capricorn and Aquarius as domicile, Venus in Pisces as exaltation) were already accurate and were kept.

### B. Consumer-boundary and claim vocabulary

| # | File | Draft | Change |
|---|---|---|---|
| B1 | `jupiter-in-aries` | « où ça a marché » | « où tout s'est bien passé ». « marché » is on the scanner's list (market) |
| B2 | `saturn-in-scorpio` | « Ça a marché. » | « Ça a fonctionné. » |
| B3 | `saturn-in-libra` | « un mauvais marché » | « une mauvaise affaire » |
| B4 | `venus-in-capricorn` | « des garanties d'une durée inhabituelle » | « d'une longévité peu commune ». The affection was being promised something |
| B5 | `jupiter-in-taurus`, `jupiter-in-libra` | « pas une garantie » | « pas un résultat assuré » |
| B6 | `saturn-in-taurus` | « gains faciles », « gains inespérés » | « aubaines » (« méfiance tenace des aubaines », « Les aubaines sont vérifiées deux fois »). Drops the money-gain image |

Kept on purpose: household-money images that mirror the English and carry no advice, such as a salary short of the edge (`saturn-in-taurus`, « à un salaire du bord du gouffre »), tuition, tranches and a bill. No file contains a forecast stated as fact, a "Reading confidence" claim, a reference to anyone under 13 or 18, a health prediction, or a link outside the consumer boundary.

### C. Mixed register, `tu` and `vous`

The same sentence was in all twelve Venus files: « compare vos thèmes avec la personne… ». It mixed « vos » into a page written to « tu ». It now reads « compare ton thème avec celui de la personne… » (12 places). The one « votre intérêt mutuel » in `venus-in-gemini` is now « se tiennent mutuellement en éveil ».

### D. Natural French (the largest group)

Representative examples; the commit holds the rest.

- **« décrit / indique / montre là où »** is ungrammatical (« là où » follows a place, not a verb of showing). It became « l'endroit où » in 10 places across Jupiter in Taurus, Virgo, Scorpio, Sagittarius, Capricorn and Pisces (FAQ and body).
- **« calcule tes dates exactes »** (the Saturn return calculator sentence, a repeated English « computes ») became « donne tes dates exactes » in the eight Saturn files that use it (Aries, Gemini, Leo, Virgo, Libra, Scorpio, Aquarius, Pisces).
- Venus: « combattus » → « affrontés »; « partons quelque part » → « allez, on part quelque part »; « avant que tu saches que tu avais froid » → « avant même que tu aies senti le froid »; « la blague récurrente à quarante épisodes » → « la blague qui court depuis quarante épisodes »; « le cours avancé » → « le cours de perfectionnement »; « Grandir n'est pas voler » → « Grandir n'est pas un vol »; « le soin comme cour » (unreadable) → description rewritten to 145 characters.
- Venus in Cancer: « l'humeur suivie d'un bout à l'autre de la maison » → « l'humeur repérée depuis l'autre bout de la maison »; « être tenu et être gardé » → « être enlacé et être gardé ».
- Venus in Leo: « l'entièreté » (Belgian French) → « l'engagement sans réserve »; « son linge sale… ne cesse de décevoir » → « ses lessives et ses rhumes, échoue sans cesse ».
- Venus in Virgo: « pris en flagrant défaut » → « pris en défaut »; « Personne n'écrit de chanson d'amour pour qui a remarqué » → « sur la personne qui a remarqué ».
- Venus in Aries: « Vénus se trouve en face de la Balance » → « le Bélier est opposé à la Balance, l'un des deux signes que Vénus gouverne ». The 2025 retrograde sentence (« a valu au Bélier deux visites ») now says what happened: « a fait passer Vénus deux fois en Bélier ».
- Jupiter: « le mobile » (could read as the phone) → « les motivations » (Scorpio); « Sa chance tient surtout à l'avance » → « au fait d'arriver en avance » (Aquarius); « La chance, ici, c'est la couverture » → « tient à l'étendue du filet » (Gemini); « On répète le nom de celui qui… » → « Les gens répètent le nom de celui ou celle qui… » (Libra); « Des oui dits une fois à sec » → « alors qu'on est déjà à sec » (Pisces).
- Saturn: « le timing coince » → « le choix du moment coince » (Aries); « Ce sont eux qui ont le double des clés » → « Ce sont ceux… » (Cancer); « l'Église qui a déçu » → « l'institution religieuse qui a déçu » (Sagittarius); « le cours avancé de cette position » → « le niveau avancé » (Scorpio); « l'assurance de cette utilité » → « la protection » (Virgo); « avant que quoi que ce soit ne rapporte » → « ne porte ses fruits » (Aquarius); « La maîtrise, c'est une profondeur contenue » → « Ce qui s'acquiert ici, c'est une profondeur contenue » (Pisces; « maîtrise » would be read as rulership).

### E. Dates checked

Every date claim in the Venus articles was recomputed with `astronomy-engine` (a throwaway script, not committed) and all hold: Venus in Gemini from 3 April to 7 August 2020 (the long stay of its retrograde year); in Leo from 5 June to 9 October 2023; in Aries from 4 February to 27 March and from 30 April to 6 June 2025; in Capricorn from 5 November 2021 to 6 March 2022; in Pisces twice in 2025. The Saturn and Jupiter files make no dated claim beyond the 27 to 30, 58 and 87 year return ages, which match the English.

### F. French typography

643 plain spaces before `: ; ? ! %` and inside « » were converted to U+202F in the body, titles, descriptions and the FAQ questions and answers. Curly apostrophes (`’`) are kept, as in the live French rising pages. YAML still parses.

### G. Left alone on purpose

- **Couple « vous »** in `venus-in-taurus` (« la série que vous aimez tous les deux »): the sentence means the reader and their partner, so « tu » would be wrong.
- **Household-finance images** (see B), because they mirror the English and give no advice.
- **Venus gender**: « Comment elle se manifeste » in the 12 Venus files (the planet is feminine) against « Comment ça se manifeste » for Jupiter and Saturn, where « il » read as the planet and a mix of five forms was in use.

## English-source observations (not fixed here)

These are in the English twins on `main` and carried word for word into the French. Changing how the site words a claim is Dias's decision.

| # | Page | English text | Note |
|---|---|---|---|
| H1 | `jupiter-in-taurus`, `jupiter-in-libra` | "not a guarantee" | Fine as a disclaimer; the French says « pas un résultat assuré ». |
| H2 | `venus-in-aries` FAQ | "In 2025 a retrograde gave Aries two separate visits, February into late March and again from late April to early June" | The two windows are right (recomputed, see E), but they are Venus's two stays in Aries, not the retrograde itself. The French now says « la rétrogradation a fait passer Vénus deux fois en Bélier » |

## What a native speaker should still check

1. Idioms and wit that survive translation only if they land: « la blague qui court depuis quarante épisodes » (Venus in Gemini), « à un salaire du bord du gouffre » (Saturn in Taurus), « l'étendue du filet » (Jupiter in Gemini), « le coup de pistolet du starter » (Jupiter in Aries), « ceux qui ont le double des clés » (Saturn in Cancer).
2. « en exil » against « en détriment » for the traditional term. The core batch uses « exil » too, so a change would be made for the whole French site.
3. « l'endroit où » is now the repeated phrase for the opening Jupiter definition in six files, mirroring the English "where". A native editor may prefer a few variants.
4. The generic masculine in « celui de la personne », « celui ou celle qui » (Jupiter in Libra) and « l'étudiant » style forms, and the use of « on » for the neutral subject.
5. « Comment ça se manifeste » as a section heading: it is spoken register for a calm editorial voice. « Comment cela se manifeste » or « Comment cette position se manifeste » are the alternatives, and the choice should be made once for the whole French site.

## Local verification

Run on the branch tip after the last content edit, rebased on `origin/main` at `a8b0845b`, Node 22 in a cloud container, 2026-12-14 (UTC):

| Command | Result |
|---|---|
| `npm ci` | passed (earlier in the session) |
| `npm run build` | passed (exit 0; daily and horoscope freshness, transit, events and people checks, budgets and JSON-LD gates all pass) |
| `npm run check` | passed (exit 0) |
| `npm test` | 12,311 passed, 7 failed in 2 files (`tests/returns-worked-examples.test.ts`, 6; `scripts/github-actions-trust-contract.test.mjs`, 1), 134 skipped |
| `node scripts/check-dist.mjs` | passed: 5,825 HTML files, 1,323 search entries, 9 feed items, registry intact |

The 7 failures are the same seven tests that batch 1's note records (ZOD-508), and none touches Learn content. The first six assert on git history: the container's clone is shallow (`git rev-parse --is-shallow-repository` prints `true`), so the preregistration commit is not in it ("the preregistration commit is in no range of this history"). The seventh finds an extra `pr/src/environ` file that the sandbox injects. I did not re-run them on a clean `origin/main` in this session; batch 1 did, with the same result, and the reason is in the environment. They should be green in CI's full clone, and CI is the gate.

The 36 files are `draft: true`, so none is routed or listed in the sitemap here, and the built site is the same as `main`'s.

## Going live

Not part of this change. After ZOD-506 (zodiacs-org/site#1444) is merged, or with this branch stacked on it, publishing the 36 pages is two edits:

1. Flip `draft: true` to `draft: false` in the 36 files (`sed -i 's/^draft: true$/draft: false/' src/content/learn-i18n/fr/placements/{venus,jupiter,saturn}-in-*.mdx`).
2. Add the 36 English paths (`/learn/placements/venus-in-aries/` …) under `"fr"` in `src/data/learn-translations.json`, which drives hreflang, the sitemap and the fallback exclusions.

Both steps change what is public, so they wait for Dias's yes.

# Italian core Learn articles: independent editorial review, 2026-12-14

Linear: ZOD-509. Branch: `claude/learn-it-core-1`.

Reviewer: an AI pass that did not write the drafts, reading every Italian article in full beside its English twin in `src/content/learn/`, as a demanding native Italian astrology editor would (`tu` register, natural phrasing, correct astrology terms). **Not a native human review.** The drafts come from `origin/drafts/learn-i18n-it` (PR #1175), which was left untouched; they had already had one AI revision pass (`drafts/learn-i18n/it/REVIEW.csv`), and README step 3 still asks for a native speaker before anything goes live.

Scope: 27 articles, about 21,000 Italian words, frontmatter included: 10 planets, 12 houses, 5 aspects. Placements, rising signs and the rest of the 147-article draft set are not part of this batch.

Verdict: **natively written and ready for a native read.** Register is `tu` throughout, terminology is correct (tema natale, ascendente, Medio Cielo, Fondo Cielo, discendente, casa, cuspide, domicilio, esaltazione, esilio, caduta, congiunzione, opposizione, quadratura, trigono, sestile, orbita, ritorno di Saturno, retrogradazione), jokes were re-found in Italian instead of translated ("Cento di questi giorni" for "Many happy returns", "ri-" for "re-" in the Mercury section, "farla franca", "tapis roulant"), and the structure, links and FAQ counts match the English twins. The edits below are the things a native editor would still have flagged.

## What was checked on all 27

| Check | Result |
|---|---|
| Em dash (U+2014) or en dash (U+2013) anywhere, frontmatter and body | none |
| Token, market, crypto, investment, guarantee or betting claims | none. See "Words that look like money language" below for the five places a plain word search lights up |
| Internal links | every link equals its English twin's link with `/it` in front; the 27 files carry the same set of targets as English. Checked by script, then by `scripts/check-dist.mjs` over the build |
| Title at most 60 characters, description at most 155, at least 3 FAQ entries (4 for planets) | all pass. `eleventh-house` is exactly 155 |
| Frontmatter keys | match the planet and house schema of `learnTopicsLocalized` (`kind`, `locale: it`, `planet`/`house`, `role`/`theme`, `faq`, dates). Aspect files carry `kind: aspect`, `aspect`, `angle`, `theme`, `locale: it`, matching the English aspect entries plus `locale` |
| Under-13, health and "no predictions" lines | kept. The sixth house still says it is not a diagnostic and that nothing in a chart replaces a doctor; second and eighth houses describe money as a theme, give no advice |
| Reading confidence labels | not applicable: these are explainers, not forecasts, and the English twins carry none |

## Edits made on top of the draft

Mechanical, across files:

- **Quotation marks**: straight `"…"` and `“…”` in 17 files became `«…»`, as the already published Italian rising-sign pages use. Escaped `\"…\"` inside YAML FAQ strings became `«…»`.
- **Apostrophes**: the three files that used the straight `'` (`jupiter`, `venus`, `conjunction`) now use `’` like the other 24.
- **`draft: true`** added to all 27 files. See "Release status".
- "luna piena" became "Luna piena" in `aspects/opposition` (three places), so the Moon phase is capitalised as in `planets/moon` and in the Spanish sheet's house rule.

Content:

| # | File | Draft text | Problem | Now |
|---|---|---|---|---|
| 1 | planets/sun, moon, venus, jupiter, saturn | "in posizione sfavorevole / in svantaggio / in difficoltà" | One vague word for two different dignities. The Italian tradition has two terms and the English "disadvantage" hides both | "in esilio" (detriment) and "in caduta" (fall), each on the right sign: Sole caduta in Bilancia, esilio in Acquario; Luna esilio in Capricorno, caduta in Scorpione; Venere esilio in Ariete e Scorpione, caduta in Vergine; Giove esilio nei Gemelli e nella Vergine, caduta nel Capricorno; Saturno esilio in Cancro e in Leone |
| 2 | planets/mercury (FAQ) | "è l'unico pianeta con due domicili nell'astrologia moderna" | **Factually wrong, inherited from the English.** Venere has two as well (Toro, Bilancia), and the Venus article in this same batch says so | "è, con Venere, uno dei due pianeti che anche nell'astrologia moderna hanno due domicili". The English source still says "the only planet"; see the English list below |
| 3 | planets/sun | "possono sentirsi falliti nell'ambito dell'altro" | "falliti" reads as bankrupt | "possono sentirsi un fallimento nel campo dell'altro" |
| 4 | planets/moon | "ha descritto la tua qualifica professionale" | "qualifica professionale" is a certificate, not a "job title" | "ha descritto il tuo ruolo in ufficio" |
| 5 | planets/venus | "ha una fama più pesante delle tre retrogradazioni annuali di routine di Mercurio" | "fama più pesante" is a calque; the sentence also ran long | "gode di una fama più imponente delle tre retrogradazioni annuali di routine di Mercurio" |
| 6 | planets/mars | "il rallentamento attorno può trattenere Marte" | "attorno" has nothing to attach to | "il rallentamento prima e dopo" |
| 7 | planets/mars | "cugino a basso rischio del celebre traguardo di Saturno" | "traguardo" means finish line; the English says "checkpoint" | "tappa" (also used for Saturn and Uranus, where the same word recurs) |
| 8 | planets/saturn | "scadenze, scheletri, regole" | "scheletri" evokes skeletons in the closet; the sense is the bone structure | "ossature" |
| 9 | planets/saturn | "Il traguardo famoso è il ritorno di Saturno" | same as 7 | "La tappa famosa" |
| 10 | planets/uranus (FAQ) | "il controllo di metà vita" | "controllo" is supervision | "la verifica di metà vita" |
| 11 | planets/neptune | "idealizzi, romanticizzi" | "romanticizzi" is a calque | "idealizzi, abbellisci" |
| 12 | planets/neptune | "diventa una perdita" (for "leak") | a "perdita" is a loss | "diventa una falla" |
| 13 | planets/pluto | "un voto a Praga non ha cambiato che cosa" | clipped; the object is missing | "non ha cambiato ciò che descriveva" |
| 14 | planets/pluto | "Plutone fu scoperto nel 1930 ... ha colto il segnale" | passato remoto next to passato prossimo, while Urano and Nettuno use "è stato" | "è stato scoperto" |
| 15 | houses/fourth-house | "La casa in sé descrive la casa" | "casa" is both the house and the home; the sentence cannot be read | "La quarta casa in sé descrive il focolare, la famiglia ..." |
| 16 | houses/fourth-house | "‘il cielo più basso’" (FAQ) | single curly quotes, the only ones in the batch | «il cielo più basso» |
| 17 | houses/fourth-house | "quelle che, con intenzione, non lo sono state" | stiff for "pointedly" | "di proposito" |
| 18 | houses/sixth-house | "talento naturale per la redazione, le agende" | "redazione" is the newsroom, not "editor" | "per la revisione dei testi, la pianificazione e la sistemazione dei processi altrui" |
| 19 | houses/sixth-house | "non è un permesso" | literal for "permission slip" | "non è un lasciapassare" |
| 20 | houses/seventh-house | "ospita i tuoi oppositori dichiarati" | "dichiarati" twice in two lines, and "oppositori" blurs into "opposizione" | "i tuoi avversari palesi" |
| 21 | houses/seventh-house | "Gli astrologi la chiamano proiezione" | "la" has no clear antecedent (the first draft's review had already flagged this on the opposition page) | "Gli astrologi chiamano proiezione questo meccanismo" |
| 22 | houses/eighth-house | "definisce il tuo approccio in questa casa" | "casa" three times in one line | "ne definisce l'approccio" |
| 23 | houses/tenth-house | "viene definito una persona intraprendente" | agreement: a sign cannot be "una persona" | "viene definito un tipo intraprendente" |
| 24 | houses/tenth-house | "ogni qualche anno" | calque of "every several years" | "ogni pochi anni" |
| 25 | houses/twelfth-house (title) | "Dodicesima casa: solitudine, il nascosto e l'autosabotaggio" | the only title of the 12 houses without its article | "La dodicesima casa: solitudine, nascosto e autosabotaggio" (57 characters) |
| 26 | houses/twelfth-house | "il segno che precede l'ascendente e finisce al confine di quel segno" | "l'ascendente" is a degree, the English says "rising sign"; "quel segno" is ambiguous | "il segno che precede il segno ascendente e finisce dove questo comincia" |
| 27 | aspects/sextile (FAQ) | "Un sestile così largo da non superare questa soglia" | reads as the opposite | "troppo largo per rientrare in questa soglia" |
| 28 | aspects/sextile | "Un trigono è un tapis roulant." | In Italian this is the gym treadmill, which goes nowhere. The English image is a moving walkway | "il tapis roulant di un aeroporto" |
| 29 | aspects/square | "insistono ad agire" | the first review already moved this one; "insistere nell'agire" is the idiom | "insistono nell'agire" |
| 30 | aspects/square | "trasformativa se la usi" | anglicism | "capace di cambiarti se la usi" |

## Article by article

All 27 were read in full against the English. Words are Italian / English.

| Article | Words | Verdict |
|---|---|---|
| planets/sun | 918 / 857 | Good. Dignity terms (1), "fallimento" (3). "Cento di questi giorni" is the right local joke |
| planets/moon | 878 / 802 | Good. (1), (4). "lunare / lunari" used correctly. Moon phase capitalised |
| planets/mercury | 889 / 829 | Good. Two-rulerships error fixed (2). The "ri-" passage is better than the English |
| planets/venus | 907 / 819 | Good. (1), (5), apostrophes |
| planets/mars | 867 / 784 | Good. (6), (7) |
| planets/jupiter | 923 / 812 | Good. (1), apostrophes, quotes. "finanziatore" and "prospetto" are the English investor and prospectus images; see below |
| planets/saturn | 734 / 654 | Good. (1), (8), (9) |
| planets/uranus | 879 / 798 | Good. (10). Already uses « » |
| planets/neptune | 900 / 781 | Good. (11), (12). "pianeta dell'invisibile, localizzato senza vederlo" is nice |
| planets/pluto | 931 / 836 | Good. (13), (14) |
| houses/first-house | 672 / 599 | Good. Needed only quote marks |
| houses/second-house | 793 / 703 | Good. Money is the topic, described not advised. Quote marks only |
| houses/third-house | 768 / 669 | Good. No change |
| houses/fourth-house | 804 / 719 | Good once the "casa"/"casa" sentence was fixed. (15), (16), (17) |
| houses/fifth-house | 774 / 692 | Good. No change. See "scommessa" below |
| houses/sixth-house | 778 / 665 | Good. (18), (19). Health disclaimer intact |
| houses/seventh-house | 730 / 681 | Good. (20), (21) |
| houses/eighth-house | 724 / 648 | Good. (22). "diagnosi a cui si è sopravvissuti" is a past-tense image, no prediction |
| houses/ninth-house | 738 / 657 | Good. No change |
| houses/tenth-house | 750 / 678 | Good. (23), (24) |
| houses/eleventh-house | 696 / 640 | Good. "Buon demone" is the correct traditional name. No change beyond quotes |
| houses/twelfth-house | 734 / 647 | Good. (25), (26) |
| aspects/conjunction | 678 / 644 | Good. Apostrophes only; the "Un'" line break the first review fixed is still fixed |
| aspects/opposition | 747 / 688 | Good. "Luna piena" capital. The earlier ambiguous "proiezione" line is clean here |
| aspects/sextile | 694 / 639 | Good. (27), (28) |
| aspects/square | 591 / 547 | Good. (29), (30) |
| aspects/trine | 689 / 636 | Good. No change |

## Words that look like money language

A plain word search finds these. None is a claim, a tip or an offer, and each mirrors a metaphor in the English twin, so they stay:

- `houses/fifth-house`: "una modesta scommessa di cinque euro" and "la scommessa da poco" (English: a modest five dollars, the low-stakes gamble). A description of play, not a bet or a pick. The dollars became euros.
- `planets/jupiter`: "finanziatore", "prospetto" (investor, prospectus), as a character sketch of Saturn against Jupiter. Italian avoids the word "investitore".
- `planets/saturn`, `uranus`, `neptune`, `pluto`, `venus`: "conto", "fattura", "revisione dei conti" as images for consequences. Nothing about money in the world.
- `houses/second-house` and `eighth-house`: "denaro", "risparmi", "debiti", "tasse". These are the topics of the houses, in plain words, with no advice. The house rules forbid market timing and investment calls, and neither page makes one.

If you want the strictest reading of the "no investment language" rule, the two places to soften are Jupiter's "finanziatore" and "prospetto". It would cost one sentence each and would change the English first.

## Things in the English source, left alone

These are the English twins' problems. The Italian is faithful to them, except where noted. They should be fixed at the source in a separate change:

1. **Mercury, "the only planet with two modern rulerships"**: wrong, Venus too. The Italian was corrected (edit 2); the English needs the same fix.
2. **Mercury, "your Mercury is always in your Sun sign or one of its neighbors"**: Mercury stays within 28 degrees of the Sun, and 28 degrees can reach a sign two away (Sun at 29° Aries, Mercury at 27° Gemini). Rare, but "always" is too strong. The Italian keeps the English claim. Venus' "within two signs" is correct.
3. **Capitalisation of the Moon phase**: English alternates "full moon" and "full Moon". The Italian uses "Luna piena" and "Luna nuova" throughout.

## Style notes for the native reader

- Sign names after "in" take no article in placements ("Giove in Toro") but some dignity lines say "nel Cancro", "nel Capricorno", "nei Pesci". Both are standard Italian. I did not force one style across the batch because it would touch 40 lines for no reader benefit; a native editor may want to.
- "Casa" is both house and home. Where the two meet (fourth house) the text now says "focolare" or "quarta casa" so the reader is never left guessing.
- Quote style is `« »`, apostrophe `’`, and numbers use the Italian decimal comma ("27,3 giorni", "29,4 anni").
- No sentence in the batch asks the reader to buy, sell, bet, subscribe or install anything. Children appear only as the fifth house's topic, and nothing is framed as romance or attraction about anyone under 18.

## Release status

- The files sit in `src/content/learn-i18n/it/{planets,houses,aspects}/` and are loaded by the content config (planets and houses: `learnTopicsLocalized`; aspects: **not yet in the glob**).
- **Every file has `draft: true`.** Reasons: no Italian Learn route exists on `origin/main` (ZOD-506 wires them on `claude/learn-i18n-routes-pt-fr-it`); no native speaker has read the batch; and the Spanish routes throw at build time when a published file is missing from `src/data/learn-translations.json`; an Italian route stacked from ZOD-506 will most likely do the same, so a published Italian file without its listing could break the stack.
- **To release**, after a native read and once stacked on ZOD-506: remove `draft: true` from the files that passed, list their paths under `it` in `src/data/learn-translations.json`, and bump `updated` (the files still carry the draft's `published` and `updated` of 2026-11-15). The aspects also need a schema entry for the `it` aspect files in `src/content.config.ts` and a route; the files already match the English aspect frontmatter plus `locale: it`.
- Nothing here is routed, listed in the sitemap, linked from hreflang or shown to a reader.

## An idea for later

Offer one native-speaker proofread as a short checklist per article rather than a full read: the 30 edits above show where the AI pass still slips (idiom, agreement, calques on metaphors), so a reader can go straight to metaphors and money images. A 10-minute pass on the two metaphor-heavy planets (Giove, Venere) and the sixth house would catch most of what is left.

# Learn pt placements, batch 1: AI editorial review, 2026-12-14

Linear: ZOD-520. Source: `drafts/learn-i18n/pt/placements/` on `drafts/learn-i18n-pt` (PR #1176, ZOD-273), Sun, Moon, Mercury and Mars in the twelve signs (48 articles). Landed in `src/content/learn-i18n/pt/placements/` with `draft: true` on every file, so `main` builds without them until this stacks on ZOD-506 (#1444), which wires the pt Learn routes.

Reviewer: AI passes that did not write the copy, each reading all 12 files of one planet in full beside the English twin in `src/content/learn/placements/`, editing in place. A second pass read the whole diff and re-ran the checks. This is not a native human review. Target register: pt-BR, `você`.

## Result

| Planet | Clean | Light edits | Substantive |
|---|---|---|---|
| Sun | 0 | 12 | 0 |
| Moon | 3 (aries, capricorn, aquarius) | 9 | 0 |
| Mercury | 0 | 11 | 1 (libra) |
| Mars | 0 | 11 | 1 (libra) |
| **Total** | **3** | **43** | **2** |

45 of 48 files changed. The drafts were already good pt-BR with no dropped paragraphs, lost links or lost FAQ entries. The edits are small: calques, ambiguous words, a few wrong words, finance-register vocabulary, straight quotes, and descriptions that dropped a clause of the English.

## Mechanical checks (all 48 files)

- Em and en dashes: 0 (checked on code points, not with a locale-dependent grep).
- False friends `mercado`, `lastro`, `juros`, `taxa de câmbio`, `aposta`, `garantia`: 0. Also none of `garantir`, `apostar`.
- `draft: true` present on all 48. Frontmatter keys, `published` and `updated` untouched.
- Title at most 60 characters, description at most 155 (two Mars files sit exactly at 155).
- Same number of `##` headings, FAQ entries (4) and internal links (4 per file, 192 across the batch) as the English twin.
- Every link target starts with `/pt/`. The planet links go to `/pt/learn/planets/{sun,moon,mercury,mars}/`, which exist only once ZOD-506 lands (see below). Sign guides, `/pt/birth-chart/`, `/pt/compatibility/`, `/pt/moon-sign/` and `/pt/mercury-retrograde/` already exist on `main`.
- No straight quotes or apostrophes left in the body or frontmatter.

## What the review changed, in groups

- Finance and legal register for neutral English: `imposto`, `taxa`, `aquisição`, `reajuste`, `balanço`, `avalistas`, `aval`, `gasta/compra`, `negociável`, `economia`. Rewritten to neutral words.
- `humor` for English "mood" (reads as comedy in pt-BR): now `clima emocional`, `mau humor`, or `humores` where the plural is natural.
- Calques: `O outro trabalho` to `A outra tarefa` (5 Mercury files), `sinal máximo`, `chamado a`, `leitura dinâmica`, `semáforo` to `sinal` in directions.
- Wrong or ambiguous words: `duplicidade` (deceit) to `dualidade` (Gemini), `misterioso` to `sigiloso` (Scorpio), `torcer` to `esperar` (hope), `quinta` (Thursday) to `quinta semana`, `casa` (house) to `endereço`, `receita` to `receita médica`.
- `exílio (ou detrimento)` cut back to `detrimento` where the English says only "detriment" (Mars in Taurus and Libra).
- Gendered `amiga` for English "friend" changed to `amigo` (Mercury in Libra).
- Straight quotes to curly, `N por cento` to `N%`, missing articles in descriptions (`o Sol em X`).

## Flags for Dias (nothing here was changed, because each is a claim, a wording decision, or a route)

1. **English claim, internally inconsistent: how often the birth date alone fixes the Moon sign.** Moon in Aries, Leo, Libra, Scorpio and Pisces say roughly or about two birthdays in five land on a switch day. Sagittarius says roughly a third. Gemini says the date alone answers it for about two birthdays in three. Capricorn says the date is enough in just over half. Taurus, Cancer, Virgo and Aquarius word it loosely ("most birthdays", "usually"). The Moon changes sign about every 2.5 days, so about two in five is the figure that follows from that. The Portuguese follows each English twin exactly. Fix the English first and the Portuguese twins follow. This is claim wording, so it needs Dias's yes.
2. **Northern-hemisphere seasons and months read inverted for Brazilian readers.** Sun in Aries (March equinox, "daylight starts winning"), Cancer (June solstice, longest day), Leo ("northern summer"), Capricorn (December solstice, longest night), and a few Mars examples ("last spring", "since March"). Kept as the English has them. Options: leave, or add "no hemisfério norte" in both languages. Claim wording, needs Dias's yes.
3. **Planet link targets differ from the English.** English links the first mention of each planet to `/learn/glossary/#sun` and so on. The Portuguese drafts link to `/pt/learn/planets/sun/`, because there is no pt glossary. That target comes from ZOD-506 (#1444), so those links (one or two per file, 48 files) are dead until it is stacked and the files are published. Intentional; confirm.
4. **Terminology choices that are the owner's.** `posicionamento` for "placement" throughout (the pt guides have no precedent; `posição` is the alternative). `empata` (Moon in Pisces). `negociação` and `negociador` kept in Mars/Mercury where the English means negotiation literally (they will still trip a naive finance-word scan). `dinheiro` kept in Sun in Taurus and Scorpio. Mars in Sagittarius: `renegociados` is now `remarcados` and `negociáveis` is `discutíveis`; revert if preferred.
5. **Untranslated cultural examples.** US-centric references ("taco place" rendered as "taqueria" in Mercury in Leo, "Texas" in Mercury in Pisces) and the 5 lb to "dois quilos" conversion in Mars in Taurus were kept, since replacing them would invent content. A native editor would localize them.
6. **English twin, claim consistency.** Mars FAQ calls Taurus and Libra "detriment" and Cancer "fall", but says Gemini, Leo, Virgo and Pisces get "no special marks". That is the English's own claim, mirrored unchanged.

## Not verified here

No native human has read these. The pages cannot render until ZOD-506 is stacked, so the layout of FAQ and headings is verified by build and schema only, not by eye.

---

# Per-file notes

Each reviewer's notes follow, unedited except for removing any em or en dash.

All 12 translations were already close to the English twins in meaning and structure. Edits are mostly sharpening: dropped or bent meaning in descriptions, a few false friends or ambiguities, calques, straight quotes, and a handful of words that risk a finance reading.

### sun-in-aries
- Verdict: light edits
- Edits:
  - description: `um eu feito para começar coisas, por que pode se esconder ... e do que precisa.` → `um eu feito para começar, ... e o que o mantém vivo.` (EN says "what it needs to feel alive"; PT dropped it and broke the parallel; now 152 chars)
  - `O espelho é departamento do ascendente.` → `O espelho é da alçada do ascendente.` (calque of "department")
  - `aponta o que recarrega você` → `indica o que recarrega você` (apontar needs "para")
  - `a luz do dia passa a ganhar` → `passa a vencer a noite` (ambiguous "ganhar")
  - `é menos capricho do que manutenção` → `é menos capricho do que cuidado necessário` (EN "upkeep"; "manutenção" clashed with the drain "manutenção sem linha de chegada" a paragraph earlier)
  - `A versão não examinada` → `A versão que não se examina` (consistent with Capricórnio/Aquário)
  - `é um tipo próprio de ousadia` → `é uma forma própria de ousadia`
  - last sentence: `para vê-lo posicionado e conferir o que o resto do mapa entrega para esse motor conduzir` → `para ver onde ele está e conferir o que o resto do mapa dá a esse motor para movimentar` (stiff calque)
- Flags:
  - Northern-hemisphere framing, left as in EN: "o Sol do equinócio, empurrando o ano para a sua metade luminosa" (FAQ) and "Áries começa no equinócio de março, o momento em que a luz do dia passa a vencer a noite". For Brazil the March equinox starts autumn, so days are shortening. Equinox itself is neutral; the "light wins" claim is not.
  - English "frontier" rendered as "fronteira" ("este precisa de uma fronteira"); readable via the list that follows, but an owner may prefer "território novo".

### sun-in-taurus
- Verdict: light edits
- Edits:
  - description: `O que significa Sol em Touro` → `O que significa o Sol em Touro` (article consistency with the other 11)
  - `o que é bom e dura` → `o que é agradável e dura` (FAQ and body; EN "feels good and lasts", the sensory sense was lost)
  - `do jeito que sedimento vira pedra` → `do jeito que o sedimento vira pedra` (article)
  - `Uma pessoa nova recebe o ascendente na porta` → `Quem acaba de conhecer você recebe o ascendente na porta` (calque of "a new person")
  - `um faro, que não se aprende,` → `um faro que ninguém ensina` (EN "unteachable")
- Flags:
  - "dinheiro" in the last paragraph ("dinheiro, ofício, família, reputação") translates English "money"; kept, it is not market language.
  - EN *steadily* is rendered *com firmeza*; "firmeza" also carries "resolute" more than "gradual". Acceptable, owner may prefer *com constância*.

### sun-in-gemini
- Verdict: light edits
- Edits:
  - `uma duplicidade da mente, não do caráter` → `uma dualidade da mente, não do caráter` (meaning fix: "duplicidade" in pt means deceit, which is exactly the "duas caras" accusation the answer is rebutting)
  - straight quotes `"Não me sinto de Gêmeos"` → curly `“Não me sinto de Gêmeos”`
  - `a idade no documento importa cada vez menos do que` → `a idade no RG continua importando menos do que` (ungrammatical comparison; Brazilian "RG" for "license")
  - `uma identidade que encara aprender como o seu estado de repouso` → `que trata o aprendizado como seu estado de repouso`
  - `um campo que ele ainda não explorou` → `um campo em que ainda não passou os olhos` (EN "hasn't skimmed", echoes the "passando os olhos" earlier)
  - `sem discussões novas` → `sem debates novos` (EN "new arguments"; "discussões" can read as quarrels)
  - `Deixado no automático, um Sol em Gêmeos` → `Sem ser examinado, um Sol em Gêmeos` (EN "Left unexamined" was replaced by "on default")
  - `a suspeita íntima de ser uma fraude que vem junto` → `..., que costuma vir junto` (ambiguous relative clause)
- Flags: none. (The glossary link in the EN opening is `/learn/glossary/#sun`; PT target is `/pt/learn/planets/sun/` as instructed, left untouched.)

### sun-in-cancer
- Verdict: light edits
- Edits:
  - title `o cuidador no centro de tudo` → `o cuidador no centro` (added "de tudo" is not in EN "caretaker at the core")
  - `um eu que funciona pela guarda` → `por zelo`, and `Se essa guarda se volta para` → `Se esse zelo se volta para` (EN "custody"; "guarda" reads as police or legal custody)
  - `A escala é negociável.` → `O tamanho é flexível.` (avoid "negociável", finance-adjacent)
  - `as pessoas que valem a pena queriam` → `as pessoas que vale a pena manter queriam` (EN "worth keeping")
- Flags:
  - FAQ "quando o Sol está em Câncer": "o solstício de junho, o dia mais longo do ano no hemisfério norte, o que combina com um signo construído em torno de manter a luz acesa". EN says "in the north" explicitly so PT is faithful, but for Brazilian readers June is the shortest day. Owner may want a southern-hemisphere clause or to drop the clause in pt.
  - Description "por que parece mais discreta do que é" is looser than EN "reads quieter than it runs"; left, it is not wrong.

### sun-in-leo
- Verdict: light edits
- Edits:
  - description `o signo do próprio Sol` → `o signo que o próprio Sol rege` (EN "the sign the Sun itself rules"; PT was ambiguous)
  - heading `O que ser visto compensa` → `O que ser visto torna possível` (EN "pays for"; "compensa" read as "is worth it" or "makes up for")
  - straight quotes → `“olha o que a gente fez”`
  - `Ele aparece no bico quando` → `Ele aparece no emburramento quando` (EN "sulk"; "no bico" as a noun is odd, and "bico" means side job in the Câncer file)
- Flags:
  - FAQ "em pleno verão do hemisfério norte" is faithful to EN "northern summer"; in Brazil Leo season is mid-winter. Owner decision.
  - The text mentions "a décima casa" and "a quarta" as public/private stage; matches EN.

### sun-in-virgo
- Verdict: light edits
- Edits:
  - title `a identidade que se constrói sendo útil` → `identidade construída na utilidade` (gerund calque; EN "identity through usefulness"; 49 chars)
  - description `um eu que repara e conserta` → `um eu que percebe e conserta` ("repara" = notices or repairs, ambiguous)
  - body `a identidade situada no reparar, e no conserto silencioso` → `no perceber, e no conserto silencioso` (same ambiguity)
  - `aterrisse` → `aterrize` (preferred pt-BR spelling)
- Flags: none. "manutenção" in the last paragraph translates EN "upkeep"; fine here (not a drain sense).

### sun-in-libra
- Verdict: light edits
- Edits:
  - description: `O que significa Sol em Libra ... e do que esse posicionamento precisa.` → `O que significa o Sol em Libra ... e o que a mantém viva.` (EN "what this placement needs to feel alive"; PT clause was unparallel; now 142 chars)
- Flags:
  - "a negociação que deixa os dois lados de pé" kept: EN truly means negotiation in the diplomatic sense. The scanner for finance false friends will flag "negoci"; it is a legitimate hit.
  - "Os textos antigos tratam Libra como uma subida difícil para o Sol" (fall of the Sun): faithful to EN metaphor, not named as "queda". No change.

### sun-in-scorpio
- Verdict: light edits
- Edits:
  - description: `O que significa Sol em Escorpião ... e o que ele precisa para se sentir vivo.` → `O que significa o Sol em Escorpião ... e o que ela precisa para se sentir viva.` ("ele" had no clear antecedent; now 152 chars)
  - FAQ: `Quem tem Sol em Escorpião é misterioso?` / `Misterioso sugere esconder para levar vantagem` → `é sigiloso?` / `Sigiloso sugere esconder...` (EN "secretive" vs "private"; "misterioso" does not imply concealment for advantage, so the argument of the answer broke)
  - `A versão não examinada` → `A versão que não se examina`
  - `mágoas mantidas como paredes estruturais` → `rancores mantidos como paredes de sustentação` ("grudges" = rancores, not mágoas; "paredes de sustentação" is the Brazilian term)
- Flags:
  - "dinheiro" (last paragraph, "trabalho, casamento, dinheiro") translates EN "money" with the eighth house; kept.
  - "conversa de networking" keeps the English loanword; common in pt-BR but could be "conversa de corredor profissional".

### sun-in-sagittarius
- Verdict: light edits
- Edits:
  - title `mirando o horizonte` → `apontado para o horizonte` (EN "aimed at"; gerund changed voice; 44 chars)
  - description: added article ("o Sol em Sagitário") and `quando tem uma janela` → `quando vem com uma janela` (EN "comes with")
  - `Este Sol recarrega no horizonte:` → `Este Sol se recarrega com horizontes:` (literal "charges on horizon")
- Flags: none. EN "conversations that circle the same drain" (a pun) is rendered `andam em círculos`; the drain image is lost but "drena" is used one phrase earlier.

### sun-in-capricorn
- Verdict: light edits
- Edits:
  - description: `um eu construído com calma` → `um eu construído num prazo longo` (EN "built to a long schedule"; "com calma" changed the meaning), plus article ("o Sol em Capricórnio"); now 154 chars
  - `é, na maior parte, economia: esforço direcionado` → `economia de energia:` ("economia" alone reads as money)
  - straight quotes `"garra"` → `“garra”`
  - `administra a casa com padrão` → `administra a casa segundo um padrão` (calque of "to a standard")
- Flags:
  - FAQ "quando o Sol está em Capricórnio": "o solstício de dezembro, a noite mais longa do ano no hemisfério norte, depois da qual a luz começa a sua lenta subida de volta". Faithful to EN "in the north"; in Brazil December solstice is the longest day. Owner decision.
  - FAQ "alpinista social frio" renders EN "cold climber"; "social" adds the status-seeking sense, which is the standard pt-BR stereotype. Kept.
  - Description is 154, one character under the limit; avoid any further lengthening.

### sun-in-aquarius
- Verdict: light edits
- Edits:
  - description: added article ("o Sol em Aquário")
  - `a comunidade que funciona com algo mais justo do que carisma` → `que funciona à base de algo mais justo do que carisma` ("runs on")
  - straight quotes → curly around `“ineficiência”` and `“ocorrências de um padrão”`
- Flags:
  - FAQ "Sol em Aquário é um posicionamento difícil?": relies on the classical rulership (Aquarius opposite Leo); faithful to EN, no change. Could note that Aquarius is also traditionally ruled by Saturn (modern: Uranus), but that is the EN's framing.

### sun-in-pisces
- Verdict: light edits
- Edits:
  - `absorve climas emocionais` / `climas emocionais, atmosferas` / `Você absorve climas` → `humores` (EN "moods"; "clima" is kept only for EN "weather"); `os climas emprestados` → `os humores emprestados`
  - `As pessoas vivem isso como uma empatia desconcertante` → `percebem isso como` (EN "experience this as"; "vivem" suggested the person living it)
  - `A versão não examinada` → `A versão que não se examina`
  - `os cômodos dos fundos da casa 12` → `da décima segunda casa` (other files spell the ordinals out; EN "the twelfth house's")
- Flags:
  - FAQ "terminando no equinócio de março": neutral, no seasonal claim.
  - "marca registrada" for EN "signature move" is idiomatic pt-BR, kept.

## Sun summary

- Verdicts: 0 clean, 12 light edits, 0 substantive. No file had wrong facts, dropped paragraphs, lost links or lost FAQ entries. Link counts (4), headings (3) and FAQ entries (4) match EN in all twelve; every link target is `/pt/...`; `draft: true`, published and updated untouched (2026-11-15); titles 26 to 49 chars, descriptions 142 to 154.
- Recurring habits seen:
  - Descriptions sometimes dropped "to feel alive" or broke the parallel list (Áries, Libra, Escorpião, Capricórnio); the missing article "o Sol em X" in 6 descriptions.
  - Gerund or adverb calques in titles ("mirando", "sendo útil").
  - Ambiguous "uma pessoa nova", "guarda", "repara", "economia", "negociável": all fixed.
  - "não examinada" used inconsistently with "que não se examina"/"que não se questiona"; now "que não se examina" in Áries, Escorpião, Peixes, Capricórnio, Aquário (Sagitário keeps "que não se questiona").
  - Straight quotes in body text (Gêmeos, Leão, Capricórnio, Aquário); now curly.
- Recurring flags for the owner:
  1. Northern-hemisphere seasonal claims, left as in EN: Áries (equinox "light starts winning"; "metade luminosa do ano"), Câncer (June solstice longest day, "luz acesa"), Leão ("verão do hemisfério norte"), Capricórnio (December solstice longest night, "luz subindo de volta"). For Brazilian readers these are inverted.
  2. "dinheiro" (Touro, Escorpião) and "negociação" (Libra) are true to EN but trip a finance-word scan; kept deliberately.
  3. Sun-in-Libra "subida difícil" (fall) and Sun-in-Áries "melhores posições" (exaltation) avoid the technical terms queda/exaltação; EN does the same, so not changed.


### moon-in-aries
- Verdict: clean
- Edits: none. Read sentence by sentence against the English twin; meaning, terms and punctuation all hold.
- Flags: First body link is /pt/learn/planets/moon/ whereas the English first link is /learn/glossary/#moon (same pattern in all 12 files; targets left as instructed). FAQ 4 claims "two birthdays in five" land on a switch day (see Moon summary for the cross-file inconsistency in the English).

### moon-in-taurus
- Verdict: light edits
- Edits:
  - `mudanças de casa` → `mudanças de endereço` (FAQ 3; "casa" reads as an astrological house in this context, and "moves" means a change of address)
  - `Algumas rupturas são entregas:` → `Algumas rupturas chegam como uma entrega:` (calque of "disruptions are deliveries")
- Flags: "A tradição clássica coloca a Lua em Touro praticamente no topo da sua escala" faithfully renders the English (exaltation); the claim is correct but could name "exaltação" if the owner wants the technical term. Not changed.

### moon-in-gemini
- Verdict: light edits
- Edits:
  - `parecer leitura dinâmica` → `parecer ler na diagonal` (FAQ 2; "leitura dinâmica" is speed reading, "skimming" is "ler na diagonal")
  - `O amigo que recebe a ligação não está sendo chamado a dar soluções; está sendo chamado a segurar...` → `O que se pede ao amigo que atende a ligação não são soluções, e sim que segure...` (calque of "isn't being asked for"; "chamado" clashed with the phone call)
- Flags: FAQ 4 says the date alone settles it for "about two birthdays in three"; this contradicts the "two in five" figure in other files (see summary). "um estado pequeno" (a small state) reads fine but is a US image; Brazil has a few small states, harmless.

### moon-in-cancer
- Verdict: light edits
- Edits:
  - `em sinal máximo` → `com o sinal no máximo` (FAQ 1 and body; "full signal" calque)
  - `sente o padrão a que ela pertence, até a original` → `..., remontando à primeira` (unclear referent)
  - `sem teto` → `sem lar` ("homeless" in context; "sem teto" evokes people living on the street)
- Flags: FAQ 4 says the date settles the sign "about two times out of three"; with a sign change every 2.5 days it should be about three in five. English inconsistency, not changed.

### moon-in-leo
- Verdict: light edits
- Edits:
  - `Irradiar e torcer é uma estratégia` → `Irradiar e esperar é uma estratégia` ("hoping"; "torcer" means to root for)
- Flags: none beyond the cross-file two-in-five note.

### moon-in-virgo
- Verdict: light edits
- Edits:
  - `a receita renovada` → `a receita médica renovada` (FAQ 3; "receita" alone reads as a recipe)
- Flags: FAQ 4 "about two people in three" (see summary). "por quem ainda não perguntou" in the opening is valid ("perguntar por alguém") but slightly ambiguous; left.

### moon-in-libra
- Verdict: light edits
- Edits:
  - `contra um par que nem sabia` → `contra a outra pessoa, que nem sabia` ("par" is not a natural word for "partner" here)
- Flags: none.

### moon-in-scorpio
- Verdict: light edits
- Edits:
  - `se trocaria e a resposta` → `se trocaria de posicionamento e a resposta` (the verb had no object)
  - `d'água` → `d’água` (straight apostrophe to the curly one the English files use)
- Flags: The English says the old texts call this "the Moon's steepest ground" (Scorpio is the Moon's fall). Kept as is; the term "queda" is never used in either language, which is consistent.

### moon-in-sagittarius
- Verdict: light edits
- Edits:
  - `ganhou o único terreno que faltava no seu território` → `acrescentou o único terreno que faltava ao seu território` (English "has added"; also removes a "ganh-" word near the finance false-friend list)
- Flags: Descriptions and FAQ use "humor" both for mood and for comedy ("humores", "humor ajuda"); it works in context, no change.

### moon-in-capricorn
- Verdict: clean
- Edits: none.
- Flags: FAQ 4 says the date is enough "in just over half of birthdays", which contradicts the two-in-five figure used elsewhere (English inconsistency; see summary). "notoriamente melhor aos cinquenta do que aos quinze" mirrors "famously"; "notoriamente" is acceptable but "reconhecidamente" would be softer, left as is.

### moon-in-aquarius
- Verdict: clean
- Edits: none.
- Flags: FAQ 3 "mais frequência do que se costuma dizer" renders "more often than advertised"; fine, no change. Cross-file note on FAQ 4 ("two times in three").

### moon-in-pisces
- Verdict: light edits
- Edits:
  - `um romance pode derrubá-lo por um dia inteiro` → `uma ficção pode derrubá-lo por um dia inteiro` ("fiction"; "romance" in pt also means a love affair, and the later "a ficção" in the same file now matches)
- Flags: "empata" is used for "empath" (popular term in pt-BR). Owner may want to confirm it against the site's other pt pages.

## Moon summary
- Counts: clean 3 (aries, capricorn, aquarius), light edits 9, substantive edits 0.
- All 12 files were already in good pt-BR: você/seu throughout, "mapa astral", "signo lunar", "posicionamento" for "placement", curly quotes, zero dashes. Edits were only for small calques ("sinal máximo", "chamado a", "leitura dinâmica"), ambiguity ("casa", "receita", "romance", "par") and one wrong verb ("torcer" for "hope").
- Recurring flags:
  1. English twins disagree with each other on how often the birth date alone is enough (about two in five on a switch day for aries, leo, libra, scorpio and pisces; a third for sagittarius; two in three settled for gemini; just over half for capricorn; looser wording for the rest). With a sign change every ~2.5 days, about two in five fits. The Portuguese follows the English exactly; the English should be fixed first.
  2. The first body link in every file points to /pt/learn/planets/moon/ while the English uses /learn/glossary/#moon. Targets were not changed as instructed; confirm this is intentional (no pt glossary).
  3. "empata" and the repeated "posicionamento" are the site's chosen renderings; no objection, but they are owner-level terminology choices.
- No false-friend words from the finance list were found. The scanner substring "ganh" appears only as "ganham realidade" (gemini description) and "ganhando peso" (libra), both non-financial.


Overall: the translations were already strong and idiomatic. Edits are targeted: false friends with legal/finance flavor, a few calques, "certo" vs "ter certeza", gender assumptions, straight quotes, "por cento".

### mercury-in-aries
- Verdict: light edits
- Edits:
  - description "por que crescer está no segundo pensamento" → "e o segundo pensamento como ponto de crescimento" (clearer; kept ≤155)
  - "Junte-o com alguém" → "Una-o a alguém" (register)
  - "manual sem ler" → "manuais sem ler" (plural parallel to EN "manuals unread")
  - "terceira tentativa quebrada" → "terceira tentativa que deu errado" (calque of "broken attempt")
  - "esquerda no semáforo" → "vire à esquerda no sinal" (idiomatic pt-BR, curly quotes)
  - "mágoas montadas" → "rancores montados" (EN "grudges", not hurt feelings); "sinceramente" → "genuinamente"
  - "emoldurar a vitória" → "declarar vitória" (calque of "framing it")
  - "O outro trabalho" → "A outra tarefa" (calque)
- Flags:
  - "uma negociação completa" (FAQ 4) kept: English means negotiation in the plain sense. Contains "negoci", reported by the false-friend scan; not finance.
  - Body link target for Mercúrio is /pt/learn/planets/mercury/ in the first sentence, where English points to /learn/glossary/#mercury (instruction said targets are already correct; just noting the divergence, same in all 12 files).

### mercury-in-taurus
- Verdict: light edits
- Edits:
  - "Nada aqui é dito antes de estar certo" → "antes de haver certeza" (EN "sure", not "correct"); same fix in the last paragraph
  - FAQ 2 "silêncio de postura mais firme" → "silêncio com postura melhor" (meaning: "better posture")
  - FAQ 3 "estimativa sobre a qual dá para construir" → "estimativa em que dá para se apoiar"; "revisão de uma opinião" → "nova checagem de uma opinião" (re-check)
  - "testada em casa contra a experiência" → "testada em casa, diante da experiência" (calque)
  - missing comma after "depois de assentadas"; "cujo não" → "cujo “não”"
  - "A marca registrada é "pela minha experiência"" → "O que entrega é “na minha experiência”" (EN "the tell"; "marca registrada" reads as trademark; curly quotes)
- Flags: none.

### mercury-in-gemini
- Verdict: light edits
- Edits:
  - FAQ 3 "parceiro que adora finalizar" → "colaborador" (EN "collaborator"; "parceiro" reads romantic)
  - "todos ativos" → "todos em andamento" (also removes the scan hit on "ativo")
  - "explica para alguém em menos de uma hora" → "ao explicá-la a outra pessoa dentro de uma hora" (ambiguous "em menos de")
  - "A posição era parte do jogo" → "A posição só valia para o jogo" (EN "was for the game")
  - "80 por cento", "20 por cento" → "80%", "20%"
  - "saber as coisas custa" → "conhecê-las de verdade custa" (EN "knowing them")
- Flags: none.

### mercury-in-cancer
- Verdict: light edits
- Edits:
  - "pontuação é pesada como prova" → "como evidência" ("prova" also means exam in pt-BR, misleading)
  - "A conta a pagar" → "A conta" ("conta a pagar" is an accounting term)
  - "O outro trabalho" → "A outra tarefa"
  - straight quotes → curly (“tudo bem”, “você está com fome?”)
- Flags: description ends "e responder ao presente" while EN says "learning to answer the present tense"; "learning" dropped for length (152 chars, no room). Not changed.

### mercury-in-leo
- Verdict: light edits
- Edits:
  - FAQ 1 "merecer ser ouvida" → "valer a pena ser ouvida" (EN "worth hearing")
  - FAQ 4 "feitos para transmitir" → "feitos para o rádio e a TV" (EN "broadcast"; "transmitir" was ambiguous)
  - "O estilo de preparação é baseado na apresentação" → "Ele se prepara apresentando" (calque of "performance-based")
- Flags:
  - "vire onde ficava aquela taqueria boa": US/Mexican framing ("taco place"), may read oddly in Brazil. Kept to avoid inventing a different example.
  - "anunciadas em vez de sondadas" (EN "floated"): acceptable but "sondadas" is slightly off; no better single word without changing the sentence.

### mercury-in-virgo
- Verdict: light edits
- Edits:
  - "pôr as coisas para funcionar" → "pôr as coisas em uso" (EN "putting things to use")
  - "quase sempre" → "invariavelmente" (EN "reliably")
  - "90 por cento" → "90%"
  - straight quotes → curly around “Faltou uma vírgula” / “li cada palavra…”
- Flags: FAQ 2 says "mais honras" (EN "honors"): kept; the site might prefer "dignidades" as the technical term. Owner call.

### mercury-in-libra
- Verdict: substantive edits (several terms with finance/legal tone)
- Edits:
  - "os avalistas recrutados para cada escolha" → "as pessoas recrutadas para endossar cada escolha" ("avalista" is a finance false friend; EN "co-signers")
  - "cobra um imposto silencioso" → "cobra um preço silencioso" (EN "taxes")
  - "um balanço honesto dos dois" → "um resumo honesto dos dois" ("balanço" is accounting)
  - "contabiliza a justiça, não as vitórias" → "mantém o placar da justiça, não das vitórias"
  - "Essa é a amiga" → "Esse é o amigo" (EN "friend" is gender-neutral; consistent with the other files)
  - "51 por cento" → "51%" (twice); straight quotes → curly
- Flags: none.

### mercury-in-scorpio
- Verdict: light edits
- Edits:
  - description "no mapa" → "O que é … no mapa astral" (site term; stays ≤155)
  - "guarda o resto" → "protege o resto" (EN "guards")
  - "liberada em um cronograma" → "liberada conforme um cronograma"
  - "fato consumado" → "fato estabelecido" (EN "settled fact"; "fato consumado" means fait accompli)
  - "d'água" → "d’água" (curly apostrophe like EN)
- Flags:
  - "negociador" kept (EN "negotiator"; plain sense). Hit in the scan for "negoci".
  - FAQ 4 "o mapa da outra pessoa" mirrors EN "the other person's map" (mental map); could be misread as birth chart. Same ambiguity in EN.

### mercury-in-sagittarius
- Verdict: light edits
- Edits:
  - FAQ 2 "gasta-se precisão e compra-se perspectiva" → "abre-se mão de precisão e ganha-se perspectiva" (drops the spend/buy finance metaphor)
  - "dá aval a ela" → "a legitima" ("aval" is a loan guarantee; EN "licenses it")
  - FAQ 4 "o intercâmbio ensina mais do que o semestre" → "o semestre no exterior ensina mais do que o semestre letivo" (EN "the semester abroad … than the semester")
  - straight/escaped quotes → curly (“aproximadamente ou exatamente?”, “basicamente”, “mais ou menos”)
- Flags: none.

### mercury-in-capricorn
- Verdict: light edits
- Edits:
  - "custa pouco e rende por uma semana" → "vale por uma semana" ("rende" has a yield flavor; EN "carries")
  - "segundo semáforo" → "segundo sinal"
  - "O outro trabalho" → "A outra tarefa"
  - straight quotes → curly (“Deixa comigo”, “bom”)
- Flags: "mapa" in "dê a ela o mapa, a ementa, o padrão" means a roadmap, as in EN, and can be confused with birth chart. Unchanged.

### mercury-in-aquarius
- Verdict: light edits
- Edits:
  - description: "posições firmes contra a sala inteira" → "posições mantidas com calma contra a sala" (restores EN "calmly"); "O que significa" → "O que é" to stay ≤155 (149)
  - straight quotes → curly (“mas por quê?”, “você já contou isso três vezes…”)
- Flags: "timing desajeitado" (FAQ 3) kept; common loan word in pt-BR, though "momento" would be purer.

### mercury-in-pisces
- Verdict: light edits
- Edits:
  - title "pensar como o tempo que faz" → "pensar em clima" ("thinking in weather"; the old phrasing was stiff and could read as "time")
  - "Uma pausa, em vez de uma cobrança, rende a boa versão" → "em vez de uma cutucada, traz a boa versão" (EN "prompt"; "rende" yield flavor)
  - "o roteiro nunca previu" → "o esboço nunca previu" (EN "outline"; "roteiro" was also used for "itinerary")
  - "O que funciona, para alguns passageiros." → "E funciona, …" (fragment read oddly)
  - "o término vira tempo nublado" → "a separação vira tempo nublado" ("término" alone is ambiguous)
  - "O outro trabalho" → "A outra tarefa"; straight quotes → curly
- Flags: "volta do Texas com sotaque": US framing. Kept (changing the place would invent content). "falta de palavra" for "flakiness" kept.

## Mercury summary
- Verdicts: clean 0; light edits 11; substantive edits 1 (Libra).
- Recurring translation habits:
  - Calques of "the other work" ("O outro trabalho" → "A outra tarefa") in 5 files.
  - "certo" used where EN means "sure" (Taurus).
  - Finance/legal vocabulary from English metaphors ("avalista", "imposto", "balanço", "aval", "conta a pagar", "gasta/compra").
  - Straight quotes where EN uses curly; "N por cento" instead of "N%".
  - Gendered "amiga" for EN "friend".
  - "semáforo" instead of idiomatic "sinal" in directions.
- Recurring flags:
  - All 12 files link the first "Mercúrio" to /pt/learn/planets/mercury/, while EN links to /learn/glossary/#mercury (targets untouched as instructed).
  - "negociação"/"negociador" kept in Aries and Scorpio (EN means negotiation literally).
  - US-centric examples ("taqueria", "Texas") kept.
  - "posicionamento" is used throughout for "placement" (no site precedent in pt-guides.ts; consistent across the 12 files). Owner may prefer "posição".
  - Final checks: dashes 0, title ≤53, description ≤154, 3 headings and the same link and FAQ counts as EN in every file, `draft: true` and keys intact, frontmatter parses.


Scope: /home/user/site/src/content/learn-i18n/pt/placements/mars-in-{12 signs}.mdx, each read in full against its English twin. Frontmatter keys, `draft: true`, published/updated, link targets and heading/FAQ structure untouched.

### mars-in-aries
- Verdict: light edits
- Edits:
  - FAQ1 "jeito de brigar" → "jeito de lidar com o conflito" (EN "conflict style", "brigar" narrowed it)
  - FAQ1 "o sinal chega sem diluição" → "o sinal chega puro" (calque of "undiluted")
  - "a frequência sumida na quinta" → "na quinta semana" (meaning fix: "quinta" read as Thursday; EN "week five")
  - "atacado em intensidade máxima" → "com intensidade máxima" (preposition)
  - "o remetente sinceramente já esqueceu" → "já esqueceu de verdade" (adverb placement)
  - "abandonados nos sessenta por cento" → "em sessenta por cento" (calque)
- Flags: none. "W.O." for "loses by default" and "pelada"-type localisations are fine here.

### mars-in-taurus
- Verdict: light edits
- Edits:
  - FAQ2 "chamam isso de exílio (ou detrimento)" → "chamam isso de detrimento" (added term not in EN; site term is detrimento)
  - H2 "O temperamento de uma vez por década" → "O temperamento que explode uma vez por década" (natural phrasing)
  - "uma taxa de conclusão" → "um índice de conclusão" (avoid "taxa" finance false friend)
  - "sem convite à negociação e sem negociação possível" → "sem convite a discutir os termos e sem termos a discutir" (avoid negociação)
  - Love paragraph: "…um calor que não oscila, e combina melhor com pessoas…" → "…e um calor que não oscila, que combinam melhor com pessoas…" (broken subject/agreement)
  - Link text "Compare mapas" → "Compare os mapas" (article)
- Flags:
  - "cinco libras por mês" was already localised to "dois quilos a mais por mês" by the translator (5 lb is about 2.3 kg). Fine, but it is a unit conversion a human may want to confirm.
  - "quando virou só teimosia" renders EN "when it became just holding" slightly more interpretively; left because the next paragraph picks up "teimosia".

### mars-in-gemini
- Verdict: light edits
- Edits:
  - FAQ3 "não dá a ele nenhuma marca especial, nem boa nem ruim" → "não lhe dá nenhuma marca especial, para o bem ou para o mal" (register, flow)
  - "paga pela agilidade" → "paga pela sagacidade" (EN "wit", agilidade shifted the meaning)
- Flags: "marca especial" kept for EN "special marks" (dignities); a human may prefer "dignidade". "um terço deles eram" left (both agreements accepted).

### mars-in-cancer
- Verdict: light edits
- Edits:
  - FAQ1 "através do humor e do afastamento" → "através do mau humor e do afastamento" (meaning fix: "humor" reads as comedy in pt; EN "mood")
  - Last paragraph "leem o humor cedo" → "percebem o clima emocional cedo" (same false friend, EN "read moods")
  - "um negócio de família" → "uma empresa da família" (avoid negócio)
  - Straight/escaped quotes around "tô bem" → curly “tô bem” in FAQ and body (punctuation)
- Flags: "a resistência" for EN "resistance" (passive refusal) can read as "endurance" in pt; context ("nada recusado abertamente, nada de fato feito") disambiguates, so left. "tô bem" kept as natural spoken pt-BR.

### mars-in-leo
- Verdict: light edits
- Edits:
  - "mantém uma postura melhor" → "mantém uma execução melhor" (gym "form" is execução, not posture)
  - "a história corrigida … a original" → "o registro corrigido … a versão original" (EN "the record corrected")
  - "faz a conquista parecer uma escolha, e não uma aquisição" → "faz o cortejo parecer uma escolha, e não uma posse" (aquisição is corporate/finance register; EN "chosen rather than acquired")
  - Straight quotes → curly; "Compare mapas" → "Compare os mapas"
- Flags: none.

### mars-in-virgo
- Verdict: light edits
- Edits:
  - FAQ3 "astrólogos praticantes" → "astrólogos em atividade" (calque of "working astrologers")
  - Straight quotes → curly (“na verdade”, “estou com raiva disso”)
- Flags: "semana de descarga" (deload) is the right Brazilian gym term; kept. Description is exactly 155 characters (limit).

### mars-in-libra
- Verdict: substantive edits
- Edits:
  - FAQ2 "exílio, ou detrimento" → "detrimento" (term added that EN lacks)
  - FAQ2 "negociação" → "habilidade de chegar a acordos"; growth paragraph "negociações vencidas que outros temperamentos teriam transformado em guerra" → "acordos fechados onde outros temperamentos teriam transformado a conversa em guerra" (avoid negociação/finance register)
  - FAQ4 "oferecem a decisão sobre a qual este Marte tanto delibera" → "oferecem a determinação…" (EN "decisiveness", not "a decision")
  - "paga um imposto de deliberação" → "paga o preço da deliberação" (imposto is finance register)
  - "Ele acumula." → "Ele monta o caso." (EN "It builds", ties to title "builds a case")
  - Straight/escaped quotes → curly in FAQ and body (three quotes); "Compare mapas" → "Compare os mapas"
- Flags:
  - "primavera passada" and "desde março" are northern-hemisphere seasons/months; harmless but read oddly in Brazil.
  - Title "monta um processo" leans on the legal sense (lawsuit), consistent with the "temperamento processual" heading; "fiador" (for "co-signer") is a finance word but is a literal match to the English.
  - Description is exactly 155 characters (limit).

### mars-in-scorpio
- Verdict: light edits
- Edits:
  - "uma confidência traída" → "uma confidência violada" (EN "broken confidence"; "traída" duplicated "traição" in the same parenthesis)
  - Title "linha d'água" → "linha d’água" (curly apostrophe); straight quotes → curly
- Flags: "relações casuais" for EN "casual arrangements" is slightly broader; left. "wanted completely" → "desejadas por inteiro" is as intimate as the English.

### mars-in-sagittarius
- Verdict: light edits
- Edits:
  - "O ritmo entrega:" → "O ritmo denuncia:" (EN "gives it away"; "entrega" is ambiguous)
  - "Os prazos caem num galope" → "Os prazos são vencidos num galope" (EN "fall to"; "caem" misleads)
  - "os meios, negociáveis" → "os meios, discutíveis" and "são renegociados" → "são remarcados" (avoid negociar family; EN meant interpersonal negotiation of deadlines, not money, so a human may prefer to restore "renegociados")
  - Straight quotes → curly (“quer saber?”)
- Flags: "pelada" for "pickup games" localises to football; acceptable but narrower than EN. "na quinta" (Thursday) is correct here.

### mars-in-capricorn
- Verdict: light edits
- Edits:
  - FAQ3 "um reajuste silencioso" → "uma recalibragem silenciosa" (reajuste reads as price/salary adjustment; EN "recalibration")
  - "Compare mapas" → "Compare os mapas"
- Flags: none. "uma conquista que cumpre o que promete" (EN "pursuit") is idiomatic for romantic pursuit, kept.

### mars-in-aquarius
- Verdict: light edits
- Edits:
  - Description "as saídas repentinas típicas da posição" → "típicas do posicionamento" (consistent term; length 154)
  - FAQ1 "Marte é a energia de ação e o estilo de conflito" → "Marte é impulso e estilo de conflito" (consistent with the site's "impulso" for "drive")
  - "reformuladas como política" → "reformuladas como questão de regras" (EN "policy"; "política" reads as politics)
  - Straight quotes → curly (“isso doeu”); "Compare mapas" → "Compare os mapas"
- Flags: none.

### mars-in-pisces
- Verdict: light edits
- Edits:
  - H2 "Raiva debaixo d'água" → "d’água" (curly apostrophe)
  - "quando está tocado" → "quando está comovido" (EN "when moved"; "tocado" is ambiguous/slangy)
- Flags: "trabalho de cuidado" (care work) is accurate but reads academic; left.

## Mars summary
- Verdicts: 1 substantive (libra), 11 light edits (aries, taurus, gemini, cancer, leo, virgo, scorpio, sagittarius, capricorn, aquarius, pisces), 0 clean. The translations were already solid; no meaning was dropped or invented.
- Recurring habits: "humor" for "mood" (comedy false friend); finance-register words for neutral English (negociação, imposto, taxa, aquisição, reajuste); straight quotes left in body/FAQ instead of curly; "Compare mapas" without the article; "exílio (ou detrimento)" added where EN says only "detriment" (taurus, libra); calques of "working astrologers", "gives it away", "fall to".
- Recurring flags: northern-hemisphere seasons/months in a few EN examples; unit conversion (lb to kg) in taurus; the English FAQ for libra, taurus and cancer calls Mars in Taurus/Libra "detriment" and Cancer "fall" (correct) but Gemini/Leo/Virgo/Pisces "no special marks", which is the English's own claim and was mirrored unchanged. Link text for "[Mars](/learn/glossary/#mars)" points to /pt/learn/planets/mars/ in pt (target unchanged, as instructed).
- Final checks on all 12: dashes 0, finance false friends 0, title <= 60 (max 51), description <= 155 (max 155), 3 H2 each as in EN, 4 links each (all /pt/), 4 FAQ each, draft: true kept.


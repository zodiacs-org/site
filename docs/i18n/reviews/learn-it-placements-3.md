# Italian Learn placements, batch 3: editorial review, 2026-12-14

Job: ZOD-531. Reviewer: an AI pass reading as a demanding native Italian editor
(tu register), done in three parallel reads (one per planet) and one lead pass
over all 36 files. It did not write the drafts. This is not a native speaker's
read; a native review is still owed.

## What was read

Thirty-six placement articles (Uranus, Neptune and Pluto, each in the twelve
signs), each read in full (frontmatter, FAQ and body) next to its English twin
in `src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/it/placements/` on `drafts/learn-i18n-it` (PR #1175), copied
with `git show`; that branch was fetched, not changed. The first commit holds
the 36 files byte for byte as drafted, with one line added to each:
`draft: true`. The second commit is the editorial pass. These are the final 36
Italian placements named in the ticket.

Where the files live: the content collection that holds translated placements
is `src/content/learn-i18n/it/placements/` (see `learnTopicsLocalized` in
`src/content.config.ts`), not `src/content/learn/it/placements/`. The English
twins are in `src/content/learn/placements/`. No other file changed: not
`src/data/learn-translations.json`, no route and no config. All 36 stay
`draft: true`, so nothing is published and `main` builds as before; the Italian
placement route arrives with ZOD-506 (#1444).

## Changes made by the lead pass, across all files

- One word for one idea: the Uranus and Neptune reads used "coorte" (39 times)
  where the Pluto read used "generazione". "Coorte" is a sociologist's word and
  a calque of "cohort". Every occurrence became "generazione" (two sentences
  reworded to avoid a doubled word: Neptune in Aquarius, "quella che si chiama
  Generazione Z", and the Uranus in Cancer description). The tables below were
  written before this step and still quote "coorte" in the text-as-drafted and
  change columns of the Uranus and Neptune rows.
- "Firma" for the English "signature" (an astrological imprint, not a signed
  name) became "impronta" in 9 files. The byline in Pluto in Sagittarius
  ("la firma sul giornale") stays "firma", which is the right word there.
- One planet link per article, as in batch 1: the planet link in the opening
  paragraph was removed in 34 files and the one in "Come si manifesta" kept
  (Uranus in Scorpio and Uranus in Virgo already had one).
- Uranus in Virgo linked "posizione" to `/learn/glossary/#placement`, an English
  page with no Italian twin. The link was removed; the word stays.
- Uranus in Aries: the English "door was load-bearing" mixes a door with a
  wall. The Italian says "se la parete fosse portante", which keeps the joke.
- Italian typography: English curly double quotes (7 files) became « »; every
  apostrophe is the typographic ’. No em or en dash anywhere in the 36 files.
- Titles are at most 60 characters and descriptions at most 155 (counted in
  characters). Frontmatter keys, `published` and `updated` are as drafted.

## Where the review can be wrong

Not caught by this read: regional idiom a native editor would change, and how
the tu register lands with Italian readers. The Pluto in Gemini page has three
FAQs, like the English (the schema asks for at least three), so it was not
padded to four.

## Uranus (Urano): each change

Text as drafted, the problem and the change.

| file | text as drafted | problem | change |
|---|---|---|---|
| uranus-in-aries | «definire vistoso questo abbinamento, perché ... amano entrambi la velocità» | calque of "loud" and "favor"; stiff «il modo in cui si comporta davvero» | «giudicare rumoroso questo abbinamento, perché ... favoriscono entrambi la velocità ... come si comporta nei fatti» |
| uranus-in-aries | «il sapore della ribellione del gruppo» | calque "flavor"; «gruppo» for cohort | «la forma di ribellione propria della coorte» |
| uranus-in-aries | «un gruppo rapido a cominciare, rapido ad abbandonare» | «gruppo» instead of coorte | «una coorte svelta a cominciare, svelta ad abbandonare» |
| uranus-in-aries | «La lite con il permesso» / «sceglie una lite» / «un gruppo con Urano in Ariete aggira» | calque "quarrel/argument" (lite) | «La disputa con il permesso» / «sceglie una disputa» / «una coorte con Urano in Ariete aggira» |
| uranus-in-aries | «competenze imparate da soli, titoli autoattribuiti» | stiff | «competenze da autodidatti, titoli che ci si assegna da sé» |
| uranus-in-aries | «Il conto va nella stessa direzione del dono» | literal calque | «Il conto arriva dalla stessa parte del dono» |
| uranus-in-aries | «quale reparto della tua vita» | calque "department" | «quale area della tua vita» |
| uranus-in-aries | intro and Nel tuo tema line wrapping | uneven wrapping in rewritten paragraphs | rewrapped |
| uranus-in-taurus | «Urano si rifiuta» (FAQ 3) | missing object; «con cui valutarlo»; «in modo scomodo ma duraturo» attached to the wrong noun | «Urano rifiuta» / «su cui basare un punteggio» / «una stabilità scomoda, ma duratura» |
| uranus-in-taurus | «Come si legge Urano in Toro nel tema di un bambino?» | question form differs from the other files and the English "How do I read" | «Come leggo Urano in Toro nel tema di un bambino?» |
| uranus-in-taurus | «con quanta forza si fa sentire» | vague subject | «con quanta forza risuona il tema» |
| uranus-in-taurus | “sicuro” and the bare word abbastanza | curly quotes; unclear word | «sicuro», «abbastanza» |
| uranus-in-taurus | «L’attrito è insito nella posizione ... dosare i tempi ... È uno dei rari segni di Urano che portano a termine» | English says "the rare Uranus sign" (one), not "one of the rare"; stiff «scompiglio ... porta» | «L’attrito fa parte del disegno ... sconvolgimento ... È il raro segno di Urano che porta a termine ciò che sradica» |
| uranus-in-taurus | «Chi è più grande ha incontrato questi anni» | "older" ambiguous (size vs age) | «Chi è nato prima ha vissuto questi anni come un transito»; houses now «un Urano in seconda casa ... uno in quarta casa» |
| uranus-in-gemini | «lo scossone passi attraverso» (FAQ 3) | register, "disruption" | «la rottura attraversi» |
| uranus-in-gemini | «quale ambito della vita si carica di elettricità statica» | "static" calqued as electricity, wrong sense (interference) | «quale ambito della vita ne sente il disturbo»; question now «Il mio Urano natale è in un altro segno» |
| uranus-in-gemini | «nei temi natali di adesso ... oggi va in giro in passeggino» | stiff / colloquial mismatch | «proprio ora nei nuovi temi natali ... è ancora in passeggino» |
| uranus-in-gemini | «ancora col pannolino è, onestamente, andare a intuito» | calque "honest guesswork" | «ancora in pannolini è, a essere onesti, tirare a indovinare» |
| uranus-in-gemini | last paragraph (brief flagged it as mangled) | checked: the draft I received already read correctly (ends «...quale stanza sta attraversando il clima di adesso»); no repair needed | none |
| uranus-in-cancer | «chi la porta oggi appartiene alle generazioni più anziane, per lo più ai temi dei nonni» (FAQ 2) | illogical: carriers cannot belong to charts; next-era clause with «vede» | «chi la porta nel tema appartiene oggi alle generazioni più anziane, per lo più è nei temi dei nonni»; «La prossima era comincia con» |
| uranus-in-cancer | «in senso letterale»; «ed è a questo che serve un tema completo» | stiff | «alla lettera»; «e un tema completo serve proprio a questo» |
| uranus-in-cancer | «il sapore condiviso della ribellione di una coorte» | calque "flavor" | «la forma di ribellione che una coorte ha in comune» |
| uranus-in-cancer | «un talento nel trasformare estranei in parenti che le generazioni ... invidiano» | relative clause attaches to the wrong noun | «un talento per trasformare gli estranei in parenti, che le generazioni più stabili invidiano in silenzio» |
| uranus-in-cancer | «il segno appartiene all’epoca»; «la casa di un’intera generazione è diventato una pianta particolare»; «suona il tema» | era/epoca mix; clumsy | «all’era»; «il rinnovamento domestico ... una pianta precisa»; «risuona il tema» |
| uranus-in-leo | «ancora più netto» repeated after «ancora di più» | repetition | «lo rendono più netto» |
| uranus-in-leo | «Oggi la porta la coorte di metà secolo» | stiff | «Oggi a portarla è la coorte di metà secolo» |
| uranus-in-leo | «un’allergia di una vita alla frase “stai al tuo posto”» | clumsy; curly quotes | «un’allergia che dura una vita alla frase «stai al tuo posto»» |
| uranus-in-leo | «finché la prossima era non si aprirà tra il 2039 e il 2040» | word order | «finché non si aprirà la prossima era, tra il 2039 e il 2040» (same dates) |
| uranus-in-virgo | «giudicano accettabili» (FAQ 1) | English "good enough"; «La generazione condivide il segno» | «considerano abbastanza buoni così»; «La coorte condivide il segno» |
| uranus-in-virgo | «rispetto al lettore medio» | stiff comparison | «di quella del lettore medio» |
| uranus-in-virgo | «verso l’esterno ... verso l’interno ... irrequietezza su salute e abitudini» | stiff prepositions | «all’esterno ... all’interno ... non manca la versione interiore ... irrequietezza per la salute e le abitudini» |
| uranus-in-virgo | «la giornata di lavoro stessa» | word order | «la stessa giornata di lavoro» |
| uranus-in-virgo | “si è sempre fatto così” | curly quotes | «si è sempre fatto così» |
| uranus-in-libra | «sposta l’arredamento» | "rearranges furniture" calqued | «è il mobilio della Bilancia, e Urano sposta i mobili» |
| uranus-in-libra | «Fissa il taglio comune della ribellione» | calque of "shared angle" | «Fissa la prospettiva comune da cui una generazione si ribella ... la rendono propria» |
| uranus-in-libra | «epoche», «La prossima epoca», «l’epoca del 2052» | era/epoca mix; «a metà 2059» | «ere», «La prossima era», «l’era del 2052», «a metà del 2059»; description «dove cadono le sue ere nei dati calcolati qui» (English: where eras fall in the computed record) |
| uranus-in-libra | “equo” | curly quotes | «equo» |
| uranus-in-scorpio | «insiste a dire» | wrong preposition | «insiste nel dire» |
| uranus-in-scorpio | «concluso quel novembre» | ambiguous | «concluso nel novembre di quell’anno» (1981, as English "that November") |
| uranus-in-scorpio | «non trasale» (doesn’t flinch) | wrong sense (startle) | «non arretra» |
| uranus-in-scorpio | «passa invece al vaglio il possesso» | clumsy | «mette invece sotto verifica il possesso» |
| uranus-in-scorpio | «Urano forma una generazione» / «il progetto ... è la rivelazione» / «dal verbale messi agli atti» | "breeds", "disclosure" calqued as rivelazione (which is later used for "revelation"); missing comma | «genera» / «la divulgazione» / «dal verbale, messi agli atti» |
| uranus-in-scorpio | «che cosa fa il resto del tema di tutta questa luce» | garbled | «che cosa ne fa il resto del tema, di tutta questa luce» |
| uranus-in-sagittarius | «sapore comune della ribellione di un’epoca» | calque "flavor"; "epoca" for generation | «la forma comune della ribellione di una generazione, resa personale solo da casa e aspetti» |
| uranus-in-sagittarius | «sotto di lui oggi è tra la fine dei trent’anni e i quarant’anni» | awkward personification of the planet | «nata con quel passaggio è oggi tra la fine dei trent’anni e i quaranta» |
| uranus-in-sagittarius | «L’unione segna»; «Il prossimo ciclo»; «da novembre 1981 a febbraio 1988»; «da conteggiare» | term mix (abbinamento, era), stiff | «L’abbinamento segna»; «La prossima era comincia nel 2065»; «dal novembre 1981 al febbraio 1988»; «su cui basare un punteggio» |
| uranus-in-sagittarius | description «la sfida alle credenze ereditate» | "argument" calqued as sfida | «lo scontro con le credenze ereditate ... la rendono personale» (155 limit respected, now 149) |
| uranus-in-sagittarius | “credenze”, “perché ci abbiamo sempre creduto”; «nel tuo tema natale» (FAQ 4) | curly quotes; repetition of natale | «credenze», «perché ci abbiamo sempre creduto»; «nel tuo tema» |
| uranus-in-capricorn | «la lite con le istituzioni» (description) | calque "quarrel" | «il contrasto con le istituzioni ... la casa personalizza il tratto generazionale» (153 chars) |
| uranus-in-capricorn | «la generazione lo condivide» (FAQ 1); «un ultimo transito» (FAQ 2) | cohort vs generation; transito reserved for transit | «la coorte lo condivide»; «un ultimo passaggio» |
| uranus-in-capricorn | «quale struttura viene ristrutturata» | tautology | «quale struttura viene rifatta» |
| uranus-in-capricorn | «primo passaggio a febbraio 1988» | preposition; term | «primo ingresso nel febbraio 1988» |
| uranus-in-capricorn | «una generazione di nascita»; «lo Stato» for government; «Questa generazione sa parlare» | "birth cohort", "government", "cohort" calqued loosely | «una coorte di nascita»; «il governo»; «Questa coorte sa parlare» |
| uranus-in-aquarius | «come leggerla nel tuo tema» (description) | pronoun ambiguous | «come leggere la posizione» |
| uranus-in-aquarius | «La prossima fase»; «governatore tradizionale»; «ultimo transito»; FAQ 4 question «nel mio tema» | term mix; wrong term for ruler; transito misuse; English "personally" | «La prossima era»; «reggente tradizionale»; «ultimo passaggio»; «a livello personale» |
| uranus-in-aquarius | «la teoria della ribellione condivisa da una coorte»; «la parrocchia»; «disinvoltura da domicilio» | stiff; "congregation" narrowed to Catholic parish; "home-sign fluency" misread | «la teoria di ribellione comune a una coorte»; «la comunità religiosa»; «questa scioltezza di chi gioca in casa» |
| uranus-in-pisces | «La prossima epoca»; «L’epoca è andata»; «intera generazione» (FAQ 1) | era/epoca mix; cohort | «La prossima era»; «L’era è andata»; «intera coorte» |
| uranus-in-pisces | «come la nebbia si prende una costa» | clumsy | «come fa la nebbia con una costa» |
| uranus-in-pisces | «Lì Urano cresce una generazione»; «Il segnale è» | transitive "cresce" calque of "raises"; "tell" | «Lì Urano alleva una coorte»; «Il segnale rivelatore è» |
| uranus-in-pisces | «tra generi» | ambiguous with gender | «tra i generi artistici» (clarification of English "genres") |
| uranus-in-pisces | «smette ... di concordare sul fatto che il muro ci sia» | stiff | «questa coorte smette semplicemente di essere d’accordo che il muro esista» |
| all 12 files | typography | curly “ ” in Taurus, Leo, Virgo, Libra, Sagittarius (x3), pairs converted: taurus 1, leo 1, virgo 1, libra 1, sagittarius 2 | converted to « »; apostrophes already typographic; checker reports zero dashes, zero straight quotes |

### English source problems: Uranus (Urano)

- uranus-in-aries: body says «The most recent era ran from 2011 to 2018» while description and last section say 2011 to 2019 (and the FAQ gives final pass March 2019). The Italian keeps both faithfully.
- uranus-in-aries: «without checking whether the door was load-bearing» mixes the door with a wall metaphor; Italian kept literal («se la porta fosse portante»).
- uranus-in-scorpio: «the finances and failures other cohorts kept off the record put onto it» is garbled (a verb or «on the record» is missing). Italian smoothed to «messi agli atti».
- uranus-in-sagittarius: «first toe across in February 1981, final pass ending that December» leaves «that December» ambiguous (it means 1988); Italian keeps the dates as written.
- uranus-in-cancer: last paragraph «you’re likely of the mid-century cohort yourself, reading a parent’s or grandparent’s chart, or preparing for a child born after 2033» is loosely parallel; Italian follows it.
- uranus-in-cancer and uranus-in-leo both call their cohorts «mid-century» (born 1949 to 1955 and 1956 to 1961); Leo's is arguably «late 1950s».
- First link of every English body uses /learn/glossary/#uranus while the Italian drafts link /it/learn/planets/uranus/ (kept as drafted). Virgo links «placement» and Scorpio links «retrograde» to the English-locale glossary or /it/retrogrades/ as the drafts did; left unchanged, lead may want to confirm these Italian URLs exist.

### Facts and dignities checked: Uranus (Urano)

- aries: first crossing May 2010, settled March 2011, to May 2018, final pass March 2019, next era 2094; body 2011 to 2018, born 2011 to 2019; no classical dignities. Matches English.
- taurus: first crossing May 2018, settled March 2019, final exit April 2026; cohort from 2018 births; houses 2 and 4; no classical dignities. Matches English.
- gemini: first crossing July 2025, settled April 2026, until August 2032, final retrograde pass May 2033; previous era 1942 to 1948 (first crossing August 1941, final pass June 1949), more than seventy-five years; about seven years. Matches English.
- cancer: previous era 1949 to 1955 (first crossing August 1948, final pass June 1956); next first crossing August 2032, settled May 2033, to 2039, last pass early 2040; houses 4 and 11; after 2033. Matches English.
- leo: previous era 1956 to 1961 (first crossing August 1955, final pass August 1962); next first crossing August 2039, settled May 2040, to late 2045, final pass 2046; houses 5 and 10. Matches English.
- virgo: previous era 1962 to 1968 (first crossing November 1961, last brief pass mid 1969); next first crossing October 2045, settled July 2046, to December 2051, final pass September 2052; houses 6, 3, 12. Matches English.
- libra: 1969 to 1974 (first crossing September 1968, final retrograde pass September 1975), born late 1968 to 1975; next first crossing December 2051, settled September 2052, to November 2058, final pass mid 2059; houses 7, 11, 4. Matches English.
- scorpio: first crossing November 1974, summer 1975 back in Libra, sign from September 1975 to February 1981, final retrograde pass ended November 1981; next first crossing November 2058, settled August 2059, to 2065; houses 8, 2, 10. Matches English.
- sagittarius: first crossing February 1981, settled November 1981 to February 1988, final pass May to December 1988; next era 2065; Uranus opposition around 42; houses 9, 3; no classical dignities, luck is Jupiter's. Matches English.
- capricorn: first crossing February to May 1988, settled December 1988 to April 1995, final pass June 1995 to January 1996; next era 2072; houses 10, 4, 6. Matches English.
- aquarius: first crossing April to June 1995, settled January 1996 to March 2003, final pass September to December 2003; next era 2079; not a classical dignity; modern home sign (rendered «domicilio»), Saturn traditional «reggente»; houses 11, 5, 7. Matches English.
- pisces: first crossing March to September 2003, settled December 2003 to May 2010, final pass August 2010 to March 2011; next era 2087; houses 12, 6, 10. Matches English.

## Neptune (Nettuno): each change

Text as drafted, the problem and the change.

| file | text as drafted | problem | change |
|---|---|---|---|
| aries | «un idealismo con del fegato» / «il fegato» (x3) | calque of "nerve", register too colloquial, clashes with "coraggio" | «un idealismo con del coraggio»; «l’audacia» in body (x2) |
| aries | «una sfumatura dell’immaginario collettivo» | calque of "flavor" | «una tonalità dell’immaginario collettivo» |
| aries | «Sul versante del dono c’è ... Sul versante della nebbia c’è lo scambiare» | stiff structure | «Il lato del dono è ... Il lato della nebbia è scambiare l’agitazione per una direzione» |
| aries | «un’intera leva idealizzerà, dissolverà e sognerà» / «la leva dei Pesci appena precedente» | third word for cohort ("leva"); "dream in" lost | «un’intera generazione idealizzerà, che cosa dissolverà e in che cosa sognerà»; «la generazione dei Pesci che l’ha preceduta» |
| aries | «tacitamente, sono tenuti a dare» | unclear, loses "assumed to owe" | «in silenzio, si presume debbano agli altri» |
| aries | «il che fa di questo il Nettuno ... Gli ideali si stanno insediando» | calque | «è il Nettuno dentro cui ci troviamo tutti adesso. Gli ideali si stanno fissando in tempo reale» |
| aries | «Che cosa idealizzerà ... Guarda la pubblicità» | "romanticize" rendered as idealize; imperative | «Che cosa romanticizzerà ...»; «Osserva la pubblicità» |
| aries | «Se il tuo anno di nascita è il 2025 o successivo ... gli aspetti al Sole ... i contatti» | clumsy, "contacts" vs aspects | «Se sei nato dal 2025 in poi, o se leggi il tema di una persona nata da allora»; «aspetti con il Sole, la Luna o Mercurio»; «la casa e gli aspetti» |
| aries | FAQ «i suoi aspetti ai pianeti personali»; «ora resta fino a» | wrong preposition; flat | «aspetti con i pianeti personali»; «ora ci resta fino a» |
| taurus | «Nettuno sfuma; il Toro trattiene.» | "blurs; holds" imprecise, clashes with sfocatura | «Nettuno sfoca; il Toro tiene.» |
| taurus | «le provviste» / «fa sogni tattili» | calque of "provision" / "dreams in textures" | «il sostentamento» / «sogna in consistenze» |
| taurus | «Nessuno che probabilmente incontrerai ce l’ha nel tema natale» | garbled syntax | «Nessuna delle persone che probabilmente incontrerai ha questa posizione nel tema natale» |
| taurus | «sta oltre la portata ... di ritorno in Ariete» | stiff | «è fuori dalla portata ...»; «un inverno trascorso di nuovo in Ariete» |
| taurus | «il “semplice”» (curly quotes) | house rule | «il «semplice»» (1 pair fixed) |
| taurus | «la corrente sotterranea» (x2); FAQ «aspetti ai pianeti personali»; «la singola persona lo vive»; «chiunque di cui tu conosca» | term unification; preposition; stiffness | «la corrente di fondo»; «aspetti con i pianeti personali»; «come lo vive una singola persona»; «di cui tu abbia i dati di nascita» |
| gemini | FAQ «La prossima volta: un primo passaggio» / «intervalli calcolati» | calque of "Next:"; third term for windows | «Il prossimo periodo: un primo passaggio»; «finestre calcolate» |
| gemini | FAQ «pianeti interni» | ambiguous (Mercury/Venus only) for "inner planets" | «pianeti personali» |
| gemini | «idealizza, dissolve e sogna» | "dream in" lost | «che cosa idealizza, che cosa dissolve e in che cosa sogna» |
| gemini | «la voce di corridoio» | calque of "rumor" | «la diceria» |
| gemini | «È la firma delle epoche»; «una firma generazionale» | calque of "signature" | «È l’impronta delle epoche»; «un’impronta generazionale» |
| gemini | «da maggio 2052 al 2065»; «dati di nascita sopravvissuti da quell’epoca» | clumsy | «da maggio 2052 fino al 2065»; «di chiunque in quell’epoca abbia lasciato dati di nascita giunti fino a noi» |
| cancer | FAQ «La prossima volta: Nettuno entra»; «primo attraversamento»; «ritorni finali protratti» | calque; term unification | «Il prossimo passaggio: Nettuno entra»; «primo ingresso»; «gli ultimi ritorni fino a maggio 1916» |
| cancer | «l’umore di un’epoca»; «come umore di fondo» | calque of "mood" | «il clima di un’epoca»; «come stato d’animo di fondo» |
| cancer | «Nettuno entrerà di nuovo in Cancro il 3 luglio 2065» | loses "next" | «La prossima volta Nettuno entrerà in Cancro il 3 luglio 2065» |
| cancer | «è un lavoro di montaggio ... il desiderio è vero ... memoria e speranza ... piangerlo» | "editing" as film editing; "wish" as hope; "mourn" for a shelter | «è un lavoro di ritocco»; «la nostalgia è vera ... tra memoria e desiderio»; «verso l’esterno ... invece di rimpiangerlo» |
| cancer | link split over two lines «[Calcola un tema\nnatale]» | awkward wrapping | rewrapped paragraph, link on one line |
| leo | «dopo i primi attraversamenti» | term unification (ingresso) | «dopo i primi ingressi» |
| leo | «Leggilo negli antenati» | wrong gender (la posizione) | «Leggila negli antenati» |
| leo | FAQ «la posizione vive nei temi storici, la generazione i cui ritratti ...» | loose apposition | «vive nei temi storici: è la generazione i cui ritratti sono appesi più in fondo al corridoio» |
| leo | «Le epoche con questa firma» | calque of "signature" | «con questa impronta» |
| virgo | FAQ «La prossima volta: un primo passaggio»; «L’epoca precedente andò»; «(fu scoperto ... )» | calque; passato remoto out of register with the set | «Il prossimo periodo: ...»; «è andata»; «è stato scoperto» |
| virgo | «passa i suoi anni in Vergine nel segno che legge le etichette» | stiff, ambiguous | «in Vergine, il segno che legge le etichette» |
| virgo | «Le generazioni con questa firma» | calque | «con questa impronta» |
| libra | «Leggerlo nel tema di una persona anziana» | wrong referent (placement is feminine) | «Leggerla nel tema ...» |
| libra | paragraph «Una generazione che lo porta sogna in due ...» | awkward line wrap only | rewrapped, wording unchanged |
| scorpio | title and FAQ4 and last section «il lato profondo» | calque of "deep end" | title «le acque profonde del sogno» (49 chars); «colloca le acque profonde» (x2) |
| scorpio | FAQ4 «la risacca dell’epoca è stata un clima occasionale» | "undertow" and "weather" mistranslated | «la corrente di fondo dell’epoca è stata una perturbazione passeggera» |
| scorpio | «gli aspetti al Sole o alla Luna» (x2) | preposition | «gli aspetti con il Sole o la Luna» |
| scorpio | «Le generazioni con questa firma»; «a quella particolare tavola» | calque; heavy | «con questa impronta»; «a quella tavola» |
| sagittarius | «Ciò che questa generazione circonda di romanticismo» | calque of "romanticizes" | «Ciò che questa generazione romanticizza» |
| sagittarius | «Se lo hai, la casa dice» | wrong referent | «Se ce l’hai nel tema, la casa dice» |
| sagittarius | «Gli aspetti al Sole, alla Luna o a Mercurio»; «Le generazioni con questa firma» | preposition; calque | «aspetti con il Sole, la Luna o Mercurio»; «con questa impronta» |
| capricorn | «un segnale generazionale»; «la tensione che firma quest’epoca» | calque of "marker" / "signature" | «un indicatore generazionale»; «la tensione tipica di quest’epoca» |
| capricorn | «Gli aspetti al Sole o a Saturno» | preposition | «aspetti con il Sole o con Saturno» |
| aquarius | «è la firma di un’epoca» | calque of "signature" | «è l’impronta di un’epoca» |
| pisces | «L’astrologia moderna gli assegna i Pesci (prima il segno era governato da Giove ...)» | dignity term not rendered the site's way | «gli assegna i Pesci come domicilio (Giove li governava per primo, e l’attribuzione più antica conta ancora)» |
| pisces | FAQ «furono redatte»; heading «La nebbia di casa»; «aspetti al Sole o alla Luna» | register; "at home" read as Cancer's home; preposition | «sono state redatte»; «La nebbia a casa propria»; «aspetti con il Sole o la Luna» |
| typography | curly quotes in taurus only; no dashes, no straight apostrophes, no straight double quotes anywhere else | house rules | taurus 1 pair «semplice»; all other files already clean (0 changes) |

### English source problems: Neptune (Nettuno)

- sagittarius: description says "The era closed in early 1984", but the FAQ and body have a farewell pass from June to November 1984. Kept faithful ("si è chiusa a inizio 1984").
- libra: body says the era "ran from 1943 to the end of 1955" and the FAQ says "From 1943 to 1955", while the same texts give a final retrograde pass ending October 1956 (consistent with scorpio, which starts first crossings in December 1955). Not an error, only two ways of counting; Italian mirrors both.
- virgo and pisces: English says "detriment" in the Virgo FAQ and "rulership" in Pisces; Italian uses «esilio» and «domicilio» as the site's terms.
- capricorn: FAQ says the window "overlaps most of what demographers call millennials" while the cohort 1984 to early 1998 only covers the younger part of the usual 1981 to 1996 range; claim left as in the English.
- gemini: heading "The glamour and the static" but the body speaks only of "fog"; the static image is not carried by the text. Italian keeps «le interferenze».
- cancer: "even an approximate time places the sign and usually the house" (the sign never needs a time; only the house does). Italian faithful.
- leo: body says the era is "from the following summer until 2092" vs FAQ "until September 2092"; consistent in substance.

### Facts and dignities checked: Neptune (Nettuno)

- aries: 30 March 2025 entry; 22 Oct 2025 to 26 Jan 2026 in Pisces; settled 26 Jan 2026; to May 2038; last pass Oct 2038 to Mar 2039; born 2025 to 2038; houses 3 and 10; about 14 years. Match the English. No dignities named.
- taurus: 22 May 2038; Aries Oct 2038 to Mar 2039; to July 2051; final stay Oct 2051 to May 2052; previous era before 1900; 2038 cohort; great-great-grandparent = trisavolo. Match.
- gemini: first pass July to Oct 2051; settled 12 May 2052 to July 2065; final return Jan to May 2066; previous era last pass ended May 1902, start before 1900; 2051 cohort; great-grandparent = bisnonno. Match.
- cancer: 3 July 2065; Gemini Jan to May 2066; to Sept 2078; final pass Jan to July 2079; previous era 1902 to 1914, first crossing mid 1901, returns into May 1916; houses 4 and 10; Moon aspects. Match.
- leo: 1 Sept 2078; Cancer Jan to July 2079; to Sept 2092; last pass March to July 2093; previous era 1916 to 1928, first crossings late 1914, final pass ending July 1929; late 1920s births "quasi cent’anni" (late nineties); houses 5, 9, 10. Match.
- virgo: first pass Sept 2092 to Mar 2093; settled 5 July 2093, beyond 2100 (site window end); previous era 1929 to 1942, first crossing Sept 1928, final pass ending Aug 1943; houses 6 and 12; Neptune has no classical dignities in any sign, Virgo is not its «esilio» in a traditional sense. Match.
- libra: 1943 to 1955; first crossing Oct 1942; settled Aug 1943; final retrograde pass ending Oct 1956; no return before 2100; about 165 years to lap the zodiac; houses 7 and 10. Match.
- scorpio: 1957 to 1970; first crossings from Dec 1955; settled Aug 1957 to Jan 1970; final retrograde pass ending Nov 1970; no return before 2100; houses 8 and 4. Match.
- sagittarius: first pass Jan to May 1970; settled Nov 1970; left 19 Jan 1984; farewell pass June to Nov 1984; born Nov 1970 to Jan 1984; early forties to mid fifties (kept as «dai primi quaranta ... alla metà dei cinquanta» in sense); houses 9, 6, 4. Match.
- capricorn: from 19 Jan 1984; Sagittarius June to Nov 1984; to 29 Jan 1998; brief return Aug to Nov 1998; cohort 1984 to early 1998; houses 10 and 4. Match.
- aquarius: 29 Jan 1998; Capricorn Aug to Nov 1998; to 4 Apr 2011; final return Aug 2011 to 3 Feb 2012; cohort 1998 to early 2012; houses 11 and 7. Match.
- pisces: 4 Apr 2011 to Aug 2011; settled 3 Feb 2012 to 30 Mar 2025; final return 22 Oct 2025 to 26 Jan 2026; cohort 2012 to 2025; houses 12 and 2; modern rulership rendered «domicilio», Jupiter's older claim kept, Neptune has no classical dignities, «Nettuno allo stato puro» not «in esaltazione». Match.

## Pluto (Plutone): each change

Text as drafted, the problem and the change.

| file | text as drafted | problem | change |
|---|---|---|---|
| pluto-in-aries | «i bambini che nasceranno fra due generazioni, e nessuno in mezzo» | stiff, definite article not in English | «bambini che nasceranno fra due generazioni, e nessuno nel mezzo» |
| pluto-in-aries | «che cosa un io ha il permesso di volere» | calque of "a self" | «che cosa a una persona è permesso volere ad alta voce» |
| pluto-in-aries | «Il prossimo transito è lungo» | transito used for a whole crossing | «L’attraversamento in arrivo è lungo» |
| pluto-in-aries | «Le epoche con Plutone qui» | vague | «Le epoche con Plutone in questo segno» |
| pluto-in-aries | «invece che come se fossero moderne» (FAQ) | clumsy, agreement with temi | «invece di leggerli come se fossero moderni» |
| pluto-in-aries | «posizione di un pianeta lento» | wrong term for "outer placement" | «posizione di un pianeta esterno» |
| pluto-in-taurus | «il transito prosegue oltre la fine del secolo» (FAQ) | transito for crossing | «l’attraversamento prosegue» |
| pluto-in-taurus | «all’estremo dell’intervallo del pianeta» | unclear "range" | «all’estremo più lento della gamma del pianeta» |
| pluto-in-taurus | «il portafoglio più pesante» | calque of "portfolio", financial register | «il compito più pesante» |
| pluto-in-taurus | «Il transito precedente si è chiuso» | transito for crossing | «L’attraversamento precedente si è chiuso» |
| pluto-in-taurus | «Le epoche con Plutone qui» | vague | «Le epoche con Plutone in questo segno» |
| pluto-in-taurus | «quanto forte risuona il tema» | calque | «con quanta forza si fa sentire il tema» |
| pluto-in-taurus | «aspetti ai tuoi pianeti personali» | wrong preposition | «aspetti con i tuoi pianeti personali» |
| pluto-in-taurus | «archivialo alla voce storia e pazienza» | odd idiom | «archivialo sotto storia e pazienza» |
| pluto-in-gemini | «Il transito era cominciato… prima dell’intervallo che questo sito calcola» (FAQ) | transito, vague "range" | «L’attraversamento era cominciato… prima del periodo che questo sito calcola» |
| pluto-in-gemini | «I più giovani sono nati nella primavera del 1914» (FAQ) | missing subject noun | «I portatori più giovani sono nati…» |
| pluto-in-gemini | «ai temi storici e familiari» | stiff | «ai temi storici e di famiglia» |
| pluto-in-gemini | «Il compito di questa generazione stava nel territorio» | calque of "assignment sat in" | «Il compito assegnato a questa generazione cadeva nel territorio» |
| pluto-in-gemini | «nato dentro quelle due finestre di ritorno» | calque | «nato in quelle due finestre di ritorno» |
| pluto-in-gemini | «(fili, codici, giornali, slogan)» | "wires" as fili is wrong sense | «(cavi, codici, giornali, slogan)» |
| pluto-in-cancer | «la generazione astrologica… coorte astrologica… ai bordi» (FAQ) | coorte mixed with generazione; "bordi" | «la generazione astrologica è più netta ai confini» |
| pluto-in-cancer | «Plutone in Cancro conta ancora?» | calque of "still relevant" | «Plutone in Cancro è ancora attuale?» |
| pluto-in-cancer | «nella storia familiare» (FAQ) | stiff | «nelle storie di famiglia» |
| pluto-in-cancer | «a guardare la casa diventare la cosa per cui la storia combatteva» | clumsy | «a vedere la casa diventare ciò che la storia si è contesa» |
| pluto-in-cancer | «l’estremo più ampio dell’intervallo di Plutone» | unclear | «la parte larga dell’intervallo di Plutone» |
| pluto-in-cancer | «Per tutti gli altri appartiene a genitori, nonni» | grammar slip | «Per tutti gli altri riguarda genitori, nonni» |
| pluto-in-cancer | «L’ora di nascita restringe il campo alla casa… quanto lo si sia vissuto» | vague pronoun | «L’ora di nascita indica la casa, e gli aspetti dicono quanto la questione sia stata vissuta in prima persona» |
| pluto-in-leo | «Chi è nato dentro queste finestre lo ha nel tema» (FAQ) | calque | «Chi è nato in queste finestre ce l’ha nel tema» |
| pluto-in-leo | «maturare in sicurezza creativa» (FAQ) | "creative confidence" mistranslated | «maturare in fiducia creativa» |
| pluto-in-leo | «dentro un tema» (FAQ) | calque | «in un tema» |
| pluto-in-leo | «Il difetto noto… i riflettori che non si lasciano andare» | awkward | «Il difetto più noto… i riflettori che non mollano» |
| pluto-in-leo | «spendere con intenzione» | calque | «spendere di proposito» |
| pluto-in-leo | «in un materiale privato… una generazione così pubblica; Gli aspetti al Sole o alla Luna… a chi lo ha» | calque, preposition | «in questioni private… molto pubblica; Gli aspetti con il Sole o con la Luna… a chi lo porta» |
| pluto-in-leo | «prima di proiettare i titoli dei giornali sulla persona» | "projecting" not in English | «prima di leggere nella persona ciò che dicono i titoli dei giornali» |
| pluto-in-virgo | «prima di stabilizzarsi» (FAQ) | other files use stabilirsi | «prima di stabilirsi» |
| pluto-in-virgo | «a differenza di chi ne detiene il titolo» | stiff | «anziché chi ne detiene il titolo» |
| pluto-in-virgo | «Il punto debole è… la routine della salute» | failure mode rendered inconsistently; "regimen" | «Il rischio è… il regime di salute come secondo lavoro» |
| pluto-in-virgo | «senza riconoscimento» | "uncredited" | «mai firmato» |
| pluto-in-virgo | «di quali attrezzi dispone la generazione» | calque of "toolkit" | «quali strumenti ha la generazione» |
| pluto-in-virgo | «su un’orbita molto eccentrica» | rewrap, "lopsided" | «su un’orbita sbilanciata» |
| pluto-in-libra | «i primi nati millennial» (FAQ) | stiff | «i primi millennial» |
| pluto-in-libra | «coorte» (FAQ x2, body x3) | three words for one idea | «generazione» throughout |
| pluto-in-libra | «Come questo si traduce… è una questione che riguarda» (FAQ) | heavy | «Come si traduca per una singola persona lo dicono la casa e il resto del tema» |
| pluto-in-libra | «e la generazione, nata tra il 1971 e il 1984, porta» | repeated noun after coorte fix | «e chi è nato tra il 1971 e il 1984 porta» |
| pluto-in-libra | «Il fascicolo di questa generazione sta nel dominio della Bilancia» | calque of "file" | «Il dossier di questa generazione ricade nel territorio della Bilancia» |
| pluto-in-libra | «Il transito è iniziato» | transito | «L’attraversamento è iniziato» |
| pluto-in-libra | «la vita in comune» | "household" | «la vita domestica» |
| pluto-in-libra | «un soppesare che non finisce mai» | stiff | «un pesare e ripesare senza fine» |
| pluto-in-libra | «Gli aspetti al Sole, alla Luna o a Venere» | wrong preposition | «Gli aspetti con il Sole, con la Luna o con Venere» |
| pluto-in-libra | «se la tua nascita risale alla fine del 1983 o alla metà del 1984» | stiff | «se sei nato alla fine del 1983 o a metà del 1984» |
| pluto-in-scorpio | title «il pianeta nel suo domicilio» | "home ground" is not the dignity term; would read as a classical dignity | title «il pianeta sul proprio terreno» |
| pluto-in-scorpio | «entrambe le signorie restano in uso» (FAQ) | dignity term | «entrambi i domicili restano in uso» |
| pluto-in-scorpio | «Se la tua nascita cade tra… » | stiff | «Se sei nato tra la fine del 1983 e il 1995» |
| pluto-in-scorpio | «una traversata rapida… una cosa normale» | consistency, calque | «un attraversamento rapido… qualcosa di ordinario» |
| pluto-in-scorpio | «Una generazione che parla con disinvoltura di sé può scambiare la confidenza per intimità» | misses "fluent in disclosure" | «Una generazione abituata a rivelarsi può scambiare la rivelazione per intimità» |
| pluto-in-scorpio | «un ultimo passaggio concluso» | comma | «un ultimo passaggio, concluso» |
| pluto-in-sagittarius | «rapporto condiviso con il credere» (FAQ), «il credere, il significato» | calque of "belief" | «con le convinzioni, la verità e il senso»; «le convinzioni, il significato» |
| pluto-in-sagittarius | «un’intensità nei confronti del credere» (FAQ) | calque | «un’intensità nel rapporto con ciò in cui si crede» |
| pluto-in-sagittarius | «Il segno distintivo… la padronanza delle certezze altrui» | "fluency" | «Il tratto distintivo… la dimestichezza con le certezze altrui» |
| pluto-in-sagittarius | «un approccio alle idee da timbri sul passaporto» | stiff | «un modo di avvicinarsi alle idee da collezionista di timbri sul passaporto» |
| pluto-in-sagittarius | «I modi di fallire sono simmetrici» | calque of "failure modes" | «I rischi sono simmetrici» |
| pluto-in-sagittarius | «l’informazione personale» | calque | «le informazioni personali» |
| pluto-in-sagittarius | «in nona… in terza… il mondo più vicino di vicini, fratelli e chiacchiere» | missing «casa», clumsy | «in nona casa… in terza casa… il mondo vicino dei vicini di casa, dei fratelli e delle conversazioni quotidiane» |
| pluto-in-sagittarius | «aspetti ai tuoi pianeti personali»; «Nascita vicina ai confini» | preposition; telegraphic | «aspetti con i tuoi pianeti personali»; «Sei nato vicino ai confini» |
| pluto-in-capricorn | «coorte» (FAQ x2, body x1) | mixed terms | «generazione» |
| pluto-in-capricorn | «cadono su un confine» context «vicine al 2008 o al periodo tra il 2023 e il 2024» (FAQ) | awkward | «vicine al 2008, o tra il 2023 e il 2024» |
| pluto-in-capricorn | «Plutone lì lavora» | vague "there" | «Plutone in questo segno lavora» |
| pluto-in-capricorn | «Considera i tempi… I primi sono arrivati» | stiff, unclear subject | «Pensa ai tempi di questa generazione. I primi nati sono arrivati» |
| pluto-in-capricorn | «ha chiuso con due passaggi terminati il 19 novembre 2024» | clumsy | «ha concluso con due passaggi, finiti il 19 novembre 2024» |
| pluto-in-capricorn | «praticamente tutta la Generazione Alpha» | register | «più o meno tutta» |
| pluto-in-aquarius | «Ha fatto una prima incursione nel segno» (FAQ) | "previewed" rendered as raid | «Ha anticipato il segno» |
| pluto-in-aquarius | «lasciando a casa e aspetti» | missing articles | «lasciando alla casa e agli aspetti» |
| pluto-in-aquarius | «prima del transito continuo» | transito | «prima del periodo continuo» |
| pluto-in-aquarius | «chi conta come “noi”» | curly quotes | «chi conta come «noi»» |
| pluto-in-aquarius | «che cosa sostituisce la torre»; «diventa la cosa da controllare» | stiff | «che cosa prenda il posto della torre»; «diventa ciò che vale la pena controllare» |
| pluto-in-aquarius | «L’unica cosa che il segno indica è questa… la cosa da trasformare» | weak rendering of "What the sign commits to is only this" | «Tutto ciò che il segno permette di dire è questo… ciò che va trasformato» |
| pluto-in-aquarius | «A meno che la tua nascita non sia successiva a marzo 2023» | stiff | «A meno che tu non sia nato dopo marzo 2023» |
| pluto-in-aquarius | «il tuo per capire dove colpisce il transito» | calque of "target" | «il tuo per vedere dove arriva il transito» |
| pluto-in-pisces | «coorte» (FAQ x1, body x3) | mixed terms | «generazione» |
| pluto-in-pisces | «il passaggio precedente si è concluso» (FAQ) | consistency | «l’attraversamento precedente» |
| pluto-in-pisces | «il transito continuo» | transito | «il periodo continuo» |
| pluto-in-pisces | «quali cose immaginate… hanno il diritto di organizzare» | "get to" over-translated | «possono organizzare la vita reale» |
| pluto-in-pisces | «le ultime a essere rinnovate e le prime a essere sopraffatte» | repetitive | «le ultime a rinnovarsi e le prime a essere sopraffatte» |

Typography summary: all 12 files had straight quote 0, curly double 0 (except aquarius 2, now fixed), straight apostrophe 0, dashes 0. Titles all <= 54 characters, descriptions all <= 154.

### English source problems: Pluto (Plutone)

- pluto-in-gemini: only 3 FAQs in the English (and so in the Italian), while the house check expects 4; chk2.py flags "faq count !=4". Not changed, kept faithful.
- pluto-in-cancer: «Twenty-seven years separate first entry from last exit, the wide end of Pluto’s range.» 27 years is not the wide end (range is 12 to 31); the Taurus page calls about three decades the far end.
- pluto-in-cancer: «the family charts that explain the family» and «the household that raised the household» (FAQ) are circular phrasing; kept faithfully.
- pluto-in-taurus: «the heaviest portfolio» is financial-sounding wording on a consumer page; Italian uses «compito» instead.
- pluto-in-taurus: «a roughly three-decade… far end of the planet’s range» vs Aries «Three decades… against the twelve-year sprint»: consistent; but Taurus and Aries are described by "Nowhere does Pluto move more slowly" only for Taurus, while Aries is also about three decades (2068 to 2097). Mild overstatement.
- pluto-in-taurus: great-great-grandparents (English) kept as «trisavoli».
- pluto-in-aquarius / pluto-in-pisces: FAQ and body say Aquarius births run "from March 2023 through January 2044", while Pluto returned to Capricorn between June 2023 and January 2024; the body paragraphs and first FAQ give the correct windows. Not changed.
- pluto-in-sagittarius: English says nothing wrong; birth years 2008 and 2024 groups include minors but are phrased generally (no romance framing).

### Facts and dignities checked: Pluto (Plutone)

- aries: 17 June to 11 July 2066, April to September 2067, 23 February 2068, until June 2095, final passes March 2097, nineteenth century, 12 to 31 years: match English. No dignity statement.
- taurus: 9 June to 20 September 2095, April to November 2096, March 2097; 2095 and 2096 passes; second and eleventh house; Pluto has no classical dignities, modern rulership of Scorpio only (domicilio moderno), Taurus as detriment by symmetry = esilio: match English.
- gemini: 10 September 1912, October 1912 to July 1913, December 1913 to 26 May 1914, spring 1914 youngest, third and tenth house: match English.
- cancer: 10 September 1912, May 1914, October 1937, 14 June 1939, twenty-seven years, 1912 to 1939, fourth and seventh house: match English.
- leo: 7 October 1937, 14 June 1939, October 1956, January to August 1957, April to June 1958, fifth and twelfth house: match English.
- virgo: 20 October 1956, 10 June 1958, 5 October 1971, 17 April to 30 July 1972, sixteen years, sixth and third house: match English.
- libra: 5 October 1971, April 1972, 30 July 1972, 5 November 1983, 18 May to 28 August 1984, thirteen years, seventh and fourth house: match English.
- scorpio: 5 November 1983, May to August 1984, January 1995, April to November 1995, twelve years, tenth and fourth house; Mars classical ruler, Pluto modern, no classical dignities: match English.
- sagittarius: 17 January 1995, November 1995, January 2008, June to November 2008, thirteen years, ninth and third house: match English.
- capricorn: 26 January 2008, June to November 2008, March 2023, 19 November 2024, eighteen in 2026, sixteen years, tenth and second house: match English.
- aquarius: March to June 2023, January to September 2024, 19 November 2024, March 2043, 19 January 2044, under four years, eleventh and fifth house: match English.
- pisces: 9 March 2043, 1 September 2043, 19 January 2044, 17 June 2066, February 2068, seventeen years, twenty-two years, twelfth and third house: match English.

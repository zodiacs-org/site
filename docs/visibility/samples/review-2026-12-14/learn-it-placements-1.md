# Italian Learn placements, batch 1: editorial review, 2026-12-14

Job: ZOD-522. Reviewer: an AI pass reading as a demanding native Italian
editor (tu register). It did not write the drafts. This is not a native
speaker's read; a native review is still owed.

## What was read

Forty-eight placement articles (the Sun, the Moon, Mercury and Mars, each in
the twelve signs), each read in full (frontmatter, FAQ and body) next to its
English twin in `src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/it/placements/` on `drafts/learn-i18n-it` (PR #1175), copied
with `git show`; that branch was fetched, not checked out and not changed. The
first commit of this job holds the 48 files byte for byte as drafted, with one
line added to each: `draft: true`. The review commit shows every change.

`draft: true` stays on all 48 files on purpose. The Italian placement route
arrives with ZOD-506 (#1444); until it is stacked on that work, the content
collection holds the files and no page is built from them, so `main` builds as
before. Spanish does the same today (`src/pages/es/learn/placements/[slug].astro`
filters `!e.data.draft`).

| Italian page | English source |
|---|---|
| `/it/learn/placements/sun-in-aries/` | `/learn/placements/sun-in-aries/` |
| `/it/learn/placements/sun-in-taurus/` | `/learn/placements/sun-in-taurus/` |
| `/it/learn/placements/sun-in-gemini/` | `/learn/placements/sun-in-gemini/` |
| `/it/learn/placements/sun-in-cancer/` | `/learn/placements/sun-in-cancer/` |
| `/it/learn/placements/sun-in-leo/` | `/learn/placements/sun-in-leo/` |
| `/it/learn/placements/sun-in-virgo/` | `/learn/placements/sun-in-virgo/` |
| `/it/learn/placements/sun-in-libra/` | `/learn/placements/sun-in-libra/` |
| `/it/learn/placements/sun-in-scorpio/` | `/learn/placements/sun-in-scorpio/` |
| `/it/learn/placements/sun-in-sagittarius/` | `/learn/placements/sun-in-sagittarius/` |
| `/it/learn/placements/sun-in-capricorn/` | `/learn/placements/sun-in-capricorn/` |
| `/it/learn/placements/sun-in-aquarius/` | `/learn/placements/sun-in-aquarius/` |
| `/it/learn/placements/sun-in-pisces/` | `/learn/placements/sun-in-pisces/` |
| `/it/learn/placements/moon-in-aries/` | `/learn/placements/moon-in-aries/` |
| `/it/learn/placements/moon-in-taurus/` | `/learn/placements/moon-in-taurus/` |
| `/it/learn/placements/moon-in-gemini/` | `/learn/placements/moon-in-gemini/` |
| `/it/learn/placements/moon-in-cancer/` | `/learn/placements/moon-in-cancer/` |
| `/it/learn/placements/moon-in-leo/` | `/learn/placements/moon-in-leo/` |
| `/it/learn/placements/moon-in-virgo/` | `/learn/placements/moon-in-virgo/` |
| `/it/learn/placements/moon-in-libra/` | `/learn/placements/moon-in-libra/` |
| `/it/learn/placements/moon-in-scorpio/` | `/learn/placements/moon-in-scorpio/` |
| `/it/learn/placements/moon-in-sagittarius/` | `/learn/placements/moon-in-sagittarius/` |
| `/it/learn/placements/moon-in-capricorn/` | `/learn/placements/moon-in-capricorn/` |
| `/it/learn/placements/moon-in-aquarius/` | `/learn/placements/moon-in-aquarius/` |
| `/it/learn/placements/moon-in-pisces/` | `/learn/placements/moon-in-pisces/` |
| `/it/learn/placements/mercury-in-aries/` | `/learn/placements/mercury-in-aries/` |
| `/it/learn/placements/mercury-in-taurus/` | `/learn/placements/mercury-in-taurus/` |
| `/it/learn/placements/mercury-in-gemini/` | `/learn/placements/mercury-in-gemini/` |
| `/it/learn/placements/mercury-in-cancer/` | `/learn/placements/mercury-in-cancer/` |
| `/it/learn/placements/mercury-in-leo/` | `/learn/placements/mercury-in-leo/` |
| `/it/learn/placements/mercury-in-virgo/` | `/learn/placements/mercury-in-virgo/` |
| `/it/learn/placements/mercury-in-libra/` | `/learn/placements/mercury-in-libra/` |
| `/it/learn/placements/mercury-in-scorpio/` | `/learn/placements/mercury-in-scorpio/` |
| `/it/learn/placements/mercury-in-sagittarius/` | `/learn/placements/mercury-in-sagittarius/` |
| `/it/learn/placements/mercury-in-capricorn/` | `/learn/placements/mercury-in-capricorn/` |
| `/it/learn/placements/mercury-in-aquarius/` | `/learn/placements/mercury-in-aquarius/` |
| `/it/learn/placements/mercury-in-pisces/` | `/learn/placements/mercury-in-pisces/` |
| `/it/learn/placements/mars-in-aries/` | `/learn/placements/mars-in-aries/` |
| `/it/learn/placements/mars-in-taurus/` | `/learn/placements/mars-in-taurus/` |
| `/it/learn/placements/mars-in-gemini/` | `/learn/placements/mars-in-gemini/` |
| `/it/learn/placements/mars-in-cancer/` | `/learn/placements/mars-in-cancer/` |
| `/it/learn/placements/mars-in-leo/` | `/learn/placements/mars-in-leo/` |
| `/it/learn/placements/mars-in-virgo/` | `/learn/placements/mars-in-virgo/` |
| `/it/learn/placements/mars-in-libra/` | `/learn/placements/mars-in-libra/` |
| `/it/learn/placements/mars-in-scorpio/` | `/learn/placements/mars-in-scorpio/` |
| `/it/learn/placements/mars-in-sagittarius/` | `/learn/placements/mars-in-sagittarius/` |
| `/it/learn/placements/mars-in-capricorn/` | `/learn/placements/mars-in-capricorn/` |
| `/it/learn/placements/mars-in-aquarius/` | `/learn/placements/mars-in-aquarius/` |
| `/it/learn/placements/mars-in-pisces/` | `/learn/placements/mars-in-pisces/` |

None of these routes exists yet. The paths above are where the pages will
live once ZOD-506 lands.

## Facts checked against the English

All match. One English-side inconsistency is listed under "English source
problems". The standings, in the Italian terms the site already uses
(`src/data/it-guides.ts`: `domicilio`, `esaltazione`, `esilio`, `caduta`):

| Page | Standing named in the Italian | Check |
|---|---|---|
| Sun in Leo | the Sun "governa" Leo (no technical term) | matches the English, which says the Sun rules Leo |
| Sun in Aries | esaltazione | the English says "best seats"; the dignity is now named |
| Sun in Libra | caduta | the English says an uphill seat; now named |
| Sun in Aquarius | esilio | the English says opposite its own sign; now named |
| Moon in Cancer | domicilio | matches |
| Moon in Taurus | esaltazione (FAQ and body) | the English says "best seat"; now named |
| Moon in Scorpio | caduta (FAQ and body) | the English says "hard seat"; now named |
| Moon in Capricorn | esilio | opposite Cancer; now named |
| Mercury in Gemini | domicilio | the draft already said "uno dei due segni di domicilio" |
| Mercury in Virgo | domicilio ed esaltazione | the draft named neither |
| Mercury in Sagittarius | esilio | now named |
| Mercury in Pisces | esilio e caduta | the draft said only "punteggio più basso" |
| Mars in Aries | domicilio ("domicili di Marte") | matches |
| Mars in Taurus | esilio | the draft already said it |
| Mars in Libra | esilio | the English says "detriment"; the draft said it |
| Mars in Cancer | caduta | the draft already said it |
| Mars in Capricorn | esaltazione | the draft already said it |
| Mars in Scorpio | domicilio ("domicili di Marte") | the draft already said it |
| Mars in Gemini, Leo, Virgo, Sagittarius, Aquarius, Pisces | no formal dignity | the drafts say so, as the English does |

The word "svantaggio" for a dignity does not appear in any file, and neither
does "detrimento" (the English "detriment" is rendered "esilio" throughout,
the site's own term). The Sun's dates in each Sun FAQ were read against the
English: they match.

## Changes made in every file

- The heading "Il margine di crescita" (48 files) calqued "The growth edge"
  and reads as room to grow. It became "Ciò che resta da imparare", the same
  move the Spanish batch made ("Lo que queda por aprender"). The headings
  "Come si manifesta" and the third-section titles of each page were kept;
  they are natural Italian.
- The planet link in the opening paragraph was removed in 47 files, keeping
  the one in "Come si manifesta" (the live Spanish Moon in Scorpio page does
  the same). The exception is Sun in Libra, whose opening paragraph did not link the
  planet page.
- English curly double quotes (48 marks in 16 files) became « » (Italian
  quotes): 44 by this pass, 4 inside specific changes below. The other
  pages already used « »; Mercury in Libra and Sagittarius had the most
  curly marks (6 each).
- In `mars-in-libra` 19 straight apostrophes (`'`) became the typographic
  `’`; every other file already used it.
- Three descriptions were over the schema's 155 characters and were
  shortened (Moon in Cancer, Moon in Pisces, Sun in Virgo; see rows at the end
  of the table).

## English source problems (not changed here)

- The English Moon pages give different shares for the same claim, how often
  the birth time matters for the Moon sign. Most say roughly two birthdays in
  five fall on a switch day (Aries, Taurus, Leo, Libra, Scorpio, Pisces),
  Sagittarius says a third, Cancer says the date settles it about two times out
  of three, and Capricorn says in just over half of birthdays the date is
  enough. The Italian follows each English page. This is claim wording, so it
  is flagged for Dias and the English owner, not changed in Italian.

## Page chrome and links

- Every internal link was checked against the site's routes. All resolve
  today except the four planet pages
  (`/it/learn/planets/{sun,moon,mercury,mars}/`, one link per article, 48
  links), which arrive with ZOD-506. They are correct for when the pages
  are released and dead until then; nothing links to the placements from
  published pages, so no reader meets a dead link now.
- Linked and live: `/it/birth-chart/`, `/it/moon-sign/`,
  `/it/mercury-retrograde/`, `/it/compatibility/` and the twelve sign pages
  (`/it/aries/` and so on, English slugs).
- No link carries a birth date, time, place or name. No token, market or
  crypto link.
- `published` and `updated` stay at the drafts' 2026-11-15. No files
  other than these 48 and this note change.

## Each finding

Text as drafted, the problem and the change. Several files repeat a pattern
(the plural "umori", "sede/sedi" for a seat in the chart); each occurrence is
listed where it was changed. Quotation marks in the Change column are shown
as they are in the final file.

Counts: 91 numbered findings below, plus the five changes made in every file above.

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | sun-in-aries | "chi sei una volta dissolti gli umori e le prime impressioni" | "umori" in the plural reads as bodily humours; the English is moods | "chi sei una volta passati gli stati d’animo e le prime impressioni" |
| 2 | sun-in-aries | "Se il tuo compleanno cade a cavallo tra i due segni, un tema natale calcola il grado effettivo del Sole per la tua data e ora invece di tirare a indovinare da una tabella." | "tra i due segni" points at two signs never named; the English says "born on the edge" | "Se sei nato sul confine tra due segni, un tema natale calcola il grado effettivo del Sole per la tua data e ora invece di tirare a indovinare con una tabella." |
| 3 | sun-in-aries | "Gli astrologi antichi la consideravano tra le sedi migliori del Sole, e il ragionamento regge ancora" | "sedi" is not the Italian term for a dignity; the Sun is exalted in Aries, so the draft is made precise with "esaltazione" | "Gli astrologi antichi la consideravano una delle posizioni migliori del Sole, quella dell’esaltazione, e il ragionamento regge ancora" |
| 4 | sun-in-aries | "e per controllare che cosa il resto del tema affida a questo motore da guidare." | "affida a questo motore da guidare" is a word-for-word carry-over of "hands this engine to drive" | "e per vedere che cosa il resto del tema mette a disposizione di questo motore." |
| 5 | sun-in-taurus | "come il sedimento diventa pietra: gradualmente, poi per sempre" | sediment becomes rock (roccia), not stone cut by hand (pietra) | "come il sedimento diventa roccia: gradualmente, poi per sempre" |
| 6 | sun-in-taurus | "partenze lente, un lungo impegno fino in fondo e un fiuto, che nessuno può insegnare, per ciò che fa stare bene e dura." | the string of qualifiers breaks the rhythm and "un lungo impegno" is not "long follow-through" | "partenze lente, una lunga tenuta fino in fondo e un fiuto che non si insegna per ciò che fa stare bene e dura." |
| 7 | sun-in-taurus | "Dove altri Soli provano un nuovo sé ogni pochi anni" | "audition new selves": "provano" alone reads as "feel" | "Dove altri Soli mettono alla prova un nuovo sé ogni pochi anni" |
| 8 | sun-in-gemini | "I gemelli descrivono una doppiezza della mente, non del carattere" | "doppiezza" means duplicity (deceit) in Italian, the opposite of the point the answer makes | "I gemelli descrivono una mente a due voci, non un carattere falso" |
| 9 | sun-in-gemini | "l’età sulla patente conta sempre meno" | "age on the licence" is a driving-licence image Italians do not use for age | "l’età sulla carta d’identità conta sempre meno" |
| 10 | sun-in-gemini | "undici interessi all’altezza della caviglia" | "all'altezza della caviglia" is a literal copy of "ankle depth"; "in acqua bassa" is the Italian image | "undici interessi in acqua bassa" |
| 11 | sun-in-gemini | "il sospetto privato di essere un bluff che l’accompagna" | "fraudulence" is the impostor feeling; "un bluff" does not name it | "il sospetto privato di essere un impostore che l’accompagna" |
| 12 | sun-in-cancer | "I compleanni a cavallo si spostano di un giorno a seconda dell’anno" | "compleanni a cavallo" has no object and "si spostano" states as certain what the English says shifts "with the year" | "I compleanni sul confine possono spostarsi di un giorno a seconda dell’anno" |
| 13 | sun-in-cancer | "ciò che sei davvero una volta dissolti umori e modi" | "umori" plural and "dissolti" mistranslate "moods and manners clear" | "ciò che sei davvero una volta passati stati d’animo e maniere" |
| 14 | sun-in-cancer | "le descrizioni della Luna in Cancro parlano di umori che calano e ritornano" | "umori che calano" reads as bodily humours; the English is moods that ebb and return | "le descrizioni della Luna in Cancro parlano di stati d’animo che vanno e vengono" |
| 15 | sun-in-cancer | "istituzioni che consumano attenzioni senza accorgersene" | the English drain is care consumed unnoticed ("tending"), not attention | "istituzioni che consumano cura senza accorgersene" |
| 16 | sun-in-cancer | "Il lavoro sta nel lasciare che gli altri vedano chi manovra dietro il guscio." | "manovra" suggests manipulation; the English "operator" is the one running things | "Il lavoro sta nel lasciare che gli altri vedano chi sta ai comandi dietro il guscio." |
| 17 | sun-in-leo | "Se questo diventi il tratto migliore di una persona dipende dal resto del tema" | "Se ... diventi ... dipende" is ungrammatical; the subject clause takes "Che" with the subjunctive | "Che questo diventi il tratto migliore di una persona dipende dal resto del tema" |
| 18 | sun-in-virgo | "e come imperfetto può dirsi finito." | "imperfetto" used as a bare noun; the English is "unpolished still counts as done" | "e come un lavoro non rifinito può dirsi finito." |
| 19 | sun-in-virgo | "Anche l’ascendente e la Luna influiscono su ciò che le persone (anche tu) notano per primo." | "(anche tu)" is a word-for-word copy of "(including you)" and breaks the sentence | "Anche l’ascendente e la Luna influiscono su ciò che le persone, te compreso, notano per primo." |
| 20 | sun-in-virgo | "Per i compleanni a cavallo, il tema natale calcola la posizione esatta." | "compleanni a cavallo" has no object | "Per i compleanni sul confine, un tema natale calcola la posizione esatta." |
| 21 | sun-in-virgo | "Per essere precisi, si attengono a specifiche che nessuno ha assegnato, e poi si sentono in ritardo rispetto a quelle." | "si attengono a" means they follow rules given to them; the English says they hold themselves to rules nobody assigned | "In realtà si impongono specifiche che nessuno ha assegnato, e poi si sentono in ritardo rispetto a quelle." |
| 22 | sun-in-virgo | "e accettare che imperfetto conta comunque come finito." | "imperfetto" as a bare noun | "e accettare che un lavoro non rifinito conta comunque come finito." |
| 23 | sun-in-virgo | "si addicano a questa posizione meno di quanto tutti prevedano" | "perché" giving a reason takes the indicative, not the subjunctive | "si addicono a questa posizione meno di quanto tutti prevedono" |
| 24 | sun-in-virgo | "Il margine di crescita è accettare che imperfetto conta comunque come finito." | the section opens by repeating its own heading, and "imperfetto" is a bare noun | "Il punto è accettare che un lavoro non rifinito conta comunque come finito." |
| 25 | sun-in-virgo | "per vedere dove il tuo fa le sue riparazioni silenziose." | "il tuo" has no noun; the Sun was dropped | "per vedere dove il tuo Sole fa le sue riparazioni silenziose." |
| 26 | sun-in-virgo | "Cosa significa il Sole in Vergine nel tema natale: un io che nota e ripara" | description was 165 characters; the schema allows 155 | "Il Sole in Vergine nel tema natale: un io che nota e ripara" |
| 27 | sun-in-libra | "I compleanni a cavallo si spostano di un giorno a seconda dell’anno" | "compleanni a cavallo" has no object | "I compleanni sul confine possono spostarsi di un giorno a seconda dell’anno" |
| 28 | sun-in-libra | "I testi antichi considerano la Bilancia una salita difficile per il Sole" | the Sun is in its fall (caduta) in Libra; the draft kept only the English image and left the dignity unnamed | "I testi antichi pongono il Sole in caduta in Bilancia, una salita difficile" |
| 29 | sun-in-libra | "perché soppesare da soli sembra come ascoltare una sola delle parti" | "sembra come" is a double comparison | "perché soppesare da soli sembra ascoltare una sola delle parti" |
| 30 | sun-in-sagittarius | "e salta il vero nucleo del segno" | "salta" reads as "jumps"; the English says the pop version skips the core, which in Italian is "manca" | "e manca il vero nucleo del segno" |
| 31 | sun-in-sagittarius | "la domanda ‘a che serve tutto questo?’ che arriva puntuale" | single curly quotes are not Italian quotation marks | "la domanda «a che serve tutto questo?» che arriva puntuale" |
| 32 | sun-in-sagittarius | "non è sbadataggine: è la convinzione" | "sbadataggine" is clumsiness or absent-mindedness, not the English "carelessness" | "non è noncuranza: è la convinzione" |
| 33 | sun-in-sagittarius | "poi assente, di solito in quest’ordine" | the English "gone" is leaving; "assente" is only absent, which weakens the third step | "poi se ne va, di solito in quest’ordine" |
| 34 | sun-in-capricorn | "Lo stereotipo è l’arrampicatore freddo" | "arrampicatore sociale" is the Italian phrase for a cold climber | "Lo stereotipo è l’arrampicatore sociale freddo" |
| 35 | sun-in-capricorn | "I compleanni a cavallo tra due segni si spostano di un giorno a seconda dell’anno; il tema natale calcola il grado esatto." | the draft says the birthdays move; it is the boundary that moves | "Per i compleanni a cavallo tra due segni il confine si sposta di un giorno a seconda dell’anno; un tema natale calcola il grado esatto." |
| 36 | sun-in-capricorn | "per vedere dove sta salendo il tuo." | "il tuo" has no noun; the Sun was dropped | "per vedere dove sta salendo il tuo Sole." |
| 37 | sun-in-aquarius | "Lo schema classico colloca il Sole nel segno opposto a quello che governa" | the Sun is in detriment (esilio) in Aquarius; the draft states the geometry but never names the dignity | "Nello schema classico il Sole è in esilio in Acquario, nel segno opposto a quello che governa" |
| 38 | sun-in-pisces | "Per chi nasce a cavallo, il tema natale calcola il grado esatto." | "a cavallo" with no object | "Per chi è nato a cavallo tra due segni, un tema natale calcola il grado esatto." |
| 39 | sun-in-pisces | "e gira che le si dia lavoro oppure no" | "gira che le si dia" is not grammatical Italian | "e gira comunque, che le si dia lavoro oppure no" |
| 40 | sun-in-pisces | "per vedere in quale casa si trova il tuo, e quale ambito" | "il tuo" has no noun; the Sun was dropped | "per vedere in quale casa si trova il tuo Sole, e quale ambito" |
| 41 | moon-in-taurus | "La tradizione classica colloca la Luna in Toro più in alto di quasi ogni altra posizione." | the Moon is exalted in Taurus; the draft left the dignity unnamed | "La tradizione classica pone la Luna in esaltazione in Toro, più in alto di quasi ogni altra posizione." |
| 42 | moon-in-taurus | "Gli astrologi antichi consideravano la Luna in questo segno collocata quasi al meglio che un pianeta possa esserlo, e il ragionamento regge ancora:" | the Moon is exalted in Taurus; named here as in the FAQ (the English sentence is broken at this point, see "English source") | "Gli astrologi antichi consideravano la Luna in questo segno, dove è in esaltazione, collocata quasi al meglio che un pianeta possa esserlo, e il ragionamento regge ancora:" |
| 43 | moon-in-gemini | "Qui gli umori cambiano in fretta" | "umori" in the plural reads as bodily humours; the English is moods | "Qui gli stati d’animo cambiano in fretta" |
| 44 | moon-in-gemini | "Qui gli umori si muovono come il meteo" | "umori" in the plural reads as bodily humours; the English is moods | "Qui gli stati d’animo si muovono come il meteo" |
| 45 | moon-in-gemini | "La casa lo rispecchia" | "lo" refers back to "posizione", which is feminine | "La casa la rispecchia" |
| 46 | moon-in-cancer | "title: "Luna in Cancro: la Luna a casa propria"" | "a casa propria" is a property phrase; "a casa sua" is the natural Italian for "at home" | "title: "Luna in Cancro: la Luna a casa sua"" |
| 47 | moon-in-cancer | "la Luna nel segno che governa, umori a marea" | "umori" in the plural reads as bodily humours; the English is moods | "la Luna nel segno che governa, stati d’animo a marea" |
| 48 | moon-in-cancer | "il che la rende una delle sedi più forti del tema" | "sedi" for "seats" is not Italian astrological usage; "domicilio" is already named just before it | "il che la rende una delle posizioni più forti del tema" |
| 49 | moon-in-cancer | "Gli umori salgono e scendono secondo un calendario" | "umori" in the plural reads as bodily humours | "Gli stati d’animo salgono e scendono secondo un calendario" |
| 50 | moon-in-cancer | "(la memoria, gli umori, la cura, il riflesso di proteggere)" | "umori" in the plural reads as bodily humours | "(la memoria, gli stati d’animo, la cura, il riflesso di proteggere)" |
| 51 | moon-in-cancer | "Gli umori si muovono come maree" | "umori" in the plural reads as bodily humours | "Gli stati d’animo si muovono come maree" |
| 52 | moon-in-cancer | "la Luna nel segno che governa, stati d’animo a marea" | description was 161 characters; the schema allows 155 | "la Luna nel suo segno, stati d’animo a marea" |
| 53 | moon-in-leo | "come altre posizioni notano gli umori" | "umori" in the plural reads as bodily humours | "come altre posizioni notano gli stati d’animo" |
| 54 | moon-in-virgo | "la ricetta rinnovata, l’appuntamento ricordato" | "ricetta" alone is a cooking recipe to most readers; the English is a refilled prescription | "la ricetta medica rinnovata, l’appuntamento ricordato" |
| 55 | moon-in-libra | "mette d’istinto in equilibrio stanze, umori e discussioni" | "umori" in the plural reads as bodily humours; the English is moods | "mette d’istinto in equilibrio stanze, stati d’animo e discussioni" |
| 56 | moon-in-scorpio | "I testi antichi la considerano il terreno più ripido per la Luna." | the Moon is in its fall (caduta) in Scorpio; the draft left the dignity unnamed | "I testi antichi pongono la Luna in caduta in Scorpione, il suo terreno più ripido." |
| 57 | moon-in-scorpio | "Gli astrologi antichi consideravano questo il terreno più ripido per la Luna, e chi lo abita" | the Moon is in its fall (caduta) in Scorpio; the draft left the dignity unnamed | "Gli astrologi antichi consideravano questo, la caduta della Luna, il terreno più ripido per lei, e chi lo abita" |
| 58 | moon-in-scorpio | "(non corretto, non risolto, ancora in movimento)" | "unedited" is "non ritoccato"; "non corretto" reads as "wrong" | "(non ritoccato, non risolto, ancora in movimento)" |
| 59 | moon-in-sagittarius | "umori che si ridimensionano con la distanza" | "umori" in the plural reads as bodily humours; the English is moods | "stati d’animo che si ridimensionano con la distanza" |
| 60 | moon-in-capricorn | "È una delle sedi più difficili per la Luna. Il Capricorno si trova esattamente opposto al Cancro, il segno di domicilio della Luna" | "sedi" for "seats" is not Italian astrological usage, and the Moon is in exile (esilio) in Capricorn: the draft gives the opposition but never names the dignity | "È una delle posizioni più difficili per la Luna, che qui è in esilio. Il Capricorno si trova esattamente opposto al Cancro, il segno di domicilio della Luna" |
| 61 | moon-in-capricorn | "Chiedere attenzioni prima che la situazione diventi critica" | "chiedere attenzioni" reads as seeking attention; the English is asking for care | "Chiedere cura prima che la situazione diventi critica" |
| 62 | moon-in-pisces | "umori assorbiti da chi ti sta vicino" | "umori" in the plural reads as bodily humours; the English is moods | "stati d’animo assorbiti da chi ti sta vicino" |
| 63 | moon-in-pisces | "umori, sottintesi e stati d’animo mai detti passano tutti, spesso senza etichetta" | "umori" and "stati d'animo" say the same thing twice; the English has moods, subtext and unspoken states | "stati d’animo, sottintesi e tutto ciò che non viene detto passano tutti, spesso senza etichetta" |
| 64 | moon-in-pisces | "portandosi addosso gli umori di altre quattro persone" | "umori" in the plural reads as bodily humours | "portandosi addosso gli stati d’animo di altre quattro persone" |
| 65 | moon-in-pisces | "stati d’animo assorbiti da chi ti sta vicino, l’immaginazione come organo emotivo e la solitudine per fare ordine." | description was 163 characters; the schema allows 155 | "stati d’animo assorbiti da chi hai accanto, l’immaginazione come organo emotivo, la solitudine che ordina." |
| 66 | mercury-in-taurus | "È la stima su cui puoi costruire." | "stima" reads as esteem; the English is an estimate in the work sense | "È la valutazione su cui puoi costruire." |
| 67 | mercury-in-taurus | "il collega sulla cui stima puoi costruire e il cui no non si può ristrutturare" | "sulla cui stima" reads as esteem; the English is an estimate in the work sense | "il collega di cui puoi fidarti della valutazione e il cui no non si può ristrutturare" |
| 68 | mercury-in-taurus | "(dopo il forno, oltre il ponte)" | "il forno" is an oven outside Lazio; the English landmark is a bakery | "(dopo il panificio, oltre il ponte)" |
| 69 | mercury-in-taurus | "Il segnale rivelatore è “per la mia esperienza”." | "per la mia esperienza" is a copy of "in my experience"; "secondo la mia esperienza" is the usual phrase (the curly quotes are also fixed in the global pass) | "Il segnale rivelatore è «secondo la mia esperienza»." |
| 70 | mercury-in-gemini | "Più facilmente con i Mercurio negli altri segni d’aria" | plural of "Mercurio" is "Mercuri" | "Più facilmente con i Mercuri negli altri segni d’aria" |
| 71 | mercury-in-gemini | "I progetti si fermano all’80 percento" | "per cento" is two words in standard Italian | "I progetti si fermano all’80 per cento" |
| 72 | mercury-in-gemini | "l’ultimo 20 percento" | "per cento" is two words in standard Italian | "l’ultimo 20 per cento" |
| 73 | mercury-in-leo | "vocali invece dei messaggi e il prezzo delle posizioni pubbliche." | "posizioni pubbliche" reads as astrological placements; the English is a public stand | "vocali invece dei messaggi e il prezzo di prendere posizione in pubblico." |
| 74 | mercury-in-leo | "Perché qui le posizioni vengono annunciate, non ventilate" | "posizioni" is the placement in these pages; the sentence is about stances | "Perché qui le prese di posizione vengono annunciate, non ventilate" |
| 75 | mercury-in-leo | "Le posizioni vengono annunciate invece che ventilate" | "posizioni" is the placement in these pages; the sentence is about stances | "Le prese di posizione vengono annunciate invece che ventilate" |
| 76 | mercury-in-virgo | "I testi classici danno a Mercurio più onori in Vergine che in qualsiasi altro segno: ne è il governatore e qui svolge il suo lavoro più rigoroso." | "governatore" is not an astrological term, and the two dignities (domicilio, esaltazione) behind "più onori" were left unnamed | "In Vergine Mercurio ha sia il domicilio sia l’esaltazione, e i testi classici gli danno qui più onori che in qualsiasi altro segno: svolge il suo lavoro più rigoroso." |
| 77 | mercury-in-scorpio | "ti ricita le tue parole, con tanto di data" | "ricitare" is not in common use; "rimandare indietro" is the English "quotes yours back" | "ti rimanda le tue parole, con tanto di data" |
| 78 | mercury-in-scorpio | "lo [Scorpione](/it/scorpio/) ne secreta gran parte." | "secreta" means secretes (a gland); the English "classifies" is marks as classified, which the later "declassificazione" depends on | "lo [Scorpione](/it/scorpio/) ne classifica come riservata gran parte." |
| 79 | mercury-in-sagittarius | "I testi classici danno a Mercurio un punteggio basso qui (si trova opposto ai Gemelli, uno dei due segni che governa: un pianeta dei dettagli che lavora su un territorio di visione d’insieme), quindi l’attrito è documentato." | Mercury is in exile (esilio) in Sagittarius; the draft says "si trova opposto" with no clear subject and never names the dignity | "Mercurio è in esilio in Sagittario, e i testi classici gli danno un punteggio basso: il segno è opposto ai Gemelli, uno dei due che Mercurio governa, e un pianeta dei dettagli lavora su un territorio di visione d’insieme, quindi l’attrito è documentato." |
| 80 | mercury-in-aquarius | "supera qualche giro di «ma perché?»"" | the FAQ answer ends without a full stop (the English one ends it inside the quotes) | "supera qualche giro di «ma perché?»."" |
| 81 | mercury-in-aquarius | "già montata e vagamente divertita" | "montata" is a whipped or staged thing; the English is "fully assembled" | "già assemblata e vagamente divertita" |
| 82 | mercury-in-pisces | "I testi antichi danno a Mercurio qui il punteggio più basso in assoluto: è opposto alla Vergine, la sede in cui ordina con più precisione" | Mercury is in both exile (esilio) and fall (caduta) in Pisces; the draft says only "punteggio più basso" and uses "sede" for the Virgo seat | "I testi antichi pongono Mercurio in esilio e in caduta in Pesci, il punteggio più basso in assoluto: il segno è opposto alla Vergine, dove Mercurio ordina con più precisione" |
| 83 | mars-in-cancer | "un ‘sto bene’ con un temporale dietro" | single curly quotes in the FAQ answer; Italian quotes are « » | "un «sto bene» con un temporale dietro" |
| 84 | mars-in-leo | "fa sentire il corteggiamento come un essere scelti, non un acquisto" | "come un essere scelti" is a calque of "like being chosen"; the infinitive needs its article | "fa sentire il corteggiamento come l’essere scelti, non come un acquisto" |
| 85 | mars-in-virgo | "la parola “veramente” detta a bassa temperatura" | the English word is "actually", the corrective one; "veramente" reads as emphasis, not as a correction | "la parola «in realtà» detta a bassa temperatura" |
| 86 | mars-in-virgo | "Vedono il documento corretto con le revisioni attive, ognuna un piccolo reclamo formale" | "revisioni attive" does not name the word-processor feature (tracked changes); "ognuna" now agrees with "modifiche" | "Vedono il documento corretto con il controllo delle modifiche attivo, ognuna un piccolo reclamo formale" |
| 87 | mars-in-libra | "delle scuse che placano il sentimento ma lasciano i fatti sbagliati vanno a segno solo a metà" | "delle scuse ... vanno" is a partitive used as a subject, which reads as a slip; the English is a general statement | "le scuse che placano il sentimento ma lasciano i fatti sbagliati vanno a segno solo a metà" |
| 88 | mars-in-aquarius | "I testi antichi non gli riservano segni particolari, il che si addice" | "segni particolari" can be read as zodiac signs in a page about signs; the English is "special marks" | "I testi antichi non gli riservano una nota particolare, il che si addice" |
| 89 | mars-in-pisces | "arriva nello stesso istante e la divide in due:" | "la divide in due" has no clear object; the English is "splits the vote" | "arriva nello stesso istante e divide i voti:" |
| 90 | mars-in-pisces | "si avvicina piano, come portato dalla corrente, in qualche modo è sempre nei paraggi," | three clauses joined by commas with no conjunction (a comma splice) | "si avvicina piano, come portato dalla corrente, ed è sempre nei paraggi, in qualche modo," |
| 91 | mars-in-pisces | "Il prezzo di tutta questa fluidità è la paternità delle proprie scelte." | "la paternità delle proprie scelte" is a calque of "authorship" and reads as parenthood | "Il prezzo di tutta questa fluidità è la perdita della regia delle proprie scelte." |

## Rule checks

- No em or en dashes anywhere in the 48 files (scanned).
- No token, market, crypto, betting or guarantee language (scanned for the
  Italian and English forms; the only hits were "approfittano", "umorismo" and
  "assedi", which are ordinary words).
- No dignity written as "svantaggio"; esilio and caduta are used.
- Quotes are « » and the apostrophe is `’` throughout; no straight or
  curly English quotation marks remain.
- Titles are at most 60 characters and descriptions at most 155; every
  page has four FAQ entries (the schema asks for three).
- `draft: true` is on all 48 files; `locale: it`.
- No birth data in any example; no one under 13 is addressed.
- Reading confidence labels are not needed: these are explainers, not
  forecasts, as in the English.

## Checks run

Run in this order on the final content (a shallow clone, Node 22):

| Command | Result |
|---|---|
| `npm ci` | passed |
| `npm run build` | passed (exit 0) |
| `npm run check` | passed: 0 errors, 0 warnings, 120 hints (all in files this job does not touch) |
| `npm test` | 12,314 passed, 4 failed, 134 skipped |
| `node scripts/check-dist.mjs` | passed: 5,825 HTML files, registry intact |

The 4 failing tests fail the same way on an unchanged `origin/main` checkout,
so none comes from this change. Three are in `tests/returns-worked-examples.test.ts`
(they read the git history for the first commit of a record, which this
shallow clone does not have). One is in
`scripts/github-actions-trust-contract.test.mjs` ("lets the reviewer read only
a credential-free copy outside the checkout"), which depends on the machine's
`find`. They need a full clone and the CI runner to confirm.

The content collection accepts all 48 files (the build and `astro check`
validate the schema); because they are `draft: true` and the Italian route
does not exist yet, none of them appears in `dist/`.

## What an AI review cannot catch

- Whether Italian astrologers would say "domicilio", "esaltazione", "esilio"
  and "caduta" in a consumer article, or prefer "dimora" and "esaltazione";
  the site's own guides use these four, so this batch does too.
- Register and rhythm over 48 long pages: the drafts are more consistent than
  a first pass usually is, but a native read will hear repeated structures
  ("la parte che chi sta fuori fraintende", the stock "prezzo" and "dono"
  pairs) that a model reads past.
- Humour: the complaint-email and gym lines are jokes in English; a few were
  kept literal ("segue il corso" for "takes the class") and should be heard by
  a native ear.
- Whether "tema" for "chart" and "posizione" for "placement" read as natural
  in headlines to a general Italian reader, or as astrologers' jargon.
- The Moon-sign shares in "English source problems" are Dias's call.

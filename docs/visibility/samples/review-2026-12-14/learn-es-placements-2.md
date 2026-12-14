# Spanish Learn placements, batch 2: editorial review, 2026-12-14

Job: ZOD-500. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Spanish for Latin America and Spain, tú). It did not write the
drafts. This is not a native speaker's read; a native review is still owed.

## What was read

Twenty-four placement articles, Mercury and Mars in the twelve signs, each
read in full (frontmatter, FAQ and body) next to its English twin in
`src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/es/placements/` on `drafts/learn-i18n-es` (head
`726bedca5`), copied with `git show`; that branch was not checked out or
changed. The first commit of this job holds the 24 files byte for byte as
drafted, so the review commits show every change.

| Spanish page | English source |
|---|---|
| `/es/learn/placements/mercury-in-aries/` | `/learn/placements/mercury-in-aries/` |
| `/es/learn/placements/mercury-in-taurus/` | `/learn/placements/mercury-in-taurus/` |
| `/es/learn/placements/mercury-in-gemini/` | `/learn/placements/mercury-in-gemini/` |
| `/es/learn/placements/mercury-in-cancer/` | `/learn/placements/mercury-in-cancer/` |
| `/es/learn/placements/mercury-in-leo/` | `/learn/placements/mercury-in-leo/` |
| `/es/learn/placements/mercury-in-virgo/` | `/learn/placements/mercury-in-virgo/` |
| `/es/learn/placements/mercury-in-libra/` | `/learn/placements/mercury-in-libra/` |
| `/es/learn/placements/mercury-in-scorpio/` | `/learn/placements/mercury-in-scorpio/` |
| `/es/learn/placements/mercury-in-sagittarius/` | `/learn/placements/mercury-in-sagittarius/` |
| `/es/learn/placements/mercury-in-capricorn/` | `/learn/placements/mercury-in-capricorn/` |
| `/es/learn/placements/mercury-in-aquarius/` | `/learn/placements/mercury-in-aquarius/` |
| `/es/learn/placements/mercury-in-pisces/` | `/learn/placements/mercury-in-pisces/` |
| `/es/learn/placements/mars-in-aries/` | `/learn/placements/mars-in-aries/` |
| `/es/learn/placements/mars-in-taurus/` | `/learn/placements/mars-in-taurus/` |
| `/es/learn/placements/mars-in-gemini/` | `/learn/placements/mars-in-gemini/` |
| `/es/learn/placements/mars-in-cancer/` | `/learn/placements/mars-in-cancer/` |
| `/es/learn/placements/mars-in-leo/` | `/learn/placements/mars-in-leo/` |
| `/es/learn/placements/mars-in-virgo/` | `/learn/placements/mars-in-virgo/` |
| `/es/learn/placements/mars-in-libra/` | `/learn/placements/mars-in-libra/` |
| `/es/learn/placements/mars-in-scorpio/` | `/learn/placements/mars-in-scorpio/` |
| `/es/learn/placements/mars-in-sagittarius/` | `/learn/placements/mars-in-sagittarius/` |
| `/es/learn/placements/mars-in-capricorn/` | `/learn/placements/mars-in-capricorn/` |
| `/es/learn/placements/mars-in-aquarius/` | `/learn/placements/mars-in-aquarius/` |
| `/es/learn/placements/mars-in-pisces/` | `/learn/placements/mars-in-pisces/` |

No live Spanish file was replaced. The live Spanish Mercury and Mars articles
(`/es/learn/planets/mercury/`, `/es/learn/planets/mars/`) were read for the
house terms ("mal genio" for temper, "enojo" for anger, "exaltado",
"maléfico menor", "auto"), and the live Moon in Scorpio placement for headings
and link style. Batch 1 (ZOD-494, pull request #1423) and its review sheet,
`docs/visibility/samples/review-2026-12-13/learn-es-placements-1.md`, set the
conventions followed here; its row numbers are cited where a finding repeats
one of its own.

## Facts checked against the English

All match. A script compared every page with its English twin: the same signs
and planets are named in the frontmatter and in the body of each page. The
standings the English names: Mercury rules Gemini and Virgo (one of its two
home signs in Gemini; more honours in Virgo than anywhere else in the old
texts), sits opposite Gemini in Sagittarius ("low here") and opposite Virgo in
Pisces ("lower here than anywhere else"). Mars rules Aries and, in the older
texts, Scorpio (modern astrology reassigned Scorpio to Pluto), is exalted in
Capricorn ("the honored-guest seat"), in detriment in Taurus and Libra
("exilio") and in its fall in Cancer ("caída"); Gemini, Leo, Virgo,
Sagittarius, Aquarius and Pisces carry no formal rank. Mercury never moves
more than one sign from the Sun, in the five FAQ answers that say so, and each
names the same three Sun signs as its English (Aries: Aquarius, Pisces or
Aries Suns; Taurus: Aries, Taurus or Gemini; Virgo: Cancer, Leo or Virgo;
Capricorn: Scorpio, Sagittarius or Capricorn; Pisces: Aquarius, Pisces or
Aries). Mercury's review season comes three times a year on every Mercury
page. The numbers in the bodies are the English ones, in digits or words:
80 and 20 per cent (Mercury in Gemini), 51 per cent (Mercury in Libra), 2014
and 2019 (Mercury in Taurus), 90 per cent and two in the morning (Mercury in
Virgo), eleven at night (Mercury in Cancer), two in the morning (Mercury in
Scorpio, Mars in Aquarius), 6 a.m. (Mercury and Mars in Capricorn), sixty per
cent (Mars in Aries), two per cent (Mars in Virgo), and the counts, minutes,
months and years in each story. One is localized: Mars in Taurus's "five more
pounds a month" is "dos kilos más al mes" (see "Read and kept on purpose").
Every page has four FAQ entries and three sections, as its English twin does.

## Findings and changes

### Made in every file

- The opening paragraph linked the planet article (the English glossary link
  retargeted to `/es/learn/planets/mercury/` or `/es/learn/planets/mars/`),
  and the first section linked the same article again. The opening link was
  removed in all 24 files, keeping one link to the planet article in "Cómo se
  nota", as the live Moon in Scorpio page and batch 1 do.
- Section headings "Cómo se manifiesta" and "El punto de crecimiento" became
  "Cómo se nota" and "Lo que queda por aprender" (24 files each), the live
  Moon in Scorpio and batch 1 headings. The middle heading is each article's
  own.
- `draft: false` added after `updated`, as the live Spanish files carry it
  (the schema default is the same, so nothing changes in behaviour).
- "zodíaco" became "zodiaco", the spelling the live Spanish articles use 22
  times to 2 (7 places in 6 files: Mercury in Aries, Mars in Aries, title and
  body, Mars in Cancer, Mars in Libra, Mars in Virgo and Mars in Pisces).
- Paragraphs whose lines an edit had pushed past 80 characters were rewrapped
  (15 files). Only line breaks moved.

### Each finding

Text as drafted, the problem and the change. Several files repeat a pattern
("sala" for the people in a room, "se siente como" for "feels like",
"ventanas" for Mercury's retrograde periods, "más que" for "rather than",
"casi siempre" for "usually", "genio" alone for temper, "la señal" for "the
tell"); each occurrence is listed where it was changed. Where one row covers
several places on a page it says so.

Counts: 242 numbered findings below, 120 on the Mercury pages and 122 on the
Mars pages. By kind: 116 calques and anglicisms (67 Mercury, 49 Mars), 53
changes of meaning, where the Spanish said more, less or something else than
the English (25, 28), 29 regional words or tenses (11, 18), 21 grammar (10,
11), 14 consistency with the live articles or the sibling pages (6, 8) and
9 style (1, 8). Rows 29, 30, 38, 49 and 88 came from a second read of the
Mercury pages after the Mars pass, and rows 97 and 110 were revised then: both
descriptions had gone over 155 characters, and row 110's first change, "por
la tangente", reads as dodging a question. Row 135 came late on Mars in Aries
(one more "genio" alone), and row 217 also changed the same "drive and
temper" line on Mars in Leo, so row 164 shows its final text. With the doubled planet link (24 files) and
"zodíaco" (6 files), made by script and listed above, 272 changes in all.

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | mercury-in-aries | "Aries pone las dos cosas a velocidad de encendido." | Calque of "at ignition speed" | "Aries hace las dos cosas a la velocidad de una chispa." |
| 2 | mercury-in-aries | "aprenden haciendo más que leyendo por adelantado." | "Más que" softens "rather than" into "more than"; "por adelantado" reads as paying in advance | "aprenden haciendo, no leyendo de antemano." |
| 3 | mercury-in-aries | "pone un interior blando detrás de una boca sorprendentemente rápida." | "Interior blando" reads as food; Spanish speaks of a quick tongue, not a quick mouth | "pone un interior tierno detrás de una lengua sorprendentemente rápida." |
| 4 | mercury-in-aries | "Porque el pensamiento llega terminado y se siente urgente." | "Se siente urgente" is a calque of "feels urgent" | "Porque el pensamiento llega terminado y le parece urgente." |
| 5 | mercury-in-aries | "El arreglo que funciona es una libreta: anota la idea, deja que la otra frase termine y después dispara." | "Arreglo" reads as a repair or a deal; "deja que la otra frase termine" is a literal "let the other sentence land" | "La solución práctica es una libreta: anota la idea, deja que el otro termine la frase y después dispara." |
| 6 | mercury-in-aries | "primero en nombrar el fallo que todos rodeaban con cortesía" | "Nombrar" and "rodear" are literal for "name" and "circle" | "primero en señalar el fallo al que todos daban vueltas por cortesía" |
| 7 | mercury-in-aries | "Pide indicaciones y te dirán "..., ya lo vas a ver"" | "Te dirán" loses who answers (the person with this Mercury); "ya lo vas a ver" is a regional future | "Pídele indicaciones y te dirá "..., ya lo verás"" |
| 8 | mercury-in-aries | "cada una enviada en cuanto existió" | Preterite "existió" after "mientras tú todavía redactas" breaks the tense | "cada una enviada en el momento en que existe" |
| 9 | mercury-in-aries | "En voz alta, en poco tiempo y sin archivo. Mercurio en Aries te dice lo cortante a la cara" | "En poco tiempo" means quickly, not briefly; "lo cortante" as a noun is awkward | "En voz alta, con brevedad y sin archivo. Mercurio en Aries te suelta a la cara la frase cortante" |
| 10 | mercury-in-aries | "Revisa qué ganaste de verdad" | Regional preterite; the series uses the neutral perfect (batch 1 row 123) | "Revisa qué has ganado de verdad" |
| 11 | mercury-in-aries | "reunión que se podía haber resuelto con una frase." | Indicative where the conditional is meant ("should have been") | "reunión que se podría haber resuelto con una frase." |
| 12 | mercury-in-aries | "La primera impresión aquí es rápida" | "Primera impresión" is what others make of you, not "the first take"; English word order with "aquí" | "Aquí la primera idea es rápida" |
| 13 | mercury-in-aries | "no está dando largas, ... y hablar por encima de ella cuesta información" | "Dar largas" is putting someone off; "hablar por encima de" is a calque of "talk over" | "no está ganando tiempo, ... y quitarle la palabra hace perder información" |
| 14 | mercury-in-aries | "las ventanas exactas de revisión. Tómalas" | "Ventanas" for "windows" (time spans) is a calque | "los periodos exactos de revisión. Tómalos" |
| 15 | mercury-in-taurus | "Tauro fija el ritmo en pausado." | Calque of "sets the tempo to deliberate" | "Tauro marca un ritmo pausado." |
| 16 | mercury-in-taurus | "Presionar para que respondan rápido por lo general te consigue un silencio con mejor postura." | "Te consigue" is a calque of "buys you"; heavy construction | "Meterles prisa suele traerte un silencio con mejor postura." |
| 17 | mercury-in-taurus | "se resisten a la remodelación / cuyo "no" no admite remodelación" | "Remodelación" for "renovation" is regional and literal (FAQ and body) | "se resisten a cualquier reforma / cuyo "no" no admite reformas" |
| 18 | mercury-in-taurus | "si alguien lo destapa a cada rato ... es fabricación" | "A cada rato" is regional; "fabricación" reads as a factory, not as bread or a thought in the making | "si alguien no deja de destaparlo ... es elaboración" |
| 19 | mercury-in-taurus | "hacer la cosa, volver a hacerla, dominarla" | "Hacer la cosa" is a calque of "do the thing" | "hacerlo, volver a hacerlo, dominarlo" |
| 20 | mercury-in-taurus | "aterrizar completo" | "Aterrizar" for a message that "lands" is a calque | "llegar completo" |
| 21 | mercury-in-taurus | "La señal es "según mi experiencia"." | "La señal" is a flat calque of "the tell" | "Lo delata una frase: "según mi experiencia"." |
| 22 | mercury-in-taurus | "y a veces lo hace enterarse tarde de las noticias." | "Lo hace enterarse" is an ungainly causative | "y a veces hace que se entere tarde de las noticias." |
| 23 | mercury-in-taurus | "(grave, pareja, sin prisa)" | "Parejo" leans regional (batch 1 row 54) | "(grave, uniforme, sin prisa)" |
| 24 | mercury-in-taurus | "Aquí los libros se terminan, uno a la vez," | "Uno a la vez" is a calque of "one at a time" | "Aquí los libros se terminan, de uno en uno," |
| 25 | mercury-in-taurus | "una opinión asentada por temporada ... con la evidencia actual" | "Por temporada" reads as "because of the season"; "evidencia" for evidence is an anglicism (batch 1 row 74) | "una opinión asentada cada temporada ... con lo que se sabe hoy" |
| 26 | mercury-in-taurus | "empieza a sentirse como un mueble" | "Sentirse como" is a calque | "empieza a parecer un mueble" |
| 27 | mercury-in-taurus | "las tres ventanas de Mercurio retrógrado" | "Ventanas" for time windows is a calque | "los tres periodos de Mercurio retrógrado" |
| 28 | mercury-in-taurus | "la lentitud es justamente el punto" | "El punto" for "the whole point" is a calque | "la lentitud es justamente la clave" |
| 29 | mercury-in-taurus | "discusión, casi siempre sobre el costo," | "Casi siempre" is stronger than "usually" | "discusión, por lo general sobre el costo," |
| 30 | mercury-in-taurus | "como un permiso más que como un castigo." | "Más que" for "rather than" softens it to "more than" | "como un permiso y no como un castigo." |
| 31 | mercury-in-gemini | "ayudan más que la culpa." | "La culpa" is guilt in general; the English is self-blame | "ayudan más que echarse la culpa." |
| 32 | mercury-in-gemini | "Una comparación de sinastría completa muestra" | "Completa" attached to "sinastría"; the English is a full comparison | "Una comparación completa de sinastría muestra" |
| 33 | mercury-in-gemini | "se quedan estacionados al 80 por ciento, las historias se apagan antes del aterrizaje" | "Estacionados" for "parked" is a calque (batch 1 rows 9, 66); a story's "landing" is its ending | "se quedan parados al 80 por ciento, las historias se apagan antes del desenlace" |
| 34 | mercury-in-gemini | "saber acerca de las cosas es el modo sin esfuerzo" | "El modo sin esfuerzo" is a calque of "the effortless mode" | "saber de las cosas sale sin esfuerzo" |
| 35 | mercury-in-gemini | "suele vivir en el último 20 por ciento." | "Vivir en" is a calque of "lives in" | "suele estar en el último 20 por ciento." |
| 36 | mercury-in-gemini | "es la que más tiene para releer." | "Tener para releer" is not the construction; "tener que" | "es la que más tiene que releer." |
| 37 | mercury-in-gemini | "indica las ventanas exactas; ... sus mejores revisiones dentro de ellas" | "Ventanas" calque; "revisiones" repeats "temporada de revisión" two lines up, and the English is editing | "indica los periodos exactos; ... en ellos algunas de sus mejores correcciones" |
| 38 | mercury-in-gemini | "casi siempre con encanto / cuando casi siempre es un peaje" | "Casi siempre" is stronger than "usually" (twice) | "por lo general con encanto / cuando por lo general es un peaje" |
| 39 | mercury-in-cancer | "Es temible y casi siempre acierta en los hechos." | "Casi siempre acierta" (almost always right) is stronger than "mostly accurate" | "Es temible y, en general, exacto." |
| 40 | mercury-in-cancer | "El trabajo es evitar que el archivo hable por sí solo cuando" | "Hablar por sí solo" means to speak for itself; the English is the archive doing all the talking | "El trabajo es evitar que el archivo sea el único que habla cuando" |
| 41 | mercury-in-cancer | "una nota sobre el clima ... archiva cómo se sintió oír las cosas" | "Clima" for the day's weather is regional (batch 1 row 142); "cómo se sintió" is a calque of "how it felt" | "una nota sobre el tiempo que hacía ... archiva lo que sintió al oír las cosas" |
| 42 | mercury-in-cancer | "Las peticiones llegan de lado («¿tienes hambre?» ...) / la petición de lado" | "De lado" is a literal "sideways"; angle quotes where the live articles use straight ones (twice: "la petición de lado" in the growth section) | "Las peticiones llegan con rodeos ("¿tienes hambre?" ...) / la petición con rodeos" |
| 43 | mercury-in-cancer | "pero fabrica conjeturas," | "Fabrica conjeturas" is a calque of "manufactures guesswork" | "pero obliga a los demás a adivinar," |
| 44 | mercury-in-cancer | "marca tres ventanas al año" | "Ventanas" calque, as in the other Mercury pages | "marca tres periodos al año" |
| 45 | mercury-in-leo | "hablan como si la sala mereciera ... valer la pena escucharlo" | "Sala" for the people in a room is a calque (batch 1); "debería valer la pena escucharlo" doubles the object | "hablan como si quienes escuchan merecieran ... merecer ser escuchado" |
| 46 | mercury-in-leo | "los plazos se aprietan," | "Los plazos se aprietan" says deadlines get tighter; the English is timelines tightened in the telling | "la cronología se condensa," |
| 47 | mercury-in-leo | "La sala que este Mercurio lee tan bien incluye a gente más callada" | "Sala" for the people in the room is a calque | "Entre la gente que este Mercurio lee tan bien hay personas más calladas" |
| 48 | mercury-in-leo | "las tres ventanas al año" | "Ventanas" calque, as in the other Mercury pages | "los tres periodos al año" |
| 49 | mercury-in-leo | "La versión insegura olvida que había más gente en la sala." | "Sala" for the people in the room is a calque | "La versión insegura olvida que había más gente presente." |
| 50 | mercury-in-virgo | "y un cariño que llega como edición."" | "Edición" reads as publishing or an edition; the English is editing | "y un cariño que llega como corrección."" |
| 51 | mercury-in-virgo | "En la práctica eso se lee como fiabilidad. Lo que esta mente te dice por lo general ya lo revisó dos veces." | "Se lee como" is a calque (batch 1 rows 78, 81, 154); regional preterite | "En la práctica eso se traduce en fiabilidad. Lo que esta mente te dice por lo general ya lo ha revisado dos veces." |
| 52 | mercury-in-virgo | "tiene Mercurio en Cáncer, Leo o Virgo." | The sibling FAQs repeat "en" for each sign | "tiene Mercurio en Cáncer, en Leo o en Virgo." |
| 53 | mercury-in-virgo | "casi siempre antes de que nadie lo pidiera." | "Casi siempre" is stronger than "usually"; the tense does not follow "te lo devuelve" | "por lo general antes de que nadie lo pida." |
| 54 | mercury-in-virgo | "mientras la sala todavía lo aplaude" | "Sala" for the people in the room is a calque | "mientras los demás todavía lo aplauden" |
| 55 | mercury-in-virgo | ""Te faltó una coma"" | Regional preterite | ""Aquí falta una coma"" |
| 56 | mercury-in-virgo | "se leen como veredictos" | "Se leen como" is a calque of "read as" | "se toman como veredictos" |
| 57 | mercury-in-virgo | "son, invariablemente, las personas que quiere." | "Invariablemente" (without exception) is stronger than "reliably" | "son, una y otra vez, las personas que quiere." |
| 58 | mercury-in-virgo | "Apuntar bien. El editor es de primer nivel;" | "Editor" in Spanish is a publisher; the English means the one who edits | "Apuntar bien. El corrector es de primer nivel;" |
| 59 | mercury-in-virgo | "Dirigido hacia adentro a las dos de la mañana," | "Adentro" leans regional (batch 1 row 90) | "Dirigido hacia dentro a las dos de la mañana," |
| 60 | mercury-in-virgo | "son la única disciplina que esta posición ya practica" | "La única" says it keeps no other discipline; the English is that it keeps this one already | "son una disciplina que esta posición ya practica de por sí" |
| 61 | mercury-in-libra | "con quienes ya demostraron que no van a tomar" | Regional preterite | "con quienes ya han demostrado que no van a tomar" |
| 62 | mercury-in-libra | "¿Para qué es bueno Mercurio en Libra? / Para corregir el tono." | "¿Para qué es bueno?" asks what it is good for; the English asks what it is good at | "¿En qué es bueno Mercurio en Libra? / En corregir el tono." |
| 63 | mercury-in-libra | "«¿dónde comemos?» / «sin ninguna presión» / «por otro lado»" | Angle quotes where the live articles use straight ones (three pairs in this file) | ""¿dónde comemos?" / "sin ninguna presión" / "por otro lado"" |
| 64 | mercury-in-libra | "La señal en los mensajes es la revisión ... La frase refleja es" | "La señal" for "the tell" and "la frase refleja" for "the reflex phrase" are calques; Spanish has "muletilla" | "En los mensajes lo delata la revisión ... Su muletilla es" |
| 65 | mercury-in-libra | "cuyo consejo es genuinamente equilibrado" | "Genuinamente" is an anglicism for "genuinely" | "cuyo consejo es equilibrado de verdad" |
| 66 | mercury-in-libra | "los avales que recluta para cada elección," | "Avales" (loan guarantors) is a money word on a consumer page; the English "co-signers" is figurative | "la gente que recluta para respaldar cada elección," |
| 67 | mercury-in-libra | "pedir primero, nombrar la película" | Without context "pedir primero" does not read as ordering at a table (batch 1 row 58); "nombrar" is a literal "name" | "pedir primero en el restaurante, elegir la película" |
| 68 | mercury-in-scorpio | "no para que la sala esté cómoda," | "Sala" for the people in a room is a calque | "no para que los demás estén cómodos," |
| 69 | mercury-in-scorpio | "Cuando por fin habla largo, eso es confianza, y vale la pena notarlo." | "Por fin" adds a long wait the English does not have | "Cuando habla largo y tendido, eso es confianza, y vale la pena notarlo." |
| 70 | mercury-in-scorpio | "hasta que se volvió relevante." | "Relevante" for "relevant" (pertinent) is an anglicism | "hasta que vino a cuento." |
| 71 | mercury-in-scorpio | "solo cuando el mapa de la otra persona está equivocado a propósito." | Reads as if the other person got their own map wrong on purpose | "solo cuando a la otra persona se le da a propósito un mapa equivocado." |
| 72 | mercury-in-scorpio | "(un tema a la vez," | "A la vez" (simultaneously) for "at a time" says the opposite | "(un tema cada vez," |
| 73 | mercury-in-scorpio | "Las señales: mensajes" | "Las señales" for "the tells" is a calque | "Lo que la delata: mensajes" |
| 74 | mercury-in-scorpio | "y la amistad de las 2 de la mañana" | "La amistad" is the friendship, not the friend; figures in words as in the other pages | "y la amiga de las dos de la mañana" |
| 75 | mercury-in-scorpio | "La gente le cuenta lo verdadero antes de lo que tenía pensado." | "Lo verdadero" is stilted for "the real thing" | "La gente le cuenta lo que de verdad pasa antes de lo que tenía pensado." |
| 76 | mercury-in-scorpio | "una lectura fría presentada como hecho consumado" | The term is "lectura en frío"; "hecho consumado" is a fait accompli, not a settled fact | "una lectura en frío presentada como hecho probado" |
| 77 | mercury-in-scorpio | "se endurezca en conclusión" | "Endurecerse en" is not a construction (batch 1 row 50) | "se endurezca y se vuelva conclusión" |
| 78 | mercury-in-scorpio | "Hasta la temporada de revisión es profunda aquí." | English word order with "aquí" | "Aquí, hasta la temporada de revisión es profunda." |
| 79 | mercury-in-scorpio | "tres ventanas al año" | "Ventanas" calque, as in the other Mercury pages | "tres periodos al año" |
| 80 | mercury-in-sagittarius | "El estilo es amplio, gracioso y franco más allá del punto en que termina el tacto." | Wordy calque of "past the point of tact" | "El estilo es amplio, gracioso y franco hasta pasar por encima del tacto." |
| 81 | mercury-in-sagittarius | "responde una pregunta más grande" | "Responder" takes "a" before the question in neutral usage | "responde a una pregunta más grande" |
| 82 | mercury-in-sagittarius | "Es el planeta trabajando en el punto más lejano de sus propias preferencias" | Gerund calque ("the planet working") | "Aquí el planeta trabaja lo más lejos posible de sus propias preferencias" |
| 83 | mercury-in-sagittarius | "el impulso del argumento llega aunque" | "Impulso" is momentum, not the sweep of the argument; "llega" for "lands" is a calque | "la fuerza del argumento convence aunque" |
| 84 | mercury-in-sagittarius | "en una caminata larga, es de verdad excelente, quien hace que" | "Quien" hangs without an antecedent; "caminata" leans regional | "en un paseo largo, es de verdad excelente: la persona que hace que" |
| 85 | mercury-in-sagittarius | "en el nombre que redondeó" | A name "redondeado" is a literal "rounded off" | "en el nombre que recordó a medias" |
| 86 | mercury-in-sagittarius | "dejar vivir la parte aburrida ... Nada de eso achica" | "Dejar vivir" is a literal "let ... live"; "achicar" leans regional | "no recortar la parte aburrida ... Nada de eso reduce" |
| 87 | mercury-in-sagittarius | "tres ventanas al año" | "Ventanas" calque, as in the other Mercury pages | "tres periodos al año" |
| 88 | mercury-in-sagittarius | "Esta posición piensa en significados más que en particularidades, habla con afirmaciones más que con matices" | "Más que" for "rather than" softens it to "more than" (twice in the first answer) | "Esta posición piensa en significados y no en particularidades, habla con afirmaciones y no con matices" |
| 89 | mercury-in-capricorn | "tienen Mercurio en Escorpio, Sagitario o Capricornio." | The sibling FAQs repeat "en" for each sign | "tienen Mercurio en Escorpio, en Sagitario o en Capricornio." |
| 90 | mercury-in-capricorn | "nunca se lee como grosería, solo como algo terminado" | "Se lee como" is a calque of "reads as" | "nunca suena grosero, solo terminado" |
| 91 | mercury-in-capricorn | "se ordenan y se agendan." | "Agendar" is regional (batch 1 row 141) | "se ordenan y se programan." |
| 92 | mercury-in-capricorn | "el programa" | "Programa" for a syllabus reads as a TV programme (batch 1 row 124) | "el temario" |
| 93 | mercury-in-capricorn | "antes de que media sala la capte" | "Sala" for the people in the room is a calque | "antes de que la mitad de los presentes la capte" |
| 94 | mercury-in-capricorn | "Las otras señales: mensajes como telegramas," | "Las señales" for "the tells" is a calque | "Otras cosas que la delatan: mensajes como telegramas," |
| 95 | mercury-in-capricorn | "Su palabra es un muro de carga." | "Muro de carga" is a literal "load-bearing" | "Sobre su palabra se puede construir." |
| 96 | mercury-in-capricorn | "Incluso la temporada de revisión se gestiona aquí ... las tres ventanas anuales ... (el calendario va en el calendario)" | English word order with "aquí"; "ventanas" calque; "el calendario va en el calendario" does not carry the joke (the retrograde calendar goes into the diary) | "Aquí, incluso la temporada de revisión se gestiona ... los tres periodos anuales ... (el calendario de retrógrados va a la agenda)" |
| 97 | mercury-in-aquarius | "piensa primero en patrones, sostiene posturas ... y discute duro" | Finite verbs with no subject after the colon, where the sibling descriptions list infinitives or nouns; "discute duro" is colloquial; "posturas" became "ideas" to keep the description within 155 characters | "pensar primero en patrones, sostener ideas ... y discutir a fondo" |
| 98 | mercury-in-aquarius | "Empujar una idea es la forma en que" | "Empujar una idea" is a literal "pushing on an idea" | "Presionar una idea es la forma en que" |
| 99 | mercury-in-aquarius | "La señal de que nada es personal:" | "La señal" for "the tell" is a calque | "La prueba de que nada es personal:" |
| 100 | mercury-in-aquarius | "y un sentido del momento torpe en una llamada de pésame." | "Un sentido del momento torpe" attaches "torpe" to "momento" | "y torpeza con los tiempos en una llamada de pésame." |
| 101 | mercury-in-aquarius | "y florece con programas armados por sí mismo," | "Programa" for a curriculum reads as a TV programme (batch 1 row 124); "armados por sí mismo" does not agree | "y florece con temarios que se arma a su medida," |
| 102 | mercury-in-aquarius | "«¿pero por qué?» / «ya contaste esto ...»" | Angle quotes where the live articles use straight ones (two pairs in this file) | ""¿pero por qué?" / "ya has contado esto ..."" |
| 103 | mercury-in-aquarius | "con un dejo de diversión ... Todo se lee como sistemas ... una falla interesante" | "Dejo" and "falla" lean regional; "se lee como" is a calque | "con un toque de diversión ... Todo lo ve como sistemas ... un defecto interesante" |
| 104 | mercury-in-aquarius | "ya contaste esto tres veces" | Regional preterite | "ya has contado esto tres veces" |
| 105 | mercury-in-aquarius | "con un programa que nadie le encargó" | "Programa" for a curriculum reads as a TV programme | "con un temario que nadie le puso" |
| 106 | mercury-in-aquarius | "El patrón de mensajes: días de silencio" | Calque of "the texting pattern" | "Sus mensajes siguen un patrón: días de silencio" |
| 107 | mercury-in-aquarius | "Las salas no son seminarios" | "Sala" for a room of people is a calque | "Las conversaciones no son seminarios" |
| 108 | mercury-in-aquarius | "algunas conversaciones necesitan un cuerpo presente en la sala" | "Un cuerpo presente" evokes a body lying in state ("de cuerpo presente") | "algunas conversaciones necesitan que estés ahí, en persona" |
| 109 | mercury-in-aquarius | "abre una ventana de revisión ... ante nueva evidencia" | "Ventana" calque; "evidencia" for evidence is an anglicism (batch 1 row 74) | "abre un periodo de revisión ... ante datos nuevos" |
| 110 | mercury-in-pisces | "respuestas que llegan de lado / aparece la respuesta de verdad, de lado" | "De lado" is a literal "sideways" (description and opening); the description also had to lose "una" to stay within 155 characters | "respuestas que llegan de refilón / aparece la respuesta de verdad, de refilón" |
| 111 | mercury-in-pisces | "por metáfora y deriva más que por pasos," | "Más que" softens "rather than" | "por metáfora y deriva en lugar de paso a paso," |
| 112 | mercury-in-pisces | "queda frente a Virgo," | "Frente a" can read as "in front of"; the Sagittarius page says "opuesto a" for the same relation | "está opuesto a Virgo," |
| 113 | mercury-in-pisces | "Porque el hilo no corre por rieles fijos." | A thread on rails mixes the Spanish idiom ("perder el hilo") with the English train; "rieles" leans regional | "Porque el hilo no sigue un trazado fijo." |
| 114 | mercury-in-pisces | "Una pausa, más que un empujón, te da la buena versión." | "Más que" softens "rather than" | "Una pausa, y no un empujón, te da la buena versión." |
| 115 | mercury-in-pisces | "toda la sala lo entiende" | "Sala" for the people in the room is a calque | "todo el mundo lo entiende" |
| 116 | mercury-in-pisces | "Esta posición da el mejor brindis de la boda" | "Dar el brindis" is a calque of "gives the toast" | "Esta posición hace el mejor brindis de la boda" |
| 117 | mercury-in-pisces | "un sí dicho en la sala" | "En la sala" is a literal "in the room" | "un sí dicho en el momento" |
| 118 | mercury-in-pisces | "«todavía no lo sé»" | Angle quotes where the live articles use straight ones | ""todavía no lo sé"" |
| 119 | mercury-in-pisces | "tres ventanas al año" | "Ventanas" calque, as in the other Mercury pages | "tres periodos al año" |
| 120 | mercury-in-pisces | "muestra la casa donde se junta el clima." | "Se junta el clima" does not say where the weather gathers | "muestra la casa donde se forma ese clima." |
| 121 | mars-in-aries | "un genio que estalla / ¿Cómo es el genio de Marte en Aries?" | "Un genio" out of context reads as "a genius"; the live Mars article says "mal genio" (description and FAQ question) | "un mal genio que estalla / ¿Cómo es el mal genio de Marte en Aries?" |
| 122 | mars-in-aries | "se dice en la cara y por lo general ya se fue antes de que hayas redactado una respuesta." | The idiom is "decir a la cara"; preterite "se fue" clashes with "hayas redactado" | "se dice a la cara y por lo general ya se ha ido antes de que hayas redactado una respuesta." |
| 123 | mars-in-aries | "La respuesta real necesita las dos cartas." | Calque of "the real answer needs both charts" | "Para una respuesta de verdad hacen falta las dos cartas." |
| 124 | mars-in-aries | "El planeta no ajusta su juego aquí, simplemente lo juega." | English word order with "aquí" | "Aquí el planeta no ajusta su juego; simplemente juega." |
| 125 | mars-in-aries | "empiezan las cosas como otras personas apenas las consideran." | "Apenas" (barely) is not in the English; the sense is that starting comes as easily to them as considering does to others | "empiezan las cosas con la facilidad con que otras personas se las plantean." |
| 126 | mars-in-aries | "y el argumento a favor de esperar pierde por abandono." | "Por abandono" is losing by retiring; the English "by default" is losing by not showing up | "y el argumento a favor de esperar pierde sin llegar a jugar." |
| 127 | mars-in-aries | "y es el mejor de la sala;" | "De la sala" is a literal "in the room" | "y es el mejor de todos;" |
| 128 | mars-in-aries | "El gimnasio lleva la misma firma" | "Firma" for a signature trait is a false friend (batch 1 rows 47, 71, 145) | "En el gimnasio se ve el mismo sello" |
| 129 | mars-in-aries | "Para la cena, quien lo envió lo olvidó de verdad. Quien lo recibió lo va a recordar un año." | "Para la cena ... lo olvidó" mixes the deadline with a preterite; the English is "by dinner ... has forgotten" | "A la hora de cenar, quien lo envió ya lo ha olvidado de verdad. Quien lo recibió lo recordará durante un año." |
| 130 | mars-in-aries | "que le hablen encima" | "Hablar encima" is regional and colloquial | "que le pisen la palabra" |
| 131 | mars-in-aries | "y esperar en cualquiera de sus formas" | The list of "que ..." clauses ends on a bare infinitive | "y tener que esperar, en cualquiera de sus formas" |
| 132 | mars-in-aries | "No archiva, no embosca," | "Emboscar" needs an object; the idiom is "tender emboscadas" | "No archiva, no tiende emboscadas," |
| 133 | mars-in-aries | "por un lugar de estacionamiento" | "Estacionamiento" is regional (batch 1 row 146) | "por un sitio donde dejar el auto" |
| 134 | mars-in-aries | "corre a fondo donde correr gana y se sostiene donde no" | "Donde correr gana" is a calque of "where sprinting wins"; "se sostiene" is not "holds" | "corre a fondo donde correr sirve para ganar y aguanta donde no" |
| 135 | mars-in-aries | "nombrar lo que este genio no hace." | "Este genio" reads as "this genius"; the batch says "mal genio" for temper | "nombrar lo que este mal genio no hace." |
| 136 | mars-in-taurus | "Marte es impulso y temperamento;" | "Temperamento" is temperament; the English "temper" is anger, as the live Mars article puts it | "Marte es el impulso y el enojo;" |
| 137 | mars-in-taurus | "no se dejan apurar / lo apuren (twice)" | "Apurar" reads as finishing off or worrying in Spain (batch 1 row 17); three times on the page | "no se dejan meter prisa / le metan prisa (twice)" |
| 138 | mars-in-taurus | "lo desata un último empujón pequeño más que la ofensa original." | "Más que" softens "rather than" | "lo desata un último empujón pequeño, y no la ofensa original." |
| 139 | mars-in-taurus | "posiciones de agua que leen la paciencia como entrega." | "Leer ... como" is a calque of "read as" | "posiciones de agua que ven en la paciencia una forma de entrega." |
| 140 | mars-in-taurus | "Aquí la lista de pendientes no se achica rápido; se achica para siempre." | "Achicarse" leans regional | "Aquí la lista de pendientes no se reduce rápido; se reduce para siempre." |
| 141 | mars-in-taurus | "y la fecha de entrega puede mirar." | "Puede mirar" is a literal "can watch" | "y la fecha de entrega puede quedarse mirando." |
| 142 | mars-in-taurus | "Nada de eso se ve impresionante" | "Se ve impresionante" is a calque of "looks impressive" | "Nada de eso impresiona" |
| 143 | mars-in-taurus | "La gente alrededor de esta posición" | "La gente alrededor de" is a calque of "people around" | "La gente que rodea a esta posición" |
| 144 | mars-in-taurus | "es total, desconcertante y todos los presentes lo recuerdan" | A clause tacked onto a list of adjectives | "es total y desconcertante, y todos los presentes lo recuerdan" |
| 145 | mars-in-taurus | "Este Marte no perdona tanto como vuelve a asentarse" | Calque of "doesn't so much forgive as" | "Más que perdonar, este Marte vuelve a asentarse" |
| 146 | mars-in-taurus | "las primeras cinco fallas; la sexta" | "Falla" for a failure leans regional | "los primeros cinco fallos; el sexto" |
| 147 | mars-in-taurus | "la terquedad madura en confiabilidad" | "Madurar en" is not a construction; batch 1 settled on "fiabilidad" (row 140) | "la terquedad madura y se vuelve fiabilidad" |
| 148 | mars-in-taurus | "y encaja mejor con" | "Encaja" has no subject after the list | "y este Marte encaja mejor con" |
| 149 | mars-in-gemini | "ni mejor para encontrar la falla de un plan;" | "Falla" for a flaw leans regional | "ni mejor para encontrar el fallo de un plan;" |
| 150 | mars-in-gemini | "El impulso aquí no elige un carril; elige un grupo de carriles." | English word order with "aquí"; "un grupo de carriles" is a literal "cluster" | "Aquí el impulso no elige un carril; elige varios a la vez." |
| 151 | mars-in-gemini | "con la sala" | "Sala" for the people in the room is a calque | "con los presentes" |
| 152 | mars-in-gemini | "veinte minutos afilados" | "Minutos afilados" is a literal "sharp minutes" | "veinte minutos a fondo" |
| 153 | mars-in-gemini | "desde fuera se lee como dispersión" | "Se lee como" is a calque | "desde fuera parece dispersión" |
| 154 | mars-in-gemini | "y, el dato que lo sostiene todo, pelea" | "El dato que lo sostiene todo" is a literal "the load-bearing fact" | "y, dato clave, pelea" |
| 155 | mars-in-cancer | "de costado (four times)" | "De costado" leans regional; the crab image the English plays on is "de lado" in all Spanish (title, FAQ, opening and heading) | "de lado / La pelea de lado" |
| 156 | mars-in-cancer | "'estoy bien'" | Single quotes where the body and the live articles use double ones | ""estoy bien"" |
| 157 | mars-in-cancer | "que hacen que ser directo se sienta seguro." | "Se sienta seguro" is a calque of "feel safe" | "que hacen que ser directo no dé miedo." |
| 158 | mars-in-cancer | "rendir a pedido en una sala hostil." | "A pedido" is regional; "sala" for a room of people is a calque | "rendir por encargo en un ambiente hostil." |
| 159 | mars-in-cancer | "como el clima sobre una costa" | "Clima" for weather is regional (batch 1 row 142) | "como el temporal sobre una costa" |
| 160 | mars-in-cancer | "largas caminatas" | "Caminata" leans regional | "largos paseos" |
| 161 | mars-in-cancer | "El agravio es real y casi siempre legítimo;" | "Casi siempre" is stronger than "usually" | "El agravio es real y por lo general legítimo;" |
| 162 | mars-in-cancer | "El trabajo es un solo traspaso." | "Traspaso" reads as the transfer of a business | "El trabajo es trasladar una sola cosa." |
| 163 | mars-in-cancer | "Cada vez que eso llega" | "Eso llega" is a literal "that lands" | "Cada vez que lo consigues" |
| 164 | mars-in-leo | "un genio con un solo tema / Marte es empuje y genio ... el genio tiene / El genio tiene un solo tema" | "Genio" out of context reads as genius; the live Mars article says "mal genio" (description, FAQ and the first line of "La línea del respeto") | "un mal genio con un solo tema / Marte es el impulso y el mal genio ... el mal genio tiene / El mal genio tiene un solo tema" |
| 165 | mars-in-leo | "el esfuerzo sin público se siente como un fuego" | "Se siente como" is a calque (batch 1 rows 56, 76, 92) | "el esfuerzo sin público le parece un fuego" |
| 166 | mars-in-leo | "La herida de fondo no termina rápido. Las heridas al orgullo dejan cicatriz aquí" | A wound "no termina" is a literal "is not finished"; English word order with "aquí" | "La herida de fondo no se cierra rápido. Aquí las heridas al orgullo dejan cicatriz" |
| 167 | mars-in-leo | "hace que ser conquistado se sienta como ser elegido y no adquirido" | "Se sienta como" is a calque | "hace que la conquista se viva como una elección y no como una adquisición" |
| 168 | mars-in-virgo | "juntos invierten la energía en mejorar:" | "Invertir" is a money word on a consumer page (batch 1 row 38); the English is "spend" | "juntos dedican la energía a mejorar:" |
| 169 | mars-in-virgo | "horas exactas (twice)" | "Horas exactas" drops the date in "timestamps" (FAQ and body) | "fechas y horas (twice)" |
| 170 | mars-in-virgo | "hacia adentro (twice) / desde afuera" | "Adentro" and "afuera" lean regional (batch 1 row 90); three times on the page | "hacia dentro (twice) / desde fuera" |
| 171 | mars-in-virgo | "que oyen la crítica como cuidado (twice)" | "Oír ... como" is a calque of "hear ... as" (FAQ and body) | "que entienden la crítica como cuidado (twice)" |
| 172 | mars-in-virgo | "Le cuesta con cartas que leen la atención al detalle como un ataque." | "Leer ... como" is a calque of "read as" | "Le cuesta con cartas que toman la atención al detalle por un ataque." |
| 173 | mars-in-virgo | "sobre todo como defensa propia." | The idiom is "en defensa propia" | "sobre todo en defensa propia." |
| 174 | mars-in-virgo | "La rutina del gimnasio vive en una hoja de cálculo con notas:" | "Vivir en" is a calque of "lives in" | "La rutina del gimnasio está en una hoja de cálculo con notas:" |
| 175 | mars-in-virgo | "parece ambición desde afuera, y a este Marte le parece perfecto" | "Parece ... parece" in one sentence | "parece ambición desde fuera, y eso a este Marte le viene perfecto" |
| 176 | mars-in-virgo | "Esta posición se enoja como se enojan los editores (con el error," | "Editores" are publishers; the English means people who edit | "Esta posición se enoja como se enojan los correctores (con el error," |
| 177 | mars-in-virgo | "La señal es ... «en realidad» / «esto me enoja»" | "La señal" for "the tell" is a calque; angle quotes where the live articles use straight ones (two pairs in this file) | "Lo delata ... "en realidad" / "esto me enoja"" |
| 178 | mars-in-virgo | "Se han cambiado políticas por menos" | "Políticas" for company policies is a calque | "Se han cambiado normas por menos" |
| 179 | mars-in-libra | "un genio que reúne pruebas / un genio que pelea limpio / ## El genio de tribunal" | "Un genio" out of context reads as "a genius" (description, FAQ and the heading "El genio de tribunal") | "un mal genio que reúne pruebas / un mal genio que pelea limpio / ## Un enojo de tribunal" |
| 180 | mars-in-libra | "La conquista se vuelve elegante y en pareja / la conquista se vuelve elegante y social" | "La conquista" tilts the general "pursuit" toward romance (FAQ and body) | "Su manera de ir tras las cosas se vuelve elegante y en compañía / su manera de ir tras las cosas se vuelve elegante y social" |
| 181 | mars-in-libra | "«llevo un tiempo ...» (twice) / «seguro que fue un descuido» / «No quiero eso»" | Angle quotes where the live articles use straight ones (four pairs in this file) | ""llevo un tiempo ..." (twice) / "seguro que fue un descuido" / "No quiero eso"" |
| 182 | mars-in-libra | "agarrar directo se siente tosco, la misión en solitario se siente incompleta" | "Se siente" twice, a calque of "feels" | "ir directo a lo que quiere le parece tosco, ir en solitario le parece incompleto" |
| 183 | mars-in-libra | "rinde mejor en pareja: el socio fundador" | "En pareja ... la pareja" twice in a line, the first with a romantic tilt; "socio fundador" for co-founder is a calque | "rinde mejor acompañado: el cofundador" |
| 184 | mars-in-libra | "la grosería con un mesero, que te obliguen" | "Mesero" is regional; "te" switches to the reader in a list about this Mars | "la grosería con quien atiende en un restaurante, que lo obliguen" |
| 185 | mars-in-libra | "menos en tu propio límite" | "En tu propio límite" is a literal "at your own boundary" | "menos cuando se trata de tus propios límites" |
| 186 | mars-in-libra | "Sin aval, sin comité de revisión" | "Aval" (loan guarantor) is a money word; the English "co-signer" is figurative | "Sin nadie que lo respalde, sin comité de revisión" |
| 187 | mars-in-libra | "se lleva por delante a toda la sala." | "Sala" for the people in the room is a calque | "se lleva por delante a todos los presentes." |
| 188 | mars-in-libra | "este Marte es el mejor sparring del zodiaco" | "Sparring" is an anglicism; the Mercury in Gemini page already uses fencing for verbal sparring | "este Marte es el mejor compañero de esgrima del zodiaco" |
| 189 | mars-in-scorpio | "le asignó el signo a Plutón / de que la astrología moderna le reasignara el signo" | "Le asignó" drops the "re" of "reassigned"; in the body "le reasignara el signo" makes Mars the indirect object, as if the sign were given to Mars | "reasignó el signo a Plutón / de que la astrología moderna reasignara el signo" |
| 190 | mars-in-scorpio | "Aquí el poder significa resistencia y puntería más que ruido:" | "Más que" for "rather than" softens it to "more than" | "Aquí el poder significa resistencia y puntería, no ruido:" |
| 191 | mars-in-scorpio | "termina proyectos de una década" | "Proyectos de una década" is a literal "decade-long projects" | "termina proyectos que duran una década" |
| 192 | mars-in-scorpio | "¿Cómo maneja Marte en Escorpio una traición?" | "Manejar una traición" follows the English "handle"; the answer itself speaks of "la respuesta" | "¿Cómo responde Marte en Escorpio a una traición?" |
| 193 | mars-in-scorpio | "y esta posición es honesta sobre los plazos." | "Es honesta sobre" is a calque of "is honest about" | "y esta posición dice con franqueza cuánto tarda." |
| 194 | mars-in-scorpio | "posiciones de agua que estén a la altura de su hondura (Cáncer, Piscis)" | Subjunctive makes the water signs a condition, where the English says Cancer and Pisces meet the depth; it also clashed with the indicative "que no se echan atrás" beside it | "posiciones de agua que están a la altura de su hondura (Cáncer, Piscis)" |
| 195 | mars-in-scorpio | "cuando el suelo de encima se mueve." | "El suelo de encima" is awkward | "cuando el suelo que lo cubre se mueve." |
| 196 | mars-in-scorpio | "es Marte con el volumen apagado y la intención al doble." | "El volumen apagado" and "al doble" are clumsy for "the volume removed and the intent doubled" | "es Marte sin volumen y con la intención duplicada." |
| 197 | mars-in-scorpio | "el esfuerzo a la vista se siente como repartir munición." | "Se siente como" is a calque of "feels like" | "mostrar el esfuerzo le parece repartir munición." |
| 198 | mars-in-scorpio | "Este temperamento no estalla; registra." | "Temperamento" is disposition; the English "temper" here is anger, as the FAQ says ("el enojo registra") | "Este enojo no estalla; registra." |
| 199 | mars-in-scorpio | "lo que la gente de afuera interpreta mal," | "De afuera" is regional; the batch uses "fuera" | "lo que la gente de fuera interpreta mal," |
| 200 | mars-in-scorpio | "(una traición, una exposición, una confidencia rota)" | "Una exposición" reads first as an exhibition | "(una traición, quedar expuesto, una confidencia rota)" |
| 201 | mars-in-scorpio | "las pruebas adjuntas y la ruta de escalamiento ya trazada." | "Ruta de escalamiento" is office jargon calqued from "escalation path" | "las pruebas adjuntas y ya decidido a quién acudir después." |
| 202 | mars-in-scorpio | "Aquí el perdón está disponible de verdad;" | "Está disponible" is a calque of "is available"; the FAQ already says "es posible" | "Aquí el perdón es posible de verdad;" |
| 203 | mars-in-scorpio | "Un Marte que trata cada sala como una posible brecha" | "Sala" for any room one is in is a calque | "Un Marte que trata cada lugar como una posible brecha" |
| 204 | mars-in-scorpio | "y la intimidad sigue posponiéndose detrás de la seguridad." | "Posponiéndose detrás de la seguridad" is a literal "rescheduled behind security" | "y la intimidad se sigue aplazando porque la seguridad va primero." |
| 205 | mars-in-scorpio | "Cada herida que se mantiene al día es atención" | "Se mantiene al día" repeats "mantenimiento" in the sentence before and reads as bookkeeping | "Cada herida que se conserva fresca es atención" |
| 206 | mars-in-scorpio | "dice en voz alta "esto se sintió como una prueba porque lo era"" | "Se sintió como" is a calque of "felt like" | "dice en voz alta "esto me pareció una prueba porque lo era"" |
| 207 | mars-in-sagittarius | "impulso que necesita un porqué, franqueza a todo volumen y un enojo que pasa antes de que reacciones." | "Pasa antes de que reacciones" says it is gone before you react at all; the English says before you finish reacting. "Necesita" became "pide" to stay within 155 characters | "impulso que pide un porqué, franqueza a todo volumen y un enojo que pasa mientras aún reaccionas." |
| 208 | mars-in-sagittarius | "¿Cómo es el carácter de Marte en Sagitario cuando se enoja?" | The English asks the same question as Mars in Aries ("What is the ... temper like?"), which the batch words "¿Cómo es el mal genio de ...?" | "¿Cómo es el mal genio de Marte en Sagitario?" |
| 209 | mars-in-sagittarius | "ir a almorzar (twice)" | "Almorzar" is a midmorning snack in much of Spain; "ir a comer" is lunch everywhere (FAQ and body) | "ir a comer (twice)" |
| 210 | mars-in-sagittarius | "que escuche la franqueza como honestidad y no como ataque." | "Escuchar algo como" is a calque of "hears X as Y" | "que entienda la franqueza como honestidad y no como ataque." |
| 211 | mars-in-sagittarius | "Marte en Sagitario no persigue objetos, persigue direcciones." | Drops the English hedge "so much as" and says it never chases objects | "Marte en Sagitario no persigue tanto objetos como direcciones." |
| 212 | mars-in-sagittarius | "Diez minutos después de la explosión ... dentro del radio de la explosión" | "Explosión" twice in one sentence | "Diez minutos después del estallido ... dentro del radio de la explosión" |
| 213 | mars-in-sagittarius | "Los desaires personales casi siempre le rebotan;" | "Casi siempre" is stronger than "mostly" | "Los desaires personales por lo general le rebotan;" |
| 214 | mars-in-sagittarius | "porque para el jueves ya apareció una injusticia más nueva y más interesante." | "Para el jueves ya apareció" needs the future perfect; "más nueva" is clumsy | "porque para el jueves ya habrá aparecido una injusticia más reciente y más interesante." |
| 215 | mars-in-sagittarius | "y necesita un compañero de exploración más que un guardián." | "Más que" for "rather than" softens it to "more than" | "y necesita un compañero de exploración y no un guardián." |
| 216 | mars-in-capricorn | "empuje con paciencia de décadas, enojo frío hecho consecuencia" | "Paciencia de décadas" is more than the English "a decade of patience" | "impulso con paciencia de una década, enojo frío hecho consecuencia" |
| 217 | mars-in-capricorn | "Marte es el empuje y el genio" | "Drive and temper" is "el impulso y el mal genio" elsewhere in the batch and in the live Mars article; "el genio" alone reads as "genius" (the same line in Mars in Leo said "el empuje") | "Marte es el impulso y el mal genio" |
| 218 | mars-in-capricorn | "Los textos clásicos sitúan a Marte en exaltación en Capricornio," | The live Mars article says "exaltado"; "sitúan en exaltación" is stiff | "Los textos clásicos consideran a Marte exaltado en Capricornio," |
| 219 | mars-in-capricorn | "Aquí eso significa fuerza con sentido del momento: el empuje dura décadas, y el enojo espera el momento en que de verdad va a servir." | "Momento" twice in one sentence | "Aquí eso significa fuerza que sabe elegir el momento: el impulso dura décadas y el enojo espera la ocasión en que de verdad va a servir." |
| 220 | mars-in-capricorn | "es empuje con agenda, ese genio poco común que sabe esperar, unido a una ambición todavía menos común que también sabe." | "Ese genio poco común" reads as "that rare genius"; "que también sabe" leaves the verb hanging; "agenda" where the title says "calendario" | "es impulso con calendario: un enojo poco común, que sabe esperar, unido a una ambición todavía menos común que también sabe hacerlo." |
| 221 | mars-in-capricorn | "la fundadora cuyo éxito de la noche a la mañana llevó una hoja de cálculo durante nueve años." | "Su éxito llevó una hoja de cálculo" is a literal "whose success kept a spreadsheet" | "la fundadora cuyo éxito de la noche a la mañana llevaba nueve años anotado en una hoja de cálculo." |
| 222 | mars-in-capricorn | "seguir subiendo cuando los velocistas ya se fueron a casa." | "Cuando ya se fueron" needs the subjunctive for a moment still to come | "seguir subiendo cuando los velocistas ya se hayan ido a casa." |
| 223 | mars-in-capricorn | "la invitación permanente retirada," | "Invitación permanente" is a calque of "standing invitation" | "la invitación abierta retirada," |
| 224 | mars-in-capricorn | "algo estructural se movió, y no va a volver" | Regional preterite for a result still in force | "algo estructural se ha movido, y no va a volver" |
| 225 | mars-in-capricorn | "el descanso se agenda al final y se cancela primero;" | "Agendar" is regional | "el descanso se programa al final y se cancela primero;" |
| 226 | mars-in-capricorn | "alguien que solo confía en lo que se gana puede encontrar extrañamente difícil recibir lo que llega sin ganarse" | "Encontrar difícil" is a calque of "find it hard"; "llega sin ganarse" is ungrammatical | "a alguien que solo confía en lo que se gana le puede costar extrañamente recibir lo que llega sin habérselo ganado" |
| 227 | mars-in-aquarius | "dirigido a la regla más que a quien la hace cumplir." | "Más que" for "rather than" softens it to "more than" | "dirigido a la regla y no a quien la hace cumplir." |
| 228 | mars-in-aquarius | "Los textos antiguos pasan por ella sin marcas especiales, cosa que le sienta bien" | "Pasan por ella sin marcas especiales" is a literal "pass over it without special marks" | "Los textos antiguos no le dan ninguna nota especial, cosa que le sienta bien" |
| 229 | mars-in-aquarius | "resistencia por las causas ... valentía real ante las posturas impopulares ... que es donde está el trabajo" | "Resistencia por las causas" takes the wrong preposition; "valentía ante las posturas impopulares" reads as courage against them, where English means courage to hold them; "que es donde está el trabajo" is literal | "aguante para las causas ... valentía real para sostener posturas impopulares ... que es lo que le queda por trabajar" |
| 230 | mars-in-aquarius | "la regla que ya sobrevivió a sus razones" | Regional preterite for "has outlived" | "la regla que ya ha sobrevivido a sus razones" |
| 231 | mars-in-aquarius | "El temperamento es frío, verbal y estructural," | "Temperamento" is disposition; the English "temper" is anger, as the heading says | "Su enojo es frío, verbal y estructural," |
| 232 | mars-in-aquarius | "este Marte es la primera voz de la reunión que nombra el problema en voz alta." | "Voz" twice in one clause | "este Marte es el primero en la reunión que nombra el problema en voz alta." |
| 233 | mars-in-aquarius | "y no tener nada que darle al ser humano en la cena." | "Al ser humano en la cena" is a literal "the human at dinner" | "y no tener nada que darle a la persona que tiene delante en la cena." |
| 234 | mars-in-pisces | "enojo que se esfuma antes de estallar" | "Antes de estallar" (before it explodes) is not "before it lands" | "enojo que se esfuma sin dar en el blanco" |
| 235 | mars-in-pisces | "el impulso y el genio / El genio tiene las salidas" | "El genio" alone reads as "genius"; the batch says "el mal genio" for temper (FAQ and the body's "El genio tiene las salidas más raras") | "el impulso y el mal genio / Su mal genio tiene las salidas" |
| 236 | mars-in-pisces | "El esfuerzo crece cuando el trabajo significa algo" | "Crece" is weaker than "surges" | "El esfuerzo se dispara cuando el trabajo significa algo" |
| 237 | mars-in-pisces | "El enojo es real y casi siempre está justificado." | "Casi siempre" is stronger than "usually" | "El enojo es real y por lo general está justificado." |
| 238 | mars-in-pisces | "el esfuerzo sigue al sentimiento con total honestidad, trabaja día y noche cuando algo lo conmueve y derrota cualquier sistema de productividad jamás inventado cuando no" | "El esfuerzo ... trabaja día y noche cuando algo lo conmueve" makes the effort the one that works and is moved | "su esfuerzo sigue al sentimiento con total honestidad; cuando algo la conmueve trabaja día y noche, y cuando no, derrota cualquier sistema de productividad jamás inventado" |
| 239 | mars-in-pisces | "se topa con una corriente igual de empatía." | "Una corriente igual de empatía" is unclear | "se topa con una corriente de empatía igual de fuerte." |
| 240 | mars-in-pisces | "sale una inundación de reclamos sin orden alguno" | "Reclamos" is regional | "sale una inundación de quejas sin orden alguno" |
| 241 | mars-in-pisces | "la crueldad hacia quien sea que esté a la vista, que lo amarren" | "Quien sea que esté" is a calque of "whoever"; "amarrar" is regional for "atar" | "la crueldad con cualquiera que tenga a la vista, que lo aten" |
| 242 | mars-in-pisces | "nota lo que carga cada persona en la sala," | "Sala" for the people in the room is a calque | "nota lo que carga cada persona presente," |

Read and kept on purpose:

- The classical standings in the house words: "exilio" for detriment (Mars
  in Taurus, Mars in Libra), "caída" for fall (Mars in Cancer, as on the live
  Moon in Scorpio page) and "exaltado" (Mars in Capricorn, as in the live Mars
  article).
- "enojo" for anger and "mal genio" for temper, the live Mars article's words;
  "costo", as the live articles have it.
- "Pursuit" is "búsqueda" or "ir tras" in general, and "conquista" only in
  the synastry lines of Mars in Leo and Mars in Capricorn, and where Mars in
  Cancer's English says "conquers". "Pareja" in the synastry sections
  translates "partner".
  Nothing is framed for anyone under 18.
- "dos kilos más al mes" (Mars in Taurus) for "five more pounds a month": the
  gym routine is an illustration, not a measurement, and a reader who lifts in
  kilos would not say "2,3 kilos". It rounds down, so it claims no more than
  the English.
- "de lado" on Mars in Cancer (title, first answer, opening and heading),
  where the English plays on the crab, which in Spanish walks "de lado".
  Where "sideways" means indirect without the crab, it became "con rodeos"
  (Mercury in Cancer, row 42) or "de refilón" (Mercury in Pisces, row 110).
- "editores" in Mercury in Scorpio's FAQ ("good therapists and editors"), the
  people who work a text over with its author. Where the English editor
  catches errors (Mercury in Virgo, Mars in Virgo), it became "corrector".
- "auto" (Mars in Aries), as in batch 1 and the live Mercury and third-house
  articles; "fósforo" (Mars in Aries, "like a match"), "grifos" (Mars in
  Virgo, "fixed faucets"), "represa" (Mars in Taurus and Mars in Pisces, the
  dam) and "chisme" (Mars in Aquarius): each understood across Latin America
  and Spain, where the alternatives ("cerilla", "canilla", "presa",
  "cotilleo") are not.
- In the compatibility answers, "posiciones de X que" + indicative asserts
  what the named signs do, as the English does, and "cualquier carta que" +
  subjunctive is the open case. That split was kept on every Mars page; only
  Mars in Scorpio had put the named signs in the subjunctive (row 194).
- "Compara cartas" and "Compara las cartas" both stand as link text; both are
  natural.
- Two descriptions say a little less than their English to stay within 155
  characters: Mars in Scorpio's "contención diaria" for "restraint as daily
  discipline" (the body says "La contención es la disciplina") and Mars in
  Capricorn's "enojo frío" for "cold clean anger" (the heading says "Un enojo
  frío y limpio").
- Description openings: 20 start "Qué significa ... en la carta natal:" and
  four start "{Planeta} en {signo} en la carta natal:" (Mercury in Taurus,
  Mercury in Sagittarius, Mercury in Capricorn, Mars in Aries), as the drafts
  had them; batch 1 and the live Spanish articles use both forms.
- Nothing about money, betting, health or guarantees beyond the English. The
  money words in the drafts ("avales" in Mercury in Libra and Mars in Libra,
  "invierten" in Mars in Virgo) were replaced (rows 66, 186 and 168).

## Page chrome and links

Body links. Each page has three or four body links: the planet article
(`/es/learn/planets/mercury/` or `/es/learn/planets/mars/`), the sign's
Spanish guide (`/es/{sign}/`), the call to action (`/es/mercury-retrograde/`
on every Mercury page, `/es/compatibility/` on every Mars page) and, on five
Mercury pages, `/es/birth-chart/`. That is 77 links to 17 distinct targets.
Checked with `availableLocalesForPath` from `src/lib/i18n`: every target has
a published Spanish page. No body link needed an English target.

Links the page chrome adds (`src/components/learn/LocalizedLearnArticle.astro`,
not changed here):

| Link on every page of this batch | Target | Spanish page? |
|---|---|---|
| Breadcrumb "← Posiciones" | `/learn/placements/` | No |
| Chip "Todas las posiciones" | `/learn/placements/` | No |
| Chips "← {signo}" and "{signo} →" | the same planet in the next and previous sign | Yes, in this batch |
| "Más en {signo}": Mercury or Mars | the other planet of this batch in the same sign | Yes, in this batch |
| "Más en {signo}": Sun, Moon | `sun-in-{sign}`, `moon-in-{sign}` | Yes, since batch 1 (#1423) |
| "Más en {signo}": Venus, Jupiter, Saturn, Uranus, Neptune, Pluto | `/learn/placements/{planet}-in-{sign}/` | No (72 pages, 6 planets by 12 signs) |

So each page carries eight links to pages with no Spanish version: the hub
twice and six other-planet chips, 192 links across the 24 pages, to 73
distinct pages (the hub and the 72 placements). Batch 1's component change
(#1423, merged into this branch with main) sends exactly these to the English
page with `hreflang="en"`, the label "Contenido por ahora en inglés" and the
"EN" tag, never to a noindex "Esta página todavía no está traducida" page.
This job leaves the component alone.

Inbound links. The Spanish Mercury and Mars planet articles each show twelve
"through the signs" chips to `/es/learn/placements/{mercury,mars}-in-{sign}/`.
Before this change they reached the noindex "not translated yet" pages; with
the 24 pages listed in `src/data/learn-translations.json` they reach these
articles, with the same addresses, so those two planet pages' text does not
change. On the 24 Spanish Sun and Moon placements, the Mercury and Mars chips
under "Más en {signo}" went to the English pages with the "EN" tag and now
reach these Spanish articles, so those 24 pages change.

## Integration and build

Main at `7719fce30` (batch 1, #1423, merged) was merged into this branch with
no conflicts. Then:

- `src/data/learn-translations.json`: the 24 pages listed under `es` by their
  English twins' paths, after batch 1's Moon entries, Mercury from Aries to
  Pisces and then Mars. It now lists 70 Spanish Learn pages. Hreflang, the
  Spanish sitemap and the "not translated yet" exclusions read this list, and
  `src/pages/es/learn/placements/[slug].astro` holds it to the published files.
- `src/pages/sitemap.xml.ts`: the 24 new pages take their English twins'
  dates, Mercury 2026-11-07 and Mars 2026-10-16. The localized copies are made
  before the English Mercury pages gain 2026-11-07 for their retrograde card's
  "through 2030" line, which the Spanish card also has, so the new block takes
  each twin's final date. The 24 Spanish Sun and Moon placements take
  2026-12-14, because their Mercury and Mars chips now reach Spanish pages. The
  two Spanish planet pages' chips keep their addresses, so those pages and the
  English twins (whose hreflang changes in the head only) keep their dates.
- No count or test needed a change. The tests and checks that count Spanish
  Learn pages read the list (`scripts/i18n-hreflang-policy.test.ts`,
  `src/strings/breadcrumb-labels.test.ts`, `scripts/check-dist.mjs`).
  `src/data/ai-local-pages.json` lists no placements, and its `--check` passes.

What the build shows, read from `dist/`:

- The 24 pages are indexable Spanish pages, with `lang="es"`, their own
  canonical, an `hreflang="en"` link to the English twin and the twin's
  `hreflang="es"` link back. None shows the fallback text. The sitemap lists
  48 Spanish placements, each new one with its twin's date.
- New pages: 413 links in `<main>`, 192 of them to English pages (the hub
  twice and six other-planet chips on each page), every one with
  `hreflang="en"` and the "EN" tag. None goes to a noindex or missing page.
  72 links reach the Spanish Mercury and Mars pages.
- Spanish Sun and Moon placements: 408 links, 192 to English pages, all
  tagged. None goes to a noindex or missing page. 48 chips (a Mercury and a
  Mars chip on each page) now reach the new Spanish pages.
- The Spanish Mercury and Mars planet articles: their 24 "through the signs"
  chips reach the new pages.

Found by the same scan, not changed here: the ten Spanish planet articles
link to noindex pages that this job does not touch. They link the planets hub
`/es/learn/planets/` 20 times (the breadcrumb and "Todos los planetas") and
the aspect pages `/es/learn/aspects/{conjunction,opposition,square,trine}/`
18 times, from the article text. On Venus through Pluto, the twelve "through
the signs" chips (72 links) go to untranslated placements. The Mercury and
Mars articles carry four of these links each: the hub twice, conjunction and
square. The planet pages' chips and hub link are written into
`LocalizedLearnArticle.astro` directly. Batch 1's English fallback with the
"EN" tag covers the placement pages only.

Checks, on the final tree:

| Check | Result |
|---|---|
| `npm run test:phase1:scope` | Pass, 27 changed paths, protected scope untouched, no allowance asked |
| `npm run test:phase1:evidence` | Pass, 5 tests; build receipt digest unchanged |
| Focused tests (hreflang policy, breadcrumb labels, i18n, local links, sitemap lastmod sources, rendered changes and sections, nav, consumer boundary, search index, hidden past pages) | 221 passed, none skipped |
| `npm run check` | Pass: consumer boundary clear (2957 source files), footer verified, `astro check` 0 errors, 0 warnings, 120 hints |
| `npm run build` | Pass, with its postbuild gates: check-dist, people, i18n English links (3118 localized pages), SEO audit (4748 pages), schema (2277 documents), bundle budgets |
| `node scripts/check-dist.mjs` | Pass, 5825 HTML files, 2277 sitemap URLs, 567 printed Updated dates match |

## Rule checks

- No em or en dash, figure dash or minus sign, no curly quotes and no angle
  quotes in the 24 files (the drafts had angle quotes in six files and
  single quotes in one; the live articles use straight double quotes).
- No English left in the prose.
- Titles 34 to 57 characters, descriptions 147 to 155, four FAQ entries on
  every page, as in the English. Every question opens with "¿", the three
  that start with a statement ("Soy Piscis. ¿...") included.
- `npm run check:consumer-boundary` is clear (2934 source files before the
  merge of main, 2957 after).
- `published` and `updated` stay at the drafts' 2026-11-15, as batch 1 and
  the earlier batches kept them.

## What an AI review cannot catch

- How a native reader hears rhythm, humour and register, and whether the
  playful lines (Mars in Libra's case file, Mars in Sagittarius's sieve,
  Mercury in Taurus's "silencio con mejor postura", Mercury in Capricorn's
  "Sobre su palabra se puede construir") land in each country.
- Regional preferences a reader from a given country would still change.
  This pass moved away from words that read badly or narrowly in Spain
  ("apurar", "agendar", "estacionamiento", "almorzar" for lunch, "achicar",
  "reclamo", "mesero") and from Spain-only words too, but a reader in Mexico,
  Argentina or Spain will each find a word they would say differently.
- Whether the astrology terms match what Spanish-speaking astrologers say in
  practice ("posición" for placement, "exilio" for detriment, "periodos" for
  the retrograde spells).

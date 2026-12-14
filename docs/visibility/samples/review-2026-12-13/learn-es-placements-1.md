# Spanish Learn placements, batch 1: editorial review, 2026-12-13

Job: ZOD-494. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Spanish for Latin America and Spain, tú). It did not write the
drafts. This is not a native speaker's read; a native review is still owed.

## What was read

Twenty-three placement articles, each read in full (frontmatter, FAQ and
body) next to its English twin in `src/content/learn/placements/`. The drafts
came from `drafts/learn-i18n/es/placements/` on `drafts/learn-i18n-es`,
copied with `git show`; that branch was not checked out or changed. The first
commit of this job holds the 23 files byte for byte as drafted, so the review
commit shows every change.

| Spanish page | English source |
|---|---|
| `/es/learn/placements/sun-in-aries/` | `/learn/placements/sun-in-aries/` |
| `/es/learn/placements/sun-in-taurus/` | `/learn/placements/sun-in-taurus/` |
| `/es/learn/placements/sun-in-gemini/` | `/learn/placements/sun-in-gemini/` |
| `/es/learn/placements/sun-in-cancer/` | `/learn/placements/sun-in-cancer/` |
| `/es/learn/placements/sun-in-leo/` | `/learn/placements/sun-in-leo/` |
| `/es/learn/placements/sun-in-virgo/` | `/learn/placements/sun-in-virgo/` |
| `/es/learn/placements/sun-in-libra/` | `/learn/placements/sun-in-libra/` |
| `/es/learn/placements/sun-in-scorpio/` | `/learn/placements/sun-in-scorpio/` |
| `/es/learn/placements/sun-in-sagittarius/` | `/learn/placements/sun-in-sagittarius/` |
| `/es/learn/placements/sun-in-capricorn/` | `/learn/placements/sun-in-capricorn/` |
| `/es/learn/placements/sun-in-aquarius/` | `/learn/placements/sun-in-aquarius/` |
| `/es/learn/placements/sun-in-pisces/` | `/learn/placements/sun-in-pisces/` |
| `/es/learn/placements/moon-in-aries/` | `/learn/placements/moon-in-aries/` |
| `/es/learn/placements/moon-in-taurus/` | `/learn/placements/moon-in-taurus/` |
| `/es/learn/placements/moon-in-gemini/` | `/learn/placements/moon-in-gemini/` |
| `/es/learn/placements/moon-in-cancer/` | `/learn/placements/moon-in-cancer/` |
| `/es/learn/placements/moon-in-leo/` | `/learn/placements/moon-in-leo/` |
| `/es/learn/placements/moon-in-virgo/` | `/learn/placements/moon-in-virgo/` |
| `/es/learn/placements/moon-in-libra/` | `/learn/placements/moon-in-libra/` |
| `/es/learn/placements/moon-in-sagittarius/` | `/learn/placements/moon-in-sagittarius/` |
| `/es/learn/placements/moon-in-capricorn/` | `/learn/placements/moon-in-capricorn/` |
| `/es/learn/placements/moon-in-aquarius/` | `/learn/placements/moon-in-aquarius/` |
| `/es/learn/placements/moon-in-pisces/` | `/learn/placements/moon-in-pisces/` |

No live Spanish file was replaced. The live Moon in Scorpio page
(`/es/learn/placements/moon-in-scorpio/`) was read as the house model for
headings, FAQ wording and link style; the independent review later found one
FAQ answer on it hedged differently from its English, fixed in this change
(see "Fixes after the independent review").

## Facts checked against the English

All match. The Sun's dates in each Sun FAQ: Aries about 21 March to 19 April
(from the March equinox), Taurus 20 April to 20 May, Gemini 21 May to 20 June,
Cancer 21 June to 22 July (from the June solstice), Leo 23 July to 22 August,
Virgo 23 August to 22 September, Libra 23 September to 22 October (from the
September equinox), Scorpio 23 October to 21 November, Sagittarius
22 November to 21 December, Capricorn 22 December to 19 January (from the
December solstice), Aquarius 20 January to 18 February, Pisces 19 February to
20 March (to the March equinox), each with the boundary moving by a day with
the year. The standings the English names: the Sun rules Leo, sits among its
best places in Aries, has an uphill seat in Libra in the old texts and sits
opposite its own sign in Aquarius; the Moon rules Cancer (one of the
strongest seats in the chart), ranks in Taurus about as high as the classical
tradition ranks anything, and has one of its harder seats in Capricorn,
opposite Cancer. The Moon changes sign about every two and a half days in every Moon
FAQ, and each page's share of birthdays the date alone settles is its own
English page's (see "Read and kept on purpose"). The numbers in the bodies
(ten thousand hours, two hundred people, ninety per cent, nine at night,
three in the morning, six in the evening, a five-year horizon, fifty against
fifteen, a decade, three weeks, Thursday, four other people) are all the
English ones. Every page has four FAQ entries and three sections, as its
English twin does. El Sol keeps masculine agreement and la Luna feminine
agreement throughout.

## Findings and changes

### Made in every file

- The opening paragraph linked the planet article (the English glossary link
  retargeted to `/es/learn/planets/sun/` or `/es/learn/planets/moon/`), and
  the first section linked the same article again. The opening link was
  removed in 22 files, keeping one link to the planet article in "Cómo se
  nota", as the live Moon in Scorpio page does. In Sun in Libra the doubled
  link was to the Libra guide; the opening one was removed.
- Section headings "Cómo se manifiesta" and "El punto de crecimiento" became
  "Cómo se nota" and "Lo que queda por aprender" (23 files each), the live
  Moon in Scorpio headings. The third heading is each article's own.
- `draft: false` added after `updated`, as the live Spanish files carry it
  (the schema default is the same, so nothing changes in behaviour).
- Moon pages: the FAQ "¿Necesito mi hora de nacimiento para saber mi signo
  lunar?" became "¿Necesito la hora de nacimiento ...?" and "calculadora del
  signo lunar" became "calculadora de signo lunar" (11 files), matching the
  live Moon in Scorpio page and the button the page itself shows.
- Sun pages: the FAQ "¿Por qué no me siento X?" or "... como alguien de X?"
  became "¿Por qué no me siento de X?" in all 12, the usual Spanish ("ser de
  Aries").

### Each finding

Text as drafted, the problem and the change. Several files repeat a pattern
(the boundary "se corre", "borde", "se lee como", "sala" for the people in a
room); each occurrence is listed where it was changed.

Counts: 156 numbered findings below. With the doubled planet link in the
other 21 files and one Moon FAQ question aligned with its siblings, the first
pass logged 178. Two more were in the page chrome ("Page chrome and links")
and nine came from the independent review ("Fixes after the independent
review"); three of those nine revise a change made here (rows 41, 61 and
137, which show the final text). The re-review added one on the live Moon in
Scorpio page, 190 in all.

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | sun-in-aries | "por qué se oculta tras un ascendente sereno" | Dropped "can": the English says it can hide | "por qué puede ocultarse tras un ascendente sereno" |
| 2 | sun-in-aries | "el límite exacto se corre un día" | "Correrse" reads as vulgar in Spain | "el límite exacto se mueve un día" |
| 3 | sun-in-aries | "Si naciste en el borde" | "On the edge" calque; the boundary between signs is "el límite" | "Si naciste en el límite" |
| 4 | sun-in-aries | "entre los mejores puestos del Sol" | "Puestos" for chart positions is a calque of "seats" | "entre las mejores posiciones del Sol" |
| 5 | sun-in-aries | "se deja ver igual en el tiempo de recuperación" | Colloquial "igual" (anyway) reads as "equally" in Spain | "se deja ver de todos modos" |
| 6 | sun-in-aries | "el tropiezo que a otros los deja tirados un mes" | "Dejar tirado" means to let someone down in Spain, not to flatten | "el revés que a otros los tumba un mes" |
| 7 | sun-in-aries | "Cualquier cosa que de verdad esté sin empezar cuenta." | English word order | "Cuenta cualquier cosa que de verdad esté por empezar." |
| 8 | sun-in-aries | "no es un estado de ánimo aquí, es combustible" | English word order ("isn't a mood here") | "aquí, ... no es un estado de ánimo, es combustible" |
| 9 | sun-in-aries | "Un Sol en Aries estacionado en uno de esos" | "Estacionado" for "parked" is a calque | "Un Sol en Aries metido en uno de esos" |
| 10 | sun-in-aries | "los roles que son todo cuidado y nada de lanzamiento" | Literal; "roles" reads as an anglicism | "los puestos en los que todo es cuidar y nada es lanzar" |
| 11 | sun-in-aries | "confundiendo el desgaste de la novedad con un veredicto" | Gerund calque | "y confunde el fin de la novedad con un veredicto" |
| 12 | sun-in-aries | "quedarse hasta atravesarla es su propia forma de audacia" | Calque of "its own kind of daring"; "atravesarla" strains | "quedarse hasta el final es una audacia en sí misma" |
| 13 | sun-in-aries | "para verlo ubicado y para revisar qué le entrega el resto de la carta a este motor para que lo conduzca" | Literal and wordy | "para ver dónde cae y qué le da el resto de la carta a este motor para mover" |
| 14 | sun-in-taurus | "Tauro la construye para la constancia" | Calque of "builds it for consistency" | "Tauro la construye sobre la constancia" |
| 15 | sun-in-taurus | "un instinto fiable para lo que se siente bien y dura" | "Sentirse bien" is said of people, not things (twice: FAQ and body) | "para lo que da gusto y perdura" |
| 16 | sun-in-taurus | "¿Por qué no me siento Tauro?" | Inconsistent with the Aries FAQ and with usage ("ser de Tauro") | "¿Por qué no me siento de Tauro?" |
| 17 | sun-in-taurus | "cuando alguien intenta apurarte" | "Apurar" means to finish off or to worry in Spain | "cuando alguien intenta acelerarte" |
| 18 | sun-in-taurus | "con el límite corriéndose un día ... en el borde del signo" | "Correrse" vulgar in Spain; "borde" calque | "con el límite moviéndose un día ... en el límite del signo" |
| 19 | sun-in-taurus | "el oficio en su hora diez mil" | Literal | "el oficio que ya lleva diez mil horas" |
| 20 | sun-in-taurus | "y se vuelve mueble" | Missing article; reads clipped | "y se vuelve un mueble más" |
| 21 | sun-in-gemini | "“No me siento Géminis”" | Curly quotes where the live articles use straight ones; "ser de Géminis" is the idiom | ""No me siento de Géminis"" |
| 22 | sun-in-gemini | "una sala que todavía no ha leído" | Calque of "a room it hasn't read" | "un ambiente que todavía no ha descifrado" |
| 23 | sun-in-gemini | "el aburrimiento es un diagnóstico" | "Diagnostic" means it tells you something; "un diagnóstico" is the doctor's verdict | "el aburrimiento es un síntoma" |
| 24 | sun-in-gemini | "una pregunta nueva, no una dirección nueva" | "Dirección" is ambiguous (direction or street address); the English means moving house | "una pregunta nueva, no una mudanza" |
| 25 | sun-in-gemini | "los signos de una cosa a la vez" | Clipped calque of "the one-thing-at-a-time signs" | "los signos que hacen una sola cosa a la vez" |
| 26 | sun-in-gemini | "Sin examinarse, un Sol en Géminis" | Calque of "left unexamined" | "Si no se lo plantea, un Sol en Géminis" |
| 27 | sun-in-gemini | "la sospecha privada de ser un fraude que viene con ella" | "Que viene con ella" attaches to "fraude" in this order | "la sospecha íntima, que viene con ella, de ser un fraude" |
| 28 | sun-in-cancer | "a la que la gente se confía rápido" | "Confiarse a" is to entrust oneself; the English is "confide in" | "con la que la gente se sincera enseguida" |
| 29 | sun-in-cancer | "Los cumpleaños en el límite se mueven un día según el año" | Says the birthdays move; it is the boundary that moves | "Para los cumpleaños en el límite, la fecha de cambio se mueve un día según el año" |
| 30 | sun-in-cancer | "Sostiene a las personas y deja que ese mantenimiento hable por él" | "Mantenimiento" of people reads as machinery | "Se ocupa de las personas y deja que ese trabajo hable por él" |
| 31 | sun-in-cancer | "haga el tiempo emocional lo que haga" | "Tiempo" is ambiguous (time or weather); the series uses "clima" | "haga el clima emocional lo que haga" |
| 32 | sun-in-cancer | "una vida dedicada a ello puede sentirse extrañamente descentrada" | "Una vida puede sentirse" is a calque | "puede parecer extrañamente descentrada" |
| 33 | sun-in-cancer | "una empresa de doscientas personas llevada como si fuera uno" | "Uno" has to reach back two clauses for "hogar" | "llevada como un hogar" |
| 34 | sun-in-cancer | "quería a quien operaba desde el principio" | Ambiguous order: reads as "whoever operated from the start" | "quería desde el principio a quien estaba detrás" |
| 35 | sun-in-cancer | "mira dónde se presenta el cuidado a cumplir su turno" | Literal "reports for duty" | "mira dónde entra de servicio el cuidado" |
| 36 | sun-in-leo | "ascendente Leo (twice)" | The Cancer FAQ and the live rising pages say "ascendente en" | "ascendente en Leo" |
| 37 | sun-in-leo | "aunque las maneras exteriores sean modestas" | Calque of "outer manner" | "aunque por fuera se muestre con modestia" |
| 38 | sun-in-leo | "y de en qué se invierta ese encaje" | "Invertir" is a money word on a consumer page; the English is "spent on" | "y de en qué se emplee ese encaje" |
| 39 | sun-in-leo | "no solo se le nota" | Means "it is not only visible on them", not "not merely noticed" | "no solo se repara en su presencia" |
| 40 | sun-in-leo | "quien acapara el reflector" | "Reflector" for spotlight is regional | "quien acapara toda la atención" |
| 41 | sun-in-leo | "## Lo que paga ser visto" | Reverses the sense: the English is what being seen pays for | "## Lo que se gana al ser visto" (revised after the independent review) |
| 42 | sun-in-leo | "“miren lo que hicimos”" | Curly quotes; "miren" is regional (ustedes) | ""esto lo hicimos nosotros"" |
| 43 | sun-in-leo | "Rara vez alguien hace el inventario ... hasta que deja de hacerlo" | "Deja de hacerlo" points to the inventory, not to what the Leo gave | "Casi nadie hace inventario ... hasta que deja de aportarlo" |
| 44 | sun-in-virgo | "y cómo lo no pulido también cuenta." | Dropped "as done", which leaves "cuenta" hanging | "y cómo lo no pulido también cuenta como hecho (description reworded to stay at 146 characters)" |
| 45 | sun-in-virgo | "Es la manera en que esta posición quiere (FAQ and body)" | "Quiere" alone reads as "wants"; the English is "loves" | "Es su forma de querer / Es la forma de querer de esta posición" |
| 46 | sun-in-virgo | "¿Por qué no me siento como alguien de Virgo?" | Inconsistent with the other Sun FAQs | "¿Por qué no me siento de Virgo?" |
| 47 | sun-in-virgo | "la firma real es la precisión de la atención (FAQ and body)" | "Firma" for "signature" (trait) is a calque | "la verdadera seña de identidad es la precisión de la atención" |
| 48 | sun-in-virgo | "con el límite corriéndose ... en el borde" | "Correrse" vulgar in Spain; "borde" calque | "con el límite moviéndose ... en el límite" |
| 49 | sun-in-virgo | "la amiga que va con las últimas fuerzas" | Unidiomatic for "running on fumes" | "la amiga que ya no puede más" |
| 50 | sun-in-virgo | "se agria en ansiedad" | "Agriarse en" is not a construction | "se agria y se vuelve ansiedad" |
| 51 | sun-in-virgo | "soltar la versión al noventa por ciento de cosas cuyo décimo faltante solo ella podía ver" | "Décimo faltante" is a calque and hard to parse | "dar por buena la versión al noventa por ciento de las cosas, esas a las que les falta un diez por ciento que solo ella veía" |
| 52 | sun-in-libra | "¿Por qué no me siento Libra?" | Inconsistent with the other Sun FAQs | "¿Por qué no me siento de Libra?" |
| 53 | sun-in-libra | "Si puedes decir qué prefiere cada persona presente menos tú, es la posición" | "Puedes" for "can name" and a missing subject | "Si sabes decir qué prefiere cada una de las personas presentes, salvo tú, eso es la posición" |
| 54 | sun-in-libra | "con el día y la noche exactamente parejos" | "Parejo" leans regional | "exactamente igualados" |
| 55 | sun-in-libra | "Los cumpleaños en los bordes se mueven un día según el año" | Says the birthdays move; it is the boundary | "Para los cumpleaños en el límite, la fecha de cambio se mueve un día según el año" |
| 56 | sun-in-libra | "sopesar a solas se siente como escuchar solo la mitad del caso" | "Se siente como" calque; "caso" for a legal case reads oddly | "sopesar a solas es como escuchar solo a una de las partes" |
| 57 | sun-in-libra | "Un trabajo que lo empareje con interlocutores agudos siempre le irá mejor que uno que..." | Wrong subject: the work does not do better, the Sun does | "A este Sol siempre le irá mejor un trabajo que lo empareje con interlocutores agudos que uno que..." |
| 58 | sun-in-libra | "pide primero" | Without context, "order first" does not read as ordering at a table | "pide tú primero en la mesa" |
| 59 | sun-in-scorpio | "Sol en Escorpio frente a ascendente Escorpio: ¿cuál es la diferencia? ... ascendente Libra" | Three different patterns for the same question across Cancer, Leo and Scorpio; "ascendente en" is the form the site uses | "Sol en Escorpio y ascendente en Escorpio: ¿en qué se diferencian? ... ascendente en Libra (Cancer and Leo aligned the same way)" |
| 60 | sun-in-scorpio | "El ascendente Escorpio es la lectura de superficie" | Calque of "the surface read" | "El ascendente en Escorpio es lo que se ve en la superficie" |
| 61 | sun-in-scorpio | "la charla trivial es inexistente por gusto" | Stiff; "por gusto" attaches badly | "la charla trivial queda fuera por elección propia" (revised after the independent review) |
| 62 | sun-in-scorpio | "es la versión de esta posición de sentirse vista" | Calque of "this placement's version of being seen" | "es la forma que tiene esta posición de sentirse vista" |
| 63 | sun-in-scorpio | "las relaciones vistas con la resolución de un resumen de momentos destacados" | Literal "highlight-reel resolution" | "las relaciones que nunca pasan del resumen de los mejores momentos" |
| 64 | sun-in-scorpio | "para verla en su lugar" | "La" points to the intensity; the English means the Sun placed | "para ver dónde está" |
| 65 | sun-in-sagittarius | "y el compromiso cuando trae ventana" | Telegraphic; drops "how commitment works" | "y cómo funciona el compromiso si tiene una ventana" |
| 66 | sun-in-sagittarius | "apunta en vez de quedarse estacionado" | "Estacionado" for "parked" is a calque | "apunta en vez de quedarse quieto" |
| 67 | sun-in-sagittarius | "la comezón de un marco más amplio, la pregunta "¿para qué es todo esto?" llegando puntual" | Gerund calque; "comezón" leans regional | "las ganas de un marco más amplio, la pregunta "¿para qué es todo esto?", que llega puntual" |
| 68 | sun-in-sagittarius | "con el corrimiento habitual de un día" | Regional; same root as "correrse" | "con el desplazamiento habitual de un día" |
| 69 | sun-in-sagittarius | "¿Los Soles en Sagitario le temen al compromiso?" | Singular clitic with a plural subject (the answer had been fixed, the question had not) | "¿Los Soles en Sagitario temen al compromiso? / Temen a los techos bajos" |
| 70 | sun-in-sagittarius | "cuando trae ventana (twice)" | Unidiomatic "trae" without article | "cuando tiene una ventana" |
| 71 | sun-in-sagittarius | "la firma propia del Sol ahí" | "Firma" for "signature" is a calque | "el sello propio del Sol ahí" |
| 72 | sun-in-capricorn | "Busca el núcleo capricorniano en el arco largo" | "Arco largo" is a calque of "the long arc" | "Busca el Capricornio de fondo en la trayectoria larga" |
| 73 | sun-in-capricorn | "Los cumpleaños en el límite se mueven un día según el año" | Says the birthdays move; it is the boundary | "Para los cumpleaños en el límite, la fecha de cambio se mueve un día según el año" |
| 74 | sun-in-capricorn | "entra esfuerzo, sale evidencia / contrastado con la evidencia / otra clase de evidencia" | "Evidencia" for "evidence" (proof) is an anglicism in this sense | "salen pruebas / contrastado con los hechos / otra clase de pruebas" |
| 75 | sun-in-capricorn | "Lo que se lee como reserva" | Calque of "what reads as" | "Lo que parece reserva" |
| 76 | sun-in-capricorn | "Si la ambición nunca se siente como "empuje" desde dentro" | "Se siente como" calque and English word order | "Si desde dentro la ambición nunca parece "empuje"" |
| 77 | sun-in-capricorn | "Que cuenten contigo no es una carga aquí" | English word order ("isn't a burden here") | "Aquí, que cuenten contigo no es una carga" |
| 78 | sun-in-capricorn | "la posición se lee con la misma claridad / se lee como una avería" | "Leerse" for "read as" is a calque | "se reconoce con la misma claridad / se vive como una avería" |
| 79 | sun-in-aquarius | "¿Por qué no me siento como alguien de Acuario?" | Inconsistent with the other Sun FAQs | "¿Por qué no me siento de Acuario?" |
| 80 | sun-in-aquarius | "esa es la posición, funcionando en silencio" | Gerund calque of "that is the placement, running quietly" | "eso es la posición, que trabaja en silencio" |
| 81 | sun-in-aquarius | "En la práctica eso se lee como originalidad" | Calque of "reads as" | "En la práctica eso se traduce en originalidad" |
| 82 | sun-in-aquarius | "suele ser quien observa la sala con más acierto ... medio paso afuera" | "Sala" for "room" (the people in it) is a calque; "afuera" leans regional | "suele observar el grupo con más acierto que nadie ... medio paso fuera" |
| 83 | sun-in-aquarius | "presente en cuerpo y del todo en otra parte" | Literal; reads as if the body were elsewhere too | "presente en cuerpo y con la cabeza en otra parte" |
| 84 | sun-in-aquarius | "la soledad que los datos no dejan de reportar" | "Reportar" for "report" is an anglicism | "no dejan de señalar" |
| 85 | sun-in-pisces | "imaginación como punto de partida" | Changes the sense: the English is "the default setting" | "imaginación de serie" |
| 86 | sun-in-pisces | "¿Por qué no me siento como alguien de Piscis?" | Inconsistent with the other Sun FAQs | "¿Por qué no me siento de Piscis?" |
| 87 | sun-in-pisces | "el límite se corre un día ... en el borde" | "Correrse" vulgar in Spain; "borde" calque | "el límite se mueve un día ... en el límite" |
| 88 | sun-in-pisces | "fabrica angustia con el mismo oficio" | "Oficio" twice in three lines with two meanings | "con el mismo esmero" |
| 89 | sun-in-pisces | "La versión madura agenda la puerta cerrada ... no como derrumbe sino como orden" | "Agendar" is regional; "como orden" is unclear | "La versión madura planifica la puerta cerrada ... no como derrumbe sino para poner orden" |
| 90 | moon-in-aries | "Desde afuera se lee como impaciencia; desde adentro" | Calque of "reads as"; "desde adentro" leans regional (the 1 December review changed it the same way) | "Desde fuera parece impaciencia; desde dentro" |
| 91 | moon-in-aries | "una frase sencilla llega como respeto (FAQ and body)" | "Llegar como" calque of "lands as"; "plain" here means direct | "una frase directa se recibe como respeto" |
| 92 | moon-in-aries | "Actuar al instante se siente como fortaleza" | "Se siente como" calque | "Actuar al instante parece fortaleza" |
| 93 | moon-in-taurus | "Una [Luna](/es/learn/planets/moon/) en Tauro consulta al cuerpo antes de consultar la historia" | Doubled link; "la historia" reads as history, the English is "the story" (the narrative) | "Una Luna en Tauro consulta al cuerpo antes que al relato" |
| 94 | moon-in-taurus | "¿Es buena posición la Luna en Tauro?" | Missing article; other FAQs ask "¿... es una posición ...?" | "¿La Luna en Tauro es una buena posición?" |
| 95 | moon-in-taurus | "En la práctica eso se lee como una calma duradera / no se lee aquí como romance; se lee como daños" | "Leerse como" calque (three times) | "se traduce en una calma duradera / aquí no se vive como romance; se vive como daños" |
| 96 | moon-in-taurus | "se resisten a la prisa exactamente en la medida en que tú las apuras" | "Apurar" is regional in this sense; heavy construction | "cuanto más las apresuras, más se resisten" |
| 97 | moon-in-taurus | "la lista de canciones que no cambia desde la secundaria" | "Secundaria" names a school level that differs by country | "desde la adolescencia" |
| 98 | moon-in-taurus | "El hogar es la obra de vida de esta posición" | Calque of "life work" | "El hogar es la obra de toda una vida para esta posición" |
| 99 | moon-in-gemini | "y silencios nunca neutros" | Telegraphic; drops "why" | "y por qué el silencio nunca es neutro (description reworded to 148 characters)" |
| 100 | moon-in-gemini | "desde afuera eso puede parecer que pasa por encima" | Broken construction ("eso puede parecer que") | "desde fuera puede parecer que solo roza la superficie" |
| 101 | moon-in-gemini | "un pedido de soluciones / un pedido de material nuevo" | "Pedido" means an order in Spain | "una petición" |
| 102 | moon-in-gemini | "La fecha sola alcanza ... no alcanza" | "Alcanzar" for "be enough" is regional | "basta / no basta" |
| 103 | moon-in-gemini | "La [calculadora del signo lunar](/es/moon-sign/) determina el tuyo" | "El tuyo" has no antecedent (the sentence before is about la Luna) | "La [calculadora de signo lunar](/es/moon-sign/) determina tu signo lunar" |
| 104 | moon-in-gemini | "interrumpirlo con un arreglo" | "Arreglo" reads as a repair or a deal | "interrumpirlo con una solución" |
| 105 | moon-in-gemini | "capaz de nombrar lo pesado en una sala" | "Nombrar" twice in a line; "sala" calque | "capaz de decir en voz alta lo que pesa en el ambiente" |
| 106 | moon-in-cancer | "el signo que rige (description)" | Reads as if Cancer rules something | "la Luna en el signo que rige" |
| 107 | moon-in-cancer | "¿Las Lunas en Cáncer son cambiantes de humor?" | Stiff construction | "¿Las Lunas en Cáncer tienen cambios de humor?" |
| 108 | moon-in-cancer | "Las amabilidades de hace una década ... ninguna con fecha de vencimiento" | "Amabilidades" is odd in the plural; "fecha de vencimiento" is regional | "Los gestos amables de hace una década ... unos y otras archivados, a mano, sin caducar nunca" |
| 109 | moon-in-cancer | "se agria en preocupación" | Calque of "curdles into" | "se agria hasta convertirse en preocupación" |
| 110 | moon-in-cancer | "la gente administrada termina por irse" | "Administrada" reads as bookkeeping | "la gente a la que se maneja termina por irse" |
| 111 | moon-in-cancer | "anticipando necesidades ... y doliéndose luego cuando" | Gerund chain copied from English | ": se anticipa a necesidades ... y luego le duele que" |
| 112 | moon-in-cancer | "el movimiento más seguro disponible" | Calque of "the safest move available" | "el paso más seguro que tenía" |
| 113 | moon-in-cancer | "la posición en sí ... la lee ... no alcanza para decidir" | "La posición en sí" is a calque; "alcanza" regional | "Si todavía no has comprobado dónde está tu Luna ... no basta para decidir" |
| 114 | moon-in-leo | "Tienen una escala honesta." | Calque of "They're scaled honestly"; unclear | "Expresan lo que sienten a escala real." |
| 115 | moon-in-leo | "Las palabras tranquilizadoras vagas rebotan" | Two stacked adjectives, English order | "Las frases vagas para tranquilizar rebotan" |
| 116 | moon-in-leo | "Todo lo devuelve multiplicado por dos." | Arithmetic for an idiom | "Lo devuelve todo por partida doble." |
| 117 | moon-in-leo | "el combustible es ser disfrutada, a la vista y en concreto" | Passive calque of "being enjoyed" | "el combustible es sentir que las personas que esta Luna ha elegido disfrutan de ella, de forma visible y concreta" |
| 118 | moon-in-leo | "recibirá igualmente toda la hospitalidad, porque recibir en casa" | "Recibir" twice in a line | "tendrá igualmente toda la hospitalidad" |
| 119 | moon-in-leo | "dejándose ver cansada ... y descubriendo que la sala sigue cálida" | Gerunds after a colon; "sala" for "room" (people) | "dejarse ver cansada ... y descubrir que el ambiente sigue siendo cálido" |
| 120 | moon-in-leo | "que hace falta el reloj" | "El reloj" for "the clock" (birth time) is opaque | "que hace falta la hora de nacimiento" |
| 121 | moon-in-virgo | "una cocina que vuelve a quedar en cero" | Calque of "restored to zero" | "una cocina que vuelve a quedar como nueva" |
| 122 | moon-in-virgo | "Ese escaneo es la preocupación." | Technical calque of "scan" | "Ese repaso constante es la preocupación." |
| 123 | moon-in-virgo | "preguntar si ya comiste / *¿ya comiste?*" | Preterite of one region; neutral form preferred | "preguntar si has comido / *¿has comido?*" |
| 124 | moon-in-virgo | "es la mitad del programa" | "Programa" for "curriculum" reads as a TV programme | "es la mitad del aprendizaje" |
| 125 | moon-in-virgo | "jubila el autoenjuiciamiento. Deja que un sentimiento sea acompañado" | Coined noun; passive calque of "be witnessed" | "deja de ser su propia fiscal. Deja que otros vean lo que siente" |
| 126 | moon-in-libra | "El remedio no es menos amabilidad. Es decir la verdad antes." | "Es decir" reads as "that is to say": the sentence misparses | "Es ser sincera más pronto." |
| 127 | moon-in-libra | "Una [Luna](/es/learn/planets/moon/) en Libra entra a una sala" | Doubled link to the Moon article; "sala" for a room of people is a calque | "Una Luna en Libra entra en una habitación" |
| 128 | moon-in-libra | "equilibra por instinto salas ... mantiene la sala en calma, y una sala en calma" | "Sala" for "room" (the people in it) is a calque | "ambientes / el ambiente en calma" |
| 129 | moon-in-libra | "que procese las cosas en voz alta con ella, que mantenga las cosas justas de verdad" | "Cosas" twice; calque of "keeps things fair" | "que piense en voz alta con ella, que sea justa de verdad" |
| 130 | moon-in-libra | "Aunque viva sola, aun así convoca" | Doubled concession | "Aunque viva sola, convoca" |
| 131 | moon-in-libra | "Procesa conversando las cosas con alguien (no narrándoselas" | Gerund order and "narrar" for "narrating at" | "Procesa las cosas hablándolas con alguien (no contándoselas" |
| 132 | moon-in-libra | "Esperó, acumulando peso." | Gerund calque | "Esperó y fue ganando peso." |
| 133 | moon-in-libra | "la sala más equilibrada es aquella donde su propio peso está de verdad en la balanza" | Same "sala" calque | "el ambiente más equilibrado es aquel en el que su propio peso también está en la balanza" |
| 134 | moon-in-sagittarius | "como para parecer sobrevivible" | Anglicism ("survivable") | "como para parecer llevadero" |
| 135 | moon-in-sagittarius | "el humor de verdad digieren el dolor; ... en lugar de digerirlo" | "Digerir" twice in one sentence | "ayudan a asimilar el dolor" |
| 136 | moon-in-sagittarius | "reacomodar los muebles" | Regional verb | "mover los muebles" |
| 137 | moon-in-sagittarius | "un pasaje ya comprado" | "Pasaje" is regional for a ticket | "una reserva ya hecha" (revised after the independent review) |
| 138 | moon-in-sagittarius | "y abandonado con regularidad" | "Abandonado" says deserted, not "left regularly" | "y del que se sale a menudo" |
| 139 | moon-in-sagittarius | "quedarse en su sitio durante una hora difícil propia" | Stiff word order | "quedarse donde está en sus propias horas difíciles" |
| 140 | moon-in-capricorn | "fiabilidad (FAQ 1) / confiabilidad (FAQ 2)" | Two forms of one word on one page | "fiabilidad in both" |
| 141 | moon-in-capricorn | "se clasifica, se agenda, se procesa" | "Agendar" is regional | "se programa" |
| 142 | moon-in-capricorn | "Llega a tiempo, con mal clima" | "Clima" for the day's weather is regional, "tiempo" twice would clash | "Llega puntual, aunque llueva" |
| 143 | moon-in-capricorn | "mientras baja el peso" | Literal; reads as losing weight | "mientras suelta la carga" |
| 144 | moon-in-aquarius | "Es en la pausa entre ambas ... siendo identificado. Decir la pausa en voz alta" | "Ambas" does not agree with two infinitives; passive gerund calque; "decir la pausa" is not Spanish | "En la pausa entre una cosa y otra ... mientras se identifica. Anunciar la pausa en voz alta" |
| 145 | moon-in-aquarius | "La pausa es la firma." | "Firma" for "signature" (trait) is a false friend | "La pausa es su sello." |
| 146 | moon-in-aquarius | "tiembla una hora después en el estacionamiento" | "Estacionamiento" is regional | "tiembla una hora después, ya en la calle" |
| 147 | moon-in-aquarius | "si el tuyo necesita el reloj" | Opaque image for the birth time | "si el tuyo necesita la hora de nacimiento" |
| 148 | moon-in-aquarius | "la fecha sola no alcanza" | "Alcanzar" for "be enough" is regional | "no basta" |
| 149 | moon-in-pisces | "para sentirse segura (FAQ 3 and heading)" | Live Moon in Scorpio uses "a salvo" for the same idea | "para sentirse a salvo" |
| 150 | moon-in-pisces | "el hogar tiene que ser un cuarto de poca señal" | Says the home must be one room; English says the home must include one | "el hogar tiene que tener un cuarto de poca señal" |
| 151 | moon-in-pisces | "entró colgado del abrigo de alguien más" | "Alguien más" is regional | "entró pegado al abrigo de otra persona" |
| 152 | moon-in-pisces | "La puerta entre el yo y la sala" | "Sala" calque for "room" (the people) | "La puerta entre el yo y el ambiente" |
| 153 | moon-in-pisces | "un recurso por administrar" | Regional construction | "un recurso que gestionar" |
| 154 | sun-in-libra | "eso se lee como una identidad ganada (FAQ)" | Calque of "reads as" | "eso se traduce en una identidad ganada" |
| 155 | sun-in-capricorn | "las personas más graciosas de la sala" | "Sala" for "room" (the people in it) is a calque | "las personas más graciosas de cualquier reunión" |
| 156 | sun-in-leo | "que en silencio calentaba toda la sala" | Same "sala" calque | "que en silencio caldeaba todo el ambiente" |

Read and kept on purpose:

- How often the date alone settles the Moon sign. Each English Moon page
  gives its own share: about two in three (Gemini, Cancer, Virgo, Aquarius),
  about three in five, said as two birthdays in five on a changeover day
  (Aries, Leo, Libra, Pisces, and the live Scorpio page), two in three said
  as a third on a switch day (Sagittarius) and just over half (Capricorn).
  Each Spanish page keeps its own English page's figure; the Spanish Moon in
  Scorpio did not, and is fixed below. The English pages disagree with each other; that is
  claim wording, left for the English owner (see the end of this note).
- "auto" (Moon in Sagittarius FAQ and body) is kept: the live Mercury and
  third-house articles use it.
- "enfurruñamiento" for the Leo Moon's sulk: understood everywhere, and no
  neutral word carries the quiet, wounded sense.
- "para bien y a veces para más lágrimas" (Moon in Cancer) bends "para bien o
  para mal" as the English "for better and occasionally for wetter" bends its
  idiom.
- "pareja" in the relationship sections translates the English "partner".
  Nothing is framed for anyone under 18.
- Description openings vary ("Qué significa la Luna en Leo ..." and "Luna en
  Géminis en la carta natal: ..."), as they do across the live Spanish
  articles. Four were shortened to the second form to keep the meaning within
  155 characters (Sun in Aries, Sun in Virgo, Moon in Gemini, Moon in Cancer).
- Nothing about money, betting, health or guarantees beyond the English. The
  one money word in the drafts ("invertir", Sun in Leo) was replaced.

## Page chrome and links

Body links. After the review each page has three body links: the planet
article (`/es/learn/planets/sun/` or `/es/learn/planets/moon/`), the sign's
Spanish guide (`/es/{sign}/`) and the call to action (`/es/birth-chart/` on
Sun pages, `/es/moon-sign/` on Moon pages). All are live Spanish pages;
none needed an English link. A script took every link from the 23 files (69 links, 16 distinct targets) and checked each against the build: every one lands on an indexable page with `lang="es"`.

The component (`src/components/learn/LocalizedLearnArticle.astro`). The
placement chrome linked every related placement and the placements hub under
`/es/`, whether or not the page existed in Spanish. With this batch the Sun
and Moon chips (previous and next sign) all land on live pages, but the
"Más en {signo}" chips for the eight other planets, the "Todas las
posiciones" chip and the breadcrumb went to the noindex "Esta página todavía
no está traducida" pages. The placement chrome now uses `localizePath`: a
link whose page is translated stays under `/es/`, and one whose page is not
goes to the English page with `hreflang="en"`, the title and label "Contenido
por ahora en inglés" and the same small "EN" tag the navigation uses
(`src/lib/i18n/english-only.ts`). Planet and house pages are unchanged.
On the built pages, the 391 links inside `<main>` of the 23 pages all land on indexable pages (none on a noindex or missing page); the 230 that go to English pages (the eight other-planet chips, the hub chip and the breadcrumb on each page) all carry `hreflang="en"`. The postbuild check `check-i18n-english-links` passes.

Two wording fixes in the same component's Spanish chrome, read on the built
Sun pages:

| Text as built | Problem | Change |
|---|---|---|
| "¿Es esta tu Sol?" (the card under every Sun article) | "Sol" is masculine | "¿Es este tu Sol?"; the Moon and Venus keep "esta", as the card's own Venus line already treats Venus ("tu Venus con la de otra carta"), and the other planets take "este" |
| "Próximamente" over the Sun's next spells in the sign | Reads as "coming soon", a teaser, not a list of dates | "Próximas fechas" |

Moon pages show no spells and keep "¿Es esta tu Luna?", so these two leave
the live Moon in Scorpio page as it was.

Also checked on the built pages: `lang="es"`, a self-referencing canonical,
reciprocal hreflang with the English twin, an entry in the sitemap, the
Article, BreadcrumbList and FAQPage structured data in Spanish, and the share
image `/assets/og/v2/placements/{sun,moon}.png` with the alt "Sol en Aries,
Zodiacs.org" and so on. All 23 pass, and every English twin carries the reciprocal `es` alternate and an `x-default`.

Sitemap dates. The 23 new pages take their English twins' sitemap date
(2026-10-16), as the earlier batches' pages took theirs. The live Moon in
Scorpio page changes (its hub, breadcrumb and other-planet links now go to
English pages, and its Sun chip to the new Spanish Sun in Scorpio), so
`src/pages/sitemap.xml.ts` dates it 2026-12-13, the edition this change was
built with. The check in `.github/workflows/sitemap-dates.yml` was reproduced locally: `origin/main` at `3e11e862f` and this branch, each built under the 2026-12-13 edition's frozen clock with the workflow's production stand-in flags, fingerprinted and compared with `scripts/sitemap-rendered-changes.mjs`. 2041 pages are in both builds: 2040 unchanged, 1 changed and re-dated (Moon in Scorpio), none re-dated without a change; 23 new, none removed. "Every page whose content changed has a new sitemap date."

## Fixes after the independent review

The independent review of commit `33e8623b8` returned NOT READY on one line
and asked for wording fixes in eight more. All nine are in one commit.

| File | Before | After | Why |
|---|---|---|---|
| moon-in-leo, FAQ | "Casi siempre basta con la fecha." | "La mayoría de las veces basta con la fecha." | Blocking. "Casi siempre" (almost always) is stronger than the English "Most of the time". It was in the draft and the first pass missed it. |
| sun-in-cancer | "antes de que el resentimiento la diga por ti" | "antes de que el resentimiento lo diga por ti" | "La" had lost its antecedent when the first pass rewrote "decir la necesidad en voz alta" as "decir en voz alta lo que necesitas"; "lo" takes "lo que necesitas". |
| sun-in-cancer | "trabajará más que cualquier signo más ruidoso de la sala" | "trabajará más que cualquier signo más ruidoso que tenga cerca" | The "sala" calque the first pass replaced in other files. |
| sun-in-leo, description | "el signo que rige el propio Sol" | "el signo regido por el propio Sol" | Can be read as the sign that rules the Sun; the English is the sign the Sun rules. |
| sun-in-leo, heading | "Lo que alimenta ser visto" | "Lo que se gana al ser visto" | The first pass's fix still read awkwardly; the English is "What being seen pays for". |
| sun-in-scorpio | "la charla trivial no existe, por gusto," | "la charla trivial queda fuera por elección propia," | Awkward; the English is "nonexistent by preference". |
| moon-in-aquarius, FAQ | "cero exigencias de mostrar emociones cuando se lo piden" | "cero exigencias de mostrar emociones por encargo" | The English "on cue"; the body already says "por encargo". |
| moon-in-aquarius | "un archivo perfecto de emociones clasificadas, archivadas" | "un catálogo perfecto de emociones clasificadas, archivadas" | "Archivo ... archivadas" repeats the root. |
| moon-in-sagittarius | "un viaje ya reservado, que empieza a hacer efecto semanas antes que el viaje" | "una reserva ya hecha, que empieza a hacer efecto semanas antes del viaje" | "Viaje" twice, and "antes que" where "antes de" is meant; the English is "a booked ticket". |

On the re-review of `92b0518a7` the reviewer found the same kind of mismatch
on the live Moon in Scorpio page, which this change already touches (its
links). It was fixed in the commit after the merge of main, and the page's
`updated` date moved to 2026-12-13, the sitemap date it already carries here:

| File | Before | After | Why |
|---|---|---|---|
| moon-in-scorpio, FAQ | "En algo más de la mitad de los casos basta con la fecha. ... así que algo más de dos de cada cinco cumpleaños caen en un día de cambio" | "Por lo general, basta con la fecha. ... así que unos dos de cada cinco cumpleaños caen en un día de cambio" | The English says "Usually the date is enough" and "about two birthdays in five"; "algo más de" (just over) is a figure the English does not give, twice. |

The strength of every statement about when a birth time is needed was then
checked again against the English in all 23 files: the 11 Moon FAQ answers,
the 11 closing lines that point to the Moon sign calculator and the 12 Sun
date FAQs. Moon in Leo was the only one stronger or weaker than its English.
The others match: "Usually" is "Por lo general", "For most birthdays" is
"Para la mayoría", "about" and "roughly" are "unos", "cerca de" or "más o
menos", "just over half" is "algo más de la mitad", and "genuinely required"
is "de verdad necesaria".

In the chrome, the "EN" tag on the placement links now takes the
navigation's font (`--font-nav-sans`), as the navigation's own tag does.

## Rule checks

- No em or en dash, figure dash or minus sign, and no curly quotes, in the
  23 files (the drafts had two curly pairs; the live articles use straight
  quotes).
- No English left in the prose.
- Titles 31 to 54 characters, descriptions 139 to 155, four FAQ entries on
  every page, as in the English.
- `npm run check:consumer-boundary` is clear (2930 source files).
- `published` and `updated` stay at the drafts' 2026-11-15, as batches 2 and
  3 kept them; the pages go live later than that date.

## What an AI review cannot catch

- How a native reader hears rhythm, humour and register, and whether the
  playful lines (the Libra Moon's "quórum", the Cancer Moon's tides, the
  Aquarius Moon's control tower) land in each country.
- Regional preferences a reader from a given country would still change.
  This pass moved away from words that read badly in Spain ("correrse",
  "apurar", "agendar", "estacionamiento", "pedido") and from Spain-only words
  too, but a reader in Mexico, Argentina or Spain will each find a word they
  would say differently.
- Whether the astrology terms match what Spanish-speaking astrologers say in
  practice (for example "posición" for placement, "ascendente en Leo").
- Whether the English figures it was asked to keep are right: the English
  Moon pages give four different shares for the same fact (see above). That
  needs the English owner and the owner's yes, as claim wording.

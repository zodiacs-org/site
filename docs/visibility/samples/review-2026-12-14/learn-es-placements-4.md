# Spanish Learn placements, batch 4: editorial review, 2026-12-14

Job: ZOD-504. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Spanish for Latin America and Spain, tú). It did not write the
drafts. This is not a native speaker's read; a native review is still owed.

## What was read

Twenty-four placement articles (Saturn in all 12 signs and Uranus in all 12
signs), each read in full (frontmatter, FAQ and body) next to its English
twin in `src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/es/placements/` on `origin/drafts/learn-i18n-es`, copied
with `git show`; that branch was not checked out or changed. The first commit
of this branch holds the 24 files byte for byte as drafted, so the review
commit shows every change.

| Spanish page | English source |
|---|---|
| `/es/learn/placements/saturn-in-aries/` | `/learn/placements/saturn-in-aries/` |
| `/es/learn/placements/saturn-in-taurus/` | `/learn/placements/saturn-in-taurus/` |
| `/es/learn/placements/saturn-in-gemini/` | `/learn/placements/saturn-in-gemini/` |
| `/es/learn/placements/saturn-in-cancer/` | `/learn/placements/saturn-in-cancer/` |
| `/es/learn/placements/saturn-in-leo/` | `/learn/placements/saturn-in-leo/` |
| `/es/learn/placements/saturn-in-virgo/` | `/learn/placements/saturn-in-virgo/` |
| `/es/learn/placements/saturn-in-libra/` | `/learn/placements/saturn-in-libra/` |
| `/es/learn/placements/saturn-in-scorpio/` | `/learn/placements/saturn-in-scorpio/` |
| `/es/learn/placements/saturn-in-sagittarius/` | `/learn/placements/saturn-in-sagittarius/` |
| `/es/learn/placements/saturn-in-capricorn/` | `/learn/placements/saturn-in-capricorn/` |
| `/es/learn/placements/saturn-in-aquarius/` | `/learn/placements/saturn-in-aquarius/` |
| `/es/learn/placements/saturn-in-pisces/` | `/learn/placements/saturn-in-pisces/` |
| `/es/learn/placements/uranus-in-aries/` | `/learn/placements/uranus-in-aries/` |
| `/es/learn/placements/uranus-in-taurus/` | `/learn/placements/uranus-in-taurus/` |
| `/es/learn/placements/uranus-in-gemini/` | `/learn/placements/uranus-in-gemini/` |
| `/es/learn/placements/uranus-in-cancer/` | `/learn/placements/uranus-in-cancer/` |
| `/es/learn/placements/uranus-in-leo/` | `/learn/placements/uranus-in-leo/` |
| `/es/learn/placements/uranus-in-virgo/` | `/learn/placements/uranus-in-virgo/` |
| `/es/learn/placements/uranus-in-libra/` | `/learn/placements/uranus-in-libra/` |
| `/es/learn/placements/uranus-in-scorpio/` | `/learn/placements/uranus-in-scorpio/` |
| `/es/learn/placements/uranus-in-sagittarius/` | `/learn/placements/uranus-in-sagittarius/` |
| `/es/learn/placements/uranus-in-capricorn/` | `/learn/placements/uranus-in-capricorn/` |
| `/es/learn/placements/uranus-in-aquarius/` | `/learn/placements/uranus-in-aquarius/` |
| `/es/learn/placements/uranus-in-pisces/` | `/learn/placements/uranus-in-pisces/` |

No live Spanish file was modified. The live Moon in Scorpio page
(`/es/learn/placements/moon-in-scorpio/`) and the live Spanish planet pages
(`/es/learn/planets/saturn/` and `/es/learn/planets/uranus/`) were read as
house models for headings, terminology, FAQ phrasing and link conventions.
`src/pages/sitemap.xml.ts` required no changes: new translated placement URLs
enter the sitemap automatically through `src/data/learn-translations.json`.

## Facts checked against the English

All match.

- **Saturn cycle and standings:** Saturn spends about two and a half years in
  each sign and completes its orbit in 29.4 years (`29,4 años` in Spanish),
  with Saturn returns near ages 27 to 30 (around 29), 58 and 87 in every
  Saturn FAQ. Classical standings match the English: Capricorn and
  traditionally Aquarius as Saturn's own signs (with modern astrology
  assigning Aquarius to Uranus), Libra among Saturn's best seats, Aries among
  its steepest/most uncomfortable seats, and Cancer and Leo against the grain
  (`a contracorriente`, matching `LocalizedLearnArticle.astro`).
- **Uranus eras and standings:** Uranus spends about seven years per sign,
  reaches its opposition near age 42 (Uranus in Sagittarius), and carries no
  classical dignities because the classical system ends at Saturn (modern
  astrology treats Aquarius as Uranus's home sign while Saturn keeps the
  traditional rulership). Every calendar era and retrograde pass matches the
  English:
  - Aries: May 2010 first crossing, March 2011 to May 2018 settled, final pass
    ending March 2019; next era 2094.
  - Taurus: May 2018 first crossing, March 2019 settled, final exit April
    2026.
  - Gemini: July 2025 first crossing, April 2026 settled, through August 2032
    with final pass ending May 2033; previous era August 1941 first crossing,
    1942 to 1948 settled, June 1949 final pass (more than 75 years back).
  - Cancer: August 1948 first crossing, 1949 to 1955 settled, June 1956 final
    pass; next era August 2032 first crossing, May 2033 settled, through 2039
    with last pass early 2040.
  - Leo: August 1955 first crossing, 1956 to 1961 settled, August 1962 final
    pass; next era August 2039 first crossing, May 2040 settled, through late
    2045 with final pass 2046.
  - Virgo: November 1961 first crossing, 1962 to 1968 settled, mid-1969 final
    pass; next era October 2045 first crossing, July 2046 settled, through
    December 2051 with final pass ending September 2052.
  - Libra: September 1968 first crossing, 1969 to 1974 settled, September 1975
    final pass; next era December 2051 first crossing, September 2052 settled,
    through November 2058 with final pass mid-2059.
  - Scorpio: November 1974 first crossing, summer 1975 back in Libra,
    September 1975 to February 1981 settled, November 1981 final pass; next
    era November 2058 first crossing, August 2059 settled, through 2065.
  - Sagittarius: February 1981 first crossing, November 1981 to February 1988
    settled, May to December 1988 final pass; next era 2065.
  - Capricorn: February to May 1988 first crossing, December 1988 to April
    1995 settled, June 1995 to January 1996 final pass; next era 2072.
  - Aquarius: April to June 1995 first crossing, January 1996 to March 2003
    settled, September to December 2003 final pass; next era 2079.
  - Pisces: March to September 2003 first crossing, December 2003 to May 2010
    settled, August 2010 to March 2011 final pass; next era 2087.
- **Structure and numbers:** Every page has four FAQ entries and three
  sections, as in the English. House examples in every Uranus article and all
  body figures (30 years, 40 percent, chapter 3, 80 as half, 3 a.m., 50 years,
  50 minutes, 6 o'clock, 10,000 small systems, etc.) match their English
  twins.

## Findings and changes

### Blocking and rule catches

1. **`uranus-in-virgo.mdx` (opening):** Contained a silent English-only link
   `[posición](/learn/glossary/#placement)` (no `/es/learn/glossary/` exists),
   which fails `check-i18n-english-links`. Replaced with plain text
   `posición`.
2. **`saturn-in-scorpio.mdx` (FAQ 2):** Used the banned medical word
   `diagnóstico` (`ante el diagnóstico`, flagged by `copy-rules.ts`). Replaced
   with `ante una mala noticia`, preserving the gravity of the English line
   without medical vocabulary.
3. **`uranus-in-leo.mdx` (FAQ 4):** Used the banned betting word `apuesta`
   (`redobla la apuesta por el riesgo creativo`, flagged by `copy-rules.ts`).
   Replaced with `redobla el riesgo creativo`.
4. **`uranus-in-aquarius.mdx` (opening):** Called Aquarius Uranus's
   `domicilio` twice, clashing with FAQ 3's statement that Uranus has no
   classical dignities (`Domicilio` is the classical dignity label in
   `LocalizedLearnArticle.astro`) and departing from the English metaphor
   ("the address modern astrology lists as its own ... last home"). Rewritten
   to `la dirección que la astrología moderna le atribuye como propia` and
   `estuvo por última vez en casa`.

### Made across files

- **Doubled planet link removed (22 files):** All 12 Saturn drafts and 10
  Uranus drafts linked the planet article in the opening paragraph and again
  in the first section. The opening link was removed, keeping one link to
  `/es/learn/planets/saturn/` or `/es/learn/planets/uranus/` in `## Cómo se
  nota`, matching the live Moon in Scorpio page and batch 1. (`uranus-in-virgo`
  had the broken glossary link removed above; `uranus-in-scorpio` kept its
  valid `/es/retrogrades/` opening link.)
- **Section headings aligned (24 files):** `## Cómo se manifiesta` became
  `## Cómo se nota` across all 24 files, and `## El punto de crecimiento`
  became `## Lo que queda por aprender` across all 12 Saturn files, matching
  the live Moon in Scorpio page and batch 1. All 12 Uranus files kept
  `## En tu propia carta` (the English outer-planet heading `In your own
  chart`).
- **Frontmatter `draft: false` (24 files):** Added explicitly after
  `updated: 2026-11-15` in every file, matching the live Spanish files.
- **Saturn cohort wording (12 files):** Every Saturn draft translated the
  English "cohort" (Saturn's ~2.5-year stay in a sign) as `generación`.
  Changed to `grupo de edad` or `franja de edad` in all 12 Saturn files so
  Saturn is not conflated with generational outer planets like Uranus.
- **Sibling FAQ harmonization (13 files):** Aligned Saturn FAQ 1 in Leo,
  Libra and Scorpio to `¿Qué significa tener Saturno en {Signo}?` (matching
  the other 9 Saturn files), aligned Uranus FAQ 1 in Virgo and Aquarius to
  `¿Qué significa Urano en {Signo}?` (matching the other 10 Uranus files), and
  aligned the 10 sibling Uranus personal-reading FAQ 4 questions to `¿Cómo
  leo Urano en {Signo} en lo personal?` (matching `uranus.mdx` and avoiding
  "en mi carta" on older-generation signs read mostly in parents' or
  grandparents' charts).
- **Astrology phrasing and pan-Hispanic prepositions (multiple files):**
  Replaced `aspectos de Urano a ...` with `aspectos de Urano con ...`
  (matching `uranus.mdx`); replaced `aspecto/contacto cerrado` with
  `aspecto/contacto estrecho` (standard Spanish astrological term for tight
  aspects); replaced `desde adentro`/`desde afuera`/`hacia adentro`/`hacia
  afuera` with `desde dentro`/`desde fuera`/`hacia dentro`/`hacia fuera`;
  replaced English calque `firma` (for "signature") with `sello`; trimmed
  academic repetition of `cohorte` in Uranus files in favour of `generación`,
  `grupo de edad` and `quienes la llevan`.

### Per-file findings

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | saturn-in-aries | "sitúan a Saturno en un lugar incómodo aquí" | English word order ("here" at end) | "Aquí los textos antiguos colocan a Saturno en terreno incómodo" |
| 2 | saturn-in-aries | "¿Con qué lucha Saturno en Aries? / Con esperar... gente que nunca ha sido rápida... enojo" | "Luchar con" and "ser rápida" calque English; "enojo" reads LatAm-only | "¿Qué es lo que más le cuesta a Saturno en Aries? / Esperar... gente que nunca ha ido rápido... rabia" |
| 3 | saturn-in-aries | "tuvieron que relanzarse, más despacio y en sus propios términos, antes de que algo se sostuviera" | Calque "en sus propios términos"; stiff "relanzarse" and "se sostuviera" | "tuvieron que volver a arrancar, más despacio y a su manera, antes de que algo cuajara" |
| 4 | saturn-in-aries | "lo que no se ha ganado es el impulso" | Sounds like momentum was never earned rather than never arrives unearned | "lo que no llega gratis es el impulso" |
| 5 | saturn-in-aries | "funciona como una matrícula: caro en su momento, curiosamente útil" | Awkward masculine adjective after feminine "matrícula" | "funciona como una matrícula: cuesta caro en su momento y resulta curiosamente útil" |
| 6 | saturn-in-aries | "de lo que pedían las ganas" | Clunky calque of "the itch demanded it" | "de lo que pedía el impulso" |
| 7 | saturn-in-aries | "nadie califica esta posición con más dureza" | Literal calque of "grades" | "nadie juzga esta posición con más dureza" |
| 8 | saturn-in-aries | "sigue siendo la primera en moverse" | Literal calque of "still moves first" | "sigue dando el primer paso" |
| 9 | saturn-in-aries | "de autoría propia" | Calque of "self-authored" | "obra tuya" |
| 10 | saturn-in-aries | "valiente a su debido tiempo" | Misses "brave on a schedule" (reliably brave on cue) | "valiente cuando toca" |
| 11 | saturn-in-taurus | "Vierte los cimientos por su cuenta" | Calque of "pours the foundation" | "Echa los cimientos por su cuenta" |
| 12 | saturn-in-taurus | "ese terreno es el material" | "El material" reads like substance rather than the material realm | "ese terreno es lo material" |
| 13 | saturn-in-taurus | "vivida a un sueldo del abismo" | Overly dramatic for "one paycheck from the edge" | "vivida al filo de cada sueldo" |
| 14 | saturn-in-taurus | "el concreto reforzado" | "Concreto" reads as "specific" in Spain | "el hormigón armado" |
| 15 | saturn-in-taurus | "El miedo que se custodia... competencia de repuesto" | Calques of "guarded fear" and "competence in reserve" | "El miedo que más esconde... oficio de reserva" |
| 16 | saturn-in-taurus | "se devuelven a la par" | Financial calque of "at par" | "se devuelven por el mismo valor" |
| 17 | saturn-in-taurus | "Son a quienes llaman sus amigos cuando algo tiene que construirse para quedarse en pie" | Missing antecedent; awkward "quedarse en pie" | "Son las personas a quienes llaman sus amigos cuando algo tiene que construirse para no venirse abajo" |
| 18 | saturn-in-taurus | "suele pesar lo que sostienes" | Literal "pesar" instead of figurative "sopesar" | "suele sopesar qué llevas encima" |
| 19 | saturn-in-taurus | "tiene permiso de fijar" | Regional preposition; pan-Hispanic is "permiso para" | "tiene permiso para fijar" |
| 20 | saturn-in-gemini | "habladoras vacilantes... Terminan siendo quienes escriben y recortan... quienes explican y a quienes de verdad se les entiende" | Calque and clunky chained relatives | "dudaron mucho antes de hablar... Se convierten en quienes escriben tachando cada frase sobrante y en quienes explican algo de forma que por fin se entiende" |
| 21 | saturn-in-gemini | "la constancia es lo que se paga" | Weakened "follow-through is the tuition" | "llevar las cosas hasta el final es la matrícula que toca pagar" |
| 22 | saturn-in-gemini | "la mente y su tráfico" | "Tráfico" suggests road traffic or trafficking | "la mente y todo lo que circula por ella" |
| 23 | saturn-in-gemini | "El miedo que se guarda es dejar ver superficialidad o, peor, lentitud" | Stiff phrasing for "being found shallow, or worse, slow" | "El miedo que más esconde es quedar por superficial o, peor aún, por lento" |
| 24 | saturn-in-gemini | "La pila de pendientes... evidencia corriente de curiosidad" | "Pendientes" shifts meaning from unfinished work; "evidencia" is a false friend | "La pila de cosas a medias... una señal corriente de curiosidad" |
| 25 | saturn-in-gemini | "conserva el alcance y suma la columna vertebral... termina lo que empieza. La duda temprana nunca termina de desaprenderse... diligencia, en fuentes citadas" | Anatomical calque "columna vertebral"; repeated "termina"; archaic "diligencia" | "conserva la amplitud y suma firmeza... cierra lo que abre. La duda temprana nunca se borra del todo, pero se transforma en rigor, en fuentes comprobadas" |
| 26 | saturn-in-cancer | "lee a Saturno aquí como a contrapelo... chequeos" | Awkward "como a contrapelo"; "chequeos" is an anglicism with medical overtones | "Aquí la tradición ve a Saturno a contracorriente... llamadas para saber cómo estás" |
| 27 | saturn-in-cancer | "¿Cómo se manifiesta... un hogar más blando" | Align heading verb; "blando" means mushy/weak rather than gentle/warm | "¿Cómo se nota... un hogar más cálido" |
| 28 | saturn-in-cancer | "tratándolo como una pregunta abierta" | "Pregunta abierta" means open-ended, not "live question" | "tratándolo como una cuestión real" |
| 29 | saturn-in-cancer | "llega a terreno propio... guardar las partes blandas archivadas" | "Terreno propio" loses "home"; "partes blandas" is medical anatomy | "llega al terreno de casa... guardar lo más vulnerable a buen recaudo" |
| 30 | saturn-in-cancer | "cuidado en guardia; la casa... nombra la habitación donde ocurre esa guardia" | Stiff calque | "cuidado vigilante; la casa... señala la habitación donde se monta esa guardia" |
| 31 | saturn-in-cancer | "le entregue los medios... sentada en cualquier lugar dentro de ella... tradiciones familiares instaladas a propósito" | Literal calques of English phrasing | "le dé los medios... sentada a disfrutarla... tradiciones familiares creadas a propósito" |
| 32 | saturn-in-cancer | "otros por fin reciben puertas... no le revoca la competencia" | Calques of "get doors" and legalistic "revoke its competence" | "en otros por fin se abren puertas... no le quita solvencia" |
| 33 | saturn-in-leo | "permiso de disfrutar ser visto" | Needs "para" and "disfrutar de" | "permiso para disfrutar de ser visto" |
| 34 | saturn-in-leo | "un reflector" (FAQ 1 and section 1); "a contrapelo" | "Reflector" reads as headlight/reflector in Spain; unify detriment wording | "un foco"; "a contracorriente" |
| 35 | saturn-in-leo | "el payaso de la clase... el perfeccionista de la clase" | Repeats "de la clase" | "el payaso de la clase... el perfeccionista del curso" |
| 36 | saturn-in-leo | "que lo aplaudan por nada, porque el aplauso que no te ganaste te lo pueden quitar" | Shifts from third person ("lo") to second person ("te") mid-sentence | "que te aplaudan por nada, porque el aplauso que no te ganaste te lo pueden quitar" |
| 37 | saturn-in-leo | "en cuanto son solo disfrutables" | Calque of "merely enjoyable" | "en cuanto solo sirven para disfrutar" |
| 38 | saturn-in-leo | "gravedad sin engreimiento" | "Gravedad" means severity/physics rather than "gravitas" | "aplomo sin engreimiento" |
| 39 | saturn-in-leo | "la alegría nunca fue facturable, para empezar... juega sin rúbrica... El respeto sigue siendo ganado." | English trailing "in the first place"; "rúbrica" means flourish/signature; "ganado" collides with "cattle" | "de entrada, la alegría nunca fue facturable... juega sin baremo... El respeto sigue siendo merecido." |
| 40 | saturn-in-virgo | "una vara que se mueve... sobrevive a la partida de la persona" | "Vara" is regional; "partida" sounds like death | "un listón que se mueve... sobrevive incluso cuando esa persona se marcha" |
| 41 | saturn-in-virgo | "nada puede entregarse sin habérselo ganado... su firma... dónde se presenta a trabajar" | Wordy passive; "firma" calque; literal "reports for duty" | "nada llega sin ganárselo... su sello... dónde entra en acción" |
| 42 | saturn-in-virgo | "pendientes recordados... el oficio entrega... sostener la parte de *bueno*" | Ambiguous "pendientes"; transitive verb without object; stiff calque of "mean the good part" | "recados pendientes... el oficio entrega la obra... decir en serio la parte de *bueno*" |
| 43 | saturn-in-libra | "se lee como criterio... de floración tardía y larga duración" | "Se lee como" and "floración tardía" calque English | "se percibe como criterio... tardío y duradero" |
| 44 | saturn-in-libra | "Saturno aquí se asienta... el joven adulto... estilo cuidadoso de asociarse" | English word order; "joven adulto" anglicism; corporate "asociarse" | "aquí Saturno se asienta... quien en su juventud... estilo cuidadoso de vincularse" |
| 45 | saturn-in-libra | "no es un estado de ánimo ni una forma de ser... qué vínculos cargan peso de verdad" | "Forma de ser" contradicts next sentence ("manner"); "cargar peso" suggests burden | "no es un estado de ánimo ni un gesto de cortesía... qué vínculos tienen peso de verdad" |
| 46 | saturn-in-scorpio | "ante el diagnóstico... confidencias que siguen guardadas" | Banned medical word; repeats "guarda/guardadas" | "ante una mala noticia... confidencias que siguen a salvo" |
| 47 | saturn-in-scorpio | "donde ser gestionado no es lo mismo que ser querido" | Anglicism "ser gestionado" for "being managed" | "donde sentirse administrado no es lo mismo que sentirse querido" |
| 48 | saturn-in-scorpio | "que se manejó de muy joven" | Anglicism "manejar" for "handle" | "que tocó afrontar de muy joven" |
| 49 | saturn-in-scorpio | "ver cómo se vuelve un arma en su contra... se retira ante la evidencia... en los términos de esta posición, discreta y siempre negable" | Third-person slip; "evidencia" false friend; calques "en los términos de" and "negable" | "ver cómo lo usa en tu contra... se verifica en cada entrega y se retira ante cualquier prueba en contra... bajo sus propias condiciones y sin hacer ruido" |
| 50 | saturn-in-sagittarius | "para qué es todo... respondía todas las preguntas menos la que importaba" | Literal "what it's all for"; missing preposition "a" with "responder" | "para qué sirve todo... respondía a todas las preguntas menos a la que importaba" |
| 51 | saturn-in-sagittarius | "corrige de más hacia... y que ellas valoran... las salas se quedan en silencio" | Calques of "overcorrects" and "rooms"; clunky "que ellas" | "se pasa al extremo opuesto: o... y las valoran... se hace el silencio a su alrededor" |
| 52 | saturn-in-sagittarius | "suele pesar las convicciones... sino lo tercero" | Literal "pesar" and "the third thing" | "suele sopesar las convicciones... sino una tercera vía" |
| 53 | saturn-in-capricorn | "opera en sus propios términos... siempre tuvo más rango" | Calque; military "rango" for "always senior" | "opera en su propio terreno... siempre ejerció de veterana" |
| 54 | saturn-in-capricorn | "nada del arreglo necesita traducción... el esfuerzo rinde despacio, y en Capricornio ese rendimiento" | Literal "arrangement"; align "compounding" with Aquarius | "nada en esa combinación necesita traducción... el esfuerzo se acumula despacio, y en Capricornio esa acumulación" |
| 55 | saturn-in-capricorn | "sin resultados no hay posición... hacen fila... El duelo se agenda" | "Posición" collides with astrological placement; "agendar" reads badly in Spain | "sin resultados no hay valía, y sin valía, no hay sitio en la mesa... hacen cola... El duelo se programa" |
| 56 | saturn-in-capricorn | "vuelve a casa en el sentido más pleno aquí" | English trailing "here" | "Aquí el primer retorno de Saturno... vuelve a casa en el sentido más pleno" |
| 57 | saturn-in-aquarius | "los telescopios encontraran Urano" | Stiff for astronomical discovery | "los telescopios descubrieran Urano" |
| 58 | saturn-in-aquarius | "a esa altura el clima es frío... indiferentes al crédito... están ahora en la sala" | "A esa altura" means "by that point", not altitude; "crédito" false friend for recognition; "sala" calque | "a esa altitud el clima es frío... indiferentes al reconocimiento... están ahora mismo en la habitación" |
| 59 | saturn-in-pisces | "el borde poroso... sienten la sala entera... sin pasar una factura de culpa... tristeza de una sala" | "Sala" calque (twice); "pasar una factura" reverses who pays it | "la frontera porosa... sienten todo lo que se respira a su alrededor... sin pagarlo con una factura de culpa... tristeza de todo un grupo" |
| 60 | saturn-in-pisces | "quedaba agendada... las líneas divisorias del compositor... sostiene... la sostiene... de forma sostenible... no se deja requisar" | "Agendada" regionalism; "bar lines" in Spanish music are "barras de compás"; triple root repetition; "requisar" means police seizure | "quedaba dictada... las barras de compás del compositor... sostiene... la aguanta... sin agotarse... nada toma el mando" |
| 61 | uranus-in-aries | "El sistema tradicional de puntuación" | "Puntuación" reads as punctuation marks | "El sistema tradicional de valoración" |
| 62 | uranus-in-aries | "el clima es de encendido... la fila... un muro de carga... La factura corre... el encendido... toda tu generación... interruptor de encendido" | Awkward standalone "de encendido"; regional "fila"; literal door/wall and bill calques; "whole class" lost | "el clima es de chispa y arranque... esperar turno... de carga... El costo va... la chispa... toda tu clase... interruptor de arranque" |
| 63 | uranus-in-taurus | "la capa más básica" (twice); "El signo vino con"; "molde estándar" (twice); "fuera para siempre en abril de 2026" | Literal "ground layer" and "came with"; "para siempre" inaccurate for an 84-year orbit | "la base material"; "El signo viene dado por"; "la plantilla de siempre"; "fuera definitivamente en abril de 2026" |
| 64 | uranus-in-gemini | "una generación... algo que les toca... el tráfico diario de información... no algo que traes de nacimiento... el clima de ahora" | Singular/plural mismatch; "tráfico" anglicism; awkward "traes de nacimiento" and "de ahora" | "una generación... algo que le toca... la circulación diaria de información... no una marca de nacimiento... el clima actual" |
| 65 | uranus-in-cancer | "la cohorte" repeated 6 times; "la firma" twice; "aspectos a los planetas personales" | Repetitive academic noun; calque; preposition | Varied to "toda la generación" / "todo un grupo de edad" / "quienes la llevan hoy"; "el sello"; "aspectos con los planetas personales" |
| 66 | uranus-in-leo | "redobla la apuesta por el riesgo creativo... El argumento generacional trata del propio foco... iluminar una sala... Donde sea que aparezca... cuán personal" | Banned betting word "apuesta"; false friend "argumento" for debate; "sala" calque; colloquial/literary slips | "redobla el riesgo creativo... El debate generacional gira en torno al propio foco... iluminar un lugar... Aparezca donde aparezca... lo personal que se volvió" |
| 67 | uranus-in-virgo | "esta [posición](/learn/glossary/#placement) en una carta más antigua que la tuya... La última época de Virgo" | Silent English link; "más antigua" reads as antique rather than an older person's chart; "época de Virgo" sounds like an astrological age | "esta posición en la carta de alguien mayor que tú... La última etapa en Virgo" |
| 68 | uranus-in-libra | "están en la adultez avanzada... propio de cada quien... lo predeterminado" | Overstates age of 1968-1975 cohort; regional "cada quien"; software-sounding "predeterminado" | "están ya en plena madurez... propio de cada persona... lo que viene dado por defecto" |
| 69 | uranus-in-scorpio | "la disrupción a fondo... la capa enterrada... arrastra al descubierto... efecto... surte efecto... cría una cohorte... la intimidad hablada en términos claros... consignados en ella" | Anglicism "disrupción"; literal calques ("capa enterrada", "cría", passive "hablada"); repeated "efecto"; stiff "consignados" | "la ruptura a fondo... lo que queda enterrado... saca al descubierto... funciona... forma un grupo de edad... la intimidad tratada sin rodeos... incluidos en ella" |
| 70 | uranus-in-sagittarius | "que puntuar... una distancia que sale barata... una oferta inicial... la discusión con el horizonte" | "Puntuar" reads as punctuation; "sale barata" sounds like cheap fares; commercial "oferta inicial"; "con el horizonte" shifts meaning | "que medir... una distancia que no pesa... una primera oferta... la discusión sobre el horizonte" |
| 71 | uranus-in-capricorn | "generación de nacimiento... un doble dominio del idioma... escaladas de una sola vez... separación por dentro... con las ganas de... con las ganas de" | Calques of "birth cohort" and "in one piece"; "separación" sounds like divorce; repeated "las ganas de" | "toda una generación... una doble soltura... escaladas de un tirón... ruptura por dentro... con el impulso de llegar a la cima peleando contra las ganas de condenar la montaña" |
| 72 | uranus-in-aquarius | "Acuario es el domicilio... estuvo en su domicilio... dónde vive de verdad, en tu vida" | Contradicts FAQ 3 on classical dignities; repeats "vive... vida" | "Acuario es la dirección que la astrología moderna le atribuye como propia... estuvo por última vez en casa... dónde se asienta de verdad, en tu vida" |
| 73 | uranus-in-pisces | "adultos jóvenes... se lee como... desconfíe de los bordes... de la sala en la que esté" | Anglicism "adultos jóvenes"; "se lee como" and "sala" calques; "bordes" for artistic edges | "jóvenes... se percibe como... desconfíe de los contornos... del ambiente en el que esté" |

## Rule checks

Verified by Python and Ruby YAML validation across all 24 files and
`src/data/learn-translations.json` (full Astro build and postbuild checks
run in GitHub Actions CI):

- All 24 files parse cleanly as valid YAML frontmatter matching
  `learnTopicsLocalized` (`kind: placement`, `locale: es`, `planet`, `sign`,
  `published: 2026-11-15`, `updated: 2026-11-15`, `draft: false`).
- Titles: 36 to 60 characters (schema limit 60).
- Descriptions: 138 to 155 characters (schema limit 155).
- Four FAQ entries and three section headings on every page, matching the
  English twins.
- Zero em dashes, en dashes, figure dashes, minus signs or curly quotes in
  frontmatter or body across all 24 files.
- Zero banned copy-rule or consumer-boundary terms (`diagnóstico`, `apuesta`,
  market, crypto, token, investing, betting, guarantee or medical words) and
  zero leftover English prose words.
- Every internal link in all 24 files points to a live `/es/` route with no
  duplicate links inside any file.
- `src/data/learn-translations.json` is valid JSON with 47 `"es"` entries:
  the existing 23 plus the exact 24 Saturn and Uranus placement paths, with
  zero duplicates and zero removals.

## What an AI review cannot catch

- How a native reader hears rhythm, humour and register across Spain and
  Latin America, and whether specific metaphors (the Saturn in Gemini book
  drawer, the Saturn in Capricorn status report, the Uranus in Taurus
  gardener's tempo) land identically in each country.
- Regional vocabulary preferences where a reader in Madrid, Mexico City or
  Buenos Aires would still choose a different everyday word.
- Whether every astrological phrasing matches how working Spanish-speaking
  astrologers talk in practice (for example "posición", "aspecto estrecho",
  "estancia asentada").

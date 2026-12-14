# Spanish Learn placements, batch 3: editorial review, 2026-12-14

Job: ZOD-503. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Spanish for Latin America and Spain, tú). It did not write the
drafts. This is not a native speaker's read; a native review is still owed.

## What was read

Twenty-four placement articles (Venus in twelve signs and Jupiter in twelve
signs), each read in full (frontmatter, FAQ and body) next to its English twin
in `src/content/learn/placements/`. The drafts came from
`drafts/learn-i18n/es/placements/` on `origin/drafts/learn-i18n-es`, copied
with `git show`; that branch was not checked out or changed. The first commit
on this branch holds the 24 files byte for byte as drafted plus the 24
additions to `src/data/learn-translations.json`, so the editorial review commit
shows every text change cleanly.

| Spanish page | English source |
|---|---|
| `/es/learn/placements/venus-in-aries/` | `/learn/placements/venus-in-aries/` |
| `/es/learn/placements/venus-in-taurus/` | `/learn/placements/venus-in-taurus/` |
| `/es/learn/placements/venus-in-gemini/` | `/learn/placements/venus-in-gemini/` |
| `/es/learn/placements/venus-in-cancer/` | `/learn/placements/venus-in-cancer/` |
| `/es/learn/placements/venus-in-leo/` | `/learn/placements/venus-in-leo/` |
| `/es/learn/placements/venus-in-virgo/` | `/learn/placements/venus-in-virgo/` |
| `/es/learn/placements/venus-in-libra/` | `/learn/placements/venus-in-libra/` |
| `/es/learn/placements/venus-in-scorpio/` | `/learn/placements/venus-in-scorpio/` |
| `/es/learn/placements/venus-in-sagittarius/` | `/learn/placements/venus-in-sagittarius/` |
| `/es/learn/placements/venus-in-capricorn/` | `/learn/placements/venus-in-capricorn/` |
| `/es/learn/placements/venus-in-aquarius/` | `/learn/placements/venus-in-aquarius/` |
| `/es/learn/placements/venus-in-pisces/` | `/learn/placements/venus-in-pisces/` |
| `/es/learn/placements/jupiter-in-aries/` | `/learn/placements/jupiter-in-aries/` |
| `/es/learn/placements/jupiter-in-taurus/` | `/learn/placements/jupiter-in-taurus/` |
| `/es/learn/placements/jupiter-in-gemini/` | `/learn/placements/jupiter-in-gemini/` |
| `/es/learn/placements/jupiter-in-cancer/` | `/learn/placements/jupiter-in-cancer/` |
| `/es/learn/placements/jupiter-in-leo/` | `/learn/placements/jupiter-in-leo/` |
| `/es/learn/placements/jupiter-in-virgo/` | `/learn/placements/jupiter-in-virgo/` |
| `/es/learn/placements/jupiter-in-libra/` | `/learn/placements/jupiter-in-libra/` |
| `/es/learn/placements/jupiter-in-scorpio/` | `/learn/placements/jupiter-in-scorpio/` |
| `/es/learn/placements/jupiter-in-sagittarius/` | `/learn/placements/jupiter-in-sagittarius/` |
| `/es/learn/placements/jupiter-in-capricorn/` | `/learn/placements/jupiter-in-capricorn/` |
| `/es/learn/placements/jupiter-in-aquarius/` | `/learn/placements/jupiter-in-aquarius/` |
| `/es/learn/placements/jupiter-in-pisces/` | `/learn/placements/jupiter-in-pisces/` |

No existing live Spanish file was modified. The live Moon in Scorpio page
(`/es/learn/placements/moon-in-scorpio/`) and the live Spanish planet guides
(`/es/learn/planets/venus/` and `/es/learn/planets/jupiter/`) were read as the
house model for headings, terminology, link style, gender agreement and tone.

## Facts checked against the English

All match.

- **Venus orbital and timing facts:** Venus never sits more than two signs from
  the Sun (Leo FAQ: Sun in Gemini, Cancer, Leo, Virgo or Libra; Capricorn FAQ:
  Sun in Scorpio, Sagittarius, Capricorn, Aquarius or Pisces; Taurus FAQ:
  within a few months of Taurus season). Transit cadence matches each English
  page (about once a year for roughly a month or three to five weeks, longer in
  retrograde years), including every named year and stay: Gemini 2020 (four
  months), Capricorn November 2021 to March 2022 (four months), Leo summer 2023
  (four months), Aries 2025 (two visits, February into late March and late
  April to early June), Pisces 2025 (crossed twice).
- **Venus dignities:** domicile in Taurus and Libra, exaltation in Pisces,
  detriment (exilio) in Aries and Scorpio, fall (caída) in Virgo.
- **Jupiter orbital and timing facts:** roughly 12 years to lap the zodiac and
  about one year per sign (sometimes split across two visits when a retrograde
  recrosses the boundary); Jupiter return near ages 12, 24, 36, 48 and 60
  (Aries and Cancer FAQs) or 12, 24, 36 and 48 (Sagittarius FAQ), matching each
  English twin.
- **Jupiter dignities:** domicile in Sagittarius and traditional domicile in
  Pisces (modern astrology assigns Pisces to Neptune), exaltation in Cancer,
  detriment (exilio) in Gemini and Virgo, fall (caída) in Capricorn.
- **Claims and disclaimers:** Jupiter in Taurus and Jupiter in Libra explicitly
  state that the placement describes appetite and expectation, not a guarantee
  of money or a good marriage, matching the English.
- **Structure and agreement:** every page matches its English twin's FAQ count
  (4 FAQs on all 12 Venus pages and on Jupiter in Gemini, Cancer, Virgo and
  Scorpio; 3 FAQs on Jupiter in Aries, Taurus, Leo, Libra, Sagittarius,
  Capricorn, Aquarius and Pisces) and three body sections. Every numeric figure
  in all 24 files matches the English. Venus keeps feminine agreement and
  Júpiter keeps masculine agreement throughout.

## Findings and changes

### Made in every file (24 files)

- **Doubled planet link removed:** every draft linked `/es/learn/planets/venus/`
  or `/es/learn/planets/jupiter/` twice (once in the opening paragraph, where
  the English glossary link had been retargeted, and again in the first
  section). The opening link was removed in all 24 files, leaving one link to
  the planet guide in "Cómo se nota", matching the live Moon in Scorpio page
  and batch 1.
- **Section headings aligned:** "Cómo se manifiesta" became "Cómo se nota" and
  "El punto de crecimiento" became "Lo que queda por aprender" in all 24 files,
  matching the live Moon in Scorpio page and batch 1. Each article kept its own
  middle heading.
- **Explicit `draft: false`:** added after `updated: 2026-11-15` in all 24
  files, matching the live Spanish placement and planet files.

### Summary by editorial class

1. **Meaning and mistranslation fixes (6):** reversed agent in Venus in Gemini
   flirtation line ("para quienes solo era puntuación"); Venus in Leo "likes
   you" rendered as "te quiere" instead of "le gustas" (twice, opening and "En
   el amor"); Venus in Libra "mantener una pareja" (which means financially
   supporting a partner in Spanish); Jupiter in Capricorn "el viaje en coche"
   for "the ride" (a lift, not a road trip) and "deja que algunas cosas no se
   ganen" (which read as letting things be lost instead of accepting unearned
   gifts).
2. **Vulgarity and regionalisms neutralized for Spain and Latin America (21):**
   replaced "se corren" in Jupiter in Cancer (vulgar in Spain); replaced
   "estacionamiento" (Venus in Aries), "coche" (Jupiter in Aries and
   Capricorn), "agendar" (Venus in Capricorn and Jupiter in Capricorn),
   "pasajes de avión" (Venus in Sagittarius), "reacomodarse" (Venus in Taurus),
   "protagónico" (Venus in Leo), "confiable(s)" (Venus in Leo and Virgo),
   "clima" for weather small talk (Jupiter in Scorpio), "lista de pendientes"
   (Jupiter in Virgo), "arrumba" (Jupiter in Aries), "alcance a" (Jupiter in
   Aries), "por saldar" / "por terminar" regional infinitive phrasing (Venus in
   Cancer, Jupiter in Aries), and "desde afuera/adentro" / "hacia afuera"
   (Jupiter in Aries, Cancer, Leo, Virgo).
3. **English calques, false friends and loanwords removed (45+):** replaced
   every "se lee como" / "lee como" calque for "reads as" (Venus in Aries,
   Gemini, Scorpio, Aquarius; Jupiter in Gemini, Virgo, Sagittarius,
   Capricorn); replaced figurative "sala(s)" for the people in a room (Venus in
   Gemini, Scorpio, Pisces; Jupiter in Leo, Libra, Scorpio, Sagittarius,
   Pisces); replaced "se siente/sienta/sentirse como" for inanimate things or
   situations (Venus in Cancer, Virgo, Scorpio, Sagittarius; Jupiter in Aries,
   Taurus, Leo); replaced "ventanas calculadas" (Venus in Aries, Cancer,
   Scorpio, Pisces; Jupiter in Virgo) with "periodos calculados"; replaced
   "agenda" as a false friend in Jupiter in Scorpio, "triaje" in Venus in
   Scorpio, "testimonio" in Venus in Libra, "brunch" in Jupiter in Scorpio,
   "idealmente" in Jupiter in Gemini and Virgo, "escena" in Jupiter in
   Aquarius, "valor de producción" and "pieza dramática" in Venus in Leo,
   "espacios que se resuelven" in Venus in Libra, "de cobertura" in Jupiter in
   Gemini, and "cuestión/asunto/pregunta de casas" (plural) where the English
   refers to a single house (Jupiter in Cancer, Leo, Virgo, Libra, Scorpio,
   Capricorn, Aquarius, Pisces).
4. **House spelling, punctuation and FAQ alignment (12):** standardized
   "zodíaco" to "zodiaco" (Venus in Aquarius; Jupiter in Aries, Cancer,
   Pisces), "períodos" to "periodos" (Venus in Taurus), guillemets `«basta»` to
   straight quotes `"basta"` (Jupiter in Taurus), "durante tres a cinco
   semanas" to idiomatic "de tres a cinco semanas" / "entre tres y cinco
   semanas" (Venus in Aries, Leo, Virgo, Sagittarius, Aquarius, Pisces),
   aligned "¿Qué significa Júpiter en X?" to "¿Qué significa tener Júpiter en
   X?" (Jupiter in Aries, Scorpio, Pisces), aligned Venus in Capricorn FAQ 2
   with Venus in Leo FAQ 2, aligned Venus in Leo FAQ 4 closing sentence with
   its siblings, and aligned Venus in Pisces closing verb ("ocupe" to "ocupa").

### Itemized findings across the 24 files

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | venus-in-aries | "un deseo que se mueve primero" | Literal calque of "desire that moves first" | "el deseo que toma la iniciativa" |
| 2 | venus-in-aries | "la calma y la complacencia" / "la lengua materna de Venus es la complacencia, y Aries no complace" | "Complacencia" misses "accommodation" (meeting halfway) | "la soltura y la adaptación" / "la lengua materna de Venus es adaptarse, y Aries no se adapta" |
| 3 | venus-in-aries | "se lee como franqueza" | "Reads as" calque | "se traduce en franqueza" |
| 4 | venus-in-aries | "durante tres a cinco semanas ... Las ventanas calculadas" | Awkward preposition; "ventanas" calque for time windows | "de tres a cinco semanas ... Los periodos calculados" |
| 5 | venus-in-aries | "a precio completo el día que apareció" | Literal calque ("full price ... appeared") | "al precio original el día que salió" |
| 6 | venus-in-aries | "puertas sostenidas, bandos tomados" | Literal calque of "doors held, sides taken" | "puertas que te abre, bandos que toma sin dudar" |
| 7 | venus-in-aries | "en un estacionamiento" | Regional noun (Spain says aparcamiento/parking) | "al salir a la calle" |
| 8 | venus-in-aries | "descifrar un humor" | Calque of "decode a mood" | "descifrar su estado de ánimo" |
| 9 | venus-in-aries | "pueden registrarse como una avería" | Clunky calque of "register as malfunction" | "pueden vivirse como una avería" |
| 10 | venus-in-aries | "el impulso de ser primero" | Ambiguous gender and stiff wording | "el afán de ir por delante" |
| 11 | venus-in-aries | "suele ser, en el fondo, una petición de desafío" | Extra commas and stiff noun | "suele ser una petición de reto" |
| 12 | venus-in-taurus | "leen el contacto como un lenguaje" | Calque of "read touch as language" | "entienden el contacto como un lenguaje" |
| 13 | venus-in-taurus | "Los períodos calculados" | Accent inconsistency with batch ("periodos") | "Los periodos calculados" |
| 14 | venus-in-taurus | "El aceite de oliva bueno" | Stiff adjective order | "El buen aceite de oliva" |
| 15 | venus-in-taurus | "y el ajuste se nota" | Mechanical calque of "the fit is audible" | "y la sintonía se nota" |
| 16 | venus-in-taurus | "la sexta vez que ven juntos la serie que les encanta" | Regional plural-you form ("ustedes") | "volver a ver por sexta vez la serie favorita de los dos" |
| 17 | venus-in-taurus | "calibrar un sistema nervioso" | Mechanical verb for a nervous system | "regular un sistema nervioso" |
| 18 | venus-in-taurus | "para reacomodarse sin avisar ... una costumbre" | Regional verb; "rutina"/"costumbre" overlap | "para reorganizarse sin avisar ... una inercia" |
| 19 | venus-in-gemini | "la atracción empieza como conversación" | Slightly stiff title phrasing | "la atracción empieza con una conversación" (59 chars) |
| 20 | venus-in-gemini | "el aburrimiento es de información, no de romance" | Clunky calque of "informational, not romantic" | "el aburrimiento es informativo, no romántico" |
| 21 | venus-in-gemini | "los planetas de la otra persona se mantienen interesados" | Literal personification of planets | "los planetas de la otra persona mantienen vivo el interés mutuo" |
| 22 | venus-in-gemini | "durante un mes" (for "for a month or so") | Dropped approximation | "durante alrededor de un mes" |
| 23 | venus-in-gemini | "capaz de sostener su parte a la una de la mañana" | Calque of "hold up their end" | "capaz de seguirte el ritmo a la una de la mañana" |
| 24 | venus-in-gemini | "aparatos ... una tarifa por curiosidad" | Vague noun; utility-bill calque for "curiosity fee" | "artilugios ... un peaje por curiosidad" |
| 25 | venus-in-gemini | "su encanto difuso ... más interesante de la sala" | "Difuso" means blurry, not "ambient"; "sala" calque | "su encanto espontáneo ... más interesante de la reunión" |
| 26 | venus-in-gemini | "el coqueteo se lee como promesa en personas para quienes solo era puntuación" | Reversed meaning (it was punctuation for Venus, not the other people) plus "se lee como" calque | "el coqueteo les suena a promesa a personas con las que, para esta Venus, solo era un signo de puntuación" |
| 27 | venus-in-gemini | "una primera fila que nadie más recibió ... Dónde aterriza" | Calques of "was given" and "lands" | "una primera fila a la que nadie más tuvo acceso ... Dónde cae" |
| 28 | venus-in-cancer | "menos consuelo a demanda" | Calque of "on demand" | "menos consuelo por encargo" |
| 29 | venus-in-cancer | "Las ventanas calculadas" | Calque of "computed windows" | "Los periodos calculados" |
| 30 | venus-in-cancer | "hecho de pasada el marzo pasado" | Repeated root ("pasada ... pasado") | "suelto de marzo pasado" |
| 31 | venus-in-cancer | "la persona que se siente como un lugar donde vivir" | "Feels like" calque | "la persona que parece un lugar donde vivir" |
| 32 | venus-in-cancer | "estaba administrando esa niebla" | Calque of "managing" | "estaba conteniendo esa niebla" |
| 33 | venus-in-cancer | "una deuda por saldar" | Regional "por + infinitive" | "una deuda que saldar" |
| 34 | venus-in-leo | "La respuesta confiable" | Regional preference (batch uses "fiable") | "La respuesta fiable" |
| 35 | venus-in-leo | "durante tres a cinco semanas ... Las fechas calculadas en esta página muestran los próximos periodos." | Awkward preposition; swapped dates/periods relative to English and siblings | "entre tres y cinco semanas ... Los periodos calculados en esta página muestran las próximas fechas." |
| 36 | venus-in-leo | "si esta persona te quiere, no te quiere. Cuando te quiera..." | Mistranslation: English says "likes you", stronger than intended | "si le gustas a esta persona, no le gustas. Cuando le gustes..." |
| 37 | venus-in-leo | "una pieza dramática antes que cinco prudentes" | Calque of "dramatic piece ... safe ones" | "una pieza llamativa antes que cinco discretas" |
| 38 | venus-in-leo | "valor de producción" | Literal calque of "production value" | "puesta en escena" |
| 39 | venus-in-leo | "no se limita a quererte" | Same overstatement of "not merely liked" | "no se conforma con que le gustes" |
| 40 | venus-in-leo | "el mal humor" | Weakens "sulking" | "el enfurruñamiento" |
| 41 | venus-in-leo | "papel protagónico" | Regional adjective (LatAm) | "papel protagonista" |
| 42 | venus-in-virgo | "lo que se siente como amor recibido ... más confiable" / "más confiables" | "Feels like" calque; regional "confiable" | "lo que cuenta como amor recibido ... más fiable" / "más fiables" |
| 43 | venus-in-virgo | "es el espejo cargado" | Calque of "charged mirror" | "es el espejo con más tensión" |
| 44 | venus-in-virgo | "durante tres a cinco semanas" | Awkward preposition | "entre tres y cinco semanas" |
| 45 | venus-in-virgo | "la cosa sencilla y bien hecha antes que la llamativa" | Literal "la cosa" calque | "lo sencillo y bien hecho antes que lo llamativo" |
| 46 | venus-in-virgo | "aceptar ayuda se siente como que te sorprendan en falta" | "Feels like" calque | "aceptar ayuda da la sensación de que te sorprenden en falta" |
| 47 | venus-in-virgo | "dejar que lo suficientemente bueno sea amado" | Passive English calque | "amar lo que ya está bien así" |
| 48 | venus-in-virgo | "mantiene ... mantiene ... mantenimiento ... mantenimiento" | Four repetitions of the same root | "cuida ... cuida ... mantiene ... dejado de ocuparse de él ... ese cuidado" |
| 49 | venus-in-libra | "la respuesta que se sostiene" | Calque of "holds up" | "la respuesta que de verdad sirve" |
| 50 | venus-in-libra | "espacios que se resuelven, nada que grite" | Literal calque of "rooms that resolve, nothing shouting" | "espacios equilibrados, donde nada desentona" |
| 51 | venus-in-libra | "el cuadro que eligieron entre los dos" | Regional plural-you verb | "el cuadro elegido entre los dos" |
| 52 | venus-in-libra | "ama la forma de dos ... la pareja mantenida como otros mantienen un jardín" | Clipped calque; "mantener una pareja" means supporting financially | "ama la forma misma de la pareja ... la relación cuidada como otros cuidan un jardín" |
| 53 | venus-in-libra | "El costo es con qué se compró la paz. Complaciente en la superficie..." | Clipped syntax | "El costo es el precio al que se compró la paz. Parecer complaciente por fuera..." |
| 54 | venus-in-libra | "un yo tan entrenado en acomodarse ... de lo que ese yo" | Repeated "yo" and calque | "un yo tan acostumbrado a adaptarse ... de lo que, a solas..." |
| 55 | venus-in-libra | "añade testimonio ... Dónde se juega" | False friend ("testimonio") and calque ("plays out") | "suma su propia voz ... Dónde se despliega" |
| 56 | venus-in-scorpio | "eso se lee como intensidad" | "Reads as" calque | "eso se traduce en intensidad" |
| 57 | venus-in-scorpio | "Las ventanas calculadas" | Calque of "computed windows" | "Los periodos calculados" |
| 58 | venus-in-scorpio | "encantadora con toda una sala ... un triaje" | "Sala" calque; medical jargon "triaje" | "encantadora con toda una reunión ... una criba" |
| 59 | venus-in-scorpio | "El punto de crecimiento es aprender" (in body) | Clashed with old section heading | "El reto es aprender" |
| 60 | venus-in-scorpio | "se siente como morir un poco, y el control se siente como un seguro" | Double "feels like" calque | "equivale a morir un poco, y el control parece un seguro" |
| 61 | venus-in-scorpio | "deja que la gente sea vista por completo sin retenerla en observación" | Passive calque; clinical "retenerla en observación" | "permite que las personas se muestren tal como son sin mantenerlas bajo observación" |
| 62 | venus-in-scorpio | "Dónde se manifiesta esto" | Aligned with "Cómo se nota" | "Dónde se nota esto" |
| 63 | venus-in-sagittarius | "un compromiso que se mueve" (description) | Drops "has to include motion" | "un compromiso que exige movimiento" (139 chars) |
| 64 | venus-in-sagittarius | "una persona que se sienta como una dirección" | "Feels like" calque (also reads as "sits down") | "una persona que parezca una dirección" |
| 65 | venus-in-sagittarius | "durante tres a cinco semanas" | Awkward preposition | "de tres a cinco semanas" |
| 66 | venus-in-sagittarius | "pasajes de avión ... la ronda invitada a toda la mesa" | Regional "pasajes"; awkward "invitada a" | "vuelos ... la ronda pagada para toda la mesa" |
| 67 | venus-in-sagittarius | "Es en las semanas comunes, las que no traen ninguna partida, donde" | Cleft calque; "partida" ambiguous | "En las semanas corrientes, las que no traen ninguna salida, es donde" |
| 68 | venus-in-capricorn | "¿Con qué signos solares se puede tener Venus en Capricornio?" | Aligned with Venus in Leo FAQ 2 | "¿Qué signos solares pueden tener Venus en Capricornio?" |
| 69 | venus-in-capricorn | "no le mueve un pelo" | Awkward idiom form | "ni la inmuta" |
| 70 | venus-in-capricorn | "la calidez se agenda" | Regional verb | "la calidez se programa" |
| 71 | venus-in-aquarius | "te pide encogerte" (description) | Literal calque of "shrink" | "te pide achicarte" |
| 72 | venus-in-aquarius | "del zodíaco" | House spelling is "zodiaco" | "del zodiaco" |
| 73 | venus-in-aquarius | "durante tres a cinco semanas" | Awkward preposition | "de tres a cinco semanas" |
| 74 | venus-in-aquarius | "todavía el decimoquinto" | Stiff ordinal in conversational prose | "todavía al cabo de quince" |
| 75 | venus-in-aquarius | "lo antiguo cruzado con lo futuro ... la cosa rara y exacta" | Stiff calques | "lo antiguo mezclado con lo futurista ... la pieza rara y exacta" |
| 76 | venus-in-aquarius | "plan de remodelación" | Regional noun | "plan de reformas" |
| 77 | venus-in-aquarius | "se lee como frialdad" | "Reads as" calque | "se percibe como frialdad" |
| 78 | venus-in-aquarius | "debería ser corriente, la reafirmación dada porque se quería" | Ambiguous "corriente" and "se quería" | "debería ser sencilla: dar seguridad porque la otra persona la quería" |
| 79 | venus-in-pisces | "durante tres a cinco semanas ... Las ventanas calculadas" | Preposition and "ventanas" calque | "de tres a cinco semanas ... Los periodos calculados" |
| 80 | venus-in-pisces | "emigra hacia la belleza" | "Emigra" is for people/animals | "se escapa hacia la belleza" |
| 81 | venus-in-pisces | "se quedan con el mérito" | Misses "borrow the credit" | "viven de ese crédito" |
| 82 | venus-in-pisces | "perdona pronto, imagina con generosidad, adora en concreto, incluidas" | Clunky calque of "adored specifically including" | "te perdona pronto, te imagina con generosidad y te adora con todo, incluidas precisamente" |
| 83 | venus-in-pisces | "que de verdad está en la sala" | "In the room" calque | "que de verdad tiene delante" |
| 84 | venus-in-pisces | "el acto de desaparición ... la semana inalcanzable" | Literal calque; "inalcanzable" means unattainable, not unreachable | "el arte de esfumarse ... la semana ilocalizable" |
| 85 | venus-in-pisces | "del hermoso quizás ... que ocupe tu Venus" | Awkward nominalized "quizás"; verb mood misaligned with siblings | "de un hermoso tal vez ... que ocupa tu Venus" |
| 86 | jupiter-in-aries | "¿Qué significa Júpiter en Aries?" | Aligned with siblings ("tener ...") | "¿Qué significa tener Júpiter en Aries?" |
| 87 | jupiter-in-aries | "Desde afuera ... desde adentro se siente como arrojo" (and "desde afuera" in body) | Regional "desde afuera/adentro"; "feels like" calque | "Desde fuera ... desde dentro se vive como arrojo" / "desde fuera" |
| 88 | jupiter-in-aries | "el zodíaco" | House spelling is "zodiaco" | "el zodiaco" |
| 89 | jupiter-in-aries | "alcance a abrir la boca ... se arrumba en un cajón ... adentro" | Regionalisms | "llegue a abrir la boca ... se estanca en un cajón ... dentro" |
| 90 | jupiter-in-aries | "en el coche" | Spain-only noun (live articles use "auto") | "en su auto" |
| 91 | jupiter-in-aries | "cosas por terminar" | Regional "por + infinitive" | "cosas que terminar" |
| 92 | jupiter-in-taurus | "llega más fácil" | Colloquial adverbial adjective | "llega con más facilidad" |
| 93 | jupiter-in-taurus | "hacia el regreso que hacia el alcance ... una cosa a la vez" | Calques of "range" and "one item at a time" | "hacia volver que hacia abarcar terreno ... de una en una" |
| 94 | jupiter-in-taurus | "empieza a sentirse como una intromisión ... «basta»" | "Feels like" calque; guillemets instead of house straight quotes | "empieza a parecer una intromisión ... \"basta\"" |
| 95 | jupiter-in-taurus | "ocurre todo este amueblado" | Awkward nominalization of "furnishing" | "se instala todo este mobiliario" |
| 96 | jupiter-in-gemini | "eso se lee como dispersión" | "Reads as" calque | "eso se traduce en dispersión" |
| 97 | jupiter-in-gemini | "nunca ha dicho sentirse saciado" | Clunky calque of "reported feeling full" | "nunca se ha declarado saciado" |
| 98 | jupiter-in-gemini | "La suerte aquí es de cobertura" | Reads as insurance/mobile coverage | "Aquí la suerte es cuestión de alcance" |
| 99 | jupiter-in-gemini | "los que sostienen la estructura ... idealmente varias" | Vague reference; "ideally" anglicism | "justo la pieza que sostiene la estructura ... mejor si son varias" |
| 100 | jupiter-in-gemini | "Saber acerca de las cosas ... saberlas ... degradado" | Calque of "knowing about"; stiff verb choice | "Saber sobre las cosas ... conocerlas ... relegado" |
| 101 | jupiter-in-cancer | "La lógica cotidiana se sostiene" | Calque of "holds up" | "La lógica cotidiana tiene todo el sentido" |
| 102 | jupiter-in-cancer | "al zodíaco" | House spelling is "zodiaco" | "al zodiaco" |
| 103 | jupiter-in-cancer | "las paredes se corren en silencio" | "Correrse" reads as vulgar in Spain | "las paredes se apartan en silencio" |
| 104 | jupiter-in-cancer | "hacia afuera ... se sienta habitada" | Regional "afuera"; "feel inhabited" calque | "hacia fuera ... parezca habitada" |
| 105 | jupiter-in-cancer | "Quien está siendo alimentado" | Passive progressive English calque | "Quien come a su mesa" |
| 106 | jupiter-in-cancer | "la manera aprobada de no preguntar nunca qué le apetece a quien cocina" | Calque of "approved way"; drops "hungry for" image | "la forma aceptada de no preguntar nunca de qué tiene hambre quien cocina" |
| 107 | jupiter-in-cancer | "ocurre todo este hacer sitio es una cuestión de casas" | Clunky infinitive; plural "casas" for "a house question" | "haces todo este sitio depende de la casa" |
| 108 | jupiter-in-leo | "caldea la sala entera" (description) | "Sala" calque for people in a room | "caldea todo el ambiente" |
| 109 | jupiter-in-leo | "esperando que la sala entre en calor, y las salas suelen responder" | Same "sala" calque | "esperando que el ambiente se anime, y la gente suele responder" |
| 110 | jupiter-in-leo | "esperando que la sala se alegre de verlo llegar, y las salas..." | Same "sala" calque | "esperando que los presentes se alegren de verlo llegar, y la gente..." |
| 111 | jupiter-in-leo | "hacia afuera ... una entrada que se cumple a sí misma" | Regional "afuera"; opaque calque of "self-fulfilling entrance" | "hacia fuera ... una entrada que cumple su propia profecía" |
| 112 | jupiter-in-leo | "se sienta como un estreno ... se sienta el mundo" / "sentirse como crecimiento" | Triple "feel like" calque | "parezca un estreno ... se viva el mundo" / "parecer crecimiento" |
| 113 | jupiter-in-leo | "cuestión de casas" | Plural for "a house question" | "cuestión de casa" |
| 114 | jupiter-in-virgo | "eso se lee como crecimiento ... idealmente antes del viernes ... ventanas calculadas" | "Reads as", "ideally" and "windows" calques | "eso se traduce en un crecimiento ... a ser posible antes del viernes ... periodos calculados" |
| 115 | jupiter-in-virgo | "se ve milagroso desde afuera y rutinario desde adentro" | Regionalisms and calque | "parece milagroso desde fuera y rutinario desde dentro" |
| 116 | jupiter-in-virgo | "aprendizaje de oficio ... el oficio aprendido" | Repeated "oficio" in one sentence | "aprendizaje práctico ... el oficio aprendido" |
| 117 | jupiter-in-virgo | "lista de pendientes ... asunto de casas" | "Pendientes" means earrings first in Spain; plural "casas" | "lista de tareas pendientes ... depende de la casa" |
| 118 | jupiter-in-libra | "un aliado en la sala" / "entra en suficientes salas" | "Room" calques | "un aliado al lado" / "entra en suficientes reuniones" |
| 119 | jupiter-in-libra | "casi por estructura" | Calque of "almost structurally" | "casi por sistema" |
| 120 | jupiter-in-libra | "es una cuestión de casas" | Plural for "a house question" | "depende de la casa" |
| 121 | jupiter-in-scorpio | "¿Qué significa Júpiter en Escorpio?" | Aligned with siblings | "¿Qué significa tener Júpiter en Escorpio?" |
| 122 | jupiter-in-scorpio | "toda la agenda del signo ... hablar del clima" | False friend ("agenda"); regional "clima" for weather talk | "todo el repertorio del signo ... hablar del tiempo" |
| 123 | jupiter-in-scorpio | "llega más fácil ... se abren salas" | Colloquial adverb; "rooms open" calque | "llega con más facilidad ... se abren puertas" |
| 124 | jupiter-in-scorpio | "el bar donde bebe el pueblo de verdad ... no vuelve a sacarlo nunca" | "Pueblo" narrows "the actual town"; vague "sacarlo" | "el bar adonde va la gente del lugar ... no vuelve a mencionarlo nunca" |
| 125 | jupiter-in-scorpio | "se le aplica al brunch ... una pregunta de casas" | English loanword; plural "casas" | "se le aplica hasta a un desayuno de domingo ... depende de la casa" |
| 126 | jupiter-in-sagittarius | "la tradición lee como plena fuerza" | "Reads as" calque | "la tradición interpreta como plena fuerza" |
| 127 | jupiter-in-sagittarius | "llega más fácil ... la sala donde se discute" | Colloquial adverb; "sala" calque | "llega con más facilidad ... la reunión donde se discute" |
| 128 | jupiter-in-sagittarius | "presentarse a gran escala" | Slightly stiff for "attendance at scale" | "estar presente a gran escala" |
| 129 | jupiter-in-sagittarius | "reservado como una semana" | Literal calque of "booked as a week" | "planeado para una semana" |
| 130 | jupiter-in-sagittarius | "el reflejo de partir ... sabían desde temprano ... intenta partir" | Formal "partir"; regional "desde temprano" | "el reflejo de marcharse ... sabían desde el principio ... intenta marcharse" |
| 131 | jupiter-in-capricorn | "optimismo con carga" (title) | Misses structural image of "optimism under load" | "optimismo bajo carga" |
| 132 | jupiter-in-capricorn | "eso se lee como optimismo con condiciones" | "Reads as" calque | "eso se traduce en un optimismo con condiciones" |
| 133 | jupiter-in-capricorn | "sale más fácil ... es casi todo lo que es una oportunidad" | Colloquial adverb; repeated "es" | "sale con más facilidad ... es casi todo lo que significa tener una oportunidad" |
| 134 | jupiter-in-capricorn | "se agenda ... el viaje en coche" | Regional "agendar"; Spain-only "coche" and mistranslation of "the ride" | "se programa ... llevarte en auto" |
| 135 | jupiter-in-capricorn | "deja que algunas cosas no se ganen ... cuestión de casas" | Reads as letting things be lost instead of unearned; plural "casas" | "permite que algunas cosas lleguen sin ganárselas ... cuestión de casa" |
| 136 | jupiter-in-aquarius | "conectadas a medias" | Sounds like broken connection rather than "loosely connected" | "con vínculos sueltos" |
| 137 | jupiter-in-aquarius | "por una escena, una reunión o un único museo extraño que a nadie más se le ocurrió querer" | Anglicism "escena"; literal calque "se le ocurrió querer" | "por un ambiente cultural, un encuentro o un único museo extraño que a nadie más se le ocurrió buscar" |
| 138 | jupiter-in-aquarius | "por encima de todas las cercas" | Literal calque of "across every fence" | "más allá de todas las barreras" |
| 139 | jupiter-in-aquarius | "Se presenta en el martes cualquiera de un amigo ... una cuestión de casas" | English word order; plural "casas" | "Aparece un martes cualquiera en la vida de un amigo ... depende de la casa" |
| 140 | jupiter-in-pisces | "¿Qué significa Júpiter en Piscis?" | Aligned with siblings | "¿Qué significa tener Júpiter en Piscis?" |
| 141 | jupiter-in-pisces | "El único borde que vigilar" | English means limit/risk here, not Pisces's edges | "El único límite que conviene vigilar" |
| 142 | jupiter-in-pisces | "ninguna pide documentos ... lectura sin palabras de una sala" | Vague "documentos" for "identification"; "sala" calque | "ninguna pide identificación ... lectura sin palabras de un ambiente" |
| 143 | jupiter-in-pisces | "del zodíaco ... una cuestión de casas" | House spelling is "zodiaco"; plural "casas" | "del zodiaco ... depende de la casa" |

### Read and kept on purpose

- **"auto"** in Venus in Sagittarius, Jupiter in Aries and Jupiter in
  Capricorn: matches the live Spanish Mercury and third-house guides and batch
  1 (Moon in Sagittarius).
- **"bordes"** in Venus in Pisces ("amor sin bordes") and Jupiter in Pisces
  ("crecer sin bordes"): matches the live Spanish Jupiter planet guide
  ("Piscis, el signo sin bordes fijos") and carries the English water-and-edges
  image cleanly.
- **"sala"** where it denotes a physical room or theater auditorium (Venus in
  Aries "cruza la sala", Venus in Leo "luces de la sala apagadas", Jupiter in
  Leo "público en la sala" and "sala llena", Jupiter in Scorpio "desde el otro
  lado de la sala").
- **Seasonal phrasing:** Venus in Cancer uses "del solsticio de junio" for
  "midsummer" and Venus in Sagittarius specifies "otoño boreal" for "late
  fall", while the other seasonal Venus FAQs follow their English twins.
- **"enfurruñamiento"** in Venus in Aries and Venus in Leo: matches batch 1's
  choice for sulking.
- **`published` and `updated`** remain `2026-11-15` across all 24 files, as in
  the drafts and batch 1.

## Scope note on sitemap and placement chrome

- `src/data/learn-translations.json` gains the 24 new paths under `"es"` (47
  entries total on `main`, zero duplicates). Both `src/pages/sitemap.xml.ts`
  and `scripts/i18n-hreflang-policy.mjs` read `learn-translations.json`
  dynamically; because this change does not edit any already-live Spanish
  placement page, `src/pages/sitemap.xml.ts` does not need a manual edit.
- Placement chrome adjustments in `src/components/learn/LocalizedLearnArticle.astro`
  (including masculine agreement "¿Es este tu Júpiter?" and linking
  untranslated sibling placements to English with `hreflang="en"`) are already
  carried by PR #1423 and are intentionally not duplicated here to avoid merge
  conflicts.

## Rule and automated checks

Verified locally via Python, Ruby YAML parser and Node regex scripts against
this sparse worktree (full Astro build, link crawler, schema validation and
Playwright suites run in GitHub Actions CI):

- All 24 files present under `src/content/learn-i18n/es/placements/`, valid
  YAML frontmatter, exact `kind: placement`, `locale: es`, matching `planet`
  and `sign` enums, and `draft: false`.
- Titles: 32 to 59 characters (Zod schema limit: 60).
- Descriptions: 139 to 155 characters (Zod schema limit: 155).
- Zero em dashes, en dashes, figure dashes, minus signs, curly quotes or
  guillemets anywhere in frontmatter or body across all 24 files.
- Zero leftover English prose or loanwords; all numbers match their English
  twins.
- Every internal link points to a live Spanish route (`/es/learn/planets/venus/`,
  `/es/learn/planets/jupiter/`, `/es/{sign}/`, `/es/birth-chart/`,
  `/es/compatibility/`), with zero duplicate links and zero silent English
  links.
- `src/data/learn-translations.json` is valid JSON with all 24 new paths added
  and zero duplicates.
- Consumer-boundary vocabulary and wing-destination regexes from
  `scripts/consumer-boundary-lib.mjs`: 0 violations across all 25 changed
  files.

## What an AI review cannot catch

- How a native speaker hears rhythm, humour and register across Mexico,
  Argentina, Colombia and Spain, and whether playful turns (the Taurus
  "optimismo con despensa", the Gemini "peaje por curiosidad", the Pisces
  "semana ilocalizable") land equally well in every region.
- Regional vocabulary preferences that a speaker from a given country might
  still adjust (for example "suéter" in Venus in Cancer or "auto" in three
  articles).
- Whether local astrology communities prefer alternative phrasing for terms
  like "posición" (placement), "domicilio" or "exilio" in consumer copy.

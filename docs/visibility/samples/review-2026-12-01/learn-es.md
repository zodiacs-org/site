# Spanish Learn batch: editorial review, 2026-12-01

Job: ZOD-393. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Latin American and Spain friendly, tú). It did not write the
drafts. This is not a native human review.

## What was read

Nine articles, each read in full (frontmatter, FAQ and body) next to its
English twin in `src/content/learn/`. The drafts came from
`drafts/learn-i18n/es/` on `drafts/learn-i18n-es` (draft PR #1173), copied
with `git show`; that branch was not changed.

| Spanish page | English source |
|---|---|
| `/es/learn/planets/uranus/` | `/learn/planets/uranus/` |
| `/es/learn/planets/neptune/` | `/learn/planets/neptune/` |
| `/es/learn/planets/pluto/` | `/learn/planets/pluto/` |
| `/es/learn/houses/second-house/` | `/learn/houses/second-house/` |
| `/es/learn/houses/third-house/` | `/learn/houses/third-house/` |
| `/es/learn/houses/fourth-house/` | `/learn/houses/fourth-house/` |
| `/es/learn/houses/sixth-house/` | `/learn/houses/sixth-house/` |
| `/es/learn/houses/ninth-house/` | `/learn/houses/ninth-house/` |
| `/es/learn/houses/eleventh-house/` | `/learn/houses/eleventh-house/` |

No live Spanish file was replaced: none of the nine existed in
`src/content/learn-i18n/es/`.

## Facts checked against the English

All match: Uranus found 1781, 84-year lap, about seven years per sign,
quarter marks at 21, 42, 63 and 84, about five months retrograde a year;
Neptune found 1846 by Le Verrier and the Berlin observatory, about 165 years,
about 14 per sign, square near 41; Pluto reclassified 2006 (the Prague vote),
found 1930, about 248 years, 12 to 31 years per sign, in Scorpio about 1983
to 1995, inside Neptune's orbit 1979 to 1999, retrograde five to six months a
year, the United States Pluto return in 2022 against 1776; the 9:15 Monday
and the Tuesday-morning workday; the IC (imum coeli) and how Placidus and
whole-sign houses treat it. Venus and la Luna keep feminine agreement
throughout. Every FAQ count, heading count and link count equals the English.

## Findings and changes

| # | File | Text as drafted | Problem | Change |
|---|---|---|---|---|
| 1 | uranus | "la forma de vivir que los padres de nadie entienden" | Calque of "nobody else's parents": in Spanish it says no parent at all understands | "la forma de vivir que no entienden los padres de los demás" |
| 2 | uranus | "Urano recorre el zodíaco" | Spelling differs from the live Learn articles, which use "zodiaco" (both are correct) | "zodiaco" |
| 3 | uranus | "El tránsito de mitad de vida de la astrología es anterior por varios siglos al cliché de la crisis de los cuarenta" | Not true as stated (it follows the English "by some centuries"): Uranus was found in 1781 and "midlife crisis" was coined in 1965, so less than two centuries | "es muy anterior al cliché". The English line has the same problem and is left for the English owner |
| 4 | neptune | "La cartera de Neptuno es todo lo que no tiene bordes duros" | "Portfolio" rendered as a money word (wallet, portfolio) | "A Neptuno le toca todo lo que no tiene bordes duros" |
| 5 | neptune | "Nadie vive una vuelta de Neptuno a casa" | Calque of "Neptune homecoming"; reads oddly | "Nadie llega a ver a Neptuno volver a casa" |
| 6 | neptune | "Neptuno además pasa a retrógrado unos cinco meses cada año" | "Pasa a" means "turns"; the sense is "is retrograde for" | "está retrógrado unos cinco meses cada año" |
| 7 | pluto | "Lo que describe es la cartera del inframundo" | Same money calque as #4 | "Lo que describe pertenece al inframundo" |
| 8 | pluto | "una votación en Praga no cambió qué" | Calque of "didn't change what"; ungrammatical in Spanish | "no cambió lo que describía" |
| 9 | pluto | "el patrón confiable es que el armario se abre" | Stiff calque of "the reliable pattern" | "lo que se repite es que el armario se abre" |
| 10 | second-house | "Capricornio presupuesta como un ingeniero" | "Presupuestar" means to cost a job, not to keep a budget | "lleva las cuentas como un ingeniero" |
| 11 | second-house | "a veces en el camino de vuelta después de recibirlos" | Wordy and literal | "a veces de camino a casa, apenas los recibe" |
| 12 | third-house | "Lo mismo la comunicación diaria:" | Missing verb | "Lo mismo pasa con la comunicación diaria:" |
| 13 | third-house | "pocas palabras y bien decididas" | "Decididas" does not describe words | "pocas palabras, y firmes" |
| 14 | third-house | "Ninguno es un equipo mejor que otro" | "Equipo" reads as "team", not "equipment" | "Ninguno viene mejor equipado que otro" |
| 15 | third-house | "guardar los mensajes ... el amigo cuyos textos se leen como pequeños regalos" | "Textos" for text messages is an anglicism | "guardar lo que escribe ... el amigo cuyos mensajes parecen pequeños regalos" |
| 16 | fourth-house | "Placidus" (twice) | The live tenth-house article writes "Plácidus" | "Plácidus" |
| 17 | fourth-house | "la cuarta es donde dejas de hacer una" | "Stop performing one [entrance]" lost: "hacer una" has no clear object | "La carta empieza en el ascendente con una entrada en escena; la cuarta es donde dejas de actuar." |
| 18 | sixth-house | "la tanda de ropa sucia" | Unidiomatic | "la ropa por lavar" |
| 19 | sixth-house | "Puedes amar una y guardarle rencor a la otra" | "Una ... la otra" has no clear antecedent after "el trabajo ... la carrera" | "Puedes amar tu trabajo diario y guardarle rencor a tu carrera, o al revés" |
| 20 | sixth-house | "Saturno tiende a cargas pesadas al principio y maestría después" | Ungrammatical second half | "Saturno suele cargar con mucho trabajo al principio y alcanzar la maestría después" |
| 21 | sixth-house | "un almuerzo saltado se registra como un suceso emocional" | Calque of "a skipped lunch" | "saltarse el almuerzo se registra como un suceso emocional" |
| 22 | ninth-house | "la oportunidad vive casi siempre a la distancia" | "A la distancia" is regional and vague | "casi siempre lejos" |
| 23 | ninth-house | "Mercurio forma un traductor en todos los sentidos" | "Formar" (to train) is the wrong verb for "makes a translator" | "Mercurio aquí es traductor en todos los sentidos" |
| 24 | eleventh-house | "si fundas o formas parte fiable del grupo, quien organiza o quien llega temprano" | Broken parallel: the last pair has no verb | "si fundas o eres un miembro fiable, si eres quien organiza o quien llega temprano" |
| 25 | eleventh-house | "no deseos al aire" | Unidiomatic | "no deseos vagos" |
| 26 | eleventh-house | "Saturno tiene pocos amigos, y de los que aguantan el peso" | Literal "load-bearing"; the clause dangles | "Saturno tiene pocos amigos, y todos son pilares" |

Also added `draft: false` to each file, as the live Spanish files carry it
(the schema default is the same, so nothing changes in behaviour).

Read and kept on purpose:

- neptune FAQ: "Ninguna de las dos cosas, en rigor." for "Neither, reliably."
  It keeps the sense (strictly neither), unlike the French and Russian drafts
  noted on ZOD-391.
- third-house: "para bien o para complicado" bends "para bien o para mal" the
  same way the English "for good or for complicated" bends "for good or for
  ill"; a Spanish reader gets it.
- Latin American usage ("auto", "maneja", "currículum", "alguien más") is
  consistent with the live Spanish articles.
- Money words in the second house ("dinero", "sueldo", "ingresos",
  "presupuestos") mirror the English house topic. Nothing gives financial
  advice, timing or guarantees.
- Health in the sixth house keeps the English disclaimer: "no es un
  instrumento de diagnóstico, y nada en una carta natal reemplaza a un médico
  de verdad". No health prediction.

## Rule checks

- No em or en dash, figure dash or minus sign in the nine files.
- No English left in the prose.
- No token, market or crypto word; `npm run check:consumer-boundary` is clear.
- Links: every internal link is `/es/` prefixed, as in the live articles.
  Targets are live Spanish pages (sign guides, `/es/birth-chart/`, the Learn
  articles of this batch and the earlier ones) or, for the aspects, the
  Spanish "not translated yet" page that links to the English, which is how
  the live Spanish Saturn article's square link already works. No link lands on a
  404 (checked by `node scripts/check-dist.mjs` on the build).

## What an AI review cannot catch

- How a native reader hears rhythm, humour and register, and whether the
  playful lines (the house metaphors, "para bien o para complicado") land in
  each country.
- Regional preferences a reader from a given country would change (for
  example "auto" against "coche", "currículum" against "CV").
- Whether the astrology terms match what Spanish-speaking astrologers say in
  practice beyond the site's own glossary (for example "Plácidus" with an
  accent, "fondo del cielo" for IC).
- `published` and `updated` stay at the drafts' 2026-11-15, as in PR #1099;
  the pages would go live later than that date.

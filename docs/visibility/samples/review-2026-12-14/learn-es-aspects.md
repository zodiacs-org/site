# Spanish Learn aspects: editorial review, 2026-12-14

Job: ZOD-532. Reviewer: an AI pass reading as a demanding native Spanish
editor (neutral Spanish for Latin America and Spain, tú). It did not write the
drafts. This is not a native speaker's read; a native review is still owed.

## What was read

The five major-aspect articles, each in full (frontmatter, FAQ and body) next
to its English twin in `src/content/learn/aspects/`. The drafts came from
`drafts/learn-i18n/es/aspects/` on `drafts/learn-i18n-es` (head `726bedca5`),
fetched through the GitHub contents API; that branch was not checked out or
changed.

| Spanish page (once released) | English source |
|---|---|
| `/es/learn/aspects/conjunction/` | `/learn/aspects/conjunction/` |
| `/es/learn/aspects/opposition/` | `/learn/aspects/opposition/` |
| `/es/learn/aspects/sextile/` | `/learn/aspects/sextile/` |
| `/es/learn/aspects/square/` | `/learn/aspects/square/` |
| `/es/learn/aspects/trine/` | `/learn/aspects/trine/` |

## Status: staged, not released

All five files carry `draft: true` and are not in
`src/data/learn-translations.json`, so no page, hreflang entry or sitemap row
exists yet. Releasing means removing `draft: true`, listing the five English
paths under `es`, and bumping `published` and `updated` to the release date.
That is a small follow-up edit once #1444 and the other open Learn pull
requests have landed. The `published` and `updated` dates are 2026-12-14, the
date of this pass.

## Facts checked

Orbs were read from the engine, `@zodiacs/engine/internal/math` `ASPECTS`, not
from the English prose. Every figure on the five pages matches it.

| Aspect | Angle | Orb | Orb with Sun or Moon |
|---|---|---|---|
| Conjunction | 0° | 8° | 10° |
| Sextile | 60° | 4° | 5° |
| Square | 90° | 7° | 8° |
| Trine | 120° | 7° | 8° |
| Opposition | 180° | 8° | 10° |

The element and modality claims also match the English and the zodiac: squares
join signs of one modality in clashing elements; oppositions join one
modality in compatible elements (fire with air, earth with water); trines stay
inside one element; sextiles join fire with air and earth with water.

## Terms

Checked against the live `/es/learn/` pages: cuadratura (never "cuadrado"),
trígono, sextil, oposición, conjunción, orbe, carta natal, "calculadora de
carta natal". Aspect names agree with the existing links to
`/es/learn/aspects/square/` and `/es/learn/aspects/trine/` in the published
placement and planet pages. Sign links use the same `/es/{sign}/` form as the
rest.

## Changes made to the drafts

The drafts were already close. The edits are small and each one fixes a
specific problem.

| Where | Draft | Now | Why |
|---|---|---|---|
| conjunction, body | "Luna-Marte se lee como un gatillo fácil" | "como una mecha corta" | "Gatillo fácil" means police violence in much of Latin America. |
| conjunction, body | "lo que dices es, para tu incomodidad, quien eres" | "por incómodo que resulte, quien eres" | Calque of "inconveniently". |
| conjunction | "comparten un solo micrófono" | "se reparten un solo micrófono" | Closer to the English joke. |
| conjunction, heading | "Entender bien la mezcla" | "Acertar con la mezcla" | Natural verb for "getting it right". |
| opposition, body | "el otro se les asigna a parejas" | "el otro se atribuye a parejas" | Stray "les". |
| opposition, body | "gente seria y que se guarda todo" | "gente severa que se guarda todo" | "Stern", not "serious". |
| opposition, body | "la calidez y el muro son ambos tuyos" | "tanto la calidez como el muro son tuyos" | Natural construction. |
| opposition, body | "te opone resistencia" | "te planta cara" | Idiom for pushing back. |
| opposition, FAQ | "¿Qué orbe usa una oposición?" | "¿Qué orbe se usa para una oposición?" | Same question form on all five pages. |
| opposition, description | 156 characters | 147 | Over the 155 limit. |
| sextile, body | "una puerta sin llave" | "una puerta que nadie cerró con llave" | "Sin llave" reads as a door with no key. |
| sextile, body | "Aries hace sextil con Géminis" | "Aries forma sextil con Géminis" | Usual verb for an aspect. |
| sextile, FAQ | "no pase esa prueba de todos modos no se iba a sentir" | "no pase ese filtro, de todos modos, no se iba a notar" | Clearer, and punctuated. |
| square, FAQ and body | "direcciones opuestas", "elementos hostiles" | "objetivos cruzados", "elementos que chocan" | "Opposite" suggested an opposition, and the English says cross-purposes. |
| square, body | "conectados al mismo pedal" | "atados al mismo pedal" | Closer to "wired to". |
| square, body | "discusión recurrente contigo" | "con uno mismo" | Avoids a gendered ending. |
| square, body | "te maneja la vida", "manda un memorando" | "manda en tu vida", "envía un aviso" | Less stiff. |
| square, body | "no vale nada si no la tocas" | "inútil sin usar, transformadora cuando se usa" | A membership is used, not touched. |
| trine, body | "Venus en trígono a Júpiter" | "en trígono con Júpiter" | One preposition for every aspect except the opposition ("en oposición a"). |
| trine, body | "la combinación que llaman una vida con suerte quienes solo ven…" | "que quienes solo ven los resultados llaman una vida con suerte" | The subject sat at the end of the sentence. |
| trine, body | "las cartas que enganchan uno al otro" | "que ponen uno al servicio del otro" | "Harness one to the other". |
| all five, orbs | "dentro de" / "a menos de" | "a N grados o menos" | The engine counts the orb as inclusive. |

Not changed on purpose: "luna llena" in lower case, the "confiable" in the
sextile close (the live Spanish pages use both "confiable" and "fiable"), and
the longer titles "La cuadratura en astrología" and "El trígono en astrología",
which keep the word's astrological sense clear in search results.

## Checks

- Titles 47 to 58 characters (limit 60); descriptions 144 to 153 (limit 155).
- No em or en dashes; no token, market, price or prediction language.
- Nothing promises an outcome. Claims are framed as what astrologers say or
  what the chart "reads as", as the English does. Numerology and tarot are not
  mentioned.
- No live Spanish file was replaced, and `learn-translations.json` was not
  touched beyond restoring the empty `pt`, `fr` and `it` lists from #1444.

## Gate results (local, 2026-12-14)

- `npm run build`: passes. The five drafts are excluded from the build, as
  `draft: true` requires, so no page, sitemap row or hreflang entry changed.
- `npm run check`: 0 errors, 0 warnings.
- `node scripts/check-dist.mjs`: OK.
- `npm test`: 12,317 passed, 6 failed in two files, both because of this
  clone and not the change. `tests/returns-worked-examples.test.ts` (5) reads
  git history, and the clone is shallow, so `ea4db51b` looks like a root
  commit. `scripts/github-actions-trust-contract.test.mjs` (1) copies its
  `/proc/self/environ` symlink fixture in this sandbox. CI is the check that
  counts.

# French Learn placements, batch 1 (Sun, Moon, Mercury, Mars): editorial review, 2026-12-14

Job: ZOD-521. Reviewer: an AI pass reading as a demanding native French
editor (tu). It did not write the drafts. This is not a native speaker's read;
a native review is still owed before release.

## What was read

Forty-eight placement articles, each read in full (front matter, FAQ and body)
next to its English twin in `src/content/learn/placements/`: Sun, Moon,
Mercury and Mars in each of the twelve signs. The drafts came from
`drafts/learn-i18n/fr/placements/` on `drafts/learn-i18n-fr` (PR 1174), copied
with `git show`; that branch was fetched, not checked out or changed. The
English twins have not changed since that branch's base (the diff of the 48
English files between the base and `origin/main` is empty).

The first commit of this job holds the 48 files byte for byte as drafted, plus
`draft: true`, so the second commit shows every editorial change.

## Status: still drafts

All 48 files carry `draft: true`. The content collection and every
`getCollection` call filter on `!data.draft`, so nothing is built, listed or
linked, and `origin/main` builds as before. They stay drafts until ZOD-506
(zodiacs-org/site#1444) is in.

## Structural checks (scripted, all 48)

Against the English twin: same number of `##` sections, paragraphs, links and
FAQ entries (4 each); brackets and parentheses balanced; title at most 60
characters and description at most 155 (the schema limits), all within.

## Findings and changes

Quality of the drafts was high: natural French, few calques. The changes are
terminology, a handful of calques and register slips, and consistency.

### Astrological terms

- **Rulership.** "gouverne", "dirige" and "gouvernait" became "régit" and
  "régissait" (the term French astrology uses), in Sun in Cancer, Leo,
  Mercury in Gemini, Virgo, Capricorn, Mars in Aries, Taurus, Libra,
  Scorpio and Moon in Cancer.
- **Dignities named where the English names them.** Sun in Libra "en chute";
  Sun in Aquarius and Moon in Capricorn "en exil" (opposite the sign each
  rules); Mercury in Sagittarius "en exil", in Pisces "en exil et en chute";
  Moon in Taurus "en exaltation"; Moon in Cancer "en domicile"; Moon in
  Scorpio "chute de la Lune".
- Mars in Capricorn keeps "exaltation"; Mars in Cancer "chute".

### Calques and register

- Sun in Aries "frontière" became "terrain vierge"; the exaltation line now
  says "les astrologues anciens y voyaient l'une des meilleures places du
  Soleil, son exaltation".
- Sun in Taurus, "administré par surprise" became "décrété par surprise".
- Sun in Gemini: opening sentence reworked ("signes solaires"), "permis"
  became "carte d'identité", FAQ "hypocrites" became "ont-ils deux visages".
- Sun in Cancer: "entretient les gens" became "prend soin des gens"; "qui
  manœuvre" became "qui tient les commandes".
- Sun in Virgo and Mercury in Leo: "natifs" jargon replaced ("les Soleils en
  Vierge", "les Mercure en Lion").
- Moon in Virgo: "placard" became "garde-manger"; "le réduire à un simple
  service" became "le traiter comme une prestation de service".
- Moon in Libra: heading "En relation" became "Dans les relations".
- Moon in Sagittarius: "honnêteté et moral" became "honnêteté et entrain".
- Moon in Capricorn: "traitée seule" became "gérée seule".
- Mercury in Scorpio: "comme une couverture" became "comme un écran de
  fumée". Mercury in Libra: "ne nous tombe pas" became "ne te tombe pas"
  (the page speaks to tu).
- Mars in Cancer: "encalminée" became "au point mort"; "comme le temps
  frappe" became "comme les intempéries frappent".
- Mars in Aquarius: FAQ "des règles que tu t'es fixées" became "qu'il s'est
  fixées" (the answer describes the placement); "Compare vos thèmes" became
  "Compare les thèmes" (the sentence then says "le tien"). Mars in Pisces:
  "courriel" became "mail", as in the other complaint-email passages.
- Section heading "Comment il/elle se manifeste" (32 files) and "Comment ça se
  manifeste" (16 files) now all read "Comment ça se manifeste", the English
  "How it shows up".

### Typography

All ordinary or no-break spaces before `: ; ? !` and `%`, and inside
« », became a narrow no-break space (U+202F), in front matter FAQ text and
body. A scripted check finds no remaining ordinary space before those marks,
no straight apostrophes, and no em or en dash (before or after).

### Banned words

No crypto, market, betting or guarantee language. The consumer-boundary
scanner flagged "marché" in four places (the verb "marcher", not the noun).
It is a false positive by meaning but the scanner counts it, so the lines were
reworded: Mars in Aries "n'a jamais fonctionné une seule fois", Mars in Leo
"a un peu trop bien fait mouche" (twice), Moon in Sagittarius "Partir
fonctionne toujours le temps d'un après-midi. Ça n'a jamais fonctionné sur
une année." The scanner now reports clear.

### Links

Links in the drafts point to `/fr/learn/planets/{sun,moon,mercury,mars}/`,
`/fr/birth-chart/`, `/fr/moon-sign/`, `/fr/mercury-retrograde/`,
`/fr/compatibility/` and `/fr/{sign}/`. The sign, birth chart, moon sign,
Mercury retrograde and compatibility routes exist in French. The four planet
pages are served by the French fallback route (noindex English) until
ZOD-506 translates them. No link carries birth data.

## English issues carried over (not changed in French, to settle upstream)

- The share of birthdays that fall on a Moon sign-change day is stated three
  ways across the Moon and Sun pages: "two in five" in most files, "one in
  three" in Gemini, Cancer, Aquarius and Sagittarius, and "a little over
  half" in Capricorn. About 43 percent (two in five) is the closest to the
  astronomy. The French follows each English page.
- "Mercury retrograde three times a year" is repeated from English; it is
  three or four.

## Before release (not done here)

1. ZOD-506 lands: French planet pages, the French placement route
   (`src/pages/fr/learn/placements/[slug].astro`) and an `fr` entry in
   `src/data/learn-translations.json`.
2. A native French read.
3. Flip `draft: false`, add the 48 pages to the release record and the
   French sitemap and hreflang sets, and settle the two English points above.

## Independent review round (same day)

An independent review of all 48 drafts passed schema, typography, U+202F
spacing, dignities and the boundary scan, and asked for these changes, made in
a third commit:

- Moon in Pisces: "c'est pourquoi le chagrin ... et qu'un roman" became
  "c'est pour cela que le chagrin ... et qu'un roman" (the "que" clause needs
  "c'est pour cela que").
- Mars in Cancer: "Compare vos thèmes ... le tien" became "Compare les
  thèmes" (no vous and tu mix).
- The six Moon "In relationships" sections (Gemini, Leo, Libra, Sagittarius,
  Capricorn, Aquarius) all read "Dans les relations" (they were "En amour",
  "En amour et en amitié" and "Dans les relations"; "En amour" is narrower
  than the English and clashes with the Venus pages).
- Sun in Leo: "sur la cuspide" became "à la limite".
- Mars in Scorpio: "l'attribution d'origine" became "la maîtrise
  traditionnelle".

Mars in Virgo's closing "Compare vos thèmes ... pour vérifier la traduction"
has no "le tien" after it, so it was left as written.

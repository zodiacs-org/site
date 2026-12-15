# Turkish compatibility pairs, part 2: review notes (ZOD-555)

Status: staging only. 39 drafts in `docs/i18n/staging/tr/pairs/`, all
`draft: true`, `locale: 'tr'`. Nothing under `src/` is touched, no route,
sitemap or hreflang names `tr`, and nothing here is published. No native
Turkish speaker has read these files yet.

## Scope

`ls src/content/pairs/*.mdx | sort` lists 78 files. Part 2 is zero-based
indices 39 to 77, the second 39 files, from `leo-libra` to `virgo-virgo`.
Part 1 is indices 0 to 38 (`aquarius-aquarius` to `leo-capricorn`), so the
two parts do not overlap.

The 39 pairs: leo-libra, leo-pisces, leo-sagittarius, leo-scorpio,
leo-virgo, libra-aquarius, libra-capricorn, libra-libra, libra-pisces,
libra-sagittarius, libra-scorpio, pisces-pisces, sagittarius-aquarius,
sagittarius-capricorn, sagittarius-pisces, sagittarius-sagittarius,
scorpio-aquarius, scorpio-capricorn, scorpio-pisces, scorpio-sagittarius,
scorpio-scorpio, taurus-aquarius, taurus-cancer, taurus-capricorn,
taurus-gemini, taurus-leo, taurus-libra, taurus-pisces, taurus-sagittarius,
taurus-scorpio, taurus-taurus, taurus-virgo, virgo-aquarius,
virgo-capricorn, virgo-libra, virgo-pisces, virgo-sagittarius,
virgo-scorpio, virgo-virgo.

## How they were made

Each article was rewritten in Turkish, not translated sentence by sentence:
the same ideas, examples and section structure as the English page, in the
voice of `docs/i18n/staging/tr/COPY-DECK.md`. A second editor then read every
file against the English original (a different editor from the first
translator) to remove calques, fix meaning drift and tidy suffixes.

Conventions held in every file:

- Informal `sen` register, gender-neutral couple wording.
- Sign names follow `glossary.json`, with an apostrophe before every suffix
  (Koç'ta, Boğa'nın, Yengeç'te, Terazi'nin ...).
- Aligned with Part 1 (#1490) after the independent review: every title is
  "{A} ve {B} burcu uyumu", same-sign pairs included ("Terazi ve Terazi burcu
  uyumu"), and the four H2s are "Bu çift nasıl işler", "Aşkta",
  "Nerede sürtüşme çıkar" and "Neyle uzun sürer" in all 39 files.
- `glossary.json` marks Terazi, Yay, Kova and Balık as "burcu required". In
  the 25 files that name one of them, the meta description writes "X burcu"
  for each, and the first link to each is `[X burcu](/tr/slug/)` (or
  `[Yay burcunun](...)` where a suffix follows). Titles take the shared head:
  in "Terazi ve Kova burcu uyumu" the one "burcu" belongs to both signs, as in
  Part 1. If the reviewer wants "burcu" after each required sign in titles
  too ("Terazi burcu ve Kova burcu uyumu"), that is one line per file and
  stays under 60 characters.
- Links point to `/tr/{sign}/` with the English slug, same count as the
  English page. The `/tr/` pages do not exist yet, so these links are dead
  until Turkish is released.
- Frontmatter: `signs`, `locale: tr`, `title` up to 60 characters,
  `description` up to 155, `draft: true`, `published: 2026-07-05` (as the
  English page), `updated: 2026-12-14` (the date of this draft).
- No em dash, en dash or other dash glyph; the English curly apostrophes
  became straight ones.
- The `faq` block is derived by the site from the computed pair panel in the
  page's language, as for es, fr, it, pt and ru, so the files carry none.

## Mechanical checks (all 39 files)

- Frontmatter shape, `signs` equal to the filename, `locale`, `draft`.
- `title` at most 60 and `description` at most 155 characters.
- Zero characters from U+2010 to U+2015 and U+2212.
- Same `##` heading count and same link count as the English source; every
  link is `/tr/{sign}/`.
- Zero hits against the Turkish banned-term regexes in `glossary.json`
  (`copyRules`, the four `consumerBoundary` rules and `englishLeftover`),
  using `[iİ]` and `[ıI]` aware patterns; the watch list (fate, health, money,
  woo and salesy words) was read as notes.
- Sign suffix audit: every sign name followed by a suffix carries the
  apostrophe and a form valid for its vowel harmony and final consonant.
- Length 0.94x to 1.14x of the English body.

The full `npm run build`, `npm run check`, `npm test` and
`node scripts/check-dist.mjs` results are in the pull request description.

## English images that were rebuilt

The banned-term list blocks medical and money words, so a few English images
were swapped for another image with the same point:

- "prescription" (taurus-virgo, virgo-aquarius, leo-virgo,
  scorpio-sagittarius): rebuilt as the pharmacy trip not forgotten, topping
  up what runs out, a renewed supply, without `reçete` or `ilaç`.
- "diagnosis", "symptom", "medicine" (scorpio-scorpio, taurus-aquarius,
  virgo-aquarius, virgo-sagittarius): rebuilt without `teşhis`, `belirti`,
  `ilaç`.
- "stakes", "guarantees" (libra-libra, taurus-sagittarius): rebuilt without
  `bahis`, `garanti`.

## For the native reader

Please look at these, in rough order of doubt:

1. Heading wording. "Nerede sürtüşme çıkar" for "Where it grinds" and
   "Neyle uzun sürer" for "What makes it last" are Part 1's choices and are
   used here unchanged. Also look at two body phrases coined for "drift" and
   "squared": "Oluruna bırakma kavgası" in virgo-pisces and "İç eleştirmen,
   bu kez iki kişilik" in virgo-virgo.
2. Sign nicknames used for variety: Okçu (Yay), Su Taşıyıcı (Kova), Deniz
   Keçisi (Oğlak), keçi, balık. Confirm they read as affectionate and not as
   a different register.
3. Images that stayed close to the English and may read as calques:
   "jeolojik hafıza" (scorpio files), "iki geçmiş taraması" (scorpio-scorpio),
   "Veresiye barış" (taurus-libra), "para birimi / ufaklık" (taurus-leo),
   "Mart'ta hatırlanmak" (taurus-leo, "remembered in March"), "sızdırmaz"
   wordplay (libra-scorpio), "yan yan yürümek" (taurus-cancer).
4. Cultural swaps. The English articles use few US or UK references, so most
   files carry none; the in-laws line in libra-pisces ("eşin ailesiyle ilgili
   konuşma") is the main local choice.
5. `taurus-leo` keeps a currency metaphor (banknote, small change). It is not
   on the forbidden list, but check it does not read as financial.
6. Markdown italics kept from the English in a few files (libra-capricorn,
   libra-libra, libra-sagittarius, scorpio-capricorn, scorpio-sagittarius, taurus-aquarius).
7. The couple is addressed as "sen" only where the English says "you"; the
   two partners are "ikisi", "partner", "eş". Confirm no sentence slips into
   "siz".

## Not done, on purpose

- No `src/` edit: `pairsLocalized` still accepts only es, pt, fr, it and ru,
  and the pair routes, the `faq` helper and the `tr` locale are R0 work.
- No CHECKLIST or glossary edit.
- No publication, route, sitemap, hreflang or selector change.

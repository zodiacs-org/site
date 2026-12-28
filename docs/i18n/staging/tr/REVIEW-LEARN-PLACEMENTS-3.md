# Review notes: Turkish Learn placements, batch 3 (ZOD-561)

Scope: the 36 Uranus, Neptune and Pluto placement drafts in
`docs/i18n/staging/tr/learn/placements/`. Staging only. Nothing under `src/`,
`public/`, `scripts/`, `package.json` or `.github/` changes, and no `/tr/`
route exists. All 36 files keep `draft: true` and `locale: tr`.

Status: AI first draft plus one independent review round. No native Turkish
reader has read these yet (`CHECKLIST.md`).

## Round 1 review (independent, head 39491aa4) and what changed

Blocking items, all fixed in this round:

1. Sign link text. `burcu`, `burcunun`, `burcunda` now sit inside the link
   text on all 36 pages (`[Kova burcunun](/tr/aquarius/)`), matching batch 1
   (zodiacs-org/site#1494) and the glossary rule that Terazi, Yay, Kova and
   Balık always carry `burcu`. One bare link on `neptune-in-aries` became
   `[Koç burcu]`.
2. Typos on `pluto-in-leo`: Gücle to Güçle, kuşakdur to kuşaktır, kuşakndan
   to kuşaktan.
3. Wrong or embarrassing words:
   - `neptune-in-sagittarius` "parlayan dönmüş" became "yeni cevapla parlayan
     yeni inanan" (English: the convert).
   - `neptune-in-aquarius` "gerçek ve utanmasızdır" became "gerçektir ve
     bundan utanmaz"; "rejimi deviren sürü" became "rejimi deviren kitle".
   - `uranus-in-libra` "yeniden pazarlar/pazarlayabilir" became "yeniden
     müzakereye açar" and "yeniden müzakereye açıp ayakta kalan biçimlere
     dönüştürebilir". ("pazarlama sunumları" on `pluto-in-virgo` is the
     English "marketing decks" and stays.)
4. Ambiguities that changed facts:
   - `neptune-in-sagittarius` age range is now "kırklı yaşlarının başından
     ellili yaşlarının ortasına kadar".
   - `pluto-in-capricorn` now reads "2008 çevresindeki ve 2023 ile 2024
     arasındaki doğumlar", so the boundary births are not the whole span.
   - `neptune-in-cancer` "yaklaşık bir doğum saati" (an approximate birth
     time, not "about one hour").
   - `uranus-in-capricorn` now says a tenth-house Uranus "yeniden
     yapılandırmayı bir kariyere dönüştürür", the English direction.
   - `uranus-in-gemini` "doğuştan gelen bir yerleşim değil, bir transittir"
     (not an entitlement).
5. English slips that the Turkish had copied (fixed in English by
   zodiacs-org/site#1478):
   - `uranus-in-aries` "2011'den 2019'a" in the body, now consistent with the
     description and the last section.
   - `pluto-in-pisces` "yaklaşık on altı yıl" (9 March 2043 is about sixteen
     years from December 2026), in both places.

Polish done in the same pass:

- One word for placement: `yerleşim` everywhere (the shared glossary,
  zodiacs-org/site#1472, proposes `konum`; #1494 uses `yerleşim`, so the
  language settles on `yerleşim`). `konum` remains only where it means
  position or standing: "hesaplanmış konumlar" (computed positions, three
  Pluto pages), "kamusal konumdaki" and "önem çoğunlukla konumdan gelirdi".
  Question forms follow vowel harmony ("yerleşim mi").
- "evinde" for a planet in its own sign collided with "ev" (house). Now
  "kendi burcunda" (`neptune-in-pisces` title, body and heading,
  `uranus-in-aquarius`).
- "zodyakı" and "zodyakın" became "zodyağı" and "zodyağın".

## Left for the native line edit (not changed here)

- Year ranges written as "2018'den 2026'ya dönem" or "1912 ile 1939 kuşağı"
  want "arası" or "arasında doğan" (about 20 descriptions and sentences).
- Month names take no apostrophe per TDK ("Mayıs'tan", 21 cases).
- `[doğum haritanı]` is the link text on pages where the reader charts an
  ancestor (about 7 Neptune pages and Pluto in Gemini).
- Calques: "N yıllık doğumlar", "yaşlı/yaşayan haritalar", "gözetiminde",
  "yüksek sesle çalar", "düzensiz/dengesiz" beside "dışmerkezli" for the
  orbit.
- `glossary.json` still lists `zararlı`, `Sekstil` and `Karşıt`. The drafts use
  `zarar`/`zararda`, `altmışlık` and `karşıtlık` as the ticket asked. Reconcile
  at the native review.
- Idioms flagged by the writers: "çalışma saatleri olan bir şefkat" (Uranus in
  Pisces), "sırra erenler" and "dip akıntısı" (Neptune), generation labels
  ("En Büyük Kuşak", "Y Kuşağı (milenyum)").

## Checks run

Scripted over all 36 files (kept in the session scratchpad, not in the repo):

- Frontmatter keys and order, `kind`, `locale`, `planet`, `sign`, dates,
  `draft: true`; title at most 60 and description at most 155 characters.
- FAQ count equals the English original (4 each, 3 for `pluto-in-gemini`);
  three headings with the fixed first and last.
- Every year and month in the English appears in the Turkish, none added.
- Links: exactly the planet, sign and birth chart link, all under `/tr/`; every
  sign link text contains `burcu`.
- Zero dash glyphs, zero exclamation marks, zero hits from the glossary
  `bannedTerms` and English-leftover patterns, no regression of the words
  fixed above, no `konum` or `evinde` left outside the exceptions.

## Repository gates (run on this branch, Node 22.23.5)

- `npm run check`: consumer boundary clear (3138 files), footer check passes,
  `astro check` 0 errors, 0 warnings (122 hints, none in this change).
- `npm run build`: exit 0, bundle budgets pass.
- `node scripts/check-dist.mjs`: OK, 5825 HTML files, registry intact.
- `npm test` (vitest): 12282 passed, 13 failed in three files. After the build
  the nine `people-font-preload` failures (they read `dist/`) pass. The other
  four fail identically on a clean tree with this change stashed, because this
  checkout is a shallow clone: `returns-worked-examples` (3, the
  preregistration commit is not in the fetched history) and
  `github-actions-trust-contract` (1, the container's handling of a
  `/proc/self/environ` symlink). They do not touch the staging docs and should
  pass in CI.

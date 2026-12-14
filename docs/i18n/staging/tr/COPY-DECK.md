# Turkish copy deck (staging)

Locale `tr`, path prefix `/tr`, hreflang `tr`, Intl `tr-TR`, LTR, Latin script.

Status: staging only. Nothing in this folder is published or wired into the site.
The catalog, the glossary and this deck are an AI draft with mechanical
verification (2026-12-14). No native speaker has read them yet; that review
comes before any page is written (`CHECKLIST.md`).

## Rules carried over from every locale

- Written natively in Türkçe, never translated sentence by sentence.
- No em or en dashes. Use commas, colons, full stops or parentheses, and "ile ... arası" for ranges.
- No token, market or crypto words on consumer pages. The boundary scanner needs this language's terms added before the first page (section 10 and `glossary.json`).
- No promises about fate, health, money or relationships. No betting, investment or medical advice.
- `{token}` placeholders stay byte-exact, and "Zodiacs.org" and "Astrofolio" are never translated.
- Forecasts carry the reading confidence label in this language.

## Decisions for this language

- Register: informal singular "sen", decided for this deck. It matches the es,
  fr, it and de catalogs (tú, tu, tu, du) and the plain, warm house voice.
  Traditional newspaper columns in Turkish sometimes use formal "siz", whereas
  modern Turkish astrology apps and one-to-one chart tools speak to one reader
  at a time in "sen". Section 1 has the details.
- Fonts: needs the self-hosted `latin-ext` subsets of EB Garamond, Instrument
  Sans and JetBrains Mono (`ğ`, `Ğ`, `ı`, `İ`, `ş`, `Ş` are missing from the
  current `-latin-` files). No external font hosts are added. Section 3 gives
  the exact file, size and `unicode-range` plan.
- Casing: Turkish distinguishes dotted `i`/`İ` from dotless `ı`/`I`. Every
  uppercase/lowercase operation on Turkish text must use
  `toLocaleUpperCase("tr")` and `toLocaleLowerCase("tr")`, and every Turkish
  regex must handle `[ıI]` and `[iİ]` explicitly. Section 2 has the details.
- Keyword Planner: language Turkish; locations Turkey. Measure every query in
  `docs/visibility/keywords/tr.csv` both with full Turkish letters and again
  without diacritics (`koc`, `boga`, `yengec`, `basak`, `oglak`, `balik`), as
  recorded in `docs/visibility/keywords/CANDIDATES.md`.
- Spelling: standard Turkish orthography per Türk Dil Kurumu (TDK).

## 1. Register and voice

- Informal singular "sen" throughout: "sen", "senin", "sana", "seni", and
  second-person singular suffixes ("haritan", "doğum bilgilerin", "burcun").
  Never mix "sen" and formal "siz" on the same page or flow.
- When two people are addressed together (trustPairIntro), use second-person
  plural possessive: "Farklılıklarınız birbirinizi anlamanız için bir başlangıç
  noktası olabilir."
- Buttons and form actions use crisp "sen" imperatives, matching Turkish web
  and mobile UI conventions: "Kaydet", "Bağlantıyı kopyala", "Aboneliği onayla",
  "Ücretsiz doğum haritanı çıkar", "Ay burcunu bul".
- Loading and in-progress states use `-iyor…` with a single Unicode ellipsis
  and no leading space: "Hesaplanıyor…", "Yer aranıyor…", "Eşitleniyor…".
- Errors state what happened first and what to do next, in calm "sen"
  imperative: "Yer dizini yüklenemedi. Bağlantını kontrol edip tekrar dene."
- Plain, warm, calm and specific, the way `src/lib/interpretations.ts` sounds
  in English. State computed facts with degrees and times rather than praising
  them. No exclamation marks in chrome.
- Never call astrology "fal" (fortune-telling). Use "yorum" (reading) and
  "burç yorumu" (horoscope).
- Turkish is grammatically gender-neutral ("o", "bu kişi", "onun haritası",
  "bağlantıya sahip herkes"). Keep all copy naturally gender-neutral.
- Numerals govern singular nouns in Turkish (`sayı sıfatından sonra çoğul eki
  -lar/-ler gelmez`): write "14 açı", "40 harita", "2 dakika", "12 ev", never
  "14 açılar" or "40 haritalar".
- Headings use sentence case ("Güneş, Ay ve yükselen burcunla başla"). Never
  apply title case or all-caps for decoration, especially because all-caps
  invites dotted/dotless-i bugs.
- Reflective house register: the sky describes and invites, never commands or
  predicts fate. Prefer "olabilir", "kolaylaşabilir", "alan sunar", "fırsattır",
  never "kesin olacak" or "kaderinde var".

## 2. Orthography, morphology and the dotted/dotless-i engineering rule

- Follow Türk Dil Kurumu (TDK) spelling rules. Always write full Turkish
  letters (`ç`, `ğ`, `ı`, `İ`, `ö`, `ş`, `ü`) in editorial and UI copy, even
  when Turkish searchers drop them in search queries.
- Vowel harmony (`büyük ve küçük ünlü uyumu`) and consonant assimilation
  (`Fıstıkçı Şahap`: stems ending in `f, s, t, k, ç, ş, h, p` take `-ta/-te`
  and `-tan/-ten` instead of `-da/-de` and `-dan/-den`) apply to every suffixed
  sign, planet and brand name: `Koç'ta`, `Yengeç'te`, `Başak'ta`, `Akrep'te`,
  `Oğlak'ta`, `Balık'ta`, `Mars'ta`, `Venüs'te`, `Uranüs'te`, `Güneş'te`.
- Consonant softening (`ünsüz yumuşaması`) on proper nouns: per TDK, keep the
  root consonant unchanged in writing before the apostrophe (`Yengeç'e`,
  `Başak'a`, `Akrep'e`, `Oğlak'a`, `Balık'a`, `Başak'ın`, `Balık'ın`), even
  though it softens in speech (`Koç` does not soften in speech either).
- **Dotted and dotless i (`i`/`İ` vs `ı`/`I`) engineering rule:**
  Turkish has four distinct letters where ASCII has two:
  - Dotted pair: lowercase `i` (U+0069) <-> uppercase `İ` (U+0130)
  - Dotless pair: lowercase `ı` (U+0131) <-> uppercase `I` (U+0049)

  Default JavaScript casing breaks Turkish strings (verified in Node 26 on
  2026-12-14):
  - `'İkizler'.toLowerCase()` produces `'i\u0307kizler'` (an extra combining
    dot U+0307 that fails string equality and renders double dots in some
    fonts). `'İkizler'.toLocaleLowerCase('tr')` returns `'ikizler'`.
  - `'BALIK'.toLowerCase()` produces `'balik'` (corrupts dotless `ı`).
    `'BALIK'.toLocaleLowerCase('tr')` returns `'balık'`.
  - `'terazi'.toUpperCase()` produces `'TERAZI'` (corrupts dotted `İ`).
    `'terazi'.toLocaleUpperCase('tr')` returns `'TERAZİ'`.

  Mandatory code rules for R0 and beyond:
  1. Every `toUpperCase()` / `toLowerCase()` operating on user-visible Turkish
     copy, search tokens, headings or slugs must use
     `toLocaleUpperCase('tr')` / `toLocaleLowerCase('tr')`.
  2. Alphabetical sorting of Turkish labels (cities, signs, glossary terms)
     must use `new Intl.Collator('tr-TR')` so `ı` sorts before `i` and `ç`,
     `ğ`, `ö`, `ş`, `ü` land in Turkish order.
  3. Set `<html lang="tr">` on every Turkish document so CSS `text-transform`
     and `hyphens: auto` use Turkish rules; avoid CSS `text-transform: uppercase`
     on Turkish UI elements whenever sentence case works.
  4. **RegExp `/iu` trap:** Under JavaScript Unicode simple case folding,
     `/yatırım/iu.test('YATIRIM')` returns `false` and
     `/piyasa/iu.test('PİYASA')` returns `false`, because `I` does not fold to
     `ı` and `İ` does not fold to `i`. Every Turkish pattern in
     `copy-rules.ts` and `consumer-boundary-lib.mjs` must write `[ıI]` for
     dotless `ı`/`I` and `[iİ]` for dotted `i`/`İ`, paired with `\p{L}`
     lookarounds instead of `\b`.

## 3. Self-hosted `latin-ext` font subsetting plan

The site serves all fonts locally under `public/fonts/` (SIL OFL 1.1 licences
already committed in `public/fonts/OFL-*.txt`) with zero external font hosts.

Glyph audit of the Turkish sample `çğıİöşüÇĞÖŞÜ`:

- Already covered by the current `-latin-` files (Latin-1 block U+00C0-00FF):
  `Ç` (U+00C7), `ç` (U+00E7), `Ö` (U+00D6), `ö` (U+00F6), `Ü` (U+00DC),
  `ü` (U+00FC), as well as circumflex vowels `ÂâÎîÛû` if ever needed.
- Missing from all 6 current `-latin-` files (Latin Extended-A block
  U+0100-017F): `Ğ` (U+011E), `ğ` (U+011F), `İ` (U+0130), `ı` (U+0131),
  `Ş` (U+015E), `ş` (U+015F).

All three site font families are already installed in `package.json` via
`@fontsource` with ready-to-copy `latin-ext` `.woff2` subsets (verified in
`node_modules` on 2026-12-14):

| Family | Current `public/fonts/` file | Matching `latin-ext` file from `@fontsource` | Raw size |
| --- | --- | --- | --- |
| EB Garamond (400 normal) | `eb-garamond-latin-400-normal.woff2` | `eb-garamond-latin-ext-400-normal.woff2` | 57,272 B (~56 KB) |
| EB Garamond (500 normal) | `eb-garamond-latin-500-normal.woff2` | `eb-garamond-latin-ext-500-normal.woff2` | 64,664 B (~63 KB) |
| EB Garamond (400 italic) | `eb-garamond-latin-400-italic.woff2` | `eb-garamond-latin-ext-400-italic.woff2` | 45,940 B (~45 KB) |
| Instrument Sans (400-700 normal) | `instrument-sans-latin-wght-normal.woff2` | `instrument-sans-latin-ext-wght-normal.woff2` | 11,144 B (~11 KB) |
| Instrument Sans (400-700 italic) | `instrument-sans-latin-wght-italic.woff2` | `instrument-sans-latin-ext-wght-italic.woff2` | 11,648 B (~11 KB) |
| JetBrains Mono (300-600 normal) | `jetbrains-mono-latin-wght-normal.woff2` | `jetbrains-mono-latin-ext-wght-normal.woff2` | 15,196 B (~15 KB) |

Plan for runbook step 3 (separate draft PR before R0/R1):

1. Copy the 6 `latin-ext` `.woff2` files above into `public/fonts/` (or subset
   them with `pyftsubset` to Turkish + Polish Latin Extended-A code points if
   byte budgets require a smaller payload; raw `@fontsource` total is 205,864 B
   across all 6 faces, and Instrument Sans + JetBrains Mono together are only
   38 KB).
2. Declare each `latin-ext` face in `src/styles/tokens.css` under the same
   `font-family`, `font-weight` and `font-style` as its `-latin-` pair, gated
   by `@fontsource`'s `latin-ext` `unicode-range`:
   `U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF`
   (and matching `unicode-range` on the base `-latin-` declarations, or
   `lang="tr"`-scoped aliases matching the Phase 1 zero-CLS contract).
3. Zero impact on existing locales: because browsers fetch a `@font-face` only
   when a glyph on the page falls inside its `unicode-range`, existing EN, ES,
   PT, FR, IT, DE and RU pages fetch zero additional bytes. Polish (`pl`) is
   also covered automatically by the same `latin-ext` files.
4. Server-rendered share cards (`src/lib/share-cards/cards.ts`,
   `src/server/result-preview.ts`) already load
   `eb-garamond-latin-ext-500-normal.woff`; at step 3, check whether 400
   normal and 400 italic `latin-ext` `.woff` files also need loading for
   Turkish cards.
5. Update `scripts/new-locale/font-coverage.mjs` at step 3: today it checks
   whether every individual `-latin-` file contains every glyph in
   `glyphSample`. Once `-latin-ext-` files are added beside `-latin-`, the
   check should verify the union of `-latin-` and `-latin-ext-` subsets per
   font face (family + weight + style) rather than expecting `-latin-` alone to
   carry `ğ`, `ş`, `ı`, `İ`.

## 4. Signs, planets and the pieces code joins

- Sign names and locative forms (all 6 cases and phonology notes live in
  `glossary.json`):

| English | Sign | Locative (in sign) | With `burcu` | Element | Modality |
| --- | --- | --- | --- | --- | --- |
| Aries | Koç | Koç'ta | Koç burcunda | Ateş | Öncü |
| Taurus | Boğa | Boğa'da | Boğa burcunda | Toprak | Sabit |
| Gemini | İkizler | İkizler'de | İkizler burcunda | Hava | Değişken |
| Cancer | Yengeç | Yengeç'te | Yengeç burcunda | Su | Öncü |
| Leo | Aslan | Aslan'da | Aslan burcunda | Ateş | Sabit |
| Virgo | Başak | Başak'ta | Başak burcunda | Toprak | Değişken |
| Libra | Terazi | Terazi'de | Terazi burcunda | Hava | Öncü |
| Scorpio | Akrep | Akrep'te | Akrep burcunda | Su | Sabit |
| Sagittarius | Yay | Yay'da | Yay burcunda | Ateş | Değişken |
| Capricorn | Oğlak | Oğlak'ta | Oğlak burcunda | Toprak | Öncü |
| Aquarius | Kova | Kova'da | Kova burcunda | Hava | Sabit |
| Pisces | Balık | Balık'ta | Balık burcunda | Su | Değişken |

- `burcu` disambiguation: titles, headings, meta descriptions, link text and
  first mentions on a page must always say `Terazi burcu`, `Yay burcu`,
  `Kova burcu` and `Balık burcu` (all four are everyday Turkish words: scale,
  bow/spring, bucket, fish), and `... burcu` is recommended in titles for all
  twelve signs. Note two helpful contrasts with English and German: Turkish
  `Yengeç` does not mean the disease cancer (`kanser` is separate), and `Başak`
  means ear of grain rather than virgin (`bakire`). Never pair `Boğa` with
  financial "bull market" (`boğa piyasası`) phrasing, and keep `Terazi` away
  from body-weight or diet phrasing.
- Suffixing vs English prefix joins: in English, code writes
  `${body} ${t(locale, 'readIn')} ${sign}` ("Mars in Aries") and
  `${t(locale, 'moonIn')} ${sign}` ("Moon in Cancer"). Because Turkish puts the
  locative suffix AFTER the sign name, `catalog.json` uses colon-label forms
  that read grammatically with a bare nominative sign (`readIn`: `"konumu:"` ->
  `"Mars konumu: Koç"`, `moonIn`: `"Ay burcu:"` -> `"Ay burcu: Yengeç"`), while
  R0 adds a `signInTr(slug)` helper (mirroring `signInRu()`) so full prose
  renders `"Mars Koç'ta"` and `"Ay Yengeç'te"`.
- Never attach a hardcoded Turkish case suffix directly to a `{name}`, `{sign}`,
  `{email}` or `{date}` placeholder: vowel harmony and consonant assimilation
  depend on the runtime value. Rephrase with invariant postpositions (`ile`,
  `için`), noun apposition (`{sign} burcu`), or colons so every runtime value
  reads naturally.
- Planets: Güneş, Ay, Merkür, Venüs, Mars, Jüpiter, Satürn, Uranüs, Neptün,
  Plüton, Kuzey Ay Düğümü, Güney Ay Düğümü. Use `Plüton` consistently (TDK
  standard, not `Plüto`). Never write "Neptune". Distinguish the planet
  `Jüpiter` from the independent external service `"bağımsız Jupiter hizmeti"`.
- Aspects: Kavuşum (0°), Sekstil (60°), Kare (90°), Üçgen (120°), Karşıt (180°).
  Prefer `Üçgen` and `Karşıt` over loanwords `trigon` and `opozisyon`.

## 5. Terminology decisions

| English | Turkish | Why, and what was set aside |
| --- | --- | --- |
| birth chart | doğum haritası | Standard Turkish search term (`doğum haritası hesaplama`). |
| chart | harita | Use `doğum haritası` wherever bare `harita` could read as a geographic map. |
| saved charts | Kayıtlı haritalar | Open question for native review: `Kayıtlı haritalar` vs the longer `Kayıtlı doğum haritaları`. |
| horoscope (forecast) | burç yorumu | Period forms: `günlük burç yorumu`, `haftalık burç yorumu`, `aylık burç yorumu`, `yıllık burç yorumu`. Avoid anglicism `horoskop` and never use `fal`. |
| reading | yorum | Never `Reading` and never `fal`. |
| rising sign | yükselen burç | Everyday Turkish term (`yükselen burç hesaplama`). |
| Sun sign / Moon sign | Güneş burcu / Ay burcu | Capitalize `Güneş` and `Ay` as celestial bodies per TDK; lowercase `ay` means calendar month. |
| Saturn return | Satürn dönüşü | Ordinals: `Birinci`, `İkinci`, `Üçüncü`, `Dördüncü dönüş`. |
| return chart | dönüş haritası | Solar return: `Güneş dönüşü`; lunar return: `Ay dönüşü`. |
| compatibility | Uyum | Covers partners, friends, family and colleagues, so never `Aşk uyumu` as the global tool label. Two-chart detail: `harita karşılaştırması` (technical: `sinastri`). |
| retrogrades (page) | Retrolar | In prose: `Merkür retroda` / `Merkür retrosu`; direct: `ileri harekette`. |
| Tools (navigation) | Araçlar | Standard Turkish UI term. |
| Learn (navigation) | Öğren | Parallel to footer `Astroloji öğren`. |
| applying / separating | yaklaşan / uzaklaşan | Clear, standard Turkish astrology terms. |
| orb | orb | Standard in Turkish astrology (`açı payı` in beginner notes). |
| dignity, domicile, exaltation, detriment, fall | asalet, yönetici, yücelim, zarar, düşüş | Standard classical Turkish astrology terminology. Detriment is `zarar` (`zararda`, predicate `zarardadır`), never `zararlı` or `sürgün`. |
| angles | köşe noktaları | ASC, DSC, MC, IC. Never translate as `açılar`, which means aspects. |
| cusp (house) | ev girişi | For a birthday near a sign boundary: `burç sınırı`, never `Cusp`. |
| natal (prefix) | Natal | Compact label (`Natal Ay`, `Natal Satürn`); in warmer prose prefer `doğum haritandaki`. |
| engine | hesaplama motoru | Version prefix: `motor v`. Package stays `@zodiacs/engine`. |
| calculation receipt | hesaplama belgesi | |
| Reading confidence NN% | Yorum netliği %NN | Proposal (claim wording; needs Dias's yes). `%` precedes the number in Turkish with no space. Alternative for native review: `Yorum kesinliği %NN` (less preferred because `kesinlik` can imply outcome certainty). |
| Collector's wing | Koleksiyon kanadı | Keeps the museum-wing metaphor. |
| Registry (in prose) | Kayıt / resmi Kayıt | Footer heading stays `Registry` (brand-locked across locales). |
| Thesis / Archive / Disclosure | Tez / Arşiv / Açıklama | |

Proposed explanation note for the reading confidence label (matching
`src/ai-tools/reading-confidence.ts`): "Yorum netliği, yorum için hangi
bilgilerin mevcut olduğunu gösterir: yalnızca Güneş burcuyla (tarih olmadan)
%40, doğum tarihiyle fakat saat veya yer eksikse %55, tarih, saat ve yer
birlikte girildiğinde %70; 1° altında orb'a sahip adlandırılmış bir açı varsa
buna 5 yüzde puanı eklenir (en fazla %95). Bir olayın gerçekleşme olasılığını
ifade etmez."

Numerology and tarot answers carry no `Yorum netliği` label and state:
"Numeroloji ayrı bir gelenektir, astroloji değildir." and "Tarot ayrı bir
gelenektir, astroloji değildir."

## 6. Dates, times, numbers and degrees

Verified against Node 26 `Intl` for `tr-TR` on 2026-12-14:

| Kind | Form |
| --- | --- |
| Full date | 14 Aralık 2026 Pazartesi (weekday last) |
| Long date | 14 Aralık 2026 |
| Table date | 14.12.2026 |
| Time | 14:32 (24-hour clock, never am or pm) |
| UTC | "12:00 UTC", "öğle UTC", "evrensel saat (UTC)" in explanations |
| Percent | %70 (percent sign BEFORE the number with no space, per TDK and `Intl.NumberFormat('tr-TR', { style: 'percent' })`) |
| Decimal | 1,3 (comma) |
| Thousands | 1.234 (period) |
| Lists | Ayşe, Mehmet ve Zeynep (`Intl.ListFormat('tr-TR')`, no Oxford comma) |
| Degrees | 3°, 15° 32′, no space between number and ° |
| Ordinals | 1. ev, birinci ev |
| Ages | yaklaşık 29 yaş |

- Ranges use Turkish words: "21 Mart ile 19 Nisan arası", "1800 ile 2199
  arasında". Verified in Node 26: `Intl.DateTimeFormat('tr-TR').formatRange()`
  emits U+2013 (en dash) surrounded by thin spaces (`21 Mart\u2009\u2013\u200919 Nisan`),
  so Turkish pages must NEVER print `formatRange` output directly.
- Weekday and month names come from `Intl`; never hard-code them in templates.
- Never format decimals with `.toFixed(1)` directly ("1.2°"); use
  `Intl.NumberFormat('tr-TR')` ("1,2°").

## 7. Punctuation and typography

- Zero em dashes (U+2014) and zero en dashes (U+2013) anywhere in copy or UI
  strings. Use commas, colons, semicolons, full stops or parentheses.
- Proper-noun case suffixes take ASCII apostrophe `'` (U+0027):
  `Zodiacs.org'a`, `Astrofolio'nun`, `Koç'ta`, `Satürn'ü`, `Guide'a`.
- Inline quotations use standard double quotes `"..."` (`"\"{name}\" bu cihazdan kaldırılsın mı?"`).
- Ellipsis is a single Unicode character `…` (U+2026) with no leading space in
  loading states (`Hesaplanıyor…`).
- No space before `:`, `;`, `?` or `!`.
- Units: `1080×1350`, `"birkaç kilometre"` (spelled out in prose).
- Placeholder safety: avoid attaching suffixes directly to `{name}`, `{sign}`,
  `{email}` or `{date}` so vowel harmony never mismatches a runtime value.

## 8. The honest English-seam label

A Turkish page never links to an English destination silently. Every link to an
English-only page keeps its Turkish label and carries one plain, present-tense
cue:

| Use | Turkish |
| --- | --- |
| Suffix after a label | " (şimdilik yalnızca İngilizce)" |
| Tooltip and aria | "İçerik şimdilik yalnızca İngilizce" |
| Navigation badge | EN |
| Compact form for short labels | " (İngilizce)" |

- State the present fact and promise nothing: never use "yakında", "çok
  yakında", "pek yakında", "gelecek", "eklenecek", "coming soon", or any
  promised month or year.
- Catalog keys carrying the cue today: `birthday` (`"Doğum günü (İngilizce)"`),
  `recordViewLink` (`"Kaydı incele (şimdilik yalnızca İngilizce) →"`), and
  `recordChartLink` (`"{sign} Kayıt sayfasını keşfet (şimdilik yalnızca İngilizce) →"`).
- At R0, add `tr: ' (İngilizce)'` to `BIRTHDAY_ENGLISH_ENDINGS` in
  `src/lib/nav-tools.ts` so `navToolLabelHasEnglishCue()` never appends a
  second English cue to the Birthday navigation link.
- `babyDateLink` carries no cue in `catalog.json`; `BabyZodiac.tsx` appends the
  cue in code while birthday pages remain English (matching `ru` and `de`).
- Proposed `ENGLISH_ONLY_COPY` entry for R0:
  `tr: { suffix: ' (şimdilik yalnızca İngilizce)', aria: 'İçerik şimdilik yalnızca İngilizce', badge: 'EN' }`.

## 9. Consumer pages and the wing

- Consumer surfaces carry no token, market, crypto, wallet, exchange or buying
  words.
- Keys in `catalog.json` that belong to the Collector's wing or sanctioned
  bridges: `buyWithFomo`, `trustAddressGuide`, `trustAddressIntro`,
  `trustWalletNotice`, `footerCollectNote`, `recordLabel`, `recordOneOfTwelve`,
  `recordViewLink`, `recordChartSun`, `recordChartBody`, `recordChartLink` and
  the `trustGames*` keys. In `footerCollectNote`, write `"bağımsız Jupiter hizmeti"`
  (ASCII `u`) so readers never confuse the exchange aggregator with the planet
  `Jüpiter`.
- `trustFreeAnswer`, `trustGamesScore` and `trustGamesIndependent` are
  owner-approved trust copy in every locale. Once Dias approves the Turkish
  strings, R0 adds `tr` to `isOwnerTrustStatement` in
  `scripts/consumer-boundary-lib.mjs` and adds the SHA-256 hashes of the three
  approved strings to `OWNER_TRUST_COPY_HASHES`.
- Proposed Astrofolio navigation description:
  `"Resmi Zodiac token koleksiyonu (İngilizce)"`. It uses parentheses (no em or
  en dash) and requires Dias's approval plus an exact entry in
  `isAstrofolioNavigationDescription`. The nav label stays `Astrofolio` and the
  footer column heading stays `Registry`.
- Additional `SiteNav.astro` strings outside `catalog.json` are proposed in
  `glossary.json` under `navigation`.

## 10. Banned wording

The exact Turkish regex patterns, written with `\p{L}` boundaries and explicit
`[ıI]` / `[iİ]` classes (section 2), live in `glossary.json` under
`bannedTerms` alongside verified `mustMatch` and `mustNotMatch` test vectors
(including ALL-CAPS Turkish forms).

| Category | Banned (pattern families) | Left alone on purpose |
| --- | --- | --- |
| Investing and finance | yatırım, yatırımcı, yatırım tavsiyesi, finansal tavsiye, finansal danışmanlık, portföy, temettü, hisse, hisse senedi, hissedar, borsa, piyasa, spekülasyon | para, ortak para, bütçe, maaş, faturalar, hissetmek, hissedersin, hissi, his |
| Betting and gambling | bahis, iddaa, kumar, kumarhane, gazino, casino, piyango, loto, şans oyunları, kazı kazan, jackpot | hava durumu, oran, olasılık |
| Guarantees | garanti, garantili, garantilemek | (uncertainty/fate words watched by reviewer below) |
| Health and medical | teşhis, tıbbi tanı, tanı koymak, hastalık, kanser, tedavi, terapi, terapist, psikiyatri, ilaç, reçete | tanımak, tanıdık, tanım, tanımlamak, Yengeç, sağlıklı sınırlar, dinlenmek |
| Token, market, crypto, wallet | token, jeton, coin, altcoin, memecoin, kripto, kripto para, kriptovarlık, blokzincir, blok zincir, blockchain, zincir üstü, on-chain, cüzdan, wallet, piyasa, borsa, likidite, piyasa değeri, işlem hacmi, fiyat hedefi, boğa piyasası, ayı piyasası, kaldıraç, vadeli işlem, plus symmetric acquisition phrases (satın al / al-sat / alım satım / ticaret / takas et paired with token / coin / jeton / varlık / kayıt / registry / zodiac) | kriptografi, kriptografik, kriptoloji, zincir, zincirleme, maddi kaynaklar, resmi açık adres, resmi Kayıt belgesi, Boğa burcu, Ay burcu |

- Scope: Turkish compound and market patterns run on Turkish sources only
  (`src/lib/i18n/ui/tr.ts`, `src/strings/*.tr.mjs`,
  `src/lib/locale-expansion/*/tr.ts`, `src/locale-pages/tr/`), while the
  existing language-neutral `VOCABULARY` rules continue scanning every file.
  Approve sanctioned wing/registry catalog keys (`trustAddressGuide`,
  `trustWalletNotice`, `footerCollectNote`) only by exact key, never by
  loosening consumer regexes.
- English leftovers: `ENGLISH_LEFTOVER` for `tr` is case-insensitive with
  `[iİ]` handling and catches `the`, `and`, `your`, `with`, `this`, `that`,
  `horoscope(s)`, `week`, `month`, `today`, `tomorrow`, `chart(s)`,
  `reading(s)`, `rising`, `retrograde`, `return`, `weekly`, `monthly`, `daily`,
  `sign(s)`, `cusp`, `synastry`.
- Watched by the reviewer, not hard-blocked (each has innocent everyday uses):
  `kader`, `alın yazısı`, `kaçınılmaz`, `yazgı`, `kesinlikle` (as forecast),
  `şüphesiz`, `%100`, `söz veriyoruz`, `hasta`, `belirti`, `semptom`, `doktor`,
  `hamilelik` (as prediction), `kilo`, `diyet`, `kredi`, `faiz`, `servet`,
  `kozmik enerji`, `frekans`, `titreşim`, `manifest`, `evren mesaj gönderiyor`,
  `ruh eşi`, `ikiz alev`, `çekim yasası`, `fal`, `hemen yakala`, `sadece bugün`,
  `kaçırma`, `bedava` (prefer `ücretsiz`).
- Rewrites in the house voice:
  - "Bugün kesinlikle şanslı günün!" -> "Bugün işler senin için daha akıcı ilerleyebilir. Ertelediğin bir işe başlamak için uygun bir gün."
  - "Evren sana bir mesaj gönderiyor." -> "Ay bugün yedinci evinde. Açık ve sakin bir konuşma yapmak her zamankinden daha kolay olabilir."
  - "Merkür retrosu: Sakın hiçbir şeye imza atma!" -> "Merkür {tarih} itibarıyla retroda. Önemli mesajları ve belgeleri göndermeden önce bir kez daha oku."
- Children and teenagers: no reading for a named child under 13, and nothing
  for anyone under 18 framed as romance or attraction
  (`src/ai-tools/under-13.test.ts`).

## 11. Hooks R0 needs in code

`catalog.json` reads grammatically on its own. A few code paths need a Turkish
branch at R0, following the precedent set by Russian and German:

- **Sign locative helper (`signInTr(slug)`):** mirror `signInRu()` in
  `ChartCalculator.tsx`, `Inspector.tsx`, `MoonPhaseTool.tsx`,
  `BabyZodiac.tsx` and `SkyTicker.tsx` so rendered phrases read `"Ay Yengeç'te"`
  and `"Mars Koç'ta"` natively (while keeping `readIn` / `moonIn` safe for
  fallback concatenation).
- **Percent sign before number (`%NN`):** `MoonPhaseTool.tsx` currently prints
  `${Math.round(illum * 100)}% ${t(locale, 'illuminated')}`. Turkish needs
  `%${Math.round(illum * 100)} ${t(locale, 'illuminated')}` (`%70 aydınlık`),
  and `reading-confidence` output needs `Yorum netliği %70` (or
  `Intl.NumberFormat('tr-TR', { style: 'percent' })`).
- **Decimal formatting:** replace raw `.toFixed(1)` degree/orb displays with
  `Intl.NumberFormat('tr-TR')` so Turkish prints `1,2°` instead of `1.2°`.
- **Sign-guide link template:** `ChartCalculator.tsx` and `Inspector.tsx`
  currently join `${t(locale, 'read')} ${signName}` ("Read Aries"). In Turkish
  OV order, `"Oku Koç"` is backwards; add a localized template
  `"{sign} burcunu oku"` at R0.
- **Turkish casing audit:** audit any `.toUpperCase()` / `.toLowerCase()` on
  localized UI strings, search inputs or sign chips and switch to
  `.toLocaleUpperCase('tr')` / `.toLocaleLowerCase('tr')` when `locale === 'tr'`.
- **Never print `formatRange` output** on Turkish pages (section 6).
- **English-seam hooks:** add `tr: ' (İngilizce)'` to
  `BIRTHDAY_ENGLISH_ENDINGS` in `src/lib/nav-tools.ts`, add `ENGLISH_ONLY_COPY.tr`
  in `src/lib/i18n/english-only.ts`, and add `tr` alongside `ru` in
  `BabyZodiac.tsx`'s `babyDateLink` cue.
- **Plurals:** `Intl.PluralRules('tr-TR')` has `['one', 'other']`, and cardinal
  numerals take singular nouns (`1 harita`, `5 harita`, `14 açı`), so no
  Russian-style `tp` multi-plural table is required.
- **SOV transit tally:** `TransitRing.tsx` and `TransitTracker.tsx` may add a
  Turkish template (`Kesin açıya 3° içinde 4 aktif transit`) at R0 if preferred
  over the neutral fragment join (`4 aktif transit, aralık: 3° (kesin açıya uzaklık)`).
- **`ProfileDashboard.tsx`:** builds `${t(locale, 'natal')} ${planetLabel}` ->
  `"Natal Ay"`, `"Natal Satürn"`, which works cleanly with a space.
- **Proposed `LOCALE_META.tr`:**
  `{ pathPrefix: '/tr', htmlLang: 'tr', dir: 'ltr', hreflang: 'tr', intlLocale: 'tr-TR', ogLocale: 'tr_TR', languageName: 'Türkçe' }`.

## 12. Catalog notes

- `catalog.json` holds all 453 keys of `src/lib/i18n/ui/en.ts` (including the
  33 `GROWTH_UI_EN` keys), in the exact same order, with zero missing keys,
  zero extra keys, zero empty targets, byte-exact `{placeholder}` tokens, and
  zero em or en dashes.
- Eleven targets intentionally stay identical to English: `navCollect`
  (`Astrofolio`) and `footerRegistry` (`Registry`) are brand-locked; `footerSdk`
  (`SDK`), `footerWidgets` (`Widgets`), `placidus` (`Placidus`), `element`
  (`Element`), `natal` (`Natal`), `natalPlanet` (`Natal {planet}`) and `orb`
  (`orb`) are the established terms in Turkish UI and astrology; `skyMoonOn`
  (`{event} · {date}`) and `skyAsOf` (`{date} · 12 UTC`) consist of
  placeholders and `UTC`.
- `chartPlural` (`"harita"`) and `savedChartPlural` (`"kayıtlı harita"`) are
  intentionally singular because Turkish nouns stay singular after cardinal
  numerals (`40 harita`, `5 kayıtlı harita`); standalone plural headings use
  `savedCharts` (`"Kayıtlı haritalar"`) and `yourCharts` (`"Haritaların"`).
- Fragment keys and how code joins them:

| Keys | Rendered |
| --- | --- |
| `readIn` + sign | Mars konumu: Koç (and with R0 `signInTr`: Mars Koç'ta) |
| `moonIn` + sign | Ay burcu: Yengeç (and with R0 `signInTr`: Ay Yengeç'te) |
| `chartRuler`, planet, `readIn`, sign, `planetSteering` | Harita yöneticisi: Mars konumu: Koç - yükselen burcuna yön veren gezegen. |
| `chartSavedBeforeLink`, `chartSavedLink`, `chartSavedAfterLink` | Haritalarına kaydedildi. Tüm cihazlarında görmek için buradan giriş yap. |
| `babySunSingle` + sign | Bu tarihte doğan bir bebeğin Güneş burcu: Aslan. |
| `babySunNearEdge` + sign + `babySunNearEdgeTail` | Bu tarih burç sınırına yakın olduğu için bir günden fazla erken ya da geç doğumda Güneş burcu Başak olabilir (doğum tarihi belirler). |
| `babySunSplitA` + sign + `babySunSplitOr` + sign + `babySunSplitTail` | Güneş bu tarihte burç değiştiriyor: doğum saatine göre bebek Aslan ya da Başak burcu olabilir. Kesin doğum anı belirler. |
| planets + `babyRetroBody` | Merkür · Satürn, bu gezegenler tahmini doğum tarihi civarında retro hareketinde. ... |
| `compareNoTimeNotice` + names + `moonMiddayEstimate` | Doğum saati bilinmiyor: Ayşe ve Mehmet için Ay konumu öğle saatine göre tahmin edildi. ... |
| `saturnReturnHeading` with `first` to `fourth` | Birinci dönüş, İkinci dönüş, Üçüncü dönüş, Dördüncü dönüş |
| sign + `recordOneOfTwelve` | Aslan burcu, resmi Kayıt'ta On İki'nin kanonik girdilerinden biri olarak da yer alır. |

- Email placeholder is `"sen@example.com"`: `example.com` is reserved for
  examples so no real mailbox is suggested.

## Glossary

See `glossary.json` in this folder: all twelve signs with their six Turkish
cases, phonology and apostrophe notes, elements, modalities and diacritic-free
search forms; twelve planets and lunar nodes; five aspects; eight Moon phases;
twelve houses; core and extended astrological terms; brand-locked names; the
honest English-seam labels; navigation proposals; and the Turkish banned-term
regexes with verified test vectors.

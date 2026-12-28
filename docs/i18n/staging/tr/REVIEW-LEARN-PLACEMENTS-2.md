# Turkish Learn placements, batch 2: Venus, Jupiter and Saturn, 2026-12-14

Job: ZOD-560. Thirty-six drafts in `docs/i18n/staging/tr/learn/placements/`,
each the Turkish twin of `src/content/learn/placements/{venus,jupiter,saturn}-in-{sign}.mdx`.
Nothing here is published: every file has `draft: true`, nothing under `src/`
is touched, no `/tr/` route, sitemap entry, hreflang or selector exists, and
the staging boundary test (`scripts/new-locale/new-locale.test.ts`) still holds.

This is AI work. It is not a native speaker's read. A native Turkish review of
all 36 files, and of the points listed below, is still owed before anything is
released (runbook step 6).

## Round 2 (independent review of #1495)

The independent review of the first head (`4e16286f`) asked for fixes. All of
them are made in this round:

1. **Figures.** The added sentence "Venüs yaklaşık 19 ayda bir altı hafta kadar
   retroya girer" is gone from the six Venus files that had it (Koç, İkizler,
   Aslan, Akrep, Oğlak, Balık). The English twins do not say it. The hedge
   "Yaklaşık yılda bir kez" is back in the Terazi, Yay, Akrep and Kova "ne
   zaman" answers (Koç and İkizler had it already).
2. **Meaning drift.** Venus in Sagittarius: "cevabı yalnızca duymak istiyorsan
   sor" (the warning, not an invitation). Venus in Leo: "Fark edilmeyen sevgi
   ekşir" (unacknowledged, not unrequited).
3. **Grammar.** Eleven spots fixed: Jupiter in Aries and Leo ("kapının
   açılacağını varsaydığın yeri gösterir"), Jupiter in Leo ("bir giriştir"),
   Jupiter in Gemini ("kuzeninin birilerini tanıyan arkadaşı", without a comma,
   so it stays one item in the list), Jupiter in Scorpio ("Akrep'teyken"),
   Saturn in Taurus ("Satürn Boğa burcunun parayla arası iyi midir?", which
   also follows the new title pattern), Saturn in Leo ("sahneye hak ederek
   çıkma" and the description "görülmenin keyfine yavaş yavaş verilen izin"),
   Saturn in Virgo ("uzmanların en nadir türü olur"), Saturn in Gemini ("ilk
   kez gerçek bir iş birikimiyle çıkar"), Venus in Libra ("hikâyenin sana
   düşen tarafı") and Venus in Scorpio's description ("bu yerleşimi neden zor
   bulup hiçbir zaman yüzeysel saymadığı").
4. **TDK spelling.** Months that are not part of a date are lower case with no
   apostrophe ("şubattan mart sonuna", "nisan sonundan haziran başına", "geçen
   martta"); dated ranges such as "Kasım 2021'den Mart 2022'ye" keep capitals.
   `yıl dönümü` is two words (Venus in Leo, Libra, Scorpio, Aquarius), `yer
   altı` in Jupiter in Scorpio, and `dâhil` in three places.
5. **Aligned with batches 1 (#1494) and 3 (#1491).**
   - All 36 titles, descriptions and FAQ questions now name the sign as
     "Gezegen X burcunda" ("Venüs Koç burcunda: ilk adımı atan aşk", "Satürn
     Balık burcunda ne anlama gelir?"). Genitive questions read "Satürn Balık
     burcunun en büyük zorluğu nedir?".
   - The closing H2 is `Öğrenilecek ders` in every file (it was `Gelişim
     alanı`).
   - The placement word is `yerleşim` everywhere (the Venus files said
     `konum`). `konum` now only means a planet's position, as in "doğduğun
     andaki konumuna".
6. **Word choices.** Jupiter in Virgo no longer says "düşmüştür" (it now says
   the planet "kalite kontrol burcundadır", and `düşüş` stays reserved for
   Jupiter in Capricorn and Venus in Virgo). "haritalarınızı karşılaştır" is
   "haritaları karşılaştır" in all Venus files (`sen` only). Saturn in Taurus
   asks "neyden korkar?". Jupiter in Aquarius no longer has "istisnalık" ("Bu
   yerleşimin istisna olmaktan duyduğu gurur"). The Venus in Scorpio sentence
   that named the growth edge in running text now reads "Öğrenilecek ders şu:
   şeffaflık gözetim değildir."

Left as it was: the "Satürn Boğa'dayken" and "Jüpiter ... Akrep'tayken"
style openings that read slightly like a transit (non-blocking in the review);
a native reader should decide.

## How the drafts were made

1. Translation and native edit, one pass per planet (12 files each), from the
   English twin, with the glossary, copy deck and positioning docs as the brief.
   It was a rewrite in Turkish idiom, not a literal translation.
2. A bilingual editing pass (six batches of six files) comparing each Turkish
   file with its English twin, sentence by sentence: meaning drift, false
   friends, broken sentences, `ev` (house or home) ambiguity.
3. A cold read in Turkish only (three batches), by an editor who had not seen
   the English, rewriting every sentence that needed a second reading. About 300
   spans were rewritten in this pass.
4. Mechanical checks on all 36 files (below) and a read of a sample.
5. Round 2: the fixes above, from the independent review.

None of the passes was a native speaker. All of them were models, so shared
blind spots are possible.

## Rules checked, with results

| Rule | Result |
|---|---|
| `draft: true`, `locale: tr`, `kind: placement`, planet and sign as the source | all 36 |
| `published` and `updated` identical to the English twin | all 36 |
| `title` at most 60 characters, pattern "Gezegen X burcunda: ..." | all 36 (longest 57) |
| `description` at most 155 characters | all 36 (longest 155) |
| Same number of FAQ entries as the English twin (4 in the Venus, Saturn and four Jupiter files, 3 in the other eight Jupiter files) | all 36 |
| Same number of H2 sections and the same internal links, each with `/tr` | all 36 |
| First H2 `Nasıl ortaya çıkar`, last H2 `Öğrenilecek ders`, Venus middle H2 `Aşkta` | all 36 |
| Zero em dashes, en dashes or other dash glyphs (U+2010 to U+2015, U+2212) | all 36 |
| Zero `sürgün`, `zararlı`, `konum` in Venus, "19 ay", capitalised months outside a date | all 36 |
| Glossary banned-term and English-leftover regexes | no hits |
| `sen` register, no `siz` | all 36 |
| No model name, no personal email | all 36 |

The lint is `lint_tr.py`, kept in the session scratchpad, not in the repo. It
loads the regexes from `glossary.json`. Its only remaining warnings are false
positives: an empty "English leftover" match and sentence-initial `İ`
(`İnsanları`, `İnsanı`), which is correct Turkish.

The twenty-four Jupiter and Saturn files each have their own middle heading, as
the English twins do (for example `Hak edilen evet`, `Fren ve motor`, `Boş
dolap`).

## Decisions a native reviewer should confirm

1. **Detriment is `zarar`, not `zararlı`.** The owner's instruction for this job
   is `zarar` and `zarardadır`, never `sürgün`. `glossary.json` and
   `COPY-DECK.md` still list `zararlı`. The drafts follow the instruction and
   gloss the word once in plain language. The glossary should be brought in line
   in its own change; it was not edited here. Used in: Venus in Aries and
   Scorpio, Jupiter in Gemini and Virgo, Saturn in Cancer and Leo.
2. **Other dignities.** `yücelim` (exaltation: Venus in Pisces, Jupiter in
   Cancer), `düşüş` (fall: Venus in Virgo, Jupiter in Capricorn),
   `kendi burcunda` (domicile: Venus in Taurus and Libra, Jupiter in
   Sagittarius). Each is explained in a few plain words where it first appears.
   Saturn in Cancer and Leo name the detriment (`klasik metinler buna zarar
   der`) where the English only says the sign sits "against the grain". The
   statement is classically correct, but it is a small addition to the English
   wording. Saturn in Aries and Libra were left without a dignity word where the
   English has none.
3. **Venus retrograde cycle.** Not stated in the drafts any more (see round 2).
   For the record: Venus stations retrograde every 19.2 months on average
   (2020-05-13, 2021-12-19, 2023-07-23, 2025-03-02 by `astronomy-engine`),
   while the English `src/content/learn/planets/venus.mdx` says every 18
   months. Whoever writes the Turkish Venus planet page should settle that
   first.
4. **`Satürn dönüşün ne zaman olur?`** for "When is my Saturn return?". An
   earlier `dönüşüm` read as "my transformation", so it became `dönüşün` in 11
   Saturn files (Taurus asks `Satürn Boğa burcundayken Satürn dönüşü ne zaman
   olur?`). Jupiter uses `Jüpiter dönüşü`. Confirm.
5. **Words to confirm.** `sicil` (track record; reads slightly bureaucratic),
   `teselli` and `rahatlık` (comfort), `bakımevi` (hospice; `hospis` may be
   preferred), `manevi destek görevlisi` (chaplain), `dinî topluluk` (church),
   `yük testi`, `karneye bağlanmıştır` (Jupiter in Capricorn, English "run
   through a rationing system"), circumflex `hâl` and `dâhil`, and `resmîleşir`
   (TDK spelling, used consistently).
6. **`ev`.** The astrological house is `ev` ("Venüs'ünün bulunduğu ev"); a
   household is `hane`, `yuva` or `ev halkı`, so the two are not confused.
7. **Health and banned words.** The glossary lists `reçete`, `teşhis`,
   `terapi` and `hastalık` as banned vocabulary, so they were reworded (for
   example the refilled prescription in Venus in Virgo became "bitmeden
   tazelenen stok", and "diagnosis" in Saturn in Scorpio became "ağır haber").
   `sağlık` appears once in Jupiter in Virgo because the English says
   "Health belongs here too"; it describes an area of life, not a prediction.
   `psikolojik danışman` stays as a job example in Saturn in Pisces and Scorpio.

## Where images were adapted

Meaning and joke structure are kept; the picture changes where the English one
would feel foreign or touch a banned word.

- Holidays at a crowded table (Jupiter in Cancer) became `bayram sofraları`.
- Warranties (Venus in Capricorn) and a prescription (Venus in Virgo) were
  reworded because `garanti` and `reçete` are on the banned list.
- "Head colds" in Venus in Leo became `nezle`.
- Jupiter in Scorpio: "the bar where the actual town drinks" became "şehir
  halkının gerçekten takıldığı mekân" (no alcohol image).
- Jupiter in Aquarius: "most address books" became "çoğu kişinin rehberinde".
  The English "causes" stays `dava` ("ortak davalar", the sense of a shared
  cause), which a reviewer may find close to a lawsuit.
- Saturn in Pisces: chaplain, hospices and liturgy were rendered with neutral
  Turkish words (`manevi destek görevlisi`, `bakımevleri`, `ayin`).
- Saturn in Gemini: "by the acre" became `dönüm hesabıyla`; Saturn in
  Sagittarius: "license only after the road test" became "direksiyon
  sınavından sonra ehliyet alır".
- The English pun on "settle" in Venus in Sagittarius does not carry; it is
  rendered as `yerleşmek` and `yetinmek`.

## Source facts, checked and kept

The translators doubted some English facts. They were checked against
`astronomy-engine` (Venus, geocentric, tropical). All hold, and the Turkish keeps
them.

- Venus in Aries, 2025: 4 Feb to 27 Mar, then 30 Apr to 6 Jun. Matches the
  English "February into late March and again from late April to early June".
- Venus in Pisces, 2025: crossed twice (3 Jan to 4 Feb; 27 Mar to 30 Apr).
- Venus in Leo, 2023: 5 Jun to 9 Oct, about four months. The English is right.
- Venus in Gemini, 2020: 3 Apr to 7 Aug, about four months. The English is right.
- Venus in Capricorn: 5 Nov 2021 to 6 Mar 2022. The English is right.
- Jupiter in Sagittarius FAQ lists the Jupiter return ages "12, 24, 36 and 48"
  while the other eleven add 60. Kept as in the source; worth fixing in English.
- The Saturn return is "about 29" in some English bodies and "27 to 30" in
  FAQs. Kept as in the source.
- Saturn in Capricorn FAQ 4 says the return "lands in Capricorn itself", true
  but circular. Kept.

## What was not done

- No native-speaker review. No Turkish keyword research (`docs/visibility/keywords/tr.csv`
  is still empty), so titles are written for readers, not for volumes.
- No Turkish route, content collection entry or page template: that is R0/R1
  work after the font and foundation steps in `CHECKLIST.md`. These drafts are
  ready to be moved to `src/content/learn-i18n/tr/placements/` when that
  collection and route exist; the `locale`, `kind`, `planet` and `sign` keys
  already match the Italian files.
- `glossary.json`, `COPY-DECK.md` and `catalog.json` were not changed (see
  decision 1).
- Venus placements carry no reading-confidence label, as in the English twins.
- Title pattern, closing heading and placement word now match batches 1 and 3,
  but the validator from #1497 was not run against this round; re-run it.

## Ideas for Dias

1. The English Venus planet page says the retrograde comes every 18 months. The
   ephemeris says 19.2 months on average (stations 2020-05-13, 2021-12-19,
   2023-07-23, 2025-03-02). Fixing `src/content/learn/planets/venus.mdx`
   (and its description) before the Turkish planet page is written keeps the
   figure right in every language. It is a one-line English edit.
2. Turkish readers search `{burç} burcu {gezegen}`; once `tr.csv` has volumes,
   the "Gezegen X burcunda" titles can be tested against shorter forms.

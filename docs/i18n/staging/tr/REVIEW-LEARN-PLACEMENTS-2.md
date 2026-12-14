# Turkish Learn placements, batch 2: Venus, Jupiter and Saturn, 2026-12-14

Job: ZOD-560. Thirty-six drafts in `docs/i18n/staging/tr/learn/placements/`,
each the Turkish twin of `src/content/learn/placements/{venus,jupiter,saturn}-in-{sign}.mdx`.
Nothing here is published: every file has `draft: true`, nothing under `src/`
is touched, no `/tr/` route, sitemap entry, hreflang or selector exists, and
the staging boundary test (`scripts/new-locale/new-locale.test.ts`) still holds.

This is AI work. It is not a native speaker's read. A native Turkish review of
all 36 files, and of the points listed below, is still owed before anything is
released (runbook step 6).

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
4. Mechanical checks on all 36 files (below), then a read of a sample by the
   person who ran the job (Jupiter and Saturn in Capricorn, Saturn in Pisces,
   Venus in Capricorn and Leo), with five edits to Saturn in Pisces.

None of the passes was a native speaker. All of them were models, so shared
blind spots are possible.

## Rules checked, with results

| Rule | Result |
|---|---|
| `draft: true`, `locale: tr`, `kind: placement`, planet and sign as the source | all 36 |
| `published` and `updated` identical to the English twin | all 36 |
| `title` at most 60 characters | all 36 (longest 57) |
| `description` at most 155 characters | all 36 (longest 153) |
| Same number of FAQ entries as the English twin (4 each) | all 36 |
| Same number of H2 sections and the same internal links, each with `/tr` | all 36 |
| Zero em dashes, en dashes or other dash glyphs (U+2010 to U+2015, U+2212) | all 36 |
| Zero `sürgün` | all 36 |
| Glossary banned-term and English-leftover regexes | no hits |
| `sen` register, no `siz` | all 36 |
| No model name, no personal email | all 36 |

The lint is `lint_tr.py`, kept in the session scratchpad, not in the repo. It
loads the regexes from `glossary.json`. Its only remaining warnings are false
positives: an empty "English leftover" match and sentence-initial `İ`
(`İnsanları`, `İnsanı`), which is correct Turkish.

Headings are the same in every file: first `Nasıl ortaya çıkar`, last
`Gelişim alanı`, and in the twelve Venus files the middle one is `Aşkta`. The
twenty-four Jupiter and Saturn files each have their own middle heading, as the
English twins do (for example `Hak edilen evet`, `Fren ve motor`, `Boş dolap`).

## Decisions a native reviewer should confirm

1. **Detriment is `zarar`, not `zararlı`.** The owner's instruction for this job
   is `zarar` and `zarardadır`, never `sürgün`. `glossary.json` still lists
   `"detriment": "zararlı"`. The drafts follow the instruction and gloss the
   word once in plain language. The glossary should be brought in line in its
   own change; it was not edited here. Used in: Venus in Aries and Scorpio,
   Jupiter in Gemini and Virgo, Saturn in Cancer and Leo.
2. **Other dignities.** `yücelim` (exaltation: Venus in Pisces, Jupiter in
   Cancer), `düşüş` (fall: Venus in Virgo, Jupiter in Capricorn),
   `kendi burcunda` (domicile: Venus in Taurus and Libra, Jupiter in
   Sagittarius). Each is explained in a few plain words where it first appears.
   Saturn in Cancer and Leo name the detriment (`klasik metinler buna zarar
   der`) where the English only says the sign sits "against the grain". The
   statement is classically correct, but it is a small addition to the English
   wording. Saturn in Aries and Libra were left without a dignity word where the
   English has none.
3. **Venus retrograde, about 19 months.** Where an English Venus "When is Venus
   in X?" answer mentions retrograde (Aries, Gemini, Leo, Scorpio, Capricorn,
   Pisces), the Turkish adds that Venus goes retrograde about every 19 months
   for about six weeks. Checked against `astronomy-engine`: stations at
   2020-05-13, 2021-12-19, 2023-07-23 and 2025-03-02 (each 19 months apart), so
   the figure holds. No other cycle length appears.
4. **Sign names in titles.** Terazi, Yay, Kova and Balık are everyday words
   (scales, bow, bucket, fish), so the glossary says to write `X burcu` in
   titles, descriptions and link text. Those four use `X burcunda Venüs /
   Jüpiter / Satürn` in title, description, FAQ questions and link text. The
   other eight use `Koç'ta Venüs` style. A native reviewer may prefer one
   pattern for all twelve.
5. **`yerleşim` or `konum` for "placement".** Venus mostly uses `konum`, Jupiter
   and Saturn `yerleşim` (the glossary leans to `konum`). Pick one and
   normalise.
6. **`Satürn dönüşün ne zaman olur?`** for "When is my Saturn return?". An
   earlier `dönüşüm` read as "my transformation", so it became `dönüşün` in 11
   Saturn files (Taurus asks `Satürn Boğa'dayken Satürn dönüşü ne zaman
   olur?`). Jupiter uses `Jüpiter dönüşü`. Confirm.
7. **Words to confirm.** `sicil` (track record; reads slightly bureaucratic),
   `teselli` and `rahatlık` (comfort), `bakımevi` (hospice; `hospis` may be
   preferred), `manevi destek görevlisi` (chaplain), `dinî topluluk` (church),
   `yük testi`, `karneye bağlanmıştır` (Jupiter in Capricorn, English "run
   through a rationing system"), circumflex `hâl` and `resmîleşir` (TDK spelling, used consistently).
8. **`ev`.** The astrological house is `ev` ("Venüs'ünün bulunduğu ev"); a
   household is `hane`, `yuva` or `ev halkı`, so the two are not confused.
9. **Health and banned words.** The glossary lists `reçete`, `teşhis`,
   `terapi` and `hastalık` as banned vocabulary, so they were reworded (for
   example the refilled prescription in Venus in Virgo became "bitmeden
   tazelenen stok", and "diagnosis" in Saturn in Scorpio became "ağır haber").
   `sağlık` appears once in Jupiter in Virgo because the English says
   "Health belongs here too"; it describes an area of life, not a prediction.
   `psikolojik danışman` stays as a job example in Saturn in Pisces and Scorpio.

## Where images were adapted

Meaning and joke structure are kept; the picture changes where the English one
would feel foreign or touch a banned word.

- Holidays at a crowded table (Jupiter in Cancer) became `bayram sofraları`;
  "the bar where the town drinks" (Jupiter in Scorpio) became a `kahvehane`;
  a brunch became a `kahvaltı sofrası`.
- Warranties (Venus in Capricorn) and a prescription (Venus in Virgo) were
  reworded because `garanti` and `reçete` are on the banned list.
- "Head colds" in Venus in Leo became `nezle`; "address books" in Jupiter in
  Aquarius became `telefon rehberi`; "causes" there became `amaçlar` (`dava`
  reads as a lawsuit).
- Saturn in Pisces: chaplain, hospices and liturgy were rendered with neutral
  Turkish words (`manevi destek görevlisi`, `bakımevleri`, `ayin`).
- Saturn in Gemini: "by the acre" became `dönüm hesabıyla`; Saturn in Sagittarius:
  "license only after the road test" became `direksiyon sınavını geçtikten sonra
  ehliyet`.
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
- `glossary.json` and `catalog.json` were not changed (see decision 1).
- Venus placements carry no reading-confidence label, as in the English twins.

## Ideas for Dias

1. The 36 articles are the moment to settle `konum` or `yerleşim` and the
   `X burcu` title rule once, in `glossary.json`, before the other 84 Turkish
   placement articles (Sun, Moon, Mercury, Mars, Uranus, Neptune, Pluto) copy
   the inconsistency. Turkish batch 1 (Sun, Moon, Mercury, Mars) is not on
   `main` yet, so this batch was written against the glossary alone. A short glossary change would do it.
2. Turkish readers search `{burç} burcu {gezegen}` and `venüs {burç} burcunda`;
   once `tr.csv` has volumes, the titles of the four everyday-word signs could
   be tested against the shorter `Koç'ta Venüs` style for the other eight.

# Turkish R1 review notes: 12 sign guides and 12 rising profiles (ZOD-550)

Status: AI draft with mechanical verification (2026-12-14). Every file is
`draft: true`, `locale: 'tr'`, and nothing here is published or wired into the
site. No native Turkish reader has read these pages yet; that read is runbook
step 6 and comes before any release batch (`CHECKLIST.md`,
`docs/visibility/samples/REVIEW.md`).

## What is in this batch

- `guides/{sign}.mdx` (12): Turkish sign guides from `src/content/guides/{sign}.mdx`.
- `rising/{sign}.mdx` (12): Turkish rising-sign profiles from
  `src/content/learn/rising/{sign}.mdx`.
- Written as native Turkish prose on the English structure, not sentence by
  sentence. Same facts, same sections, same FAQ questions in the same order,
  same components, same link set.

Sources were left untouched, and so was everything under `src/`.

## Shape of the files

| Item | Rule applied | Result |
| --- | --- | --- |
| Frontmatter | `locale: 'tr'`, `draft: true`, `published` and `updated` 2026-12-14 | 24 of 24 |
| Guide `compat` block | copied byte for byte from the English guide | 12 of 12 |
| FAQ | same number of questions, same order | 24 of 24 |
| `title` | 60 characters or fewer (English guide titles run 67 to 80, so the Turkish ones are shorter and drop the "what the X really means" clause) | 24 of 24 |
| `description` | 155 characters or fewer | 24 of 24 |
| Components | `GuidePull`, `GuideEdges`, `GuideEdge`, `GuidePartners`, `GuideLoveClose`, `GuidePlaces`, `GuidePlace`, `GuideWhere` identical in tag, order, count and props; only visible text and the `GuideEdge` title are Turkish | 12 of 12 |
| Headings and lists | same number of `##`, `###` and list items as the source | 24 of 24 |
| Links | the English link with `/tr` prepended, same set as the source | 24 of 24 |
| Dashes | zero em dashes, en dashes, or any U+2010 to U+2015 and U+2212 glyph; no spaced hyphen used as a dash | 24 of 24 |
| Forbidden wording | the `glossary.json` banned-term pattern (investing, finance, betting, guarantees, crypto, token, medical) returns zero hits; English leftover pattern returns zero hits | 24 of 24 |
| Letters | full `ç ğ ı İ ö ş ü`, no diacritic-free words, no combining dot above | 24 of 24 |

Dates are written "21 Mart ile 19 Nisan arası". No forecast appears in these
pages, so none carries a "Yorum netliği" label, and no claim about health,
money, fate or relationships was added.

## Decisions taken in this batch

1. **Sign names in prose.** "{Sign} burcu" in every title, description and
   first mention (always for Terazi, Yay, Kova, Balık). Case suffixes follow
   `glossary.json` with an ASCII apostrophe: Koç'ta, Boğa'da, İkizler'de,
   Yengeç'te, Aslan'da, Başak'ta, Terazi'de, Akrep'te, Yay'da, Oğlak'ta,
   Kova'da, Balık'ta.
2. **Rising sign forms.** "Yükselen Koç" in titles, FAQ questions and
   headings. "Koç yükselen" in running prose. Link text for the rising profile
   uses the heading form.
3. **Sun sign form.** "Güneş'i Koç'ta olan" for "an Aries Sun". The guide
   `GuidePlace` headings are "Güneş Koç'ta", "Ay Koç'ta", "Yükselen Koç".
4. **Chart ruler.** "harita yöneticisi", with the planet in the genitive:
   "Mars'ın yönettiği bir harita" for "A Mars-ruled chart".
5. **Modalities** are explained once in plain words per guide FAQ ("öncü burç":
   a sign that opens a season) before the term is used.
6. **Words kept away from the scanner** by rephrasing, not by quoting:
   English "bet", "diagnosis", "prescription", "therapists", "interest" and
   "frequency" became plain Turkish with no banned or watch-list word.
7. **Metaphors that only work in English** were replaced, not translated: the
   Gemini "later gets a date" pull quote, the Cancer solstice etymology
   (Turkish "gündönümü" has no such root, so the Latin is explained), the
   Capricorn gallows joke, the Sagittarius "jovial" aside (cut), the Pisces
   "drowning in your eyes" register.
8. **Başak** is an ear of grain in everyday Turkish, not a maiden, so the
   English title's "what the Maiden really runs" clause is not carried over;
   the Virgo guide title says what the page covers instead. The Libra guide's
   line about eleven signs having an animal or person as symbol was kept
   ("simgesi bir hayvan ya da insandır"); the reader should say whether
   Başak's figure needs one explaining sentence somewhere.

## Questions for the native Turkish reader

Language and terms:

1. **Plural proper noun and apostrophe.** "İkizler'de", "İkizler'in" with an
   apostrophe, per `glossary.json`, versus the TDK habit of dropping it after a
   plural ending. This is the open item already in `CHECKLIST.md`.
2. **"Yükselen Koç" and "Koç yükselen".** Is the split between heading form and
   prose form natural, or should prose also say "yükselen Koç" or "Koç
   yükseleni"?
3. **"Güneş'i Koç'ta olan"** against "Koç burcu" or "Güneş burcu Koç olan" for
   a person whose Sun is in a sign. It is used about 20 times in the rising
   profiles; a few places still read heavy.
4. **"Mars'ın yönettiği bir harita"** for the section heading "A Mars-ruled
   chart", and "harita yöneticisi" for "chart ruler". The glossary gives
   "yönetici" but no phrase.
5. **"Oğlak yerleşimi olanlar" and "Yengeç yerleşimi olanlar"** for "Capricorn
   placements" and "Cancer placements". Works, but is not a settled idiom.
6. **Öncü, sabit, değişken burç.** Do "öncü ateş", "sabit toprak" and
   "değişken hava" read as natural astrology jargon, or should they be
   explained every time?
7. **Titles.** The guide titles use the pattern "{Sign} burcu: tarihler,
   kişilik, uyum ve {symbol or idea}". Check "Su Taşıyıcı" (Kova), "Deniz
   Keçisi" (Oğlak), "iki balık" (Balık), and the looser "gizli derinlik"
   (Akrep, English: what the Scorpion really guards).
8. **Idioms chosen by the writers:** "çarkın en genç burcu" (Koç, the youngest
   sign of the wheel), "açılış gongu" (Koç), "alkış ölçeri" and "gişe" (Aslan),
   "tel kapı" (Başak), "kat planı" (Başak), "menzil" (Yay), "İbreyi durdurmak"
   (Terazi), "yirminci milde bırakmak" (Boğa), "Satürn tavrı" (Oğlak, English:
   saturnine), "dalga boyu" (Kova, in place of the watch-list word
   "frekans"), "odanın havası" and "hava durumu gibi gelen" (Balık rising title
   and its English "arriving like weather").
9. **"Âşık"** (circumflex) in "Aşkta Terazi" and its pull quote. Is the
   circumflex wanted on this site, or "aşık"?
10. **Plüton and Neptün** keep the glossary forms (Plüton, Neptün).

## Content points for the editors, not the reader

- **Links point to pages that do not exist yet.** Every link is `/tr/...`
  because that is the form the pages will have at release. Until `tr` is
  released these routes are absent, so the English-seam cue in
  `COPY-DECK.md` section 8 ("(şimdilik yalnızca İngilizce)") is **not**
  applied. At R2, any target that is still English only needs the cue added
  before the batch ships. Targets used: `/tr/learn/glossary/#...`,
  `/tr/moon-sign/`, `/tr/rising-sign/`, `/tr/rising-sign/{sign}/`,
  `/tr/{sign}/`, `/tr/birth-chart/`, `/tr/learn/`, `/tr/learn/placements/`,
  `/tr/methodology/`.
- **Frontmatter schema.** The sign guide collection has no `locale` or `draft`
  field today and `learn-i18n` accepts only `es`, `pt`, `fr`, `it`, `ru`.
  Moving these files into `src/content/` is an R0 and R2 job, which needs the
  Phase 1 allowance. This PR touches no schema.
- **Dates.** `published` and `updated` are the drafting date. Reset them at
  release.
- **Mechanical re-check.** After any edit, re-run the same checks: dash
  glyphs, the `glossary.json` banned-term and English-leftover patterns,
  title and description length, component, heading and link parity with the
  English file.

## Idea for Dias

Turkish searchers often type signs without diacritics ("koc burcu", "oglak
burcu"). The Keyword Planner step already measures both forms. If the
diacritic-free forms turn out to carry real volume, a short "Koç burcu (koc
burcu)" alias line on the guide, or a redirect, is cheaper than a second page;
it costs one small hook at R2 and nothing in this batch.

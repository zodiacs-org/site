# Turkish core Learn articles: editorial review, 2026-12-14

Linear: ZOD-551. Branch: `claude/tr-learn-core-27`.

Reviewer: an AI pass that translated and native-edited the 27 articles from `src/content/learn/{planets,houses,aspects}/` into `docs/i18n/staging/tr/learn/`, reading each Turkish file beside its English twin and the Turkish glossary (`glossary.json`, `COPY-DECK.md`). **Not a native human review.** `CHECKLIST.md` still asks for a native Turkish speaker before anything goes live.

Scope: 27 articles: 10 planets, 12 houses, 5 aspects. Placements and the rest of the Learn set are not part of this batch. Turkish is staging only: nothing here is routed, listed or shown to a reader, and `src/` is untouched.

Verdict: **written in Turkish rather than carried over, and ready for a native read.** Register is informal `sen`, terms follow the glossary (`yöneticilik`, `sürgün`, `yücelim`, `düşüş`, `ev`, `ev girişi`, `Yükselen`, `Alçalan`, `Tepe Noktası`, `Dip Noktası`, `kavuşum`, `sekstil`, `kare`, `üçgen`, `karşıt`, `Satürn dönüşü`), the structure, links and FAQ counts match the English twins, and the places where the English was wrong or too thin were fixed instead of copied (edits 1 to 8 below).

## What was checked on all 27

| Check | Result |
|---|---|
| Em dash, en dash, hyphen variants (U+2010 to U+2015) or minus sign (U+2212) anywhere | none |
| Glossary banned-term regex (finance, betting, guarantee, diagnosis, token and the rest) | no hits |
| Glossary English-leftover regex | no hits |
| Internal links | every link equals its English twin's link with `/tr` in front; each file carries the same set of targets as its twin. Checked by script |
| Title at most 60 characters, description at most 155, FAQ entries (4 for planets, 3 for houses and aspects, as in English) | all pass |
| Frontmatter | `locale: 'tr'`, `draft: true`, `published` and `updated` 2026-12-14, `kind` and the planet, house or aspect keys as in the English twins |
| Quotation marks | straight `"` in the body, `\"` inside YAML FAQ strings; no curly quotes or guillemets |
| Under-13, health and "no predictions" lines | kept. The sixth house says it is not a diagnosis and that nothing in a chart replaces a doctor; the second and eighth houses describe money as a theme and give no advice |
| Reading confidence labels | not applicable: these are explainers, not forecasts, and the English twins carry none |
| Engine orbs | conjunction 8 (10 with a luminary), sextile 4 (5), square 7 (8), trine 7 (8), opposition 8 (10), read from `@zodiacs/engine/internal/math` and equal to the English text |

## Accuracy fixes made while translating

| # | File | English source | Problem | Now |
|---|---|---|---|---|
| 1 | planets/moon | "about 2.5 days" in each sign | The Moon takes about 2.3 days per sign (27.3 days around 12 signs) | "2,3 gün", with the 27,3 day orbit |
| 2 | planets/moon | "one day in three" the Moon changes signs | Wrong: 12 sign changes in 27.3 days is about 44% of days | "kabaca iki günün birinde" |
| 3 | planets/mercury | "only planet with two modern rulerships" | Venus has two as well (Taurus, Libra) | "iki yöneticiliği olan iki gezegenden biri (öteki Venüs)" |
| 4 | planets/mercury | retrograde "three times a year" | The site's own station data (`src/data/sky.json`, 2026 to 2030) shows three a year, four in 2029, 20 to 24 days each | "Çoğu yıl üç, bazı yıllar dört kez", "yaklaşık üç hafta (20 ile 24 gün arası)" |
| 5 | planets/venus | retrograde interval and length | Not stated as a measured figure | "yaklaşık 19 ayda bir, altı hafta kadar" (41 to 43 days in `sky.json`), the 8-year pattern kept |
| 6 | planets/mars | retrograde length | "a little over two months" | "yaklaşık 80 gün" and "26 ayda bir" (80 to 81 days in `sky.json`) |
| 7 | planets/sun, moon, venus, jupiter, saturn | "disadvantage" and "difficulty" | One English word hides two dignities, and Turkish has two terms | `sürgün` (detriment) and `düşüş` (fall) on the right signs: Güneş yücelim Koç, sürgün Kova, düşüş Terazi; Ay yücelim Boğa, sürgün Oğlak, düşüş Akrep; Venüs yücelim Balık, sürgün Koç ve Akrep, düşüş Başak; Jüpiter yücelim Yengeç, sürgün İkizler ve Başak, düşüş Oğlak; Satürn yücelim Terazi, sürgün Yengeç ve Aslan, düşüş Koç; Mars yücelim Oğlak |
| 8 | planets/saturn | fall not named | The English never names Saturn's fall | "Koç'ta düşüşte" added |

## Edits that changed the register or a risky image

| # | File | English image | Now |
|---|---|---|---|
| 9 | houses/fifth-house | "bets five dollars", "low-stakes gamble", "scoreboard" | All betting and scoring imagery removed. Play is "hafif denemeler" and "kimse alkışlamasa bile". Zero betting imagery on the fifth house, as asked |
| 10 | planets/jupiter | investor and prospectus sketch | Saturn is the auditor (`denetçi`), Jupiter is the one who "soruyu duymadan evet diyen"; "girişimci" for the bold type. No finance word remains |
| 11 | houses/sixth-house | "diagnostic" | `teşhis` is on the banned list, so the sentence says the chart describes habits and routines and that nothing in a chart replaces a doctor |
| 12 | houses/eighth-house | "a diagnosis survived" | "atlatılmış bir sağlık krizi", past tense, no prediction |
| 13 | planets/neptune | an odd English line about Uranus | Smoothed into a sentence that says one thing |
| 14 | planets/pluto | "dwarf planet" | `cüce gezegen` used only in the 2006 reclassification FAQ |
| 15 | houses/ninth-house | a clause that came out as "fark kilometre değil niyettir" in the first pass | Rewritten as a sentence a Turkish reader would say |
| 16 | all | idioms and jokes | Re-found in Turkish where the English one does not travel; about 60 sentences were rewritten after the first pass because they read as translation (word order, stacked genitives, English clause chains). The conjunction, opposition, sextile, square and trine pages were the heaviest |

## Article by article

Words are Turkish / English, frontmatter included.

| Article | Words | Verdict |
|---|---|---|
| planets/sun | 668 / 857 | Good. Dignity terms (7). Shorter than English because Turkish needs fewer connectives |
| planets/moon | 602 / 802 | Good. (1), (2), (7) |
| planets/mercury | 713 / 829 | Good. (3), (4) |
| planets/venus | 677 / 819 | Good. (5), (7) |
| planets/mars | 646 / 784 | Good. (6) |
| planets/jupiter | 681 / 812 | Good. (7), (10) |
| planets/saturn | 543 / 654 | Good. (7), (8) |
| planets/uranus | 642 / 798 | Good |
| planets/neptune | 638 / 781 | Good. (13) |
| planets/pluto | 682 / 836 | Good. (14) |
| houses/first-house | 472 / 599 | Good |
| houses/second-house | 576 / 703 | Good. Money is the topic, described and not advised |
| houses/third-house | 562 / 669 | Good |
| houses/fourth-house | 567 / 719 | Good |
| houses/fifth-house | 555 / 692 | Good. (9) |
| houses/sixth-house | 547 / 665 | Good. (11) |
| houses/seventh-house | 531 / 681 | Good |
| houses/eighth-house | 550 / 648 | Good. (12) |
| houses/ninth-house | 538 / 657 | Good. (15) |
| houses/tenth-house | 520 / 678 | Good |
| houses/eleventh-house | 531 / 640 | Good |
| houses/twelfth-house | 559 / 647 | Good |
| aspects/conjunction | 547 / 644 | Good. Orbs checked against the engine |
| aspects/opposition | 577 / 688 | Good |
| aspects/sextile | 528 / 639 | Good |
| aspects/square | 447 / 547 | Good |
| aspects/trine | 517 / 636 | Good |

## Words that look like money language

A plain search for `para`, `fatura`, `hesap`, `borç`, `vergi`, `miras` and `girişimci` lights up a few places. None is a claim, a tip or an offer:

- `houses/second-house` and `eighth-house`: money, shared resources, debts, taxes and inheritance are the topics of those houses, in plain words, with no advice. The house rules forbid market timing and investment calls and neither page makes one.
- `planets/venus` (love, beauty, money and pleasure in one file), `planets/moon` and `planets/saturn` (`para` in a list of what a house gathers): one word in a list.
- `planets/mercury`, `planets/saturn`: "fatura" as an image for consequences ("kaçırılmış her otobüsün faturası"). Nothing about money in the world.
- `planets/jupiter`: "girişimci" is a character, not a financial term. The English investor and prospectus images were removed (edit 10).
- The glossary's banned-term regex finds nothing. `bahis` and `kumar` appear nowhere.

## Things in the English source, left alone

These are the English twins' problems, not Turkish ones. The Turkish does not repeat them (see edits 1 to 4) and the English should be fixed at the source in a separate change:

1. **Mercury, "the only planet with two modern rulerships"**: wrong, Venus too.
2. **Moon, "one day in three"** changes signs: about two in five.
3. **Moon, 2.5 days per sign**: 2.3 days.
4. **Mercury, "three times a year"**: three, and four in 2029 (`sky.json`).
5. **Saturn's fall in Aries** is never named in the English.
6. **Moon phase capitalisation**: "full moon" and "full Moon" alternate. The Turkish uses `Dolunay` and `Yeni Ay` throughout.

## Open questions for the native reader

- `ev girişi` for house cusp, `ışık` for luminary, and `benefik` and `malefik` (with `büyük` and `küçük`): the glossary gives them, but a native astrologer may prefer `iyilik getiren` and `zorlayıcı` in running text.
- The informal `sen` is used throughout, as the glossary asks. Check that the sixth and eighth houses do not read too blunt.
- Apostrophe case suffixes follow TDK: `Koç'ta`, `Boğa'da`, `İkizler'de`, `Yengeç'te`. A script check found no wrong vowel harmony, but a person should read the Aslan, Başak, Akrep and Oğlak lines.
- `Plüton` and `Uranüs` are used as in the glossary; `Pluto` appears nowhere.
- Metaphors that most need an ear: Jupiter (the auditor and the yes-sayer), Neptune ("fog"), the twelfth house, and the Saturn page.

## Style notes

- Decimal comma ("27,3 gün", "29,4 yıl"), "%40" with the sign in front, degrees without a space, ranges as "20 ile 24 gün arası", 24-hour times.
- Straight quotes in the body, as the staging deck uses, and no guillemets.
- No sentence asks the reader to buy, sell, bet, subscribe or install anything. Children appear only as the fifth house's topic, and nothing is framed as romance or attraction about anyone under 18.

## Release status

- Files sit in `docs/i18n/staging/tr/learn/{planets,houses,aspects}/`. Nothing is loaded by the content config, no `/tr/` route exists, and the links inside the articles point at `/tr/...` pages that do not exist yet. `scripts/new-locale/new-locale.test.ts` keeps the staging boundary.
- **Every file has `draft: true`.**
- **To release**, after a native read: move the files to `src/content/learn-i18n/tr/`, add `tr` to the locale enums in `src/content.config.ts` and to the Learn routes, list the paths in `src/data/learn-translations.json`, remove `draft: true` from the files that passed, and bump `updated`. The Turkish page routes the links point at must exist first. That is a separate change and needs Dias's yes.

## An idea for later

Give the native reader one short checklist per article instead of a full read: the metaphors, the sign suffixes, and the two or three lines per page where the English had a joke. A 15-minute pass on Jüpiter, Neptün, the twelfth house and the sixth house would catch most of what is left.

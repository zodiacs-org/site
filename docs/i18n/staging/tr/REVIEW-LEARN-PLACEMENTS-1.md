# Turkish Learn placements, batch 1: review notes (ZOD-559)

Date: 2026-12-14. Scope: the 48 placement articles for the Sun, the Moon,
Mercury and Mars in the twelve signs, written into
`docs/i18n/staging/tr/learn/placements/`. Nothing under `src/` is touched, no
`/tr/` route exists, and every file carries `draft: true`, so nothing here is
published or built into a page.

## What this is, and what it is not

These are AI drafts, written as native edits of the English twins in
`src/content/learn/placements/` rather than as word for word translations:
same sections in the same order, same FAQ questions in the same order, same
claims, with sentences rebuilt in Turkish and English idiom replaced by Turkish
idiom that does the same job. They were then checked mechanically and read once
more for suffix harmony and idiom. **No native Turkish speaker has read them.**
That review is still owed (see `CHECKLIST.md`, "Waiting"), and nothing should
leave `draft: true` before it happens.

## Rules applied, and how each was checked

| Rule | Result |
|---|---|
| `draft: true`, `locale: 'tr'`, `kind: placement`, `planet` and `sign` as in the English | all 48 files, frontmatter parsed as YAML |
| `title` at most 60 characters, `description` at most 155 | longest title 54, longest description 155 (table below) |
| FAQ count equal to the English (4 in every file), at least 3 as the schema needs | 48 of 48 |
| `sen` register, no formal `siz` | scanned, none |
| Zero em dashes, en dashes, U+2010 to U+2015, U+2212, spaced hyphens or hyphen ranges | scanned across all 48 files and this note, none |
| Dotted and dotless I (`İ ı I i`), `Ğ ğ Ş ş` | no combining dot above, no `I` where `İ` is meant, no ASCII-folded sign names |
| Detriment is `zarar` / `zarardadır`, never `sürgün` | `sürgün` appears nowhere |
| Moon changes sign about every 2,3 days | stated in all 12 Moon files; "iki buçuk" and 2,5 appear nowhere |
| Mercury retrograde 3 or 4 times a year | "yılda üç ya da dört" in every Mercury retrograde mention |
| Links `/tr/...` | every internal link starts `/tr/` (see "Links") |
| Glossary banned-term patterns (`bannedTerms.copyRules`) and English leftovers | zero hits |
| Watch list (kader, kesinlikle as a forecast, fal, ruh eşi, kozmik enerji, bedava and similar) | none used |
| Consistent H2 headings | see "Headings" |
| Zero `src/` edits | `git diff --stat origin/main` shows only `docs/i18n/staging/tr/` |

The checks were run with a throwaway script that applies the glossary's own
regexes (scratchpad, not committed), and a YAML parse of every frontmatter.
They catch form, not Turkish quality.

## Gates run

Run in this order on the branch with the 48 files and this note in place:

| Gate | Result |
|---|---|
| `npm ci` | passed |
| `npm run build` | passed (exit 0), bundle budgets pass |
| `npm run check` | passed: 0 errors, 0 warnings (122 existing hints) |
| `node scripts/check-dist.mjs` | passed: 5825 HTML files, registry intact |
| `npm test` | 12310 passed, 7 failed in 2 files, see below |

The 7 failures are not caused by this batch. They fail identically with the new
files moved out of the tree, so they are a property of the sandbox this ran in,
not of the change:

- `tests/returns-worked-examples.test.ts` (6 tests) walks git history for a
  preregistration commit. The sandbox clone is shallow (50 commits), so the
  commit is not there ("the preregistration commit is in no range of this
  history").
- `scripts/github-actions-trust-contract.test.mjs` (1 test, "credential-free
  copy") lists the copied folder with `find` and sees an extra `pr/src/environ`
  entry that this container creates.

Both need a full clone and a clean runner. GitHub's checks on the pull request
are the authority for these two.

## Headings

The four headings that recur in the English are fixed across all files:

| English | Turkish | Files |
|---|---|---|
| How it shows up | Nasıl ortaya çıkar | 48 |
| The growth edge | Öğrenilecek ders | 48 |
| In relationships | İlişkilerde | 6 |
| What it needs to feel safe | Güvende hissetmek için neye ihtiyaç duyar | 2 |

"The growth edge" is not calqued ("Gelişim eşiği" reads as a measurement). The
Italian batch moved away from its calque the same way. The one-off headings
(40 of them) are written as natural Turkish and listed in each file. Two
neighbours of the fixed ones, "What it takes to feel safe" and "What it needs
from its people", became "Güvende hissetmek için gerekenler" and "Yakınlarından
neye ihtiyaç duyar".

## Dignities

Named once per page, with a one-clause gloss, where the English names or
plainly describes the standing. Checked against the traditional table; the
English agrees everywhere, no claim was changed.

| Page | Term used |
|---|---|
| Sun in Aries | yücelim (exaltation) |
| Sun in Leo | the Sun yönetir Leo (domicile, no separate term) |
| Sun in Libra | düşüş (fall) |
| Sun in Aquarius | zarar (detriment) |
| Moon in Cancer | kendi burcunda, yöneticisi (domicile) |
| Moon in Taurus | yücelim |
| Moon in Scorpio | düşüş |
| Moon in Capricorn | zarar |
| Mercury in Gemini | kendi burcu (domicile) |
| Mercury in Virgo | yönetici and yücelim (the English says only "more honors"; the terms are named) |
| Mercury in Sagittarius | zarar |
| Mercury in Pisces | zarar and düşüş |
| Mars in Aries, Scorpio | yöneticisi olduğu burçlar (domicile) |
| Mars in Taurus, Libra | zarar |
| Mars in Cancer | düşüş |
| Mars in Capricorn | yücelim |

Moon in Taurus, Scorpio and Capricorn, and Mercury in Virgo, name a standing
the English only implies ("best seat", "steepest ground", "directly opposite
Cancer", "more honors"). That is naming, not a new claim.

`glossary.json` (`additionalTerms.detriment`) gives the adjective `zararlı`.
This batch follows the owner's brief instead: the noun `zarar` and the verb
form `zarardadır`, which reads better in a sentence ("Mars Terazi'de
zarardadır"). The glossary entry should be reconciled at the next catalog
review.

## Numbers and claims that changed from the English

**Moon sign changes.** The English says "every two and a half days". The Moon
spends about 2,3 days (27,3 days over 12 signs) in a sign, so all 12 Moon pages
say "yaklaşık 2,3 günde bir burç değiştirir". The English pages also state four
different shares for the same fact (two birthdays in five, a third, two in three,
just over half). At 2,3 days a calendar day contains a sign change about 44
percent of the time, so every Turkish page now says one of two things:

- where the English gave the share of birthdays on a switch day, where the hour
  decides: "doğum günlerinin yarıya yakını" (close to half);
- where the English said the date alone settles the Moon sign: "yarıdan biraz
  fazlası" (a bit more than half).

Openers like "Usually the date is enough" became "Her zaman gerekmez" or "Bazen
gerekir" so they do not contradict the figure. This is claim wording and needs
Dias's yes before release. The English pages still carry 2,5 days and the
mixed shares; they are not changed here.

**Mercury retrograde.** The English says "three times a year". All 12 Mercury
pages say "yılda üç ya da dört kez" (or dönem, pencere). Virgo keeps "üç hafta"
for the length of one window, as the English does. This differs from the English
and needs Dias's yes with the Moon figure.

**Small softening.** Sun in Libra: the English says day and night are "exactly
level" at the equinox; the Turkish says "hemen hemen eşit" (nearly equal), which
is the true statement.

**Conversions.** Mars in Taurus: "five more pounds a month" (barbell weight)
became "ayda iki kilo daha" (about 2,3 kg, rounded). Mars in Capricorn and the
others keep the English's other figures (seconds, minutes, years, percentages)
unchanged, with the percent sign before the number.

**Sun dates.** All twelve Sun-sign date ranges match the English day for day,
written "yaklaşık 21 Mart ile 19 Nisan arası" and so on.

## Rewrites forced by the banned or watch-list words

The glossary's banned patterns catch everyday English words that appear in the
sources. Each was rephrased, not dropped:

| English | Turkish used | Where |
|---|---|---|
| therapy, therapists | psikologluk, psikologlar | Sun in Scorpio, Mercury in Scorpio |
| medicine (field) | hekimlik | Sun in Virgo |
| health (house theme) | bedenin bakımı | Sun in Virgo |
| diet, diagnostic | besin, bir gösterge | Sun in Gemini |
| misdiagnosed | yanlış okunur | Sun in Sagittarius |
| stakes | söz konusu olan şey, riskler | Sun in Libra and Scorpio, Mars in Taurus |
| medicine, treatment | çare | Moon in Aries and Virgo |
| refilled prescription | bitmeden tamamlanan eksik | Moon in Virgo |
| deleted as therapy | içini dökmek için yazılmış bir mektup gibi silinir | Mars in Pisces |
| funds the house | eve bakmak için tutulan ikinci iş | Mars in Cancer |
| forensic | didik didik hazırlanmış, kanıtlı | Mars in Virgo and Aries |
| free infrastructure | karşılıksız altyapı | Sun in Pisces |
| irreversibly | geri dönülmez | Sun in Taurus |
| six angles | altı farklı yön | Moon in Gemini (açı means aspect) |

A reviewer who wants "terapi" or "ilaç" back on a quiet, non advice page would
have to loosen the scanner first; this batch does not.

## English source problems (not changed here)

- The 2,5 day figure and the four different birthday shares on the Moon pages
  (above).
- "Three times a year" for Mercury retrograde, which the sky does three or four
  times.
- Sun in Libra: day and night "exactly level" at the equinox.
- Mars in Gemini: "a third of the arguments are hypotheses" is an invented
  figure with no source. Kept as "üçte biri".
- Sun in Capricorn ("reliably the funniest people in the room"), Moon in
  Capricorn ("famously better at fifty than at fifteen", kept as "söylenir"),
  Mars in Virgo ("working astrologers rate it highly") and Mars in Leo ("fixed
  fire is one of the sturdier engines") state opinions about signs as facts.
- Several solstice and equinox sentences (Aries, Cancer, Capricorn, Libra)
  describe the northern hemisphere only. Kept as the English has them; Cancer
  and Capricorn already say "kuzeyde".

## Links

- Every internal link is prefixed `/tr/`: the planet page in "Nasıl ortaya
  çıkar" (`/tr/learn/planets/{sun,moon,mercury,mars}/`, one per file), the sign
  guide (`/tr/{sign}/`), `/tr/birth-chart/`, `/tr/moon-sign/`,
  `/tr/mercury-retrograde/` and `/tr/compatibility/`, where the English has them.
- The English glossary links (`/learn/glossary/#sun` and the others) are
  dropped. There is no Turkish glossary and the English one is not a Turkish
  page. The Italian batch did the same.
- No `/tr/` route exists, so these are dead links until Turkish is released.
  Nothing links to the drafts, so no reader meets one.
- No link carries a birth date, time, place or name. No token, market or crypto
  link or word.

## Questions for a native Turkish reader

1. (Settled for this batch.) "yerleşim" for "placement" throughout, not "konum".
   Kept by decision of 2026-12-14 as the standard word for the language.
2. Person nouns: "Koç Güneşi", "Boğa Ay'ı", "Akrep Güneşi" (Sun and Moon pages)
   versus "Koç burcundaki Güneş". Both appear; which should be the house form?
3. Title pattern "Güneş Koç burcunda: ..." (the `burcunda` form in every title,
   as the glossary asks for ambiguous names). Prose uses the apostrophe form
   (Koç'ta). Check İkizler'de against İkizler burcunda.
4. Link text with a case suffix inside it ("[Kova burcunda]", "[Akrep
   burcunu]"): natural or awkward?
5. Idiom swaps: Mercury in Leo "simitçi" for the taco place, Mercury in Pisces
   "Karadeniz'de bir hafta kalsa eve oranın şivesiyle döner", Moon in Cancer
   "iyisiyle de, zaman zaman fazla sulu haliyle de". Charming or off key?
6. (Settled in the revision below.) Mercury in Capricorn title "yönetici özeti"
   collided with `yönetici` as the ruling planet; it is now "kısa ve öz".
7. Sun in Libra "su terazisi" (spirit level) as an echo of the sign name; Moon
   in Libra and Mars in Libra play on the same word.
8. Mars: "dürtü" for drive, "yan yan" for the Cancer crab walk, weekday
   capitalisation ("Salı", but one lowercase "perşembe" in Sagittarius), and
   the closing link text "[haritaları karşılaştır]" (a verb) in place of "uyum".
9. Several sentences read stiffer than a Turkish astrology editor would write
   (the Sun in Libra paragraph beginning "Gözlemciler bunu uyumlu diye dosyalar"
   is one). A native pass should loosen them; the facts do not need to move.

## Files

Columns: Turkish title, title length, description length, body words
(Turkish / English). Turkish runs 80 to 85 percent of the English word count,
which is normal for an agglutinative language.

| File | Title | T | D | Words |
|---|---|---|---|---|
| `sun-in-aries.mdx` | Güneş Koç burcunda: ateşleyen kimlik | 36 | 149 | 387 / 468 |
| `sun-in-taurus.mdx` | Güneş Boğa burcunda: sağlam duran çekirdek | 42 | 143 | 334 / 412 |
| `sun-in-gemini.mdx` | Güneş İkizler burcunda: sorulardan kurulu benlik | 48 | 150 | 377 / 453 |
| `sun-in-cancer.mdx` | Güneş Yengeç burcunda: çekirdekteki bakım veren | 47 | 145 | 370 / 451 |
| `sun-in-leo.mdx` | Güneş Aslan burcunda: görülmek için kurulmuş | 44 | 154 | 321 / 417 |
| `sun-in-virgo.mdx` | Güneş Başak burcunda: yararlılık yoluyla kimlik | 47 | 136 | 336 / 405 |
| `sun-in-libra.mdx` | Güneş Terazi burcunda: dengeleyen benlik | 40 | 155 | 360 / 447 |
| `sun-in-scorpio.mdx` | Güneş Akrep burcunda: gizli motor | 33 | 138 | 353 / 451 |
| `sun-in-sagittarius.mdx` | Güneş Yay burcunda: ufka doğrultulmuş | 37 | 152 | 332 / 409 |
| `sun-in-capricorn.mdx` | Güneş Oğlak burcunda: kimlik olarak uzun oyun | 45 | 149 | 364 / 456 |
| `sun-in-aquarius.mdx` | Güneş Kova burcunda: yörüngeden bakan kimlik | 44 | 151 | 329 / 425 |
| `sun-in-pisces.mdx` | Güneş Balık burcunda: geçirgen benlik | 37 | 152 | 343 / 405 |
| `moon-in-aries.mdx` | Ay Koç burcunda: tam hızda akan duygular | 40 | 132 | 399 / 493 |
| `moon-in-taurus.mdx` | Ay Boğa burcunda: ilk dili konfor olan duygular | 47 | 135 | 391 / 498 |
| `moon-in-gemini.mdx` | Ay İkizler burcunda: kelimelere ihtiyaç duyan duygular | 54 | 142 | 377 / 478 |
| `moon-in-cancer.mdx` | Ay Yengeç burcunda: Ay kendi evinde | 35 | 134 | 379 / 464 |
| `moon-in-leo.mdx` | Ay Aslan burcunda: tanık isteyen sıcaklık | 41 | 143 | 362 / 461 |
| `moon-in-virgo.mdx` | Ay Başak burcunda: şefkat, düzenli ilgiyle gelir | 48 | 152 | 375 / 464 |
| `moon-in-libra.mdx` | Ay Terazi burcunda: bedenin ihtiyacı olarak huzur | 49 | 141 | 377 / 458 |
| `moon-in-scorpio.mdx` | Ay Akrep burcunda: durgun yüzey, tam derinlik | 45 | 137 | 417 / 515 |
| `moon-in-sagittarius.mdx` | Ay Yay burcunda: koşacak yer isteyen duygular | 45 | 151 | 374 / 462 |
| `moon-in-capricorn.mdx` | Ay Oğlak burcunda: işi bilmek rahatlatır | 40 | 127 | 377 / 486 |
| `moon-in-aquarius.mdx` | Ay Kova burcunda: bir adım geriden hissetmek | 44 | 138 | 360 / 475 |
| `moon-in-pisces.mdx` | Ay Balık burcunda: geçirgen kalp | 32 | 150 | 356 / 468 |
| `mercury-in-aries.mdx` | Merkür Koç burcunda: önce davranan zihin | 40 | 145 | 379 / 455 |
| `mercury-in-taurus.mdx` | Merkür Boğa burcunda: acele etmeyen zihin | 41 | 146 | 393 / 457 |
| `mercury-in-gemini.mdx` | Merkür İkizler burcunda: kendi sahasındaki zihin | 48 | 146 | 390 / 458 |
| `mercury-in-cancer.mdx` | Merkür Yengeç burcunda: anılarla düşünmek | 41 | 151 | 276 / 356 |
| `mercury-in-leo.mdx` | Merkür Aslan burcunda: hikâye anlatıcının zihni | 47 | 149 | 310 / 367 |
| `mercury-in-virgo.mdx` | Merkür Başak burcunda: ana dil olarak kesinlik | 46 | 136 | 311 / 374 |
| `mercury-in-libra.mdx` | Merkür Terazi burcunda: iki tarafı da duyan zihin | 49 | 152 | 301 / 362 |
| `mercury-in-scorpio.mdx` | Merkür Akrep burcunda: su çizgisinin altındaki zihin | 52 | 142 | 294 / 340 |
| `mercury-in-sagittarius.mdx` | Merkür Yay burcunda: geniş fırça darbeleriyle gerçek | 52 | 152 | 290 / 362 |
| `mercury-in-capricorn.mdx` | Merkür Oğlak burcunda: yönetici özeti | 37 | 153 | 302 / 358 |
| `mercury-in-aquarius.mdx` | Merkür Kova burcunda: yörüngeden bakış | 38 | 148 | 283 / 348 |
| `mercury-in-pisces.mdx` | Merkür Balık burcunda: hava durumu gibi düşünmek | 48 | 143 | 297 / 379 |
| `mars-in-aries.mdx` | Mars Koç burcunda: zodyağın en hızlı başlangıcı | 47 | 139 | 362 / 453 |
| `mars-in-taurus.mdx` | Mars Boğa burcunda: sonunu getiren yavaş yanış | 46 | 152 | 398 / 453 |
| `mars-in-gemini.mdx` | Mars İkizler burcunda: sesli düşünen dürtü | 42 | 141 | 364 / 457 |
| `mars-in-cancer.mdx` | Mars Yengeç burcunda: yan yan gelen öfke | 40 | 146 | 371 / 438 |
| `mars-in-leo.mdx` | Mars Aslan burcunda: izleyicisi olan dürtü | 42 | 153 | 333 / 411 |
| `mars-in-virgo.mdx` | Mars Başak burcunda: bilenmiş dürtü | 35 | 146 | 368 / 436 |
| `mars-in-libra.mdx` | Mars Terazi burcunda: dosya hazırlayan öfke | 43 | 141 | 391 / 481 |
| `mars-in-scorpio.mdx` | Mars Akrep burcunda: su hattının altındaki motor | 48 | 149 | 358 / 431 |
| `mars-in-sagittarius.mdx` | Mars Yay burcunda: ufka nişan almış dürtü | 41 | 147 | 367 / 435 |
| `mars-in-capricorn.mdx` | Mars Oğlak burcunda: takvime bağlı hırs | 39 | 149 | 362 / 421 |
| `mars-in-aquarius.mdx` | Mars Kova burcunda: emir almayan dürtü | 38 | 150 | 367 / 474 |
| `mars-in-pisces.mdx` | Mars Balık burcunda: dalga dalga gelen dürtü | 44 | 152 | 395 / 490 |

## Revision after the independent review, 2026-12-14

The independent review of the first head (87a088e5) returned NEEDS FIXES. All
three blocking sections and the non-blocking polish are fixed in the next
commit. No claim, figure or structure changed; this is a line edit.

**Meaning reversals (7).**

| File | Was | Now |
|---|---|---|
| `mars-in-capricorn` | "son tarihi geçen" (missed the deadline), rest garbled | "işi son tarihten önce teslim eden", and the founder's overnight success has "dokuz yıllık bir tablo" behind it |
| `sun-in-sagittarius` | "yok eder" (destroys) | "çekip gider" (then gone) |
| `mercury-in-capricorn` | "Yalnızca yeni duygular değil, yeni olgular ister" | "Yeni duygular değil, yeni olgular ister" |
| `moon-in-sagittarius` | "büyütür" (exaggerates) | "Onlara daha geniş bir çerçeveden bakar" (widens the frame) |
| `mercury-in-leo` | "üretir" (fabricates) | "sahneler" (stages) |
| `mercury-in-pisces` | "çözer" (solves) | "eritir" (dissolves) |
| `mars-in-aquarius` | "bu battı" (this failed) | "bu canımı yaktı" (that stung) |

**Grammar.** `kasteder`, `on bininci`, `yurt dışında`, `hak edilene` (now "emek
verilmiş olana", with "karşılıksız gelen" for the unearned), `hepsini`; Sun in
Capricorn "gecesiyle", "kırk yaşında" and "on dört yaşında", and "sormadan çok
önceden beri"; `doğrudanlaşır` became "çabuk açık sözlü olur"; the person
switches in Sun in Gemini (line 10) and Sun in Pisces (lines 10 and 26) now
stay in the third person inside each sentence. Mars in Capricorn also lost the
calque "eyleme dönük madde" ("yapılacaklar listesine çevrilemeyen duygular").

**Words that embarrassed or collided.** Moon in Cancer "fazla sulu" (cheeky)
became "fazla gözü yaşlı". "İşte," read as the particle in Mercury in Aries,
Gemini and Cancer and in the Virgo heading; all four are "İş yerinde". Mercury
in Capricorn title: "kısa ve öz".

**Calques smoothed.** "sıfıra döndürülmüş mutfak" (Moon in Virgo), "Dürüstçe
ölçeklenmiştir" (Moon in Leo), "silahsızlandırıcıdır" (Mercury in Cancer),
"makbuzlarla" (Mercury in Scorpio, now "kanıtıyla"), "anlar çözünürlüğünde"
(Sun in Scorpio), "dedikodu davanın altındadır" and "sabit burcun küçük yazısı"
(Mars in Aquarius, both paragraphs rewritten), "baraj bırakır" (Mars in
Pisces), "özelde" (Mars in Leo, now "kimse görmeden"), "raliler" (Mars in
Gemini), "teslimat" (Mars in Sagittarius and Mercury in Aries). Mercury in
Aquarius, the "learns" answer, was rewritten in full.

**Consistency.**

- Moon pages: the share of birthdays where the hour decides is "yarıya
  yakını" everywhere, so Moon in Taurus no longer holds "yarıdan biraz
  fazlası" and "yaklaşık yarısı" in one answer. The share where the date alone
  settles it stays "yarıdan biraz fazlası".
- Weekdays are lowercase and take no apostrophe ("salıyı", "cumaya",
  "pazartesi günü").
- One form of the state noun, "hâl" with a circumflex ("hâli", "hâlinde"), and
  "resmî" and "gayriresmî", as TDK has them. "hikâye" and "şikâyet" already did.
- "yerleşim" stays as the word for placement across this batch.

The gates were run again after the revision; see the pull request for the
results.

## Ideas for Dias (not built)

1. A "which house is it in" line on every placement page. The 48 closing
   paragraphs all send the reader to a full birth chart to find the house. A
   house-only result (Sun, Moon, Mercury or Mars by house, from the birth
   details, calculated in the browser) on the existing birth chart page would
   turn that closing line into a one tap answer. It needs a house-only view on
   `/birth-chart/`.
2. A "which Mercury do I have" pointer. Mercury is never more than about 28
   degrees from the Sun, so each Mercury page can say which Sun signs it can
   belong to (the FAQs already do in prose). A one line, shared component per
   page, one string per language.

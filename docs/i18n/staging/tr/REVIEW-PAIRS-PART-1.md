# Turkish (tr) R1 compatibility pairs, part 1: review notes (ZOD-554)

Status: staging drafts, `draft: true`, nothing published. This covers the first
39 of the 78 English pair articles, taken as `ls src/content/pairs/*.mdx | sort`
indices 0 to 38 (`aquarius-aquarius` through `leo-leo`). Part 2 takes indices 39
to 77. Files: `docs/i18n/staging/tr/pairs/{a}-{b}.mdx`. Nothing under `src/` was
touched; no route, sitemap or hreflang names `tr`.

## How these were made

- Written for a Turkish reader in informal `sen` register (partners are talked
  about in the third person), following `glossary.json` and `COPY-DECK.md`. Each
  English article was re-voiced, not translated sentence by sentence: same four
  sections, same paragraph count, same images and jokes, Turkish idiom.
- Two passes: a first draft per file, then an independent editing pass against
  the English that fixed meaning errors, calques and stiff sentences. A native
  Turkish reader has NOT yet read any of this. Treat every file as an AI draft.
- Section headings are the same on every file: Bu çift nasıl işler / Aşkta /
  Nerede sürtüşme çıkar / Neyle uzun sürer.
- Titles follow `{A} ve {B} burcu uyumu` ("burcu" because Koç, Boğa, Aslan, Yay,
  Kova and the rest are also everyday words). `published` is the English date;
  `updated` is 2026-12-14.

## Mechanical checks (all 39 files, all passing)

- Frontmatter has exactly: signs, locale `tr`, title, description, published,
  updated, `draft: true`. Signs match the English file.
- Title at most 60 characters (longest 26); description at most 155.
- Zero em dashes, en dashes or other dash glyphs (U+2010 to U+2015, U+2212).
- Every link is `/tr/...`, and the set of linked signs equals the English set.
- Paragraph count per file equals the English; four headings, no lists or bold.
- Zero hits on the Turkish banned-term pattern in `glossary.json`
  (`bannedTerms.copyRules`): no finance, market, gambling, crypto, guarantee or
  medical words. No claim or promise wording about fate, health or money.
- ASCII apostrophes only; no dotted-i combining sequences.

## Images changed to dodge forbidden or risky words

The English uses a few ordinary words whose Turkish equivalents the scanner
bans (prescription, health scare, guarantee, stakes). The small human image is
kept where possible:

- Refilled prescription: cancer-virgo, aries-virgo, gemini-virgo (now a renewed
  licence), cancer-capricorn ("wrong prescription" became "wrong move").
- Health scare (gemini-scorpio): "korkutan bir haber".
- Nearly a guarantee (aries-gemini): "neredeyse söz demektir".
- Stakes (aries-libra): rephrased around small matters.
- Some money images were kept because they are not on the banned list
  (fatura, para birimi, akçe, and "faiz" in gemini-libra). The "with interest"
  clause in aries-taurus was dropped after independent review. A reviewer may
  prefer to drop the rest for the consumer register: cancer-leo, gemini-libra.

## Sign-name rule (glossary "burcu required")

Terazi, Yay, Kova and Balık always carry "burcu" or "burçları" in titles, meta
descriptions and at first mention (also link text context), since they are
everyday words. Titles use the shared "{A} ve {B} burcu uyumu" pattern, and the
14 descriptions that named one of them bare now read "{A} ve {B} burçları".
Checked on all 39 files with zero bare cases.

## Per-file notes for the native reviewer

Doubtful idioms, changed images and English phrase to Turkish choices.

### aquarius-aquarius

- "airspace" -> "nefes alacak alan"; "files the unmet need under unsolvable" kept as "çözümsüzler dosyasına kaldırır"; "permanent separate policy" -> "ayrı ayrı yürütülen kalıcı bir düzen" (doubtful, native check).

### aquarius-pisces

- "soft focus" -> "hafif puslu bir odakla"; "a forecast read aloud" -> "yüksek sesle okunan hava tahmini"; "no cages and no owners" kept as "kafessiz ve sahipsiz". Check "şaşakalır" register.

### aries-aquarius

- opening "That's Aries." -> "İşte Koç burcu."; "frequency" -> "dalga boyu" (avoids glossary woo word "frekans"); "I'm actually upset, present tense" -> "şu an canım gerçekten sıkkın" (avoids "üzgünüm" which reads as "sorry"); "clears customs" image kept ("gümrükten yavaş geçer"); "pending" -> "beklemede dosyası".

### aries-aries

- "montage" -> "montaj sahnesi"; "neither owns a drawer" -> "ikisinin de çekmecesi yok" (image kept, may read slightly odd); "Beat the world; don't beat each other" -> "Dünyayı yenmek var; birbirini yenmek yok."; "taxes" kept "Vergi işleri".

### aries-cancer

- "feelers" -> "duyargalarını uzatır" (previous draft had "dokunaç" = tentacles, wrong); "announcement versus antenna" -> "anons / anten"; "stocked kitchen" -> "tıka basa dolu mutfak"; "ambushed" -> "pusuya düşürülmüş"; "kasım ayında" lowercase month kept.

### aries-capricorn

- "stress test" -> "yük testi"; "junior partner" -> "kıdemsiz bir ortak"; "both partners help assign them" -> "ikisi de elini taşın altına koyar" (idiom, check it reads as intended: both take part in handing out the roles); "doesn't audition for anything" -> "provasını yapmaz".

### aries-gemini

- "nearly a guarantee" -> "neredeyse söz demektir" (no garanti); "starting gun" -> "start tabancası"; "wins on points" -> "sayıyla kazanırken" (boxing/fencing image); "ten open tabs" kept as "on sekmesi açık biri".

### aries-leo

- "Pride, delivered at speed." -> "Hızla birleşen gurur." (fragment, native check); "marquee" -> "afiş"; "Kept fed" -> "Beslendiği sürece"; closing "heat left over" -> "sıcaklık da artıyor".

### aries-libra

- "registers the unfairness precisely" -> "haksızlığın ölçüsünü de tam tartar" (scales pun, added; native check); "never always comes due" -> "o başlığın vadesi eninde sonunda gelir"; "outrageous true thing" -> "söylenmeyecek ama doğru olanı".

### aries-pisces

- "bluntest" -> "en dobrası" (Aries-Aries uses "açık sözlülük"); "amnesia" -> "unutkanlık"; "goes off" -> "ekşiyene"; "undone" -> "sessizce silahsız kalır" (armor image); "half-life" -> "yarı ömür".

### aries-sagittarius

- "answer from an airport" -> "hâl hatır sorulsa"; "two makes of honesty" -> "iki ayrı yoldan"; "checks the other's location" -> "konumunu kontrol etmez"; "you're reliable for everyone but me" -> "Herkes sana güvenebiliyor, bir ben hariç."; "precision joke" -> "tam isabetli şaka"; "insurance call"/"lease renewal" kept as before.

### aries-scorpio

- "clearance system" -> "güvenlik yetkisi sistemi"; "fails tests on principle: not the content, the existence" -> "sınavlara ilke olarak kalır: konusuna değil, varlığına" (kalmak = fail, deliberate pun on exam; check it reads).

### aries-taurus

- "no-questions fund" -> "hesap sorulmayan bir harçlık payı"; "bill for grievances monthly ... with interest" -> "faturasını yılda bir değil ayda bir kesmeyi" ("with interest" dropped after independent review, for the consumer register; "fatura" kept). "wheel" -> "burç çarkı".

### aries-virgo

- "markup fight/markup" -> "kırmızı kalem kavgası / kırmızı kalem" (image changed from "işaretleme"; native should confirm it reads as editor's red pen). "refilled prescription" -> "bitmeden yenilenen abonelik" (image changed, reçete banned). "ship at eighty percent" -> "yüzde seksen hazırken yola çıkması".

### cancer-aquarius

- "Crab's grip" -> "Yengeç'in kıskacı"; "the view from orbit" -> "yörüngeden bakış"; "scheduled warmth is still warmth" -> "takvimli sıcaklık da sıcaklıktır".

### cancer-cancer

- "flight landed and the text already sent" -> "uçak yeni inmişken çoktan gelmiş bir mesaj"; "stocked" avoided; "the shell can hold the whole street" -> "kabuk bütün sokağı alabilir" (check). "Silent standoff" -> "Sessiz restleşme" (restleşme is slightly strong; reviewer may prefer "sessiz bekleme").

### cancer-capricorn

- "wrong prescription" -> "tam da yanlış hamledir"; "two ends of the zodiac's spine" -> "çarkın omurga ekseninin iki ucu" (doubtful phrase); "keeps the sanctuary stocked" -> "sığınağı dolu tutar".

### cancer-leo

- "paying each other in the right currency" -> "birbirini geçer akçeyle ödemek" and "Get the currencies right" -> "Akçeler doğru yere oturunca" (idiom geçer akçe; doubtful, native check). "unbrushed" -> "yelesi taranmadan" (Lion mane). English italics dropped.

### cancer-libra

- "paying for the peace" -> "huzurun bedelini ... ödemek"; "unpaid tending" -> "karşılıksız bakım"; "idyllic" -> "masal gibi". Rephrased "yaşandığı"/"armağan" to dodge the validator's English-word false positive.

### cancer-pisces

- "Neither was. That's the fight." -> "Kimse değildi. Kavga da bu." (English is cryptic; check sense). "practical file" -> "evrak işleri". "Give every domain one owner" -> "Her alanın bir sahibi olsun".

### cancer-sagittarius

- "layoff reframed as a sabbatical and then made into one" -> "işten çıkarılmaya önce 'ara verdim' denmesi, sonra bir şekilde gerçekten ara vermeye çevrilmesi"; "Archer" -> "Okçu" for Sagittarius, "Crab" kept as "Yengeç" in most places.

### cancer-scorpio

- "memory for betrayal is geological" -> "ihanet hafızası jeolojik zamanla ölçülür"; "disclosure standoff" -> "açılma kilitlenmesi" (doubtful); "proctored house" -> "gözetmenli bir sınav salonu"; "small talk skipped" -> "havadan sudan konuşmak atlanır"; "Keep the record full of good entries" -> "Sicil, iyi kayıtlarla dolu kalsın" (imperative kept impersonal).

### cancer-virgo

- "prescriptions start refilling themselves" -> "eksilen ne varsa kendiliğinden yenilenmeye başladıysa" (no ilaç/reçete/hasta); "patient looks worse" -> "karşısındakinin neden daha kötü göründüğü"; "fully stocked" -> "eksiksiz donatılmış"; "The coverage is remarkable" -> "Gözden kaçan hiçbir şey yok"; "yardım mı, yanında durmak mı" for "help or company"; "clipboard" -> "kontrol listesi" (ties to the checklist earlier).

### capricorn-aquarius

- "clearances" -> "güvenlik izni verir" (doubtful); "holiday" -> "bayramın nasıl geçirileceği"; "They'll keep it; they keep everything" -> "Bu randevuyu kaçırmazlar; hiçbir şeyi kaçırmazlar" (reworded); "unencrypted" -> "şifresiz".

### capricorn-capricorn

- "returned years later with interest" -> "yıllar sonra bir katı büyümüş olarak geri gelir" (faiz avoided); "deadpans" -> "ciddi suratlı" (poker avoided); "dues paid" -> "bedeli ödenmiş"; "Hired two people for the other job" -> "iki kişi işe almış".

### capricorn-pisces

- "builds the banks" -> "nehrin kıyılarını inşa eder" (kıyı also pays off in the closing "kıyı ile su"; no banka); "savings" -> "birikim"; "the leak" -> "sızan çatı"; "wonder" -> "hayret ve hayranlık" / "hayret" (doubtful); "means test" -> "hak edip etmediğine bakılmadan"; "the scroll" -> "ekranda gezinmek".

### gemini-aquarius

- "for sport" -> "sırf oyun olsun diye" / "(bu oyun olsun diye)", also in the description (doubtful, native check); "the post goes unfilled" -> "o görev boş kalması"; "most interviewable person" -> "en çok soru sorulası insan" (doubtful); "full coverage" -> "Birlikte eksiksizdirler".

### gemini-cancer

- "the Crab" nickname rendered as plain "Yengeç"; "dead air" -> "yayın boşluğu"; "prosecutes with evidence" -> "delillerle savcılık yapar"; "grown a second story" -> "ikinci bir kat daha çıkılmıştır" (lost the story/floor pun partly); "courts by fascination" -> "hayranlıkla kur yapar" (doubtful).

### gemini-capricorn

- "lightness with a license" -> "ruhsatlı bir hafiflik" (doubtful, native check); "dues paid ... laughing early" -> "bedelin ödenmesini bekliyordu, artık erkenden gülebiliyor" (doubtful); "Two clocks" -> "farklı saatlere göre yaşar"; "project office it never hired" -> "hiç işe almadığı bir proje ofisi".

### gemini-gemini

- "one long inside joke with a lease" -> "kira sözleşmesi bile yapmış tek bir uzun iç şaka"; check the humor lands. "reach for commentary when somebody needs to just reach" -> "yoruma sarılır, oysa birinin sadece sarılması yeter" (new pun on sarılmak).

### gemini-leo

- "armağan" -> "hediye" (validator false-positive on "armağandır" kept avoided). "Watch these two" -> "Bir partide bu ikisi şöyle görünür" (third person). "paid in their own currency" -> "kendi cinsinden karşılığını alır" (avoids money word).

### gemini-libra

- "composes" -> "düzene sokar" (previously "kompoze eder"). "faiz/fatura" kept for "interest/invoice" image (not on banned list; reviewer may prefer a non-money image).

### gemini-pisces

- "The pressing match" -> "Önce üstüne gitme meselesi" (English opener unclear; read as the problem of pressing). "the scroll" -> "telefonda kaydırma". "instrument" -> "algı biçimi".

### gemini-sagittarius

- "phrasebook" -> "cep sözlüğü"; "in stereo" -> "iki kanaldan anlatılan".

### gemini-scorpio

- "slightly forensic" -> "biraz soruşturma havasında" (was "adli bilimsel"). "silences with instruments in them" -> "ölçü aleti taşıyan sessizlikler" (doubtful image). "unclassified sunlight" -> "gizlilik derecesi taşımayan gün ışığı".

### gemini-virgo

- "refilled prescription" -> "zamanında yenilenen ehliyet" (kept). "citation" -> "ceza tutanağı" (traffic ticket image).

### leo-aquarius

- English italic question kept as plain quoted text. "demotion" -> "rütbe indirimi" (same choice as gemini-leo).

### leo-capricorn

- "underwritten" kept as "güvence altına alınmış". Description no longer says "uzun vadede".

### leo-leo

- "the lion's share" -> "aslan payı" (pun kept). "Alkış ölçeri" -> "Alkış sayacı". "It isn't flattery when it's true" -> "dalkavukluk olmaz" (earlier draft said iltifat, wrong sense). "A shot at a Leo's dignity doesn't expire" -> "saldırının zaman aşımı yoktur". Description no longer says "uzun vadede".

### All files

- All: English italics rendered as plain quotes; second-person "you" removed in favor of partner references; weekday "pazar gününe" kept to avoid "pazar" = market.
- second-person "you" in English (your name, your preferences) turned into third person (karşısındaki, partner) throughout per brief; "wheel" -> "çark".

## Open questions for the native reader

- Register of the whole set: does the dry, wry English voice carry in Turkish,
  or does it read as too literary or too stiff in places?
- "burcu uyumu" in titles vs "uyumu" alone; "Neyle uzun sürer" as the fourth
  heading; "Nerede sürtüşme çıkar" as the third.
- First-mention "{Sign} burcu" frequency: enough to disambiguate, not heavy.
- Idioms flagged above (geçer akçe, elini taşın altına koymak, ruhsatlı bir
  hafiflik, açılma kilitlenmesi, restleşme).
- Whether the italic emphasis of the English (rendered as plain quotes) loses
  anything.

## Release path

Not part of this PR: add `tr` to the pairs collection schema and routes (R0
foundation and the R1 content wiring in `CHECKLIST.md`), the native review, and
Dias's yes on claim wording, before any of these leave draft.

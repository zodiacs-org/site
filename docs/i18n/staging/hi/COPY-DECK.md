# Hindi copy deck (staging)

Locale `hi`, path prefix `/hi`, hreflang `hi`, Intl `hi-IN`, LTR, Devanagari script.

Status: staging only. Nothing in this folder is published or wired into the site.
The catalog, the glossary, this deck and the 51 articles are an AI draft with
mechanical verification (2026-12-15, ZOD-574). No native speaker has read them
yet; that review comes before any page is built (`CHECKLIST.md`).

Files in this folder:

| File | What it holds |
| --- | --- |
| `catalog.json` | All 453 interface strings of `src/lib/i18n/ui/en.ts`, in the same order, `{ "en", "hi" }` each |
| `glossary.json` | Every astrology term, the tropical and sidereal rule, the English seam, navigation proposals and the banned-word patterns with their tests |
| `COPY-DECK.md` | This file: how Hindi copy is written |
| `FONT-PLAN.md` | How Devanagari is drawn with self-hosted fonts and no external host |
| `CHECKLIST.md` | What is done, what waits for a native reviewer and what waits for Dias |
| `guides/` | The 12 sign guides, `aries.mdx` to `pisces.mdx` |
| `rising/` | The 12 rising sign (लग्न) profiles |
| `learn/` | 27 Learn articles: 10 planets, 12 houses, 5 aspects |
| `REVIEW-HI-STAGING.md` | The self-audit of this pack |

## Rules carried over from every locale

- Written natively in हिन्दी, never translated sentence by sentence.
- No em or en dashes. Use commas, colons, full stops (here the danda "।") or parentheses. Ranges are written "21 मार्च से 19 अप्रैल तक".
- No token, market or crypto words on consumer pages. The boundary scanner needs this language's terms added before the first page (section 10 and `glossary.json`).
- No promises about fate, health, money or relationships. No betting, investment or medical advice, no guarantees.
- `{token}` placeholders stay byte-exact, and "Zodiacs.org" and "Astrofolio" are never translated or transliterated.
- Forecasts carry the reading confidence label in this language (section 5).
- Numerology and tarot are separate traditions, not astrology, and say so: "अंक ज्योतिष एक अलग परंपरा है, ज्योतिष नहीं।"

## Decisions for this language

- **Register:** respectful आप everywhere, never तुम or तू in the site's own voice. Section 1.
- **Zodiac:** Zodiacs.org's main pages use the tropical zodiac (सायन राशिचक्र). Most Hindi readers grew up with Vedic astrology, which uses the sidereal zodiac (निरयन राशिचक्र), so every page where a reader could expect the Vedic answer says which one it uses. Section 3 is the most important section of this deck.
- **Spelling:** standard modern Hindi as standardized by the Central Hindi Directorate (केंद्रीय हिंदी निदेशालय). Section 2.
- **Digits:** international (Latin) digits for every date, degree, time, count and percentage. Section 6.
- **Punctuation:** the danda "।" ends a sentence. Section 7.
- **Fonts:** not covered today. A self-hosted Devanagari pair, scoped with `unicode-range`, with no external font host. `FONT-PLAN.md`.
- **Keyword Planner:** language Hindi; location India. Read the volumes with section 3 in mind: much of the demand is for Vedic answers, and some of it is typed in English or in romanized Hindi (`rashifal`, `kundli`). Measure the Devanagari and the romanized form of each query (`docs/visibility/keywords/hi.csv`).

## 1. Register and voice

- आप throughout: आप, आपका, आपकी, आपके, आपको. Never mix in तुम on the same page. Quoted speech between two people in an example may use तुम when that is how they would talk (a Virgo guide's lovers), never the site speaking to the reader.
- Hindi verbs agree with the subject's gender in the habitual and the past (आप करते हैं / आप करती हैं; आप गए / आप गईं). The site does not know the reader's gender, so sentences about the reader are built in forms that carry none:
  - the polite imperative: सहेजें, देखें, जोड़ें, चुनें, भरें;
  - the subjunctive: आप चाहें तो, अगर समय पता हो;
  - dative subjects: आपको लगता है, आपको पसंद है, आपको दिखेगा;
  - possessives: आपकी कुंडली, आपका सूर्य, आपकी लग्न राशि;
  - the passive or impersonal: अधिकतम 40 कुंडलियाँ सहेजी जा सकती हैं; जन्म समय के बिना भी आगे बढ़ा जा सकता है;
  - the ergative past, which agrees with the object: जो जन्म विवरण आपने भरा.
  - Not: "आप सहेज सकते हैं", "मैं खुद देखूँगा", "आप पाना चाहते हैं". Each of these was rewritten in the catalog.
- Describing the people of a sign with a generic plural is fine (मेष राशि वाले लोग पहले कदम उठाते हैं): the verb agrees with लोग, not with the reader.
- Buttons use the polite imperative: "सहेजें", "लिंक कॉपी करें", "सदस्यता की पुष्टि करें", "अपनी मुफ़्त जन्म कुंडली पाएँ", "अपनी चंद्र राशि जानें".
- Loading states use the passive progressive with one ellipsis character and no space before it: "गणना हो रही है…", "जगहें खोजी जा रही हैं…", "सिंक हो रहा है…".
- Errors say what happened, then what to do: "स्थानों की सूची लोड नहीं हो सकी। अपना कनेक्शन जाँचें और फिर से कोशिश करें।" "कृपया" is used once, before the retry, as Hindi interfaces do.
- Plain, warm, calm and specific, the way `src/lib/interpretations.ts` sounds in English. State computed facts with degrees and times. No exclamation marks in chrome.
- Vocabulary is everyday Hindi, not Sanskritized officialese. Prefer मौका to अवसर in chrome, सवाल to प्रश्न, तारीख to दिनांक, इस्तेमाल to प्रयोग where the plain word reads naturally. Established technical words keep their Sanskrit form because readers know them from Indian astrology: लग्न, भाव, गोचर, वक्री, युति, दृष्टि, स्वराशि, उच्च, नीच.
- Never call a reading भविष्यवाणी (prophecy) or a forecast पक्का (certain). A chart reading is व्याख्या; a dated forecast is फलादेश; a Sun sign horoscope is राशिफल.
- Interface loanwords that Hindi apps already use are written in Devanagari as those apps write them: लिंक, ईमेल, ब्राउज़र, डिवाइस, पेज, फ़ाइल, कार्ड, मेनू, टूल, सिंक, साइन इन, कॉपी, डाउनलोड, स्क्रीनशॉट. Astrology words are never transliterated from English (no चार्ट, होरोस्कोप, राइज़िंग, रेट्रोग्रेड, ट्रांज़िट, हाउस, एस्पेक्ट, रीडिंग, सिनेस्ट्री); the `transliterationLeftover` pattern enforces this.
- Images are Indian, not translated. The article writers replaced coffee with चाय, a car on a highway with two trains on side by side tracks, party small talk with a relative at a wedding asking "आजकल क्या चल रहा है?", a long game with लंबी पारी, a dimmer with a fan regulator, sourdough starter with दही का जामन. Keep doing that: if the English image would sound foreign in a Delhi or Lucknow living room, find the Hindi one.
- Do not use a Hindi weekday name as a generic "any day": every weekday is named after a planet (मंगलवार is Mars's day, शनिवार Saturn's), so "an ordinary Tuesday" reads as astrology. Write "कोई आम दिन".
- Proper names that are also common words take राशि on first mention and whenever the bare name could mislead: सिंह is a surname and "lion", कन्या means "girl", तुला means "scales", कुंभ "pot", मीन "fish", धनु "bow". The sign guides use "सिंह राशि", "कन्या राशि", "तुला राशि" as subjects throughout.

## 2. Orthography, Unicode and the nukta rule

- Anusvara for a nasal before a consonant: संबंध, अंत, कुंभ, चंद्रमा, हिंदी (in running prose). The language's own name in navigation and metadata stays हिन्दी, as `candidates.mjs` registers it.
- Chandrabindu where the vowel sign stays at or below the headline (पाँच, आँख, जाएँ, बढ़ाएँ, हँसिया), anusvara where it rises above it (में, हैं, करें, नहीं).
- Nukta: kept on ज़ and फ़ in loanwords, where it changes the sound Hindi readers make (ज़रूरी, ज़िंदगी, मिज़ाज, फ़ाइल, फ़र्क, मुफ़्त, फ़रवरी as Intl prints it). Dropped on क़, ख़ and ग़ (खास, गलत, करीब, आखिरी, किस्मत), as most Hindi newspapers and the Directorate's simplified practice do. ड़ and ढ़ always carry their dot (पड़ना, बढ़ना): they are Hindi letters, not loan marks.
- `य` and `ए` endings: जाएँ, कीजिए, लिए (not जायें, कीजिये, लिये).
- Store all text in NFC. The precomposed nukta letters U+0958 to U+095F are Unicode composition exclusions, so NFC turns the precomposed za (U+095B) into ज plus nukta (U+091C U+093C) and ड़ (U+095C) into ड plus nukta (U+0921 U+093C). Every comparison, search index and regex must accept both spellings. The patterns in `glossary.json` do it with `(?:ज\u093C?|\u095B)`, that is ja, an optional nukta, or the precomposed za.
- Devanagari vowel signs are Unicode marks (`\p{M}`), not letters, so a word boundary written with `\b` or `\p{L}` alone breaks inside a word. Every Hindi pattern in this pack uses `(?<![\p{L}\p{M}\p{N}_])` before and `(?![\p{L}\p{M}\p{N}_])` after.
- Devanagari has no capital letters. Code that uppercases the first letter of a label (the navigation's "today") leaves Hindi unchanged, which is correct; nothing needs a Hindi casing branch.

## 3. Tropical and sidereal: which zodiac a page uses

This is the one point where a Hindi page can mislead a reader without saying anything false, so it is spelled out.

- **What the site does.** The guides, rising profiles, Learn articles, horoscopes, birth chart, compatibility, transits and Moon pages all use the tropical zodiac: सायन राशिचक्र, tied to the seasons. मेष begins at the March equinox.
- **What most Hindi readers know.** Vedic astrology (वैदिक ज्योतिष, often just called ज्योतिष) uses the sidereal zodiac: निरयन राशिचक्र, tied to the stars. Today it sits about 24° behind the tropical one. The difference is the अयनांश; the Indian government standard is Lahiri (चित्रपक्ष).
- **What changes for the reader.** Because of those 24°, many people's Vedic Sun sign is the sign before their Western one: someone born on 1 April has the Sun in सायन मेष and in निरयन मीन. The Moon sign and the लग्न can shift the same way. In Vedic usage, "आपकी राशि" usually means the Moon sign, not the Sun sign.
- **The worked example.** The Sun enters सायन मकर at the December solstice: in 2026 at 21 December 20:50 UTC, which is 22 December at 2:20 in the early morning, India Standard Time (`src/data/sun-ingresses.json`). मकर संक्रांति (14 or 15 January) is the Sun's entry into निरयन मकर. The Sun moves about 1° a day, so the 24° अयनांश shows up as roughly 24 days on the calendar.
- **The standard sentence** (for explainer pages; shorter forms below):
  "Zodiacs.org सायन राशिचक्र का उपयोग करता है, जो ऋतुओं से बँधा है। वैदिक ज्योतिष निरयन राशिचक्र का उपयोग करता है, जो तारों से बँधा है और आज लगभग 24° पीछे है। इसलिए आपकी राशि यहाँ आपकी वैदिक कुंडली से एक राशि आगे हो सकती है। दोनों पद्धतियाँ अपने-अपने ढंग से सुसंगत हैं; यह पेज सायन पद्धति से पढ़ता है।"
- **Where each page says it** (all 51 articles in this folder do):
  - Sign guides: the dates answer says the dates are सायन and that a Vedic chart, counted निरयन about 24° behind, often shows the sign before (for मेष: मीन).
  - Rising profiles: one sentence that a Vedic लग्न is counted निरयन, so it may be the previous sign, and that this page reads the सायन लग्न.
  - Learn articles: at most two added sentences, where they fit (a house's cusp sign, a planet's exaltation signs, the difference between a Western दृष्टि with an exact angle and orb and a Vedic दृष्टि counted by whole signs).
  - Interface strings need no note; the pages they sit on carry it.
- **What the site computes for sidereal.** One clearly labelled page, `/vedic-signs/` (English for now), gives the sidereal Sun, Moon and rising signs and the Moon's नक्षत्र and पद, Lahiri by default (`src/lib/vedic-signs/`). Hindi pages may point readers there with the English seam label (section 8). The site does not compute दशा, गुण मिलान, दोष, पंचांग or मुहूर्त, and copy never implies it does. `docs/i18n/NEW-LOCALE-RUNBOOK.md` still says the site computes no sidereal astrology; that sentence predates `/vedic-signs/` and should be updated when the runbook is next edited.
- **Never:** call one zodiac right and the other wrong; convert a tropical result to a sidereal one by hand in copy; use नाम राशि (the sign from the first syllable of a name) or the Moon sign राशिफल convention on Sun sign pages without saying which is which; borrow Vedic remedies, doshas or dasha language into tropical pages.
- **Vocabulary that is shared.** Exaltation and fall signs are the same in both systems (Sun उच्च in मेष, Moon in वृषभ, Mars in मकर, Mercury in कन्या, Jupiter in कर्क, Venus in मीन, Saturn in तुला), and पूर्ण राशि भाव (whole sign houses, the site's default) is also the usual Vedic house method. Where a term is shared, the page may say so; the positions are still counted सायन.

## 4. Signs, planets and the pieces code joins

| English | Sign | With राशि | In the sign | Element | Modality | Ruler | Tropical dates |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Aries | मेष | मेष राशि | मेष में | अग्नि | चर | मंगल | 21 मार्च से 19 अप्रैल तक |
| Taurus | वृषभ | वृषभ राशि | वृषभ में | पृथ्वी | स्थिर | शुक्र | 20 अप्रैल से 20 मई तक |
| Gemini | मिथुन | मिथुन राशि | मिथुन में | वायु | द्विस्वभाव | बुध | 21 मई से 20 जून तक |
| Cancer | कर्क | कर्क राशि | कर्क में | जल | चर | चंद्रमा | 21 जून से 22 जुलाई तक |
| Leo | सिंह | सिंह राशि | सिंह में | अग्नि | स्थिर | सूर्य | 23 जुलाई से 22 अगस्त तक |
| Virgo | कन्या | कन्या राशि | कन्या में | पृथ्वी | द्विस्वभाव | बुध | 23 अगस्त से 22 सितंबर तक |
| Libra | तुला | तुला राशि | तुला में | वायु | चर | शुक्र | 23 सितंबर से 22 अक्टूबर तक |
| Scorpio | वृश्चिक | वृश्चिक राशि | वृश्चिक में | जल | स्थिर | प्लूटो (पारंपरिक: मंगल) | 23 अक्टूबर से 21 नवंबर तक |
| Sagittarius | धनु | धनु राशि | धनु में | अग्नि | द्विस्वभाव | बृहस्पति | 22 नवंबर से 21 दिसंबर तक |
| Capricorn | मकर | मकर राशि | मकर में | पृथ्वी | चर | शनि | 22 दिसंबर से 19 जनवरी तक |
| Aquarius | कुंभ | कुंभ राशि | कुंभ में | वायु | स्थिर | यूरेनस (पारंपरिक: शनि) | 20 जनवरी से 18 फ़रवरी तक |
| Pisces | मीन | मीन राशि | मीन में | जल | द्विस्वभाव | नेपच्यून (पारंपरिक: बृहस्पति) | 19 फ़रवरी से 20 मार्च तक |

- Sign names are the ones every Hindi reader knows from the Vedic tradition. They are the same words in both systems; only the dates differ (section 3).
- Hindi postpositions are separate words (में, का, की, के, को, से, पर), so a sign or planet name never changes its spelling and a `{sign}` or `{planet}` placeholder can be followed by में, की or राशि safely. This is easier than in Russian or Turkish.
- Word order is the reverse of English: "Mars in Aries" is "मंगल मेष में", "Read Aries" is "मेष के बारे में पढ़ें". Where code joins English-order fragments, the catalog uses a label and a colon so a bare sign name reads correctly: `readIn` "की स्थिति:" gives "मंगल की स्थिति: मेष"; `moonIn` "चंद्र राशि:" gives "चंद्र राशि: कर्क"; `read` "पढ़ें:" gives "पढ़ें: मेष →". R0 replaces these joins with Hindi templates (section 11).
- Gender: राशि, कुंडली, दृष्टि, युति, प्रतियुति, तिथि and तारीख are feminine; भाव, ग्रह, लग्न, गोचर, समकोण, त्रिकोण, षडंश, दीप्तांश and all ten planet names are masculine. A bare sign name standing for its archetype takes masculine agreement (मेष शुरुआत करता है); with राशि it is feminine (मेष राशि शुरुआत करती है). One sentence never switches between the two.
- Planets: सूर्य, चंद्रमा (चंद्र in compounds: चंद्र राशि, चंद्र कला), बुध, शुक्र, मंगल, बृहस्पति, शनि, यूरेनस, नेपच्यून, प्लूटो. Nodes: उत्तरी चंद्र पात (राहु) and दक्षिणी चंद्र पात (केतु); the Vedic names appear in parentheses because readers know them. The Sanskrit names अरुण and वरुण for Uranus and Neptune exist but most readers do not know them; the transliterations are used (native reviewer to confirm).
- The independent exchange in the wing is "स्वतंत्र Jupiter सेवा", in Latin script, so it can never be read as the planet बृहस्पति.
- Aspects (दृष्टि, feminine): युति 0°, षडंश 60°, समकोण 90°, त्रिकोण 120°, प्रतियुति 180°. समकोण is the everyday word for a right angle, so the geometry is visible; केंद्र is avoided because on these pages it means the angular houses. Orb is दीप्तांश, applying बनती हुई, separating छूटती हुई.
- Angles (केंद्र बिंदु): लग्न (ASC), सप्तम बिंदु (DSC; not अस्त बिंदु, because अस्त means combust), मध्य आकाश (MC), पाताल बिंदु (IC).
- Houses (भाव, masculine): पहला, दूसरा, तीसरा, चौथा, पाँचवाँ, छठा, सातवाँ, आठवाँ, नौवाँ, दसवाँ, ग्यारहवाँ, बारहवाँ भाव. Each Learn house article names the Sanskrit ordinal once (प्रथम भाव, द्वितीय भाव and so on). Vedic house names (तनु, धन, सुख) appear at most once and only where harmless; पुत्र भाव (son only, predictive) and रोग भाव (a banned word) are never used.

## 5. Terminology decisions

| English | Hindi | Note |
| --- | --- | --- |
| astrology | ज्योतिष | Where the system matters: सायन ज्योतिष or पश्चिमी ज्योतिष for the site, वैदिक ज्योतिष for the other |
| birth chart | जन्म कुंडली | Chart alone: कुंडली (feminine, plural कुंडलियाँ). The wheel: कुंडली चक्र |
| Sun sign | सूर्य राशि | |
| Moon sign | चंद्र राशि | Always written out on these pages |
| rising sign | लग्न राशि | The point itself: लग्न |
| the big three | मुख्य तीन | सूर्य, चंद्रमा और लग्न |
| chart ruler | लग्नेश | The exact Indian term; glossed once: लग्न राशि का स्वामी ग्रह |
| ruler | स्वामी | |
| house system | भाव पद्धति | पूर्ण राशि भाव (default), प्लेसिडस भाव |
| house cusp / sign cusp | भाव आरंभ / राशि संधि | Never कस्प |
| transit | गोचर | |
| retrograde / direct / station | वक्री / मार्गी / ठहराव | Say once per page that the backward motion is apparent |
| Saturn return | शनि वापसी | Not साढ़ेसाती, which is a different Vedic period; the Saturn article says so once |
| solar / lunar return | सूर्य वापसी / चंद्र वापसी | वर्षफल is the nearest Indian relative and is sidereal; mention once, never as a synonym |
| compatibility | अनुकूलता | Not कुंडली मिलान or गुण मिलान, which name the Vedic method the site does not compute |
| synastry | कुंडली तुलना | |
| dignity (Standing) | स्थिति | स्वराशि, उच्च, प्रतिकूल, नीच. नीच is an insult in everyday Hindi; it appears only as the technical term, never about a person |
| horoscope | राशिफल | दैनिक, साप्ताहिक, मासिक, वार्षिक राशिफल |
| reading / forecast | व्याख्या / फलादेश | |
| Reading confidence NN% | फलादेश स्पष्टता NN% | Proposal; needs Dias's yes. It says how specific the details were (40% sign only, 55% date, 70% date, time and place, plus 5 for an orb under 1°, at most 95%; `src/ai-tools/reading-confidence.ts`), never the odds that something happens |
| due date | प्रसव की अनुमानित तारीख | |
| birth date / time / place | जन्म तिथि / जन्म समय / जन्म स्थान | जन्म तिथि on form labels only; in prose तारीख, because तिथि is also the lunar day |
| Moon phase | चंद्र कला | Phases: अमावस्या, बढ़ता हँसिया चाँद, पहली चौथाई, बढ़ता उत्तल चाँद, पूर्णिमा, घटता उत्तल चाँद, अंतिम चौथाई, घटता हँसिया चाँद |
| eclipse | ग्रहण | सूर्य ग्रहण, चंद्र ग्रहण; पूर्ण, आंशिक, वलयाकार, उपच्छाया |
| share | साझा करें | Not शेयर करें: शेयर is also a company share, next to the banned market words |
| free | मुफ़्त | |
| sign in / out | साइन इन करें / साइन आउट करें | |
| unsubscribe | सदस्यता छोड़ें | |
| calculation receipt | गणना रसीद | Version prefix: इंजन v |

Open term choices for the native reviewer are listed in `CHECKLIST.md`.

## 6. Dates, times, numbers and degrees

Checked with Node 22.23.5 and ICU 78.3 on 2026-12-15.

- Digits are international (Latin) 0 to 9 everywhere: dates, degrees, times, UTC, percentages, counts. This is the form Article 343(1) of the Constitution of India names for the Union's official purposes, and `Intl` `hi-IN` already prints it (`numberingSystem` is `latn`). Never Devanagari digits (U+0966 to U+096F).
- Dates: day, month, year with Hindi month names from Intl: "14 दिसंबर 2026". Full form: "सोमवार, 14 दिसंबर 2026" (`dateStyle: 'full'`). Tables: "14/12/2026". The Intl short style "14/12/26" is not used.
- Months as Intl prints them: जनवरी, फ़रवरी, मार्च, अप्रैल, मई, जून, जुलाई, अगस्त, सितंबर, अक्टूबर, नवंबर, दिसंबर. Weekdays: रविवार, सोमवार, मंगलवार, बुधवार, गुरुवार, शुक्रवार, शनिवार.
- Ranges are written by hand: "21 मार्च से 19 अप्रैल तक". Never print `Intl.DateTimeFormat#formatRange` output: for `hi-IN` it joins the two dates with an en dash (U+2013).
- Times: 24-hour clock, `hourCycle: 'h23'`: "14:32", "12:00 UTC". The `hi-IN` default is 12-hour with a Latin "pm" ("2:32 pm"), which puts Latin letters into a Devanagari line; it is not used. In prose, a time of day can be said in words: "तड़के 2:20 बजे", "दोपहर 12 बजे".
- India Standard Time is UTC+05:30 today, but birth times before the 1940s and in the war years used other offsets; the engine reads them from tzdb (`Asia/Kolkata`), and copy never hand-rolls an offset.
- Numbers: decimal point is a full stop (1.5°). Thousands follow Indian grouping as Intl prints it (12,34,567.5). Percent follows the number with no space (70%). Degrees take no space (3°, 15° 32′). Dimensions: 1080×1350.
- Plurals: `Intl.PluralRules('hi-IN')` has `one` and `other`, and 0 and 1 are both `one`. Nouns take their plural above one: 1 कुंडली, 2 कुंडलियाँ; 1 दृष्टि, 14 दृष्टियाँ. गोचर and ग्रह do not change (4 गोचर, 10 ग्रह). No Russian-style plural table is needed; `chartSingular` and `chartPlural` cover the catalog.
- Lists: `Intl.ListFormat('hi-IN')` returns "आयशा, राहुल, और मीरा" for three items, with a comma before और. Hindi style is "आयशा, राहुल और मीरा". At R0, strip the comma before और for three or more items.
- Relative days: Hindi कल means both yesterday and tomorrow. Write बीता कल / आने वाला कल, or the date, wherever the direction matters.

## 7. Punctuation and typography

- A declarative sentence ends with the पूर्ण विराम "।" (U+0964): no space before it, one space after it. The double danda (U+0965) is never used.
- Question mark, exclamation mark, comma, colon, semicolon and parentheses are the Latin ones, with no space before them.
- The Latin full stop stays inside URLs, domain names, abbreviations, version strings and decimals (Zodiacs.org, v2, 1.5°, .json). A sentence that ends on one of these still ends with "।": "स्थान डेटा: GeoNames (CC BY 4.0)।"
- Straight double quotes for quotations and for naming a button: `"यह कुंडली सहेजें" पर टैप करें`. No curly quotes, no guillemets.
- Loading states end with the single ellipsis character "…" (U+2026).
- A hyphen joins paired words without spaces (एक-दूसरे, हल्का-फुल्का, दो-टूक) and is never used as a dash.
- No italic Devanagari: Devanagari has no italic tradition and the fonts have no italic face, so the browser would slant it artificially. Kickers that are serif italic in English stay upright in Hindi (`FONT-PLAN.md`).
- No letter-spacing on Devanagari: tracking breaks the headline (शिरोरेखा) that joins the letters of a word.

## 8. The honest English seam

A Hindi page never sends a reader to an English page silently. The link keeps its Hindi label and carries one plain, present-tense cue:

| Use | Hindi |
| --- | --- |
| Suffix after a label | " (अभी केवल अंग्रेज़ी में)" |
| Tooltip and aria | "यह सामग्री अभी केवल अंग्रेज़ी में है" |
| Navigation badge | EN |
| Compact form for short labels | " (अंग्रेज़ी)" |

- State the present fact and promise nothing: never जल्द, जल्द ही, बहुत जल्द, आने वाला है, उपलब्ध होगा, "coming soon", or any promised month or year.
- Catalog keys carrying the cue today: `birthday` ("जन्मदिन (अंग्रेज़ी)"), `recordViewLink` ("रिकॉर्ड देखें (अभी केवल अंग्रेज़ी में) →") and `recordChartLink` ("{sign} का रजिस्ट्री रिकॉर्ड देखें (अभी केवल अंग्रेज़ी में) →"), as in the Turkish pack.
- `babyDateLink` carries no cue in the catalog; `BabyZodiac.tsx` appends it in code for Russian today and needs `hi` beside `ru` at R0.
- At R0: add `hi: ' (अंग्रेज़ी)'` to `BIRTHDAY_ENGLISH_ENDINGS` in `src/lib/nav-tools.ts`, so the Birthday navigation link never gets a second cue, and add `ENGLISH_ONLY_COPY.hi = { suffix: ' (अभी केवल अंग्रेज़ी में)', aria: 'यह सामग्री अभी केवल अंग्रेज़ी में है', badge: 'EN' }` in `src/lib/i18n/english-only.ts`.

## 9. Consumer pages and the wing

- Consumer surfaces carry no token, market, crypto, wallet, exchange or buying words in Hindi or in English.
- Keys that belong to the Collector's wing or its sanctioned bridges: `buyWithFomo`, `trustAddressGuide`, `trustAddressIntro`, `trustWalletNotice`, `footerCollectNote`, `recordLabel`, `recordOneOfTwelve`, `recordViewLink`, `recordChartSun`, `recordChartBody`, `recordChartLink` and the `trustGames*` keys. They use the records register: संग्रह कक्ष (the wing), रजिस्ट्री रिकॉर्ड (a record), Zodiac in Latin script for a single record ("Zodiac कैसे खरीदें"). The footer column heading stays `Registry` and the navigation label stays `Astrofolio`.
- `trustFreeAnswer`, `trustGamesScore` and `trustGamesIndependent` are owner-approved trust copy in every locale. Once Dias approves the Hindi, R0 adds `hi` to `isOwnerTrustStatement` in `scripts/consumer-boundary-lib.mjs` and the SHA-256 hashes of the three approved strings to `OWNER_TRUST_COPY_HASHES`.
- Proposed Astrofolio navigation description: "आधिकारिक Zodiac टोकन संग्रह (अंग्रेज़ी)". It needs Dias's yes and an exact entry in `isAstrofolioNavigationDescription`.
- The other `SiteNav.astro` strings outside the catalog (developers, the today, horoscope and saved descriptions, search, open and close menu) are proposed in `glossary.json` under `navigation`, with `LOCALE_META.hi`.

## 10. Banned wording

The exact patterns, with `mustMatch` and `mustNotMatch` tests that pass on raw, NFC and NFD input and inside sentences, are in `glossary.json` under `bannedTerms`. They cover Devanagari and the Latin words a Hindi page might borrow.

| Category | Banned (pattern families) | Left alone on purpose |
| --- | --- | --- |
| Investing and finance | निवेश, वित्तीय सलाह, शेयर बाज़ार, शेयरधारक, स्टॉक, सेंसेक्स, निफ़्टी, म्यूचुअल फ़ंड, ट्रेडिंग, बाज़ार, मार्केट | पैसा, खर्च, बजट, शेयर alone (use साझा करें instead), बाजरा |
| Betting and gambling | सट्टा, जुआ, दाँव, लॉटरी, कैसीनो, जैकपॉट, बेटिंग | संभावना, मौका |
| Guarantees | गारंटी | (certainty words are on the watch list) |
| Health and medical | रोग, बीमारी, निदान, इलाज, उपचार, चिकित्सा, मनोचिकित्सा, दवा, नुस्खा, कैंसर, थेरेपी, डायग्नोसिस | कर्क (the sign), सेहत in a general sense, आराम |
| Token, market, crypto, wallet | टोकन, वॉलेट, क्रिप्टो, बिटकॉइन, कॉइन, ब्लॉकचेन, ऑन-चेन, एक्सचेंज, and buy or sell phrases with टोकन, कॉइन or Zodiac | टोकना (to interrupt), क्रिप्टोग्राफ़ी, चेन alone, आदान-प्रदान |
| Vedic remedies and doshas | टोटके, ग्रह शांति, मांगलिक दोष, काल सर्प दोष, पितृ दोष, नाड़ी दोष, ग्रहण दोष, दोष निवारण, रत्न धारण, वशीकरण | मंगल the planet, ग्रहण the eclipse |
| English leftovers | the, and, your, with, horoscope, chart, reading, rising, retrograde, transit, aspect, house, sign and others, in Latin script | Brand names and abbreviations (Zodiacs.org, UTC, ASC, MC) |
| Transliterated astrology | होरोस्कोप, चार्ट, राइज़िंग, रेट्रोग्रेड, ट्रांज़िट, सिनेस्ट्री, हाउस, एस्पेक्ट, रीडिंग, सन साइन, मून साइन, ज़ोडिएक | |

- Scope: the Hindi patterns run on Hindi sources only (`src/lib/i18n/ui/hi.ts`, `src/strings/*.hi.mjs`, `src/lib/locale-expansion/*/hi.ts`, `src/locale-pages/hi/`); the language-neutral `VOCABULARY` rules keep scanning every file. Sanctioned wing keys are approved by exact key only, never by loosening a pattern.
- Watched by the reviewer, not blocked (each has innocent uses): fate words (भाग्य, किस्मत, नियति, तकदीर, निश्चित रूप से, पक्का, 100%, अचूक), body words (बीमार, डॉक्टर, गर्भ, वज़न, डाइट, मानसिक), money words (कर्ज़, ऋण, ब्याज, धन लाभ, प्रमोशन, शुभ अंक, लकी नंबर, शुभ रंग), Vedic practice words (उपाय, रत्न, मंत्र, पूजा, दान, मुहूर्त, साढ़ेसाती, दशा, दोष) and pressure words (ब्रह्मांडीय ऊर्जा, कंपन, आकर्षण का नियम, सोलमेट, ट्विन फ़्लेम, जल्दी करें, सिर्फ़ आज, मौका न चूकें). The watch list matches whole words with endings (मंत्रों counts, आमंत्रित does not).
- Hindi astrology media lean on lucky numbers, lucky colours, remedies and gemstones. None of them appear on Zodiacs.org pages in any form, even as a joke.
- Rewrites in the house voice (more in `glossary.json`):
  - "आज आपका भाग्य चमकेगा!" becomes "आज ऐसे काम आसानी से आगे बढ़ सकते हैं जो कुछ दिनों से रुके थे।"
  - "शनि की साढ़ेसाती से बचने के उपाय" becomes "शनि वापसी: लगभग 29 की उम्र में शनि अपनी जन्म स्थिति पर लौटता है। यह साढ़ेसाती नहीं है, जो वैदिक ज्योतिष की एक अलग अवधि है।"
- Children and teenagers: no reading for a named child under 13, and nothing for anyone under 18 framed as romance or attraction (`src/ai-tools/under-13.test.ts`). The baby zodiac strings describe the sky around a due date and never predict a child's character or health.

## 11. Hooks R0 needs in code

The catalog reads grammatically on its own. These code paths need a Hindi branch at R0, following the Russian precedent (`src/lib/sign-ru.ts`):

- **Sign phrases in Hindi order.** A small `signPhraseHi` helper for `ChartCalculator.tsx`, `Inspector.tsx`, `MoonPhaseTool.tsx`, `BabyZodiac.tsx` and `SkyTicker.tsx`, so rendered text reads "मंगल मेष में" and "चंद्रमा कर्क में" instead of the colon fallback, and "{sign} के बारे में पढ़ें" in place of "पढ़ें: {sign}" (`read`). No case endings are needed; the helper only reorders.
- **Danda after a joined sentence.** `BabyZodiac.tsx` prints `babySunSingle`, the sign and a hard-coded Latin "."; Hindi needs "।". The same applies wherever code adds a full stop after a translated fragment.
- **Transit tallies.** `TransitRing.tsx` and `TransitTracker.tsx` join count, label, orb and "of exact" in English order. The catalog's colon forms work ("4 सक्रिय गोचर, दायरा: 3° (सटीक बिंदु से)"); a template "सटीक बिंदु से 3° के भीतर 4 सक्रिय गोचर" reads better and can be added at R0.
- **Compare notice.** `compareNoTimeNotice`, the names and `moonMiddayEstimate` join to "जन्म समय नहीं दिया गया: आयशा, इसलिए उनका चंद्रमा दोपहर के आधार पर अनुमानित है।" The list comes from `Intl.ListFormat`; strip the comma before और (section 6).
- **Times.** Pass `hourCycle: 'h23'` wherever a Hindi time is formatted.
- **Ranges.** Never print `formatRange` output on Hindi pages (section 6).
- **Numbers and percent.** No change: Hindi uses the full stop as decimal point and puts % after the number, as English does.
- **English seam.** `BIRTHDAY_ENGLISH_ENDINGS`, `ENGLISH_ONLY_COPY.hi` and the `babyDateLink` cue (section 8).
- **Boundary scanner.** Hindi patterns and the sanctioned keys from `glossary.json` into `scripts/consumer-boundary-lib.mjs`, with their tests; `hi` into `isOwnerTrustStatement` and `isAstrofolioNavigationDescription` once Dias approves the strings.
- **Fonts.** `FONT-PLAN.md`, including the change `scripts/new-locale/font-coverage.mjs` needs to see a script-specific font.
- **Proposed `LOCALE_META.hi`:** `{ pathPrefix: '/hi', htmlLang: 'hi', dir: 'ltr', hreflang: 'hi', intlLocale: 'hi-IN', ogLocale: 'hi_IN', languageName: 'हिन्दी' }`.

## 12. Catalog notes

- All 453 keys of `src/lib/i18n/ui/en.ts` are present, in the same order, with the English value unchanged and a Hindi value filled. Every `{token}` is kept byte for byte (`REVIEW-HI-STAGING.md`).
- Fragment keys that code joins:
  - `readIn` "की स्थिति:", `moonIn` "चंद्र राशि:", `read` "पढ़ें:" (section 4).
  - `aspectsFound` "दृष्टियाँ" and `found` "मिलीं": "दृष्टियाँ - 14 मिलीं".
  - `engine` "इंजन v" before the version; `editedBy` "प्रकाशक:" before a name; `day` "दिन" in "°/दिन".
  - `babySunSingle` "इस तारीख को जन्म होने पर सूर्य राशि:" before the sign.
  - `babySunNearEdge` ends "...सूर्य राशि यह भी हो सकती है:" and `babySunNearEdgeTail` is "(जन्म की तारीख तय करती है)।".
  - `babySunSplitA` "सूर्य इस तारीख को राशि बदलता है: जन्म के समय के हिसाब से शिशु की सूर्य राशि", sign, `babySunSplitOr` "या", sign, `babySunSplitTail` "होगी। जन्म का सटीक क्षण ही यह तय करता है।"
  - `babyRetroBody` follows "ग्रह · ग्रह, " and starts in lower register: "ये ग्रह प्रसव की अनुमानित तारीख के आसपास अपने वक्री काल में हैं।"
  - `chartSavedBeforeLink`, `chartSavedLink`, `chartSavedAfterLink`: "आपकी कुंडलियों में सहेज ली गई। हर डिवाइस पर देखने के लिए" + "यहाँ" + "साइन इन करें।"
  - `recordOneOfTwelve` follows a sign name: "मेष रजिस्ट्री में भी मौजूद है, बारह में से एक मानक रिकॉर्ड के रूप में।"
  - Saturn return ordinals are feminine because वापसी is: `first` to `fourth` are पहली, दूसरी, तीसरी, चौथी, and `saturnReturnHeading` is "{ordinal} वापसी". `complete`, `underwayNow` and `aheadOfYou` agree with वापसी too.
  - `easeful` "सहज" and `charged` "खिंचाव भरी" agree with दृष्टियाँ, and match the sign guides' "खिंचाव भरी जोड़ी".
- `position` is "अंश" (the column shows degrees) so that स्थिति stays free for `dignity` ("Standing"); `speed` is "दैनिक गति" (it shows °/दिन) so that गति stays free for `motion`.
- `emailCaptureEmailPlaceholder` stays "you@example.com", as in Russian: an email address is ASCII, and a romanized "aap@" would be the only romanized Hindi on the page.
- `footerWidgets` "विजेट", `explorerLabel` "इंटरैक्टिव जन्म कुंडली" and `wholeSignDefault` "(डिफ़ॉल्ट)" use the loanwords Hindi interfaces use.
- `trustGamesTitle` "राशि खेल" is a proposal (Turkish chose "Burç Oyunları" the same way).

## Glossary

See `glossary.json` in this folder. It is the source for every term above; when this deck and the glossary disagree, the glossary wins and this deck is corrected.

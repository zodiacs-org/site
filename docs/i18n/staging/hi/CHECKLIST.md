# Hindi: checklist from staging to release

Follow `docs/i18n/NEW-LOCALE-RUNBOOK.md`. Each step is its own draft PR.
Nothing in this folder is published: no route, sitemap, hreflang or selector
names `hi`, nothing under `src/` is touched, and
`scripts/new-locale/new-locale.test.ts` holds that boundary (including the
expectation that Hindi is "not covered" by the current fonts).

## Done (2026-12-15, ZOD-574)

- [x] Scaffold (runbook step 1): `npx vite-node --script scripts/new-locale/scaffold.ts hi`
  created this folder with all 453 catalog keys from `src/lib/i18n/ui/en.ts`.
- [x] AI first draft (runbook step 2):
  - `catalog.json`: all 453 keys in respectful आप Hindi, gender-neutral toward the reader.
  - `glossary.json`: 12 signs, 12 planets and nodes, 4 angles, 5 aspects, 8 Moon
    phases, eclipses, retrogrades, 12 houses, about 70 further terms, the tropical
    and sidereal rule, the English seam, navigation proposals, and the banned-word
    patterns with their tests.
  - `COPY-DECK.md`: register, spelling and Unicode, tropical and sidereal, terms,
    dates and digits, punctuation, English seam, wing boundary, banned wording,
    R0 hooks, catalog notes.
  - `FONT-PLAN.md`: a measured, self-hosted Devanagari plan with no external host.
- [x] First content batch, held as `draft: true` (runbook step 5 material, written
  early so the native reviewer reads real pages, as for Turkish): 12 sign guides,
  12 rising profiles and 27 Learn articles (10 planets, 12 houses, 5 aspects).
  The `/hi/` links in them point at routes that do not exist yet.
- [x] Mechanical verification of this folder, all passing (`REVIEW-HI-STAGING.md`
  has the numbers).

## Waiting for a native Hindi reader

Read `glossary.json`, `COPY-DECK.md`, `catalog.json` and a sample of the articles
before any page is built (`docs/visibility/samples/REVIEW.md` applies). Open
questions, gathered from the catalog and from the nine article drafts:

Terms
- षडंश for the sextile, or a plain description (साठ अंश की दृष्टि).
- समकोण for the square (chosen so the geometry is visible; केंद्र avoided).
- यूरेनस and नेपच्यून, or the Sanskrit अरुण and वरुण.
- प्रतिकूल for detriment, and "कुंभ में प्रतिकूल" as the way to say it.
- प्रगत कुंडली for progressions.
- निजी ग्रह for the inner planets; "नंगी आँख से दिखने वाले ग्रह" for the classical planets.
- Coinages in the aspect articles: महात्रिकोण (grand trine), प्रक्षेपण (projection),
  अपने ही हाथों हार (self-undoing), शुभ आत्मा.
- खिंचाव भरी for "charged" pairs and aspects (catalog and guides), सहज for "easeful".
- द्वैत for Gemini's duality (दोहरापन can read as hypocrisy).
- कमज़ोर पहलू for "shadow side".
- सितंबर का विषुव or शरद विषुव; शरद ऋतु for the Western autumn (September to December).
- सेहत and स्वास्थ्य: the drafts use सेहत throughout.
- ले वेरियर as the spelling of Le Verrier.
- अंदाज़ as the heading for a rising sign's manner; "उसकी स्थिति का अर्थ" as link text.
- "यह पेज ... लग्न पढ़ता है" or "बताता है" in the twelve rising profiles (change all twelve together).
- Vedic house names: houses 1 to 6 name तनु, धन and सुख once where harmless, houses 7 to 12 name none. Keep both, or drop them everywhere.

Spelling and register
- The nukta rule: kept on ज़ and फ़, dropped on क़, ख़ and ग़.
- Feminine agreement with "कन्या राशि" and "तुला राशि" as sentence subjects.
- तुम inside quoted speech between two lovers in the Virgo guide (the site never uses it to the reader).
- Loanwords: ऑपरेटिंग सिस्टम, केमिस्ट्री, एक्सेलरेटर, हैंडब्रेक, क्लच, बैकअप, मूड,
  ग्रुप चैट, पॉडकास्ट, वॉइस मैसेज, इंटरव्यू, एसी, कैलकुलेटर; and in the catalog
  डिफ़ॉल्ट, इंटरैक्टिव, विजेट, लोकल स्टोरेज.
- Idioms and images: रास आना, दो-टूक, तुक्का, दही का जामन, टेंपो, शामियाना,
  बिजली की छड़, the fan regulator, झीनापन, तटस्थता, रौबदार, चुहलबाज़ी, मोहभंग,
  "शनि का रंग", "बात का धनी", "भरी गगरी छलकती नहीं", the Leo pull quote
  "रिझाना नाटक है; निभाना इमारत।"
- The Sun article quotes three words of a well-known birthday film song
  ("बार-बार दिन ये आए"). Keep it, or write a plain birthday wish.
- "जन्म कुंडली टूल" and "अपनी जन्म कुंडली बनाएँ" as link text to `/hi/birth-chart/`.

## Waiting for Dias's yes (claim and trust wording, before R0)

- [ ] The reading confidence label "फलादेश स्पष्टता NN%" and its explanation.
- [ ] The Astrofolio navigation description "आधिकारिक Zodiac टोकन संग्रह (अंग्रेज़ी)".
- [ ] The owner trust strings `trustFreeAnswer`, `trustGamesScore` and `trustGamesIndependent`.
- [ ] The wing wording in `trustAddressGuide`, `trustAddressIntro`, `trustWalletNotice`, `footerCollectNote` and `buyWithFomo`.
- [ ] Choosing Hindi as a locale at all, once the Keyword Planner volumes are in.

## Later steps (each its own draft PR)

- [ ] Keyword Planner volumes in `docs/visibility/keywords/hi.csv` (language Hindi,
  location India), measuring each query in Devanagari and in romanized Hindi
  (`rashifal`, `kundli`, `mesh rashi`), and reading the result with the tropical
  and sidereal note in `COPY-DECK.md` section 3 in mind.
- [ ] Runbook step 3, fonts: the four woff2 files and licences in `FONT-PLAN.md`,
  `unicode-range` scoped faces in `src/styles/tokens.css`, the `html:lang(hi)`
  overrides and Phase 1 tier, the per-script change to
  `scripts/new-locale/font-coverage.mjs`, and Hindi's expectation flipped in
  `scripts/new-locale/new-locale.test.ts` in the same PR.
- [ ] Runbook step 4, R0 foundation:
  - `hi` in `LOCALES`, `LOCALE_META` (the proposal in `glossary.json`) and the path prefix, with zero `/hi/` routes emitted.
  - `src/lib/i18n/ui/hi.ts` generated from `catalog.json`.
  - The hooks in `COPY-DECK.md` section 11: Hindi sign phrase order, the danda after joined sentences, `hourCycle: 'h23'`, no `formatRange`, the `Intl.ListFormat` comma, `ENGLISH_ONLY_COPY.hi`, `BIRTHDAY_ENGLISH_ENDINGS`, the `babyDateLink` cue, and the `SiteNav.astro` strings.
- [ ] Boundary scanner: the Hindi patterns from `glossary.json` (with their
  `mustMatch` and `mustNotMatch` tests) into `scripts/consumer-boundary-lib.mjs`
  and the copy rules, sanctioned keys by exact key only, and `hi` in
  `isOwnerTrustStatement` and `isAstrofolioNavigationDescription` once Dias
  approves the strings.
- [ ] Runbook step 5, R1 content: the articles in this folder move to their
  content collections behind the locale expansion record, `noindex`, previewed
  only.
- [ ] Runbook step 6: native review of the generated sample sheet.
- [ ] Runbook step 7, R2 release: small batches per `docs/visibility/RELEASE-PLAN.md`.
- [ ] Runbook housekeeping: `docs/i18n/NEW-LOCALE-RUNBOOK.md` still says the site
  computes no sidereal astrology; `/vedic-signs/` does (Sun, Moon, rising,
  नक्षत्र and पद, Lahiri by default). Update that sentence when the runbook is next edited.

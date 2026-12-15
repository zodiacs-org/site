# Hindi staging pack: self-audit (ZOD-574)

Date: 2026-12-15. Branch `claude/stage-hi-locale-pack`, from `origin/main` at `f191a501`.
An AI draft with mechanical verification. No native speaker has read it yet
(`CHECKLIST.md` lists what that reader decides).

## Scope

- Every file this branch adds or changes is under `docs/i18n/staging/hi/`.
  `git diff --name-only origin/main` lists 57 files, all in this folder.
- Zero edits to `src/`, `LOCALES`, `LOCALE_META`, `SiteNav.astro`, any live page,
  any test or any script. No route, sitemap entry, hreflang or language selector
  names `hi`. `scripts/new-locale/new-locale.test.ts` still passes, including its
  expectation that Hindi is not covered by the current fonts.

| Path | Files |
| --- | ---: |
| `catalog.json`, `glossary.json` | 2 |
| `COPY-DECK.md`, `FONT-PLAN.md`, `CHECKLIST.md` | 3 |
| `guides/` (aries to pisces) | 12 |
| `rising/` (aries to pisces) | 12 |
| `learn/planets/` | 10 |
| `learn/houses/` | 12 |
| `learn/aspects/` | 5 |
| this file | 1 |

## Catalog

Checked against `src/lib/i18n/ui/en.ts` (bundled, so `GROWTH_UI_EN` is included):

| Check | Result |
| --- | --- |
| Keys | 453 of 453, same order as `en.ts`, 0 missing, 0 extra |
| English values | identical to `en.ts` for all 453 |
| Empty Hindi values | 0 |
| `{token}` parity | 22 keys with placeholders (25 occurrences of `{sign}`, `{email}`, `{name}`, `{a}`, `{b}`, `{ordinal}`, `{planet}`, `{event}`, `{date}`, `{percent}`): the same set in every Hindi value, byte for byte |
| `Zodiacs.org` | untranslated wherever it appears |
| Em and en dashes, and U+2010 to U+2015, U+2212 | 0 |
| Spaced hyphen used as a dash | 0 |
| Devanagari digits | 0 |
| Space before "।", double danda, Latin "." after Devanagari | 0 |
| Curly quotes or guillemets | 0 |
| Unicode form | all values NFC |
| Banned patterns (`copyRules`, `remedyAndDosha`, `englishLeftover`, `transliterationLeftover`, the three consumer boundary rules) | hits only on 4 sanctioned wing keys: `trustFreeAnswer` and `trustGamesIndependent` (टोकन), `footerCollectNote` and `trustWalletNotice` (वॉलेट). No other key |
| Watch list (whole words) | 0 hits |

## Glossary patterns

All seven pattern sets in `glossary.json` pass every `mustMatch` and
`mustNotMatch` vector on the raw string, in NFC, in NFD and inside a sentence:
copy rules 69 and 39, remedies and doshas 15 and 10, English leftovers 9 and 15,
transliterated astrology 16 and 13, token and wallet words 15 and 6, chain and
exchange words 8 and 4, acquisition phrases 5 and 4. Test vectors that need the
precomposed nukta letters are written as JSON escapes (a backslash, u and the code point, such as 095b), so the
file itself is NFC and the values are unchanged.

## Articles

Each of the 51 articles was checked against its English source
(`src/content/guides/`, `src/content/learn/rising/`, `src/content/learn/{planets,houses,aspects}/`):

| Check | Result |
| --- | --- |
| Pass | 51 of 51 |
| Frontmatter | `locale: 'hi'`, `draft: true`, `published` and `updated` 2026-12-15; `kind`, `sign`, `planet`, `house`, `aspect`, `compat` equal to the English; every English key present |
| FAQ count | equal to the English in every file |
| Structure | the same number of `##` and `###` headings, list items and quotes, and the same component sequence (`GuideEdge`, `GuidePull`, `GuidePlace` and the rest) |
| Links | the same set as the English, internal ones under `/hi/` |
| Title and description | at most 60 and 155 graphemes (measured with `Intl.Segmenter('hi')`) |
| Dashes, Devanagari digits, curly quotes, double danda, space before "।" | 0 |
| Banned patterns | 0 hits |
| Latin in visible text | only UTC (1 file), DSC, MC, IC (3 files) and Zodiacs.org (2 files) |
| Watch list | 2 kept on purpose: डॉक्टर once in the sixth house ("nothing in a chart replaces a doctor") and साढ़ेसाती once in Saturn (to say a Saturn return is not साढ़ेसाती) |
| Depth | 58,260 Hindi words against 43,190 English (1.35); every file between 1.28 and 1.46 of its English, as expected for Hindi, whose postpositions are separate words |
| Unicode form | NFC |

Tropical and sidereal: 45 articles name सायन and say how a Vedic (निरयन)
chart can differ: every sign guide in its dates answer, every rising profile in
one sentence, every house and nine of the ten planets once. The five aspect articles
instead say that a Western दृष्टि uses an exact angle and orb while a Vedic
दृष्टि counts whole signs (an aspect is the same angle in either zodiac), and
Neptune says its rulership of मीन is modern Western, with बृहस्पति still the
ruler in Vedic astrology.

Accuracy points the drafts fixed or kept (all from `src/data/sky.json` and the
Turkish Learn review): the Moon about 2.3 days a sign; Mercury and Venus each
rule two signs; Mercury retrograde three times in most years, four in some, 20
to 24 days; Venus about every 19 months for about six weeks; Mars about every 26
months for about 80 days; Saturn's fall in मेष; Saturn's square every seven
years or so; the 2026 tropical मकर ingress, 21 December 20:50 UTC (22 December
2:20 India Standard Time), against मकर संक्रांति in January.

## Whole folder

- 57 files, JSON parses, all text NFC.
- Zero em or en dashes, zero U+2010 to U+2015 or U+2212, zero Devanagari
  digits, zero double danda, in every file including this one and the deck
  (forbidden characters are named by code point, never written).
- No external font host anywhere; the font plan is self-hosted only.

## Gates on this branch

Run on this branch with `npm ci` already done:

| Command | Result |
| --- | --- |
| `npm run build` | pass (exit 0; prebuild and postbuild gates, bundle budgets and the Phase 1 build receipt included) |
| `npm run check` | pass: 2,348 files, 0 errors, 0 warnings |
| `npm test` | 925 files and 12,558 tests pass; 7 tests in 2 files fail, and the same 7 fail on untouched `main` (`f191a501`) in this container: `tests/returns-worked-examples.test.ts` needs git history that the container's shallow clone lacks, and one case of `scripts/github-actions-trust-contract.test.mjs` sees an extra file the sandbox creates. Neither reads this folder |
| `node scripts/check-dist.mjs` | pass: 5,825 HTML files, 2,277 sitemap URLs, registry intact |

## Not done here, on purpose

- Nothing is wired into the site. R0, fonts, the boundary scanner and the
  content collections are later draft PRs (`CHECKLIST.md`).
- Claim and trust wording waits for Dias: the reading confidence label, the
  Astrofolio navigation description and the three owner trust strings.
- Keyword volumes for Hindi are not measured yet.

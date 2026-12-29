# German (de) staging sync & editorial review (2026-12-14)

Linear: ZOD-510 (parent ZOD-416). Base: `origin/main` (`ea4db51b8`).
Source staging branch carried in: `origin/chore/stage-de-locale-scaffold` (PR #1286, staged 2026-11-29).

## Mechanical verification against current `origin/main`

- English catalog (`src/lib/i18n/ui/en.ts` + `src/lib/i18n/ui/growth.ts`): **453 keys**
- German staging catalog (`docs/i18n/staging/de/catalog.json`): **453 keys**
- Added since 2026-11-29: **0**
- Removed since 2026-11-29: **0**
- Changed English source strings since 2026-11-29: **0**
- Empty German targets: **0**
- `{placeholder}` mismatches: **0**
- Em dashes (`\u2014`) or en dashes (`\u2013`) across all staging files: **0**
- JSON parse validity (`catalog.json`, `glossary.json`): **PASS**
- Self-hosted fonts (`äöüßÄÖÜ`): already covered by existing `-latin-` font subsets.

## Full 453-key editorial audit

All 453 German UI entries, the 12-sign declension/disambiguation glossary, the copy deck, and the banned-term patterns with test vectors were read in full.

- **Register (`du`):** Consistent throughout (`du`, `dich`, `dir`, `dein` in lower case; `ihr`/`eure` for pairs; infinitives for buttons; `du` imperative for reader CTAs; zero accidental `Sie` address).
- **Astrology terminology & grammar:** Clean, idiomatic German (`Geburtshoroskop`, `Aszendent`, `Mondzeichen`, `Saturnwiederkehr`, `Ganzzeichen-Häuser`, `sich bildend`/`sich lösend`, weak nouns `im Löwen`/`im Schützen`, `im Zeichen {sign}` safe fragment joins for nominative sign names, and `Sternzeichen Krebs/Jungfrau/Waage` disambiguation rules).
- **Formatting & punctuation:** 24-hour clock with `Uhr`, decimal comma (`1,2°`), DIN 5008 non-breaking space before `%`, `„…“` German quotes, `bis` for ranges (never `Intl.DateTimeFormat.formatRange` en-dash output).
- **Consumer boundary:** Comprehensive German `\p{L}` compound regexes and must-match / must-not-match test vectors are ready in `glossary.json` (`bannedTerms`) for R0 wiring into `scripts/consumer-boundary-lib.mjs` and `src/lib/locale-expansion/copy-rules.ts`.

## Owner sign-off items required before merging R0

1. Reading confidence label and explanation note: `Deutungssicherheit NN %` (claim wording).
2. Astrofolio navigation description: `Offizielle Sammlung der Zodiac-Token (auf Englisch)`.
3. Owner trust copy strings (`trustFreeAnswer`, `trustGamesScore`, `trustGamesIndependent`) and their SHA-256 hashes in `OWNER_TRUST_COPY_HASHES`.

## Next step on this branch

Stack R0 foundation (`src/lib/i18n/core.ts`, `src/lib/i18n/ui/de.ts`, `src/lib/i18n/ui/server.ts`, `scripts/consumer-boundary-lib.mjs`, `src/lib/locale-expansion/copy-rules.ts`, `SiteNav.astro` English-cue/label hooks, Phase 1 scope allowance, and held R0/calculator tests) directly onto `claude/locale-de-r0-foundation`, keeping zero `/de/` routes published until owner review.

## December 29 integration check

Compared with the English catalog on b69bbafb after #1608. The German catalog contains all 453 keys, including the 32 growth keys. The integration revises 48 translations and keeps the same 25 placeholders. The three approved trust statements are unchanged.

The standalone German save confirmation reflects the current pause in chart sync. The English save confirmation still describes access across devices. Before releasing any German route, reconcile that difference and verify the sharing notices against what links actually carry. Have a native speaker check the text in context, including labels assembled at runtime and the narrowest phone layouts. No German page is published by this change.

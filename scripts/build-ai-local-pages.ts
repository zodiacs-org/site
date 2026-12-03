/**
 * src/data/ai-local-pages.json: which site pages the assistant cards may link
 * to in Spanish, Portuguese, French and Italian, so a card opened in an app
 * set to one of those languages links to the translated page
 * (src/ai-tools/local-links.ts). The cards' own words stay English.
 *
 * It is read from the site's own published record, availableLocalesForPath
 * (src/lib/i18n), never written by hand: a page appears for a language only
 * while the site publishes it there (the same answer the hreflang links
 * give). A language that is not released (Russian, the Chinese section, a
 * staged candidate) is left out.
 *
 *   npx vite-node --script scripts/build-ai-local-pages.ts [-- --check]
 *
 * `exact` maps an English path to a bit set of languages (LOCAL_PAGE_LOCALES
 * order: es 1, pt 2, fr 4, it 8). `families` holds a pattern for a family
 * whose every page has the same languages (the twelve sign guides, the daily
 * horoscopes, the rising sign and season pages, the 78 pair pages, the twelve
 * Chinese zodiac animals); the script refuses to write a family whose pages
 * disagree.
 *
 * The hosted server (api/_ai/handler.ts) reads this file when a tool is called
 * and sends it to the panels with the result, so rerunning it after a page or
 * language is released changes only this data file: no panel, runtime or tool
 * definition moves. `--check` reports a stale list, and the site-check drift
 * gate runs it.
 *
 * src/ai-tools/local-pages.json is a different file: the list the panels were
 * built with at 0.7.0, which they use only when a result brings none. It is
 * frozen, since a change to it changes the panels' bytes and their addresses;
 * this script never writes it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { availableLocalesForPath, LOCALIZED_PATHS, RELEASED_LOCALES } from '../src/lib/i18n';
import { SIGN_SLUGS } from '../src/lib/signs';
import { pairSlug } from '../src/lib/pair-slug';

export const LOCAL_PAGE_LOCALES = ['es', 'pt', 'fr', 'it'] as const;
const ANIMALS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];

function bits(path: string): number {
  const locales = availableLocalesForPath(path) ?? [];
  return LOCAL_PAGE_LOCALES.reduce((sum, locale, index) => sum + (locales.includes(locale) ? 1 << index : 0), 0);
}

export function buildLocalPages() {
  for (const locale of LOCAL_PAGE_LOCALES) if (!(RELEASED_LOCALES as readonly string[]).includes(locale)) throw new Error(`build-ai-local-pages: ${locale} is not a released language`);
  const exact: Record<string, number> = {};
  // Every page the site lists by exact path, and the hubs it answers by family (isTranslatedFamilyPath, the locale expansion).
  const hubs = ['/full-moon-calendar/', '/eclipses/', '/mercury-retrograde/', '/retrogrades/', '/your-2027-sky/', '/moon-journal/', '/seasons/', '/learn/chinese-zodiac/', '/learn/zodiac-dates/'];
  // Pages a card never sends anyone to, so the panels do not carry their addresses: the legal disclosure (the
  // consumer boundary keeps it out of the cards, scripts/check-consumer-boundary.mjs), the not-found page and
  // the signed-in profile.
  const never = new Set(['/disclosure/', '/404.html', '/profile/']);
  for (const path of [...new Set([...LOCALIZED_PATHS.keys(), ...hubs])].filter((path) => !never.has(path)).sort()) {
    const value = bits(path);
    if (value) exact[path] = value;
  }
  const pairs = SIGN_SLUGS.flatMap((a, i) => SIGN_SLUGS.slice(i).map((b) => `/compatibility/${pairSlug(a, b)}/`));
  const signs = SIGN_SLUGS.join('|');
  const families: [string, number][] = [];
  for (const [pattern, paths] of [
    [`^/(?:${signs})/$`, SIGN_SLUGS.map((sign) => `/${sign}/`)],
    [`^/horoscopes/(?:${signs})/$`, SIGN_SLUGS.map((sign) => `/horoscopes/${sign}/`)],
    [`^/rising-sign/(?:${signs})/$`, SIGN_SLUGS.map((sign) => `/rising-sign/${sign}/`)],
    [`^/seasons/(?:${signs})/$`, SIGN_SLUGS.map((sign) => `/seasons/${sign}/`)],
    [`^/compatibility/(?:${signs})-(?:${signs})/$`, pairs],
    [`^/learn/chinese-zodiac/(?:${ANIMALS.join('|')})/$`, ANIMALS.map((animal) => `/learn/chinese-zodiac/${animal}/`)],
  ] as const) {
    const values = new Set(paths.map(bits));
    if (values.size !== 1) throw new Error(`build-ai-local-pages: the pages of ${pattern} are not published in the same languages`);
    const [value] = values;
    for (const path of paths) delete exact[path];
    if (value) families.push([pattern, value]);
  }
  return { locales: LOCAL_PAGE_LOCALES, exact, families };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL('../src/data/ai-local-pages.json', import.meta.url));
  const bytes = JSON.stringify(buildLocalPages(), null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync(file, 'utf8') !== bytes) { console.error('src/data/ai-local-pages.json is stale: run npx vite-node --script scripts/build-ai-local-pages.ts'); process.exit(1); }
    console.log('Verified src/data/ai-local-pages.json');
  } else {
    writeFileSync(file, bytes);
    console.log(`Wrote src/data/ai-local-pages.json (${bytes.length} bytes)`);
  }
}

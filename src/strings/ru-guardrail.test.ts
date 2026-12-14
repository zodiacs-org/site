import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Russian copy guardrail (ZOD-528, RU-COPY-DECK §14.1 and §14.5).
 *
 * Two rules from the deck, checked on every file that carries Russian copy:
 *
 * 1. No em dash (U+2014) and no en dash (U+2013). The house rule in
 *    AGENTS.md ("No em dashes or en dashes in copy") applies in Russian too.
 * 2. Never «в Льве». Before «Льве» the preposition is «во»: «во Льве».
 *
 * One string is exempt from the dash rule until the owner edits it: the
 * owner-approved Astrofolio navigation description (see
 * `ASTROFOLIO_NAV_RU` below). The exemption removes that exact sentence
 * and nothing else.
 *
 * To cover a new Russian surface, add its folder or file to `RU_SOURCES`.
 */

const ROOT = join(__dirname, '..', '..');

const EM_DASH = '—';
const EN_DASH = '–';
const DASH = /[–—]/u;

/** Owner-approved Astrofolio navigation description (2026-10-01). */
const ASTROFOLIO_NAV_RU = 'Официальная коллекция токенов Зодиака — на английском';

/**
 * Folders (walked recursively) and files that hold live Russian copy.
 * Test files are skipped: they quote bad strings on purpose.
 */
const RU_SOURCES = {
  // Russian pages, structured data and metadata.
  pages: ['src/pages/ru'],
  localePages: ['src/locale-pages/ru'],
  // UI catalogue and its runtime.
  ui: ['src/lib/i18n/ui/ru.ts', 'src/lib/i18n/ru-runtime'],
  // Copy generated into the localized horoscope, lunation, daily and date pages.
  localeExpansion: [
    'src/lib/locale-expansion/daily-copy/ru.ts',
    'src/lib/locale-expansion/horoscope/ru.ts',
    'src/lib/locale-expansion/lunation/ru.ts',
    'src/lib/locale-expansion/zodiac-dates/ru.ts',
  ],
  // Sign guides, the home hero and the article collections.
  guides: [
    'src/data/ru-guides.ts',
    'src/components/localized/RuHomeHero.astro',
    'src/components/localized/LocalizedBirthChart.astro',
  ],
  articles: ['src/content/learn-i18n/ru', 'src/content/pairs-i18n/ru'],
};

/** Files checked for «в Льве» only; the dash rule does not cover them yet (see below). */
const GRAMMAR_ONLY = ['src/strings/seo.ru.mjs'];

/**
 * Known debt, not an exemption to keep: the Open Graph card catalogue is
 * pinned by a digest and by the committed 16-colour cards in
 * `public/assets/og/v2/ru/`, so its dashes go in a pass that redraws the
 * cards. The last test fails as soon as the file is clean. Then delete this
 * list and add the file to `RU_SOURCES.localePages`' neighbours so the dash
 * rule covers it.
 */
const KNOWN_DASH_DEBT = ['src/strings/seo.ru.mjs'];

const SKIP_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;
const TEXT_FILE = /\.(?:ts|tsx|mjs|js|astro|mdx|md|css)$/u;

function walk(path: string): string[] {
  const abs = join(ROOT, path);
  const info = statSync(abs);
  if (info.isFile()) return [path];
  return readdirSync(abs)
    .flatMap((name) => walk(join(path, name)))
    .filter((file) => TEXT_FILE.test(file) && !SKIP_FILE.test(file));
}

const GROUPS = Object.entries(RU_SOURCES).map(([group, paths]) => ({
  group,
  files: paths.flatMap(walk).sort(),
}));
const SCANNED = GROUPS.flatMap((g) => g.files);

function read(file: string): string {
  return readFileSync(join(ROOT, file), 'utf8');
}

/** Each hit as `file:line: excerpt`, so a failure says where to look. */
function hits(file: string, pattern: RegExp, text = read(file)): string[] {
  const out: string[] = [];
  text.split('\n').forEach((line, index) => {
    if (pattern.test(line)) out.push(`${file}:${index + 1}: ${line.trim().slice(0, 120)}`);
  });
  return out;
}

const WITHOUT_NAV = (text: string) => text.split(ASTROFOLIO_NAV_RU).join('');

// «в Льве» as two whole words, any case. `\p{L}` keeps «в» inside another
// word (for example «ив Льве») from matching.
const V_LVE = /(?<![\p{L}\p{N}])в\s+Льве(?![\p{L}\p{N}])/iu;

describe('Russian copy guardrail', () => {
  it('scans every group of Russian sources and finds files in each', () => {
    for (const { group, files } of GROUPS) {
      expect(files.length, group).toBeGreaterThan(0);
    }
    expect(SCANNED).toContain('src/pages/ru/profile/index.astro');
    expect(SCANNED).toContain('src/lib/i18n/ui/ru.ts');
    expect(SCANNED.some((f) => f.startsWith('src/content/learn-i18n/ru/'))).toBe(true);
  });

  it('writes no em dash or en dash in live Russian copy', () => {
    const found = SCANNED.flatMap((file) => hits(file, DASH, WITHOUT_NAV(read(file))));
    expect(found, `${EM_DASH} and ${EN_DASH} are not allowed in Russian copy (RU-COPY-DECK §14.1)`).toEqual([]);
  });

  it('never writes «в Льве»; it is «во Льве»', () => {
    const found = [...SCANNED, ...GRAMMAR_ONLY].flatMap((file) => hits(file, V_LVE));
    expect(found, 'use «во Льве» (RU-COPY-DECK §14.1)').toEqual([]);
  });

  it('matches «в Льве» the way the rule means it', () => {
    expect(V_LVE.test('Солнце в Льве')).toBe(true);
    expect(V_LVE.test('солнце В ЛЬВЕ')).toBe(true);
    expect(V_LVE.test('Солнце  в\tЛьве')).toBe(true);
    expect(V_LVE.test('Солнце во Льве')).toBe(false);
    expect(V_LVE.test('ив Льве')).toBe(false);
    expect(V_LVE.test('в Львёнке')).toBe(false);
  });

  it('finds a dash outside the Astrofolio navigation line and ignores that line', () => {
    expect(DASH.test(`Это ${EM_DASH} пример`)).toBe(true);
    expect(DASH.test(`2${EN_DASH}3 дня`)).toBe(true);
    expect(DASH.test(WITHOUT_NAV(`<p>${ASTROFOLIO_NAV_RU}</p>`))).toBe(false);
    expect(DASH.test(WITHOUT_NAV(`${ASTROFOLIO_NAV_RU}. Ещё ${EM_DASH} одно`))).toBe(true);
  });

  it('keeps the exempt navigation line in step with the navigation itself', () => {
    // If the owner edits the line, this fails: delete the exemption then.
    expect(read('src/components/SiteNav.astro')).toContain(ASTROFOLIO_NAV_RU);
  });

  it('lists known dash debt only while the file still has a dash', () => {
    for (const file of KNOWN_DASH_DEBT) {
      expect(hits(file, DASH).length, `${file} is clean: remove it from KNOWN_DASH_DEBT`).toBeGreaterThan(0);
    }
  });
});

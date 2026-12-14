import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script with no declaration file
import * as check from '../scripts/i18n-staging-check.mjs';

const {
  PAIR_LOCKS,
  SANCTIONED_CATALOG_KEYS,
  analyzeBody,
  burcuProblems,
  checkLocale,
  compileRule,
  copyRuleProblems,
  dashProblems,
  fallWatch,
  glossaryLockProblems,
  glossaryVectorProblems,
  main,
  normalizeHref,
  parseFrontmatter,
  seoProblems,
  sternzeichenProblems,
  surgunProblems,
  trSigns,
  turkishBurcuPageProblems,
  turkishCaseProblems,
} = check;

const GLOSSARY_PATH = 'docs/i18n/staging/tr/glossary.json';
const glossaryText = readFileSync(GLOSSARY_PATH, 'utf8');
const glossary = JSON.parse(glossaryText);
const { all: ALL_SIGNS, required: REQUIRED_SIGNS } = trSigns(glossary);

const rules = (problems: Array<{ rule: string }>) => problems.map((p) => p.rule);
const errors = (problems: Array<{ severity: string }>) => problems.filter((p) => p.severity === 'error');

const tmpRoots: string[] = [];
afterAll(() => {
  for (const dir of tmpRoots) rmSync(dir, { recursive: true, force: true });
});

/** A scratch tree: `staging/<locale>/...` and `content/...` (the English twins). */
function scratch(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'i18n-staging-'));
  tmpRoots.push(root);
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text);
  }
  return { root, stagingRoot: join(root, 'staging'), twinRoot: join(root, 'content') };
}

const page = (front: Record<string, string>, body: string) =>
  `---\n${Object.entries(front).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n${body}\n`;

const ENGLISH_PAIR = page(
  { signs: '[aries, cancer]', title: '"Aries and Cancer compatibility"', description: '"d"', published: '2026-07-05', updated: '2026-07-05' },
  `One of [Aries](/aries/) and [Cancer](/cancer/).

## How this pairing runs

text

## In love

text

## Where it grinds

text

## What makes it last

text`,
);

const TR_PAIR = page(
  {
    signs: '[aries, cancer]',
    title: '"Koç ve Yengeç burcu uyumu"',
    description: '"Koç ve Yengeç aşkta ve uzun vadede nasıl bir araya gelir."',
    published: '2026-12-14',
    updated: '2026-12-14',
    draft: 'true',
  },
  `Biri [Koç burcu](/tr/aries/), öbürü [Yengeç burcu](/tr/cancer/).

## Bu çift nasıl işler

metin

## Aşkta

metin

## Nerede sürtüşme çıkar

metin

## Neyle uzun sürer

metin`,
);

const trTree = (extra: Record<string, string> = {}) =>
  scratch({
    'staging/tr/glossary.json': glossaryText,
    'staging/tr/pairs/aries-cancer.mdx': TR_PAIR,
    'content/pairs/aries-cancer.mdx': ENGLISH_PAIR,
    ...extra,
  });

const checkTr = (tree: ReturnType<typeof scratch>) => checkLocale({ locale: 'tr', stagingRoot: tree.stagingRoot, twinRoot: tree.twinRoot });

describe('dash glyphs', () => {
  it('flags U+2012 to U+2015 and U+2212, with line and column', () => {
    for (const glyph of ['\u2012', '\u2013', '\u2014', '\u2015', '\u2212']) {
      const found = dashProblems(`first\nsecond ${glyph} third`);
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ rule: 'dash', severity: 'error', line: 2 });
      expect(found[0].message).toContain('column 8');
    }
  });

  it('leaves the hyphen-minus, the ellipsis and the Turkish letters alone', () => {
    expect(dashProblems('e-posta - sol-sağ... İkizler, Oğlak, Balık (21 Mart ile 19 Nisan arası)')).toEqual([]);
  });
});

describe('title and description length', () => {
  it('allows 60 and 155 characters and refuses one more', () => {
    expect(seoProblems({ title: 'a'.repeat(60), description: 'b'.repeat(155) })).toEqual([]);
    const over = seoProblems({ title: 'a'.repeat(61), description: 'b'.repeat(156) });
    expect(over.map((p: { field: string }) => p.field)).toEqual(['title', 'description']);
  });

  it('counts characters, not UTF-16 units, so Turkish letters and astral glyphs are one each', () => {
    expect(seoProblems({ title: 'ğ'.repeat(60), description: '😀'.repeat(155) })).toEqual([]);
  });

  it('reports a missing title or description', () => {
    expect(seoProblems({ description: 'x' }).map((p: { field: string }) => p.field)).toEqual(['title']);
    expect(seoProblems({ title: 'x', description: ' ' }).map((p: { field: string }) => p.field)).toEqual(['description']);
  });
});

describe('front matter and body model', () => {
  it('reads quoted strings, flow lists, booleans and a block list of questions', () => {
    const fm = parseFrontmatter(
      `---\nsigns: [libra, sagittarius]\ntitle: "Say \\"hi\\": it's fine"\nflag: false\nfaq:\n  - q: "One?"\n    a: "Yes."\n  - q: 'Two?'\n    a: plain answer\npublished: 2026-12-14\n---\n\nBody\n`,
    );
    expect(fm.data).toMatchObject({
      signs: ['libra', 'sagittarius'],
      title: 'Say "hi": it\'s fine',
      flag: false,
      faq: [{ q: 'One?', a: 'Yes.' }, { q: 'Two?', a: 'plain answer' }],
      published: '2026-12-14',
    });
    expect(fm.bodyStartLine).toBe(12);
    expect(parseFrontmatter('no front matter')).toBeNull();
  });

  it('rejects a front matter line it cannot read', () => {
    expect(() => parseFrontmatter('---\ntitle "x"\n---\n')).toThrow(/front matter line 1/);
  });

  it('finds H2s and links, skips code fences and images, and keeps line numbers', () => {
    const body = '## One\n\n[a\nb](/x/#y) ![img](/i.png)\n\n```\n## Not a heading\n[no](/no/)\n```\n\n### Three\n## Two ##\n';
    const a = analyzeBody(body, 10);
    expect(a.h2).toEqual([{ text: 'One', line: 10 }, { text: 'Two', line: 21 }]);
    expect(a.links).toEqual([{ text: 'a b', href: '/x/#y', line: 12 }]);
    expect(a.copyText.split('\n')).toHaveLength(body.split('\n').length);
  });

  it('removes a locale prefix from a link without touching look-alikes', () => {
    expect(normalizeHref('/tr/aries/', 'tr')).toBe('/aries/');
    expect(normalizeHref('/tr/learn/glossary/#sun', 'tr')).toBe('/learn/glossary/#sun');
    expect(normalizeHref('/tr', 'tr')).toBe('/');
    expect(normalizeHref('/transits/', 'tr')).toBe('/transits/');
    expect(normalizeHref('https://example.org/tr/x', 'tr')).toBe('https://example.org/tr/x');
  });
});

describe('glossary banned terms (Turkish dotted and dotless i)', () => {
  it('passes every vector the glossary carries for its own patterns', () => {
    expect(glossaryVectorProblems(glossary)).toEqual([]);
  });

  it('reports a vector that stops holding', () => {
    const broken = structuredClone(glossary);
    broken.bannedTerms.copyRules.mustMatch.push('hiçbir şey');
    broken.bannedTerms.copyRules.mustNotMatch.push('yatırım');
    expect(glossaryVectorProblems(broken).map((p: { message: string }) => p.message)).toEqual([
      expect.stringContaining('mustMatch vector "hiçbir şey"'),
      expect.stringContaining('mustNotMatch vector "yatırım"'),
    ]);
  });

  it('finds banned terms in dotted and dotless, lower and upper case, with their line', () => {
    const fields = [
      { field: 'body', text: 'temiz satır\nYATIRIM tavsiyesi\nPİYASA ve bahis\nsağlıklı sınırlar, hissetmek, Boğa burcu', line: 20 },
    ];
    const found = copyRuleProblems(fields, glossary);
    expect(found.map((p: { message: string }) => p.message.match(/"([^"]+)"/)[1])).toEqual(['YATIRIM', 'PİYASA', 'bahis']);
    expect(found.map((p: { line: number }) => p.line)).toEqual([21, 22, 22]);
  });

  it('is silent without a glossary', () => {
    expect(copyRuleProblems([{ field: 'body', text: 'yatırım' }], null)).toEqual([]);
  });

  it('compiles with the global flag once', () => {
    expect(compileRule({ source: 'a', flags: 'iug' }).flags).toBe('giu');
    expect(compileRule({ source: 'a', flags: 'iu' }).flags).toBe('giu');
  });
});

describe('Turkish "burcu" rule for Terazi, Yay, Kova and Balık', () => {
  const bad = (text: string) => burcuProblems(text, REQUIRED_SIGNS, ALL_SIGNS).map((p: { name: string }) => p.name);

  it('reads the four required signs from the glossary', () => {
    expect(REQUIRED_SIGNS.map((s: { name: string }) => s.name)).toEqual(['Terazi', 'Yay', 'Kova', 'Balık']);
  });

  it('accepts "X burcu" in any case and any suffix', () => {
    for (const ok of [
      'Terazi burcu',
      'Yay burcunda',
      'Kova burcuna bakış',
      'Balık burcunun hali',
      'TERAZİ BURCU',
      'BALIK BURCU',
      'Terazi  burcu',
      'Koç burcu ve Boğa',
    ]) {
      expect(bad(ok), ok).toEqual([]);
    }
  });

  it('refuses a bare sign, an apostrophe suffix and the everyday spelling of a heading', () => {
    expect(bad('Terazi uyumu')).toEqual(['Terazi']);
    expect(bad("Kova'da Güneş")).toEqual(['Kova']);
    expect(bad('Balık ve Yay')).toEqual(['Yay', 'Balık']); // glossary order, not text order
    expect(bad('TERAZİ')).toEqual(['Terazi']);
    expect(bad('BALIK')).toEqual(['Balık']);
  });

  it('lets one "burcu" close a coordinated list, as the locked pair title does', () => {
    expect(bad('Terazi ve Yay burcu uyumu')).toEqual([]);
    expect(bad('Koç ve Balık burcu uyumu')).toEqual([]);
    expect(bad('Kova ve Kova burcu uyumu')).toEqual([]);
    expect(bad('Terazi, Yay ve Kova burcu')).toEqual([]);
    expect(bad('Terazi ve Yay uyumu')).toEqual(['Terazi', 'Yay']);
    expect(bad('Terazi ve bir rehber burcu')).toEqual(['Terazi']);
  });

  it('skips the everyday nouns written in lower case', () => {
    expect(bad('bir yay gibi gergin, bir kova su, terazi gibi')).toEqual([]);
  });

  it('checks the title, the description and the first link to each sign', () => {
    const analysis = (body: string) => analyzeBody(body, 1);
    const run = (data: Record<string, string>, body: string) =>
      turkishBurcuPageProblems({ data, analysis: analysis(body), glossary }).map((p: { field: string; message: string }) => `${p.field}: ${p.message}`);

    expect(run({ title: 'Terazi burcu', description: 'Yay burcu yazısı' }, '[Terazi burcu](/tr/libra/) ve [Yay burcunda](/tr/sagittarius/)')).toEqual([]);
    expect(run({ title: 'Terazi rehberi', description: 'Kova ve Koç' }, '')).toEqual([
      'title: Terazi in the title must read "Terazi burcu"',
      'description: Kova in the description must read "Kova burcu"',
    ]);
    // the first link decides; a later bare link is not this rule's business
    expect(run({}, '[Kova](/tr/aquarius/) sonra [Kova burcu](/tr/aquarius/)')).toEqual([
      expect.stringContaining('the first link to Kova reads "Kova"'),
    ]);
    expect(run({}, '[Kova burcu](/tr/aquarius/) sonra [Kova](/tr/aquarius/)')).toEqual([]);
    // a link by destination alone, with another word as its text
    expect(run({}, '[rehber](/tr/pisces/)')).toEqual([expect.stringContaining('the first link to Balık reads "rehber"')]);
    // a link to a sign that is not required is left alone
    expect(run({}, '[Koç](/tr/aries/)')).toEqual([]);
  });

  it('falls back to the four names when there is no glossary', () => {
    const { required, all } = trSigns(null);
    expect(required.map((s: { name: string }) => s.name)).toEqual(['Terazi', 'Yay', 'Kova', 'Balık']);
    expect(all).toHaveLength(12);
  });
});

describe('"sürgün" and broken Turkish casing', () => {
  const hits = (text: string) => surgunProblems([{ field: 'body', text }]).length;

  it('refuses sürgün in every case, suffix and spelling', () => {
    for (const text of ['sürgün', 'Sürgün', 'SÜRGÜN', 'sürgünde', 'Sürgünlük', 'surgun', 'SURGUN']) {
      expect(hits(text), text).toBe(1);
    }
  });

  it('accepts the glossary words and unrelated words', () => {
    expect(hits('zararlı, düşüş, yücelim, yönetici, kendi burcunda, zürafa')).toBe(0);
  });

  it('flags the combining dot a default lowercase leaves behind', () => {
    const broken = 'İkizler'.toLowerCase();
    expect(broken).toContain('̇');
    expect(turkishCaseProblems([{ field: 'title', text: broken }])).toHaveLength(1);
    expect(turkishCaseProblems([{ field: 'title', text: 'İkizler'.toLocaleLowerCase('tr') }])).toEqual([]);
  });
});

describe('German Sternzeichen rule for Krebs, Jungfrau and Waage', () => {
  it('asks for Sternzeichen beside each of the three', () => {
    expect(sternzeichenProblems('Mars im Sternzeichen Waage: Wut mit Belegen')).toEqual([]);
    expect(sternzeichenProblems('Waage-Sternzeichen im Überblick')).toEqual([]);
    expect(sternzeichenProblems('STERNZEICHEN KREBS')).toEqual([]);
    expect(sternzeichenProblems('Sonne im Krebs')).toEqual(['Krebs']);
    expect(sternzeichenProblems('Krebs und Jungfrau')).toEqual(['Krebs', 'Jungfrau']);
    expect(sternzeichenProblems('WAAGE')).toEqual(['WAAGE']);
  });

  it('leaves compounds and the other nine signs alone', () => {
    expect(sternzeichenProblems('Krebserkrankung, Waagerechte, Jungfrauengeburt, Widder, Stier, Fische')).toEqual([]);
  });

  it('fails a title or an H2 and only warns on a description or a link text', () => {
    const tree = scratch({
      'staging/de/learn/planets/moon.mdx': page(
        { title: '"Mond im Krebs"', description: '"Der Mond im Krebs"', published: '2026-12-14', updated: '2026-12-14' },
        'Mehr im [Krebs](/de/cancer/).\n\n## Waage und Jungfrau\n\ntext\n',
      ),
      'content/learn/planets/moon.mdx': page(
        { title: '"Moon"', description: '"d"', published: '2026-07-05', updated: '2026-07-05' },
        'More in [Cancer](/cancer/).\n\n## Libra and Virgo\n\ntext\n',
      ),
    });
    const result = checkLocale({ locale: 'de', stagingRoot: tree.stagingRoot, twinRoot: tree.twinRoot });
    const by = (severity: string) => result.problems.filter((p: { severity: string; rule: string }) => p.severity === severity && p.rule === 'sternzeichen');
    expect(by('error').map((p: { field: string }) => p.field)).toEqual(['title', 'h2', 'h2']);
    expect(by('warning').map((p: { field: string }) => p.field)).toEqual(['description', 'link']);
  });
});

describe('German "Fall" watch', () => {
  const watch = (...fields: Array<Record<string, unknown>>) => fallWatch(fields).map((p: { field: string }) => p.field);

  it('warns about an ordinary Fall in a title or H2 that has no dignity word beside it', () => {
    expect(watch({ field: 'title', text: 'Mars im Sternzeichen Waage: Wut, die einen Fall aufbaut', short: true })).toEqual(['title']);
    expect(watch({ field: 'h2', text: 'Der Fall der Venus', short: true })).toEqual(['h2']);
  });

  it('accepts a Fall that sits in a dignity sentence', () => {
    expect(watch({ field: 'title', text: 'Venus im Fall und im Exil', short: true })).toEqual([]);
    expect(watch({ field: 'body', text: 'Der Mond ist in Domizil und Erhöhung. Der Skorpion ist sein Fall.', line: 1 })).toEqual([]);
  });

  it('warns about an ordinary Fall in prose only when the page also uses the dignity Fall', () => {
    const dignity = { field: 'body', text: 'Mars steht im Exil, die Waage ist sein Fall nicht, Krebs aber schon: Fall.', line: 1 };
    const ordinary = { field: 'faq[0].a', text: 'Im Fall von Streit schweigt sie.\nDas ist selten.', line: 3 };
    expect(watch(ordinary)).toEqual([]);
    expect(watch(dignity, ordinary)).toEqual(['faq[0].a']);
  });

  it('does not match Falls, Fälle, Wasserfall or lower-case fall', () => {
    expect(watch({ field: 'title', text: 'Falls du fällst: Fälle, Wasserfall, Zufall, fall', short: true })).toEqual([]);
  });
});

describe('English twin parity', () => {
  it('passes a staged page that mirrors its twin', () => {
    const result = checkTr(trTree());
    expect(result.pages).toBe(1);
    expect(result.problems).toEqual([]);
  });

  it('reports a different number of H2s, FAQ items and links', () => {
    const extraH2 = TR_PAIR.replace('## Aşkta', '## Aşkta\n\nmetin\n\n## Bir fazla');
    const faq = TR_PAIR.replace('draft: true', 'draft: true\nfaq:\n  - q: "S?"\n    a: "C."');
    const link = TR_PAIR.replace('[Yengeç burcu](/tr/cancer/)', 'Yengeç burcu').replace('[Koç burcu](/tr/aries/)', '[Koç burcu](/tr/aries/) [Boğa burcu](/tr/taurus/)');
    const messages = (staged: string) =>
      checkTr(trTree({ 'staging/tr/pairs/aries-cancer.mdx': staged })).problems.filter((p: { rule: string }) => p.rule === 'parity').map((p: { message: string }) => p.message);

    expect(messages(extraH2)).toEqual([expect.stringMatching(/^5 H2s, the English twin has 4/)]);
    expect(messages(faq)).toEqual(['1 FAQ items, the English twin has 0']);
    expect(messages(link)).toEqual(['link /cancer/ of the English twin is missing', 'link /taurus/ is not in the English twin']);
  });

  it('ignores the order of links and compares anchors', () => {
    const swapped = TR_PAIR.replace('[Koç burcu](/tr/aries/), öbürü [Yengeç burcu](/tr/cancer/)', '[Yengeç burcu](/tr/cancer/), öbürü [Koç burcu](/tr/aries/)');
    expect(checkTr(trTree({ 'staging/tr/pairs/aries-cancer.mdx': swapped })).problems).toEqual([]);
    const twinWithAnchor = ENGLISH_PAIR.replace('(/aries/)', '(/aries/#fire)');
    expect(rules(checkTr(trTree({ 'content/pairs/aries-cancer.mdx': twinWithAnchor })).problems)).toEqual(['parity', 'parity']);
  });

  it('reports a page with no English twin, and honours a twin: override', () => {
    const orphan = trTree({ 'staging/tr/pairs/koc-yengec.mdx': TR_PAIR });
    expect(checkTr(orphan).problems.map((p: { message: string }) => p.message)).toEqual([expect.stringContaining('no English twin at')]);
    const named = trTree({ 'staging/tr/pairs/koc-yengec.mdx': TR_PAIR.replace('draft: true', 'draft: true\ntwin: pairs/aries-cancer') });
    expect(checkTr(named).problems).toEqual([]);
  });
});

describe('canonical pair headings and title (docs/i18n/staging/tr/glossary.json)', () => {
  it('holds the locked headings and title pattern in the glossary', () => {
    expect(glossary.pairHeadings.locked).toBe(true);
    expect(glossary.pairHeadings.headings.map((h: { target: string }) => h.target)).toEqual([
      'Bu çift nasıl işler',
      'Aşkta',
      'Nerede sürtüşme çıkar',
      'Neyle uzun sürer',
    ]);
    expect(glossary.pairTitle).toMatchObject({ locked: true, pattern: '{A} ve {B} burcu uyumu' });
    expect(glossary.pairHeadings.headings).toEqual(PAIR_LOCKS.tr.headings);
    expect(glossaryLockProblems(glossary, 'tr')).toEqual([]);
  });

  it('names the same English headings as every English pair page', () => {
    const dir = 'src/content/pairs';
    const files = readdirSync(dir).filter((f) => f.endsWith('.mdx'));
    expect(files).toHaveLength(78);
    const want = glossary.pairHeadings.headings.map((h: { en: string }) => h.en);
    for (const f of files) {
      const fm = parseFrontmatter(readFileSync(join(dir, f), 'utf8'));
      expect(analyzeBody(fm.body).h2.map((h: { text: string }) => h.text), f).toEqual(want);
    }
  });

  it('fits the title of the longest pair inside 60 characters and never leaves a required sign bare', () => {
    const names = Object.values(glossary.signs).map((s: any) => s.target);
    for (const a of names) {
      for (const b of names) {
        const title = glossary.pairTitle.pattern.replace('{A}', a).replace('{B}', b);
        expect(seoProblems({ title, description: 'x' }), title).toEqual([]);
        expect(burcuProblems(title, REQUIRED_SIGNS, ALL_SIGNS), title).toEqual([]);
      }
    }
  });

  it('fails a glossary that drops, edits or unlocks them', () => {
    const edit = (fn: (g: any) => void) => {
      const g = structuredClone(glossary);
      fn(g);
      return glossaryLockProblems(g, 'tr').map((p: { message: string }) => p.message);
    };
    expect(edit((g) => delete g.pairHeadings)).toContain('glossary.json has no pairHeadings.headings');
    expect(edit((g) => delete g.pairTitle)).toContain('glossary.json has no pairTitle.pattern');
    expect(edit((g) => (g.pairHeadings.headings[1].target = 'Aşk'))).toEqual([expect.stringContaining('pairHeadings differs')]);
    expect(edit((g) => g.pairHeadings.headings.pop())).toEqual([expect.stringContaining('pairHeadings differs')]);
    expect(edit((g) => (g.pairTitle.pattern = '{A} ve {B} uyumu'))).toEqual([expect.stringContaining('pairTitle differs')]);
    expect(edit((g) => (g.pairTitle.locked = false))).toEqual(['pairHeadings and pairTitle must carry "locked": true']);
    expect(edit((g) => (g.signs.libra.burcuRequired = 'recommended'))).toEqual(['glossary signs.libra.burcuRequired must stay "required"']);
  });

  it('holds staged pair pages to the headings and the title', () => {
    const lockMessages = (staged: string) =>
      checkTr(trTree({ 'staging/tr/pairs/aries-cancer.mdx': staged })).problems.filter((p: { rule: string }) => p.rule === 'lock').map((p: { message: string }) => p.message);

    expect(lockMessages(TR_PAIR)).toEqual([]);
    expect(lockMessages(TR_PAIR.replace('## Aşkta', '## Aşk'))).toEqual([expect.stringContaining('pair H2s are')]);
    expect(lockMessages(TR_PAIR.replace('## Neyle uzun sürer', '## Neyle uzun sürer ve dahası'))).toEqual([expect.stringContaining('pair H2s are')]);
    expect(lockMessages(TR_PAIR.replace('Koç ve Yengeç burcu uyumu', 'Koç ile Yengeç uyumu'))).toEqual([
      'pair title is "Koç ile Yengeç uyumu"; the locked pattern gives "Koç ve Yengeç burcu uyumu"',
    ]);
    expect(lockMessages(TR_PAIR.replace('Koç ve Yengeç', 'Yengeç ve Koç'))).toEqual([expect.stringContaining('the locked pattern gives "Koç ve Yengeç burcu uyumu"')]);
  });

  it('writes a required sign in the title as the lock and the burcu rule both want it', () => {
    const libra = TR_PAIR.replace('[aries, cancer]', '[libra, sagittarius]').replace('Koç ve Yengeç burcu uyumu', 'Terazi ve Yay burcu uyumu');
    const result = checkTr(
      trTree({
        'staging/tr/pairs/libra-sagittarius.mdx': libra.replaceAll('/tr/aries/', '/tr/libra/').replaceAll('Koç burcu', 'Terazi burcu').replaceAll('/tr/cancer/', '/tr/sagittarius/').replaceAll('Yengeç burcu', 'Yay burcu'),
        'content/pairs/libra-sagittarius.mdx': ENGLISH_PAIR.replace('[aries, cancer]', '[libra, sagittarius]').replaceAll('/aries/', '/libra/').replaceAll('/cancer/', '/sagittarius/'),
      }),
    );
    expect(result.problems).toEqual([]);
  });
});

describe('a whole folder', () => {
  it('reports every rule on one bad page', () => {
    const bad = page(
      { signs: '[libra, sagittarius]', title: `"${'Terazi '.repeat(10)}"`, description: '"Terazi \u2014 Yay, yatırım ve sürgün."', published: '2026-12-14', updated: '2026-12-14' },
      '[Terazi](/tr/libra/)\n\n## Aşkta\n\nBu bir PİYASA.',
    );
    const result = checkTr(
      trTree({
        'staging/tr/pairs/libra-sagittarius.mdx': bad,
        'content/pairs/libra-sagittarius.mdx': ENGLISH_PAIR.replace('[aries, cancer]', '[libra, sagittarius]'),
      }),
    );
    const found = new Set(rules(result.problems));
    for (const rule of ['dash', 'seo', 'copy-rules', 'burcu', 'surgun', 'parity', 'lock']) expect(found.has(rule), rule).toBe(true);
    expect(errors(result.problems).length).toBe(result.problems.length);
  });

  it('checks dashes in every file, and the catalog with its sanctioned keys', () => {
    const catalog = {
      okay: { en: 'x', tr: 'Merhaba' },
      trustWalletNotice: { en: 'x', tr: 'cüzdan ve token' },
      dashed: { en: 'x', tr: 'bir \u2013 iki' },
      banned: { en: 'x', tr: 'PİYASA' },
      exile: { en: 'x', tr: 'Sürgün' },
    };
    const result = checkTr(
      scratch({
        'staging/tr/glossary.json': glossaryText,
        'staging/tr/catalog.json': JSON.stringify(catalog),
        'staging/tr/COPY-DECK.md': 'a \u2014 b',
      }),
    );
    expect(result.problems.map((p: { rule: string; file: string }) => `${p.rule}:${p.file.replace(/^.*\//, '')}`).sort()).toEqual([
      'copy-rules:catalog.json',
      'dash:COPY-DECK.md',
      'dash:catalog.json',
      'surgun:catalog.json',
    ]);
    expect(SANCTIONED_CATALOG_KEYS).toContain('trustWalletNotice');
  });

  it('reports a bad front matter and an .mdx page without one', () => {
    const result = checkTr(
      scratch({
        'staging/tr/glossary.json': glossaryText,
        'staging/tr/learn/a.mdx': '---\ntitle "x"\n---\n',
        'staging/tr/learn/b.mdx': 'no front matter\n',
        'staging/tr/NOTES.md': 'plain notes, not a page\n',
      }),
    );
    expect(result.pages).toBe(2);
    expect(result.problems.map((p: { rule: string }) => p.rule)).toEqual(['frontmatter', 'frontmatter']);
  });

  it('skips banned-term checks without a glossary and says so', () => {
    const result = checkLocale({
      locale: 'de',
      ...scratch({ 'staging/de/REVIEW.md': 'notes' }),
    });
    expect(result.notes).toEqual(['no glossary.json: banned-term and lock checks skipped']);
  });
});

describe('the staging folders in this repository', () => {
  it('has a Turkish folder with no errors and no warnings', () => {
    const result = checkLocale({ locale: 'tr', stagingRoot: 'docs/i18n/staging', twinRoot: 'src/content' });
    expect(result.status).toBe('checked');
    expect(result.problems).toEqual([]);
  });

  it('checks the German folder once it exists', () => {
    const result = checkLocale({ locale: 'de', stagingRoot: 'docs/i18n/staging', twinRoot: 'src/content' });
    if (result.status === 'absent') return;
    expect(errors(result.problems)).toEqual([]);
  });
});

describe('command line', () => {
  const run = (argv: string[]) => {
    const out: string[] = [];
    const errs: string[] = [];
    const code = main(argv, { log: (s: string) => out.push(s), error: (s: string) => errs.push(s) });
    return { code, out: out.join('\n'), errs: errs.join('\n') };
  };

  it('exits 0 on a clean folder and 1 on an error', () => {
    const clean = trTree();
    const ok = run(['--locale', 'tr', '--staging-root', clean.stagingRoot, '--twin-root', clean.twinRoot]);
    expect(ok).toMatchObject({ code: 0 });
    expect(ok.out).toContain('tr: 2 files, 1 pages, 0 errors, 0 warnings');

    const dirty = trTree({ 'staging/tr/NOTES.md': 'x \u2014 y' });
    const bad = run(['--locale', 'tr', '--staging-root', dirty.stagingRoot, '--twin-root', dirty.twinRoot]);
    expect(bad.code).toBe(1);
    expect(bad.errs).toContain('NOTES.md:1  [dash]');
  });

  it('fails on warnings only with --strict', () => {
    const tree = scratch({
      'staging/de/learn/planets/mars.mdx': page(
        { title: '"Mars: ein Fall"', description: '"d"', published: '2026-12-14', updated: '2026-12-14' },
        'text\n',
      ),
      'content/learn/planets/mars.mdx': page({ title: '"Mars"', description: '"d"', published: '2026-07-05', updated: '2026-07-05' }, 'text\n'),
    });
    const args = ['--locale', 'de', '--staging-root', tree.stagingRoot, '--twin-root', tree.twinRoot];
    expect(run(args)).toMatchObject({ code: 0 });
    expect(run(args).out).toContain('1 warnings');
    expect(run([...args, '--strict']).code).toBe(1);
  });

  it('treats a locale asked for by name as required, and skips an absent default', () => {
    const tree = trTree();
    expect(run(['--locale', 'de', '--staging-root', tree.stagingRoot, '--twin-root', tree.twinRoot]).code).toBe(1);
    const both = run(['--staging-root', tree.stagingRoot, '--twin-root', tree.twinRoot]);
    expect(both.code).toBe(0);
    expect(both.out).toContain('de: no staging folder, skipped');
    expect(run(['--staging-root', join(tree.root, 'nowhere')]).code).toBe(1);
  });

  it('prints JSON and refuses unknown arguments', () => {
    const tree = trTree();
    const json = JSON.parse(run(['--json', '--locale', 'tr', '--staging-root', tree.stagingRoot, '--twin-root', tree.twinRoot]).out);
    expect(json).toMatchObject({ errors: 0, warnings: 0, failed: false });
    expect(json.results[0]).toMatchObject({ locale: 'tr', pages: 1 });
    expect(run(['--nope']).code).toBe(2);
  });
});

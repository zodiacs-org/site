import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../src/lib/i18n/ui/en';
import {
  OPTIONAL_SOURCE_ROOTS,
  isGermanSource,
  OWNER_TRUST_CATALOG_KEYS,
  PORTUGUESE_FINANCE,
  PORTUGUESE_SOURCE,
  READ_ONLY_POSTURE,
  extractConsumerFragments,
  findConsumerBoundaryViolations,
  scanConsumerBoundary,
  SOURCE_ROOTS,
} from './consumer-boundary-lib.mjs';

function rules(source, file) {
  return findConsumerBoundaryViolations(source, file).map(({ rule }) => rule);
}

describe('consumer boundary source scanner', () => {
  it('allows only the approved collection description in shared navigation', () => {
    const copy = "---\nconst description = 'Official Zodiac token collection';\n---\n<p>{description}</p>";
    expect(rules(copy, 'src/components/SiteNav.astro')).toEqual([]);
    expect(rules(copy, 'src/pages/index.astro').length).toBeGreaterThan(0);
    expect(rules(copy.replace('Official Zodiac token collection', 'Buy an official Zodiac token'), 'src/components/SiteNav.astro').length).toBeGreaterThan(0);
  });

  it('allows the exact owner-approved trust statement only on its catalog key', () => {
    const statement = 'Our astrology tools and guides are free, with no signup required. Zodiacs.org also operates Astrofolio, the Zodiac token collection.';
    const catalog = `const en = { trustFreeAnswer: ${JSON.stringify(statement)} };`;
    expect(rules(catalog, 'src/lib/i18n/ui/en.ts')).toEqual([]);
    expect(rules(catalog.replace('trustFreeAnswer', 'hero'), 'src/lib/i18n/ui/en.ts').length).toBeGreaterThan(0);
    expect(rules(catalog.replace('the Zodiac token collection.', 'the Zodiac token collection. Buy today.'), 'src/lib/i18n/ui/en.ts').length).toBeGreaterThan(0);
  });

  it('checks the Chinese collection wording against its approved copy', () => {
    for (const description of ['十二星座官方代币收藏（英文）', '十二星座官方代幣收藏（英文）']) {
      const copy = `---\nconst description = '${description}';\n---\n<p>{description}</p>`;
      expect(rules(copy, 'src/components/SiteNav.astro')).toEqual([]);
      expect(rules(copy, 'src/pages/zh-hans/learn/chinese-zodiac/index.astro').length).toBeGreaterThan(0);
      expect(rules(copy.replace('收藏', '收藏，立即购买'), 'src/components/SiteNav.astro').length).toBeGreaterThan(0);
    }
    for (const [file, name, statement] of [
      ['src/lib/i18n/ui/zh-hans.ts', 'zhHans', '本站的占星工具和指南全部免费，无需注册。Zodiacs.org 同时运营十二星座代币收藏 Astrofolio。'],
      ['src/lib/i18n/ui/zh-hant.ts', 'zhHant', '本站的占星工具和指南全部免費，無須註冊。Zodiacs.org 同時經營十二星座代幣收藏 Astrofolio。'],
    ]) {
      const catalog = `const ${name} = { trustFreeAnswer: ${JSON.stringify(statement)} };`;
      expect(rules(catalog, file)).toEqual([]);
      expect(rules(catalog.replace('trustFreeAnswer', 'footerTag'), file).length).toBeGreaterThan(0);
      expect(rules(catalog.replace('Astrofolio。', 'Astrofolio，加密货币。'), file).length).toBeGreaterThan(0);
    }
  });

  it('reads visible Astro copy and frontmatter strings without treating comments as copy', () => {
    const source = `---
const description = 'A free astrology calculator.';
// official Zodiac token belongs in the wing
---
<main><p>Meet the official Zodiac token.</p></main>
<style>/* crypto market */</style>`;
    const violations = findConsumerBoundaryViolations(source, 'src/pages/example/index.astro');
    expect(violations.map(({ match }) => match)).toContain('official Zodiac token');
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.every(({ text }) => text.includes('Meet the official Zodiac token.'))).toBe(true);
  });

  it.each([
    ['src/islands/Example.tsx', 'export const View = () => <p>A crypto market shortcut.</p>;'],
    ['src/lib/email/example.ts', "export const body = 'Buy this Zodiac token today.';"],
    ['src/lib/share-card.ts', "export const footer = 'Trade the Zodiac token.';"],
    ['src/server/chart-preview.ts', "export const footer = 'Trade the Zodiac token.';"],
    ['api/example.ts', "export const errorMessage = 'The token market is ready.';"],
    ['src/content/example.mdx', 'A memecoin does not belong in this guide.'],
    ['src/data/example.json', '{"description":"Official Zodiac token"}'],
  ])('detects seeded audience copy in %s', (file, source) => {
    expect(findConsumerBoundaryViolations(source, file).length).toBeGreaterThan(0);
  });

  it.each([
    ['en', '<p>Read the token details.</p>'],
    ['es', '<p>Compra este token oficial en el mercado de criptomonedas.</p>'],
    ['pt', '<p>Compre este token oficial no mercado de criptomoedas.</p>'],
    ['it', '<p>Acquista questo token ufficiale nel mercato delle criptovalute.</p>'],
    ['fr', '<p>Achetez ce jeton officiel sur le marché des cryptomonnaies.</p>'],
    ['ru', '<p>Купите официальный токен на рынке криптовалют.</p>'],
  ])('rejects visible %s token, market, or crypto copy', (locale, source) => {
    expect(findConsumerBoundaryViolations(source, `src/pages/${locale}/example.astro`).length)
      .toBeGreaterThan(0);
  });

  it('does not confuse identifiers, comments, module names, or auth-token errors with audience copy', () => {
    const source = `
      import { createHash } from 'node:crypto';
      // official Zodiac token and market desk
      const marketToken = 'expired session token';
      export function tokenFromBody() { return marketToken; }
    `;
    expect(findConsumerBoundaryViolations(source, 'api/session.ts')).toEqual([]);
    expect(findConsumerBoundaryViolations("throw new Error('web-crypto-unavailable')", 'src/lib/hash.ts')).toEqual([]);
    expect(findConsumerBoundaryViolations("export const copy = 'Elle peut marcher ici.'", 'src/data/fr-guides.ts')).toEqual([]);
    expect(findConsumerBoundaryViolations('<p>A sessão permanece criptografada.</p>', 'src/pages/pt/profile/index.astro')).toEqual([]);
    expect(findConsumerBoundaryViolations("throw new Error('Invalid positions-only chart token.')", 'api/calendar/transits.ts')).toEqual([]);
    expect(findConsumerBoundaryViolations("throw new Error('Official Zodiac token market.')", 'api/calendar/transits.ts').length).toBeGreaterThan(0);
  });

  it('keeps legal disclosure narrow instead of exempting a whole legal page', () => {
    const defensive = '<p>Digital assets can be volatile, may have no buyers, and can fall to zero market value.</p>';
    expect(findConsumerBoundaryViolations(defensive, 'src/pages/terms/index.astro')).toEqual([]);

    const seededPromotion = '<p>Buy this official Zodiac token today.</p>';
    expect(rules(seededPromotion, 'src/pages/terms/index.astro')).toContain('token or coin vocabulary');

    const negationDecoy = '<p>No signup. Buy this official Zodiac token today.</p>';
    expect(rules(negationDecoy, 'src/pages/terms/index.astro')).toContain('token or coin vocabulary');

    expect(rules('<p>No signup. Meet the official Zodiac token.</p>', 'src/pages/terms/index.astro'))
      .toContain('token or coin vocabulary');
    expect(rules('<p>This is not advice. The official Zodiac token is exciting.</p>', 'src/pages/terms/index.astro'))
      .toContain('token or coin vocabulary');
  });

  it('allows only the keyed operator disclosure to state the redirect relationship', () => {
    const disclosure = `export const EN = {
      'disclosure.operatorStatement': 'Operator update: astrofolio.xyz redirects to the official public Astrofolio experience at zodiacs.org/astrofolio and is not a separate surface.',
      'home.hero': 'A free birth chart.',
    };`;
    expect(findConsumerBoundaryViolations(disclosure, 'src/strings/en.mjs')).toEqual([]);

    const leak = `export const EN = {
      'home.hero': 'Visit astrofolio.xyz for its official Zodiac token market.',
    };`;
    const violations = findConsumerBoundaryViolations(leak, 'src/strings/en.mjs');
    expect(violations.map(({ rule }) => rule)).toContain('external wing or acquisition destination');
    expect(violations.map(({ rule }) => rule)).toContain('token or coin vocabulary');

    const unrelatedCatalog = `export const COPY = {
      'disclosure.operatorStatement': 'Visit the crypto market.',
    };`;
    expect(findConsumerBoundaryViolations(unrelatedCatalog, 'src/lib/email/copy.ts').length).toBeGreaterThan(0);

    const acquisitionVenue = `export const EN = {
      'disclosure.operatorStatement': 'astrofolio.xyz redirects to zodiacs.org/astrofolio. Visit jup.ag for details.',
    };`;
    expect(rules(acquisitionVenue, 'src/strings/en.mjs'))
      .toContain('external wing or acquisition destination');

    const promotionalDisclosure = `export const EN = {
      'disclosure.foo': 'Buy the official Zodiac token today.',
    };`;
    expect(rules(promotionalDisclosure, 'src/strings/en.mjs'))
      .toContain('token or coin vocabulary');

    const approvedKeyPromotion = `export const EN = {
      'disclosure.tradeStatement': 'Buy the official Zodiac token today.',
    };`;
    expect(rules(approvedKeyPromotion, 'src/strings/en.mjs'))
      .toContain('token or coin vocabulary');
  });

  it('recognizes defensive legal copy in released locales without exempting promotion', () => {
    const defensive = '<p>Le fournisseur blockchain ne reçoit pas les données de naissance.</p>';
    expect(findConsumerBoundaryViolations(defensive, 'src/pages/fr/privacy/index.astro')).toEqual([]);

    const seededPromotion = '<p>Achetez le token officiel sur le crypto market.</p>';
    expect(findConsumerBoundaryViolations(seededPromotion, 'src/pages/fr/privacy/index.astro').length).toBeGreaterThan(0);
  });

  it('rejects acquisition venues even when the link sits in a legal page', () => {
    const source = '<p>We do not operate this venue. <a href="https://jup.ag/">Open it</a>.</p>';
    expect(rules(source, 'src/pages/terms/index.astro')).toContain('external wing or acquisition destination');
  });

  it('pins sanctioned internal bridges and rejects the same link elsewhere', () => {
    const bridge = '<a href={`/registry/${slug}/`}>View the record</a>';
    expect(findConsumerBoundaryViolations(bridge, 'src/components/CollectBand.astro')).toEqual([]);
    expect(rules(bridge, 'src/lib/email/daily.ts')).toContain('unsanctioned wing link');
    expect(rules('<a href="/terminal/markets/">Trade</a>', 'src/components/CollectBand.astro'))
      .toContain('unsanctioned wing link');
    expect(rules('<a href="/sdk/">SDK</a>', 'src/pages/about/index.astro'))
      .toContain('unsanctioned wing link');

    const secondLink = `export const links = '/registry/\${slug}/ then /terminal/markets/';`;
    expect(rules(secondLink, 'src/components/CollectBand.astro'))
      .toContain('unsanctioned wing link');

    expect(findConsumerBoundaryViolations('<a href="/astrofolio/">Astrofolio</a>', 'src/components/SiteFooter.astro'))
      .toEqual([]);
    expect(findConsumerBoundaryViolations('<a href="/astrofolio/">Explore Astrofolio</a>', 'src/pages/bio/index.astro'))
      .toEqual([]);
    expect(findConsumerBoundaryViolations('<a href="/astrofolio/how-to-buy/">Eligibility terms</a>', 'src/pages/terms/index.astro'))
      .toEqual([]);
    expect(findConsumerBoundaryViolations("const route = '/sdk/';", 'src/pages/sitemap.xml.ts'))
      .toEqual([]);
    expect(findConsumerBoundaryViolations('<a href="/thesis/">Thesis</a>', 'src/components/SiteFooter.astro'))
      .toEqual([]);
    expect(rules('<a href="/thesis/">Thesis</a>', 'src/pages/index.astro'))
      .toContain('unsanctioned wing link');
    expect(rules('<a href="/thesis/">Thesis</a>', 'src/components/SiteNav.astro'))
      .toContain('unsanctioned wing link');
    expect(rules('<a href="/terminal/">Terminal</a>', 'src/components/SiteFooter.astro'))
      .toContain('unsanctioned wing link');
    expect(rules('<a href="/registry">Record</a>', 'src/pages/example.astro'))
      .toContain('unsanctioned wing link');
    expect(rules('<a href="/registry?x=1">Record</a>', 'src/pages/example.astro'))
      .toContain('unsanctioned wing link');
  });

  it('limits the developer SDK bridge to two exact pages and approved references', () => {
    for (const file of ['src/pages/developers/index.astro', 'src/pages/developers/support/index.astro']) {
      expect(findConsumerBoundaryViolations('<a href="/sdk/">Optional ownership SDK</a>', file)).toEqual([]);
      for (const href of ['/sdk/market/', '/terminal/', '/registry/', '/astrofolio/how-to-buy/']) {
        expect(rules(`<a href="${href}">Reference</a>`, file)).toContain('unsanctioned wing link');
      }
      expect(rules('<p>Use the crypto market.</p>', file)).toContain('market vocabulary');
      expect(rules('<a href="https://jup.ag/">Open</a>', file)).toContain('external wing or acquisition destination');
    }
    expect(findConsumerBoundaryViolations('<a href="/sdk/engine/">API reference</a>', 'src/pages/developers/support/index.astro')).toEqual([]);
    expect(rules('<a href="/sdk/engine/">API reference</a>', 'src/pages/developers/index.astro')).toContain('unsanctioned wing link');
    for (const file of ['src/pages/developers/examples/index.astro', 'src/pages/developers/support/other.astro', 'src/pages/about/index.astro']) {
      expect(rules('<a href="/sdk/">SDK</a>', file)).toContain('unsanctioned wing link');
    }
  });

  it('recognizes only the Node hashing import in the displayed starter setup', () => {
    const block = (code, name = 'setup') => `---\nconst ${name} = \`node <<'JS'\n${code}\nJS\`;\n---\n<pre>{${name}}</pre>`;
    const file = 'src/pages/developers/examples/index.astro';
    const moduleImport = "import { createHash } from 'node:crypto';";
    expect(findConsumerBoundaryViolations(block(moduleImport), file)).toEqual([]);
    expect(rules(block(moduleImport + "\nconsole.log('Use the crypto market');"), file)).toContain('market vocabulary');
    expect(rules(block(moduleImport + "\nconsole.log('/registry/');"), file)).toContain('unsanctioned wing link');
    expect(rules(block(moduleImport, 'promotion'), file)).toContain('crypto vocabulary');
    expect(rules(block(moduleImport), 'src/pages/index.astro')).toContain('crypto vocabulary');
    expect(rules(block("import { x } from 'node:crypto-market';"), file)).toContain('crypto vocabulary');
  });

  it('finds raw and fenced MDX wing links before stripping markup', () => {
    expect(rules('<a href="/registry/">Record</a>', 'src/content/example.mdx'))
      .toContain('unsanctioned wing link');
    expect(rules('```md\n[Record](/registry/)\n```', 'src/content/example.mdx'))
      .toContain('unsanctioned wing link');
  });

  it('preserves exactly the required read-only posture without creating a free-form bypass', () => {
    expect(findConsumerBoundaryViolations(READ_ONLY_POSTURE, 'public/llms.txt')).toEqual([]);
    const seeded = READ_ONLY_POSTURE.replace('Optional market context', 'A crypto market shortcut');
    expect(findConsumerBoundaryViolations(seeded, 'public/llms.txt').length).toBeGreaterThan(0);
  });

  it('extracts TSX, Astro, MDX, and JSON values as source-located fragments', () => {
    expect(extractConsumerFragments('<p>One market.</p>', 'src/pages/a.astro')[0]).toMatchObject({ kind: 'visible', line: 1 });
    expect(extractConsumerFragments('export const x = <p>One market.</p>', 'src/islands/a.tsx').some(({ text }) => text.includes('One market.'))).toBe(true);
    expect(extractConsumerFragments('One market.', 'src/content/a.mdx')[0]).toMatchObject({ kind: 'visible', line: 1 });
    expect(extractConsumerFragments('{"copy":"One market."}', 'src/data/a.json')[0]).toMatchObject({ key: 'copy', line: 1 });
  });

  it('fails a seeded full-tree source while keeping Registry exclusions exact', async () => {
    const repo = await mkdtemp(join(tmpdir(), 'consumer-boundary-'));
    try {
      // Seeded from the scanner's own root list, plus the subdirectories these
      // assertions need. A hand-kept copy here drifted the first time a root
      // was added and failed with ENOENT rather than a boundary result.
      for (const root of [...SOURCE_ROOTS, 'src/data/registry-research', 'src/lib/email', 'public']) {
        await mkdir(join(repo, root), { recursive: true });
      }
      await writeFile(join(repo, 'public/llms.txt'), 'Free astrology tools.');
      await writeFile(join(repo, 'src/data/registry-research/drafts.json'), '{"copy":"Official Zodiac token market"}');
      await writeFile(join(repo, 'src/data/registry-research/unreviewed.json'), '{"copy":"Official Zodiac token market"}');
      await writeFile(join(repo, 'src/lib/email/example.ts'), "export const body = 'Buy this Zodiac asset.';");

      const { violations } = await scanConsumerBoundary(repo);
      expect(violations.some(({ file }) => file === 'src/lib/email/example.ts')).toBe(true);
      expect(violations.some(({ file }) => file === 'src/data/registry-research/unreviewed.json')).toBe(true);
      expect(violations.some(({ file }) => file === 'src/data/registry-research/drafts.json')).toBe(false);
    } finally {
      await rm(repo, { force: true, recursive: true });
    }
  });

  it('holds every exempted catalog key to a key that still exists in the English UI catalog', () => {
    // The trust exemption is by exact key, in every locale's catalog. A key that
    // is renamed or retired in en.ts must not leave an exemption behind that
    // quietly waves through whatever is later written under that name.
    expect(OWNER_TRUST_CATALOG_KEYS.length).toBeGreaterThan(0);
    expect(new Set(OWNER_TRUST_CATALOG_KEYS).size).toBe(OWNER_TRUST_CATALOG_KEYS.length);
    const missing = OWNER_TRUST_CATALOG_KEYS.filter((key) => !Object.hasOwn(en, key));
    expect(missing).toEqual([]);
    for (const key of OWNER_TRUST_CATALOG_KEYS) expect(typeof en[key]).toBe('string');
  });

  it('exempts each catalog key in every locale and nothing renamed or unlisted', () => {
    const locales = [
      ['en', 'src/lib/i18n/ui/en.ts'], ['es', 'src/lib/i18n/ui/es.ts'], ['pt', 'src/lib/i18n/ui/pt.ts'],
      ['fr', 'src/lib/i18n/ui/fr.ts'], ['it', 'src/lib/i18n/ui/it.ts'], ['ru', 'src/lib/i18n/ui/ru.ts'],
      ['de', 'src/lib/i18n/ui/de.ts'],
      ['zhHans', 'src/lib/i18n/ui/zh-hans.ts'], ['zhHant', 'src/lib/i18n/ui/zh-hant.ts'],
    ];
    const token = 'Zodiac token';
    for (const [name, file] of locales) {
      // Not the approved sentence, so the exemption must not apply to it...
      for (const key of OWNER_TRUST_CATALOG_KEYS) {
        expect(rules(`const ${name} = { ${key}: ${JSON.stringify(`The official ${token} collection.`)} };`, file).length).toBeGreaterThan(0);
      }
      // ...and a key outside the list is never exempt, even with a listed key's name as a prefix.
      expect(rules(`const ${name} = { ${OWNER_TRUST_CATALOG_KEYS[0]}Old: "The official ${token} collection." };`, file).length).toBeGreaterThan(0);
    }
  });

  describe('Portuguese finance and betting false friends', () => {
    const PT_PAGE = 'src/pages/pt/example/index.astro';
    const ptRules = (text, file = PT_PAGE) => rules(`<p>${text}</p>`, file);

    it.each([
      ['mercado', 'O mercado de ações fechou em alta.', 'token, market, or crypto vocabulary'],
      ['mercado', 'Veja o mercado financeiro hoje.', 'token, market, or crypto vocabulary'],
      ['lastro', 'Um token com lastro em dólar.', 'Portuguese backing vocabulary'],
      ['lastro', 'Cada moeda tem lastro em ouro.', 'Portuguese backing vocabulary'],
      ['lastro', 'Ativos lastreados em reservas.', 'Portuguese backing vocabulary'],
      ['juros', 'A taxa de juros subiu este mês.', 'Portuguese interest vocabulary'],
      ['juros', 'O saldo rende juros compostos.', 'Portuguese interest vocabulary'],
      ['juros', 'Você paga juros de 2% ao mês.', 'Portuguese interest vocabulary'],
      ['taxa de câmbio', 'Confira a taxa de câmbio do dia.', 'Portuguese exchange-rate vocabulary'],
      ['taxa de câmbio', 'As taxas de cambio mudam todo dia.', 'Portuguese exchange-rate vocabulary'],
      ['aposta', 'Faça sua aposta na casa de apostas.', 'Portuguese betting vocabulary'],
      ['aposta', 'Dicas de apostas esportivas para hoje.', 'Portuguese betting vocabulary'],
      ['aposta', 'Quem aposta em ações precisa de calma.', 'Portuguese betting vocabulary'],
      ['aposta', 'Vale apostar na bolsa neste trânsito?', 'Portuguese betting vocabulary'],
      ['garantia', 'Há garantia de retorno neste período.', 'Portuguese return-guarantee vocabulary'],
      ['garantia', 'Lucro garantido para o seu signo.', 'Portuguese return-guarantee vocabulary'],
      ['garantia', 'Rendimentos garantidos em Touro.', 'Portuguese return-guarantee vocabulary'],
    ])('rejects %s: "%s"', (_, text, rule) => {
      expect(ptRules(text)).toContain(rule);
    });

    it.each([
      // The figurative uses that live pages carry today (src/content/pairs-i18n/pt,
      // src/content/learn-i18n/pt, src/data/pt-guides.ts).
      ['juros', 'Tudo o que se investe agora volta depois, com juros.'],
      ['juros', 'Ela rende juros.'],
      ['juros', 'Essa profundidade rende juros em confiança.'],
      ['lastro', 'O lastro discreto de anos de planejamento.'],
      ['lastro', 'A Lua é o lastro. As emoções vêm depois.'],
      ['lastro', 'Cada decisão é lastro para a próxima.'],
      ['aposta', 'A Libra aprende a discordar na hora, começando por apostas pequenas.'],
      ['aposta', 'Duas pessoas orgulhosas vão apostar corrida até a porta.'],
      ['aposta', 'Precisa de um compromisso fixo com a honestidade: aposta nela.'],
      ['garantia', 'Uma data, para estes dois, é quase uma garantia.'],
      ['garantia', 'Câncer precisa de garantias oferecidas antes de arriscar.'],
      ['garantia', 'Capricórnio protege garantindo que o plano segue em frente.'],
      ['garantia', 'Nenhuma data é garantia de que o dia será bom.'],
      ['garantia', 'A diversão garantida do trio.'],
      ['câmbio', 'Uma troca de câmbio de marcha na rotina.'],
    ])('keeps the everyday %s sense clear: "%s"', (_, text) => {
      expect(ptRules(text)).toEqual([]);
    });

    it('reads Portuguese sources only, so other locales and English keep their words', () => {
      const text = 'A taxa de juros e a taxa de câmbio.';
      expect(ptRules(text)).toContain('Portuguese interest vocabulary');
      for (const file of ['src/pages/es/example/index.astro', 'src/pages/example/index.astro', 'src/pages/fr/example/index.astro']) {
        expect(ptRules(text, file)).toEqual([]);
      }
      for (const file of [
        'src/pages/pt/learn/example.astro',
        'src/content/pairs-i18n/pt/aries-taurus.mdx',
        'src/content/learn-i18n/pt/rising/aries.mdx',
        'src/locale-pages/pt/example.ts',
        'src/lib/i18n/ui/pt.ts',
        'src/strings/additions.pt.mjs',
        'src/data/pt-guides.ts',
        'src/lib/locale-expansion/horoscope/pt.ts',
      ]) {
        expect(PORTUGUESE_SOURCE.test(file), file).toBe(true);
      }
      for (const file of ['src/pages/pt-example/index.astro', 'src/lib/i18n/ui/es.ts', 'src/content/pairs-i18n/es/aries-taurus.mdx', 'src/lib/opt.ts']) {
        expect(PORTUGUESE_SOURCE.test(file), file).toBe(false);
      }
    });

    it('catches the words in MDX prose and catalog strings, not only Astro markup', () => {
      expect(rules('A taxa de câmbio do dia.', 'src/content/pairs-i18n/pt/aries-taurus.mdx')).toContain('Portuguese exchange-rate vocabulary');
      expect(rules("export const copy = { a: 'Lucro garantido hoje.' };", 'src/data/pt-guides.ts')).toContain('Portuguese return-guarantee vocabulary');
    });

    it('does not turn legal disclosure copy into a violation', () => {
      const disclosure = '<p>Não há garantia de retorno e a perda do valor pode ocorrer; o fornecedor independente não se responsabiliza.</p>';
      expect(findConsumerBoundaryViolations(disclosure, 'src/pages/pt/disclosure/index.astro')).toEqual([]);
      // Only a defensive sentence on a legal page; the same words as a promise, or on any other page, still fail.
      expect(ptRules('Lucro garantido para o seu signo.', 'src/pages/pt/terms/index.astro')).toContain('Portuguese return-guarantee vocabulary');
      expect(ptRules('Não há garantia de retorno.', 'src/pages/pt/learn/example.astro')).toContain('Portuguese return-guarantee vocabulary');
    });

    it('names every pattern once, each with a vector above', () => {
      expect(PORTUGUESE_FINANCE.map(([rule]) => rule)).toEqual([
        'Portuguese backing vocabulary',
        'Portuguese interest vocabulary',
        'Portuguese exchange-rate vocabulary',
        'Portuguese betting vocabulary',
        'Portuguese return-guarantee vocabulary',
      ]);
    });

    it('scans a seeded Portuguese page the full-tree scan would otherwise skip', async () => {
      const repo = await mkdtemp(join(tmpdir(), 'consumer-boundary-pt-'));
      try {
        for (const root of [...SOURCE_ROOTS, 'src/pages/pt/example', 'public']) await mkdir(join(repo, root), { recursive: true });
        await writeFile(join(repo, 'public/llms.txt'), 'Free astrology tools.');
        await writeFile(join(repo, 'src/pages/pt/example/index.astro'), '<p>Confira a taxa de câmbio do dia.</p>');
        await writeFile(join(repo, 'src/pages/pt/example/ok.astro'), '<p>Uma data, quase uma garantia, com juros.</p>');
        const { violations } = await scanConsumerBoundary(repo);
        expect(violations.map(({ file, rule }) => `${file}:${rule}`)).toEqual([
          'src/pages/pt/example/index.astro:Portuguese exchange-rate vocabulary',
        ]);
      } finally {
        await rm(repo, { force: true, recursive: true });
      }
    });
  });

  it('pins the Packet C consumer copy and llms boundary', async () => {
    const [about, terms, llms, llmsFull] = await Promise.all([
      readFile(new URL('../src/pages/about/index.astro', import.meta.url), 'utf8'),
      readFile(new URL('../src/pages/terms/index.astro', import.meta.url), 'utf8'),
      readFile(new URL('../public/llms.txt', import.meta.url), 'utf8'),
      readFile(new URL('../public/llms-full.txt', import.meta.url), 'utf8'),
    ]);

    expect(about).not.toMatch(/astrofolio\.xyz|official Zodiac token|market desk/iu);
    expect(terms).not.toContain('astrofolio.xyz');

    const pointer = 'Read-only Registry and developer context: https://zodiacs.org/llms-full.txt';
    expect(llms.split(pointer)).toHaveLength(2);
    const consumerLead = llms.slice(0, llms.indexOf(pointer));
    expect(consumerLead).not.toMatch(/Astrofolio|Terminal|official Zodiac token|market desk|simple guide to buying/iu);
    expect(llms.split(READ_ONLY_POSTURE)).toHaveLength(2);

    expect(llmsFull).toContain('a simple guide to buying');
    expect(llmsFull).toContain('a "{sign} token" or "{sign} coin"');
  });
});

describe('German consumer boundary (R0, ZOD-510)', () => {
  const glossary = JSON.parse(readFileSync(new URL('../docs/i18n/staging/de/glossary.json', import.meta.url), 'utf8'));
  const germanRules = glossary.bannedTerms.consumerBoundary.rules;
  const page = 'src/locale-pages/de/example.astro';
  const germanRuleNames = (source, file = page) => rules(source, file).filter((rule) => rule.startsWith('German '));

  it('knows which files are German sources', () => {
    for (const file of [
      'src/lib/i18n/ui/de.ts',
      'src/strings/seo.de.mjs',
      'src/strings/additions.de.mjs',
      'src/lib/locale-expansion/horoscope/de.ts',
      'src/lib/yearbook/copy-de.ts',
      'src/content/guides/de/aries.md',
      'src/data/de-cities.json',
      'src/locale-pages/de/birth-chart.astro',
      'src/pages/de/index.astro',
    ]) expect(isGermanSource(file), file).toBe(true);
    for (const file of [
      'src/lib/i18n/ui/en.ts',
      'src/data/people.json',
      'src/components/SiteNav.astro',
      'src/lib/i18n/ui/delta.ts',
      'src/pages/developers/index.astro',
      'src/locale-pages/es/index.astro',
    ]) expect(isGermanSource(file), file).toBe(false);
  });

  it.each(germanRules)('$rule: matches every must-match vector in visible German copy', ({ rule, mustMatch }) => {
    for (const text of mustMatch) {
      expect(germanRuleNames(`<p>${text}</p>`), text).toContain(rule);
    }
  });

  it.each(germanRules)('$rule: leaves every must-not-match vector alone', ({ rule, mustNotMatch }) => {
    for (const text of mustNotMatch) {
      expect(germanRuleNames(`<p>${text}</p>`), text).not.toContain(rule);
    }
  });

  it('runs the German patterns on German sources only', () => {
    expect(germanRuleNames('<p>Der Aktienmarkt</p>', 'src/pages/index.astro')).toEqual([]);
    expect(rules('{"name":"MarkTwain"}', 'src/data/people.json')).toEqual([]);
    expect(germanRuleNames('<p>Der Aktienmarkt</p>')).toContain('German token, wallet, market or crypto vocabulary');
  });

  it('reads German Astro expression props as well as plain HTML', () => {
    const source = "---\nimport Card from '../Card.astro';\n---\n<Card title={'Aktienmarkt'} />\n<Card label={`Verbinde deine Wallet`} />\n<Card title={'Dein Geburtshoroskop'} />";
    const violations = findConsumerBoundaryViolations(source, page);
    expect(violations.map(({ match }) => match)).toEqual(expect.arrayContaining(['Aktienmarkt', 'Wallet']));
    expect(violations.every(({ text }) => text !== 'Dein Geburtshoroskop')).toBe(true);
    // The same expressions in an English source are not German copy.
    expect(germanRuleNames(source, 'src/components/Example.astro')).toEqual([]);
  });

  it('exempts only the named wing keys of the German catalog, by exact file and key', () => {
    const entries = JSON.parse(readFileSync(new URL('../docs/i18n/staging/de/catalog.json', import.meta.url), 'utf8'));
    const notice = entries.trustWalletNotice.de;
    for (const key of ['trustWalletNotice', 'trustAddressGuide', 'footerCollectNote']) {
      const changed = `const de = { ${key}: ${JSON.stringify(entries[key].de + ' Kryptoblockchain')} };`;
      expect(germanRuleNames(changed, 'src/lib/i18n/ui/de.ts')).toContain('German chain or exchange vocabulary');
    }
    const catalog = `const de = { trustWalletNotice: ${JSON.stringify(notice)} };`;
    expect(rules(catalog, 'src/lib/i18n/ui/de.ts')).toEqual([]);
    expect(germanRuleNames(catalog.replace('trustWalletNotice', 'footerTag'), 'src/lib/i18n/ui/de.ts')).toContain('German token, wallet, market or crypto vocabulary');
    expect(germanRuleNames(catalog, 'src/strings/seo.de.mjs')).toContain('German token, wallet, market or crypto vocabulary');
    const guide = 'const de = { trustAddressGuide: "So kaufst du einen Zodiac" };';
    expect(rules(guide, 'src/lib/i18n/ui/de.ts')).toEqual([]);
    expect(germanRuleNames(guide.replace('trustAddressGuide', 'heroTitle'), 'src/lib/i18n/ui/de.ts')).toContain('German acquisition vocabulary');
  });

  it('allows the proposed German trust statement only on its key and only word for word', () => {
    const statement = 'Unsere Astrologie-Werkzeuge und Ratgeber sind kostenlos und ohne Anmeldung nutzbar. Zodiacs.org betreibt außerdem Astrofolio, die Sammlung der Zodiac-Token.';
    const catalog = `const de = { trustFreeAnswer: ${JSON.stringify(statement)} };`;
    expect(rules(catalog, 'src/lib/i18n/ui/de.ts')).toEqual([]);
    expect(rules(catalog.replace('trustFreeAnswer', 'footerTag'), 'src/lib/i18n/ui/de.ts').length).toBeGreaterThan(0);
    expect(rules(catalog.replace('Zodiac-Token.', 'Zodiac-Token. Jetzt Token kaufen.'), 'src/lib/i18n/ui/de.ts').length).toBeGreaterThan(0);
  });

  it('allows the proposed German Astrofolio description only in the navigation', () => {
    const copy = "---\nconst description = 'Offizielle Sammlung der Zodiac-Token (auf Englisch)';\n---\n<p>{description}</p>";
    expect(rules(copy, 'src/components/SiteNav.astro')).toEqual([]);
    expect(rules(copy, 'src/pages/index.astro').length).toBeGreaterThan(0);
    expect(rules(copy, page).length).toBeGreaterThan(0);
    expect(rules(copy.replace('(auf Englisch)', '(jetzt kaufen)'), 'src/components/SiteNav.astro').length).toBeGreaterThan(0);
  });

  it('scans the whole tree with and without src/locale-pages/de/, and never skips German-only wording', async () => {
    expect(OPTIONAL_SOURCE_ROOTS).toContain('src/locale-pages/de');
    const repo = await mkdtemp(join(tmpdir(), 'consumer-boundary-de-'));
    try {
      for (const root of [...SOURCE_ROOTS, 'src/lib/i18n/ui', 'public']) {
        await mkdir(join(repo, root), { recursive: true });
      }
      await writeFile(join(repo, 'public/llms.txt'), 'Free astrology tools.');
      // German-only words the English source probe does not know.
      await writeFile(join(repo, 'src/lib/i18n/ui/de.ts'), "const de = {\n  heroTitle: 'Handel mit Fantokens',\n  heroLine: 'Der Aktienmarkt',\n};\nexport default de;");

      const before = await scanConsumerBoundary(repo);
      expect(before.files.some((file) => file.startsWith('src/locale-pages/de/'))).toBe(false);
      expect(before.violations.filter(({ file }) => file === 'src/lib/i18n/ui/de.ts').map(({ match }) => match))
        .toEqual(expect.arrayContaining(['Fantokens', 'Aktienmarkt']));

      await mkdir(join(repo, 'src/locale-pages/de'), { recursive: true });
      await writeFile(join(repo, 'src/locale-pages/de/birth-chart.astro'), "<h1>Dein Geburtshoroskop</h1>\n<Card title={'Aktienmarkt'} />\n<p>Verbinde deine Wallet</p>");
      await writeFile(join(repo, 'src/locale-pages/de/clean.astro'), '<h1>Dein Geburtshoroskop</h1><p>Die Sonne steht im Löwen.</p>');
      const after = await scanConsumerBoundary(repo);
      expect(after.files).toEqual(expect.arrayContaining(['src/locale-pages/de/birth-chart.astro', 'src/locale-pages/de/clean.astro']));
      const page = after.violations.filter(({ file }) => file === 'src/locale-pages/de/birth-chart.astro');
      expect(page.map(({ match }) => match)).toEqual(expect.arrayContaining(['Aktienmarkt', 'Wallet']));
      expect(after.violations.some(({ file }) => file === 'src/locale-pages/de/clean.astro')).toBe(false);
    } finally {
      await rm(repo, { force: true, recursive: true });
    }
  });
});

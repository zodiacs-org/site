import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { transform } from '@astrojs/compiler-rs';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { LEGAL_PAGE_RULES, LOCALIZED_PRIVACY_PATHS, VERCEL_WEB_ANALYTICS_REQUIRED, legalPageProblems, mainOf, normalizeLegalHtml } from './legal-pages-copy.mjs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

/**
 * The source with its first account sync v2 conditional (the calculator
 * analytics paragraph) reduced to one branch, as the built page prints it:
 * check-dist reads the flag-on build and the flag-off build, never both
 * branches at once.
 */
function analyticsBranch(source, flagOn) {
  const open = '{accountSyncV2Enabled ? (';
  const start = source.indexOf(open);
  const separator = source.indexOf(') : (', start);
  const end = source.indexOf(')}', separator);
  if (start < 0 || separator < 0 || end < 0) throw new Error('analyticsBranch: no account sync v2 conditional');
  const branch = flagOn ? source.slice(start + open.length, separator) : source.slice(separator + ') : ('.length, end);
  return (source.slice(0, start) + branch + source.slice(end + 2)).replaceAll("{' '}", ' ');
}

/** Reduce the outer disclosure gate, then the price branch inside it. */
function yearbookBranch(source, checkout, printedParts = [], codes = false) {
  let template = source.slice(source.indexOf('---', 3) + 3);
  const gate = /\{yearbook(?:Checkout|Codes)Enabled/u;
  for (let match = gate.exec(template); match; match = gate.exec(template)) {
    const start = match.index;
    const open = match[0];
    const on = checkout || (open === '{yearbookCodesEnabled' && codes);
    let depth = 0;
    let end = start;
    for (; end < template.length; end += 1) {
      if (template[end] === '{') depth += 1;
      else if (template[end] === '}' && --depth === 0) break;
    }
    const body = template.slice(start + open.length, end).trim();
    let printed;
    if (body.startsWith('&& (')) printed = on ? body.slice(4, body.lastIndexOf(')')) : '';
    else if (body.startsWith('? (')) {
      const [sale, pause] = body.slice(3, -1).split(') : (');
      if (!pause) throw new Error('Missing sales pause wording');
      printed = on ? sale : pause;
    } else if (/^&& '[^']*'$/u.test(body)) printed = on ? body.slice(4, -1) : '';
    else {
      const ternary = /^\?\s*'([^']*)'\s*:\s*'([^']*)'$/u.exec(body);
      if (!ternary) throw new Error(`yearbookBranch: an expression of a shape it does not read: ${body.slice(0, 60)}`);
      printed = on ? ternary[1] : ternary[2];
    }
    printedParts.push(printed);
    template = template.slice(0, start) + printed + template.slice(end + 1);
  }
  return template.replaceAll("{' '}", ' ');
}

describe('the 2027 almanac’s payment wording during sales and redemption', () => {
  const PAGES = [['/privacy/', 'src/pages/privacy/index.astro'], ['/terms/', 'src/pages/terms/index.astro']];

  it('keeps payment and code disclosures during a sales pause and shows a price only during sales', async () => {
    for (const [route, path] of PAGES) {
      const source = await read(path);
      expect(source, path).toContain("const yearbookCheckoutEnabled = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1';");
      expect(source, path).toContain("const yearbookCodesEnabled = yearbookCheckoutEnabled || import.meta.env.PUBLIC_YEARBOOK_CODES_ENABLED === '1';");
      const off = normalizeLegalHtml(yearbookBranch(source, false));
      const paused = normalizeLegalHtml(yearbookBranch(source, false, [], true));
      const gated = [];
      const on = normalizeLegalHtml(yearbookBranch(source, true, gated));
      expect(gated.length, path).toBeGreaterThan(0);
      // Switched off, as every build is unless the switch is set, neither page names a payment, Stripe or the paid almanac;
      // the privacy page names the almanac only as the January edition every build shows.
      expect(off, `${path} off`).not.toMatch(/Stripe|\$12|refund|card number|checkout|\bpa(?:y|id|ying|yments?)\b|full (?:2027 )?almanac|Timing and Calendar Almanac/iu);
      if (route === '/terms/') expect(off, `${path} off`).not.toMatch(/almanac/iu);
      expect(on, `${path} on`).toMatch(/Stripe/u);
      expect(on, `${path} on`).toContain('$12');
      expect(on).not.toContain('New sales are paused.');
      expect(paused).toContain('New sales are paused.');
      expect(paused).not.toMatch(/\$12|one part you pay for/u);
      for (const html of [on, paused]) {
        expect(html).toContain('Stripe');
        if (route === '/privacy/') {
          expect(html).toContain('your browser sends the code to our server to check it');
          expect(html).toContain('any gift codes you buy here stay in local storage in this browser');
          expect(html).toContain('Our server asks Stripe whether that payment is complete');
        } else {
          expect(html).toContain('A gift comes with one gift code to pass on.');
          expect(html).toContain('put it right or refund you');
        }
      }
      expect(legalPageProblems(route, paused), `${path} paused`).toEqual([]);
      // All three modes keep the approved copy, carry no forbidden phrase and no long dash.
      expect(legalPageProblems(route, off), `${path} off`).toEqual([]);
      expect(legalPageProblems(route, on), `${path} on`).toEqual([]);
      for (const part of gated) expect(part, `${path} on`).not.toMatch(/[–—]/u);
    }
  });

  it('tells a payer on the privacy page what Stripe and the site each receive, and that birth details stay in the browser', async () => {
    const on = normalizeLegalHtml(yearbookBranch(await read('src/pages/privacy/index.astro'), true));
    for (const phrase of [
      '<h2 id="almanac-payments">Paying for the 2027 almanac</h2>',
      'pay $12 once for the full Personal 2027 Timing and Calendar Almanac, for yourself or as a gift, the payment is processed by',
      'on its own checkout page at stripe.com',
      'Stripe collects your card details and the email address for your receipt',
      'href="https://stripe.com/privacy"',
      'We never see your card number.',
      'nothing about you',
      'uses only its payment status and which almanac it was for',
      'a signed unlock reference and a code that opens the almanac',
      'It stores no record of the payment, your email address or your card.',
      'Paying never sends your birth date, time or place to our server or to Stripe.',
      'every almanac calculation still run in your browser',
    ]) expect(on).toContain(phrase);
    // The signed reference is never called by any other name in the almanac's section.
    const section = on.slice(on.indexOf('<h2 id="almanac-payments">'), on.indexOf('<h2>Public People pages</h2>'));
    expect(section.length).toBeGreaterThan(500);
    expect(section).not.toMatch(/\btokens?\b/iu);
  });

  it('describes the almanac’s January edition and its calendar file on the privacy page in every build', async () => {
    const source = await read('src/pages/privacy/index.astro');
    for (const on of [false, true]) {
      const html = normalizeLegalHtml(yearbookBranch(source, on));
      const calendars = html.slice(html.indexOf('<h2>Daily brief, calendar, and notifications</h2>'), html.indexOf('<h2>Public People pages</h2>'));
      for (const phrase of [
        'The 2027 almanac is also worked out in your browser, from a chart saved there or the birth details you type, which are not sent to us or stored.',
        'Its calendar file and print edition carry no birth date, time or place, but their dates come from your chart',
        'may be able to work out your birthday from them.',
      ]) expect(calendars, `on: ${on}`).toContain(phrase);
      const start = calendars.indexOf('The 2027 almanac is also');
      const sentence = calendars.slice(start, calendars.indexOf('from them.', start) + 'from them.'.length);
      expect(sentence.length).toBeGreaterThan(200);
      expect(sentence).not.toMatch(/Stripe|\$|checkout|\bpa(?:y|id|ying|yments?)\b|unlock|full almanac|[–—]/iu);
    }
  });

  it('sets out the one-time payment, the gift code, delivery and refunds in the terms', async () => {
    const terms = await read('src/pages/terms/index.astro');
    const on = normalizeLegalHtml(yearbookBranch(terms, true));
    const off = normalizeLegalHtml(yearbookBranch(terms, false));
    for (const phrase of [
      '<h2 id="almanac">The 2027 almanac</h2>',
      'an optional one-time payment of $12 (US dollars), for yourself or as a gift',
      'It is not a subscription: nothing renews and you are not charged again.',
      'A gift comes with one gift code to pass on.',
      'Payments are processed by Stripe on its own checkout page',
      'a print edition you can print or save as a PDF, and a calendar file (.ics)',
      'href="mailto:admin@zodiacs.org"',
      'Nothing in these terms limits a refund right that the law where you live gives you.',
      'The full 2027 almanac is the one part you pay for',
      'Because the service is interpretive, and free apart from the optional almanac, you use it at your own discretion.',
    ]) expect(on).toContain(phrase);
    expect(on).not.toContain('Because the service is free and interpretive');
    expect(off).toContain('Because the service is free and interpretive, you use it at your own discretion.');
  });
});

// Render the page's actual calculator and hosting sections, including their
// Astro conditionals. The surrounding layout has no bearing on these claims.
async function privacyAnalyticsRenderer(source) {
  const section = (heading, next) => source.slice(source.indexOf(heading), source.indexOf(next));
  const sections = section('<h2>What happens when you use a calculator</h2>', '<h2>Guide</h2>')
    + section('<h2>Hosting, logs, and analytics</h2>', '<h2>Cookies</h2>');
  const { code } = await transform(
    '---\nconst { accountSyncV2Enabled, funnelCountsEnabled, webAnalyticsEnabled } = Astro.props;\n---\n' + sections,
    {
      filename: 'privacy.astro',
      internalURL: pathToFileURL(createRequire(import.meta.url).resolve('astro/compiler-runtime')).href,
      resolvePath: (target) => target,
    },
  );
  const { default: component } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  const container = await AstroContainer.create();
  return (props) => container.renderToString(component, { props });
}

describe('the English legal pages approved on 20 November 2026', () => {
  it('holds the privacy and terms sources to the approved copy', async () => {
    expect(legalPageProblems('/privacy/', await read('src/pages/privacy/index.astro'))).toEqual([]);
    expect(legalPageProblems('/terms/', await read('src/pages/terms/index.astro'))).toEqual([]);
  });

  it('renders the calculator wording and first-party disclosure for all four account and funnel settings', async () => {
    const source = await read('src/pages/privacy/index.astro');
    const render = await privacyAnalyticsRenderer(source);
    const on = 'The birth chart and compatibility calculator pages load no third-party analytics script';
    const off = 'The compatibility calculator page loads no analytics script';
    for (const accounts of [true, false]) {
      expect(legalPageProblems('/privacy/', analyticsBranch(source, accounts))).toEqual([]);
      for (const funnel of [true, false]) {
        const html = normalizeLegalHtml(await render({ accountSyncV2Enabled: accounts, funnelCountsEnabled: funnel }));
        expect(html).toContain(accounts ? on : off);
        expect(html).not.toContain(accounts ? off : 'The birth chart and compatibility calculator pages');
        expect(html.includes('use a first-party counter for five steps')).toBe(funnel);
        expect(html.includes('chart_saved_local')).toBe(funnel);
      }
    }
  });

  it('keeps the edited legal copy free of long dashes', async () => {
    const privacy = await read('src/pages/privacy/index.astro');
    const calculator = privacy.slice(privacy.indexOf('<h2>What happens when you use a calculator</h2>'), privacy.indexOf('<h2>Guide</h2>'));
    expect(calculator).toContain('one more script');
    expect(calculator).not.toMatch(/[–—]/u);
    expect(privacy).toContain('<h2 id="ai-integrations">The Zodiacs app</h2>');
    const terms = await read('src/pages/terms/index.astro');
    const lede = terms.slice(terms.indexOf('<p class="lede">'), terms.indexOf('</p>', terms.indexOf('<p class="lede">')));
    expect(lede).not.toMatch(/[–—]/u);
  });

  it('dates both pages and their sitemap entries together', async () => {
    const termsSource = await read('src/pages/terms/index.astro');
    expect(termsSource, 'src/pages/terms/index.astro').toContain("const updated = '16 December 2026'");
    expect(termsSource, 'src/pages/terms/index.astro').toContain("const modifiedAt = '2026-12-16T00:00:00.000Z'");
    const privacySource = await read('src/pages/privacy/index.astro');
    expect(privacySource, 'src/pages/privacy/index.astro').toContain("const updated = '22 December 2026'");
    expect(privacySource, 'src/pages/privacy/index.astro').toContain("const modifiedAt = '2026-12-22T00:00:00.000Z'");
    // The sitemap's later entries win: each page's last entry is its date, and the earlier ones stay.
    const sitemap = await read('src/pages/sitemap.xml.ts');
    expect(sitemap, '/terms/').toContain("['/terms/', '2026-11-20'] as const,");
    const terms = "['/terms/', '2026-12-16'] as const,";
    expect(sitemap, '/terms/').toContain(terms);
    expect(sitemap.lastIndexOf("['/terms/', '"), '/terms/').toBe(sitemap.indexOf(terms));
    expect(sitemap, '/privacy/').toContain("['/privacy/', '2026-11-28'] as const,");
    expect(sitemap, '/privacy/').toContain("['/privacy/', '2026-12-07'] as const,");
    expect(sitemap, '/privacy/').toContain("['/privacy/', '2026-12-08'] as const,");
    const privacy = "['/privacy/', '2026-12-22'] as const,";
    expect(sitemap, '/privacy/').toContain(privacy);
    expect(sitemap.lastIndexOf("['/privacy/', '"), '/privacy/').toBe(sitemap.indexOf(privacy));
  });

  it('is run over the built pages by check-dist', async () => {
    const checkDist = await read('scripts/check-dist.mjs');
    expect(checkDist).toContain("from './legal-pages-copy.mjs'");
    expect(checkDist).toContain('for (const path of Object.keys(LEGAL_PAGE_RULES))');
    expect(checkDist).toContain('legalPageProblems(path, mainOf(');
  });

  it('reads only the page’s own copy, decodes what Astro escapes, and reports both directions', () => {
    const built = '<nav>official Zodiac token collection</nav><main id="main"><h2 id="ai-integrations" data-astro-cid-x>The Zodiacs app</h2>'
      + '<p>site&#39;s analytics &amp; birthplace&rsquo;s</p></main><footer>Registry</footer>';
    expect(mainOf(built)).not.toContain('<nav>');
    expect(normalizeLegalHtml(mainOf(built))).toContain('site’s analytics & birthplace’s');
    const problems = legalPageProblems('/privacy/', mainOf(built));
    expect(problems).toContain('/privacy/: missing "load Plausible, the site’s analytics"');
    expect(problems.some((problem) => problem.includes('still carries'))).toBe(false);
    const regressed = legalPageProblems('/terms/', '<h2>Digital-asset risks and third-party routes</h2><p>Purchase links open independent services.</p>');
    expect(regressed).toContain('/terms/: still carries "Digital-asset risks"');
    expect(regressed).toContain('/terms/: still carries "Purchase links"');
    expect(() => legalPageProblems('/about/', '')).toThrow(/no rules/u);
    expect(Object.keys(LEGAL_PAGE_RULES)).toEqual(['/privacy/', '/terms/', ...LOCALIZED_PRIVACY_PATHS]);
  });
});

describe('the translated privacy pages revised on 20 November 2026', () => {
  // All five pages are dated 22 December 2026, the day they named what each page counter keeps with a view.
  const LOCALES = [
    // locale, printed date, dateModified, flag-on analytics sentence start, flag-off sentence start
    ['es', '22 de diciembre de 2026', '2026-12-22', 'Las páginas de la calculadora de carta natal y de la calculadora de compatibilidad no cargan', 'La página de la calculadora de compatibilidad no carga'],
    ['fr', '22 décembre 2026', '2026-12-22', 'Les pages du calculateur de thème natal et du calculateur de compatibilité ne chargent', 'La page du calculateur de compatibilité ne charge'],
    ['it', '22 dicembre 2026', '2026-12-22', 'Le pagine del calcolatore del tema natale e del calcolatore di compatibilità non caricano', 'La pagina del calcolatore di compatibilità non carica'],
    ['pt', '22 de dezembro de 2026', '2026-12-22', 'As páginas da calculadora de mapa astral e da calculadora de compatibilidade não carregam', 'A página da calculadora de compatibilidade não carrega'],
    ['ru', '22 декабря 2026 года', '2026-12-22', 'Страницы калькулятора натальной карты и калькулятора совместимости не загружают', 'Страница калькулятора совместимости не загружает'],
  ];

  it('covers every translated privacy page', () => {
    expect(LOCALIZED_PRIVACY_PATHS).toEqual(LOCALES.map(([locale]) => `/${locale}/privacy/`));
  });

  // In every language the pages that can show a saved chart send their own page view (docs/ANALYTICS.md), so a
  // translation that promised no analytics script of any kind there would be untrue.
  it.each([
    ['es', 'no cargan ningún script de analítica de terceros', 'Ningún script de analítica de terceros se ejecuta'],
    ['fr', 'ne chargent aucun script d’analyse d’audience tiers', 'Aucun script d’analyse tiers ne s’exécute'],
    ['it', 'non caricano alcuno script di analisi di terze parti', 'Nessuno script di analisi di terze parti viene eseguito'],
    ['pt', 'não carregam nenhum script de terceiros para análise de uso', 'Nenhum script de análise de terceiros é executado'],
    ['ru', 'не загружают сторонний скрипт аналитики', 'Сторонний скрипт аналитики не запускается'],
  ])('says "third-party" in both analytics sentences, as the English page does (%s)', async (locale, calculators, savedCharts) => {
    const source = normalizeLegalHtml(analyticsBranch(await read(`src/pages/${locale}/privacy/index.astro`), true));
    expect(source).toContain(calculators);
    expect(source).toContain(savedCharts);
  });

  for (const [locale, updated, modified, flagOn, flagOff] of LOCALES) {
    const path = `src/pages/${locale}/privacy/index.astro`;

    it(`holds ${path} to the approved copy`, async () => {
      expect(legalPageProblems(`/${locale}/privacy/`, await read(path))).toEqual([]);
    });

    it(`holds ${path} with account sync v2 on and with it off, one branch at a time`, async () => {
      const source = await read(path);
      const on = normalizeLegalHtml(analyticsBranch(source, true));
      const off = normalizeLegalHtml(analyticsBranch(source, false));
      // Each fixture prints only its own sentence, as the built page does.
      expect(on).toContain(flagOn);
      expect(on).not.toContain(flagOff);
      expect(off).toContain(flagOff);
      expect(off).not.toContain(flagOn);
      expect(legalPageProblems(`/${locale}/privacy/`, on), `${locale} flag on`).toEqual([]);
      expect(legalPageProblems(`/${locale}/privacy/`, off), `${locale} flag off`).toEqual([]);
    });

    it(`names the birth chart page only while account sync v2 is on (${locale})`, async () => {
      const source = normalizeLegalHtml(await read(path));
      const on = source.indexOf(flagOn);
      const off = source.indexOf(flagOff, on);
      expect(on, `${path}: flag-on sentence`).toBeGreaterThan(-1);
      expect(source.slice(on - 40, on), `${path}: flag-on branch`).toContain('{accountSyncV2Enabled ? (');
      expect(off, `${path}: flag-off sentence`).toBeGreaterThan(on);
      expect(source.slice(off - 20, off), `${path}: flag-off branch`).toContain(') : (');
      // The flag-off branch runs to its closing parenthesis and names the compatibility page alone.
      const offBranch = source.slice(off, source.indexOf(')}', off));
      expect(offBranch).not.toContain(flagOn);
      expect(offBranch.match(/Plausible/gu)).toHaveLength(1);
    });

    it(`keeps the new copy free of long dashes and dates the page (${locale})`, async () => {
      const source = await read(path);
      // From the calculator section's methodology link to the Guide heading: the calculator and analytics paragraphs.
      const calculator = source.slice(source.indexOf(`<a href="/${locale}/methodology/">`), source.indexOf('<h2>Guide</h2>'));
      expect(calculator).toContain('1970');
      expect(calculator).toContain('Plausible');
      expect(calculator).not.toMatch(/[–—]/u);
      const lede = source.slice(source.indexOf('<p class="lede">'), source.indexOf('</p>', source.indexOf('<p class="lede">')));
      expect(lede).not.toMatch(/[–—]/u);
      expect(source).not.toContain('configuredWalletChains');
      expect(source).toContain(`const updated = '${updated}'`);
      expect(source).toContain(`const modifiedAt = '${modified}T00:00:00.000Z'`);
    });
  }

  it('gives the translated pages the approval day in the sitemap, as their last entry', async () => {
    const sitemap = await read('src/pages/sitemap.xml.ts');
    const evergreen = sitemap.slice(0, sitemap.indexOf('function getLastmod('));
    // The day all five were approved, 28 November 2026, stays on record before the later block.
    const approved = "...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']\n    .map((loc) => [loc, '2026-11-28'] as const),";
    expect(evergreen).toContain(approved);
    // The later entries of the evergreen map win, so the day their analytics sentences took "third-party",
    // 21 December 2026, stays on record too. The day they named what each page counter keeps with a view must be
    // the last entry that names each page.
    expect(evergreen).toContain(approved.replace('2026-11-28', '2026-12-21'));
    const entry = "...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']\n    .map((loc) => [loc, '2026-12-22'] as const),";
    expect(evergreen).toContain(entry);
    expect(evergreen.indexOf(entry)).toBeGreaterThan(evergreen.indexOf(approved));
    for (const loc of LOCALIZED_PRIVACY_PATHS) {
      expect(evergreen.lastIndexOf(`'${loc}'`), loc).toBe(evergreen.indexOf(entry) + entry.indexOf(`'${loc}'`));
    }
  });

  // The owner approved these words on 2026-12-22 ("yes, use the recommended Privacy wording"). Sources, read on 2026-12-22:
  // https://plausible.io/data-policy and https://vercel.com/docs/analytics/privacy-policy.
  it('names what each page counter keeps with a view on all six privacy pages', async () => {
    for (const [file, plausible, vercel] of [
      ['src/pages/privacy/index.astro',
        "With each view or event, Plausible keeps the page it happened on, the date and time, an approximate location worked out from the IP address (country, region and city), the device type, the operating system and the browser, with version numbers. It also keeps how far down the page you scroll and how long you spend on it. It groups the pages of one visit together and keeps these records for as long as we use the service.",
        "With each view it can also keep the date and time, an approximate location (country, region and city), the device type, the operating system and the browser, with version numbers."],
      ['src/pages/es/privacy/index.astro',
        "Con cada visita a una página y cada evento, Plausible guarda la ruta de la página, la fecha y la hora, una ubicación aproximada deducida de la dirección IP (país, región y ciudad), el tipo de dispositivo, el sistema operativo y el navegador, con sus versiones. También guarda hasta dónde bajas en la página y cuánto tiempo pasas en ella. Agrupa las páginas de una misma visita y conserva estos registros mientras usemos el servicio.",
        "Con cada visita a una página también puede guardar la fecha y la hora, una ubicación aproximada (país, región y ciudad), el tipo de dispositivo, el sistema operativo y el navegador, con sus versiones."],
      ['src/pages/fr/privacy/index.astro',
        "À chaque page vue et à chaque événement, Plausible conserve la page concernée, la date et l’heure, une localisation approximative déduite de l’adresse IP (pays, région et ville), le type d’appareil, le système d’exploitation et le navigateur, avec leurs versions. Il enregistre aussi jusqu’où tu fais défiler la page et combien de temps tu y passes. Il regroupe les pages d’une même visite et conserve ces données tant que nous utilisons le service.",
        "À chaque page vue, il peut aussi conserver la date et l’heure, une localisation approximative (pays, région et ville), le type d’appareil, le système d’exploitation et le navigateur, avec leurs versions."],
      ['src/pages/it/privacy/index.astro',
        "Per ogni visualizzazione di pagina e per ogni evento, Plausible conserva la pagina interessata, la data e l’ora, una posizione approssimativa ricavata dall’indirizzo IP (Paese, regione e città), il tipo di dispositivo, il sistema operativo e il browser, con le relative versioni. Registra anche fino a che punto scorri la pagina e quanto tempo ci passi. Raggruppa le pagine di una stessa visita e conserva questi dati finché usiamo il servizio.",
        "Per ogni visualizzazione può conservare anche la data e l’ora, una posizione approssimativa (Paese, regione e città), il tipo di dispositivo, il sistema operativo e il browser, con le relative versioni."],
      ['src/pages/pt/privacy/index.astro',
        "A cada visualização de página e a cada evento, o Plausible guarda o caminho da página, a data e a hora, uma localização aproximada obtida a partir do endereço IP (país, região e cidade), o tipo de dispositivo, o sistema operacional e o navegador, com suas versões. Também guarda até onde você rola a página e quanto tempo passa nela. Agrupa as páginas de uma mesma visita e mantém esses registros enquanto usarmos o serviço.",
        "A cada visualização, ele também pode guardar a data e a hora, uma localização aproximada (país, região e cidade), o tipo de dispositivo, o sistema operacional e o navegador, com suas versões."],
      ['src/pages/ru/privacy/index.astro',
        "Для каждого просмотра и каждого события Plausible сохраняет путь страницы, дату и время, примерное местоположение по IP-адресу (страну, регион и город), тип устройства, операционную систему и браузер с номерами версий. Он также записывает, до какого места вы прокручиваете страницу и сколько времени на ней проводите. Он группирует просмотры одного посещения и хранит эти записи, пока мы пользуемся этим сервисом.",
        "Для каждого просмотра он также может сохранять дату и время, примерное местоположение (страну, регион и город), тип устройства, операционную систему и браузер с номерами версий."],
    ]) {
      const source = await read(file);
      const flagged = source.indexOf('{webAnalyticsEnabled && (');
      expect(normalizeLegalHtml(source.slice(0, flagged)), file).toContain(normalizeLegalHtml(plausible));
      expect(normalizeLegalHtml(source.slice(flagged, source.indexOf(')}', source.indexOf('</p>', flagged)))), file).toContain(normalizeLegalHtml(vercel));
    }
  });

  it('discloses external referring site addresses in the Vercel Web Analytics paragraph on all six privacy pages', async () => {
    for (const [route, phrase] of Object.entries(VERCEL_WEB_ANALYTICS_REQUIRED)) {
      const file = `src/pages${route}index.astro`;
      const source = await read(file);
      const start = source.indexOf('{webAnalyticsEnabled && (');
      const end = source.indexOf(')}', start);
      expect(start, file).toBeGreaterThan(-1);
      const block = normalizeLegalHtml(source.slice(start, end));
      expect(block, file).toContain('Vercel Web Analytics');
      expect(block, file).toContain(phrase);
      expect(block, file).not.toMatch(/[–—]/u);
    }
    const astroConfig = await read('astro.config.mjs');
    expect(astroConfig).toContain('.build-flags.json');
    expect(astroConfig).toContain('vercelWebAnalytics');
    const checkDist = await read('scripts/check-dist.mjs');
    expect(checkDist).toContain('.build-flags.json');
  });
});

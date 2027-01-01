import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { PROFILE_SUN_SIGN_KEY } from '../src/lib/profile/sun-sign-reader.mjs';
import { EXCHANGE_POOLS } from '../src/exchange/pools.mjs';
import { openAstrofolio } from '../tests/helpers/astrofolio-page.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
function functionBlock(source, name) {
  const start = source.indexOf(`    function ${name}(`);
  expect(start, `${name} exists`).toBeGreaterThanOrEqual(0);
  const end = source.indexOf('\n    function ', start + 1);
  return source.slice(start, end < 0 ? source.length : end);
}

function ordered(source, needles) {
  let cursor = -1;
  for (const needle of needles) {
    const next = source.indexOf(needle, cursor + 1);
    expect(next, `${needle} follows the previous item`).toBeGreaterThan(cursor);
    cursor = next;
  }
}

function section(html, id) {
  const marker = html.indexOf(`id="${id}"`);
  expect(marker, `#${id} exists`).toBeGreaterThanOrEqual(0);
  const start = html.lastIndexOf('<section', marker);
  const end = html.indexOf('</section>', marker);
  expect(start, `#${id} is a section`).toBeGreaterThanOrEqual(0);
  expect(end, `#${id} closes`).toBeGreaterThan(marker);
  return html.slice(start, end + '</section>'.length);
}

function normalizedText(value) {
  return value
    .replace(/<br\s*\/?\s*>/giu, ' ')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/&(?:rsquo|#39);/gu, "'")
    .replace(/&(?:ldquo|rdquo);/gu, '"')
    .replace(/&mdash;/gu, '—')
    .replace(/&amp;/gu, '&')
    .replace(/\s+/gu, ' ')
    .trim();
}

const PROHIBITED_CONSUMER_TERM = /\bsculptures?\b/iu;

function astrofolioConsumerSource(source) {
  const start = source.indexOf('    const CAMPAIGN_FILM = Object.freeze({');
  const end = source.indexOf('\n    function TechnicalRecordsSection(', start);
  expect(start, 'Astrofolio consumer source begins').toBeGreaterThanOrEqual(0);
  expect(end, 'Astrofolio consumer source ends').toBeGreaterThan(start);
  return source
    .slice(start, end)
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .replace(/\/\/[^\n]*/gu, '')
    // These are implementation identifiers and asset directories, not copy.
    .replace(/SCULPTURE_PRESENTATION|renderSculpture|data-vitrine-sculpture/giu, '')
    .replace(/\/assets\/sculptures\//giu, '/assets/artwork/');
}

function staticConsumerCopy(html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/iu)?.[1] ?? '';
  const metadata = [...html.matchAll(/<meta\s+(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)"\s+content="([^"]*)"\s*\/?>/giu)]
    .map((match) => match[1]);
  const attributes = [...html.matchAll(/\s(?:alt|aria-label|title)="([^"]*)"/giu)]
    .map((match) => match[1]);
  const visibleBody = (html.match(/<body[^>]*>([\s\S]*?)<\/body>/iu)?.[1] ?? '')
    .replace(/<style\b[\s\S]*?<\/style>/giu, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/giu, ' ')
    .replace(/<!--[\s\S]*?-->/gu, ' ');
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/gu)]
    .map((match) => JSON.parse(match[1]));
  const schemaCopy = schemas.flatMap((document) => {
    const values = [];
    const visit = (value, key = '') => {
      if (typeof value === 'string') {
        if (['name', 'description', 'text', 'headline', 'alternativeHeadline', 'caption'].includes(key)) values.push(value);
        return;
      }
      if (Array.isArray(value)) {
        value.forEach((item) => visit(item, key));
        return;
      }
      if (value && typeof value === 'object') {
        Object.entries(value).forEach(([childKey, child]) => visit(child, childKey));
      }
    };
    visit(document);
    return values;
  });
  return normalizedText([title, ...metadata, ...attributes, normalizedText(visibleBody), ...schemaCopy].join(' '));
}

// What this is and who runs it: the same in the no-JS shell and the app.
const PLAIN_FACTS = [
  'Each Zodiac is a crypto token on the Solana blockchain, with a matching version on Base. You can buy, hold and sell it like other crypto.',
  'Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.',
];
// Old links into the page land on the part that took their place.
const MOVED = { 'the-twelve': ['consumer-sign-preview'], 'zodiac-cup': ['market-snapshot', 'market-layer', 'terminal'], 'all-twelve': ['registry'], about: ['story', 'thesis', 'shop', 'collection', 'cabinet', 'faq'] };

describe('Astrofolio consumer and Terminal market-desk split', () => {
  it('pins the indexed routes and their owner-directed names', async () => {
    const [consumer, pro] = await Promise.all([
      read('public/astrofolio/index.html'),
      read('public/terminal/index.html'),
    ]);

    expect(consumer).toContain('<link rel="canonical" href="https://zodiacs.org/astrofolio/" />');
    expect(consumer).toContain('<meta name="zodiacs-registry-view" content="terminal" />');
    expect(consumer).toContain('<title>Astrofolio · Choose your sign and see its official Zodiac token · Zodiacs.org</title>');
    expect(consumer).toContain('<meta property="og:title" content="Astrofolio · Zodiacs" />');
    expect(consumer).toContain('<meta name="twitter:title" content="Astrofolio · Zodiacs" />');
    expect(consumer).toContain('"position": 2, "name": "Astrofolio"');
    // Owner addendum 2026-08-31: Astrofolio carries the exchange marker,
    // committed off, for its flag-gated market-gateway venue-route entry.
    expect(consumer).toContain('<meta name="zodiacs-registry-exchange-enabled" content="0" />');
    expect(consumer).not.toMatch(/Zodiac Terminal(?: Pro)?/u);
    expect(consumer).not.toMatch(/<meta\s+name="robots"[^>]*noindex/u);

    expect(pro).toContain('<link rel="canonical" href="https://zodiacs.org/terminal/" />');
    expect(pro).toContain('<meta name="zodiacs-registry-view" content="terminal-pro" />');
    expect(pro).toContain('<meta name="zodiacs-registry-exchange-enabled" content="0" />');
    expect(pro).toContain('<title>Terminal · Live Prices, Liquidity &amp; Research · Zodiacs.org</title>');
    expect(pro).toContain('<meta property="og:title" content="Terminal · Zodiacs" />');
    expect(pro).toContain('<meta name="twitter:title" content="Terminal · Zodiacs" />');
    expect(pro).toContain('"position": 2, "name": "Terminal"');
    expect(pro).not.toMatch(/Zodiac Terminal(?: Pro)?/u);
    expect(pro).not.toMatch(/<meta\s+name="robots"[^>]*noindex/u);
  });

  it('keeps the prohibited visual-art term out of Astrofolio consumer copy', async () => {
    const [source, html] = await Promise.all([
      read('src/app.jsx'),
      read('public/astrofolio/index.html'),
    ]);

    // Internal transition hooks and the legacy asset directory remain stable;
    // this guard deliberately inspects copy, metadata, visible text, alt text,
    // ARIA labels, and structured-data text rather than matching raw files.
    expect(astrofolioConsumerSource(source)).not.toMatch(PROHIBITED_CONSUMER_TERM);
    expect(staticConsumerCopy(html)).not.toMatch(PROHIBITED_CONSUMER_TERM);
  });

  it('keeps the no-JS Astrofolio journey complete and in the locked order', async () => {
    const html = await read('public/astrofolio/index.html');
    ordered(html, [
      // The film opens the page (owner, 2026-12). Below it, one sign at a time
      // and then all twelve in one table (owner, 2027-01).
      'id="official-twelve"',
      'astrofolio-cards:start',
      'id="the-twelve"',
      'id="consumer-sign-preview"',
      'astrofolio-cards:end',
      'zodiac-cup:start',
      'id="zodiac-cup"',
      'id="market-snapshot"',
      'id="market-layer"',
      'id="terminal"',
      'zodiac-cup:end',
      'id="buy"',
      'astrofolio-addresses:start',
      'id="all-twelve"',
      'id="registry"',
      'astrofolio-addresses:end',
      'id="verify"',
      'id="about"',
      'id="story"',
      'id="shop"',
      'id="faq"',
      'data-terminal-market-notice',
      // The Cup's record sits outside the application's root, so mounting
      // never removes it before the Cup has read it.
      'zodiac-cup-record:start',
    ]);

    // The film and its caption hold the page's one h1; the cards after it
    // carry a Fomo action for all twelve.
    expect(html.match(/<h1\b/gu)).toHaveLength(1);
    expect(html).not.toContain('id="edition"');
    const opening = section(html, 'official-twelve');
    expect(normalizedText(opening)).toContain('Astro folio');
    // The headline says what the collection is, and phones set it as a
    // tracked line with both of its full stops.
    expect(opening).toContain('<h1 id="static-astrofolio-title">Twelve signs. Twelve tokens.</h1>');
    expect(opening).not.toContain('campaign-hero__stop');
    expect(opening).toContain('<p>Twelve tokens, one for every sign. Each has its own design and public record.</p>');
    expect(normalizedText(opening)).toContain('Astrofolio Leo Season Twelve signs. Twelve tokens. One for every sign, each with its own design, its own story and a public record. Find yours and turn it over.');
    // The film is the first screen, so its poster is the first picture asked for.
    expect(opening).toContain('<img src="/assets/fomo/fomo-film-poster.webp" width="1080" height="1920" alt="" fetchpriority="high" decoding="async">');
    expect(opening).toContain('<source srcset="/assets/fomo/fomo-film-poster.avif" type="image/avif">');
    expect(opening).toContain('href="#the-twelve"><span>Find your card</span>');
    expect(opening).toContain('href="#buy"><span>How buying works</span>');
    // Phones end the opening like a campaign page: the name and one
    // Discover more with its cue, after the wide caption's buttons.
    ordered(opening, [
      'href="#buy"><span>How buying works</span>',
      '<p class="campaign-hero__name">Astro<em>folio</em></p>',
      '<a class="campaign-discover" href="#the-twelve"><span class="campaign-discover__pill">Discover more</span><svg class="campaign-discover__cue"',
    ]);
    expect(opening).not.toContain('<video');
    expect(opening).not.toContain('href="/terminal/');
    expect(opening).not.toMatch(/aggregate|market cap|indexed liquidity|volume|tape/iu);

    // The cards: held to their renderer and their sources in
    // astrofolio-cards.test.mjs. Here, that every sign can still be bought,
    // read about and checked.
    const cards = section(html, 'the-twelve');
    for (const sign of SIGNS) {
      expect(cards).toContain(`data-fomo-buy="${sign}"`);
      for (const path of [`/astrofolio/how-to-buy/${sign}/`, `/registry/${sign}/`, `/${sign}/`]) expect(cards).toContain(`href="${path}"`);
    }
    expect(cards).toContain('href="https://fomo.family/coin?address=GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv&amp;chainId=1399811149"');
    expect(cards).toContain('You buy the token, not the figure, in Fomo, a free trading app. Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.');

    // The Cup: its content is held to its renderer in zodiac-cup-page.test.mjs.
    const cup = section(html, 'zodiac-cup');
    expect(cup.match(/<li class="cup-static__row(?: is-season)?" data-static-sign="[a-z]+"/gu)).toHaveLength(12);
    expect(cup).toContain('<li class="cup-static__row is-season" data-static-sign="leo"');
    expect(cup).toContain('Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.');
    expect(cup.match(/href="\/registry\/technical\/#market-transparency"/gu)).toHaveLength(1);
    expect(cup.match(/href="\/terminal\/\?rank=marketCap"/gu)).toHaveLength(1);
    expect(html).not.toMatch(/href="[^"]*jup\.ag/iu);

    expect(html.match(/href="\/astrofolio\/how-to-buy\/[a-z]+\/"/gu)).toHaveLength(12);
    expect(html.match(/data-fomo-buy="[a-z]+"/gu)).toHaveLength(12);
    expect(html.match(/href="https:\/\/fomo\.family\/coin\?address=[^"&]+&amp;chainId=1399811149"/gu)).toHaveLength(12);

    const buy = section(html, 'buy');
    expect(normalizedText(buy)).toContain('Make your sign yours.');
    expect(buy).toContain('href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427" rel="external nofollow noopener"');
    expect(buy).toContain('href="https://play.google.com/store/apps/details?id=family.fomo.app" rel="external nofollow noopener"');
    expect(buy).toContain('href="https://fomo.family/" rel="external nofollow noopener"');
    expect(buy).toContain('href="/fomo/">Zodiacs on Fomo');
    ordered(buy, ['<h3>Get the app</h3>', '<h3>Add funds</h3>', '<h3>Open your sign</h3>', 'class="taps__phone"']);
    expect(buy.match(/<li>/gu)).toHaveLength(3);
    expect(normalizedText(buy)).toContain('Nobody ever needs your recovery phrase.');
    expect(normalizedText(buy)).toContain('Values have changed since.');
    expect(html).not.toMatch(/href="\/terminal\/\?sign=[a-z]+#selected"/gu);
    expect(html).not.toContain('See market details');
    expect(html).not.toContain('class="static-terminal-gateway"');
    expect(html).not.toContain('data-terminal-preference-banner');

    // The one official address of each sign, whole, so it can be found and copied.
    const { assets } = JSON.parse(await read('public/registry/zodiacs.registry.json'));
    const table = section(html, 'all-twelve');
    expect(table.match(/<tr role="row" data-table-sign="[a-z]+"/gu)).toHaveLength(12);
    for (const asset of assets) expect(table).toContain(`<code>${asset.native.address}</code>`);
    expect(normalizedText(table)).toContain('Names can be copied. The address is what makes a Zodiac the real one.');

    const verify = section(html, 'verify');
    expect(normalizedText(verify)).toContain('Open the verified list, then use your browser’s Find command to search for the complete address. Never paste a recovery phrase.');
    expect(verify).toContain('href="/registry/zodiacs.registry.json">Open the verified address list');

    const facts = section(html, 'about');
    for (const line of PLAIN_FACTS) expect(normalizedText(facts)).toContain(line);
    for (const href of ['/thesis/', '/registry/', 'https://shop.app/m/41mzeq7f2h']) expect(facts).toContain(`href="${href}"`);
    for (const [id, moved] of Object.entries(MOVED)) for (const old of moved) expect(section(html, id)).toContain(`id="${old}"`);
  });

  it('pins the hydrated consumer composition in the same order', async () => {
    const source = await read('src/app.jsx');
    const start = source.indexOf('<main id="main" className="zd consumer-registry consumer-campaign">');
    const mounted = source.slice(start, source.indexOf('</main>', start));
    ordered(mounted, [
      '<div className="campaign-stack">',
      '<CampaignHero ',
      '</div>',
      '<div id="the-twelve" className="your-sign"',
      '<SignRail sign={sign} onPick={pickSign} still={still} />',
      '<SignStage sign={sign} batch={consumerMarket} still={still} />',
      '<SignStars key={sign.ticker} sign={sign} still={still} />',
      '<CampaignCup',
      '<CampaignApp sign={sign} />',
      '</div>',
      '<TwelveTable sign={sign} batch={consumerMarket} onPick={pickFromTable} />',
      '<ConsumerVerifier />',
      '<AstrofolioFacts sign={sign} />',
      '<MarketVenueNotice />',
    ]);
    expect(source.slice(source.indexOf('</main>', start))).toContain(
      '<SiteEnd tagline="The official public Registry of the Twelve." />',
    );
    // Links made before the Cup still land on the part that took their place.
    expect(source).toContain('<span id="consumer-sign-preview" className="terminal-compat-target" aria-hidden="true" />');
    expect(source).toContain('<span id="market-layer" className="terminal-compat-target" aria-hidden="true" />');
    expect(source).toContain('<span id="market-snapshot" className="terminal-compat-target" aria-hidden="true" />');
    expect(source).toContain('<span id="terminal" className="terminal-compat-target" aria-hidden="true" />');
    expect(mounted).not.toMatch(/ConsumerExplorer|ConsumerMarketSnapshot|ConsumerTerminalStrip|ConsumerMarketSection|ConsumerMarketBriefing|MarketTape|CampaignEdition|CampaignRunway|ConsumerMarketGateway|StandingsSection|PulseSection|ProMarketsGateway/gu);
  });

  it('builds the opening, the stage and the Cup as accessible, motion-aware controls', async () => {
    const source = await read('src/app.jsx');
    const hero = functionBlock(source, 'CampaignHero');
    const film = functionBlock(source, 'useCampaignFilm');
    const cup = functionBlock(source, 'CampaignCup');
    const rail = functionBlock(source, 'SignRail');
    const stage = functionBlock(source, 'SignStage');
    const button = functionBlock(source, 'FomoBuyButton');

    expect(normalizedText(hero)).toContain('Astrofolio {season.name} Season Twelve signs. Twelve tokens.');
    expect(hero).toContain('id="official-twelve"');
    expect(hero).toContain('<span className="campaign-hero__word campaign-hero__word--astro" aria-hidden="true">Astro</span>');
    expect(hero).toContain('<span className="campaign-hero__word campaign-hero__word--folio" aria-hidden="true">folio</span>');
    expect(hero).toContain('if (!campaignStageActive()) {');
    expect(hero).toContain("hero.dataset.caption = caption > 0.5 ? 'live' : 'rest';");
    expect(hero).not.toContain('<TerminalViewLink');
    // Films: posters are complete; sources attach after load, only on
    // screen, never under reduced motion or constrained data.
    expect(film).toContain("connection.saveData || ['slow-2g', '2g'].includes(connection.effectiveType || '')");
    expect(film).toContain('if (constrained || matchesMedia(CAMPAIGN_REDUCED_MOTION_QUERY)) return undefined;');
    expect(film).toContain("let ready = document.readyState === 'complete';");
    expect(film).toContain("window.addEventListener('load', onLoad, { once: true });");
    expect(film).toContain("source.src = source.dataset.src || '';");
    expect(film).toContain('if (document.hidden) rest(); else play();');
    expect(hero).toContain('preload="none"');
    expect(hero).toContain('<source data-src={CAMPAIGN_FILM.av1}');

    // Every sign is in reach from the rail, which stays on top.
    for (const needle of ['aria-label="Choose your sign"', '{SIGNS.map((item) => (', 'aria-pressed={item === sign}', "onPick(item, 'consumer_rail')"]) expect(rail).toContain(needle);
    // The stage carries the sign's price, its button and the risk in view, and
    // its story on the back of the card.
    ordered(stage, [
      '{card.story}', '{card.quote}', '{card.by}', '{card.pride}', '<VitrinePrice sign={shown} batch={batch} />',
      '<FomoBuyButton item={shown} source="stage" />', 'aria-expanded={open} aria-controls="you-story"', 'Buy only what you can afford to lose.',
    ]);
    expect(stage).toContain("inert={open ? undefined : ''}");
    // Nothing turns for someone who asked for stillness, and a quick second
    // choice drops the first.
    expect(stage).toContain('if (still() || !card.animate) { swap(); return undefined; }');
    expect(stage).toContain('leaving.forEach((motion) => motion.cancel());');
    expect(functionBlock(source, 'SignStars')).toContain("useState(() => !still() && 'IntersectionObserver' in window)");
    const app = functionBlock(source, 'CampaignApp');
    for (const needle of [
      '<FomoBuyButton item={sign} source="steps" />', 'href={howToBuyPath(sign)}',
      'REGISTRY_EXCHANGE_ENABLED && <a href={`${REGISTRY_EXCHANGE_PATH}#${sign.asset.sign}`}',
      "trackAnalytics('astrofolio_venue_route_open', { sign: sign.asset.sign })",
    ]) expect(app).toContain(needle);
    // The Cup is its own script, asked for once, and the section says where
    // the prices and buttons are when it cannot load.
    expect(functionBlock(source, 'loadZodiacCup')).toContain("zodiacCupRequest ??= import('/assets/zodiac-cup.js')");
    expect(cup).toContain('id="zodiac-cup"');
    expect(cup).toContain('aria-label="The Zodiac Cup"');
    expect(cup).toContain('.catch(() => { if (!gone) setFailed(true); });');
    expect(cup).toContain('<a href="#all-twelve">the table of all twelve</a>');
    // A choice anywhere moves the whole page and the address bar, and is counted once.
    const page = functionBlock(source, 'Zodiacs');
    expect(page).toContain("url.searchParams.set('sign', next.asset.sign)");
    expect(page).toContain("window.history.replaceState(null, '', `${url.pathname}?${url.searchParams}${url.hash}`)");
    expect(page).toContain("trackAnalytics('registry_sign_selected', { sign: next.asset.sign, source });");
    expect(page).toContain("'consumer_table')");
    expect(page).toContain('const still = () => motionPaused || matchesMedia(CAMPAIGN_REDUCED_MOTION_QUERY);');
    expect(page).toContain("'consumer_cup')");
    // Nothing is written to the visitor's device by a choice.
    for (const file of ['cup', 'dom', 'index', 'stake', 'table', 'trophy']) {
      expect(await read(`src/zodiac-cup/${file}.mjs`), file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon/u);
    }
    expect(button).toContain('href={fomoBuyPath(item)}');
    expect(button).toContain("{short ? 'Buy' : `Buy ${item.name} with Fomo`}");
    expect(button).toContain('aria-label={short ? `Buy ${item.name} with Fomo` : undefined}');
    expect(button).toContain("trackAnalytics('astrofolio_fomo_open', { sign: item.asset.sign, source })");
    // A sign the market feed leaves out shows its last recorded close, dated.
    const price = functionBlock(source, 'priceReading');
    expect(price).toContain('const recorded = recordedCloseFor(sign);');
    expect(price).toContain('movement: `closing price on ${recorded.day}`');
    expect(source).not.toContain('function terminalMarketPath(');
    expect(source).not.toContain('function zodiacMarketsPath(');
  });

  it.each([
    { search: '?sign=gemini', publicSign: 'gemini', grantedSign: 'gemini', chosen: true },
    { search: '?sign=unknown', publicSign: 'sagittarius', grantedSign: 'scorpio', chosen: false },
  ])('keeps the opening priority and follows verified access ($search)', async ({
    search, publicSign, grantedSign, chosen,
  }) => {
    const { page, local, session, grant, revoke, recheck, canRead } = await openAstrofolio({ search });
    expect(canRead()).toBe(false);
    expect(page.active()).toBe(publicSign);
    // The season's sign is only an example, so nothing calls it the visitor's.
    expect(page.chosen()).toBe(chosen);
    expect(local.getItem).not.toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);
    await grant();
    expect(canRead()).toBe(true);
    expect(local.getItem).toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);
    expect(page.active()).toBe(grantedSign);
    expect(page.chosen()).toBe(true);

    function checkSelections() {
      for (const store of [local, session]) {
        store.setItem.mockClear();
        store.removeItem.mockClear();
      }
      page.selectCup('taurus');
      expect(page.active()).toBe('taurus');
      page.selectRail('aries');
      expect(page.active()).toBe('aries');
      expect(page.chosen()).toBe(true);
      for (const store of [local, session]) {
        expect(store.setItem).not.toHaveBeenCalled();
        expect(store.removeItem).not.toHaveBeenCalled();
      }
    }
    revoke();
    expect(page.active()).toBe(publicSign);
    expect(page.chosen()).toBe(chosen);
    local.getItem.mockClear();
    checkSelections();
    expect(local.getItem).not.toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);
    await recheck();
    expect(canRead()).toBe(true);
    expect(page.active()).toBe('aries');
    checkSelections();
    revoke();
  });

  it('keeps the sign a visit opened on when the season changes at midnight, and never puts a saved sign in the address', async () => {
    const { page, search, grant, revoke } = await openAstrofolio();
    expect(page.active()).toBe('sagittarius');
    vi.advanceTimersByTime(4000);
    page.render();
    expect(page.active()).toBe('sagittarius');
    await grant();
    expect(page.active()).toBe('scorpio');
    expect(search()).toBe('');
    revoke();
    expect(page.active()).toBe('sagittarius');
    page.selectCup('leo');
    expect(search()).toBe('?sign=leo');
  });

  describe('a sign DexScreener leaves out', () => {
    const WSOL = 'So11111111111111111111111111111111111111112';
    const GAPS = ['leo', 'virgo', 'sagittarius'];

    // Both price services over invented markets. `dex` lists the signs
    // DexScreener returns; `gecko` turns a requested pool into its answer.
    async function market({ dex, gecko }) {
      const { assets } = JSON.parse(await read('public/registry/zodiacs.registry.json'));
      const mints = Object.fromEntries(assets.map((asset) => [asset.sign, asset.native.address]));
      const pair = (sign) => ({
        chainId: 'solana',
        pairAddress: EXCHANGE_POOLS[sign],
        baseToken: { address: mints[sign] },
        quoteToken: { address: WSOL },
        priceUsd: '0.00003',
        priceChange: { h24: 1.5 },
        marketCap: 30_000,
        txns: { h24: { buys: 4 } },
      });
      const pool = (sign) => ({
        attributes: {
          address: EXCHANGE_POOLS[sign],
          base_token_price_usd: '0.0000267015925444648',
          price_change_percentage: { h24: '-0.686' },
          market_cap_usd: '26695.92',
          fdv_usd: '99999',
          transactions: { h24: { buys: 2, sells: 0 } },
        },
        relationships: {
          base_token: { data: { id: `solana_${mints[sign]}` } },
          quote_token: { data: { id: `solana_${WSOL}` } },
        },
      });
      const asked = [];
      const { page } = await openAstrofolio({
        fetch: async (url, { signal } = {}) => {
          if (url.startsWith('https://api.dexscreener.com/')) {
            return { ok: dex.length > 0, json: async () => dex.map(pair) };
          }
          if (url.startsWith('https://api.geckoterminal.com/')) {
            const pools = new URL(url).pathname.split('/').at(-1).split(',');
            asked.push(url);
            return gecko(pools.map((id) => pool(SIGNS.find((sign) => EXCHANGE_POOLS[sign] === id))), signal);
          }
          return new Promise(() => {});
        },
      });
      const opened = Date.now();
      await vi.waitFor(() => expect(page.market().status).not.toBe('loading'));
      const first = { quotes: page.market().quotes, after: Date.now() - opened };
      await vi.waitFor(() => expect(page.market().refreshing).toBe(false), { timeout: 10_000 });
      return { asked, first, page, read: page.market() };
    }
    const never = (signal) => new Promise((_resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); });
    const answer = (data) => ({ ok: true, json: async () => ({ data }) });
    const present = SIGNS.filter((sign) => !GAPS.includes(sign));

    it('takes its price from the same pool on GeckoTerminal, in one request for the missing signs', async () => {
      const { asked, read: batch } = await market({ dex: present, gecko: answer });
      expect(asked).toEqual([
        `https://api.geckoterminal.com/api/v2/networks/solana/pools/multi/${GAPS.map((sign) => EXCHANGE_POOLS[sign]).join(',')}`,
      ]);
      for (const sign of present) expect(batch.quotes[sign].priceUsd, sign).toBe('0.00003');
      for (const sign of GAPS) {
        expect({ ...batch.quotes[sign] }, sign).toEqual({
          priceUsd: 0.0000267015925444648, priceChange24h: '-0.686', marketCap: 26695.92, buys24h: 2,
          readAt: expect.any(String), kept: false,
        });
      }
    });

    it('keeps its own time through a refused refresh, and the prices beside it stay live', async () => {
      let refused = false;
      const { page, read: before } = await market({ dex: present, gecko: (pools) => (refused ? { ok: false } : answer(pools)) });
      refused = true;
      const after = await page.refreshMarket();
      expect(Date.parse(after.observedAt) - Date.parse(before.observedAt)).toBeGreaterThan(120_000);
      expect(after.stale).toBe(false);
      page.selectRail('leo');
      expect(after.quotes.leo).toMatchObject({ kept: true, readAt: before.quotes.leo.readAt });
      expect(page.stagePrice(after)).toEqual(['$0.0000267', expect.stringMatching(/^last read (at \d\d:\d\d|\d+ Dec)$/u)]);
      page.selectRail('aries');
      expect(page.stagePrice(after)).toEqual(['$0.00003', 'up 1.50% today']);
      refused = false;
      page.selectRail('leo');
      expect(page.stagePrice(await page.refreshMarket())).toEqual(['$0.0000267', 'down 0.69% today']);
    });

    it('is not asked about when DexScreener lists all twelve', async () => {
      const { asked, read: batch } = await market({ dex: SIGNS, gecko: answer });
      expect(asked).toEqual([]);
      expect(SIGNS.every((sign) => batch.quotes[sign].priceUsd === '0.00003')).toBe(true);
    });

    it('covers all twelve when DexScreener does not answer', async () => {
      const { asked, read: batch } = await market({ dex: [], gecko: answer });
      expect(asked).toHaveLength(1);
      expect(batch.status).toBe('ok');
      expect(Date.parse(batch.observedAt)).toBeGreaterThan(0);
      expect(SIGNS.every((sign) => batch.quotes[sign].buys24h === 2)).toBe(true);
    });

    it.each([
      ['does not answer', (_pools, signal) => never(signal)],
      ['starts an answer and stalls', (_pools, signal) => ({ ok: true, json: () => never(signal) })],
    ])('never waits: the other prices show at once when GeckoTerminal %s', async (_case, gecko) => {
      const { first, read: batch } = await market({ dex: present, gecko });
      expect(first.after).toBeLessThan(1000);
      for (const sign of present) expect(first.quotes[sign].priceUsd, sign).toBe('0.00003');
      for (const sign of GAPS) expect(first.quotes[sign], sign).toBeNull();
      // The request ends by itself, so the next refresh is on its way.
      expect(batch.status).toBe('ok');
      for (const sign of GAPS) expect(batch.quotes[sign], sign).toBeNull();
    });

    it.each([
      ['turns the request away', () => ({ ok: false, json: async () => ({ status: { error_code: 429 } }) })],
      ['cannot be reached', () => Promise.reject(new TypeError('Failed to fetch'))],
      ['answers with something unreadable', () => ({ ok: true, json: async () => { throw new SyntaxError('not JSON'); } })],
      ['answers for a different token', (pools) => answer(pools.map((pool) => ({ ...pool, relationships: { ...pool.relationships, base_token: { data: { id: 'solana_other' } } } })))],
      ['prices the pool in another currency', (pools) => answer(pools.map((pool) => ({ ...pool, relationships: { ...pool.relationships, quote_token: { data: { id: 'solana_other' } } } })))],
      ['has no price', (pools) => answer(pools.map((pool) => ({ ...pool, attributes: { ...pool.attributes, base_token_price_usd: null } })))],
    ])('keeps its last recorded close when GeckoTerminal %s', async (_case, gecko) => {
      const { read: batch } = await market({ dex: present, gecko });
      expect(batch.status).toBe('ok');
      for (const sign of GAPS) expect(batch.quotes[sign], sign).toBeNull();
      for (const sign of present) expect(batch.quotes[sign].priceUsd, sign).toBe('0.00003');
    });
  });

  it('says when the price by the button was read, once it is no longer live', async () => {
    const { page } = await openAstrofolio({ search: '?sign=leo' });
    const read = (stale, observedAt) => page.stagePrice({
      status: 'ok', stale, observedAt, quotes: { leo: { priceUsd: '0.0000267', priceChange24h: '-0.686' } },
    });
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    expect(read(false, now.toISOString())).toEqual(['$0.0000267', 'down 0.69% today']);
    // The daily change is as old as the price, so the time takes its place.
    expect(read(true, now.toISOString())).toEqual(['$0.0000267', `last read at ${clock}`]);
    // A page left open overnight: an hour alone would read as today's.
    expect(read(true, new Date(2026, 11, 19, 12).toISOString())).toEqual(['$0.0000267', 'last read 19 Dec']);
  });

  it('uses one market read shared by the stage, the Cup and the table', async () => {
    const source = await read('src/app.jsx');
    const rootBlock = functionBlock(source, 'Zodiacs');
    const cup = functionBlock(source, 'CampaignCup');
    expect(rootBlock.match(/const consumerMarket = useTwelveQuotes\(!technical && !pro, 0, loadAstrofolioQuotes\);/gu)).toHaveLength(1);
    expect(rootBlock.match(/batch=\{consumerMarket\}/gu)).toHaveLength(3);
    for (const block of [cup, functionBlock(source, 'SignStage'), functionBlock(source, 'TwelveTable')]) expect(block).not.toContain('useTwelveQuotes(');
    // The Cup reads no market of its own: only the record beside it, and that
    // only when the page did not already carry it.
    const files = await Promise.all(['cup', 'dom', 'index', 'stake', 'table', 'trophy'].map((file) => read(`src/zodiac-cup/${file}.mjs`)));
    expect(files.join('\n').match(/fetch\(/gu)).toHaveLength(1);
    expect(files.join('\n')).not.toMatch(/dexscreener\.com|geckoterminal\.com|jup\.ag/u);
    expect(source).not.toContain('function ConsumerMarketSnapshot(');
    expect(source).not.toContain('<summary>See market details</summary>');

    const movement = functionBlock(source, 'plainMarketMovement');
    expect(movement).toContain("up ${formatPercent(movement).replace('+', '')} today");
    expect(movement).toContain("down ${formatPercent(Math.abs(movement)).replace('+', '')} today");
    expect(movement).toContain("return 'unchanged today'");
    expect(movement).toContain("return 'movement unavailable'");
    const vitrinePrice = functionBlock(source, 'VitrinePrice');
    expect(functionBlock(source, 'priceReading')).toContain("change > 0 ? 'up' : change < 0 ? 'down' : 'flat'");
    expect(vitrinePrice).toContain('className={`vitrine-price__movement is-${direction}`}');

    const fallback = await read('public/astrofolio/index.html');
    expect(fallback).toContain('<span id="market-snapshot" class="terminal-compat-target" aria-hidden="true"></span>');
    expect(fallback).not.toContain('class="static-snapshot"');
  });

  it('does not insert defensive purchase copy into the Astrofolio journey', async () => {
    const source = await read('src/app.jsx');
    const fallback = await read('public/astrofolio/index.html');
    const removed = [
      'If you want to go further',
      'Most people stop at browsing, and that is fine.',
      'Astrofolio.xyz is a separate website.',
      'Zodiacs.org does not take payment or complete purchases.',
      'Can I buy a Zodiac on Zodiacs.org?',
    ];
    for (const copy of removed) {
      expect(source, copy).not.toContain(copy);
      expect(fallback, copy).not.toContain(copy);
    }
    expect(source).not.toContain('function ConsumerBuyGuide(');
    expect(fallback).not.toContain('id="buying-guide"');
    expect(fallback).not.toContain('href="#buying-guide"');
    expect(fallback).toContain('href="/astrofolio/">Astrofolio</a>');
    expect(fallback).not.toContain('href="https://astrofolio.xyz/"');
  });

  it('keeps the opening, the buying steps, the table, the address check and the facts exact', async () => {
    const source = await read('src/app.jsx');
    expect(source).not.toContain('function ConsumerIntroduction(');
    const hero = functionBlock(source, 'CampaignHero');
    // The film opens the page, so its headline is the page's one h1.
    expect(hero).toContain('<h1 id="campaign-hero-title">Twelve signs. Twelve tokens.</h1>');
    expect(hero).toContain('<p>Twelve tokens, one for every sign. Each has its own design and public record.</p>');
    expect(hero).toContain('<p>One for every sign, each with its own design, its own story and a public record. Find yours and turn it over.</p>');
    ordered(hero, [
      '<a className="campaign-button" href="#buy"><span>How buying works</span></a>',
      '<p className="campaign-hero__name">Astro<em>folio</em></p>',
      '<a className="campaign-discover" href="#the-twelve">',
      '<span className="campaign-discover__pill">Discover more</span>',
      '<svg className="campaign-discover__cue"',
    ]);
    expect(hero).toContain('<a className="campaign-button campaign-button--light" href="#the-twelve">');
    expect(hero).toContain('<a className="campaign-button" href="#buy"><span>How buying works</span></a>');
    const app = functionBlock(source, 'CampaignApp');
    ordered(app, [
      '<h3>Get the app</h3>', '<h3>Add funds</h3>', '<h3>Open {sign.name}</h3>', 'className="taps__act"', 'className="taps__phone"',
    ]);
    expect(normalizedText(app)).toContain('Nobody ever needs your recovery phrase.');
    expect(app).toContain('id="buy" className="taps reveal" aria-labelledby="campaign-app-title"');
    expect(app).toContain('<h2 id="campaign-app-title">Make {sign.name} yours.</h2>');
    expect(app).toContain('href={FOMO_APP_STORE_URL} rel="external nofollow noopener"');
    expect(app).toContain('href={FOMO_PLAY_URL} rel="external nofollow noopener"');
    expect(app).toContain('<a href="/fomo/">Zodiacs on Fomo');
    expect(app).not.toContain('/terminal/');

    const table = functionBlock(source, 'TwelveTable');
    expect(table).toContain('id="all-twelve" className="twelve reveal" aria-labelledby="twelve-title"');
    expect(table).toContain('<p>Names can be copied. The address is what makes a Zodiac the real one.');
    ordered(table, ['>Sign</th>', '>Price</th>', '>Wallets</th>', '>In the Cup</th>', '>Official address on Solana</th>']);
    expect(table).toContain('const address = item.representations.solana.address;');
    expect(table).toContain('<CopyChip text={address} display={truncateAddress(address, 6, 6)} />');
    expect(table).toContain('<FomoBuyButton item={item} source="table" short />');

    const facts = functionBlock(source, 'AstrofolioFacts');
    for (const line of PLAIN_FACTS) expect(facts).toContain(`<p>${line}</p>`);
    expect(facts).toContain(`{[${MOVED.about.map((id) => `'${id}'`).join(', ')}].map((id) =>`);
    expect(facts).toContain('<a href="https://shop.app/m/41mzeq7f2h" rel="noopener noreferrer external">');

    expect(source).not.toContain('function ConsumerTerminalStrip(');
    expect(functionBlock(source, 'FomoBuyButton')).toContain('href={fomoBuyPath(item)}');
    expect(source).not.toContain('function ConsumerMarketGateway(');

    const marketLoader = functionBlock(source, 'loadTwelveMarketQuotes');
    expect(marketLoader).toContain('isPinnedPairForSign(pair, sign)');
    expect(marketLoader).toContain('buys24h: toNonNegativeNumber(pair.txns?.h24?.buys)');
    expect(marketLoader).toContain('latest/dex/pairs/solana/${missingPairIds.join(\',\')}');
    expect(marketLoader).toContain('const pair = configured');
    expect(marketLoader).toContain('pinnedPairsBySign.get(sign.asset.sign) || null');
    expect(marketLoader).not.toContain('configured ? market?.bestPair');
    const pinnedValidator = functionBlock(source, 'isPinnedPairForSign');
    expect(pinnedValidator).toContain('pair?.pairAddress === config.pairId');
    expect(pinnedValidator).toContain('pair?.baseToken?.address === mint');
    expect(pinnedValidator).toContain('pair?.quoteToken?.address === SOLANA_WRAPPED_SOL_MINT');
    const marketParser = functionBlock(source, 'parseMarketContextPayload');
    expect(marketParser).not.toContain('|| pairs[0]');

    const verifier = functionBlock(source, 'ConsumerVerifier');
    expect(verifier).toContain('<h2 id="consumer-verify-title">Check a Zodiac token address</h2>');
    expect(verifier).toContain('Paste the token address shown where you found it. We&rsquo;ll tell you whether it appears in the verified list. This checks a token address, not a personal account. Never paste a recovery phrase.');
    expect(verifier).not.toContain('This checker only shows information. It cannot move money or approve anything.');
    expect(verifier).not.toContain('vrf__examples');
    expect(verifier).not.toContain('mono');

    const fallback = await read('public/astrofolio/index.html');
    expect(source).not.toContain('function ConsumerClosing(');
    expect(fallback).not.toContain('<section class="static-astrofolio-closing"');
    expect(functionBlock(source, 'TerminalViewLink')).toContain("{pro ? 'Open the Terminal' : 'Astrofolio'}");
    expect(functionBlock(source, 'SiteEnd')).not.toContain('shop.astrofolio.xyz');
    const staticFooter = fallback.slice(fallback.indexOf('<footer class="zfooter zfooter--compact">'), fallback.indexOf('</footer>', fallback.indexOf('<footer class="zfooter zfooter--compact">')));
    expect(staticFooter).not.toContain('shop.astrofolio.xyz');
    expect(source).not.toContain('function ConsumerPreferenceBanner(');
    expect(source).not.toContain('data-terminal-preference-banner');
    expect(source).not.toContain('TERMINAL_PRO_BANNER_DISMISSED_KEY');
  });

  it('keeps consumer navigation on Astrofolio and market depth on Terminal', async () => {
    const source = await read('src/app.jsx');
    const header = functionBlock(source, 'Header');
    expect(header).toContain("const terminalNav = {");
    expect(header).toContain("href: '/astrofolio/'");
    expect(header).toContain("label: 'Astrofolio'");
    expect(header).toContain("description: 'Official Zodiac token collection'");
    expect(header).not.toContain("label: 'Terminal'");

    const proStart = source.indexOf('<main id="main" className="zd terminal-pro">');
    const proMounted = source.slice(proStart, source.indexOf('</main>', proStart));
    ordered(proMounted, [
      '<ProMasthead batch={proMarket} />',
      '<ProSelectedSign sign={sign} batch={proMarket} />',
      '<ProMarketBoard active={activeTicker} setActive={setActiveTicker} batch={proMarket} />',
      '<ProMarketsGateway sign={sign} />',
      '<ConsumerMarketBriefing active={activeTicker} sharedMarket={proMarket} />',
      '<ProResearchSection sign={sign} />',
      '<ProVerifierLink sign={sign} />',
      '<MarketVenueNotice />',
    ]);
    expect(source.slice(source.indexOf('</main>', proStart))).toContain(
      '<SiteEnd tagline="Live market context, anchored to verified public records." />',
    );
    expect(functionBlock(source, 'ProMasthead')).toContain('<h1 id="pro-terminal-title">Terminal</h1>');
    expect(source).toContain('const proMarket = useTwelveQuotes(pro);');
  });

  it('preserves view-switch analytics enums and resilient storage', async () => {
    const source = await read('src/app.jsx');
    const link = functionBlock(source, 'TerminalViewLink');
    const remember = functionBlock(source, 'rememberTerminalView');
    expect(link).toContain("const direction = pro ? 'consumer_to_pro' : 'pro_to_consumer'");
    expect(link).toContain('data-terminal-view-link={view}');
    expect(link).not.toMatch(/role=["']switch/gu);
    expect(remember).toContain('window.localStorage.setItem(TERMINAL_VIEW_STORAGE_KEY, view)');
    expect(remember).toMatch(/try \{[\s\S]*?\} catch/gu);
    expect(remember).toContain("trackAnalytics('terminal_view_switch', { surface, direction })");
  });

  it('keeps legacy market intent mapped to the canonical Terminal URL', async () => {
    const source = await read('src/app.jsx');
    expect(source).toContain("market: 'market'");
    expect(source).toContain("briefing: 'briefing'");
    expect(source).toContain("research: 'research'");
    expect(source).toContain("outlook: 'briefing'");
    expect(source).toContain('window.location.replace(`/terminal/${clean.size ? `?${clean}` : \'\'}#${proDestination}`)');
    const html = await read('public/astrofolio/index.html');
    for (const id of ['market', 'briefing', 'research', 'outlook']) {
      expect(html).toContain(`<span id="${id}" class="terminal-compat-target" aria-hidden="true"></span>`);
    }
  });

  it('leaves technical Registry instruments on the technical branch', async () => {
    const source = await read('src/app.jsx');
    const start = source.indexOf('<main id="main" className="zd technical-registry">');
    const mounted = source.slice(start, source.indexOf('</main>', start));
    expect(mounted).toContain('<PulseSection />');
    expect(mounted).toContain('<StandingsSection />');
    const standings = functionBlock(source, 'StandingsSection');
    expect(standings).toContain('entry?.capturedAt || dist?.capturedAt');
    expect(standings).toContain('Each sign keeps its own');
    expect(standings).toContain('Token accounts are');
    expect(standings).toContain('not verified people or unique wallet owners');
    expect(standings).not.toContain('wallet concentration is lower');
  });
});

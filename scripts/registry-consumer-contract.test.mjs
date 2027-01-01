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
const SHOP_IMAGE_PATHS = [
  '/assets/astrofolio/merch/hoodie-800.webp',
  '/assets/astrofolio/merch/cap-800.webp',
  '/assets/astrofolio/merch/t-shirt-800.webp',
];
// Trimmed 2026-10-09 (owner request): questions already answered by the
// page's own sections (what Astrofolio is, official addresses, Solana and
// Base, merchandise) left the list.
const EXPECTED_FAQS = [
  {
    q: 'Do I need a wallet to browse?',
    a: 'No. You can browse the collection, see market context, and verify addresses without connecting a wallet.',
  },
  {
    q: 'What are the risks?',
    a: 'Zodiac tokens are speculative and can be volatile or hard to sell. Prices can fall to zero, and wallet mistakes or scams can cause permanent loss.',
  },
  {
    // The answer describes the Terminal; the trading sentence it used to
    // repeat stays in the market and venue notice directly below the FAQ.
    q: 'What is the Terminal?',
    a: 'The Terminal is the market view for all twelve Zodiacs, with live prices, charts, and liquidity side by side. It shows market data only.',
  },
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

// "What is Astrofolio?": the three answers and the risk line, the same in
// the no-JS shell and the app.
const ABOUT_ASTROFOLIO = [
  'What is Astrofolio?',
  'Twelve tokens, one for each sign. Each Zodiac is a crypto token on the Solana blockchain, with a matching version on Base. You can buy, hold and sell it like other crypto.',
  'Why the zodiac? Everyone is born under one of the twelve signs, and people have passed them down for 2,400 years, from clay tablets to your phone’s keyboard. A Zodiac makes your sign something you can own, give a friend on their birthday, and keep. How is this different from other memecoins? →',
  'How do I get one? Pick your sign and tap Buy with Fomo. Fomo is a free app for iPhone, Android and the web.',
  'Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.',
];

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
      // The film opens the page (owner, 2026-12), then the twelve cards. The
      // Zodiac Cup comes after the story (owner, 2027-01: one Cup film, and a
      // card for each sign).
      'id="official-twelve"',
      'astrofolio-season-bag:start',
      'astrofolio-cards:start',
      'id="the-twelve"',
      'id="consumer-sign-preview"',
      'astrofolio-cards:end',
      'id="about"',
      'id="buy"',
      'id="story"',
      'zodiac-cup:start',
      'id="zodiac-cup"',
      'id="market-snapshot"',
      'id="market-layer"',
      'id="terminal"',
      'zodiac-cup:end',
      'id="shop"',
      'id="collection"',
      'id="registry"',
      'id="verify"',
      'id="faq"',
      'data-terminal-market-notice',
      // The Cup's record sits outside the application's root, so mounting
      // never removes it before the Cup has read it.
      'zodiac-cup-record:start',
    ]);

    // The film and its caption hold the page's one h1; the season bag carries
    // the first Fomo action after it; the cards carry all twelve.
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

    const bag = html.slice(html.indexOf('<!-- astrofolio-season-bag:start -->'), html.indexOf('<!-- astrofolio-season-bag:end -->'));
    expect(bag).toContain('<aside class="campaign-bag campaign-bag--static" aria-label="Buy Leo" data-campaign-bag="leo"');
    expect(bag).toContain('href="https://fomo.family/coin?address=8Cd7wXoPb5Yt9cUGtmHNqAEmpMDrhfcVqnGbLC48b8Qm&amp;chainId=1399811149"');
    expect(bag).toContain('src="/assets/venues/fomo-official.svg"');
    expect(bag).toContain('data-fomo-buy="leo"');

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
    expect(html.match(/data-fomo-buy="[a-z]+"/gu)).toHaveLength(13);
    expect(html.match(/href="https:\/\/fomo\.family\/coin\?address=[^"&]+&amp;chainId=1399811149"/gu)).toHaveLength(13);
    expect(bag.match(/<small>Leo <span class="btn--fomo__zodiac-emoji" aria-hidden="true">♌️<\/span><\/small><strong>Buy with Fomo<\/strong>/gu)).toHaveLength(1);

    // A newcomer's three questions come before buying, in the app's words.
    const about = section(html, 'about');
    for (const line of ABOUT_ASTROFOLIO) expect(normalizedText(about)).toContain(line);
    expect(about).toContain('<a href="/thesis/">How is this different from other memecoins? <span aria-hidden="true">→</span></a>');
    expect(about).toContain('<a href="#buy">Fomo</a>');

    const buy = section(html, 'buy');
    expect(normalizedText(buy)).toContain('In the Fomo app Buy yours in a few&nbsp;taps.');
    expect(buy).toContain('href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427" rel="external nofollow noopener"');
    expect(buy).toContain('href="https://play.google.com/store/apps/details?id=family.fomo.app" rel="external nofollow noopener"');
    expect(buy).toContain('href="https://fomo.family/" rel="external nofollow noopener"');
    expect(buy).toContain('href="/fomo/">Zodiacs on Fomo');
    // One screen: three steps in order, the app buttons inside the first.
    ordered(buy, [
      '<h3>Get the app</h3>', 'class="taps__stores"', '<h3>Add funds</h3>', '<h3>Open your sign</h3>', 'class="taps__phone"',
    ]);
    expect(buy.match(/<li>/gu)).toHaveLength(3);
    expect(normalizedText(buy)).toContain('Nobody ever needs your recovery phrase.');
    expect(normalizedText(buy)).toContain('Values have changed since.');
    expect(html).not.toMatch(/href="\/terminal\/\?sign=[a-z]+#selected"/gu);

    // The thesis in words: the headline, the eight carriers and the link.
    const story = section(html, 'story');
    expect(normalizedText(story)).toContain('It has outlived everything that carried&nbsp;it.');
    expect(story.match(/<li><b>/gu)).toHaveLength(8);
    expect(story).toContain('href="/thesis/"><span>Read the story</span>');
    expect(html).not.toContain('See market details');
    expect(html).not.toContain('class="static-terminal-gateway"');
    const shop = section(html, 'shop');
    for (const href of [
      'https://shop.app/m/41mzeq7f2h',
      'https://shop.app/products/9655740694871/astrofolio-t-shirt',
      'https://shop.app/products/9654676455767/astrofolio-cap',
      'https://shop.app/products/9654762504535/astrofolio-hoodie',
    ]) {
      expect(shop).toContain(`href="${href}"`);
    }
    for (const image of SHOP_IMAGE_PATHS) {
      expect(shop).toContain(`src="${image}"`);
      await expect(access(resolve(root, `public${image}`))).resolves.toBeUndefined();
    }
    ordered(shop, SHOP_IMAGE_PATHS.map((image) => `src="${image}"`));
    expect(shop).not.toContain('cdn.shopify.com');
    expect(html).not.toContain('data-terminal-preference-banner');

    const registry = section(html, 'registry');
    expect(normalizedText(registry)).toContain('Names and symbols can be copied. The Registry identifies each official Zodiac by its complete token address.');
    expect(normalizedText(registry)).toContain("Open the verified list, then use your browser's Find command to search for the complete address. Never paste a recovery phrase.");
    expect(registry).toContain('id="verify"');
    expect(registry).toContain('class="consumer-destinations__card static-verifier"');
    expect(registry).toContain('href="/registry/">Browse all twelve records');
    expect(registry).toContain('href="/registry/zodiacs.registry.json">Open the verified address list');
  });

  it('pins the hydrated consumer composition in the same order', async () => {
    const source = await read('src/app.jsx');
    const start = source.indexOf('<main id="main" className="zd consumer-registry consumer-campaign">');
    const mounted = source.slice(start, source.indexOf('</main>', start));
    ordered(mounted, [
      '<CampaignHero ',
      '<CampaignBag sign={sign} batch={consumerMarket} onPick={pickFromBag} />',
      '<ZodiacCards',
      '<CampaignAbout />',
      '<CampaignApp sign={sign} />',
      '<ConsumerStory sign={sign} />',
      '<CampaignCup',
      '<ConsumerShop />',
      '<ConsumerCabinet />',
      '<ConsumerRegistryGuide sign={sign} />',
      '<ConsumerFaq />',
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

  it('builds the opening, the Cup and the bag as accessible, motion-aware controls', async () => {
    const source = await read('src/app.jsx');
    const hero = functionBlock(source, 'CampaignHero');
    const film = functionBlock(source, 'useCampaignFilm');
    const cup = functionBlock(source, 'CampaignCup');
    const cards = functionBlock(source, 'ZodiacCards');
    const back = functionBlock(source, 'CardBack');
    const bag = functionBlock(source, 'CampaignBag');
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

    // Every card's back carries its story's source, its price, its button, the
    // risk and its links, and the button never scrolls out of reach.
    for (const needle of [
      '{card.story}', '{card.quote}', '{card.by}', 'Buy only what you can afford to lose.',
      '<VitrinePrice sign={item} batch={batch} />', '<FomoBuyButton item={item} source="card" />',
      'href={howToBuyPath(item)}', 'href={registryProfilePath(item)}', 'href={`/${card.sign}/`}',
      'REGISTRY_EXCHANGE_ENABLED && <a href={`${REGISTRY_EXCHANGE_PATH}#${card.sign}`}',
      "trackAnalytics('astrofolio_venue_route_open', { sign: card.sign })",
    ]) expect(back).toContain(needle);
    ordered(back, ['className="zcard__read"', 'className="zcard__own"', '<FomoBuyButton']);
    // A card is a button that opens a dialog, and nothing turns for someone
    // who asked for stillness.
    expect(cards).toContain('aria-haspopup="dialog"');
    expect(cards).toContain('dialog.showModal();');
    expect(cards).toContain('const still = () => motionPaused || matchesMedia(CAMPAIGN_REDUCED_MOTION_QUERY);');
    expect(cards).toContain('opener?.focus({ preventScroll: true })');
    // The Cup is its own script, asked for once, and the section says where
    // the prices and buttons are when it cannot load.
    expect(functionBlock(source, 'loadZodiacCup')).toContain("zodiacCupRequest ??= import('/assets/zodiac-cup.js')");
    expect(cup).toContain('id="zodiac-cup"');
    expect(cup).toContain('aria-label="The Zodiac Cup"');
    expect(cup).toContain('.catch(() => { if (!gone) setFailed(true); });');
    expect(cup).toContain('<a href="#the-twelve">the twelve cards</a>');
    // A choice anywhere moves the whole page and the address bar, and is counted once.
    const page = functionBlock(source, 'Zodiacs');
    expect(page).toContain("url.searchParams.set('sign', next.asset.sign)");
    expect(page).toContain("window.history.replaceState(null, '', `${url.pathname}?${url.searchParams}${url.hash}`)");
    expect(page).toContain("trackAnalytics('registry_sign_selected', { sign: next.asset.sign, source });");
    expect(page).toContain("'consumer_card')");
    expect(page).toContain("'consumer_cup')");
    expect(page).toContain("'consumer_bag')");
    // Nothing is written to the visitor's device by a choice.
    for (const file of ['cup', 'dom', 'index', 'relay', 'stake', 'table', 'trophy']) {
      expect(await read(`src/zodiac-cup/${file}.mjs`), file).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon/u);
    }
    expect(source).toContain("const CAMPAIGN_PHONE_QUERY = '(max-width: 900px)';");
    // The opening sticks only behind the cards, inside one stack.
    ordered(source, [
      '<div className="campaign-stack">',
      '<CampaignHero ',
      '<CampaignBag sign={sign} batch={consumerMarket} onPick={pickFromBag} />',
      '<ZodiacCards',
      '</div>',
      '<CampaignAbout />',
      '<CampaignApp sign={sign} />',
    ]);
    // Phones: the bag's sign opens a sheet of all twelve. A sign picked there
    // changes the page without moving it.
    expect(bag).toContain('const phone = useMediaMatch(CAMPAIGN_PHONE_QUERY);');
    expect(bag).toContain('aria-haspopup="dialog"');
    expect(bag).toContain('className="campaign-sheet"');
    expect(bag).toContain('aria-labelledby="campaign-sheet-title"');
    expect(bag).toContain('sheet.showModal();');
    expect(bag).toContain('aria-pressed={item.ticker === sign.ticker}');
    expect(bag).toContain('onPick(item.ticker);');
    expect(bag).toContain("openerRef.current?.focus({ preventScroll: true });");
    expect(button).toContain('href={fomoBuyPath(item)}');
    expect(button).toContain('/assets/venues/fomo-official.svg');
    expect(button).toContain('<small>{item.name} <span className="btn--fomo__zodiac-emoji" aria-hidden="true">{zodiacEmoji(item)}</span></small><strong>Buy with Fomo</strong>');
    expect(button).toContain("trackAnalytics('astrofolio_fomo_open', { sign: item.asset.sign, source })");
    expect(button).not.toContain(' selected</small>');
    expect(functionBlock(source, 'zodiacEmoji')).toContain("`${symbol}\\uFE0F`");

    expect(bag).toContain('<FomoBuyButton item={sign} source="bag" />');
    // The bag rests over the opening and the Cup, which has its own prices and
    // button. It is measured before the first paint, so it never shows over
    // the opening and then slides away.
    expect(bag).toContain('const [shown, setShown] = useState(false);');
    expect(bag).toContain('useLayoutEffect(() => {');
    expect(bag).toContain('if (cards && cards.bottom > viewport * 0.45) next = false;');
    // A sign the market feed leaves out shows its last recorded close, dated.
    expect(bag).toContain('const recorded = quote || waiting ? null : recordedCloseFor(sign);');
    expect(bag).toContain('<span>{recorded.day}</span>');
    expect(bag).not.toContain("hero.dataset.caption");
    expect(bag).toContain("inert={shown ? undefined : ''}");
    expect(bag).toContain("aria-hidden={shown ? undefined : 'true'}");
    expect(bag).toContain("document.querySelector('.consumer-campaign > .ftr')");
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
      page.selectBag('aries');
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
      page.selectBag('leo');
      expect(after.quotes.leo).toMatchObject({ kept: true, readAt: before.quotes.leo.readAt });
      expect(page.bagPrice(after)).toEqual(['$0.0000267', expect.stringMatching(/^(at \d\d:\d\d|\d+ Dec)$/u)]);
      page.selectBag('aries');
      expect(page.bagPrice(after)).toEqual(['$0.00003', '+1.50%']);
      refused = false;
      page.selectBag('leo');
      expect(page.bagPrice(await page.refreshMarket())).toEqual(['$0.0000267', '-0.69%']);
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

  it('says when the price in the bag was read, once it is no longer live', async () => {
    const { page } = await openAstrofolio({ search: '?sign=leo' });
    const read = (stale, observedAt) => page.bagPrice({
      status: 'ok', stale, observedAt, quotes: { leo: { priceUsd: '0.0000267', priceChange24h: '-0.686' } },
    });
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    expect(read(false, now.toISOString())).toEqual(['$0.0000267', '-0.69%']);
    // The daily change is as old as the price, so the time takes its place.
    expect(read(true, now.toISOString())).toEqual(['$0.0000267', `at ${clock}`]);
    // A page left open overnight: an hour alone would read as today's.
    expect(read(true, new Date(2026, 11, 19, 12).toISOString())).toEqual(['$0.0000267', '19 Dec']);
  });

  it('uses one market read shared by the bag, the cards and the Cup', async () => {
    const source = await read('src/app.jsx');
    const rootBlock = functionBlock(source, 'Zodiacs');
    const cup = functionBlock(source, 'CampaignCup');
    const bag = functionBlock(source, 'CampaignBag');
    expect(rootBlock.match(/const consumerMarket = useTwelveQuotes\(!technical && !pro, 0, loadAstrofolioQuotes\);/gu)).toHaveLength(1);
    expect(rootBlock.match(/batch=\{consumerMarket\}/gu)).toHaveLength(3);
    for (const block of [cup, bag, functionBlock(source, 'ZodiacCards')]) expect(block).not.toContain('useTwelveQuotes(');
    // The Cup reads no market of its own: only the record beside it, and that
    // only when the page did not already carry it.
    const files = await Promise.all(['cup', 'dom', 'index', 'relay', 'stake', 'table', 'trophy'].map((file) => read(`src/zodiac-cup/${file}.mjs`)));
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
    expect(vitrinePrice).toContain("change > 0 ? 'up' : change < 0 ? 'down' : 'flat'");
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

  it('keeps the collection story, Shop, Registry guide, and FAQs exact', async () => {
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
      '<h3>Get the app</h3>', 'className="taps__stores"', '<h3>Add funds</h3>', '<h3>Open your sign</h3>', 'className="taps__phone"',
    ]);
    expect(normalizedText(app)).toContain('Nobody ever needs your recovery phrase.');
    const about = functionBlock(source, 'CampaignAbout');
    expect(about).toContain('id="about" className="campaign-about reveal" aria-labelledby="campaign-about-title"');
    for (const line of ABOUT_ASTROFOLIO) expect(normalizedText(about)).toContain(line);
    expect(about).toContain('<a href="/thesis/">How is this different from other memecoins? <span aria-hidden="true">→</span></a>');
    expect(about).toContain('<a href="#buy">Fomo</a>');
    expect(app).toContain('<span id="buy" className="taps__at" aria-hidden="true" />');
    expect(app).toContain('<h2 id="campaign-app-title">Buy yours in a few&nbsp;taps.</h2>');
    expect(app).toContain('href={FOMO_APP_STORE_URL} rel="external nofollow noopener"');
    expect(app).toContain('href={FOMO_PLAY_URL} rel="external nofollow noopener"');
    expect(app).toContain('<a href="/fomo/">Zodiacs on Fomo');
    expect(app).not.toContain('/terminal/');

    const story = functionBlock(source, 'ConsumerStory');
    expect(story).toContain('id="thesis" className="outlived"');
    expect(story).toContain('<h2 id="consumer-story-title">It has outlived everything that carried&nbsp;it.</h2>');
    expect(story).toContain('href="/thesis/"><span>Read the story</span>');
    expect(story).toContain('Today’s symbol is drawn on all eight so you can follow it. The oldest forms were written differently.');

    const shop = functionBlock(source, 'ConsumerShop');
    expect(shop).toContain('id="shop" className="consumer-shop reveal"');
    expect(shop).toContain('<h2 id="consumer-shop-title">Wear your sign.</h2>');
    expect(shop).toContain('href="https://shop.app/m/41mzeq7f2h" rel="noopener noreferrer external"');
    expect(shop).toContain('{ASTROFOLIO_SHOP_PRODUCTS.map((product, index) =>');
    const shopProductsStart = source.indexOf('    const ASTROFOLIO_SHOP_PRODUCTS = Object.freeze([');
    const shopProducts = source.slice(shopProductsStart, source.indexOf('\n    function ConsumerShop(', shopProductsStart));
    for (const href of [
      'https://shop.app/products/9655740694871/astrofolio-t-shirt',
      'https://shop.app/products/9654676455767/astrofolio-cap',
      'https://shop.app/products/9654762504535/astrofolio-hoodie',
    ]) {
      expect(shopProducts).toContain(`href: '${href}'`);
    }
    for (const image of SHOP_IMAGE_PATHS) {
      expect(shopProducts).toContain(`image: '${image}'`);
    }
    ordered(shopProducts, SHOP_IMAGE_PATHS.map((image) => `image: '${image}'`));
    expect(shopProducts).not.toContain('cdn.shopify.com');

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

    const cabinet = functionBlock(source, 'ConsumerCabinet');
    expect(cabinet).toContain('id="cabinet" className="consumer-cabinet-section reveal"');
    expect(cabinet).toContain('<h2 id="consumer-cabinet-title">Cabinet of Twelve</h2>');
    expect(cabinet).toContain('<span>Open the Cabinet</span><span className="consumer-purpose__arrow"');
    expect(cabinet).toContain('{SIGNS.map((item, index) =>');
    expect(cabinet).toContain("aries: { finish: 'crown', numeral: 'V', count: '×12' }");
    expect(cabinet).toContain("aquarius: { finish: 'gold', numeral: 'IV', count: '×3' }");

    const verifier = functionBlock(source, 'ConsumerVerifier');
    expect(verifier).toContain('function ConsumerVerifier({ embedded = false })');
    expect(verifier).toContain("const Wrapper = embedded ? 'div' : 'section'");
    expect(verifier).toContain("(embedded ? ' is-embedded' : '')");
    expect(verifier).toContain('<h3 id="consumer-verify-title">Verify an address</h3>');
    expect(verifier).toContain('Check a Zodiac token address');
    expect(verifier).toContain('Paste the token address shown where you found it. We&rsquo;ll tell you whether it appears in the verified list. Never paste a recovery phrase.');
    expect(verifier).toContain('This checks a token address, not a personal account.');
    expect(verifier).not.toContain('This checker only shows information. It cannot move money or approve anything.');
    expect(verifier).not.toContain('vrf__examples');
    expect(verifier).not.toContain('mono');
    const registry = functionBlock(source, 'ConsumerRegistryGuide');
    expect(registry).toContain('id="registry" className="consumer-registry-guide campaign-record reveal"');
    expect(registry).toContain('<h2 id="consumer-registry-title">Check the address, not the name.</h2>');
    expect(registry).toContain('<code>{origin.slice(0, 4)}<span>{origin.slice(4, -4)}</span>{origin.slice(-4)}</code>');
    expect(registry).toContain('Base counterpart <code>{truncateAddress(counterpart, 6, 4)}</code>');
    expect(registry).toContain('<ConsumerVerifier embedded />');
    expect(registry).toContain('Open the complete {sign.name} record');
    const faqStart = source.indexOf('    const CONSUMER_FAQS = [');
    const faqSource = source.slice(faqStart, source.indexOf('    function ConsumerFaq(', faqStart));
    expect(faqSource.match(/\n\s*q:/gu)).toHaveLength(EXPECTED_FAQS.length);
    ordered(faqSource, [
      "q: 'Do I need a wallet to browse?'",
      "q: 'What are the risks?'",
      "q: 'What is the Terminal?'",
    ]);
    const fallback = await read('public/astrofolio/index.html');
    const staticFaq = section(fallback, 'faq');
    expect(staticFaq.match(/<details\s+class="consumer-faq__item">/gu)).toHaveLength(EXPECTED_FAQS.length);
    ordered(staticFaq, [
      '<summary>Do I need a wallet to browse?</summary>',
      '<summary>What are the risks?</summary>',
      '<summary>What is the Terminal?</summary>',
    ]);
    for (const item of EXPECTED_FAQS) {
      expect(faqSource).toContain(`q: '${item.q}'`);
      expect(faqSource).toContain(`a: '${item.a}'`);
      expect(normalizedText(staticFaq)).toContain(`${item.q} ${item.a}`);
    }
    const schemaDocuments = [...fallback.matchAll(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/gu)]
      .map((match) => JSON.parse(match[1]));
    const schemaFaq = schemaDocuments
      .flatMap((document) => document['@graph'] ?? [document])
      .find((node) => node['@type'] === 'FAQPage');
    expect(schemaFaq.mainEntity.map((item) => ({
      q: item.name,
      a: item.acceptedAnswer.text,
    }))).toEqual(EXPECTED_FAQS);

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

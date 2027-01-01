import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { REGISTRY_AURA_ENTRY_COPY, injectRegistryAuraLanding } from '../src/lib/registry-aura-entry.mjs';
import { resolveAstrofolioSeasonUtc, seasonsFromRegistry } from '../scripts/astrofolio-season.mjs';
import { consumerizeRegistryCollection } from '../scripts/registry-consumer-entry.mjs';
import { ASTROFOLIO_CARDS } from '../src/astrofolio-cards.mjs';
import { EXCHANGE_POOLS } from '../src/exchange/pools.mjs';
import { readCup } from '../src/zodiac-cup/record.mjs';
import { SIGNS } from '../src/zodiac-cup/signs.mjs';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const OUT = process.env.OUT_DIR ?? null;
const counts = { dex: 0, dexPairs: 0, gecko: 0, wikimedia: 0, jupiter: 0, wallet: 0 };
const registry = JSON.parse(await readFile(new URL('../public/registry/zodiacs.registry.json', import.meta.url), 'utf8'));
const expectedSeason = resolveAstrofolioSeasonUtc(new Date(), seasonsFromRegistry(registry));
const cup = readCup(JSON.parse(await readFile(new URL('../public/assets/data/zodiac-cup.v1.json', import.meta.url), 'utf8')));
const monthOrder = cup.order.map((i) => SIGNS[i].name);
const WSOL_MINT = 'So11111111111111111111111111111111111111112';
const ABOUT_ANSWERS = ['Twelve tokens, one for each sign.', 'Why the zodiac?', 'How do I get one?'];
const ABOUT_RISK = 'Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.';

function fixturePair({ mint, pairAddress, index, canonical = false }) {
  const libra = mint === '7Zt2KUh5mkpEpPGcNcFy51aGkh9Ycb5ELcqRH1n2GmAe';
  if (libra && !canonical) {
    return {
      chainId: 'solana',
      dexId: 'meteora',
      pairAddress: '7hoH1PPnRaAZ6gyafuSSJpVYCemXpwPz9rAxnzTb71sX',
      url: 'https://dexscreener.com/solana/7hoh1ppnraaz6gyafussjpvycemxpwpz9raxnztb71sx',
      baseToken: { address: mint },
      quoteToken: { address: 'BgCeigJo2iY3dJhqS2z9w4pjjufFd4F9oKS3FrkMbmbJ' },
      priceUsd: '0.7562',
      priceChange: { h24: 27.54 },
      liquidity: { usd: 52_510.03 },
      volume: { h24: 11_828.34 },
      marketCap: 756_238_771,
      fdv: 756_238_771,
    };
  }
  const marketCap = libra ? 171_386 : (12 - index) * 100_000;
  return {
    chainId: 'solana',
    dexId: 'mock',
    pairAddress,
    url: `https://dexscreener.com/solana/${pairAddress}`,
    baseToken: { address: mint },
    quoteToken: { address: WSOL_MINT },
    priceUsd: String(libra ? 0.0001713 : index === 0 ? 1234.5 : 0.000001 * (index + 1)),
    priceChange: { h24: libra ? 30 : index % 2 === 0 ? index + 0.5 : -(index + 0.5) },
    liquidity: { usd: libra ? 28_443.76 : (index + 1) * 10_000 },
    volume: { h24: libra ? 9_516.09 : (index + 1) * 2_000 },
    txns: { h24: { buys: 30 - index, sells: 4 } },
    marketCap,
    fdv: marketCap,
  };
}

function quotePayload(url) {
  const encoded = new URL(url).pathname.split('/').at(-1) || '';
  return decodeURIComponent(encoded).split(',').filter(Boolean).map((mint, index) => fixturePair({
    mint,
    index,
    pairAddress: `mock-pool-${index + 1}`,
  }));
}

function pinnedQuotePayload(url) {
  const encoded = new URL(url).pathname.split('/').at(-1) || '';
  const pairs = decodeURIComponent(encoded).split(',').filter(Boolean).flatMap((pairAddress) => {
    const sign = Object.entries(EXCHANGE_POOLS).find(([, id]) => id === pairAddress)?.[0];
    const index = registry.assets.findIndex((asset) => asset.sign === sign);
    const mint = index >= 0 ? registry.assets[index].native.address : null;
    return mint ? [fixturePair({ mint, pairAddress, index, canonical: true })] : [];
  });
  return { schemaVersion: '1.0.0', pairs };
}

function geckoPoolsPayload(url) {
  const ids = decodeURIComponent(new URL(url).pathname.split('/').at(-1) || '').split(',');
  return { data: ids.map((address) => {
    const sign = Object.entries(EXCHANGE_POOLS).find(([, id]) => id === address)?.[0];
    const mint = registry.assets.find((asset) => asset.sign === sign)?.native.address;
    return {
      attributes: {
        address,
        base_token_price_usd: '0.0000267015925444648',
        price_change_percentage: { h24: '-0.686' },
        market_cap_usd: '26695.92',
        transactions: { h24: { buys: 2, sells: 0 } },
      },
      relationships: {
        base_token: { data: { id: `solana_${mint}` } },
        quote_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } },
      },
    };
  }) };
}

function hourlyPayload() {
  const hour = 60 * 60;
  const end = Math.floor(Date.now() / (hour * 1000)) * hour;
  return { data: { attributes: { ohlcv_list: Array.from({ length: 24 }, (_, index) => {
    const open = 0.00001 + index * 0.0000001;
    return [end - ((24 - index) * hour), open, open * 1.02, open * 0.98, open * 1.01, 100 + index];
  }) } } };
}

async function installNetworkHarness(context) {
  context.on('request', (request) => {
    const url = request.url().toLowerCase();
    if (url.includes('api.dexscreener.com/tokens/v1/solana/')) counts.dex += 1;
    if (url.includes('api.dexscreener.com/latest/dex/pairs/solana/')) counts.dexPairs += 1;
    if (url.includes('api.geckoterminal.com/')) counts.gecko += 1;
    if (url.includes('wikimedia.org/')) counts.wikimedia += 1;
    if (url.includes('jup.ag') || url.includes('jupiter')) counts.jupiter += 1;
    if (/wallet|phantom|solflare/u.test(url)) counts.wallet += 1;
  });
  await context.route('https://api.dexscreener.com/**', (route) => {
    const url = route.request().url();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(url.includes('/latest/dex/pairs/solana/') ? pinnedQuotePayload(url) : quotePayload(url)),
    });
  });
  await context.route('https://api.geckoterminal.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(hourlyPayload()),
  }));
  await context.route('https://plausible.io/**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: '',
  }));
  await context.route('**/api/registry/news', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ items: [] }),
  }));
}

async function installExchangeFlag(context) {
  const stampLanding = async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    const source = await response.text();
    const body = source.replace(
      '<meta name="zodiacs-registry-exchange-enabled" content="0" />',
      '<meta name="zodiacs-registry-exchange-enabled" content="1" />',
    );
    assert.notEqual(body, source, 'the flag simulation must stamp the landing marker');
    return route.fulfill({ response, body, headers: { ...response.headers(), 'content-length': undefined } });
  };
  await context.route('**/terminal/**', stampLanding);
  await context.route('**/astrofolio/**', stampLanding);
}

async function installCollectionFlag(context) {
  await context.route('**/astrofolio/**', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    const source = await response.text();
    const body = consumerizeRegistryCollection(
      injectRegistryAuraLanding(source, { PUBLIC_REGISTRY_COLLECTION_ENABLED: '1' }).output,
      REGISTRY_AURA_ENTRY_COPY,
    );
    assert.notEqual(body, source, 'the flag simulation must stamp the Astrofolio collection marker');
    return route.fulfill({ response, body, headers: { ...response.headers(), 'content-length': undefined } });
  });
}

function watchErrors(page, label) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`${label}: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !/Failed to load resource/iu.test(message.text())) {
      errors.push(`${label}: ${message.text()}`);
    }
  });
  return errors;
}

async function waitForTerminal(page, selector) {
  await page.locator(selector).waitFor({ state: 'visible', timeout: 30_000 });
  assert.equal(await page.locator('.vite-error-overlay, #webpack-dev-server-client-overlay').count(), 0);
  assert.ok((await page.locator('body').innerText()).trim().length > 500);
}

// The bag carries the page's one market read, whether or not it is showing;
// a movement is there only once that read has arrived.
async function waitForConsumerQuote(page, slug) {
  await page.waitForFunction((sign) => (
    /%$/u.test(document.querySelector(`.campaign-bag[data-campaign-bag="${sign}"] .campaign-bag__move`)?.textContent?.trim() ?? '')
  ), slug, { timeout: 30_000 });
}

/** The Cup is its own script; wait until it has built the section. */
async function waitForCup(page) {
  await page.locator('#cup-title').waitFor({ state: 'attached', timeout: 30_000 });
}

/** Brings the Cup into view and skips its film, so the table is there to read. */
async function openTable(page) {
  await scrollToId(page, 'zodiac-cup');
  await page.locator('#zodiac-cup .pass').click({ timeout: 5_000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('#zodiac-cup .arena')?.classList.contains('is-set'), null, { timeout: 15_000 });
}

async function scrollToId(page, id, block = 'start') {
  await page.evaluate(([target, where]) => document.getElementById(target).scrollIntoView({ block: where, behavior: 'instant' }), [id, block]);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

const bagShown = (page) => page.waitForFunction(() => {
  const bag = document.querySelector('.campaign-bag:not(.campaign-bag--static)');
  return bag && !bag.classList.contains('is-hidden') && bag.getAttribute('aria-hidden') === null;
});
const bagResting = (page) => page.waitForFunction(() => {
  const bag = document.querySelector('.campaign-bag:not(.campaign-bag--static)');
  return bag?.classList.contains('is-hidden') && bag.getAttribute('aria-hidden') === 'true';
});

async function assertBuyActionInView(page, scope, { width, height }, label) {
  const action = page.locator(`${scope} .btn--fomo`);
  assert.equal(await action.count(), 1, `${label}: one Fomo action`);
  // The bag slides in; measure it once it has settled.
  await page.waitForFunction((selector) => {
    const box = document.querySelector(`${selector} .btn--fomo`)?.getBoundingClientRect();
    return box && box.top >= 0 && box.bottom <= window.innerHeight;
  }, scope, { timeout: 5_000 }).catch(() => {});
  assert.ok(await action.isVisible(), `${label}: the Fomo action is visible at ${width}x${height}`);
  const box = await action.boundingBox();
  assert.ok(box && box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width, `${label}: the complete Fomo action stays in the ${width}x${height} screen`);
  assert.ok(Math.abs(box.height - 48) <= .5, `${label}: the Fomo action keeps its 48px target`);
  assert.ok(await action.locator('strong').evaluate((node) => node.clientWidth > 0 && node.scrollWidth <= node.clientWidth), `${label}: Buy with Fomo fits without clipping`);
}

// The film and the Cup share one stack, so the opening's checks run from
// where that stack begins.
async function stackOffset(page) {
  return page.evaluate(() => {
    const stack = document.querySelector('.campaign-stack') ?? document.getElementById('official-twelve');
    return Math.floor(stack.getBoundingClientRect().top + window.scrollY);
  });
}

async function scrollToOpening(page) {
  const top = await stackOffset(page);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
  await page.waitForFunction((y) => Math.abs(window.scrollY - y) <= 1, top);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return top;
}

// The first screen is the film: the page's one h1, and no price, Fomo control
// or bag over it.
async function assertFilmFirstScreen(page, { width, height, hydrated = true }) {
  assert.deepEqual(page.viewportSize(), { width, height });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => window.scrollY <= 1);
  // A bag raised further down hears the scroll a frame later and slides
  // away; measure the first screen once it has settled.
  await page.waitForFunction(() => {
    const bag = document.querySelector('.campaign-bag:not(.campaign-bag--static)');
    return !bag || (bag.getAttribute('aria-hidden') === 'true' && bag.getAnimations().length === 0);
  }, null, { timeout: 5_000 }).catch(() => {});
  const state = await page.evaluate(() => {
    const inScreen = (node) => {
      const box = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight
        && style.visibility !== 'hidden' && Number.parseFloat(style.opacity) > 0;
    };
    const film = document.querySelector('.campaign-hero__film').getBoundingClientRect();
    return {
      h1: [...document.querySelectorAll('h1')].map((node) => node.textContent),
      film: { left: film.left, right: film.right, top: film.top, bottom: film.bottom },
      purchaseInView: [...document.querySelectorAll('.btn--fomo, .vitrine-price, .campaign-bag, [data-fomo-buy]')].some(inScreen),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.deepEqual(state.h1, ['Twelve signs. Twelve tokens.'], 'the film holds the page\'s one h1');
  assert.ok(state.film.top < height && state.film.bottom > 0 && state.film.right > 0 && state.film.left < width, `the film is in the first ${width}x${height} screen`);
  assert.equal(state.purchaseInView, false, `no price or purchase control in the first ${width}x${height} screen`);
  if (hydrated) await bagResting(page);
  assert.ok(state.overflow <= 0, `no horizontal overflow at ${width}x${height}`);
}

async function assertCollectionOpening(page, { width, height }) {
  assert.deepEqual(page.viewportSize(), { width, height });
  await scrollToOpening(page);
  for (const selector of ['.campaign-hero__film', '#campaign-hero-title', '.campaign-hero__name', '.campaign-discover']) {
    assert.ok(await page.locator(selector).isVisible(), `${selector} must be visible at ${width}x${height}`);
  }
  const title = await page.locator('#campaign-hero-title').boundingBox();
  assert.ok(title && title.y >= 0 && title.y + title.height <= height, `the headline sits in the first ${width}x${height} screen`);
  // Phones end the opening like a campaign page: the headline as a tracked
  // line, the name, and one Discover more with its moving cue.
  assert.equal(await page.locator('#campaign-hero-title').evaluate((node) => getComputedStyle(node).textTransform), 'uppercase');
  assert.equal(await page.locator('.campaign-hero__actions').isVisible(), false, 'phones trade the two opening buttons for Discover more');
  assert.equal(await page.locator('.campaign-hero__name').innerText(), 'Astrofolio');
  assert.equal(await page.locator('.campaign-discover').getAttribute('href'), '#the-twelve');
  const discover = await page.locator('.campaign-discover').boundingBox();
  assert.ok(discover && discover.y >= 0 && discover.y + discover.height <= height, `Discover more sits in the first ${width}x${height} screen`);
  assert.ok((await page.locator('.campaign-discover__pill').boundingBox()).height >= 44, 'Discover more keeps a 44px target');
  assert.equal(await page.locator('.campaign-discover__cue').evaluate((node) => getComputedStyle(node).animationName), 'campaign-discover-cue', 'the Discover more arrow moves');
  const captionRise = await page.locator('.campaign-hero__caption').evaluate((node) => window.innerHeight - node.getBoundingClientRect().top);
  assert.ok(captionRise <= 420, `the opening caption stays inside the shaded band at ${width}x${height} (${Math.round(captionRise)}px)`);
  await bagResting(page);
  await page.locator('.zguide-launcher').waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {});
  await page.waitForTimeout(360);
  const captionClear = await page.evaluate(() => {
    const launcher = document.querySelector('.zguide-launcher')?.getBoundingClientRect();
    const caption = document.querySelector('.campaign-hero__caption')?.getBoundingClientRect();
    if (!launcher || !caption || launcher.width === 0) return null;
    return launcher.top >= caption.bottom;
  });
  assert.notEqual(captionClear, false, `the Guide launcher stays clear of the opening caption at ${width}x${height}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 0, `no horizontal overflow at ${width}x${height}`);
}

// "Buy yours in a few taps" is one screen: three steps in order and the app's
// own footage beside or under them.
async function assertStepsOneScreen(page, label) {
  await scrollToId(page, 'buy');
  const steps = await page.locator('.taps').evaluate((node) => {
    const box = node.getBoundingClientRect();
    return {
      titles: [...node.querySelectorAll('ol h3')].map((title) => title.textContent),
      stores: [...node.querySelectorAll('.campaign-store img')].map((image) => image.getBoundingClientRect().height),
      height: box.height,
      phone: node.querySelector('.campaign-phone__screen').getBoundingClientRect().height,
      caption: node.querySelector('figcaption').textContent,
      viewport: window.innerHeight,
    };
  });
  assert.deepEqual(steps.titles, ['Get the app', 'Add funds', 'Open your sign'], label);
  assert.ok(steps.stores.length === 2 && steps.stores.every((height) => height >= 40), `${label}: both store buttons are shown`);
  assert.ok(steps.height <= steps.viewport * 1.2, `${label}: the steps stay about one screen tall (${Math.round(steps.height)} of ${steps.viewport})`);
  assert.ok(steps.phone > 180, `${label}: the app is shown`);
  assert.match(steps.caption, /Values have changed since\.$/u);
}

async function assertStaticFirstScreen(page, { width, height, slug }) {
  // Without JavaScript the first screen is the film's poster; the season bag
  // and the Cup follow it.
  await assertFilmFirstScreen(page, { width, height, hydrated: false });
  const phone = width <= 900;
  const selectors = phone
    ? ['#static-astrofolio-title', '.campaign-hero__name', '.campaign-discover', '.campaign-hero__film']
    : ['.static-astrofolio-kicker', '#static-astrofolio-title', '.campaign-hero__film'];
  for (const selector of selectors) {
    assert.ok(await page.locator(selector).isVisible(), `${selector} must be visible without JavaScript at ${width}x${height}`);
  }
  assert.equal(await page.locator('.campaign-hero__actions').isVisible(), !phone, 'wide screens keep the two buttons; phones show Discover more');
  assert.equal(await page.locator('.campaign-discover').isVisible(), phone);
  assert.equal(await page.locator(`.campaign-bag--static[data-campaign-bag="${slug}"]`).count(), 1, 'the no-JavaScript bag carries the season sign');
  // The season bag waits in the flow after the opening, one step below.
  const order = await page.evaluate(() => ({
    openingEnd: document.getElementById('official-twelve').getBoundingClientRect().bottom + window.scrollY,
    bagTop: document.querySelector('.campaign-bag--static').getBoundingClientRect().top + window.scrollY,
    cardsTop: document.getElementById('the-twelve').getBoundingClientRect().top + window.scrollY,
    position: getComputedStyle(document.querySelector('.campaign-bag--static')).position,
  }));
  assert.equal(order.position, 'relative', 'the no-JavaScript bag sits in the flow, not over the first screen');
  assert.ok(order.bagTop >= order.openingEnd - 1 && order.cardsTop >= order.bagTop, `the no-JavaScript bag stands between the opening and the cards (${JSON.stringify(order)})`);
  await page.locator('.campaign-bag--static').evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await assertBuyActionInView(page, '.campaign-bag--static', { width, height }, 'no-JavaScript bag');
}

// "Which one is yours?": all twelve cards, whole and touch-safe.
async function assertCards(page, { width, height }) {
  assert.deepEqual(page.viewportSize(), { width, height });
  const cards = await page.locator('button.zcard').evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const words = node.querySelector('.zcard__words').getBoundingClientRect();
    return {
      slug: node.dataset.card,
      width: box.width,
      left: box.left,
      right: box.right,
      clipped: words.top < box.top + box.height * 0.4
        || [...node.querySelectorAll('.zcard__name, .zcard__dates, .zcard__pride')].some((text) => text.scrollWidth > text.clientWidth + 1),
      name: node.querySelector('.zcard__name').textContent,
    };
  }));
  assert.deepEqual(cards.map(({ name }) => name), SIGNS.map(({ name }) => name));
  assert.ok(cards.every((card) => card.width >= 130), `every card keeps a readable width at ${width}x${height}`);
  assert.ok(cards.every((card) => card.left >= -1 && card.right <= width + 1), `every card is fully exposed at ${width}x${height}`);
  assert.deepEqual(cards.filter((card) => card.clipped).map(({ slug }) => slug), [], `every card's words fit under its figure at ${width}x${height}`);
}

/** Once the card on the stage has stopped moving. */
const cardAtRest = (page) => page.waitForFunction(() => {
  const turn = document.querySelector('.zcard-stage[open] .zcard-turn');
  return turn && turn.getAnimations().length === 0;
});

async function openCard(page, slug) {
  await page.locator(`[data-card="${slug}"]`).click();
  await cardAtRest(page);
  return page.locator('.zcard-stage');
}

async function closeCard(page) {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.zcard-stage').open);
}

/** The names in the Cup's table, top to bottom. */
const tableOrder = (page) => page.locator('#zodiac-cup .rows b').allTextContents();

async function assertFomoBranding(action) {
  const style = await action.evaluate((node) => {
    const computed = getComputedStyle(node);
    const logo = node.querySelector('img')?.getBoundingClientRect();
    const arrow = node.querySelector('.btn--fomo__arrow');
    const arrowStyle = arrow ? getComputedStyle(arrow) : null;
    return {
      background: computed.backgroundImage,
      backgroundColor: computed.backgroundColor,
      color: computed.color,
      radius: computed.borderRadius,
      shadow: computed.boxShadow,
      logoWidth: logo?.width,
      arrowWidth: arrow?.getBoundingClientRect().width,
      arrowBackground: arrowStyle?.backgroundColor,
      arrowShape: arrowStyle?.borderRadius ?? '',
    };
  });
  assert.notEqual(style.background, 'none', 'the primary action keeps its branded highlight');
  assert.equal(style.backgroundColor, 'rgb(241, 240, 236)');
  assert.equal(style.color, 'rgb(17, 19, 24)');
  assert.equal(style.radius, '999px');
  assert.notEqual(style.shadow, 'none');
  assert.equal(style.logoWidth, 34);
  assert.equal(style.arrowWidth, 31);
  assert.equal(style.arrowBackground, 'rgb(83, 93, 221)');
  assert.equal(style.arrowShape, '50%');
}

if (OUT) await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: await findChromium(),
  headless: true,
  args: STABLE_CHROMIUM_ARGS,
});

try {
  await withPreview({ port: 4382 }, async (baseURL) => {
    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: 'dark',
      reducedMotion: 'no-preference',
    });
    await installNetworkHarness(mobile);
    const page = await mobile.newPage();
    const errors = watchErrors(page, 'Astrofolio mobile');
    await page.goto(`${baseURL}/astrofolio/?sign=pisces&rank=liquidity`, { waitUntil: 'load' });
    await waitForTerminal(page, '#campaign-hero-title');
    assert.equal(await page.locator('#campaign-hero-title').textContent(), 'Twelve signs. Twelve tokens.');
    assert.equal(await page.locator('.astrofolio-lockup__copy small').innerText(), `${expectedSeason.displayName} Season`);
    assert.equal(await page.locator('.astrofolio-lockup__copy small strong').innerText(), expectedSeason.displayName);
    assert.match(await page.locator('.astrofolio-lockup__avatar').getAttribute('src') ?? '', /\/assets\/astrofolio\/v2\/zodiac-ring-192\.png$/u);
    assert.match(await page.locator('.astrofolio-lockup__avatar').evaluate((node) => getComputedStyle(node).backgroundImage), /#010204|rgb\(1, 2, 4\)/u);
    assert.equal(await page.locator('.terminal-consumer-hero__kicker').innerText(), 'Astrofolio');
    assert.equal(await page.locator('.wnav > .wnav__mark').count(), 1);
    assert.equal(await page.locator('.wnav > .wnav__chip').innerText(), 'ASTROFOLIO');
    assert.equal(await page.locator('.wnav > .wnav__burger').count(), 1);
    assert.equal(await page.locator('.wnav > .wnav__search').count(), 1);
    await page.setViewportSize({ width: 320, height: 844 });
    const compactNav = await page.locator('.wnav').evaluate((nav) => {
      const box = nav.getBoundingClientRect();
      const navStyle = getComputedStyle(nav);
      const search = nav.querySelector('.wnav__search');
      const searchStyle = search ? getComputedStyle(search) : null;
      const chip = nav.querySelector('.wnav__chip');
      const chipStyle = chip ? getComputedStyle(chip) : null;
      const burger = nav.querySelector('.wnav__burger');
      const burgerStyle = burger ? getComputedStyle(burger) : null;
      const profile = nav.querySelector('.wnav__profile-shortcut');
      const profileBox = profile?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        left: box.left,
        right: box.right,
        top: box.top,
        width: box.width,
        searchRight: search?.getBoundingClientRect().right ?? 0,
        burgerLeft: burger?.getBoundingClientRect().left ?? 0,
        burgerRight: burger?.getBoundingClientRect().right ?? 0,
        profileLeft: profileBox?.left ?? 0,
        profileRight: profileBox?.right ?? 0,
        profileWidth: profileBox?.width ?? 0,
        profileHeight: profileBox?.height ?? 0,
        profileHref: profile?.getAttribute('href'),
        profileLabel: profile?.getAttribute('aria-label'),
        searchLeft: search?.getBoundingClientRect().left ?? 0,
        markLeft: nav.querySelector('.wnav__mark')?.getBoundingClientRect().left ?? 0,
        chipLeft: chip?.getBoundingClientRect().left ?? 0,
        chipRight: chip?.getBoundingClientRect().right ?? 0,
        markName: nav.querySelector('.wnav__name') ? getComputedStyle(nav.querySelector('.wnav__name')).fontSize : '',
        chipFont: chipStyle?.fontSize,
        divider: chip ? (({ content, width, height }) => ({ content, width, height }))(getComputedStyle(chip, '::before')) : null,
        middleLine: burger?.children[1] ? getComputedStyle(burger.children[1]).opacity : '',
        burgerBorder: burgerStyle?.borderTopColor,
        navBackground: navStyle.backgroundColor,
        navBackdrop: navStyle.backdropFilter,
        navBorderBottom: navStyle.borderBottomWidth,
        navRadius: navStyle.borderRadius,
        searchBackground: searchStyle?.backgroundColor,
        searchBorder: searchStyle?.borderTopWidth,
        searchWidth: searchStyle?.width,
        searchHeight: searchStyle?.height,
        chipHeight: chipStyle?.height,
        burgerWidth: burgerStyle?.width,
        burgerHeight: burgerStyle?.height,
      };
    });
    assert.ok(compactNav.overflow <= 0, 'the 320px navigation does not create horizontal overflow');
    // Phones: the navigation is a full-width bar flush to the top edge, in the
    // same glass: the menu on the left, the ZODIACS | ASTROFOLIO lockup on the
    // available centre line, profile and search on the right. The profile
    // shortcut added in #606 reserves another 44px action track; the lockup
    // centres in the remaining space, rather than over that action.
    assert.ok(compactNav.left === 0 && compactNav.right === 320, `the phone bar spans the viewport (${compactNav.left}–${compactNav.right})`);
    assert.equal(Math.round(compactNav.top), 0, 'the phone bar sits at the top edge');
    assert.notEqual(compactNav.navBackground, 'rgba(0, 0, 0, 0)', 'the navigation keeps its liquid-glass tint');
    assert.notEqual(compactNav.navBackdrop, 'none', 'the navigation keeps its refractive or frosted backdrop');
    assert.equal(compactNav.navBorderBottom, '1px', 'the phone bar keeps its optical hairline along its foot');
    assert.equal(compactNav.navRadius, '0px', 'the phone bar is flat, not a capsule');
    assert.ok(compactNav.burgerLeft >= 0 && compactNav.burgerLeft <= 8, `the menu opens the bar on the left (${compactNav.burgerLeft})`);
    assert.ok(compactNav.searchRight >= 312 && compactNav.searchRight <= 320, `search closes the bar on the right (${compactNav.searchRight})`);
    assert.equal(compactNav.profileWidth, 44, 'profile keeps a 44px touch target');
    assert.equal(compactNav.profileHeight, 44, 'profile keeps a 44px touch target');
    assert.equal(compactNav.profileHref, '/profile/');
    assert.equal(compactNav.profileLabel, 'Your profile');
    assert.ok(compactNav.profileRight <= compactNav.searchLeft, 'profile and search do not overlap');
    assert.ok(compactNav.markLeft >= compactNav.burgerRight && compactNav.chipRight <= compactNav.profileLeft, 'the lockup does not overlap the menu or profile');
    const availableCentre = (compactNav.burgerRight + compactNav.profileLeft) / 2;
    assert.ok(Math.abs((compactNav.markLeft + compactNav.chipRight) / 2 - availableCentre) <= 1, `ZODIACS | ASTROFOLIO centres between the menu and profile (${compactNav.markLeft}–${compactNav.chipRight})`);
    assert.equal(compactNav.markName, compactNav.chipFont, 'both words share one size');
    assert.deepEqual(compactNav.divider, { content: '""', width: '1px', height: '15px' }, 'a short hairline divides the two words');
    assert.equal(compactNav.middleLine, '0', 'the menu is a bare two-line mark');
    assert.equal(compactNav.burgerBorder, 'rgba(0, 0, 0, 0)', 'the menu has no circle');
    assert.equal(compactNav.searchBackground, 'rgba(0, 0, 0, 0)', 'search has no separate circle background');
    assert.equal(compactNav.searchBorder, '0px', 'search has no separate circle border');
    assert.equal(compactNav.searchWidth, '44px', 'search keeps a 44px touch target inside the capsule');
    assert.equal(compactNav.searchHeight, '44px', 'search keeps a 44px touch target inside the capsule');
    assert.ok(Number.parseFloat(compactNav.chipHeight) >= 44, 'the Astrofolio chip keeps a 44px touch target');
    assert.equal(compactNav.burgerWidth, '44px', 'the menu keeps a 44px touch target');
    assert.equal(compactNav.burgerHeight, '44px', 'the menu keeps a 44px touch target');
    await page.setViewportSize({ width: 390, height: 844 });

    // One batched read feeds the bag and the Cup.
    await waitForConsumerQuote(page, 'pisces');
    await waitForCup(page);
    assert.equal(counts.dex, 1, 'the first screen uses one batched quote request');
    assert.equal(counts.dexPairs, 1, 'one pair overlay repairs the token batch without per-sign requests');

    // The film comes first; the Cup, with its own prices and button, follows,
    // and the bag waits until both have passed.
    await assertFilmFirstScreen(page, { width: 390, height: 844 });
    if (OUT) await page.screenshot({ path: `${OUT}/astrofolio-390x844.png`, fullPage: false });
    await assertCollectionOpening(page, { width: 390, height: 844 });
    await page.setViewportSize({ width: 375, height: 600 });
    await assertFilmFirstScreen(page, { width: 375, height: 600 });
    await assertCollectionOpening(page, { width: 375, height: 600 });
    await page.setViewportSize({ width: 320, height: 640 });
    await assertFilmFirstScreen(page, { width: 320, height: 640 });
    await page.setViewportSize({ width: 390, height: 844 });

    // The month's table: the record's own order, and the visitor's sign marked.
    const board = page.locator('#zodiac-cup');
    await openTable(page);
    assert.deepEqual(await tableOrder(page), monthOrder);
    assert.equal(await board.locator('.rows li.mine b').innerText(), 'Pisces');
    assert.deepEqual(await board.locator('[role="tab"]').allInnerTexts(), [cup.month, 'Market cap', 'Buys', 'Holders']);
    assert.equal(await board.locator('[role="tab"][aria-selected="true"]').innerText(), cup.month);
    const tableLayout = await board.evaluate((node) => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      rows: [...node.querySelectorAll('.rows button')].map((row) => row.getBoundingClientRect().height),
      tabs: [...node.querySelectorAll('[role="tab"]')].map((tab) => tab.getBoundingClientRect().height),
      names: [...node.querySelectorAll('.rows b')].map((name) => name.scrollWidth - name.clientWidth),
    }));
    assert.ok(tableLayout.overflow <= 0, 'the Cup creates no horizontal overflow');
    assert.ok(tableLayout.rows.every((height) => height >= 44), `every row keeps a touch-safe height (${Math.min(...tableLayout.rows)})`);
    assert.ok(tableLayout.tabs.every((height) => height >= 44), `every tab keeps a touch-safe height (${Math.min(...tableLayout.tabs)})`);
    assert.ok(tableLayout.names.every((overflow) => overflow <= 1), 'every sign name is whole');

    // The same twelve by market cap, from the market of record: Libra's
    // unpinned pool claims $756M and is never shown.
    await board.locator('[data-mode="cap"]').click();
    assert.deepEqual(await tableOrder(page).then((names) => [names[0], names.at(-2), names.at(-1)]), ['Aries', 'Libra', 'Pisces']);
    assert.match(await board.locator('.rows li[data-i="6"] .val').innerText(), /^\$171,386$/u);
    assert.doesNotMatch(await board.innerText(), /756/u);
    assert.equal(await board.locator('a[href="/registry/technical/#market-transparency"]').innerText(), 'How ranking works');
    assert.equal(await board.locator('a[href="/terminal/?rank=marketCap"]').innerText(), 'View full market');
    assert.equal(await page.locator('a[href^="/terminal/"]').count(), 1);
    // Arrow keys move along the tabs and Home returns.
    await page.keyboard.press('ArrowRight');
    assert.equal(await board.locator('[role="tab"][aria-selected="true"]').innerText(), 'Buys');
    assert.equal(await board.locator('.rows li').first().locator('.val').innerText(), '30');
    await page.keyboard.press('End');
    assert.deepEqual(await board.locator('.rows li').first().locator('.val').innerText().then((text) => Number(text.replaceAll(',', ''))), Math.max(...cup.crowd.holders));
    await page.keyboard.press('Home');
    assert.deepEqual(await tableOrder(page), monthOrder);

    // The twelve cards. One turned over has its story and where it comes from,
    // and keeps the price, the button and the risk in reach while it scrolls.
    await scrollToId(page, 'the-twelve');
    await assertCards(page, { width: 390, height: 844 });
    const stored = () => page.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort()]));
    const storedBefore = await stored();
    const stage = await openCard(page, 'pisces');
    const words = ASTROFOLIO_CARDS.find((card) => card.sign === 'pisces');
    assert.equal(await stage.locator('h3').innerText(), words.pride);
    for (const line of [words.story, words.quote, words.by, words.star.name]) assert.ok((await stage.locator('.zcard__read').innerText()).includes(line), line);
    assert.match(await stage.locator('.zcard__own').innerText(), /\$0\.000012[\s\S]*down 11\.50?% today/u);
    const cardBuy = stage.locator('.btn--fomo');
    assert.equal(await cardBuy.getAttribute('href'), 'https://fomo.family/coin?address=3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE&chainId=1399811149');
    assert.ok((await cardBuy.boundingBox()).height >= 48, 'the buy button keeps a 48px target');
    assert.match(await stage.locator('.zcard__own').innerText(), /You buy the \w+ token, not the figure, in Fomo, a free trading app\. Prices can swing sharply and may fall to zero\. Buy only what you can afford to lose\./u);
    assert.deepEqual(await stage.locator('.zcard__links a').evaluateAll((links) => links.map((link) => link.getAttribute('href'))), ['/astrofolio/how-to-buy/pisces/', '/registry/pisces/', '/pisces/']);
    await stage.locator('.zcard__links a').last().scrollIntoViewIfNeeded();
    const inReach = await stage.evaluate((node) => {
      const inside = (element) => {
        const box = element.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight && box.left >= 0 && box.right <= window.innerWidth;
      };
      return ['.btn--fomo', '.zcard__close', '.zcard-stage__nav'].map((selector) => inside(node.querySelector(selector)));
    });
    assert.deepEqual(inReach, [true, true, true], 'buying, closing and the next card stay on the screen');
    // Closing puts the card back and the focus on it.
    await closeCard(page);
    await page.waitForFunction(() => document.activeElement?.dataset.card === 'pisces');

    // Turning a card over hands the table, the bag, the record and the
    // address bar the choice, and writes nothing to the device.
    await openCard(page, 'aquarius');
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'aquarius');
    assert.equal(new URL(page.url()).searchParams.get('rank'), 'liquidity', 'the rest of the address is kept');
    assert.equal(await page.locator('.campaign-bag').getAttribute('data-campaign-bag'), 'aquarius');
    assert.equal(await board.locator('.rows li.mine b').textContent(), 'Aquarius');
    // The arrow keys and the two buttons go round the twelve.
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#zcard-name')?.textContent === 'Pisces');
    await cardAtRest(page);
    await stage.locator('.zcard-stage__nav button').last().click();
    await page.waitForFunction(() => document.querySelector('#zcard-name')?.textContent === 'Aries');
    await cardAtRest(page);
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'aries');
    await closeCard(page);
    await page.waitForFunction(() => document.activeElement?.dataset.card === 'aries');
    assert.equal(await stored(), storedBefore, 'a choice writes nothing to the device');
    // A row in the Cup's table opens that sign's card.
    await openTable(page);
    await board.locator('.rows li[data-i="4"] button').click();
    await cardAtRest(page);
    assert.equal(await page.locator('#zcard-name').innerText(), 'Leo');
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'leo');
    await closeCard(page);
    await page.setViewportSize({ width: 320, height: 844 });
    await assertCards(page, { width: 320, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no horizontal overflow at 320px');
    await page.setViewportSize({ width: 390, height: 844 });
    await openCard(page, 'pisces');
    await closeCard(page);

    assert.equal(await page.locator('.consumer-shop a[href="https://shop.app/m/41mzeq7f2h"]').count(), 1);
    assert.equal(await page.locator('.consumer-shop a[href^="https://shop.app/products/"]').count(), 3);
    assert.equal(await page.locator('#registry .consumer-verify.is-embedded#verify').count(), 1);
    assert.equal(await page.locator('#registry .campaign-record__address').innerText(), '3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE');
    assert.equal(await page.locator('#faq summary').count(), 3);
    assert.deepEqual(await page.locator('#faq summary').allInnerTexts().then((items) => items.slice(-2)), ['What are the risks?', 'What is the Terminal?']);
    assert.equal(await page.locator('[data-consumer-market-snapshot], .consumer-snapshot').count(), 0);
    assert.equal(await page.locator('.consumer-registry .market-tape, .consumer-registry .pro-aggregate, .consumer-registry [data-landing-trade], [data-trade]').count(), 0);
    assert.equal(await page.locator('[data-terminal-preference-banner]').count(), 0);
    assert.equal(await page.locator('.campaign-hero [data-terminal-view-link="pro"]').count(), 0);
    assert.equal(await page.locator('.taps a[href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427"]').count(), 1);
    assert.equal(await page.locator('.taps a[href="https://play.google.com/store/apps/details?id=family.fomo.app"]').count(), 1);
    // Under the cards, three short answers tell a newcomer what Astrofolio is
    // before the page turns to buying.
    assert.equal(await page.locator('#about h2').innerText(), 'What is Astrofolio?');
    assert.deepEqual(await page.locator('#about h3').allInnerTexts(), ABOUT_ANSWERS);
    assert.equal(await page.locator('#about .campaign-about__risk').innerText(), ABOUT_RISK);
    assert.equal(await page.locator('#about a[href="/thesis/"]').innerText(), 'How is this different from other memecoins? →');
    assert.equal(await page.locator('#about a[href="#buy"]').count(), 1);
    assert.equal(counts.gecko, 0);
    assert.equal(counts.wikimedia, 0);
    assert.equal(counts.jupiter, 0);
    assert.equal(counts.wallet, 0);

    // Phones: as the page moves on, the film stays in place and dims, the
    // caption lifts away and fades, and the cards come up over it. Every beat
    // is a scroll-driven animation on the page's own scroll, so the script
    // writes nothing per frame. Discover more lands the cards at the top.
    const readStack = () => page.evaluate(() => {
      const hero = document.getElementById('official-twelve');
      const caption = hero.querySelector('.campaign-hero__caption');
      return {
        heroPosition: getComputedStyle(hero).position,
        heroTop: Math.round(hero.getBoundingClientRect().top),
        cardsTop: Math.round(document.getElementById('the-twelve').getBoundingClientRect().top),
        inline: hero.style.getPropertyValue('--stack'),
        dim: Number.parseFloat(getComputedStyle(hero.querySelector('.campaign-hero__pin'), '::after').opacity),
        captionTop: Math.round(caption.getBoundingClientRect().top),
        captionOpacity: Number.parseFloat(getComputedStyle(caption).opacity),
        timelines: document.getAnimations()
          .filter((animation) => /^campaign-(?:film-dim|caption-fade|caption-lift|runway-rise|dots-in)$/u.test(animation.animationName ?? ''))
          .map((animation) => `${animation.animationName} ${animation.timeline?.constructor.name}`)
          .sort(),
      };
    });
    // Scroll-driven animations take up a new scroll position on the next
    // frame.
    const nextFrames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const scrollPageTo = async (top) => {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
      await page.waitForFunction((y) => Math.abs(window.scrollY - y) <= 1, top);
      await nextFrames();
    };
    const stackStartY = await stackOffset(page);
    await scrollPageTo(stackStartY);
    const stackStart = await readStack();
    assert.equal(stackStart.heroPosition, 'sticky', 'the film stays behind the cards');
    assert.deepEqual(stackStart.timelines, [
      'campaign-caption-fade ViewTimeline',
      'campaign-caption-lift ViewTimeline',
      'campaign-film-dim ViewTimeline',
    ], 'every beat runs on the stack\'s view of the page scroll');
    assert.equal(stackStart.inline, '', 'the script writes no per-frame state');
    assert.equal(stackStart.dim, 0, 'the opening shows the film undimmed');
    assert.equal(stackStart.captionOpacity, 1);
    await scrollPageTo(stackStartY + 422);
    const stackMiddle = await readStack();
    assert.ok(Math.abs(stackMiddle.heroTop) <= 1, 'the film stays in place while the cards rise over it');
    assert.ok(Math.abs(stackMiddle.cardsTop - 422) <= 2, 'the cards are halfway up the screen');
    assert.ok(stackMiddle.dim > 0.6, `the film dims as the cards cover it (${stackMiddle.dim})`);
    assert.ok(stackMiddle.captionTop < stackStart.captionTop - 60, 'the caption rises as the page moves on');
    assert.ok(stackMiddle.captionOpacity < 0.3, `the caption fades as it rises (${stackMiddle.captionOpacity})`);
    await scrollPageTo(stackStartY);
    await page.locator('.campaign-discover').click();
    await page.waitForFunction(() => Math.abs(document.getElementById('the-twelve')?.getBoundingClientRect().top ?? 99) <= 1);
    // The page holds a followed link in place while it settles, until the
    // visitor's own scroll takes over.
    await page.mouse.move(195, 420);
    await page.mouse.wheel(0, 60);
    await page.waitForFunction(() => (document.getElementById('the-twelve')?.getBoundingClientRect().top ?? 0) < -20);

    // The bag rests over the film and the cards, then follows the page. Its
    // sign opens a sheet of all twelve; a pick moves the whole page to that
    // sign without moving the scroll, and focus returns to the bag.
    await bagResting(page);
    await scrollToId(page, 'about');
    await bagShown(page);
    await assertBuyActionInView(page, '.campaign-bag', { width: 390, height: 844 }, 'phone bag');
    const bag = page.locator('.campaign-bag[data-campaign-bag="pisces"]');
    assert.match(await bag.innerText(), /Pisces[\s\S]*\$0\.000012[\s\S]*-11\.50%/u);
    assert.equal(await bag.locator('.campaign-bag__move').evaluate((node) => getComputedStyle(node).color), 'rgb(242, 142, 135)');
    const bagCta = bag.locator('.btn--fomo');
    assert.equal(await bagCta.getAttribute('href'), 'https://fomo.family/coin?address=3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE&chainId=1399811149');
    assert.equal(await bagCta.getAttribute('aria-label'), 'Open Fomo to buy Pisces');
    await assertFomoBranding(bagCta);
    // The site-wide Guide launcher rises above the bag rather than covering it.
    await page.waitForTimeout(360);
    const overlap = await page.evaluate(() => {
      const launcher = document.querySelector('.zguide-launcher')?.getBoundingClientRect();
      const box = document.querySelector('.campaign-bag')?.getBoundingClientRect();
      if (!launcher || !box || launcher.width === 0) return null;
      return !(launcher.right <= box.left || launcher.left >= box.right || launcher.bottom <= box.top || launcher.top >= box.bottom);
    });
    assert.notEqual(overlap, true, 'the Guide launcher does not cover the bag');
    const bagName = await page.evaluate(() => {
      const strong = document.querySelector('.campaign-bag__name strong');
      return { cut: strong.scrollWidth > strong.clientWidth + 0.5, caret: Boolean(document.querySelector('.campaign-bag__name .campaign-bag__caret')) };
    });
    assert.deepEqual(bagName, { cut: false, caret: true }, 'the bag shows the whole name, with its caret beside it');
    // Measured on what is on screen: a choice can change the length of a
    // sentence above it, and the browser then scrolls to keep the view still.
    const aboutTop = () => page.evaluate(() => document.getElementById('about').getBoundingClientRect().top);
    const pickFrom = await aboutTop();
    await page.locator('.campaign-bag__pick').click();
    await page.waitForFunction(() => document.querySelector('.campaign-sheet')?.open === true);
    assert.equal(await page.locator('.campaign-sheet__sign').count(), 12);
    assert.equal(await page.locator('.campaign-sheet__sign[aria-pressed="true"]').count(), 1);
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-pressed') === 'true');
    assert.ok((await page.locator('.campaign-sheet__close').boundingBox()).height >= 44, 'the sheet closes from a 44px target');
    await page.locator('.campaign-sheet__sign[data-sheet-sign="leo"]').click();
    await page.waitForFunction(() => document.querySelector('.campaign-sheet')?.open === false);
    await page.waitForFunction(() => document.querySelector('.campaign-bag')?.dataset.campaignBag === 'leo');
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'leo');
    await page.waitForFunction(() => document.querySelector('#zodiac-cup .rows li.mine b')?.textContent === 'Leo');
    assert.match(await page.locator('.taps').innerText(), /straight to Leo\./u);
    assert.ok(Math.abs(await aboutTop() - pickFrom) <= 2, 'a pick never moves the page');
    assert.ok(await page.evaluate(() => document.activeElement?.classList.contains('campaign-bag__pick')), 'focus returns to the bag');
    await page.locator('.campaign-bag__pick').click();
    await page.waitForFunction(() => document.querySelector('.campaign-sheet')?.open === true);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('.campaign-sheet')?.open === false);
    await assertStepsOneScreen(page, '390px');
    await bagShown(page);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await bagResting(page);

    await page.locator('#shop').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.consumer-shop__product img')].every((image) => (
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0
    )));
    const hydratedShopImages = await page.locator('.consumer-shop__product img').evaluateAll((images) => images.map((image) => {
      const box = image.getBoundingClientRect();
      return {
        sameOrigin: new URL(image.currentSrc).origin === window.location.origin,
        path: new URL(image.currentSrc).pathname,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        width: box.width,
        height: box.height,
      };
    }));
    assert.deepEqual(hydratedShopImages.map(({ path }) => path), [
      '/assets/astrofolio/merch/hoodie-800.webp',
      '/assets/astrofolio/merch/cap-800.webp',
      '/assets/astrofolio/merch/t-shirt-800.webp',
    ]);
    assert.ok(hydratedShopImages.every((image) => image.sameOrigin && image.naturalWidth > 0 && image.naturalHeight > 0 && image.width > 0 && image.height > 0), 'every hydrated merchandise image loads visibly from the site origin');
    if (OUT) await page.screenshot({ path: `${OUT}/astrofolio-merch-mobile.png`, fullPage: false });
    await page.setViewportSize({ width: 768, height: 1024 });
    await scrollToId(page, 'the-twelve');
    await assertCards(page, { width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(tabletOverflow <= 0, 'the tablet layout has no horizontal overflow');
    assert.deepEqual(errors, []);
    await mobile.close();

    const legacy = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(legacy);
    const legacyPage = await legacy.newPage();
    await legacyPage.goto(`${baseURL}/terminal/?sign=leo&rank=liquidity#market-snapshot`, { waitUntil: 'load' });
    await legacyPage.waitForURL(/\/astrofolio\/\?sign=leo&rank=liquidity#market-snapshot$/u);
    assert.equal(new URL(legacyPage.url()).pathname, '/astrofolio/');
    await legacy.close();

    const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    await installNetworkHarness(desktop);
    const desktopPage = await desktop.newPage();
    const desktopErrors = watchErrors(desktopPage, 'Astrofolio desktop');
    await desktopPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(desktopPage, '#campaign-hero-title');
    await waitForConsumerQuote(desktopPage, 'leo');
    await waitForCup(desktopPage);
    // The first desktop screen is the closed film inside the wordmark; the
    // headline waits until it has opened, and nothing is for sale yet.
    await assertFilmFirstScreen(desktopPage, { width: 1440, height: 900 });
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900.png`, fullPage: false });
    const heroY = await scrollToOpening(desktopPage);
    const closed = await desktopPage.evaluate(() => {
      const film = document.querySelector('.campaign-hero__film').getBoundingClientRect();
      const astro = document.querySelector('.campaign-hero__word--astro').getBoundingClientRect();
      const folio = document.querySelector('.campaign-hero__word--folio').getBoundingClientRect();
      return {
        film: film.toJSON(),
        astro: astro.toJSON(),
        folio: folio.toJSON(),
        caption: getComputedStyle(document.querySelector('.campaign-hero__caption')).opacity,
        heroHeight: document.getElementById('official-twelve').offsetHeight,
      };
    });
    assert.ok(Math.abs(closed.film.width - Math.min(1440 * .27, 900 * .40)) <= 1, 'the closed film keeps its wordmark width');
    assert.ok(Math.abs(closed.film.x + closed.film.width / 2 - 720) <= 1 && Math.abs(closed.film.y + closed.film.height / 2 - 450) <= 1, 'the closed film is centred');
    assert.ok(closed.astro.right <= closed.film.x && closed.folio.left >= closed.film.right, 'Astro and folio flank the film');
    assert.ok(closed.astro.left >= 0 && closed.folio.right <= 1440, 'the wordmark stays inside the screen');
    assert.equal(closed.caption, '0');
    assert.ok(closed.heroHeight > 900 * 2, 'the opening pins for more than two screens of scroll');
    await desktopPage.evaluate((y) => {
      const hero = document.getElementById('official-twelve');
      window.scrollTo({ top: y + hero.offsetHeight - window.innerHeight, behavior: 'instant' });
    }, heroY);
    await desktopPage.waitForFunction(() => document.getElementById('official-twelve')?.dataset.caption === 'live');
    const opened = await desktopPage.evaluate(() => {
      const film = document.querySelector('.campaign-hero__film').getBoundingClientRect();
      return {
        film: film.toJSON(),
        caption: getComputedStyle(document.querySelector('.campaign-hero__caption')).opacity,
        words: getComputedStyle(document.querySelector('.campaign-hero__word--astro')).opacity,
      };
    });
    assert.ok(opened.film.x <= 0 && opened.film.y <= 0 && opened.film.right >= 1440 && opened.film.bottom >= 900, 'the opened film covers the screen');
    assert.equal(opened.caption, '1');
    assert.equal(Number.parseFloat(opened.words), 0);
    await bagResting(desktopPage);
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-opened.png`, fullPage: false });

    // The Cup: the leader's film, then the table beside its stadium, on one
    // screen. The skip button is there from the start.
    const requested = [];
    desktopPage.on('request', (request) => requested.push(new URL(request.url()).pathname));
    await openTable(desktopPage);
    assert.deepEqual(await tableOrder(desktopPage), monthOrder);
    assert.equal(await desktopPage.locator('#zodiac-cup .rows li.mine b').innerText(), 'Leo');
    const arena = await desktopPage.evaluate(() => {
      const box = document.querySelector('#zodiac-cup .arena').getBoundingClientRect();
      const table = document.querySelector('#zodiac-cup .board').getBoundingClientRect();
      return { height: box.height, tableTop: table.top - box.top, tableBottom: table.bottom - box.top };
    });
    assert.ok(arena.height <= 900 * 1.2 && arena.tableTop >= 0 && arena.tableBottom <= arena.height + 1, `the stadium and its table share about one screen ${JSON.stringify(arena)}`);
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-cup.png`, fullPage: false });
    await scrollToId(desktopPage, 'the-twelve');
    await assertCards(desktopPage, { width: 1440, height: 900 });
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-cards.png`, fullPage: false });
    await openCard(desktopPage, 'virgo');
    assert.equal(new URL(desktopPage.url()).searchParams.get('sign'), 'virgo');
    assert.equal(await desktopPage.locator('.campaign-bag').getAttribute('data-campaign-bag'), 'virgo');
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-card.png`, fullPage: false });
    await closeCard(desktopPage);
    // One Cup film on the page: the leader's.
    const films = new Set(requested.filter((path) => path.startsWith('/assets/zodiac-cup/') && path.endsWith('.mp4')));
    assert.ok([...films].every((path) => path.endsWith(`/${SIGNS[cup.order[0]].slug}.mp4`)), `only the leader's film is loaded (${[...films].join(', ')})`);
    assert.equal(await desktopPage.locator('#zodiac-cup video').count(), 1);
    await assertStepsOneScreen(desktopPage, '1440px');
    await bagShown(desktopPage);
    await assertBuyActionInView(desktopPage, '.campaign-bag', { width: 1440, height: 900 }, 'desktop bag');
    await assertFomoBranding(desktopPage.locator('.campaign-bag .btn--fomo'));
    assert.equal(await desktopPage.locator('#registry .campaign-record__label').innerText(), 'Virgo · Solana origin');

    for (const [width, height] of [[1024, 900], [1200, 900], [901, 900], [1280, 680]]) {
      await desktopPage.setViewportSize({ width, height });
      await assertFilmFirstScreen(desktopPage, { width, height });
      await scrollToOpening(desktopPage);
      await desktopPage.waitForFunction(() => Number.parseFloat(document.querySelector('.campaign-hero')?.style.getPropertyValue('--hero-out') || '0') === 0);
      const geometry = await desktopPage.evaluate(() => ({
        client: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        astroLeft: document.querySelector('.campaign-hero__word--astro').getBoundingClientRect().left,
        folioRight: document.querySelector('.campaign-hero__word--folio').getBoundingClientRect().right,
      }));
      assert.ok(geometry.scroll <= geometry.client, `${width}px desktop has no horizontal overflow`);
      assert.ok(geometry.astroLeft >= 0 && geometry.folioRight <= geometry.client, `${width}px keeps the wordmark inside the screen: ${JSON.stringify(geometry)}`);
      await scrollToId(desktopPage, 'the-twelve');
      await assertCards(desktopPage, { width, height });
    }
    assert.deepEqual(desktopErrors, []);
    await desktop.close();

    const frenchLocale = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'fr-FR',
      reducedMotion: 'no-preference',
    });
    await installNetworkHarness(frenchLocale);
    const frenchPage = await frenchLocale.newPage();
    await frenchPage.goto(`${baseURL}/astrofolio/?sign=aries`, { waitUntil: 'load' });
    await waitForTerminal(frenchPage, '#campaign-hero-title');
    await waitForConsumerQuote(frenchPage, 'aries');
    await waitForCup(frenchPage);
    // Prices keep one format whatever the browser's language.
    await openCard(frenchPage, 'aries');
    assert.match(await frenchPage.locator('.zcard__own').innerText(), /\$1,234\.50[\s\S]*up 0\.50?% today/u);
    await closeCard(frenchPage);
    await scrollToId(frenchPage, 'about');
    await bagShown(frenchPage);
    assert.match(await frenchPage.locator('.campaign-bag').innerText(), /\$1,234\.50[\s\S]*\+0\.50%/u);
    assert.equal(await frenchPage.locator('.campaign-bag__move').evaluate((node) => getComputedStyle(node).color), 'rgb(141, 217, 173)');
    await frenchLocale.close();

    // Missing pictures and films never remove a price or a way to buy.
    const failedArtwork = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(failedArtwork);
    await failedArtwork.route(/\/assets\/(?:zodiac-cup\/v1|sculptures|constellations)\//u, (route) => route.abort());
    const failedArtworkPage = await failedArtwork.newPage();
    await failedArtworkPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(failedArtworkPage, '#campaign-hero-title');
    await waitForCup(failedArtworkPage);
    await openTable(failedArtworkPage);
    assert.deepEqual(await tableOrder(failedArtworkPage), monthOrder);
    await openCard(failedArtworkPage, 'virgo');
    assert.equal(await failedArtworkPage.locator('#zcard-name').innerText(), 'Virgo');
    assert.match(await failedArtworkPage.locator('.zcard__own').innerText(), /\$/u);
    assert.equal(await failedArtworkPage.locator('.zcard__own .btn--fomo').isVisible(), true, 'a missing picture never removes the way to buy');
    await failedArtwork.close();

    // Without the Cup's script the page says so and points to the cards, which
    // need none of it.
    const failedScript = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(failedScript);
    await failedScript.route('**/assets/zodiac-cup.js*', (route) => route.abort());
    const failedScriptPage = await failedScript.newPage();
    await failedScriptPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(failedScriptPage, '#campaign-hero-title');
    await failedScriptPage.locator('.cup-plain').waitFor({ state: 'attached' });
    assert.equal(await failedScriptPage.locator('.cup-plain a[href="#the-twelve"]').count(), 1);
    await openCard(failedScriptPage, 'leo');
    assert.equal(await failedScriptPage.locator('.zcard__own .btn--fomo').isVisible(), true);
    await closeCard(failedScriptPage);
    assert.ok(await failedScriptPage.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await failedScript.close();

    // A market that never answers: the last recorded closes stand in, dated.
    const silent = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(silent);
    await silent.route(/^https:\/\/api\.(?:dexscreener|geckoterminal)\.com\//u, (route) => route.fulfill({ status: 503, body: 'Fixture unavailable' }));
    const silentPage = await silent.newPage();
    await silentPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(silentPage, '#campaign-hero-title');
    await waitForCup(silentPage);
    await openCard(silentPage, 'leo');
    await silentPage.waitForFunction(() => /\$\S+\s*closing price on \d+ \w+/u.test(document.querySelector('.zcard__own')?.textContent ?? ''), null, { timeout: 30_000 });
    await closeCard(silentPage);
    assert.match(await silentPage.locator('.campaign-bag__who small').textContent(), /\$[\s\S]*\d+ \w{3}/u);
    await silent.close();

    // DexScreener leaves two signs out: GeckoTerminal has the same pools, so
    // all twelve are live and nothing on the page says otherwise.
    const gaps = ['leo', 'virgo'];
    const listed = (pair) => !gaps.some((sign) => pair.pairAddress === EXCHANGE_POOLS[sign]);
    // An evening in Los Angeles, when UTC is already on the next day.
    const filled = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles' });
    const evening = new Date(`${new Date().toISOString().slice(0, 10)}T02:18:00Z`);
    const local = (options) => evening.toLocaleString('en-GB', { timeZone: 'America/Los_Angeles', ...options });
    await filled.clock.install({ time: evening });
    await installNetworkHarness(filled);
    await filled.route('https://api.dexscreener.com/**', (route) => {
      const url = route.request().url();
      return url.includes('/latest/dex/pairs/solana/')
        ? route.fulfill({ json: { pairs: pinnedQuotePayload(url).pairs.filter(listed) } })
        : route.fulfill({ json: [] });
    });
    const asked = [];
    let refused = false;
    await filled.route('https://api.geckoterminal.com/**', (route) => {
      asked.push(route.request().url());
      return refused ? route.fulfill({ status: 429, json: {} }) : route.fulfill({ json: geckoPoolsPayload(route.request().url()) });
    });
    const filledPage = await filled.newPage();
    const filledErrors = watchErrors(filledPage, 'Astrofolio with two signs left out');
    await filledPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(filledPage, '#campaign-hero-title');
    await waitForCup(filledPage);
    await waitForConsumerQuote(filledPage, 'leo');
    await openCard(filledPage, 'leo');
    assert.match(await filledPage.locator('.zcard__own').innerText(), /\$0\.0000267[\s\S]*down 0\.69% today/u);
    if (OUT) await filledPage.locator('.zcard-stage').screenshot({ path: `${OUT}/astrofolio-390-filled-prices.png` });
    await closeCard(filledPage);
    assert.match(await filledPage.locator('.campaign-bag__who small').textContent(), /^\$0\.0000267-0\.69%$/u);
    await filledPage.locator('#cup-tab-buys').click();
    const buys = await filledPage.locator('#cup-panel li').evaluateAll((rows) => rows.map((row) => [row.querySelector('b').textContent, row.querySelector('.val').textContent]));
    assert.deepEqual(gaps.map((sign) => buys.find(([name]) => name.toLowerCase() === sign)?.[1]), ['2', '2'], 'a sign left out still counts its buys');
    assert.ok(buys.every(([, value]) => /^\d/u.test(value)), `every sign has a count (${JSON.stringify(buys)})`);
    assert.equal(asked.length, 1, 'the missing signs are read in one request');
    assert.deepEqual(new URL(asked[0]).pathname.split('/').at(-1).split(','), gaps.map((sign) => EXCHANGE_POOLS[sign]));
    // A refused refresh keeps the last price, no longer called live. After ten
    // minutes of refusals the sign goes back to its recorded close.
    const bar = (width) => filledPage.setViewportSize({ width, height: 844 }).then(() => filledPage.evaluate(() => {
      const bag = document.querySelector('.campaign-bag');
      const small = bag.querySelector('small');
      return {
        text: small.textContent,
        height: bag.offsetHeight,
        cut: small.scrollWidth > small.clientWidth + 1 || small.getBoundingClientRect().right > bag.querySelector('.btn--fomo').getBoundingClientRect().left,
      };
    }));
    const widths = [320, 360, 390, 768, 1440];
    const measure = async () => {
      const rows = [];
      for (const width of widths) rows.push(await bar(width));
      await bar(390);
      return rows;
    };
    const liveBar = await measure();
    refused = true;
    await filledPage.clock.fastForward(125_000);
    await filledPage.waitForFunction(() => /at \d\d:\d\d$/u.test(document.querySelector('.campaign-bag__who small')?.textContent ?? ''));
    assert.match(await filledPage.locator('#cup-panel ~ .under .note').innerText(), /Last read at \d\d:\d\d\./u);
    // The buy bar says when, in the place of the daily change, at every width.
    (await measure()).forEach((row, i) => {
      assert.ok(row.text.startsWith(`$0.0000267at ${local({ hour: '2-digit' })}:`), `${widths[i]}: the bar dates its price (${row.text})`);
      assert.equal(row.cut, false, `${widths[i]}: the time fits`);
      assert.equal(row.height, liveBar[i].height, `${widths[i]}: the time does not resize the bar`);
    });
    const aged = await openCard(filledPage, 'leo');
    assert.match(await aged.locator('.vitrine-price').innerText(), new RegExp(`^\\$0\\.0000267[\\s\\S]*last read at ${local({ hour: '2-digit' })}:\\d\\d$`, 'u'), 'the card dates its price as the bar does');
    await closeCard(filledPage);
    if (OUT) {
      await scrollToId(filledPage, 'about');
      await bagShown(filledPage);
      await filledPage.locator('.campaign-bag').screenshot({ path: `${OUT}/astrofolio-390-bar-read-at.png` });
    }
    // DexScreener answered that refresh, so the signs it lists are still live.
    await openCard(filledPage, 'aries');
    await filledPage.waitForFunction(() => document.querySelector('.campaign-bag').dataset.campaignBag === 'aries');
    assert.match(await filledPage.locator('.campaign-bag__who small').textContent(), /^\$\S+%$/u, 'a fresh price keeps its daily change and no time');
    assert.match(await filledPage.locator('.zcard__own').innerText(), /(?:up|down) \S+% today/u);
    await closeCard(filledPage);
    await openCard(filledPage, 'leo');
    await filledPage.waitForFunction(() => document.querySelector('.campaign-bag').dataset.campaignBag === 'leo');
    await filledPage.clock.fastForward(600_000);
    await filledPage.waitForFunction(() => /closing price on \d+ \w+$/u.test(document.querySelector('.zcard__own .vitrine-price')?.textContent ?? ''));
    await closeCard(filledPage);
    assert.equal(asked.length, 3, 'each refresh asks once');
    assert.deepEqual(filledErrors, []);
    await filled.close();

    const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await installNetworkHarness(reduced);
    const reducedPage = await reduced.newPage();
    const reducedErrors = watchErrors(reducedPage, 'Astrofolio reduced motion');
    await reducedPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(reducedPage, '#campaign-hero-title');
    await reducedPage.waitForTimeout(400);
    const reducedFilm = await reducedPage.evaluate(() => {
      const video = document.querySelector('.campaign-hero__video');
      return {
        playing: document.querySelector('.campaign-hero__film')?.dataset.playing,
        currentSrc: video?.currentSrc ?? null,
        pending: video?.querySelectorAll('source[data-src]').length,
        cue: getComputedStyle(document.querySelector('.campaign-hero__foot i')).animationName,
        discoverCue: getComputedStyle(document.querySelector('.campaign-discover__cue')).animationName,
        bag: getComputedStyle(document.querySelector('.campaign-bag')).transitionDuration,
      };
    });
    assert.equal(reducedFilm.discoverCue, 'none', 'reduced motion keeps the Discover more cue still');
    assert.equal(reducedFilm.playing, 'false', 'reduced motion keeps the film as its poster');
    assert.equal(reducedFilm.currentSrc, '', 'reduced motion never attaches film sources');
    assert.equal(reducedFilm.pending, 2);
    assert.equal(reducedFilm.cue, 'none');
    assert.match(reducedFilm.bag, /^(?:0s|0ms)(?:, (?:0s|0ms))*$/u);
    // Reduced motion is the plain column: the opening scrolls away before
    // the Cup, and nothing moves on its own.
    const reducedStackY = await stackOffset(reducedPage);
    await reducedPage.evaluate((y) => window.scrollTo({ top: y + 422, behavior: 'instant' }), reducedStackY);
    await reducedPage.waitForFunction((y) => Math.abs(window.scrollY - y - 422) <= 1, reducedStackY);
    await reducedPage.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const reducedStack = await reducedPage.evaluate(() => {
      const hero = document.getElementById('official-twelve');
      return {
        heroPosition: getComputedStyle(hero).position,
        heroTop: Math.round(hero.getBoundingClientRect().top),
      };
    });
    assert.notEqual(reducedStack.heroPosition, 'sticky', 'reduced motion lets the opening scroll away');
    assert.ok(reducedStack.heroTop <= -420, `the opening moves up with the page (${reducedStack.heroTop})`);
    // The Cup opens on its finished table, and a card fades in already turned.
    await waitForCup(reducedPage);
    assert.equal(await reducedPage.locator('#zodiac-cup .arena').evaluate((node) => node.classList.contains('is-set')), true, 'reduced motion shows the table at once');
    await scrollToId(reducedPage, 'the-twelve');
    await reducedPage.locator('[data-card="virgo"]').click();
    const turning = await reducedPage.evaluate(() => document.querySelector('.zcard-turn').getAnimations().flatMap((run) => run.effect.getKeyframes().map((frame) => frame.transform)));
    assert.equal(new Set(turning).size <= 1, true, `reduced motion never turns a card (${turning.join(', ')})`);
    await cardAtRest(reducedPage);
    if (OUT) await reducedPage.screenshot({ path: `${OUT}/astrofolio-390x844-reduced-motion.png`, fullPage: false });
    await closeCard(reducedPage);
    assert.equal(await reducedPage.locator('#zodiac-cup video').getAttribute('src'), null, 'reduced motion loads no Cup film');
    await reducedPage.setViewportSize({ width: 1440, height: 900 });
    await reducedPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const reducedDesktop = await reducedPage.evaluate(() => ({
      heroHeight: document.getElementById('official-twelve').getBoundingClientRect().height,
      caption: getComputedStyle(document.querySelector('.campaign-hero__caption')).opacity,
    }));
    assert.ok(Math.abs(reducedDesktop.heroHeight - 900) <= 1, 'reduced motion does not pin the opening');
    assert.equal(reducedDesktop.caption, '1');
    await scrollToId(reducedPage, 'about');
    await bagShown(reducedPage);
    await assertBuyActionInView(reducedPage, '.campaign-bag', { width: 1440, height: 900 }, 'reduced-motion desktop bag');
    assert.deepEqual(reducedErrors, []);
    await reduced.close();

    // Pause motion reaches the thesis graphic too: the eight carriers stand side
    // by side at once, scroll again when motion resumes, and a page opened with
    // motion already paused never runs them.
    const pausing = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    await installNetworkHarness(pausing);
    const pausingPage = await pausing.newPage();
    const pausingErrors = watchErrors(pausingPage, 'Astrofolio pause motion');
    const thesisGraphic = () => pausingPage.locator('.outlived').evaluate((node) => ({
      mode: node.classList.contains('runs') ? 'runs' : node.classList.contains('spread') ? 'spread' : 'none',
      beside: node.querySelectorAll('.outlived__forms li > .layer').length,
      stacked: [...node.querySelectorAll('.outlived__matter > .layer')].map((layer) => layer.className.replace('layer l-', '')).join(' '),
      shown: [...node.querySelectorAll('.layer')].filter((layer) => getComputedStyle(layer).visibility === 'visible' && layer.getBoundingClientRect().width > 0).length,
      styled: node.querySelectorAll('.layer[style], .coin[style]').length,
    }));
    const thesisMode = (mode) => pausingPage.waitForFunction((name) => document.querySelector('.outlived')?.classList.contains(name), mode, { timeout: 15_000 });
    const pressMotion = async () => {
      await scrollToOpening(pausingPage);
      await pausingPage.locator('.campaign-motion').click();
    };
    await pausingPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(pausingPage, '#campaign-hero-title');
    await thesisMode('runs');
    await pausingPage.evaluate(() => {
      const section = document.querySelector('.outlived');
      window.scrollTo({ top: section.getBoundingClientRect().top + scrollY + innerHeight * 2, behavior: 'instant' });
    });
    await pausingPage.waitForFunction(() => document.querySelectorAll('.outlived .layer[style]').length === 7);
    const carriers = (await thesisGraphic()).stacked;
    assert.equal(carriers.split(' ').length, 8);
    await pressMotion();
    await thesisMode('spread');
    assert.deepEqual(await thesisGraphic(), { mode: 'spread', beside: 8, stacked: '', shown: 8, styled: 0 }, 'Pause motion lays the eight carriers side by side');
    await scrollToId(pausingPage, 'thesis');
    if (OUT) await pausingPage.screenshot({ path: `${OUT}/astrofolio-1440x900-motion-paused.png`, fullPage: false });
    await pressMotion();
    await thesisMode('runs');
    assert.equal((await thesisGraphic()).stacked, carriers, 'Resume motion puts the carriers back in their order');
    await scrollToId(pausingPage, 'thesis');
    await pausingPage.waitForFunction(() => document.querySelectorAll('.outlived__forms li.on').length === 1);
    await pressMotion();
    await thesisMode('spread');
    await pausingPage.reload({ waitUntil: 'load' });
    await waitForCup(pausingPage);
    await thesisMode('spread');
    assert.equal((await thesisGraphic()).beside, 8, 'a page opened with motion paused lays the carriers side by side');
    assert.deepEqual(pausingErrors, []);
    await pausing.close();

    const pro = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
    await installNetworkHarness(pro);
    const proPage = await pro.newPage();
    const proErrors = watchErrors(proPage, 'Terminal');
    const beforeProDex = counts.dex;
    await proPage.goto(`${baseURL}/terminal/?sign=PISCES&rank=change#briefing`, { waitUntil: 'load' });
    await waitForTerminal(proPage, '#pro-terminal-title');
    await proPage.waitForFunction(() => document.querySelector('.pro-board table')?.getAttribute('aria-busy') === 'false');
    assert.equal(await proPage.locator('#pro-terminal-title').innerText(), 'Terminal');
    assert.equal(counts.dex, beforeProDex + 1, 'Terminal makes one initial batched quote request');
    assert.equal(await proPage.locator('.pro-board tbody tr').count(), 12);
    assert.equal((await proPage.locator('th[aria-sort="descending"] button').textContent())?.trim(), '24h change');
    assert.equal(await proPage.locator('[data-pro-markets-gateway], a[href^="/terminal/markets/"]').count(), 0);
    await proPage.locator('.pro-board th button', { hasText: 'Indexed liquidity' }).focus();
    await proPage.keyboard.press('Enter');
    assert.equal((await proPage.locator('th[aria-sort="descending"] button').textContent())?.trim(), 'Indexed liquidity');
    assert.match(proPage.url(), /rank=liquidity/u);
    assert.equal(await proPage.locator('.pro-tape-control > button').count(), 0);
    assert.equal(await proPage.locator('[data-market-tape], .pro-static-tape').count(), 0);
    assert.equal(await proPage.locator('.wnav__chip').innerText(), 'ASTROFOLIO');
    assert.equal(await proPage.locator('.wnav__chip').getAttribute('href'), '/astrofolio/');
    const briefingRail = await proPage.locator('#briefing').evaluate((node) => {
      const box = node.getBoundingClientRect();
      const selected = document.querySelector('#selected')?.getBoundingClientRect();
      return { left: box.left, width: box.width, selectedLeft: selected?.left, selectedWidth: selected?.width };
    });
    assert.ok(Math.abs(briefingRail.left - briefingRail.selectedLeft) <= 1, 'briefing aligns to the selected-market rail');
    assert.ok(Math.abs(briefingRail.width - briefingRail.selectedWidth) <= 1, 'briefing matches the selected-market width');
    await proPage.setViewportSize({ width: 390, height: 844 });
    assert.equal(await proPage.locator('.pro-board__mobile > li').count(), 12);
    assert.equal(await proPage.locator('.pro-board__scroll').isVisible(), false);
    assert.deepEqual(proErrors, []);
    await pro.close();

    const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const noJsPage = await noJs.newPage();
    await noJsPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    assert.equal(await noJsPage.locator('#static-astrofolio-title').textContent(), 'Twelve signs. Twelve tokens.');
    assert.equal(await noJsPage.locator('.static-astrofolio-kicker').innerText(), 'Astrofolio');
    assert.equal(await noJsPage.locator('.static-astrofolio-lockup small').innerText(), `${expectedSeason.displayName} Season`);
    assert.deepEqual(await noJsPage.locator('#zodiac-cup .cup-static__row b').allInnerTexts(), monthOrder, 'the no-JavaScript table is the newest one');
    assert.equal(await noJsPage.locator('#zodiac-cup .cup-static__row.is-season').count(), 1);
    assert.equal(await noJsPage.locator('#zodiac-cup .cup-static__row.is-season').getAttribute('data-static-sign'), expectedSeason.sign, 'the release marks the real season');
    assert.equal(await noJsPage.locator('#market-snapshot').count(), 1);
    assert.equal(await noJsPage.locator('#consumer-sign-preview').count(), 1);
    assert.equal(await noJsPage.locator('.static-snapshot').count(), 0);
    assert.equal(await noJsPage.locator('#faq details').count(), 3);
    assert.deepEqual(await noJsPage.locator('#faq summary').allInnerTexts().then((items) => items.slice(-2)), ['What are the risks?', 'What is the Terminal?']);
    assert.equal(await noJsPage.locator('#shop a[href="https://shop.app/m/41mzeq7f2h"]').count(), 1);
    assert.equal(await noJsPage.locator('#shop a[href^="https://shop.app/products/"]').count(), 6);
    assert.equal(await noJsPage.locator('#registry #verify').count(), 1);
    assert.equal(await noJsPage.locator('.zfooter--compact a[href="https://shop.app/m/41mzeq7f2h"]').count(), 0);
    assert.equal(await noJsPage.locator('[data-terminal-market-notice]').count(), 1);
    assert.equal(await noJsPage.locator('[data-terminal-static-view="pro"]').count(), 0);
    assert.equal(await noJsPage.locator('a[href^="/astrofolio/how-to-buy/"]').count(), 12);
    assert.equal(await noJsPage.locator('a[href="/astrofolio/how-to-buy/aries/"]').count(), 1);
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy]').count(), 12);
    assert.equal(await noJsPage.locator('[data-fomo-buy]').count(), 13, 'twelve cards and the season bag');
    assert.equal(await noJsPage.locator(`.campaign-bag--static [data-fomo-buy="${expectedSeason.sign}"]`).count(), 1);
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy="aries"]').getAttribute('href'), 'https://fomo.family/coin?address=GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv&chainId=1399811149');
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy="aries"]').innerText(), 'Buy Aries with Fomo');
    assert.equal(await noJsPage.locator('a[href^="/terminal/?sign="]').count(), 0);
    assert.equal(await noJsPage.locator('video').count(), 0, 'the no-JavaScript opening is the film poster');
    assert.equal(await noJsPage.locator('#buy a[href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427"]').count(), 1);
    assert.equal(await noJsPage.locator('#about h2').innerText(), 'What is Astrofolio?');
    assert.deepEqual(await noJsPage.locator('#about h3').allInnerTexts(), ABOUT_ANSWERS);
    assert.equal(await noJsPage.locator('#about .campaign-about__risk').innerText(), ABOUT_RISK);
    assert.deepEqual(await noJsPage.locator('#the-twelve, #about, #buy, #zodiac-cup').evaluateAll((nodes) => nodes.map((node) => node.id)), ['the-twelve', 'about', 'buy', 'zodiac-cup']);
    assert.deepEqual(await noJsPage.locator('#the-twelve .zcard__story').allInnerTexts(), ASTROFOLIO_CARDS.map((card) => card.story), 'every story can be read without JavaScript');
    assert.equal(await noJsPage.locator('#zodiac-cup a[href="/registry/technical/#market-transparency"]').count(), 1);
    assert.equal(await noJsPage.locator('#zodiac-cup a[href="/terminal/?rank=marketCap"]').count(), 1);
    const staticCup = await noJsPage.evaluate(() => ({
      links: [...document.querySelectorAll('#the-twelve .zcard__links a')].map((link) => link.getBoundingClientRect().height),
      icons: [...document.querySelectorAll('.cup-static__row img')].map((image) => image.getBoundingClientRect().width),
    }));
    assert.ok(staticCup.links.every((height) => height >= 44), `every no-JavaScript link keeps a 44px target (${Math.min(...staticCup.links)})`);
    assert.ok(staticCup.icons.every((width) => width >= 34));
    const staticBag = await noJsPage.locator('.campaign-bag--static .btn--fomo').evaluate((node) => {
      const label = node.querySelector('strong');
      return { height: node.getBoundingClientRect().height, logo: node.querySelector('img').getBoundingClientRect().width, fits: label.clientWidth > 0 && label.scrollWidth <= label.clientWidth };
    });
    assert.ok(Math.abs(staticBag.height - 48) <= .5, 'the no-JavaScript Fomo action keeps its 48px target');
    assert.ok(staticBag.fits, 'the no-JavaScript Buy with Fomo label fits without clipping');
    assert.equal(staticBag.logo, 34);
    await noJsPage.locator('#shop').scrollIntoViewIfNeeded();
    await noJsPage.waitForFunction(() => [...document.querySelectorAll('.static-shop__image img')].every((image) => (
      image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0
    )));
    const staticPageGeometry = await noJsPage.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      shopImages: [...document.querySelectorAll('.static-shop__image')].map((link) => {
        const box = link.getBoundingClientRect();
        const image = link.querySelector('img');
        const current = image?.currentSrc ? new URL(image.currentSrc) : null;
        return {
          left: box.left,
          right: box.right,
          width: box.width,
          height: box.height,
          sameOrigin: current?.origin === window.location.origin,
          path: current?.pathname,
          naturalWidth: image?.naturalWidth,
          naturalHeight: image?.naturalHeight,
        };
      }),
    }));
    assert.ok(staticPageGeometry.scrollWidth <= staticPageGeometry.viewport, 'the no-JavaScript Astrofolio page has no horizontal overflow');
    assert.ok(staticPageGeometry.shopImages.every(({ left, right, width }) => left >= 0 && right <= staticPageGeometry.viewport && width > 0), 'every no-JavaScript shop image stays inside the mobile viewport');
    assert.deepEqual(staticPageGeometry.shopImages.map(({ path }) => path), [
      '/assets/astrofolio/merch/hoodie-800.webp',
      '/assets/astrofolio/merch/cap-800.webp',
      '/assets/astrofolio/merch/t-shirt-800.webp',
    ]);
    assert.ok(staticPageGeometry.shopImages.every((image) => image.sameOrigin && image.naturalWidth > 0 && image.naturalHeight > 0 && image.height > 0), 'every no-JavaScript merchandise image loads visibly from the site origin');
    const staticStory = await noJsPage.locator('.outlived').evaluate((node) => ({
      title: node.querySelector('h2').textContent.replace(/\s+/gu, ' '),
      carriers: node.querySelectorAll('li').length,
      link: node.querySelector('a[href="/thesis/"]').getBoundingClientRect().height,
      hidden: [...node.querySelectorAll('li')].some((item) => getComputedStyle(item).opacity === '0' || item.getBoundingClientRect().height === 0),
    }));
    assert.deepEqual([staticStory.title, staticStory.carriers, staticStory.hidden], ['It has outlived everything that carried it.', 8, false], 'the thesis is complete without JavaScript');
    assert.ok(staticStory.link >= 44);
    await noJsPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await assertStaticFirstScreen(noJsPage, { width: 390, height: 844, slug: expectedSeason.sign });
    await noJsPage.setViewportSize({ width: 375, height: 600 });
    await assertStaticFirstScreen(noJsPage, { width: 375, height: 600, slug: expectedSeason.sign });
    await noJsPage.setViewportSize({ width: 390, height: 844 });
    await noJsPage.emulateMedia({ reducedMotion: 'reduce' });
    const staticMotion = await noJsPage.locator('.campaign-bag--static .btn--fomo').evaluate((node) => getComputedStyle(node).transitionDuration);
    assert.match(staticMotion, /^(?:0s|0ms)(?:, (?:0s|0ms))*$/u);
    const staticCueMotion = await noJsPage.locator('.campaign-hero__foot i').evaluate((node) => getComputedStyle(node).animationName);
    assert.equal(staticCueMotion, 'none');
    await noJsPage.emulateMedia({ reducedMotion: 'no-preference' });

    const noJsCollection = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await installCollectionFlag(noJsCollection);
    const noJsCollectionPage = await noJsCollection.newPage();
    await noJsCollectionPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    const staticCabinet = noJsCollectionPage.locator('[data-registry-collection-entry]');
    assert.equal(await staticCabinet.count(), 1);
    assert.equal(await staticCabinet.isVisible(), true);
    assert.equal(await staticCabinet.locator('.consumer-cabinet__seat').count(), 12);
    assert.equal(await staticCabinet.locator('.consumer-cabinet__seat.is-filled').count(), 5);
    assert.equal(await staticCabinet.locator('a').getAttribute('href'), '/registry/collection/');
    assert.equal(await staticCabinet.locator('.static-collection__cta').innerText(), 'Open collection view →');
    assert.equal(await staticCabinet.locator('.static-collection__cta').evaluate((node) => getComputedStyle(node).borderRadius), '999px');
    assert.equal(await noJsCollectionPage.locator('[aria-hidden="true"] [data-registry-collection-entry]').count(), 0);
    await noJsCollection.close();

    for (const viewport of [
      { width: 768, height: 1024 },
      { width: 1024, height: 900 },
      { width: 1440, height: 900 },
    ]) {
      await noJsPage.setViewportSize(viewport);
      await noJsPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
      const overflow = await noJsPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `the no-JavaScript page has no horizontal overflow at ${viewport.width}px`);
    }
    await noJsPage.setViewportSize({ width: 768, height: 1024 });
    await noJsPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    await assertStaticFirstScreen(noJsPage, { width: 768, height: 1024, slug: expectedSeason.sign });
    // Wide screens open on the closed film exactly where the application puts
    // it, so the first screen never moves, and the caption follows it.
    await noJsPage.setViewportSize({ width: 1440, height: 900 });
    await noJsPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    await assertFilmFirstScreen(noJsPage, { width: 1440, height: 900, hydrated: false });
    const staticWide = await noJsPage.evaluate(() => {
      const film = document.querySelector('.campaign-hero__film').getBoundingClientRect();
      const title = document.getElementById('static-astrofolio-title').getBoundingClientRect();
      return {
        film: film.toJSON(),
        titleTop: title.top,
        bagDisplay: getComputedStyle(document.querySelector('.campaign-bag--static')).display,
        astroLeft: document.querySelector('.campaign-hero__word--astro').getBoundingClientRect().left,
        folioRight: document.querySelector('.campaign-hero__word--folio').getBoundingClientRect().right,
      };
    });
    assert.ok(Math.abs(staticWide.film.width - Math.min(1440 * .27, 900 * .40)) <= 1, 'the no-JavaScript film matches the application width');
    assert.ok(Math.abs(staticWide.film.x + staticWide.film.width / 2 - 720) <= 1 && Math.abs(staticWide.film.y + staticWide.film.height / 2 - 450) <= 1, 'the no-JavaScript film matches the application position');
    assert.ok(staticWide.astroLeft >= 0 && staticWide.folioRight <= 1440);
    assert.ok(staticWide.titleTop >= 900, 'the no-JavaScript caption follows the first wide screen');
    assert.notEqual(staticWide.bagDisplay, 'none', 'the wide no-JavaScript opening carries the season bag, as the application does');
    await assertStaticFirstScreen(noJsPage, { width: 1440, height: 900, slug: expectedSeason.sign });
    if (OUT) await noJsPage.screenshot({ path: `${OUT}/astrofolio-no-js-1440x900.png`, fullPage: false });
    await noJsPage.goto(`${baseURL}/terminal/`, { waitUntil: 'load' });
    assert.equal(await noJsPage.locator('#pro-static-title').innerText(), 'Terminal');
    assert.equal(await noJsPage.locator('#market tbody tr').count(), 12);
    assert.equal(await noJsPage.locator('#market a', { hasText: 'Official record' }).count(), 12);
    assert.equal(await noJsPage.locator('#research [data-research-empty-state]').count(), 1);
    assert.equal(await noJsPage.locator('a[href="/astrofolio/#verify"]').count() > 0, true);
    assert.equal(await noJsPage.locator('[data-terminal-market-notice]').count(), 1);
    assert.equal(await noJsPage.locator('a[href^="/terminal/markets/"]').count(), 0);
    await noJs.close();

    const collection = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(collection);
    await installCollectionFlag(collection);
    const collectionPage = await collection.newPage();
    await collectionPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    await waitForTerminal(collectionPage, '#campaign-hero-title');
    assert.equal(await collectionPage.locator('[data-registry-collection]').count(), 1);
    assert.equal(await collectionPage.locator('[data-registry-collection] .consumer-cabinet__seat').count(), 12);
    assert.equal(await collectionPage.locator('[data-registry-collection] .consumer-cabinet__seat.is-filled').count(), 5);
    assert.equal(await collectionPage.locator('[data-registry-collection] .consumer-purpose__cta > span').first().innerText(), 'Open the Cabinet');
    const storyAction = collectionPage.locator('.outlived a[href="/thesis/"]');
    assert.equal(await storyAction.locator('span').first().innerText(), 'Read the story');
    assert.ok((await storyAction.boundingBox()).height >= 44, 'the thesis link keeps a 44px target');
    await collectionPage.setViewportSize({ width: 1280, height: 900 });
    const storyOrder = await collectionPage.locator('#official-twelve, #the-twelve, #about, #buy, #thesis, #zodiac-cup, #shop, #cabinet, #registry, #faq').evaluateAll((nodes) => (
      nodes.map((node) => node.id)
    ));
    assert.deepEqual(storyOrder, ['official-twelve', 'the-twelve', 'about', 'buy', 'thesis', 'zodiac-cup', 'shop', 'cabinet', 'registry', 'faq']);
    assert.equal(
      await collectionPage.locator('a[href^="/terminal/markets/"]').count(),
      0,
      'flag-off Astrofolio carries no venue-route entry',
    );
    await collection.close();

    const flagged = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await installNetworkHarness(flagged);
    await installExchangeFlag(flagged);
    const flaggedPage = await flagged.newPage();
    const flaggedErrors = watchErrors(flaggedPage, 'flagged Astrofolio');
    await flaggedPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(flaggedPage, '#campaign-hero-title');
    // Owner addendum 2026-08-31: flag-on Astrofolio carries the marker and
    // one venue-route entry, on the card that is open; the
    // pro gateway stays off this surface and the full-market handoff remains.
    assert.equal(await flaggedPage.locator('meta[name="zodiacs-registry-exchange-enabled"][content="1"]').count(), 1);
    assert.equal(await flaggedPage.locator('[data-pro-markets-gateway]').count(), 0);
    await waitForCup(flaggedPage);
    await openTable(flaggedPage);
    await flaggedPage.locator('#zodiac-cup [data-mode="cap"]').click();
    assert.equal(await flaggedPage.locator('#zodiac-cup a[href="/terminal/?rank=marketCap"]').count(), 1);
    await openCard(flaggedPage, 'leo');
    assert.equal(await flaggedPage.locator('a[href^="/terminal/markets/"]').count(), 1);
    const consumerVenueEntry = flaggedPage.locator('.zcard__links a[href="/terminal/markets/#leo"]');
    assert.equal(await consumerVenueEntry.count(), 1);
    assert.equal(await consumerVenueEntry.innerText(), 'Trade Leo');
    const consumerProvidersBefore = { jupiter: counts.jupiter, wallet: counts.wallet };
    await consumerVenueEntry.focus();
    assert.deepEqual({ jupiter: counts.jupiter, wallet: counts.wallet }, consumerProvidersBefore);
    await flaggedPage.goto(`${baseURL}/terminal/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(flaggedPage, '#pro-terminal-title');
    await flaggedPage.waitForFunction(() => document.querySelector('.pro-board table')?.getAttribute('aria-busy') === 'false');
    const gateway = flaggedPage.locator('[data-pro-markets-gateway]');
    assert.equal(await gateway.count(), 1);
    assert.equal(await gateway.locator('a').getAttribute('href'), '/terminal/markets/#leo');
    const providersBefore = { jupiter: counts.jupiter, wallet: counts.wallet };
    await gateway.locator('a').focus();
    await flaggedPage.locator('[data-market-sign="scorpio"] .pro-board__sign').click();
    assert.equal(await gateway.locator('a').getAttribute('href'), '/terminal/markets/#scorpio');
    assert.deepEqual({ jupiter: counts.jupiter, wallet: counts.wallet }, providersBefore);
    assert.deepEqual(flaggedErrors, []);
    await flagged.close();

    const fomoPage = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await installNetworkHarness(fomoPage.context());
    const clicks = [];
    const clickErrors = watchErrors(fomoPage, 'Fomo thesis link');
    await fomoPage.exposeFunction('recordThesisClick', (...args) => clicks.push(args));
    for (const enabled of [false, true]) {
      await fomoPage.goto(`${baseURL}/fomo/`);
      await fomoPage.evaluate((enabled) => {
        window.zodiacsAnalytics = enabled ? { track: window.recordThesisClick } : undefined;
      }, enabled);
      const link = fomoPage.getByRole('link', {
        name: 'Not sure about memecoins? Read the case for these twelve, and the case against.',
        exact: true,
      });
      assert.equal(await link.count(), 1);
      await link.click();
      await fomoPage.waitForURL(`${baseURL}/thesis/`);
      assert.deepEqual(clicks, enabled ? [['thesis_click', { source: 'fomo' }]] : []);
    }
    assert.deepEqual(clickErrors, []);
    await fomoPage.close();
  });
  console.log('terminal-split browser verification: PASS');
  console.log(JSON.stringify(counts));
} finally {
  await browser.close();
}

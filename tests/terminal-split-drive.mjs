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
const WHO_RUNS_IT = 'Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.';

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

// The sign's stage shows its price; a movement is there only once the page's
// one market read has arrived.
async function waitForConsumerQuote(page, slug) {
  await page.waitForFunction((sign) => (
    /% today$/u.test(document.querySelector(`.you[data-stage-sign="${sign}"] .vitrine-price__movement`)?.textContent?.trim() ?? '')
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

// The opening's checks run from where its stack begins.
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

// The first screen is the film: the page's one h1, and no price or Fomo
// control over it.
async function assertFilmFirstScreen(page, { width, height }) {
  assert.deepEqual(page.viewportSize(), { width, height });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => window.scrollY <= 1);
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
      purchaseInView: [...document.querySelectorAll('.vitrine-price, [data-fomo-buy]')].some(inScreen),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.deepEqual(state.h1, ['Twelve signs. Twelve tokens.'], 'the film holds the page\'s one h1');
  assert.ok(state.film.top < height && state.film.bottom > 0 && state.film.right > 0 && state.film.left < width, `the film is in the first ${width}x${height} screen`);
  assert.equal(state.purchaseInView, false, `no price or purchase control in the first ${width}x${height} screen`);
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

// "Make Pisces yours." keeps its three steps, its button and both stores on
// one screen, with the app's own footage beside them or rising in under them.
async function assertStepsOneScreen(page, sign, label) {
  await scrollToId(page, 'buy');
  const steps = await page.locator('.taps').evaluate((node) => {
    const box = node.getBoundingClientRect();
    return {
      titles: [...node.querySelectorAll('ol h3')].map((title) => title.textContent),
      stores: [...node.querySelectorAll('.campaign-store img')].map((image) => image.getBoundingClientRect().height),
      height: box.height,
      tell: node.querySelector('.taps__tell').getBoundingClientRect().height,
      phone: node.querySelector('.campaign-phone__screen').getBoundingClientRect().height,
      caption: node.querySelector('figcaption').textContent,
      viewport: window.innerHeight,
    };
  });
  assert.deepEqual(steps.titles, ['Get the app', 'Add funds', `Open ${sign}`], label);
  assert.ok(steps.stores.length === 2 && steps.stores.every((height) => height >= 40), `${label}: both store buttons are shown`);
  assert.ok(steps.tell <= steps.viewport, `${label}: the steps fit one screen (${Math.round(steps.tell)} of ${steps.viewport})`);
  assert.ok(steps.height <= steps.viewport * 1.65, `${label}: the app adds at most part of a second screen (${Math.round(steps.height)} of ${steps.viewport})`);
  assert.ok(steps.phone > 180, `${label}: the app is shown`);
  assert.match(steps.caption, /Values have changed since\.$/u);
}

async function assertStaticFirstScreen(page, { width, height }) {
  // Without JavaScript the first screen is the film's poster; the twelve
  // cards follow it.
  await assertFilmFirstScreen(page, { width, height });
  const phone = width <= 900;
  const selectors = phone
    ? ['#static-astrofolio-title', '.campaign-hero__name', '.campaign-discover', '.campaign-hero__film']
    : ['.static-astrofolio-kicker', '#static-astrofolio-title', '.campaign-hero__film'];
  for (const selector of selectors) {
    assert.ok(await page.locator(selector).isVisible(), `${selector} must be visible without JavaScript at ${width}x${height}`);
  }
  assert.equal(await page.locator('.campaign-hero__actions').isVisible(), !phone, 'wide screens keep the two buttons; phones show Discover more');
  assert.equal(await page.locator('.campaign-discover').isVisible(), phone);
  const order = await page.evaluate(() => ({
    openingEnd: document.getElementById('official-twelve').getBoundingClientRect().bottom + window.scrollY,
    cardsTop: document.getElementById('the-twelve').getBoundingClientRect().top + window.scrollY,
  }));
  assert.ok(order.cardsTop >= order.openingEnd - 1, `the cards follow the opening (${JSON.stringify(order)})`);
}

// One sign on the stage: its rail, its card, its words and its button, whole
// and touch-safe.
async function assertStage(page, { width, height }) {
  assert.deepEqual(page.viewportSize(), { width, height });
  const stage = await page.evaluate(() => {
    const at = (node) => { const { left, right, height: tall } = node.getBoundingClientRect(); return { left, right, height: tall }; };
    return {
      rail: [...document.querySelectorAll('[data-rail-sign]')].map((node) => ({ name: node.textContent, height: node.getBoundingClientRect().height })),
      parts: [...document.querySelectorAll('.you__card, .you__words, .you__words .fomo-buy, .you__turner')].map(at),
      buy: document.querySelector('.you__words .fomo-buy').getBoundingClientRect().height,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.deepEqual(stage.rail.map(({ name }) => name), SIGNS.map(({ name }) => name));
  assert.ok(stage.rail.every((button) => button.height >= 44), `every sign on the rail keeps a 44px target at ${width}x${height}`);
  assert.ok(stage.parts.every((part) => part.left >= -1 && part.right <= width + 1), `the sign's card and words stay inside ${width}x${height}`);
  assert.ok(stage.buy >= 48, 'the buy button keeps a 48px target');
  assert.ok(stage.overflow <= 0, `no horizontal overflow at ${width}x${height}`);
}

/** Once this sign's card has turned in and stopped moving. */
const stageAt = (page, slug) => page.waitForFunction((sign) => (
  document.querySelector('.you')?.dataset.stageSign === sign
  && document.querySelector('.you__card').getAnimations({ subtree: true }).length === 0
), slug);

// A plain press where the button stands: a locator click may scroll the page
// itself when the rail is still sliding under the site bar.
async function pickSign(page, slug) {
  const button = page.locator(`[data-rail-sign="${slug}"]`);
  await button.evaluate((node) => node.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }));
  await page.waitForFunction(() => new Promise((settled) => {
    const rail = document.querySelector('.sign-rail');
    const at = () => JSON.stringify([rail.getBoundingClientRect().top, rail.scrollLeft, window.scrollY]);
    const before = at();
    setTimeout(() => settled(at() === before), 200);
  }));
  const box = await button.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await stageAt(page, slug);
}

/** The names in the Cup's table, top to bottom. */
const tableOrder = (page) => page.locator('#zodiac-cup .rows b').allTextContents();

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

    // One batched read feeds the stage, the Cup and the table.
    await waitForConsumerQuote(page, 'pisces');
    await waitForCup(page);
    assert.equal(counts.dex, 1, 'the first screen uses one batched quote request');
    assert.equal(counts.dexPairs, 1, 'one pair overlay repairs the token batch without per-sign requests');

    // The film comes first, with nothing for sale over it.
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

    // The sign's stage: its pride, its price, its button and the risk in view,
    // and its story with its source on the back of the card.
    await scrollToId(page, 'the-twelve');
    await assertStage(page, { width: 390, height: 844 });
    const stored = () => page.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort()]));
    const storedBefore = await stored();
    const words = ASTROFOLIO_CARDS.find((card) => card.sign === 'pisces');
    const stage = page.locator('.you');
    assert.equal(await stage.locator('h2').innerText(), words.pride);
    assert.match(await stage.innerText(), /\$0\.000012[\s\S]*down 11\.50?% today/u);
    assert.equal(await stage.locator('.vitrine-price__movement').evaluate((node) => getComputedStyle(node).color), 'rgb(242, 142, 135)');
    assert.match(await stage.innerText(), /You buy the Pisces token, not the figure, in Fomo, a free trading app\. Prices can swing sharply and may fall to zero\. Buy only what you can afford to lose\./u);
    assert.equal(await stage.locator('.fomo-buy').getAttribute('href'), 'https://fomo.family/coin?address=3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE&chainId=1399811149');
    assert.equal(await stage.locator('.fomo-buy').innerText(), 'Buy Pisces with Fomo');
    const back = stage.locator('.you__back');
    const turner = stage.locator('.you__turner');
    assert.notEqual(await back.getAttribute('inert'), null, 'a story face down is out of reach');
    await turner.click();
    assert.equal(await turner.getAttribute('aria-expanded'), 'true');
    assert.equal(await back.getAttribute('inert'), null);
    for (const line of [words.story, words.quote, words.by]) assert.ok((await back.textContent()).includes(line), line);
    await turner.click();
    assert.equal(await turner.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('#sky-title').innerText(), words.star.name);

    // Another sign from the rail turns the stage, the stars, the Cup, the
    // steps, the table and the address bar to it, leaves the page where it is,
    // and writes nothing to the device.
    const stageTop = () => page.evaluate(() => document.querySelector('.you').getBoundingClientRect().top);
    const pickFrom = await stageTop();
    await pickSign(page, 'aquarius');
    assert.ok(Math.abs(await stageTop() - pickFrom) <= 2, 'a choice never moves the page');
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'aquarius');
    assert.equal(new URL(page.url()).searchParams.get('rank'), 'liquidity', 'the rest of the address is kept');
    assert.equal(await page.locator('[data-rail-sign][aria-pressed="true"]').getAttribute('data-rail-sign'), 'aquarius');
    assert.equal(await board.locator('.rows li.mine b').textContent(), 'Aquarius');
    assert.equal(await page.locator('#sky-title').innerText(), ASTROFOLIO_CARDS.find((card) => card.sign === 'aquarius').star.name);
    assert.equal(await page.locator('#campaign-app-title').innerText(), 'Make Aquarius yours.');
    assert.equal(await page.locator('[data-table-sign][aria-current="true"]').getAttribute('data-table-sign'), 'aquarius');
    // Two quick choices: the last one wins.
    await page.locator('[data-rail-sign="capricorn"]').click();
    await pickSign(page, 'pisces');
    assert.equal(await stage.locator('h2').innerText(), words.pride);
    // A row in the Cup's table is a choice too.
    await openTable(page);
    await board.locator('.rows li[data-i="4"] button').click();
    await stageAt(page, 'leo');
    assert.equal(new URL(page.url()).searchParams.get('sign'), 'leo');

    // All twelve, side by side: the address that is really each sign's, and a
    // name that goes back up to it.
    const table = page.locator('#all-twelve');
    assert.deepEqual(await table.locator('tbody th').allInnerTexts().then((names) => names.map((name) => name.trim())), SIGNS.map(({ name }) => name));
    assert.deepEqual(await table.locator('.fomo-buy').evaluateAll((links) => links.map((link) => new URL(link.href).searchParams.get('address'))), registry.assets.map((asset) => asset.native.address));
    assert.deepEqual(await table.locator('tbody td:nth-child(3)').allInnerTexts().then((cells) => cells.map((cell) => Number(cell.replace(/\D/gu, '')))), cup.crowd.holders);
    assert.match(await table.locator('[data-table-sign="libra"]').innerText(), /\$0\.000171/u);
    assert.ok((await table.locator('button, a').evaluateAll((targets) => targets.map((node) => node.getBoundingClientRect().height))).every((tall) => tall >= 44), 'every control in the table keeps a 44px target');
    await table.locator('[data-table-sign="virgo"] th button').click();
    await stageAt(page, 'virgo');
    await page.waitForFunction(() => document.activeElement?.id === 'you-title' && Math.abs(document.getElementById('the-twelve').getBoundingClientRect().top) <= 1);
    assert.equal(await stored(), storedBefore, 'a choice writes nothing to the device');
    for (const [width, height] of [[320, 844], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await assertStage(page, { width, height });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await pickSign(page, 'pisces');

    assert.equal(await page.locator('#about a[href="https://shop.app/m/41mzeq7f2h"]').count(), 1);
    await page.locator('#consumer-vrf-input').fill('3JsSsmGzjWDNe9XCw2L9vznC5JU9wSqQeB6ns5pAkPeE');
    await page.locator('#verify .vrf__submit').click();
    assert.match(await page.locator('#verify .vrf__result--official').innerText(), /^✓\s*Official Pisces address on Solana\./u);
    assert.equal(await page.locator('[data-consumer-market-snapshot], .consumer-snapshot').count(), 0);
    assert.equal(await page.locator('.consumer-registry .market-tape, .consumer-registry .pro-aggregate, .consumer-registry [data-landing-trade], [data-trade]').count(), 0);
    assert.equal(await page.locator('[data-terminal-preference-banner]').count(), 0);
    assert.equal(await page.locator('.campaign-hero [data-terminal-view-link="pro"]').count(), 0);
    assert.equal(await page.locator('.taps a[href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427"]').count(), 1);
    assert.equal(await page.locator('.taps a[href="https://play.google.com/store/apps/details?id=family.fomo.app"]').count(), 1);
    assert.equal(await page.locator('#about h2').innerText(), 'The plain facts');
    assert.equal(await page.locator('#about p').last().innerText(), WHO_RUNS_IT);
    assert.equal(await page.locator('#about a[href="/thesis/"]').count(), 1);
    assert.equal(counts.gecko, 0);
    assert.equal(counts.wikimedia, 0);
    assert.equal(counts.jupiter, 0);
    assert.equal(counts.wallet, 0);

    // Phones: as the page moves on, the film stays in place and dims, the
    // caption lifts away and fades, and the sign's stage comes up over it. Every beat
    // is a scroll-driven animation on the page's own scroll, so the script
    // writes nothing per frame. Discover more lands the rail at the top.
    const readStack = () => page.evaluate(() => {
      const hero = document.getElementById('official-twelve');
      const caption = hero.querySelector('.campaign-hero__caption');
      return {
        heroPosition: getComputedStyle(hero).position,
        heroTop: Math.round(hero.getBoundingClientRect().top),
        nextTop: Math.round(document.getElementById('the-twelve').getBoundingClientRect().top),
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
    assert.equal(stackStart.heroPosition, 'sticky', 'the film stays behind what follows');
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
    assert.ok(Math.abs(stackMiddle.heroTop) <= 1, 'the film stays in place while the page rises over it');
    assert.ok(Math.abs(stackMiddle.nextTop - 422) <= 2, 'the rail is halfway up the screen');
    assert.ok(stackMiddle.dim > 0.6, `the film dims as the page covers it (${stackMiddle.dim})`);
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

    // The rail stays on top for as long as the page is about one sign.
    await assertStepsOneScreen(page, 'Pisces', '390px');
    const railTop = () => page.evaluate(() => document.querySelector('[data-rail-sign]').getBoundingClientRect().top);
    const railPinned = await railTop();
    assert.ok(railPinned >= 0 && railPinned < 100, `the rail stays at the top of the screen (${railPinned})`);
    await scrollToId(page, 'about');
    assert.ok(await railTop() < -60, 'the rail leaves with the sign');
    await page.setViewportSize({ width: 768, height: 1024 });
    await scrollToId(page, 'the-twelve');
    await assertStage(page, { width: 768, height: 1024 });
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
    await assertStage(desktopPage, { width: 1440, height: 900 });
    // The figure, its words and the button share one screen.
    const sharing = await desktopPage.locator('.you__card, .you h2, .you .fomo-buy, .you__risk').evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().bottom));
    assert.ok(sharing.every((bottom) => bottom <= 900), `the sign and its button are on one screen (${sharing.map(Math.round).join(', ')})`);
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-sign.png`, fullPage: false });
    await pickSign(desktopPage, 'virgo');
    assert.equal(new URL(desktopPage.url()).searchParams.get('sign'), 'virgo');
    await desktopPage.locator('.you__turner').click();
    await stageAt(desktopPage, 'virgo');
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-story.png`, fullPage: false });
    // One Cup film on the page: the leader's.
    const films = new Set(requested.filter((path) => path.startsWith('/assets/zodiac-cup/') && path.endsWith('.mp4')));
    assert.ok([...films].every((path) => path.endsWith(`/${SIGNS[cup.order[0]].slug}.mp4`)), `only the leader's film is loaded (${[...films].join(', ')})`);
    assert.equal(await desktopPage.locator('#zodiac-cup video').count(), 1);
    await assertStepsOneScreen(desktopPage, 'Virgo', '1440px');
    await scrollToId(desktopPage, 'all-twelve');
    if (OUT) await desktopPage.screenshot({ path: `${OUT}/astrofolio-1440x900-table.png`, fullPage: false });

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
      await assertStage(desktopPage, { width, height });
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
    assert.match(await frenchPage.locator('.you__words').innerText(), /\$1,234\.50[\s\S]*up 0\.50?% today/u);
    assert.equal(await frenchPage.locator('.you .vitrine-price__movement').evaluate((node) => getComputedStyle(node).color), 'rgb(141, 217, 173)');
    assert.match(await frenchPage.locator('[data-table-sign="aries"]').innerText(), /\$1,234\.50/u);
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
    await pickSign(failedArtworkPage, 'virgo');
    assert.match(await failedArtworkPage.locator('.you__words').innerText(), /\$/u);
    assert.equal(await failedArtworkPage.locator('.you .fomo-buy').isVisible(), true, 'a missing picture never removes the way to buy');
    await failedArtwork.close();

    // Without the Cup's script the page says so and points to the table
    // of all twelve, which needs none of it.
    const failedScript = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await installNetworkHarness(failedScript);
    await failedScript.route('**/assets/zodiac-cup.js*', (route) => route.abort());
    const failedScriptPage = await failedScript.newPage();
    await failedScriptPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(failedScriptPage, '#campaign-hero-title');
    await failedScriptPage.locator('.cup-plain').waitFor({ state: 'attached' });
    assert.equal(await failedScriptPage.locator('.cup-plain a[href="#all-twelve"]').count(), 1);
    assert.equal(await failedScriptPage.locator('.you .fomo-buy').isVisible(), true);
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
    await silentPage.waitForFunction(() => /\$\S+\s*closing price on \d+ \w+/u.test(document.querySelector('.you .vitrine-price')?.textContent ?? ''), null, { timeout: 30_000 });
    assert.match(await silentPage.locator('[data-table-sign="leo"] td').first().innerText(), /^\$\S+\s+\d+ \w{3}/u);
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
    const price = filledPage.locator('.you .vitrine-price');
    const row = (sign) => filledPage.locator(`[data-table-sign="${sign}"] td`).first();
    assert.match(await price.innerText(), /^\$0\.0000267[\s\S]*down 0\.69% today$/u);
    assert.equal(await row('leo').innerText(), '$0.0000267');
    if (OUT) await filledPage.locator('.you').screenshot({ path: `${OUT}/astrofolio-390-filled-prices.png` });
    await filledPage.locator('#cup-tab-buys').click();
    const buys = await filledPage.locator('#cup-panel li').evaluateAll((rows) => rows.map((row) => [row.querySelector('b').textContent, row.querySelector('.val').textContent]));
    assert.deepEqual(gaps.map((sign) => buys.find(([name]) => name.toLowerCase() === sign)?.[1]), ['2', '2'], 'a sign left out still counts its buys');
    assert.ok(buys.every(([, value]) => /^\d/u.test(value)), `every sign has a count (${JSON.stringify(buys)})`);
    assert.equal(asked.length, 1, 'the missing signs are read in one request');
    assert.deepEqual(new URL(asked[0]).pathname.split('/').at(-1).split(','), gaps.map((sign) => EXCHANGE_POOLS[sign]));
    // A refused refresh keeps the last price, no longer called live. After ten
    // minutes of refusals the sign goes back to its recorded close.
    refused = true;
    await filledPage.clock.fastForward(125_000);
    await filledPage.waitForFunction(() => /at \d\d:\d\d$/u.test(document.querySelector('.you .vitrine-price')?.textContent ?? ''));
    assert.match(await filledPage.locator('#cup-panel ~ .under .note').innerText(), /Last read at \d\d:\d\d\./u);
    const clock = `${local({ hour: '2-digit' })}:\\d\\d`;
    assert.match(await price.innerText(), new RegExp(`^\\$0\\.0000267[\\s\\S]*last read at ${clock}$`, 'u'));
    assert.match(await row('leo').innerText(), new RegExp(`^\\$0\\.0000267\\s+at ${clock}$`, 'u'), 'the table dates its price as the stage does');
    // DexScreener answered that refresh, so the signs it lists are still live.
    await pickSign(filledPage, 'aries');
    assert.match(await price.innerText(), /(?:up|down) \S+% today$/u, 'a fresh price keeps its daily change and no time');
    assert.match(await row('aries').innerText(), /^\$\S+$/u);
    await pickSign(filledPage, 'leo');
    await filledPage.clock.fastForward(600_000);
    await filledPage.waitForFunction(() => /closing price on \d+ \w+$/u.test(document.querySelector('.you .vitrine-price')?.textContent ?? ''));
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
      };
    });
    assert.equal(reducedFilm.discoverCue, 'none', 'reduced motion keeps the Discover more cue still');
    assert.equal(reducedFilm.playing, 'false', 'reduced motion keeps the film as its poster');
    assert.equal(reducedFilm.currentSrc, '', 'reduced motion never attaches film sources');
    assert.equal(reducedFilm.pending, 2);
    assert.equal(reducedFilm.cue, 'none');
    // Reduced motion is the plain column: the opening scrolls away before
    // the sign, and nothing moves on its own.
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
    // The Cup opens on its finished table, and a sign simply changes.
    await waitForCup(reducedPage);
    assert.equal(await reducedPage.locator('#zodiac-cup .arena').evaluate((node) => node.classList.contains('is-set')), true, 'reduced motion shows the table at once');
    await scrollToId(reducedPage, 'the-twelve');
    await reducedPage.locator('[data-rail-sign="virgo"]').click();
    const still = await reducedPage.evaluate(() => ({ sign: document.querySelector('.you').dataset.stageSign, moving: document.querySelector('.you').getAnimations({ subtree: true }).length, waiting: document.querySelectorAll('.sign-sky .is-waiting').length }));
    assert.deepEqual(still, { sign: 'virgo', moving: 0, waiting: 0 }, 'reduced motion changes the sign and its stars at once');
    await reducedPage.locator('.you__turner').click();
    assert.equal(await reducedPage.locator('.you__turn').evaluate((node) => node.getAnimations().length), 0, 'reduced motion never turns the card');
    if (OUT) await reducedPage.screenshot({ path: `${OUT}/astrofolio-390x844-reduced-motion.png`, fullPage: false });
    assert.equal(await reducedPage.locator('#zodiac-cup video').getAttribute('src'), null, 'reduced motion loads no Cup film');
    await reducedPage.setViewportSize({ width: 1440, height: 900 });
    await reducedPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const reducedDesktop = await reducedPage.evaluate(() => ({
      heroHeight: document.getElementById('official-twelve').getBoundingClientRect().height,
      caption: getComputedStyle(document.querySelector('.campaign-hero__caption')).opacity,
    }));
    assert.ok(Math.abs(reducedDesktop.heroHeight - 900) <= 1, 'reduced motion does not pin the opening');
    assert.equal(reducedDesktop.caption, '1');
    await assertStage(reducedPage, { width: 1440, height: 900 });
    assert.deepEqual(reducedErrors, []);
    await reduced.close();

    // Pause motion reaches the sign's stage: the next sign is simply there, and
    // a page opened with motion already paused never turns one.
    const pausing = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    await installNetworkHarness(pausing);
    const pausingPage = await pausing.newPage();
    const pausingErrors = watchErrors(pausingPage, 'Astrofolio pause motion');
    const movingAfter = (slug) => pausingPage.evaluate((sign) => {
      document.querySelector(`[data-rail-sign="${sign}"]`).click();
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(document.querySelector('.you__card').getAnimations().length > 0))));
    }, slug);
    const pressMotion = async () => {
      await scrollToOpening(pausingPage);
      await pausingPage.locator('.campaign-motion').click();
    };
    await pausingPage.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
    await waitForTerminal(pausingPage, '#campaign-hero-title');
    assert.equal(await movingAfter('virgo'), true, 'the card turns to the next sign');
    await stageAt(pausingPage, 'virgo');
    await pressMotion();
    assert.equal(await movingAfter('libra'), false, 'Pause motion changes the sign at once');
    await stageAt(pausingPage, 'libra');
    await pausingPage.reload({ waitUntil: 'load' });
    await waitForCup(pausingPage);
    assert.equal(await movingAfter('aries'), false, 'a page opened with motion paused changes the sign at once');
    await pressMotion();
    assert.equal(await movingAfter('taurus'), true, 'Resume motion turns the card again');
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
    assert.equal(await noJsPage.locator('#about a[href="https://shop.app/m/41mzeq7f2h"]').count(), 1);
    assert.deepEqual(await noJsPage.locator('#all-twelve code').allInnerTexts(), registry.assets.map((asset) => asset.native.address));
    assert.equal(await noJsPage.locator('#verify a[href="/registry/zodiacs.registry.json"]').count(), 1);
    assert.equal(await noJsPage.locator('.zfooter--compact a[href="https://shop.app/m/41mzeq7f2h"]').count(), 0);
    assert.equal(await noJsPage.locator('[data-terminal-market-notice]').count(), 1);
    assert.equal(await noJsPage.locator('[data-terminal-static-view="pro"]').count(), 0);
    assert.equal(await noJsPage.locator('a[href^="/astrofolio/how-to-buy/"]').count(), 12);
    assert.equal(await noJsPage.locator('a[href="/astrofolio/how-to-buy/aries/"]').count(), 1);
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy]').count(), 12);
    assert.equal(await noJsPage.locator('[data-fomo-buy]').count(), 12);
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy="aries"]').getAttribute('href'), 'https://fomo.family/coin?address=GhFiFrExPY3proVF96oth1gESWA5QPQzdtb8cy8b1YZv&chainId=1399811149');
    assert.equal(await noJsPage.locator('#the-twelve [data-fomo-buy="aries"]').innerText(), 'Buy Aries with Fomo');
    assert.equal(await noJsPage.locator('a[href^="/terminal/?sign="]').count(), 0);
    assert.equal(await noJsPage.locator('video').count(), 0, 'the no-JavaScript opening is the film poster');
    assert.equal(await noJsPage.locator('#buy a[href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427"]').count(), 1);
    assert.equal(await noJsPage.locator('#about h2').innerText(), 'The plain facts');
    assert.equal(await noJsPage.locator('#about p').last().innerText(), WHO_RUNS_IT);
    assert.deepEqual(await noJsPage.locator('#root section[id]').evaluateAll((nodes) => nodes.map((node) => node.id)), ['official-twelve', 'the-twelve', 'zodiac-cup', 'buy', 'all-twelve', 'verify', 'about']);
    assert.deepEqual(await noJsPage.locator('#the-twelve .deck__story').allInnerTexts(), ASTROFOLIO_CARDS.map((card) => card.story), 'every story can be read without JavaScript');
    assert.equal(await noJsPage.locator('#zodiac-cup a[href="/registry/technical/#market-transparency"]').count(), 1);
    assert.equal(await noJsPage.locator('#zodiac-cup a[href="/terminal/?rank=marketCap"]').count(), 1);
    const staticCup = await noJsPage.evaluate(() => ({
      links: [...document.querySelectorAll('#the-twelve .deck__links a')].map((link) => link.getBoundingClientRect().height),
      icons: [...document.querySelectorAll('.cup-static__row img')].map((image) => image.getBoundingClientRect().width),
    }));
    assert.ok(staticCup.links.every((height) => height >= 44), `every no-JavaScript link keeps a 44px target (${Math.min(...staticCup.links)})`);
    assert.ok(staticCup.icons.every((width) => width >= 34));
    const staticPageGeometry = await noJsPage.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    assert.ok(staticPageGeometry.scrollWidth <= staticPageGeometry.viewport, 'the no-JavaScript Astrofolio page has no horizontal overflow');
    await noJsPage.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await assertStaticFirstScreen(noJsPage, { width: 390, height: 844 });
    await noJsPage.setViewportSize({ width: 375, height: 600 });
    await assertStaticFirstScreen(noJsPage, { width: 375, height: 600 });
    await noJsPage.setViewportSize({ width: 390, height: 844 });
    await noJsPage.emulateMedia({ reducedMotion: 'reduce' });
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
    await assertStaticFirstScreen(noJsPage, { width: 768, height: 1024 });
    // Wide screens open on the closed film exactly where the application puts
    // it, so the first screen never moves, and the caption follows it.
    await noJsPage.setViewportSize({ width: 1440, height: 900 });
    await noJsPage.goto(`${baseURL}/astrofolio/`, { waitUntil: 'load' });
    await assertFilmFirstScreen(noJsPage, { width: 1440, height: 900 });
    const staticWide = await noJsPage.evaluate(() => {
      const film = document.querySelector('.campaign-hero__film').getBoundingClientRect();
      const title = document.getElementById('static-astrofolio-title').getBoundingClientRect();
      return {
        film: film.toJSON(),
        titleTop: title.top,
        astroLeft: document.querySelector('.campaign-hero__word--astro').getBoundingClientRect().left,
        folioRight: document.querySelector('.campaign-hero__word--folio').getBoundingClientRect().right,
      };
    });
    assert.ok(Math.abs(staticWide.film.width - Math.min(1440 * .27, 900 * .40)) <= 1, 'the no-JavaScript film matches the application width');
    assert.ok(Math.abs(staticWide.film.x + staticWide.film.width / 2 - 720) <= 1 && Math.abs(staticWide.film.y + staticWide.film.height / 2 - 450) <= 1, 'the no-JavaScript film matches the application position');
    assert.ok(staticWide.astroLeft >= 0 && staticWide.folioRight <= 1440);
    assert.ok(staticWide.titleTop >= 900, 'the no-JavaScript caption follows the first wide screen');
    await assertStaticFirstScreen(noJsPage, { width: 1440, height: 900 });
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
    assert.equal(await collectionPage.locator('#about a[href="/registry/collection/"]').innerText(), 'See what an address holds');
    await collectionPage.setViewportSize({ width: 1280, height: 900 });
    assert.deepEqual(
      await collectionPage.locator('#main section[id]').evaluateAll((nodes) => nodes.map((node) => node.id)),
      ['official-twelve', 'zodiac-cup', 'buy', 'all-twelve', 'verify', 'about'],
    );
    // Links made before this page still land on the part that took their place.
    const landing = await collectionPage.evaluate(() => Object.fromEntries(['consumer-sign-preview', 'market-snapshot', 'registry', 'story', 'thesis', 'shop', 'cabinet', 'faq'].map((id) => [id, document.getElementById(id)?.parentElement.id])));
    assert.deepEqual(landing, { 'consumer-sign-preview': 'the-twelve', 'market-snapshot': 'zodiac-cup', registry: 'all-twelve', story: 'about', thesis: 'about', shop: 'about', cabinet: 'about', faq: 'about' });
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
    // one venue-route entry, beside the buying steps; the
    // pro gateway stays off this surface and the full-market handoff remains.
    assert.equal(await flaggedPage.locator('meta[name="zodiacs-registry-exchange-enabled"][content="1"]').count(), 1);
    assert.equal(await flaggedPage.locator('[data-pro-markets-gateway]').count(), 0);
    await waitForCup(flaggedPage);
    await openTable(flaggedPage);
    await flaggedPage.locator('#zodiac-cup [data-mode="cap"]').click();
    assert.equal(await flaggedPage.locator('#zodiac-cup a[href="/terminal/?rank=marketCap"]').count(), 1);
    assert.equal(await flaggedPage.locator('a[href^="/terminal/markets/"]').count(), 1);
    const consumerVenueEntry = flaggedPage.locator('#buy a[href="/terminal/markets/#leo"]');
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

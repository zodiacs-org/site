/**
 * Audit finding F-18: the sign pictures a chart shows must not show in the
 * requests the page makes, or they give our host the chart's Sun, Moon and
 * rising signs. Two different charts, each computed in a fresh browser from
 * the same birthplace, must make the same requests: the same addresses, and
 * the same sign pictures in the same order, which is all twelve of a size in
 * zodiac order. Checked on the birth chart (with its share options, which
 * draw the discs into cards), on a phone's chart reader, whose cards each
 * show the painting of one sign, and on the Big Three tool.
 *
 * Synthetic births, both in Lyon after 1970 (so neither loads a file of
 * historical clock changes), with no sign in common in their Big Three:
 * 1987-03-14 06:42 is Pisces, Virgo, Pisces rising; 1994-08-02 19:10 is Leo,
 * Gemini, Capricorn rising.
 *
 * Safari's engine asks again for a <picture> that is put on the page a second
 * time, in the other format, so the reader is checked there too:
 *
 *   npm run build && node tests/sign-icon-requests-drive.mjs
 *   SIGN_ICON_ENGINE=webkit node tests/sign-icon-requests-drive.mjs
 */
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';
import { withFullLevel } from './level-fixture.mjs';

const TIMEOUT = 45_000;
const SIGN_ORDER = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
];
const BIRTHS = [
  { date: '1987-03-14', time: '06:42', city: 'Lyon', bigThree: ['Pisces', 'Virgo', 'Pisces'] },
  { date: '1994-08-02', time: '19:10', city: 'Lyon', bigThree: ['Leo', 'Gemini', 'Capricorn'] },
];
const ICON = /^\/assets\/zodiac-icons\/(?<size>\d+)\/(?<slug>[a-z]+)\.(?<format>webp|avif)(?<query>\?[^#]*)?$/u;
const PAINTING = /^\/assets\/sign-art\/(?<slug>[a-z]+)-(?<size>\d+)\.(?<format>webp|avif)(?<query>\?[^#]*)?$/u;
const PAGES = [
  {
    route: '/birth-chart/', date: '#birth-date', time: '#birth-time', place: '#place',
    submit: '.calc__form button[type="submit"]', result: '.calc__result', shareOptions: true,
  },
  {
    route: '/birth-chart/', date: '#birth-date', time: '#birth-time', place: '#place',
    submit: '.calc__form button[type="submit"]', result: '.calc__result', shareOptions: false,
    name: 'the chart reader on /birth-chart/', viewport: { width: 390, height: 844 }, reader: true,
  },
  {
    route: '/big-three/', date: '#bt-date', time: '#bt-time', place: '#bt-place',
    submit: '[data-big-three-submit]', result: '[data-big-three-result]', shareOptions: false,
  },
];

/** Resolves once the page has made no request for `settle` ms. */
async function quiet(requests, settle = 2_000, limit = 30_000) {
  const deadline = Date.now() + limit;
  let seen = -1;
  while (Date.now() < deadline) {
    if (requests.length === seen) return;
    seen = requests.length;
    await new Promise((resolveWait) => setTimeout(resolveWait, settle));
  }
  throw new Error(`requests did not settle within ${limit} ms`);
}

async function computeAndRecord(browser, baseURL, pageSpec, birth) {
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({
    viewport: pageSpec.viewport ?? { width: 1280, height: 900 },
    colorScheme: 'dark',
    locale: 'en-US',
    timezoneId: 'UTC',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  const requests = [];
  context.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    requests.push(url.origin === origin ? `${url.pathname}${url.search}` : url.href);
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(`${baseURL}${pageSpec.route}`, { waitUntil: 'domcontentloaded' });
    assert.equal(response?.status(), 200, `${pageSpec.route} must return 200`);
    await page.locator('.calc__form').waitFor({ state: 'visible', timeout: TIMEOUT });
    await page.waitForFunction(() => {
      const form = document.querySelector('.calc__form');
      const island = form?.closest('astro-island');
      return island ? !island.hasAttribute('ssr') : Boolean(form);
    }, null, { timeout: TIMEOUT });

    await page.locator(pageSpec.date).fill(birth.date);
    await page.locator(pageSpec.time).fill(birth.time);
    await page.locator(pageSpec.place).fill(birth.city);
    const option = page.locator(`${pageSpec.place}-list [role="option"]:not([aria-disabled="true"])`).first();
    await option.waitFor({ state: 'visible', timeout: TIMEOUT });
    await option.click();
    await page.locator(`${pageSpec.place}[readonly]`).waitFor({ state: 'visible', timeout: TIMEOUT });
    await page.locator(pageSpec.submit).click();
    await page.locator(pageSpec.result).waitFor({ state: 'visible', timeout: TIMEOUT });
    await page.waitForFunction(
      (submit) => !document.querySelector(submit)?.disabled
        && document.querySelector('.calc__form')?.getAttribute('aria-busy') !== 'true',
      pageSpec.submit,
      { timeout: TIMEOUT },
    );
    await quiet(requests);

    // Bring the whole result into view, so every lazy picture loads.
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((resolveStep) => setTimeout(resolveStep, 60));
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await quiet(requests);

    if (pageSpec.shareOptions) {
      // The share options prepare the chart's cards and sheet, which draw discs.
      const more = page.locator('[data-chart-more]');
      if ((await more.getAttribute('open')) === null) await more.locator('summary').click();
      await page.locator('[data-share-options]').click();
      await page.locator('[data-share-dialog]').waitFor({ state: 'visible', timeout: TIMEOUT });
      await quiet(requests);
    }

    if (pageSpec.reader) {
      // Both sides of every card, as a person goes through them, then the whole chart both ways.
      await page.locator('[data-chart-words-open]').click();
      const reader = page.locator('dialog[data-chart-words][open]');
      await reader.waitFor({ state: 'visible', timeout: TIMEOUT });
      await quiet(requests);
      const cards = await reader.locator('.cw-round').count();
      assert.equal(cards, 11, 'a chart with a birth time has eleven cards');
      for (let index = 0; index < cards; index += 1) {
        await page.waitForFunction((i) => {
          const row = document.querySelector('[data-chart-words] .cw-rounds');
          return !row.inert && !row.children[i].inert && [...row.children].filter((node) => !node.inert).length === 1;
        }, index, { timeout: TIMEOUT });
        const card = reader.locator('.cw-round').nth(index);
        await card.locator('[data-chart-words-turn]').click();
        await card.locator('.cw-fit button').first().click();
      }
      await reader.locator('[data-to=advanced]').click();
      await quiet(requests);
    }

    const bigThree = (await page.locator('.three-card__sign').allInnerTexts()).map((text) => text.trim());
    return { requests, bigThree };
  } finally {
    await context.close();
  }
}

/** For each size, format (and query), the order in which its pictures were first asked for. */
function firstRequestOrder(pictures, address = ICON) {
  const orders = new Map();
  for (const path of pictures) {
    const { size, slug, format, query = '' } = address.exec(path).groups;
    const key = `${size}/*.${format}${query}`;
    const order = orders.get(key) ?? [];
    if (!order.includes(slug)) order.push(slug);
    orders.set(key, order);
  }
  return orders;
}

/** For each size, format (and query), every sign asked for, in order and as often as it was. */
function requestsBySet(pictures) {
  const sets = new Map();
  for (const path of pictures) {
    const { size, slug, format, query = '' } = ICON.exec(path).groups;
    const key = `${size}/*.${format}${query}`;
    sets.set(key, [...(sets.get(key) ?? []), slug]);
  }
  return Object.fromEntries([...sets].sort(([one], [other]) => one.localeCompare(other)));
}

const ENGINE = process.env.SIGN_ICON_ENGINE ?? 'chromium';
assert.ok(['chromium', 'webkit'].includes(ENGINE), `unknown engine ${ENGINE}`);
const browser = withFullLevel(await (ENGINE === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({
  executablePath: await findChromium(),
  headless: true,
  args: STABLE_CHROMIUM_ARGS,
})));

try {
  await withPreview({ port: Number(process.env.SIGN_ICON_PORT ?? 4336) }, async (baseURL) => {
    const icons = (requests) => requests.filter((path) => path.startsWith('/assets/zodiac-icons/'));
    const paintings = (requests) => requests.filter((path) => PAINTING.test(path));
    const addresses = (requests) => [...new Set(requests)].sort();
    for (const pageSpec of ENGINE === 'webkit' ? PAGES.filter((page) => page.reader) : PAGES) {
      const name = `${pageSpec.name ?? pageSpec.route}${ENGINE === 'webkit' ? ' in WebKit' : ''}`;
      const runs = [];
      for (const birth of BIRTHS) {
        const run = await computeAndRecord(browser, baseURL, pageSpec, birth);
        assert.deepEqual(run.bigThree, birth.bigThree, `${name} ${birth.date} must show its own Big Three`);
        runs.push(run);
      }
      const [first, second] = runs;

      const firstIcons = icons(first.requests);
      assert.ok(firstIcons.length >= 12, `${name}: the chart must show sign pictures`);
      for (const path of firstIcons) {
        assert.match(path, ICON, `${name}: unexpected sign picture address ${path}`);
      }
      // Pictures a page shows for every visitor (its sign grid, the footer)
      // are all twelve too; each set, whatever shows it, is asked for whole.
      for (const [key, order] of firstRequestOrder(firstIcons)) {
        assert.deepEqual(order, SIGN_ORDER,
          `${name}: sign pictures ${key} must be asked for as all twelve, in zodiac order`);
      }

      // Which of the page's sets WebKit asks for first changes from one load to
      // the next, before any birth is typed, so there each set is compared.
      const asAsked = ENGINE === 'webkit' ? requestsBySet : (pictures) => pictures;
      assert.deepEqual(asAsked(icons(second.requests)), asAsked(firstIcons),
        `${name}: two different charts must ask for the same sign pictures in the same order`);

      if (pageSpec.reader) {
        const firstPaintings = paintings(first.requests);
        const orders = [...firstRequestOrder(firstPaintings, PAINTING).values()];
        assert.deepEqual(orders, [SIGN_ORDER],
          `${name}: the paintings must be asked for once, as all twelve in zodiac order, in one size`);
        assert.deepEqual(paintings(second.requests), firstPaintings,
          `${name}: two different charts must ask for the same paintings in the same order`);
      }

      const onlyFirst = addresses(first.requests).filter((path) => !second.requests.includes(path));
      const onlySecond = addresses(second.requests).filter((path) => !first.requests.includes(path));
      assert.deepEqual({ onlyFirst, onlySecond }, { onlyFirst: [], onlySecond: [] },
        `${name}: two different charts must make requests to the same set of addresses`);

      console.log(`sign-icon-requests: ${name} PASS — ${BIRTHS.length} charts, `
        + `${addresses(first.requests).length} addresses each, ${firstIcons.length} sign-picture requests `
        + `in the same order (${[...firstRequestOrder(firstIcons).keys()].join(', ')})`);
    }
  });
} finally {
  await browser.close();
}

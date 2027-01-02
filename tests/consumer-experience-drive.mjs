/**
 * Five consumer journeys, the Learn page's practice with a saved chart and a
 * delayed-startup regression, using disposable mobile browser contexts and public
 * demonstration data. This checks task completion, not human comprehension,
 * retention, physical phone keyboards, or Safari/Chrome application chrome.
 *
 * Build first. Run with ZODIACS_TEST_BASE_URL and optional OUT_DIR.
 * CONSUMER_TEST_ENGINES=chromium,webkit enables the installed WebKit runtime;
 * CONSUMER_TEST_JOURNEYS=wide-reader,... runs only the journeys named.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';
import { runPersonalChartHandoff } from './personal-chart-handoff.mjs';
import { runLearningPracticeChecks } from './learning-practice-checks.mjs';
import { runChartArrivalChecks } from './chart-arrival-checks.mjs';

const engines = (process.env.CONSUMER_TEST_ENGINES ?? 'chromium').split(',');
const only = process.env.CONSUMER_TEST_JOURNEYS?.split(',');
const out = process.env.OUT_DIR;
if (out) await mkdir(out, { recursive: true });
const daily = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url)));
const results = [];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok, detail });
  assert.ok(ok, `${name}: ${detail}`);
};
const shot = async (page, name) => {
  if (out) await page.screenshot({ path: `${out}/${name}.png` });
};
const mobile = { viewport: { width: 390, height: 844 }, isMobile: true,
  hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' };

async function restore(context, origins) {
  await context.addInitScript(saved => {
    const own = saved.find(o => o.origin === location.origin);
    if (own && !sessionStorage.getItem('consumer-test-restored')) {
      for (const { name, value } of own.localStorage) localStorage.setItem(name, value);
      sessionStorage.setItem('consumer-test-restored', '1');
    }
  }, origins);
}

async function fits(page, name) {
  check(`${name}: no horizontal page overflow`, await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth + 1));
}

/** Fills in the published demonstration chart and waits for its result. */
async function compute(page, { unknown = false, placidus = false } = {}) {
  // The visible server form precedes the idle island; don't type into an
  // inert SSR form at machine speed before its handlers have mounted.
  await page.waitForFunction(() => {
    const island = document.querySelector('.calc__form')?.closest('astro-island');
    return island && !island.hasAttribute('ssr');
  });
  await page.getByLabel('Birth date', { exact: true }).fill('1907-07-06');
  if (placidus) {
    await page.locator('details:has(#house-system) > summary').click();
    await page.locator('#house-system').selectOption('placidus');
  }
  if (unknown) await page.getByRole('checkbox', { name: "I don't know it", exact: true }).check();
  else await page.getByLabel('Birth time', { exact: true }).fill('08:30');
  await page.getByLabel('Birthplace', { exact: true }).fill('Coyo');
  await page.locator('#place-opt-0').waitFor({ state: 'visible' });
  await page.locator('#place-opt-0').click();
  await page.locator('.calc__submit').click();
  await page.locator('.calc__result').waitFor();
}

async function calculate(page, { unknown = false } = {}) {
  await compute(page, { unknown });
  // Phones paint the wheel first. The table must still open on its own,
  // without scrolling, tapping a disclosure or changing the chart view.
  const placements = page.locator('.calc__detail').getByRole('table');
  await placements.waitFor({ state: 'visible', timeout: 2_000 });
  check('The placements table is accessible on the first result', await placements.getByRole('row').count() > 1);
  check('The result heading has focus', await page.locator('.calc__result > h2').evaluate(heading => document.activeElement === heading));
  const read = page.locator('[data-chart-words-open]');
  const aboveDock = (name, opening) => page.locator(opening).evaluate(element => {
    const rect = element.getBoundingClientRect();
    const dock = document.querySelector('.mobile-dock').getBoundingClientRect().top;
    return { ok: rect.height > 0 && rect.top >= 0 && rect.bottom <= dock, top: rect.top, bottom: rect.bottom, dock };
  }).then(({ ok, ...at }) => check(`The ${name} opens above the dock`, ok, JSON.stringify(at)));
  // A beginner's result opens on the chart in plain words. The full wheel is one tap away, and so is the way back.
  const plain = page.locator('[data-chart-plain] .cw');
  await plain.waitFor();
  check('The result opens on the whole chart in plain words', await plain.evaluate(root => root.dataset.mode === 'simple' && root.dataset.view === 'whole'
    && root.querySelectorAll('.cw-symbol').length > 8 && Math.abs(root.getBoundingClientRect().width - root.getBoundingClientRect().height) < 1)
    && await page.locator('.xplr__wheelbox').isHidden() && await page.locator('[data-chart-view=plain]').getAttribute('aria-pressed') === 'true');
  await aboveDock('chart in plain words', '[data-chart-plain]');
  await aboveDock('three named placements', '.chart-glance__choices');
  await aboveDock('named symbol selector', '[data-symbol-picker] select');
  await aboveDock('chart reader', '.chart-glance__acts');
  await fits(page, 'Chart in plain words');
  await shot(page, `plain-${unknown ? 'unknown-time' : 'known-time'}-${page.viewportSize().width}`);
  await page.locator('[data-chart-view=wheel]').click();
  check('The full wheel is one tap away', await page.locator('.xplr__wheelbox').isVisible() && await plain.isHidden());
  // Read any placement directly, without opening the chart reader.
  const choices = page.locator('.chart-glance__choices button');
  check('All three placements are available immediately', await choices.count() === 3);
  await aboveDock('chart', '.chart-glance__choices');
  await choices.nth(1).click();
  check('Moon is available without the reader', await choices.nth(1).getAttribute('aria-pressed') === 'true');
  await choices.first().click();
  check('The chart reader is offered in plain words', (await read.textContent()).trim() === 'Open your reading cards');
  check('One way to be read to: the two-minute prompt is not offered beside it',
    await page.locator('[data-first-reading-prompt]').count() === 0);
  check('The reader comes before the full result', await page.locator('.calc__result').evaluate(result =>
    Boolean(result.querySelector('[data-chart-reveal]')?.compareDocumentPosition(result.querySelector('.calc__three')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  check('The rising sign waits for a birth time only without one',
    (await choices.nth(2).textContent()).includes('Needs a birth time') === unknown);
  await fits(page, unknown ? 'Unknown-time chart' : 'Known-time chart');
  await page.locator('[data-chart-view=plain]').click();
  check('The chart in plain words comes back as it was', await plain.isVisible() && await page.locator('.xplr__wheelbox').isHidden());
  if (unknown) return;
  // Whatever the full reading points to on the full wheel is seen there, each time and not only the first.
  await page.getByRole('button', { name: 'Full reading', exact: true }).click();
  for (const name of ['Sun', 'Moon', 'Moon']) {
    await page.locator(`.reading-path__show[aria-label^="Show on chart: ${name}"]`).first().click();
    check(`Show on chart brings the full wheel for the ${name}`, await page.waitForFunction(() => {
      const wheel = document.querySelector('.xplr__wheelbox');
      const { top, bottom } = wheel.getBoundingClientRect();
      return document.activeElement === wheel && bottom > 0 && top < innerHeight;
    }, null, { timeout: 5_000 }).then(() => true, () => false) && await plain.isHidden());
    await page.locator('[data-chart-view=plain]').click();
    await plain.waitFor();
  }
  // A placement opens its card in plain words. Use the wheel controls to
  // release the last selection, the same way a reader does.
  await page.locator('[data-chart-view=wheel]').click();
  await choices.first().click();
  check('Sun releases the last wheel selection', await choices.first().getAttribute('aria-pressed') === 'true');
  await page.locator('[data-chart-view=plain]').click();
  await plain.waitFor();
  await page.getByRole('button', { name: 'Less detail', exact: true }).click();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
}

/**
 * The chart reader from its button to its last line. With reduced motion, as
 * here, it opens straight on the first card. Every card has to turn over,
 * take an answer and make way for the next; the symbols answered "That's me"
 * stay lit on the whole chart, and closing goes back to the same button.
 */
async function readInPlainWords(page, engine, { cards, unknown = false }) {
  const open = page.locator('[data-chart-words-open]');
  await open.tap();
  const reader = page.locator('dialog[data-chart-words][open]');
  await reader.waitFor();
  const ready = index => page.waitForFunction(i => {
    const row = document.querySelector('[data-chart-words] .cw-rounds');
    const pages = [...row.children];
    return !row.inert && pages.filter(node => !node.inert).length === 1 && !pages[i].inert;
  }, index);
  const card = page.locator('[data-chart-words] .cw-round:not([inert])');
  const lit = () => page.locator('[data-chart-words] .cw-symbol.is-yes').count();
  await ready(0);
  const name = `${engine}: ${unknown ? 'unknown-time ' : ''}reader`;
  check(`${name} has a card for every settled symbol`, await page.locator('[data-chart-words] .cw-round').count() === cards,
    String(await page.locator('[data-chart-words] .cw-round').count()));
  check(`${name} covers the phone`, await reader.evaluate(node => {
    const box = node.getBoundingClientRect();
    return box.x === 0 && box.y === 0 && Math.abs(box.width - innerWidth) < 1 && Math.abs(box.height - innerHeight) < 1;
  }));
  for (let index = 0; index < cards; index++) {
    await ready(index);
    await card.locator('[data-chart-words-turn]').tap();
    const answer = card.locator('.cw-answer');
    await answer.waitFor({ state: 'visible' });
    check(`${name} card ${index + 1} says one thing that fits`, await answer.evaluate(node => {
      const say = node.querySelector('.cw-say');
      const pane = node.getBoundingClientRect();
      const buttons = [...node.querySelectorAll('.cw-fit button')].map(button => button.getBoundingClientRect());
      return say.textContent.trim().length > 20 && node.scrollHeight <= node.clientHeight + 1 && say.scrollWidth <= say.clientWidth
        && buttons.length === 2 && buttons.every(box => box.height >= 44 && box.bottom <= pane.bottom && box.right <= innerWidth);
    }), await answer.textContent());
    if (index === 0) {
      await card.getByRole('button', { name: 'Turn the card back over', exact: true }).tap();
      await card.locator('[data-chart-words-turn]').waitFor({ state: 'visible' });
      check(`${name} turns a card back over`, await answer.isHidden());
      await card.locator('[data-chart-words-turn]').tap();
      await shot(page, `${engine}-reader${unknown ? '-unknown-time' : ''}-card`);
    }
    if (index === cards - 1) {
      check(`${name} offers the recap on the last card read, before any answer`, await card.locator('[data-chart-words-recap]').evaluate(node => {
        const box = node.getBoundingClientRect();
        return node.textContent.trim() === 'See your recap' && box.height >= 44 && box.right <= innerWidth;
      }));
    }
    if (index === 2) {
      const upright = page.viewportSize();
      const turned = [];
      for (const size of [{ width: upright.height, height: upright.width }, upright]) {
        await page.setViewportSize(size);
        turned.push(await page.evaluate(() => new Promise(resolve => {
          const row = document.querySelector('[data-chart-words] .cw-rounds');
          let frames = 0;
          // Half a second after the row has its new width, a wrong card would have settled.
          const wait = () => {
            if (row.clientWidth === Math.min(560, innerWidth)) frames += 1;
            if (frames > 30) resolve([...row.children].findIndex(node => !node.inert)); else requestAnimationFrame(wait);
          };
          requestAnimationFrame(wait);
        })));
      }
      check(`${name} keeps its card when the phone is turned`, turned.every(shown => shown === index), turned.join());
    }
    await card.locator('.cw-fit button').nth(index === 1 ? 1 : 0).tap();
  }
  const title = page.locator('#chart-words-title');
  await page.waitForFunction(() => document.querySelector('[data-chart-words] .cw')?.dataset.view === 'whole');
  check(`${name} ends on what fitted`, await title.textContent() === `${cards - 1} of ${cards} sound like you`, await title.textContent());
  check(`${name} keeps what fitted lit on the chart`, await lit() === cards - 1, String(await lit()));
  check(`${name} offers a birth time only to a chart without one`,
    await page.locator('[data-chart-words]').getByRole('button', { name: 'Add a birth time', exact: true }).isVisible() === unknown);
  check(`${name} keeps one card the reader recognized`, await page.evaluate(() => {
    const lead = document.querySelector('[data-chart-words-lead]');
    return lead.querySelector('.cw-k')?.textContent === 'One thing you recognized in yourself' && lead.querySelector('.cw-q')?.textContent.length > 20;
  }));
  // The reader's own chart: keep it first, then its card, and the test stays on offer.
  check(`${name} offers to keep the chart, its card and the test`, JSON.stringify(await page.evaluate(() =>
    ['go', 'more', 'also'].map(key => document.querySelector(`[data-chart-words-${key}]`).textContent.trim())))
    === JSON.stringify(['Save on this device', 'Preview my card', 'Test yourself']));
  // The last thing a finger touches after a reading. The page behind has to be where it was.
  const behind = await page.evaluate(() => scrollY);
  await page.mouse.move(page.viewportSize().width / 2, 500);
  // WebKit in phone mode has no wheel.
  if (page.context().browser().browserType().name() !== 'webkit') await page.mouse.wheel(0, 400);
  // The recap's buttons keep the chart, show its card and the test: the way out is at the top.
  const leave = page.locator('[data-chart-words]').getByRole('button', { name: 'Close', exact: true });
  await leave.tap();
  await page.locator('dialog[data-chart-words]').waitFor({ state: 'hidden' });
  check(`${name} closes by touch, with the page where it was`, await page.evaluate(y => Math.abs(scrollY - y) < 2, behind));
  check(`${name} leaves what fitted lit on the page's own chart`,
    await page.locator('[data-chart-plain] .cw.is-in-page .cw-symbol.is-yes').count() === cards - 1);
  check(`${name} gives the focus back as it closes`, await open.evaluate(node => document.activeElement === node));
  await open.tap();
  await reader.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-chart-words] .cw')?.dataset.view === 'whole');
  check(`${name} opens again on what fitted`, await title.textContent() === `${cards - 1} of ${cards} sound like you`, await title.textContent());
  await page.locator('[data-chart-words] [data-to=advanced]').tap();
  check(`${name} shows the same chart the way astrologers write it`, await page.evaluate(() => {
    const root = document.querySelector('[data-chart-words] .cw');
    return root.dataset.mode === 'advanced' && root.querySelector('[data-to=advanced]').getAttribute('aria-pressed') === 'true';
  }));
  await shot(page, `${engine}-reader${unknown ? '-unknown-time' : ''}-whole-chart`);
  // Escape steps out of a card first and then out of the reader.
  await page.locator('[data-chart-words] .cw-symbol').first().focus();
  await page.keyboard.press('Enter');
  await ready(0);
  await page.keyboard.press('Escape');
  check(`${name} steps back from a card to the whole chart`, await reader.isVisible()
    && await page.evaluate(() => document.querySelector('[data-chart-words] .cw').dataset.view === 'whole'));
  await page.locator('[data-chart-words-close]').tap();
  await page.locator('dialog[data-chart-words]').waitFor({ state: 'hidden' });
  check(`${name} gives the focus back to its button`, await open.evaluate(node => document.activeElement === node));
  check(`${name} stands in the page in plain words again`,
    await page.locator('[data-chart-plain] .cw').evaluate(root => root.dataset.mode === 'simple' && root.dataset.view === 'whole'));
  // A symbol on the page's own chart opens its own card.
  await page.locator('[data-chart-plain] .cw-symbol').nth(2).tap();
  await reader.waitFor();
  await ready(2);
  await page.keyboard.press('Escape');
  await page.locator('[data-chart-words-close]').tap();
  await page.locator('dialog[data-chart-words]').waitFor({ state: 'hidden' });
  check(`${name} goes back to the symbol that opened it`, await page.locator('[data-chart-plain] .cw-symbol').nth(2).evaluate(node => document.activeElement === node));
  // The phone's button speaks of the cards ("Open your reading cards"), so it offers them again with what fitted.
  check(`${name} can be read again, with what fitted`, (await open.textContent()).trim() === `${cards - 1} of ${cards} fit · Read cards again`,
    (await open.textContent()).trim());
  check(`${name} keeps nothing it was told`, await page.evaluate(() =>
    !/sound|chart-words|cw-/iu.test(JSON.stringify({ ...localStorage, ...sessionStorage }))));
}

/**
 * What the chart shows beside a card, read off the page: the sign and the
 * place under the light, where the line leaves the rim, and whether every
 * symbol is there. The light is a round shade with a gap, so the words count
 * as lit when they stand in the gap.
 */
const LIT = () => {
  const root = document.querySelector('[data-chart-words] .cw');
  const wide = root.classList.contains('is-wide');
  const advanced = root.dataset.mode === 'advanced';
  const index = [...root.querySelectorAll('.cw-beads i')].findIndex(node => node.classList.contains('is-here'));
  const says = root.querySelectorAll('.cw-round')[index].querySelector(advanced ? '.cw-solo .cw-ad' : '.cw-solo .cw-sm');
  const [sign, place] = ['b', 'i'].map(tag => says.querySelector(tag)?.textContent.replace(/(?:st|nd|rd|th) house$/u, ''));
  const plate = root.querySelector('.cw-plate').getBoundingClientRect();
  const from = (x, y) => (Math.atan2(y - plate.top - plate.height / 2, x - plate.left - plate.width / 2) * 180 / Math.PI + 270) % 360;
  const angle = node => { const b = node.getBoundingClientRect(); return from(b.left + b.width / 2, b.top + b.height / 2); };
  const within = (degrees, start, span) => (((degrees - start) % 360) + 360) % 360 < span;
  const lamp = getComputedStyle(root.querySelector('.cw-lamp'));
  const turned = new DOMMatrix(lamp.transform === 'none' ? '' : lamp.transform);
  const beam = Math.atan2(turned.b, turned.a) * 180 / Math.PI;
  if (!wide) return { index, wide, level: Math.abs(((beam + 540) % 360) - 180) < 0.1, reading: Math.abs(((angle(root.querySelector('.cw-symbol.is-reading')) + 180) % 360) - 180) < 2 };
  const own = root.dataset.places === 'placidus';
  const lit = (selector, start, span) => [...root.querySelectorAll(selector)].filter(node => within(angle(node), start, span)).map(node => node.textContent).join();
  const [homeFrom, homeSpan] = own ? [beam + parseFloat(lamp.getPropertyValue('--cw-home')), parseFloat(lamp.getPropertyValue('--cw-span'))] : [beam - 15, 30];
  const start = root.querySelectorAll('.cw-wire path')[1].getPointAtLength(0);
  const stage = root.getBoundingClientRect();
  return {
    index, wide, sign, place, signs: lit(`${advanced ? '.cw-name' : '.cw-plain:not(.cw-place)'}:not(.is-near)`, beam - 15, 30),
    places: lit(advanced ? '.cw-number' : '.cw-place:not(.is-near)', homeFrom, homeSpan),
    line: within(from(start.x + stage.left, start.y + stage.top), beam - 15, 30),
    all: [...root.querySelectorAll('.cw-symbol')].every(node => Number(getComputedStyle(node).opacity) > 0.9),
  };
};
const speaksAsOne = state => (state.wide ? state.signs === state.sign && state.places === state.place && state.line && state.all : state.level && state.reading);

/**
 * The same reader on a wide screen: the whole chart stands beside the card,
 * a line joins them, and the chart itself, the arrows and the keys all choose
 * the card. A window made narrow and wide again keeps its place.
 */
async function readBesideTheChart(page, engine) {
  const invite = page.locator('[data-chart-words-invite]');
  const name = `${engine}: wide reader`;
  await page.locator('[data-chart-plain] .cw').waitFor(); // It is fetched with the result and stands in its place a moment later.
  check(`${name} is offered once, between the chart's title and its big three, with no other guide beside it`, await page.evaluate(() => {
    const top = selector => document.querySelector(selector).getBoundingClientRect().top;
    const seen = selector => document.querySelector(selector)?.getClientRects().length ?? 0;
    return seen('[data-chart-words-invite]') === 1 && seen('[data-chart-plain] .cw') === 1 && !seen('.chart-views') && !seen('[data-chart-words-open]') && !seen('[data-first-reading-prompt]')
      && top('.bc-mirror-head') < top('.chart-invite') && top('.chart-invite') < top('.calc__three');
  }));
  check(`${name} is not the only thing a new chart is told: the note about keeping it for Today is there too`,
    await page.getByText('Save your chart to use it with Today', { exact: false }).count() === 1);
  await fits(page, 'Wide chart result');
  await shot(page, `${engine}-wide-invitation`);
  await invite.click();
  const reader = page.locator('dialog[data-chart-words][open]');
  await reader.waitFor();
  const cards = await page.locator('[data-chart-words] .cw-round').count();
  const at = index => page.waitForFunction(i => {
    const row = document.querySelector('[data-chart-words] .cw-rounds');
    const pages = [...row.children];
    return !row.inert && pages.filter(node => !node.inert).length === 1 && !pages[i].inert;
  }, index);
  const card = page.locator('[data-chart-words] .cw-round:not([inert])');
  const stage = () => page.evaluate(() => {
    const root = document.querySelector('[data-chart-words] .cw');
    const box = node => node.getBoundingClientRect();
    const pane = box(root.querySelector('.cw-round:not([inert]) .cw-pane'));
    const wheel = box(root.querySelector('.cw-plate'));
    const symbol = box(root.querySelector('.cw-symbol.is-reading'));
    const steps = [...root.querySelectorAll('.cw-step')].map(box);
    const [, wire] = root.querySelectorAll('.cw-wire path');
    const end = wire.getPointAtLength(wire.getTotalLength());
    const hub = box(root.querySelector('.cw-what'));
    return {
      wide: root.classList.contains('is-wide'), beside: wheel.right < pane.left && Math.abs(end.x - pane.left) < 12 && end.y > pane.top && end.y < pane.bottom,
      whole: [wheel, pane, ...steps].every(b => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight),
      underBar: pane.top >= box(root.querySelector('.cw-seg')).bottom, steps: steps.every(b => b.top > pane.bottom && b.height >= 44),
      onChart: symbol.left > wheel.left && symbol.right < wheel.right, hub: hub.width < wheel.width * 0.32 && hub.left > wheel.left && hub.right < wheel.right,
    };
  });
  const right = state => Object.values(state).every(Boolean);
  await at(0);
  check(`${name} has a card for every symbol`, cards === 11, String(cards));
  for (const [width, height] of [[1280, 800], [920, 620], [1920, 1000]]) {
    await page.setViewportSize({ width, height });
    await at(0);
    await page.waitForFunction(w => Math.abs(document.querySelector('[data-chart-words] .cw').clientWidth - w) < 1, width);
    const state = await stage();
    check(`${name} stands beside the whole chart at ${width} by ${height}`, right(state), JSON.stringify(state));
  }
  await page.setViewportSize({ width: 920, height: 620 });
  for (let index = 0; index < cards; index++) {
    await at(index);
    await card.locator('[data-chart-words-turn]').click();
    const answer = card.locator('.cw-answer');
    await answer.waitFor({ state: 'visible' });
    check(`${name} card ${index + 1} fits the smallest window it opens in`, await answer.evaluate(node => {
      const say = node.querySelector('.cw-say');
      const pane = node.getBoundingClientRect();
      return node.scrollHeight <= node.clientHeight + 1 && say.scrollWidth <= say.clientWidth && node.querySelector('.cw-picture').clientHeight > 90
        && [...node.querySelectorAll('.cw-fit button')].every(button => button.getBoundingClientRect().bottom <= pane.bottom);
    }), await answer.textContent());
    const state = await stage();
    const lit = await page.evaluate(LIT);
    check(`${name} joins card ${index + 1} to its symbol, and lights the sign and the place it speaks of`, right(state) && speaksAsOne(lit), JSON.stringify({ state, lit }));
    if (index < cards - 1) await page.getByRole('button', { name: 'Next card', exact: true }).click();
  }
  const next = page.getByRole('button', { name: 'Next card', exact: true });
  check(`${name} stops at the last card`, await next.isDisabled());
  await page.keyboard.press('ArrowLeft');
  await at(cards - 2);
  await next.focus();
  await page.keyboard.press('Enter');
  await at(cards - 1);
  check(`${name} leaves the focus on the arrow that led to the last card`, await next.evaluate(node => document.activeElement === node));
  await page.keyboard.press('ArrowLeft');
  await at(cards - 2);
  await page.setViewportSize({ width: 1280, height: 800 });
  await shot(page, `${engine}-wide-reader-card`);
  // A symbol on the chart opens its own card, with the reader still open.
  await page.locator('[data-chart-words] .cw-symbol').nth(1).click();
  await at(1);
  check(`${name} opens the card of a symbol chosen on the chart`, await page.locator('[data-chart-words] .cw-symbol').nth(1).evaluate(node => node.classList.contains('is-reading')));
  for (const [width, wide] of [[820, false], [1280, true]]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForFunction(expected => document.querySelector('[data-chart-words] .cw').classList.contains('is-wide') === expected, wide);
    await page.waitForTimeout(600);
    await at(1);
    const lit = await page.evaluate(LIT);
    check(`${name} keeps its card and its light when the window is made ${wide ? 'wide again' : 'narrow'}`, speaksAsOne(lit)
      && await page.evaluate(() => document.querySelector('[data-chart-words]').contains(document.activeElement)), JSON.stringify(lit));
  }
  check(`${name} stands as it stood`, right(await stage()));
  await page.keyboard.press('ArrowLeft');
  await at(0);
  await card.locator('.cw-fit button').first().click();
  await at(1);
  check(`${name} goes on to the next card without an answer and lights what fitted`, await page.locator('[data-chart-words] .cw-symbol').first().evaluate(node => node.classList.contains('is-yes')));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('[data-chart-words] .cw').dataset.view === 'whole');
  check(`${name} puts the chart's own words beside it`, await page.evaluate(() => {
    const root = document.querySelector('[data-chart-words] .cw');
    const [wheel, title, lead, go] = ['.cw-plate', '.cw-head h2', '[data-chart-words-lead]', '[data-chart-words-go]'].map(selector => root.querySelector(selector).getBoundingClientRect());
    return [title, lead, go].every(b => b.left > wheel.right && b.right <= innerWidth) && title.bottom <= lead.top && lead.bottom <= go.top;
  }));
  await shot(page, `${engine}-wide-reader-whole`);
  await page.keyboard.press('Escape');
  await reader.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.matches('[data-chart-words-invite]'), undefined, { timeout: 5_000 }).catch(() => {});
  const left = await invite.evaluate(node => [document.activeElement === node, node.textContent.trim()]);
  check(`${name} gives the focus back to its button, which knows every card was read`,
    left[0] === true && /^(\d+ of \d+ fit · Read cards again|See your recap)$/u.test(left[1]), left.join());
}

/** A chart with house cusps of its own: its places do not end where the signs do, and each card still points at its own. */
async function readOwnCusps(page, engine) {
  await page.locator('[data-chart-words-invite]').click();
  const root = page.locator('[data-chart-words] .cw[data-view="close"]');
  await root.waitFor();
  check(`${engine}: wide reader: the chart has its own cusps`, await root.getAttribute('data-places') === 'placidus');
  for (const mode of ['simple', 'advanced']) {
    await page.locator(`.cw-seg [data-to="${mode}"]`).click();
    await page.keyboard.press('Home');
    const wrong = [];
    for (let index = 0; index < 11; index++) {
      if (index) await page.keyboard.press('ArrowRight');
      await page.waitForFunction(i => [...document.querySelectorAll('[data-chart-words] .cw-beads i')][i].classList.contains('is-here'), index);
      const lit = await page.evaluate(LIT);
      if (!speaksAsOne(lit)) wrong.push(lit);
    }
    check(`${engine}: wide reader: with own cusps every card lights its own sign and place, ${mode}`, wrong.length === 0, JSON.stringify(wrong));
  }
  // The test asks about whichever symbol is chosen on the chart. It neither ends nor gives an answer away.
  const card = page.locator('[data-chart-words] .cw-round:not([inert])');
  const here = index => page.waitForFunction(i => {
    const pages = [...document.querySelectorAll('[data-chart-words] .cw-round')];
    return pages.filter(node => !node.inert).length === 1 && !pages[i].inert;
  }, index);
  await page.keyboard.press('Home');
  for (let index = 0; index < 11; index++) {
    if (index) await page.keyboard.press('ArrowRight');
    await here(index);
    await card.locator('[data-chart-words-turn]').click();
  }
  await page.locator('[data-chart-words-whole]').click();
  // Once every card is read, the reader's own chart is kept first, then its card, and the test stays on offer.
  const testYourself = page.locator('[data-chart-words-also]');
  check(`${engine}: wide reader: once every card is read, the recap offers keeping the chart, its card and the test`,
    (await page.locator('[data-chart-words-go]').textContent())?.trim() === 'Save on this device'
    && (await page.locator('[data-chart-words-more]').textContent())?.trim() === 'Preview my card'
    && (await testYourself.textContent())?.trim() === 'Test yourself');
  check(`${engine}: wide reader: read without answers, the recap quotes what the chart says`, await page.evaluate(() =>
    document.querySelector('[data-chart-words-lead] .cw-k')?.textContent === 'One thing your chart says'));
  await testYourself.click();
  await here(0);
  await page.locator('[data-chart-words] .cw-symbol').nth(6).click();
  await here(6);
  check(`${engine}: wide reader: a symbol chosen during the test is asked about, not told`, await page.evaluate(() => {
    const root = document.querySelector('[data-chart-words] .cw');
    return root.dataset.test === 'on' && root.dataset.view === 'close' && !root.querySelector('.cw-round.is-front');
  }));
  // Narrowed meanwhile, the page has another button for the same reader: the focus goes there.
  await page.setViewportSize({ width: 820, height: 900 });
  await page.keyboard.press('Escape');
  await page.locator('[data-chart-words] .cw[data-view="whole"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('dialog[data-chart-words]').waitFor({ state: 'hidden' });
  // The dialog says that it has closed a moment after it is gone.
  check(`${engine}: wide reader: closed in a narrower window, the focus goes to the way in that is there`,
    await page.waitForFunction(() => document.activeElement?.matches('[data-chart-words-open]'), undefined, { timeout: 5_000 }).then(() => true, () => false));
}

async function earlyTyping(page, baseURL, engine) {
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  await page.route('**/_astro/ChartCalculator.*.js', async route => {
    await ready;
    await route.continue();
  });
  await page.goto(`${baseURL}/birth-chart/`, { waitUntil: 'domcontentloaded' });
  check(`${engine}: startup test holds the calculator before hydration`, await page.locator('.calc__form').evaluate(form => form.closest('astro-island').hasAttribute('ssr')));
  await page.locator('#birth-date').fill('1990-01-01');
  await page.locator('#birth-time').fill('12:30');
  await page.getByRole('checkbox', { name: "I don't know it", exact: true }).check();
  await page.locator('#place').fill('Coyo');
  await page.locator('.calc__options summary').click();
  await page.locator('#house-system').selectOption('placidus');
  release();
  await page.waitForFunction(() => !document.querySelector('.calc__form')?.closest('astro-island')?.hasAttribute('ssr'));
  check(`${engine}: startup retains an early birth date`, await page.locator('#birth-date').inputValue() === '1990-01-01');
  check(`${engine}: startup retains an early birth time`, await page.locator('#birth-time').inputValue() === '12:30');
  check(`${engine}: startup retains an early unknown-time choice`, await page.getByRole('checkbox', { name: "I don't know it", exact: true }).isChecked());
  check(`${engine}: startup retains an early city query`, await page.locator('#place').inputValue() === 'Coyo');
  check(`${engine}: startup retains the chosen house system`, await page.locator('#house-system').inputValue() === 'placidus');
  await page.locator('#place-opt-0').waitFor({ state: 'visible' });
  await shot(page, `${engine}-early-typing`);
}

async function guide(page, engine) {
  const launcher = page.locator('[data-guide-launcher]');
  await launcher.waitFor({ state: 'visible' });
  await launcher.tap();
  const panel = page.locator('.zassistant__panel');
  await panel.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const p = document.querySelector('.zassistant__panel');
    return p && getComputedStyle(p).transform === 'none';
  });
  const box = await panel.boundingBox();
  // Phones get Guide as a full-screen sheet (owner-chosen 2026-11-05).
  check(`${engine}: Guide is a full-screen sheet on a phone`, box.x === 0 && box.y === 0
    && box.width === 390 && Math.abs(box.height - 844) <= 2, JSON.stringify(box));
  check(`${engine}: touch opening does not focus the composer`, await panel.evaluate(p =>
    document.activeElement === p && !document.activeElement.matches('input,textarea')));
  await shot(page, `${engine}-guide-sheet`);
  await page.locator('.zassistant__input').fill('What is my rising sign?');
  // Approximate the space a soft keyboard leaves; this is not an OS keyboard.
  await page.setViewportSize({ width: 390, height: 480 });
  await page.waitForFunction(() => {
    const root = document.querySelector('.zassistant');
    return root && Math.abs(root.getBoundingClientRect().height - 480) < 2;
  });
  const hide = page.getByRole('button', { name: 'Close Guide', exact: true });
  const hideBox = await hide.boundingBox();
  check(`${engine}: Guide Hide stays reachable in a shorter viewport`, hideBox.y >= 0 && hideBox.y + hideBox.height <= 480, JSON.stringify(hideBox));
  await fits(page, 'Guide with reduced viewport height');
  await shot(page, `${engine}-guide-short-viewport`);
  await hide.tap();
  await page.locator('.zassistant').waitFor({ state: 'hidden' });
  check(`${engine}: Guide dismissal restores launcher focus`, await launcher.evaluate(l => document.activeElement === l));
  await page.setViewportSize({ width: 390, height: 844 });
  await launcher.tap();
  await panel.waitFor({ state: 'visible' });
  check(`${engine}: unsent question survives hiding Guide`, await page.locator('.zassistant__input').inputValue() === 'What is my rising sign?');
  await page.getByRole('button', { name: 'Close Guide', exact: true }).tap();
}

try { await withPreview({ port: 8784 }, async baseURL => {
  for (const engine of engines) {
    assert.ok(['chromium', 'webkit'].includes(engine), `Unsupported engine ${engine}`);
    // No withFullLevel() here: this is the new visitor's journey, so it stays at
    // Beginner with the first visit question, as a reader first sees it.
    const browser = engine === 'webkit' ? await webkit.launch({ headless: true })
      : await chromium.launch({ executablePath: await findChromium(), headless: true, args: STABLE_CHROMIUM_ARGS });
    const journey = async (name, task, device = mobile) => {
      if (only && !only.includes(name)) return;
      const context = await browser.newContext(device);
      const page = await context.newPage();
      page.setDefaultTimeout(20_000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await task(page, context);
        check(`${engine}/${name}: no browser exceptions`, errors.length === 0, errors.join('; '));
        results.push({ engine, browserVersion: browser.version(), journey: name, passed: true });
        console.log(`PASS ${engine}: ${name}`);
      } catch (error) {
        results.push({ engine, journey: name, passed: false, error: error.message });
        await shot(page, `${engine}-${name}-failure`);
        throw error;
      } finally { await context.close(); }
    };
    try {
      await journey('startup-input', page => earlyTyping(page, baseURL, engine));
      await journey('wide-reader', async page => {
        await page.goto(new URL('/birth-chart/', baseURL).href);
        await compute(page);
        await readBesideTheChart(page, engine);
      }, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' });
      await journey('wide-reader-own-cusps', async page => {
        await page.goto(new URL('/birth-chart/', baseURL).href);
        await compute(page, { placidus: true });
        await readOwnCusps(page, engine);
      }, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' });
      await journey('tablet-reading', async page => {
        // The embedded browser can be resized without a navigation. A fresh
        // tab has a sign picker and an unsaved chart carries into both tabs.
        await page.setViewportSize({ width: 919, height: 890 });
        await page.goto(new URL('/today/', baseURL).href);
        await page.locator('[data-today-state="empty"]').waitFor();
        // The signs stand right under the day's Moon (src/components/TodayMoon.astro).
        await page.evaluate(() => document.getElementById('signs').scrollIntoView({ behavior: 'instant' }));
        const signsFit = () => [...document.querySelectorAll('.today-sign')].at(-1).getBoundingClientRect().bottom
          <= document.querySelector('.mobile-dock').getBoundingClientRect().top;
        check('The last sign fits above the dock on a tablet, under the Moon',
          await page.waitForFunction(signsFit, undefined, { timeout: 5_000 }).then(() => true, () => false));
        await page.goto(new URL('/birth-chart/', baseURL).href);
        await calculate(page);
        await page.setViewportSize({ width: 920, height: 890 });
        await page.locator('.chart-glance').waitFor({ state: 'hidden' });
        await page.setViewportSize({ width: 765, height: 890 });
        await page.locator('.chart-glance').waitFor();
        // The page's own chart fills its place at any size, also one that changed while another level had taken the chart away.
        const filled = () => page.waitForFunction(() => {
          const place = document.querySelector('[data-chart-plain]').getBoundingClientRect();
          const plate = document.querySelector('[data-chart-plain] .cw-plate')?.getBoundingClientRect();
          return plate && Math.abs(plate.left + plate.right - place.left - place.right) < 2 && plate.width > place.width * 0.9 && plate.width < place.width * 1.1;
        }, undefined, { timeout: 5_000 }).then(() => true, () => false);
        const level = to => page.evaluate(name => {
          document.documentElement.setAttribute('data-level', name);
          window.dispatchEvent(new Event('zodiacs:level'));
        }, to);
        check('The chart in the page fills its place', await filled());
        await level('intermediate');
        await page.locator('[data-chart-plain]').waitFor({ state: 'detached' });
        await page.setViewportSize({ width: 390, height: 890 });
        await level('beginner');
        check('It fits again when the level comes back at another size', await filled());
        await page.setViewportSize({ width: 765, height: 890 });
        check('It follows the window', await filled());
        await page.locator('.mobile-dock a[href="/today/"]').click();
        await page.locator('.focus-note').waitFor();
        const question = await page.locator('.focus-note').innerText();
        await page.locator('.moon-days [aria-selected="true"] + [role="tab"]').click();
        check('Tablet Today turns its reading with the one row of days',
          await page.waitForFunction((before) => document.querySelector('.focus-note').innerText !== before, question, { timeout: 5_000 }).then(() => true, () => false));
        await fits(page, 'Tablet Today');
        await page.locator('.mobile-dock a[href="/horoscopes/"]').click();
        // The chart from the last page names the sign the dial opens on.
        await page.locator('.horo-dial[data-note="own"]').waitFor();
        const sign = page.locator('.horo-dial__sign:visible');
        check('Tablet horoscopes open on the chart\'s own Sun sign', await sign.getAttribute('data-sign') === 'cancer');
        const art = page.locator('.horo-dial__wall picture:visible img');
        await art.evaluate(img => img.decode());
        check('Tablet horoscope uses the full painting', /\/cancer-(960|1200)\./.test(await art.evaluate(img => img.currentSrc)));
        await page.setViewportSize({ width: 919, height: 890 });
        check('The dial keeps its sign as the tablet turns', await sign.getAttribute('data-sign') === 'cancer');
        check('Tablet picker retains all twelve signs', await page.locator('.horo-picker a:visible').count() === 12);
        await fits(page, 'Tablet horoscopes');
        await page.setViewportSize({ width: 920, height: 890 });
        await page.locator('.horo-grid').waitFor();
        check('The dial keeps its sign as the window widens', await sign.getAttribute('data-sign') === 'cancer');
      });
      await journey('quick-horoscope', async page => {
        await page.goto(baseURL);
        await page.getByRole('link', { name: 'Horoscope for your sign', exact: true }).click();
        // The dial shows one sign at a time; the twelve named links under it go straight to any.
        await page.locator('main a[href="/horoscopes/cancer/"]:visible').first().click();
        await page.getByRole('heading', { level: 1 }).waitFor();
        check(`${engine}: sign reading requires no chart`, /Cancer/.test(await page.locator('h1').textContent()));
        await fits(page, 'Sign reading');
        await shot(page, `${engine}-daily-horoscope`);
        await page.goBack();
        check(`${engine}: Back returns to sign chooser`, new URL(page.url()).pathname === '/horoscopes/');
        await page.locator('[data-guide-launcher]').waitFor({ state: 'visible' });
        // Beside the links at any scroll, and off the sentence as the page opens.
        const clear = () => page.evaluate(() => {
          const round = document.querySelector('[data-guide-launcher]').getBoundingClientRect();
          const reading = document.querySelector('.horo-dial__sign[data-on]');
          const words = document.createRange();
          words.selectNodeContents(reading.querySelector('.horo-dial__line'));
          return [...reading.querySelectorAll('a')].every(link => link.getBoundingClientRect().right <= round.left + 1)
            && [...words.getClientRects()].every(box => box.right <= round.left || box.bottom <= round.top || box.top >= round.bottom);
        });
        check(`${engine}: the round Guide button covers none of the dial's links`, await clear());
        const before = page.viewportSize();
        await page.setViewportSize({ width: 320, height: 568 });
        await page.evaluate(() => { scrollTo(0, 0); return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))); });
        check(`${engine}: nor on the smallest phone, where it stands beside the sentence`, await clear());
        await page.setViewportSize(before);
        await guide(page, engine);
      });

      let savedState;
      await journey('known-time-first-chart', async (page, context) => {
        await page.goto(baseURL);
        // The hero and the closing panel both offer it; the hero comes first.
        const chartLink = page.getByRole('link', { name: 'Get your free birth chart', exact: true }).first();
        check(`${engine}: the chart link has a visible decorative arrow`,
          await chartLink.locator('.orb[aria-hidden="true"] svg').isVisible());
        await chartLink.click();
        await calculate(page);
        await readInPlainWords(page, engine, { cards: 11 });
        await fits(page, 'After the reader');
        await page.locator('.chart-glance__save [data-chart-reveal-save]').tap();
        await page.locator('[data-your-page-ready]').waitFor();
        check(`${engine}: save confirmation explains device storage`, (await page.locator('[data-your-page-ready]').textContent()).includes('on this device'));
        const daily = page.locator('.chart-glance__save [data-saved-today]');
        await page.waitForFunction(() => document.activeElement?.matches('[data-saved-today]'));
        check(`${engine}: daily reading follows save above the dock`, await daily.evaluate(el => {
          const box = el.getBoundingClientRect();
          const dock = document.querySelector('.mobile-dock')?.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= (dock?.height ? dock.top : innerHeight);
        }));
        await page.locator('[data-chart-more] summary').click();
        await page.locator('[data-share-options]').tap();
        const warning = page.locator('dialog[open] [data-positions-share-note]');
        await warning.waitFor();
        check(`${engine}: Copy follows its full disclosure`, await warning.evaluate(note => {
          const button = note.parentElement.querySelector('[data-positions-link]');
          return Boolean(note.id && button?.getAttribute('aria-describedby') === note.id
            && note.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING);
        }));
        await page.locator('.calc-share-dialog__close').tap();
        await page.waitForFunction(() => document.activeElement?.matches('[data-share-options]'));
        await daily.click();
        await page.locator('.today-reading--resolved').waitFor();
        await fits(page, 'Personal Today');
        savedState = await context.storageState();
        await shot(page, `${engine}-personal-today`);
      });

      await journey('unknown-time-chart', async page => {
        await page.goto(`${baseURL}/birth-chart/`);
        await calculate(page, { unknown: true });
        const result = await page.locator('.calc__result').textContent();
        check(`${engine}: unknown time omits houses and rising`, /no houses|houses.*(?:omitted|hidden|unknown)|without.*houses/i.test(result), result.slice(0, 600));
        // The Moon changed sign that day, so it has no card, and neither has Rising.
        await readInPlainWords(page, engine, { cards: 9, unknown: true });
        await page.locator('.chart-glance__save [data-chart-reveal-save]').click();
        await page.locator('[data-your-page-ready]').waitFor();
        await page.locator('.chart-glance__save [data-saved-today]').click();
        await page.locator('.today-reading--resolved').waitFor();
        await fits(page, 'Unknown-time Today');
        await shot(page, `${engine}-unknown-time-today`);
      });

      await journey('returning-next-day', async (page, context) => {
        // Restore persisted storage into a new context after the first closes.
        await restore(context, savedState.origins);
        await page.clock.install({ time: new Date(`${daily.date}T12:00:00Z`) });
        await page.goto(baseURL);
        const card = page.locator('.wb-chart');
        await card.waitFor({ state: 'visible' });
        await card.locator('a[href="/today/"]').click();
        await page.locator('.today-reading--resolved').waitFor();
        const identity = await page.locator('.today-reading__chart-name').textContent();
        await page.goBack();
        await card.waitFor({ state: 'visible' });
        await page.clock.setSystemTime(new Date(`${daily.date}T12:00:00Z`).getTime() + 86400_000);
        await page.reload();
        await card.waitFor({ state: 'visible' });
        await card.locator('a[href="/today/"]').click();
        await page.locator('.today-reading--resolved').waitFor();
        check(`${engine}: next-day visit preserves personal identity`, await page.locator('.today-reading__chart-name').textContent() === identity);
        check(`${engine}: unchanged static edition retains its actual date`, await page.locator(`[data-daily-date="${daily.date}"]`).count() === 1);
        await fits(page, 'Returning Today');
        await shot(page, `${engine}-returning-next-day`);
      });

      await journey('friend-chart-identity', async (page, context) => {
        await restore(context, savedState.origins);
        await page.goto(`${baseURL}/profile/`);
        await page.locator('#saved-charts a').filter({ hasText: "Add someone's chart" }).click();
        check(`${engine}: saved-chart Add someone reaches the correct flow`, new URL(page.url()).pathname === '/birth-chart/someone-else/');
        await page.waitForFunction(() => !document.querySelector('#other-chart-name')?.closest('astro-island')?.hasAttribute('ssr'));
        await page.locator('#other-chart-name').fill('Simulated friend');
        await page.locator('#other-birth-date').fill('1990-01-01');
        await page.locator('#other-birth-time').fill('08:30');
        await page.locator('#other-birth-place').fill('Coyo');
        await page.locator('#other-birth-place-opt-0').waitFor({ state: 'visible' });
        await page.locator('#other-birth-place-opt-0').click();
        await page.locator('.other-chart__permission input').check();
        await page.locator('[data-entry-mode="details"] button[type="submit"]').click();
        await page.locator('.calc__result').waitFor();
        // Returning visitors already completed the beginner tour.
        if (await page.locator('[data-first-reading-dismiss]').isVisible()) {
          await page.locator('[data-first-reading-dismiss]').click();
        }
        await page.locator('[data-save-chart]').click();
        await page.locator('[data-save-prompt]').waitFor();
        await page.locator('#chart-save-name').fill('Simulated friend');
        await page.locator('[data-save-prompt] button[type="submit"]').click();
        await page.locator('[data-primary-action="saved_charts"]').waitFor();
        await page.goto(baseURL);
        await page.locator('.wb-chart .chip').first().waitFor({ state: 'visible' });
        check(`${engine}: saving a friend does not replace the owner`, !(await page.locator('.wb-chart h2').textContent()).includes('Simulated friend'));
        await shot(page, `${engine}-saved-friend-home`);
        // Mixed-chart fixtures make the friend's edit newer to isolate
        // identity precedence independently of the calculator save flow.
        await runPersonalChartHandoff({ browser, baseURL,
          check: (name, ok, detail) => check(`${engine}: ${name}`, ok, detail), outDir: out ? `${out}/${engine}-friend` : undefined });
      });

      await journey('learn-practice', () => runLearningPracticeChecks({ browser, baseURL,
        check: (name, ok, detail) => check(`${engine}: ${name}`, ok, detail), outDir: out ? `${out}/${engine}-practice` : undefined }));

      await journey('chart-arrival', () => runChartArrivalChecks({ browser, baseURL,
        check: (name, ok, detail) => check(`${engine}: ${name}`, ok, detail), outDir: out ? `${out}/${engine}-arrival` : undefined }));
    } finally { await browser.close(); }
  }
}); } finally {
if (out) await writeFile(`${out}/results.json`, JSON.stringify({
  kind: 'simulated-consumer-journeys', viewport: mobile.viewport,
  capturedAt: new Date().toISOString(),
  limitations: ['No human participants', 'No physical phone keyboard or browser chrome', 'No retention measurement', 'Static next-day edition is deliberately unchanged', 'No Guide response-quality evaluation'],
  results, checks,
}, null, 2) + '\n');
}
console.log(`${results.length} journeys and ${checks.length} checks passed.`);

/**
 * A chart that nobody typed on this page: what a reader sees from the first
 * frame when a link opens a chart they saved, or one that another tool hands
 * over; what the page says when that chart is not there, in time or late;
 * whose chart it stays when its birthplace is still to be added; and the old
 * link that does hold the birth details. Synthetic charts only.
 */
import { mkdir } from 'node:fs/promises';
import { savedChartId, seedCharts } from './learning-practice-checks.mjs';

const FROM_THE_LINK = 'The birth details came in the link itself';
const NOT_HERE = 'We can’t open that saved chart here.';
const missingChart = '#profileChartId=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
// The whole page used to be replaced, at 0.9. Room only for a late font to nudge a line.
const STILL = 0.01;
// The first saved chart's own details, as an old link and another tool write them.
const details = `1.${Buffer.from(JSON.stringify({ d: '1999-08-11', t: '12:00', z: 'Etc/UTC', la: 51.5, lo: 0, p: 'Synthetic place' })).toString('base64url')}`;
const oldLink = `#c=${details}`;
const handoffKey = 'abcdef0123456789abcdef0123456789';
const friendId = 'b7a0c1de-52f4-4c0b-9d53-0c2f6f0f7a11';

/** Another tool left a chart in this tab, and one of the saved charts is a friend's with no birthplace yet. */
const keepMore = ([key, chart, friend]) => {
  if (location.origin === 'null') return;
  sessionStorage.setItem(`zodiacs.handoff.${key}`, JSON.stringify({ k: 'chart', c: chart }));
  const profile = JSON.parse(localStorage.getItem('zodiacs.profile.v1'));
  if (profile.charts.some(({ id }) => id === friend)) return;
  profile.charts.push({ ...profile.charts[0], id: friend, name: 'Synthetic friend', relationship: 'other', birth: { ...profile.charts[0].birth, place: null } });
  localStorage.setItem('zodiacs.profile.v1', JSON.stringify(profile));
};

/** Every frame before the chart: whether its place was held, what else was on screen, and how far the page moved. */
const record = () => {
  if (location.origin === 'null') return;
  const arrival = window.__arrival = { held: false, before: [], moved: 0, what: [] };
  const shown = (selector) => [...document.querySelectorAll(selector)].some((node) => node.getClientRects().length > 0);
  const frame = () => {
    if (document.querySelector('.calc__result')) return;
    if (shown('.chart-opening')) arrival.held = true;
    for (const [name, selector] of [['the form', '.calc__form'], ['the sample', '.bc-aside'], ['the sections below', '.bc-hero ~ *']]) {
      if (!arrival.before.includes(name) && shown(selector)) arrival.before.push(name);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // Chromium measures this, WebKit does not. Nothing is tapped on this page, so every shift counts.
  if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      arrival.moved += entry.value;
      arrival.what.push(...entry.sources.map(({ node, previousRect: from, currentRect: to }) => (
        `${Math.round(entry.startTime)} ms: ${node?.nodeName} ${node?.className ?? node?.textContent} from ${from.x},${from.y} ${from.width}x${from.height} to ${to.x},${to.y} ${to.width}x${to.height}`)));
    }
  }).observe({ type: 'layout-shift', buffered: true });
};

/** The page gave the place up before the calculator could answer, so the form is on screen first. */
const giveUpEarly = () => document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.removeAttribute('data-chart-opening');
  window.__formTop = document.querySelector('.calc__form')?.getBoundingClientRect().top;
});

export async function runChartArrivalChecks({ browser, baseURL, check, outDir }) {
  if (outDir) await mkdir(outDir, { recursive: true });
  // Both kinds of motion, each on a phone and on a wide screen.
  for (const [width, height, reducedMotion] of [[320, 568, 'reduce'], [390, 844, 'no-preference'], [1024, 768, 'reduce'], [1440, 900, 'no-preference']]) {
    const phone = width < 920;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion });
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
    try {
      await seedCharts(context);
      await context.addInitScript(record);
      /** Follows a link in a page of its own, as from another page: a new fragment alone does not open anything. */
      const follow = async (hash, first) => {
        const page = await context.newPage();
        if (first) await page.addInitScript(first);
        await page.goto(`${baseURL}/birth-chart/${hash}`, { waitUntil: 'domcontentloaded' });
        return page;
      };
      const chartOpens = async (page) => {
        await page.locator('.calc__result').waitFor({ timeout: 45_000 });
        // The page goes to the result one frame after it is drawn.
        await page.waitForFunction(() => Math.abs(document.querySelector('.calc__result').getBoundingClientRect().top) < innerHeight / 2, undefined, { timeout: 10_000 });
        return page.evaluate(() => window.__arrival);
      };
      const arrivesInPlace = (name, arrival) => {
        check(`${name}: its place is held, with no blank form or sample first`, arrival.held && arrival.before.length === 0, JSON.stringify(arrival));
        check(`${name}: nothing on the page jumps`, arrival.moved < STILL, JSON.stringify(arrival));
      };

      const saved = await follow(`#profileChartId=${savedChartId}`);
      arrivesInPlace(`saved chart ${width}`, await chartOpens(saved));
      check(`saved chart ${width}: no line says that its birth details came in the link`, await saved.getByText(FROM_THE_LINK).count() === 0);
      if (outDir) await saved.screenshot({ path: `${outDir}/saved-${width}.png`, animations: 'disabled' });
      await saved.close();

      const missing = await follow(missingChart);
      const line = missing.getByRole('alert').filter({ hasText: NOT_HERE });
      const said = await line.waitFor({ timeout: 20_000 }).then(() => true, () => false);
      const date = missing.locator('#birth-date');
      check(`missing chart ${width}: the page says so on screen, above the form`, said && await line.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= innerHeight && box.bottom <= document.querySelector('.calc__form').getBoundingClientRect().top;
      }));
      check(`missing chart ${width}: nothing on the page jumps`, (await missing.evaluate(() => window.__arrival.moved)) < STILL);
      await date.fill('1999-08-11');
      check(`missing chart ${width}: the form is there to fill in`, await date.isVisible() && await date.inputValue() === '1999-08-11'
        && await missing.locator('.calc__submit').isVisible());
      if (outDir) await missing.screenshot({ path: `${outDir}/missing-${width}.png`, animations: 'disabled' });
      await missing.close();

      if (width === 390) {
        const late = await follow(missingChart, giveUpEarly);
        const lateLine = late.getByRole('alert').filter({ hasText: NOT_HERE });
        const saidLate = await lateLine.waitFor({ timeout: 20_000 }).then(() => true, () => false);
        const [from, to] = await late.evaluate(() => [window.__formTop, document.querySelector('.calc__form').getBoundingClientRect().top]);
        // The line is over 100 px tall here. A late font may still nudge the form.
        check('missing chart, answered late: the page says so, and the form on screen stays where it is', saidLate && Math.abs(to - from) < 20, JSON.stringify({ saidLate, from, to }));
        await late.close();

        // Another tool's link holds only a key to this tab, so the reader's own steps lead here.
        const page = await context.newPage();
        await page.goto(`${baseURL}/big-three/`, { waitUntil: 'domcontentloaded' });
        await page.locator('astro-island[component-url*="BigThree"]:not([ssr])').waitFor({ state: 'attached' });
        await page.locator('#bt-date').fill('1999-08-11');
        await page.locator('#bt-time').fill('12:00');
        await page.locator('#bt-place').fill('Coyo');
        await page.locator('#bt-place-opt-0').click();
        await page.locator('[data-big-three-submit]').click();
        await page.locator('[data-big-three-full]').click();
        await page.waitForURL((url) => url.pathname === '/birth-chart/');
        arrivesInPlace('chart from big three', await chartOpens(page));
        check('chart from big three: no line says that its birth details came in the link', await page.getByText(FROM_THE_LINK).count() === 0);
        await page.close();

        await context.addInitScript(keepMore, [handoffKey, details, friendId]);
        const named = await follow(`#h=${handoffKey}`);
        await chartOpens(named);
        const whose = named.locator('[data-chart-person]').filter({ hasText: 'Synthetic practice chart' });
        check('another tool’s chart, saved here under a name: the page says whose it is', await whose.waitFor({ timeout: 10_000 }).then(() => true, () => false));
        // That line used to come a moment after the chart, and pushed it down.
        await named.waitForTimeout(300);
        arrivesInPlace('another tool’s chart, saved here under a name', await named.evaluate(() => window.__arrival));
        await named.close();

        const friend = await follow(`#profileChartId=${friendId}`);
        const place = friend.locator('#place');
        const asksForThePlace = await friend.waitForFunction(() => document.activeElement?.id === 'place', undefined, { timeout: 20_000 }).then(() => true, () => false);
        check('friend’s chart with no birthplace: its date and time are filled in, and the place is asked for', asksForThePlace && await place.isVisible()
          && await friend.locator('#birth-date').inputValue() === '1999-08-11' && await friend.locator('#birth-time').inputValue() === '12:00');
        await place.fill('Coyo');
        await friend.locator('#place-opt-0').click();
        await friend.locator('.calc__submit').click();
        await friend.locator('.calc__result').waitFor({ timeout: 45_000 });
        check('friend’s chart with no birthplace: once the place is added it is still the friend’s',
          await friend.locator('[data-chart-subject]').filter({ hasText: 'You’re reading Synthetic friend’s chart.' }).isVisible());
        await friend.close();
      }
      if (width === 390 || width === 1440) {
        const old = await follow(oldLink);
        await chartOpens(old);
        check(`old shared link ${width}: the line stays where it is true`, await old.getByText(FROM_THE_LINK).count() === 1 && await old.getByText(FROM_THE_LINK).isVisible());
        await old.close();
      }
      check(`charts that arrive ${width}: no browser errors`, errors.length === 0, JSON.stringify(errors));
    } finally { await context.close(); }
  }
}

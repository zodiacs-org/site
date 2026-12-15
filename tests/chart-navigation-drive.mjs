import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

// Built-site regression. All input is synthetic. Never run this on a real visitor profile.
const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });
const pictures = process.env.OUT_DIR;
if (pictures) await mkdir(pictures, { recursive: true });

async function drive(base, width, height, reducedMotion) {
  const origin = new URL(base).origin;
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname));
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion, serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(22000);
  const errors = [];
  let privateRequest = false;
  // Chromium reports every page fade that its destination opts out of, with
  // or without a chart. It says nothing about this journey.
  page.on('pageerror', error => {
    if (!/ViewTransition opt-in disabled/.test(error.message)) errors.push(error.name + ': ' + error.message);
  });
  await context.route('**/*', route => {
    const request = route.request();
    if (request.url().includes('1990-01-01') || request.postData()?.includes('1990-01-01')) privateRequest = true;
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    window.shiftTotal = 0;
    window.moved = [];
    new PerformanceObserver(entries => {
      for (const entry of entries.getEntries()) if (!entry.hadRecentInput) {
        window.shiftTotal += entry.value;
        window.moved.push(entry.sources.map(s => s.node?.tagName + '.' + String(s.node?.className).slice(0,40)));
      }
    }).observe({type:'layout-shift', buffered:true});
  });
  const check = async (name, saved = false) => {
    await page.waitForTimeout(400);
    const state = await page.evaluate(() => ({
      clearAddress: location.hash === '' && location.search === '',
      saved: !!localStorage.getItem('zodiacs.profile.v1'),
      clean: !Object.keys(sessionStorage).some(k => k.startsWith('zodiacs.visit-chart.')),
      fits: document.documentElement.scrollWidth <= innerWidth,
      shift: window.shiftTotal, moved: window.moved,
    }));
    assert.ok(state.clearAddress && state.clean && state.fits, name + ' navigation, transfer and width');
    assert.equal(state.saved, saved, name + ' persistence');
    if (pictures) await page.screenshot({ path: resolve(pictures, width + '-' + name + '.png') });
    console.log(width, name, 'CLS', state.shift, state.moved);
  };
  // With encrypted account sync on, as in production, a visitor with nothing
  // saved keeps the Sun sign reading: no profile is opened for them.
  const noChart = '[data-today-state="empty"], [data-today-state="sun-sign"]';
  const dock = async section => {
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    const link = page.locator('[data-mobile-dock] a[href="/' + section + '/"]');
    await link.click();
    await page.waitForURL(base + '/' + section + '/', {waitUntil:'domcontentloaded'});
  };
  const wheel = async () => {
    await page.locator('.wheel--interactive').first().waitFor({state:'attached'});
    assert.equal(await page.inputValue('#birth-date'), '1990-01-01');
    // The site must bring the reopened result into view without the test scrolling it.
    await page.waitForFunction(() => {
      const rect = document.querySelector('.calc__result')?.getBoundingClientRect();
      return rect && rect.top < innerHeight - 80 && rect.bottom > 80;
    });
  };
  const visit = async () => {
    await page.goto(base + '/birth-chart/', {waitUntil:'domcontentloaded'});
    await page.locator('.calc').first().waitFor({state:'visible'});
    await page.waitForFunction(() => !document.querySelector('astro-island:has(.calc)')?.hasAttribute('ssr'));
  };
  const calculate = async timed => {
    await visit();
    await page.fill('#birth-date', '1990-01-01');
    if (timed) await page.fill('#birth-time', '12:30');
    else await page.locator('.field__time-switch').first().check();
    await page.fill('#place', 'London');
    await page.click('#place-opt-0');
    await page.click('.calc__submit');
    await wheel();
  };
  try {
    await calculate(true);
    await check('computed');
    const newTab = await context.newPage();
    await newTab.goto(base + '/today/');
    await newTab.locator(noChart).waitFor({state:'attached'});
    await newTab.close();
    await dock('today');
    await page.locator('[data-today-state="chart"] [data-visit-open]').waitFor();
    await check('today');
    await dock('birth-chart');
    await wheel();
    assert.equal(await page.inputValue('#birth-time'), '12:30');
    await check('chart');
    // A second tap can leave Today before its account check has answered.
    for (const wait of [0, 150, 400]) {
      await dock('today');
      await page.waitForTimeout(wait);
      await dock('birth-chart');
      await wheel();
      assert.equal(await page.inputValue('#birth-time'), '12:30', 'quick tap after ' + wait + 'ms');
    }
    await check('quick-taps');
    await dock('profile');
    await page.locator('[data-profile-identity] [data-visit-open]').waitFor();
    await page.locator('.pfd__today').waitFor();
    assert.equal(await page.locator('.pfd__year').count(), 0);
    assert.equal(await page.locator('[data-card-share-toggle]').count(), 0);
    await check('me');
    await page.locator('[data-nav] a[href="/"]').first().click();
    await page.waitForURL(base + '/');
    await page.locator('.wb-chart [data-visit-open]').waitFor();
    assert.equal(await page.locator('.hero__ctas a:visible').count(), 2);
    await check('home');
    // Exercise an ordinary same-tab link beyond the four dock items. A
    // synthetic link keeps this independent of editorial homepage ordering.
    await page.evaluate(() => {
      const anchor = document.createElement('a');
      anchor.href = '/horoscopes/capricorn/';
      anchor.textContent = 'Capricorn';
      document.body.append(anchor);
      anchor.click();
    });
    await page.waitForURL(base + '/horoscopes/capricorn/');
    await page.locator('.dfy').scrollIntoViewIfNeeded();
    await page.locator('.dfy:not(.dfy--placeholder)').waitFor({state:'visible'});
    await check('horoscope');
    await page.locator('.dfy__more').click();
    await page.waitForURL(base + '/transits/');
    await page.waitForFunction(() => [...document.querySelectorAll('select')].some(el => el.value === 'visit'));
    await check('transits');
    await dock('today');
    await page.locator('[data-today-state="chart"] [data-today-chart-source] button').click();
    await page.locator(noChart).waitFor({state:'attached'});
    await dock('birth-chart');
    await page.locator('.calc').first().waitFor();
    await check('clear');
    assert.equal(await page.inputValue('#birth-date'), '');
    assert.equal(await page.locator('.wheel--interactive').count(), 0);
    await calculate(false);
    await dock('today');
    await page.locator('[data-today-state="chart"] [data-visit-open]').waitFor();
    await dock('birth-chart');
    await wheel();
    assert.ok(await page.locator('.field__time-switch').first().isChecked());
    await check('untimed');
    await page.locator('[data-save-chart]').first().click();
    await page.locator('[data-your-page-ready]').waitFor({state:'attached'});
    await page.goto(base + '/today/', {waitUntil:'domcontentloaded'});
    await page.locator('[data-today-state="chart"]').waitFor({state:'attached'});
    assert.equal(await page.locator('[data-visit-open]').count(), 0);
    await check('saved-today', true);
    const reopened = await context.newPage();
    await reopened.goto(base + '/today/');
    await reopened.locator('[data-today-state="chart"]').waitFor({state:'attached'});
    await reopened.close();
    await dock('birth-chart');
    await wheel();
    await check('saved-chart', true);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('zodiacs.profile.v1')).charts.length), 1);
    assert.ok(!privateRequest);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

try {
  await withPreview({port:4396}, async base => {
    await drive(base, 390, 844, 'no-preference');
    await drive(base, 360, 640, 'reduce');
  });
} finally { await browser.close(); }

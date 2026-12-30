import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

// Built-site regression. All input is synthetic. Never run this on a real visitor profile.
const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });
// A beginner's phone opens the plain wheel first. The full wheel can
// remain unmounted until it is requested. Neither can be the sample.
const resultWheel = '.calc__result .chart-plain .cw-symbol, .calc__result .wheel--interactive';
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
    if (location.pathname === '/birth-chart/') {
      const firstView = () => {
        if (document.querySelector('.calc__result')) window.firstChartView = 'result';
        else if (document.querySelector('.calc__form')?.getClientRects().length) window.firstChartView = 'form';
        else if (document.querySelector('.chart-opening')?.getClientRects().length) window.firstChartView = 'opening';
        else requestAnimationFrame(firstView);
      };
      requestAnimationFrame(firstView);
    }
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
    if (name === 'computed' || name === 'clear') {
      assert.equal(await page.evaluate(() => window.firstChartView), 'form', name + ' should open directly on the form');
    }
    if (['chart', 'untimed', 'saved-chart'].includes(name)) {
      // A flashed form moves Calculate when the missing-time note arrives.
      const first = await page.evaluate(() => window.firstChartView);
      assert.ok(first === 'opening' || first === 'result', name + ' flashed the empty form');
      assert.ok(!state.moved.flat().some(node => node.includes('calc__submit')), name + ' moved Calculate');
    }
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
    await page.locator(resultWheel).first().waitFor({state:'attached'});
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
    await page.locator('.nav__profile-shortcut').click();
    await page.waitForURL(base + '/profile/');
    // Me opens on the chart just made: its own link back to the chart, and
    // its Big Three ready to share as a story image.
    await page.locator('[data-profile-identity][data-pf-state="chart"] [data-visit-open]').waitFor();
    await page.locator('[data-profile-identity] button.story-open').waitFor();
    assert.equal(await page.locator('.pfd__year').count(), 0);
    assert.equal(await page.locator('[data-card-share-toggle]').count(), 0);
    await check('me');
    await page.locator('[data-nav] a[href="/"]').first().click();
    await page.waitForURL(base + '/');
    await page.locator('.wb-chart [data-visit-open]').waitFor();
    assert.equal(await page.locator('.hero__ctas a:visible').count(), 2);
    // The first visit's sign choice (ZOD-470) is for someone with no chart yet.
    assert.equal(await page.locator('.hero__signs a').count(), 12);
    assert.equal(await page.locator('.hero__signs a:visible').count(), 0);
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
    assert.equal(await page.locator(resultWheel).count(), 0);
    await calculate(false);
    await dock('today');
    await page.locator('[data-today-state="chart"] [data-visit-open]').waitFor();
    await dock('birth-chart');
    await wheel();
    assert.ok(await page.locator('.field__time-switch').first().isChecked());
    await check('untimed');
    await page.locator('.chart-glance__save [data-chart-reveal-save]').click();
    await page.locator('[data-your-page-ready]').waitFor({state:'attached'});
    await page.goto(base + '/today/', {waitUntil:'domcontentloaded'});
    await page.locator('[data-today-state="chart"]').waitFor({state:'attached'});
    assert.equal(await page.locator('[data-visit-open]').count(), 0);
    await check('saved-today', true);
    const reopened = await context.newPage();
    await reopened.goto(base + '/today/');
    await reopened.locator('[data-today-state="chart"]').waitFor({state:'attached'});
    // A custom label on the saved self chart does not change its owner.
    await reopened.evaluate(() => {
      const profile = JSON.parse(localStorage.getItem('zodiacs.profile.v1'));
      profile.charts[0].name = 'River';
      localStorage.setItem('zodiacs.profile.v1', JSON.stringify(profile));
    });
    await reopened.close();
    await dock('birth-chart');
    await wheel();
    await check('saved-chart', true);
    assert.equal(await page.locator('.chart-glance__head h3').innerText(), 'Your birth chart');
    assert.ok(await page.locator('.chart-glance__save [data-saved-today]').isVisible());
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('zodiacs.profile.v1')).charts.length), 1);
    // The saved chart, corrected here and calculated again, is the one in use.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    if (await page.locator('.bc-edit').isVisible()) await page.locator('.bc-edit').click();
    if (await page.locator('.field__time-switch').first().isChecked()) await page.locator('.field__time-switch').first().uncheck();
    await page.fill('#birth-time', '18:45');
    await page.click('.calc__submit');
    await page.waitForFunction(() => window.zodiacsVisit?.read()?.chart.birth.time === '18:45');
    await dock('today');
    await page.locator('[data-today-state="chart"] [data-visit-open]').waitFor();
    await check('saved-then-corrected', true);
    assert.ok(!privateRequest);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

// Phones keep recent pages alive for the Back button. Playwright turns that
// off, so this journey uses a browser with it left on.
async function backButton(base, width, height, reducedMotion) {
  const kept = await chromium.launch({
    executablePath: await findChromium(),
    args: STABLE_CHROMIUM_ARGS.map(arg => arg.replace(',BackForwardCache', '')),
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  });
  const origin = new URL(base).origin;
  const dock = async (page, section) => {
    await page.evaluate(href => document.querySelector(`[data-mobile-dock] a[href="${href}"]`).click(), '/' + section + '/');
    await page.waitForURL(base + '/' + section + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
  };
  const back = async (page, section) => {
    await page.evaluate(() => { setTimeout(() => history.back(), 0); });
    // A kept page is shown again without loading, so only its address is awaited.
    await page.waitForURL(base + '/' + section + '/', { waitUntil: 'commit' });
    await page.waitForTimeout(1500);
    assert.ok(await page.evaluate(() => window.wokenByBack === true), 'the Back button woke the kept ' + section + ' page');
  };
  const enter = async (page, date, time) => {
    await page.waitForFunction(() => !document.querySelector('astro-island:has(.calc)')?.hasAttribute('ssr'));
    const edit = page.locator('.bc-edit');
    if (await edit.isVisible() && await edit.getAttribute('aria-expanded') === 'false') await edit.click();
    await page.fill('#birth-date', date);
    await page.fill('#birth-time', time);
    if (!await page.inputValue('#place')) { await page.fill('#place', 'London'); await page.click('#place-opt-0'); }
    await page.click('.calc__submit');
    await page.waitForFunction(expected => window.zodiacsVisit?.read()?.chart.birth.time === expected, time);
  };
  const carried = page => page.evaluate(() => ({
    time: window.zodiacsVisit?.read()?.chart.birth.time ?? null,
    today: !!document.querySelector('[data-today-state="chart"]'),
  }));
  const open = async (sign = null) => {
    const context = await kept.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion, serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.addInitScript(() => addEventListener('pageshow', event => { if (event.persisted) window.wokenByBack = true; }));
    if (sign) await context.addInitScript(slug => localStorage.setItem('zodiacs:today-sun-sign:v1', slug), sign);
    const page = await context.newPage();
    page.setDefaultTimeout(22000);
    await page.goto(base + '/birth-chart/', { waitUntil: 'domcontentloaded' });
    return { context, page };
  };
  try {
    // A cached return can be shown before the card writes its return
    // envelope. A visible wheel alone cannot prove the next link works.
    const visit = await open();
    await enter(visit.page, '1990-07-15', '14:30');
    await visit.page.locator('[data-chart-card-link][href="/big-three/#from-chart"]').tap();
    await visit.page.locator('[data-big-three-result]').waitFor();
    await back(visit.page, 'birth-chart');
    assert.ok(await visit.page.evaluate(() => !Object.keys(sessionStorage).some(k => k.startsWith('zodiacs.visit-chart.'))),
      'the cached chart consumed its return');
    await visit.page.locator('.bc-nextgrid a[href="/profile/"]').tap();
    await visit.page.waitForURL(base + '/profile/');
    const tiles = visit.page.locator('[data-pf-body="chart"] .pf-home__tile-sign');
    // The three placeholders can be visible while Profile opens the visit.
    await tiles.filter({ hasText: /\S/ }).nth(2).waitFor();
    assert.deepEqual(await tiles.allInnerTexts(), ['Cancer', 'Aries', 'Scorpio']);
    assert.equal((await carried(visit.page)).time, '14:30');
    assert.equal(await visit.page.evaluate(() => localStorage.getItem('zodiacs.profile.v1')), null);
    await visit.context.close();

    // A remembered sign, so Today has its cards to show again after Back.
    const corrected = await open('leo');
    await enter(corrected.page, '1990-01-01', '12:30');
    await dock(corrected.page, 'today');
    assert.deepEqual(await carried(corrected.page), { time: '12:30', today: true });
    await dock(corrected.page, 'birth-chart');
    await corrected.page.locator(resultWheel).first().waitFor({ state: 'attached' });
    await enter(corrected.page, '1990-01-01', '18:45');
    await back(corrected.page, 'today');
    assert.deepEqual(await carried(corrected.page), { time: null, today: false }, 'Back does not bring an older chart back');
    await corrected.page.locator('.today-cards__row[data-sign="leo"] [data-today-cards-go]').first().tap();
    await corrected.page.waitForTimeout(700);
    assert.ok(await corrected.page.evaluate(() => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      return Math.abs(row.scrollLeft - (row.children[1].offsetLeft - row.children[0].offsetLeft)) <= 1;
    }), 'the sign cards shown again after Back answer to Next');
    await corrected.page.evaluate(() => { setTimeout(() => history.forward(), 0); });
    await corrected.page.waitForURL(base + '/birth-chart/', { waitUntil: 'commit' });
    await corrected.page.waitForTimeout(1500);
    assert.equal((await carried(corrected.page)).time, '18:45', 'Forward still holds the corrected chart');
    await dock(corrected.page, 'today');
    assert.deepEqual(await carried(corrected.page), { time: '18:45', today: true });
    await corrected.context.close();

    const cleared = await open();
    await enter(cleared.page, '1990-01-01', '12:30');
    await dock(cleared.page, 'today');
    await cleared.page.locator('[data-today-state="chart"] [data-today-chart-source] button').focus();
    await cleared.page.keyboard.press('Enter');
    await cleared.page.waitForFunction(() => !document.querySelector('[data-today-state="chart"]'));
    assert.equal(await cleared.page.evaluate(() => document.activeElement?.id), 'save-moment', 'Clear keeps the keyboard in place');
    await dock(cleared.page, 'birth-chart');
    await enter(cleared.page, '1985-05-05', '07:07');
    await back(cleared.page, 'today');
    assert.deepEqual(await carried(cleared.page), { time: null, today: false });
    await back(cleared.page, 'birth-chart');
    assert.equal((await carried(cleared.page)).time, null, 'a cleared chart stays gone');
    await dock(cleared.page, 'today');
    assert.equal((await carried(cleared.page)).today, false, 'a cleared chart never returns to Today');
    await cleared.context.close();
    console.log(width, 'back button: corrected and cleared charts stay gone');
  } finally { await kept.close(); }
}

try {
  await withPreview({port:4396}, async base => {
    await drive(base, 390, 844, 'no-preference');
    await drive(base, 360, 640, 'reduce');
    await backButton(base, 390, 844, 'no-preference');
    await backButton(base, 360, 640, 'reduce');
  });
} finally { await browser.close(); }

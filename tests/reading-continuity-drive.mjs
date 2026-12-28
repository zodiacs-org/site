// Run with node tests/reading-continuity-drive.mjs against a local build.
// Each trip starts at Home with empty storage. No real account or service.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });

async function trip(base, width, height, task) {
  const mobile = width < 920;
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    reducedMotion: 'reduce', serviceWorkers: 'block', locale: 'en-US',
  });
  const errors = [];
  context.on('page', page => page.on('pageerror', error => {
    if (!/ViewTransition opt-in disabled/.test(error.message)) errors.push(error.name);
  }));
  await context.route('**/*', route => {
    const request = route.request();
    if (/London|Udaipur|1990-01-01/i.test(request.url() + (request.postData() ?? ''))) {
      errors.push('A request contained a fixture');
      return route.abort();
    }
    return new URL(request.url()).origin === base && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  const home = async () => {
    const page = await context.newPage();
    await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  try {
    await task(await home(), home, mobile);
    assert.deepEqual(errors, []);
    console.log('PASS', task.name, width, height);
  } finally {
    await context.close();
  }
}

async function tabTo(page, target) {
  await target.waitFor();
  for (let i = 0; i < 85; i++) {
    if (await target.evaluate(node => node === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('Keyboard could not reach ' + target);
}

async function chart(page, home, mobile, twins = false) {
  await tabTo(page, page.locator('.hero__ctas a[href="/birth-chart/"]:visible'));
  await page.keyboard.press('Enter');
  await page.waitForURL('**/birth-chart/');
  await page.waitForFunction(() => document.querySelector('#birth-date')?.closest('astro-island:not([ssr])'));
  await page.locator('#birth-date').fill('1990-01-01');
  await page.locator('.field__time-switch').first().check();
  const field = page.getByRole('combobox', { name: /birthplace/i });
  const submit = page.locator('.calc__submit');
  // On a longer list even the state and country may be identical.
  const city = twins ? 'Udaipur' : 'London';
  const name = twins ? /Rajasthan, India .*27\.72° N, 75\.47° E/ : /Ontario, Canada/;
  await field.fill(city);
  const option = page.getByRole('option', { name });
  await option.waitFor();
  const aboveDock = async locator => {
    const box = await locator.boundingBox();
    const dock = await page.locator('[data-mobile-dock]').boundingBox();
    assert.ok(box && dock && box.y + box.height <= dock.y, 'The dock obscures ' + locator);
  };
  if (mobile && !twins) await aboveDock(option);
  const edits = await field.evaluateHandle(input => {
    const record = { count: 0 };
    input.addEventListener('input', () => record.count++);
    return record;
  });
  await page.keyboard.press('Tab');
  assert.ok(await submit.evaluate(node => node === document.activeElement));
  if (mobile && !twins) await aboveDock(submit);
  await page.keyboard.press('Enter');
  await option.waitFor();
  assert.equal(await field.inputValue(), city);
  assert.equal(await edits.evaluate(record => record.count), 0);
  assert.equal(await field.getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('.calc__result,.place__chip').count(), 0);
  if (twins) {
    await page.getByRole('option', { name: /Rajasthan, India .*24\.59° N, 73\.71° E/ }).waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.equal(await field.getAttribute('aria-activedescendant'), await option.getAttribute('id'));
  }
  if (mobile) {
    // No locator tap here. A hidden option must not pass by auto-scrolling.
    const box = await option.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    if (!twins) await page.keyboard.press('ArrowDown');
    assert.equal(await field.getAttribute('aria-activedescendant'), await option.getAttribute('id'));
    await page.keyboard.press('Enter');
  }
  await page.locator('.place__chip').waitFor();
  assert.match(await page.locator('#place').inputValue(), name);
  await tabTo(page, submit);
  await page.keyboard.press('Enter');
  const untimed = async p => {
    await p.locator('.calc__result .three-card--time').first().waitFor({ state: 'attached' });
    assert.ok(await p.locator('.field__time-switch').first().isChecked());
    assert.equal(await p.locator('#birth-time').inputValue(), '');
    assert.match(await p.locator('#place').inputValue(), twins ? /Udaipur.*Rajasthan, India/ : name);
  };
  await untimed(page);
  assert.equal(await page.evaluate(() => localStorage.getItem('zodiacs.profile.v1')), null);
  const save = page.locator(mobile ? '[data-chart-reveal-save]:visible' : '[data-save-chart]:visible').first();
  await tabTo(page, save);
  await page.keyboard.press('Enter');
  await page.locator('[data-saved-today]:visible').first().waitFor();
  assert.ok(await page.evaluate(twins => {
    const { charts } = JSON.parse(localStorage.getItem('zodiacs.profile.v1'));
    const [{ birth, summary }] = charts;
    const chosen = twins ? birth.place.lat === 27.72 && birth.place.lon === 75.47 : birth.place.admin1 === 'Ontario';
    return charts.length === 1 && chosen && birth.timeKnown === false && birth.time === null
      && !summary.angles && !summary.houses
      && summary.bodies.every(body => body.house == null);
  }, twins));
  await page.close();
  const again = await home();
  await tabTo(again, again.getByRole('link', { name: 'Open saved chart' }));
  await again.keyboard.press('Enter');
  await again.waitForURL('**/birth-chart/**');
  await untimed(again);
  await again.locator('.calc__result h2:focus').waitFor({ state: 'attached' });
  await again.keyboard.press('Tab');
  assert.ok(await again.evaluate(() => document.activeElement.closest('.calc__result')));
  assert.equal(new URL(again.url()).hash, '');
  if (mobile && !twins) {
    // The normal Chart tab has no fragment. Its restored result should
    // replace the loading space directly, with no blank form in between.
    const dock = await home();
    await dock.addInitScript(() => {
      window.movement = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.movement += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await dock.locator('[data-mobile-dock] a[href="/birth-chart/"]').tap();
    await dock.waitForURL('**/birth-chart/');
    await untimed(dock);
    await dock.locator('.calc__result h2:focus').waitFor({ state: 'attached' });
    await dock.evaluate(() => document.fonts.ready);
    await dock.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await dock.evaluate(() => window.movement), 0);
  }
}

async function sameRegion(page, home, mobile) {
  await chart(page, home, mobile, true);
}

async function earlySubmit(page) {
  // Hold the actual calculator chunk. A native form submit would replace
  // the document, losing even a correctly typed place before choices arrive.
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  let documents = 0;
  page.on('request', request => { if (request.resourceType() === 'document') documents++; });
  await page.route('**/_astro/ChartCalculator.*.js*', async route => {
    await blocked;
    await route.fallback();
  });
  try {
    await page.locator('.hero__ctas a[href="/birth-chart/"]:visible').tap();
    await page.locator('#birth-date').fill('1990-01-01');
    const toggle = page.locator('.field__time-switch').first();
    await toggle.check();
    assert.ok(await page.locator('#birth-time').isDisabled());
    assert.ok(await page.locator('#birth-time-help').isVisible());
    await toggle.uncheck();
    assert.ok(await page.locator('#birth-time').isEnabled());
    assert.equal(await page.locator('#birth-time-help').count(), 0);
    await toggle.check();
    await page.locator('#place').fill('London');
    assert.ok(await page.locator('#place').evaluate(node => !!node.closest('astro-island[ssr]')));
    const height = (await page.locator('.calc__submit').boundingBox()).height;
    await page.locator('.calc__submit').tap();
    await page.locator('#place:focus').waitFor({ timeout: 3000 });
    assert.match(await page.locator('.calc__submit').innerText(), /Loading/);
    assert.equal((await page.locator('.calc__submit').boundingBox()).height, height);
  } finally {
    release();
  }
  await page.getByRole('option', { name: /Ontario, Canada/ }).waitFor();
  assert.equal(documents, 1);
  assert.equal(await page.locator('#birth-date').inputValue(), '1990-01-01');
  assert.ok(await page.locator('.field__time-switch').first().isChecked());
  assert.ok(await page.locator('#birth-time').isDisabled());
  assert.equal(await page.locator('#birth-time-help').count(), 1);
  assert.equal(await page.locator('#place').inputValue(), 'London');
  assert.equal(await page.locator('.calc__result,.place__chip').count(), 0);
  assert.match(await page.locator('.calc__submit').innerText(), /Get your free birth chart/);
}

async function retryDownload(page) {
  // Fail both the first import and the framework's automatic retry.
  // Only a deliberate retry can load this calculator.
  let offline = true;
  let documents = 0;
  page.on('request', request => { if (request.resourceType() === 'document') documents++; });
  await page.route('**/_astro/ChartCalculator.*.js*', route => offline ? route.abort('failed') : route.fallback());
  await page.locator('.hero__ctas a[href="/birth-chart/"]:visible').tap();
  await page.locator('#birth-date').fill('1990-01-01');
  await page.locator('.field__time-switch').first().check();
  await page.locator('#place').fill('London');
  const retry = page.getByRole('button', { name: 'Retry loading chart' });
  await retry.waitFor();
  offline = false;
  await retry.press('Enter');
  await page.getByRole('option', { name: /Ontario, Canada/ }).waitFor();
  assert.equal(documents, 1);
  assert.equal(await page.locator('#birth-date').inputValue(), '1990-01-01');
  assert.ok(await page.locator('#birth-time').isDisabled());
  assert.equal(await page.locator('#place:focus').inputValue(), 'London');
  assert.equal(await page.locator('.calc__result,.place__chip').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.getItem('zodiacs.profile.v1')), null);
  await page.getByRole('button', { name: 'Get your free birth chart' }).waitFor();
}

async function preference(page, home) {
  await page.locator('.hero__signs a[href*="sun=leo"]').tap();
  await page.waitForURL('**/today/**');
  await page.locator('.today-cards__row[data-sign="leo"]:visible').first().waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('zodiacs.my-sign.v1')), null);
  const next = await home();
  await next.locator('.hero__ghost[href="/horoscopes/leo/"]').tap();
  const forget = next.getByRole('button', { name: 'Forget', exact: true });
  await forget.waitFor();
  await forget.press('Enter');
  await next.getByRole('button', { name: 'Make Leo my sign' }).waitFor();
  await page.waitForFunction(() => !document.documentElement.hasAttribute('data-today-sun-sign'));
  await next.locator('.mysign button').press('Enter');
  await next.locator('[data-mobile-dock] a[href="/horoscopes/"]').tap();
  await next.locator('.horo-dial [data-sign="leo"][data-on]').waitFor();
  await next.locator('[data-mobile-dock] a[href="/today/"]').tap();
  await next.locator('.today-cards__row[data-sign="leo"]:visible').first().waitFor();
  assert.equal(await next.evaluate(() => localStorage.getItem('zodiacs:today-sun-sign:v1')), null);
}

try {
  await withPreview({ port: 4386 }, async base => {
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname));
    await trip(base, 320, 568, earlySubmit);
    await trip(base, 390, 844, retryDownload);
    await trip(base, 320, 568, chart);
    await trip(base, 360, 640, chart);
    await trip(base, 1363, 936, chart);
    await trip(base, 390, 844, sameRegion);
    await trip(base, 390, 844, preference);
  });
} finally {
  await browser.close();
}

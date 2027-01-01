/**
 * Run with node tests/mobile-birth-journey.mjs after npm run build.
 * Each case uses a new, signed-out browser context and a synthetic chart.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { findChromium } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const touch = (width, height) => ({
  viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  locale: 'en-US', timezoneId: 'America/New_York', reducedMotion: 'reduce',
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const wheel = '.chart-plain .cw-symbol';
const result = '.calc__result';

async function form(page, url, day, time) {
  await page.goto(url + '/birth-chart/');
  await page.locator('astro-island[component-url*="ChartCalculator"]:not([ssr])').first().waitFor({ state: 'attached' });
  await page.locator('#birth-date').fill(day);
  if (time) await page.locator('#birth-time').fill(time);
  else await page.locator('label').filter({ hasText: "I don't know it" }).first().tap();

  const field = page.locator('#place');
  const submit = page.locator('.calc__submit:visible').first();
  await field.tap();
  const position = () => submit.evaluate(el => el.getBoundingClientRect().top + scrollY);
  const original = await position();
  await field.pressSequentially('New York', { delay: 60 });
  const option = page.getByRole('option', { name: /New York/ }).first();
  await option.waitFor();
  assert.ok(Math.abs(await position() - original) <= 4, 'The list moved Calculate');
  await option.tap();
  await page.locator('.place__clear:visible').first().waitFor();
  assert.ok(Math.abs(await position() - original) <= 4, 'The chosen place moved Calculate');
  await submit.tap();
}

async function checkRows(page, expected) {
  const details = page.locator('details.calc__detail');
  const toggle = details.locator('summary').first();
  await toggle.waitFor();
  if (await details.evaluate(el => el.open)) await toggle.tap();
  await toggle.tap();
  await details.locator('.calc__aspects li').first().waitFor();
  const rows = await details.evaluate(el => {
    const table = el.querySelector('.calc__table-wrap');
    const visible = node => node.offsetWidth && node.offsetHeight && getComputedStyle(node).visibility === 'visible';
    return {
      counts: Array.from(el.querySelectorAll('summary .mono'), n => Number(n.innerText)),
      placements: [...table.querySelectorAll('tbody tr')].filter(visible).length,
      aspects: [...el.querySelectorAll('.calc__aspects li')].filter(visible).length,
      overflow: table.scrollWidth - table.clientWidth,
    };
  });
  assert.deepEqual(rows, { counts: [12, expected], placements: 12, aspects: expected, overflow: 0 });
}

async function chart(page, url) {
  await page.addInitScript(() => {
    const sample = () => {
      const bar = document.querySelector('.chart-plain__bar');
      const share = bar?.querySelector('button');
      if (share) {
        window.shareLeft.push(share.getBoundingClientRect().left);
        if (bar.querySelector('select')) return;
      }
      requestAnimationFrame(sample);
    };
    window.shareLeft = [];
    document.addEventListener('submit', () => requestAnimationFrame(sample), { capture: true, once: true });
  });
  await form(page, url, '1990-07-15', '14:30');
  await page.locator(wheel).first().waitFor();
  assert.ok(await page.locator('.calc__result > h2').evaluate(title => document.activeElement === title),
    'A new chart should move focus to its result heading');
  await page.waitForFunction(() => window.shareLeft.length && document.querySelector('.chart-plain__bar select'));
  const shareOffsets = await page.evaluate(() => window.shareLeft.concat(
    document.querySelector('.chart-plain__bar button').getBoundingClientRect().left));
  assert.ok(shareOffsets.length > 1 && Math.max(...shareOffsets) - Math.min(...shareOffsets) <= 1,
    'Inserting the symbol picker moved Share');
  // With the original regression, switching views fixed an unreadable first render.
  const lengths = () => page.locator('.chart-plain .cw-word text').evaluateAll(nodes => nodes
    .filter(n => n.getBoundingClientRect().width && +getComputedStyle(n.parentElement).opacity)
    .map(n => [n.textContent, n.getComputedTextLength(), n.parentElement.querySelector('path').getTotalLength()]));
  const first = await lengths();
  assert.equal(first.length, 24);
  assert.ok(first.every(([, width, path]) => width <= path + 0.01), 'Words must fit their paths on entry');
  assert.deepEqual(await page.locator('.chart-glance__choices strong').allTextContents(), ['Cancer', 'Aries', 'Scorpio']);
  const picker = page.locator('[data-symbol-picker] select');
  assert.ok((await picker.boundingBox()).height >= 44);
  const positions = await page.evaluate(() => {
    const dock = document.querySelector('.mobile-dock').getBoundingClientRect().top;
    return ['.chart-glance__choices', '[data-symbol-picker] select', '.chart-glance__head button', '.chart-glance__acts']
      .map(key => {
        const r = document.querySelector(key).getBoundingClientRect();
        return { key, fits: r.top >= 0 && r.bottom <= dock && r.height >= 44 };
      });
  });
  for (const { key, fits } of positions) assert.ok(fits, key + ' must fit above the dock');
  assert.equal(await picker.locator('option').count(), await page.locator(wheel).count() + 1);
  const rising = page.locator(wheel + '.is-rising');
  const risingLabel = await picker.locator('option').filter({ hasText: 'Rising' }).innerText();
  // The picker names each symbol by what it is and what it stands for ("Rising / ASC: How you seem"); the
  // symbol on the wheel says the same name first ("Rising / ASC. How you seem. Not read yet").
  const [risingName, risingMeaning] = risingLabel.split(': ');
  assert.ok(risingName.split(/\s+/u).includes(await rising.innerText()));
  assert.ok((await rising.getAttribute('aria-label')).startsWith(`${risingName}. ${risingMeaning}.`));
  // Select a format before starting the twelve requests. The browser can
  // cancel all twelve fallbacks and still leave every visible card intact.
  const pictures = new Set();
  const art = request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/assets/sign-art/')) pictures.add(path);
  };
  page.on('request', art);
  await page.locator('.chart-glance__choices button').nth(1).tap();
  const moon = page.locator('dialog[open] .cw-round:not([inert])');
  await moon.waitFor();
  assert.match(await moon.getAttribute('aria-label'), /Card 2 of 11/);
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('dialog[open] .cw-gallery img')];
    return images.length === 12 && images.every(img => img.complete && img.naturalWidth);
  });
  page.off('request', art);
  const selected = await page.locator('dialog[open] .cw-gallery img')
    .evaluateAll(images => images.map(img => new URL(img.currentSrc).pathname));
  assert.equal(new Set(selected).size, 12);
  assert.deepEqual(pictures, new Set(selected), 'The browser should request only the selected image format');
  await page.locator('dialog[open] [data-chart-words-whole]').tap();
  await page.locator('dialog[open] [data-chart-words-close]').tap();
  await button(page, 'Full wheel').tap();
  await button(page, 'Plain words').tap();
  await page.locator(wheel).first().waitFor();
  assert.deepEqual(await lengths(), first);
  await checkRows(page, 12);

  await button(page, 'Take the guided tour').tap();
  for (let step = 1; step <= 10; step++) {
    const next = page.locator('[data-tour-next]');
    await next.waitFor();
    assert.equal(await page.locator('[data-tour-card] .insp__body').evaluate(el => el.tabIndex), 0);
    // Check the untouched position. Locator.tap() on its own can scroll an unreachable control into view.
    const point = await next.evaluate(n => {
      const r = n.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      return r.top >= 0 && r.bottom <= innerHeight && r.height >= 46 && n.contains(document.elementFromPoint(x, y)) && { x, y };
    });
    assert.ok(point, 'Next must be reachable at stop ' + step);
    const previous = await page.locator('[data-tour-card] .insp__body').elementHandle();
    // A second press of Next within 260ms is the same press (O2), so a reader's taps are spaced.
    await page.waitForTimeout(270);
    await page.touchscreen.tap(point.x, point.y);
    await page.waitForFunction(node => !node.isConnected, previous);
    await previous.dispose();
  }
  await page.locator('[data-tour-card]').waitFor({ state: 'hidden' });

  const profile = page.locator('.bc-nextgrid a[href="/profile/"]');
  // This section skips rendering its contents until the reader reaches it.
  await profile.evaluate(async element => {
    // Wait for the tour to return to its trigger, then let the deferred
    // sections above Profile acquire their actual content heights.
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (let i = 0; i < 3; i++) {
      await frame();
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      await frame();
      const box = element.getBoundingClientRect();
      if (element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        && element.innerText) return;
    }
    throw Error('The Profile link could not be reached');
  });
  assert.ok(await profile.isVisible(), 'The chart must still have its own route to Profile');
  assert.equal(await profile.locator('h3').innerText(), 'Open Profile');
  assert.match(await profile.innerText(), /choose Save on this device/);
  assert.equal(await page.locator('.bc-next a[href="/today/"]').count(), 1);
  const link = page.locator('[data-chart-card-link]');
  await page.locator('[data-chart-card-link][href="/big-three/#from-chart"]').waitFor();
  await link.tap();
  await page.locator('[data-big-three-result]').waitFor();
  assert.equal(page.url(), url + '/big-three/');
  assert.equal(await page.locator('#bt-date').inputValue(), '1990-07-15');
  await button(page, 'Start a new chart').tap();
  assert.equal(await page.locator('#bt-date').inputValue(), '');
}

async function receiptFor(browser, url, useWorker) {
  const page = await browser.newPage(touch(390, 844));
  try {
    const finished = [];
    if (useWorker) {
      page.on('worker', worker => {
        if (worker.url().includes('/calculator-receipt.')) worker.on('close', () => finished.push(true));
      });
    } else {
      await page.addInitScript(() => { window.Worker = undefined; });
    }
    await form(page, url, '1990-10-28', '01:30');
    await page.locator('[data-clock-pass="later"]').tap();
    await page.locator(wheel).first().waitFor();
    await page.locator('summary').filter({ hasText: 'More ways to use this chart' }).first().tap();
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-download-calculation-receipt]').tap(),
    ]);
    const bytes = [];
    for await (const block of await file.createReadStream()) bytes.push(block);
    assert.equal(finished.length, useWorker ? 1 : 0, 'A prepared worker should be released after one calculation');
    const receipt = Buffer.concat(bytes);
    assert.equal(JSON.parse(receipt).receipt.instant, '1990-10-28T06:30:00.000Z');
    return receipt;
  } finally {
    await page.close();
  }
}

async function repeatedHour(page, url, pass) {
  await form(page, url, '1990-10-28', '01:30');
  await button(page, 'I’m not sure').tap();
  assert.ok(await page.locator('[data-clock-choice]').evaluate(group => group === document.activeElement));
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('[data-clock-pass="earlier"]').evaluate(choice => choice === document.activeElement));
  assert.equal(await page.locator(result).count(), 0);
  assert.match(await page.locator('[data-clock-pass="earlier"]').innerText(), /Leo/);
  assert.match(await page.locator('[data-clock-pass="later"]').innerText(), /Virgo/);
  await page.locator('[data-clock-pass="' + pass + '"]').tap();
  const check = async () => {
    await page.locator(wheel).first().waitFor();
    assert.ok((await page.locator('[data-chart-receipt]').textContent()).includes(pass === 'later' ? '06:30' : '05:30'));
    assert.equal(await page.locator('.chart-glance__choices strong').last().textContent(), pass === 'later' ? 'Virgo' : 'Leo');
  };
  // Default automated Chromium discards the old document. A cache hit would
  // conceal a broken return path, particularly after the second 01:30.
  const roundTrip = async (destination, saved) => {
    if (destination === 'another') {
      await page.locator('[data-read-another-chart]').first().tap();
      await page.locator('#other-birth-date').waitFor();
      await page.waitForURL(url + '/birth-chart/someone-else/');
    } else {
      const card = page.locator(saved
        ? '[data-chart-card-link][href^="/big-three/#profileChartId="]'
        : '[data-chart-card-link][href="/big-three/#from-chart"]');
      await card.waitFor();
      await card.tap();
      await page.locator('[data-big-three-result]').waitFor();
    }
    await page.goBack();
    assert.equal(page.url(), url + '/birth-chart/');
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'back_forward');
    await check();
    await page.waitForFunction(selector => {
      const node = document.querySelector(selector);
      const rect = node?.getBoundingClientRect();
      return rect && rect.top >= 0 && rect.bottom < innerHeight;
    }, wheel);
    assert.ok(await page.evaluate(() => !Object.keys(sessionStorage).some(k => k.startsWith('zodiacs.visit-chart.'))));
    assert.equal(await page.evaluate(() => !!localStorage.getItem('zodiacs.profile.v1')), saved);
  };
  await check();
  if (pass === 'later') {
    await roundTrip('card', false);
    await roundTrip('another', false);
  }
  await button(page, 'Save on this device').tap();
  await page.locator('[data-saved-today]').first().waitFor({ state: 'attached' });
  if (pass === 'later') {
    await roundTrip('card', true);
    await roundTrip('another', true);
  }
  await page.reload();
  await button(page, 'Resume saved chart').tap();
  await check();
  if (pass === 'later') await savedMoment(page);
}

async function deepReload(page, url, saved) {
  await form(page, url, '1990-07-15', '14:30');
  await page.locator(wheel).first().waitFor();
  if (saved) {
    await button(page, 'Save on this device').tap();
    await page.locator('[data-saved-today]').first().waitFor({ state: 'attached' });
  }
  // The same position is retained when Back hits the page cache. A click
  // would scroll the button into view for us, so check before any action.
  await page.locator('[data-chart-card-link]').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForFunction(() => window.scrollY > 3 * innerHeight);
  assert.deepEqual(await page.evaluate(() => history.state), { chartResultLayout: true });
  await page.reload();
  await page.waitForFunction(saved => {
    const el = document.querySelector(saved ? '[data-resume-chart]' : '[data-start-chart]');
    const r = el?.getBoundingClientRect();
    return r && r.height >= 44 && r.top > 50 && r.bottom < innerHeight - 56 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, saved);
  assert.equal(await page.locator('[data-resume-chart]').isVisible(), saved);
  assert.equal(await page.evaluate(() => !!localStorage.getItem('zodiacs.profile.v1')), saved);
  assert.equal(await page.evaluate(() => history.state), null);
  // Refreshing the article without a chart must still keep its own position.
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.waitForFunction(() => window.scrollY > 3 * innerHeight);
  await page.reload();
  await page.locator('astro-island[component-url*="ChartCalculator"]:not([ssr])').first().waitFor({ state: 'attached' });
  await page.waitForFunction(() => window.scrollY > 3 * innerHeight);
  assert.equal(await page.locator('[data-result-reload]').count(), 0);
}

async function beforeWheel(page, url, indexes) {
  // Hold the real code download until after the placement buttons have been tapped.
  let release;
  let pending = false;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(/\/sheet\.[^/]+\.js(?:\?.*)?$/, async route => {
    pending = true;
    await gate;
    await route.continue();
  });
  try {
    await form(page, url, '1990-07-15', '14:30');
    const choices = page.locator('.chart-glance__choices button');
    for (const i of indexes) await choices.nth(i).tap();
    await page.locator('[data-chart-words-open][aria-busy="true"]').waitFor();
    assert.ok(pending, 'The chart reader download must still be held');
    assert.equal(await page.locator(wheel).count(), 0);
  } finally { release(); }
  const expected = indexes.at(-1);
  const card = page.locator('dialog[open] [data-view="close"] .cw-round:not([inert])');
  await card.waitFor();
  assert.ok((await card.getAttribute('aria-label')).includes('Card ' + (expected + 1) + ' of 11'));
  await page.locator('dialog[open] [data-chart-words-whole]').tap();
  await page.locator('dialog[open] [data-chart-words-close]').tap();
  await page.locator(wheel).first().waitFor();
  await page.waitForFunction(i => document.querySelectorAll('.chart-glance__choices button')[i] === document.activeElement, expected);
}

async function changeSavedTime(page, url, start, next, clearVisit = false) {
  await form(page, url, '1990-10-28', '01:30');
  const choose = pass => page.locator('[data-clock-pass="' + pass + '"]').tap();
  const save = async () => {
    await button(page, 'Save on this device').tap();
    await page.locator('[data-saved-today]').first().waitFor({ state: 'attached' });
  };
  const reopen = async () => {
    await page.reload();
    await button(page, 'Resume saved chart').tap();
    await page.locator(wheel).first().waitFor();
  };
  const checkTime = async () => {
    await page.locator(wheel).first().waitFor();
    const rising = page.locator('.chart-glance__choices strong').last();
    if (next === 'unknown') {
      assert.equal(await rising.textContent(), 'Needs a birth time');
      assert.equal(await page.locator('[data-clock-selected]').count(), 0);
    } else {
      assert.equal(await rising.textContent(), next === 'later' ? 'Virgo' : 'Leo');
      await page.locator('[data-clock-selected="' + next + '"]').waitFor();
    }
  };
  await choose(start);
  await save();
  if (next === 'later' && !clearVisit) {
    // Account sync and older local charts can lack calendar provenance.
    await page.evaluate(() => {
      const key = 'zodiacs.profile.v1';
      const profile = JSON.parse(localStorage.getItem(key));
      delete profile.charts.find(chart => chart.relationship === 'self').summary.calendarChecked;
      localStorage.setItem(key, JSON.stringify(profile));
    });
  }
  await reopen();
  await button(page, 'Compare both times').tap();
  await choose(start);
  await button(page, 'Compare both times').waitFor();
  assert.ok(await page.locator('[data-saved-today]').count());
  await button(page, 'Compare both times').tap();
  if (next === 'unknown') await page.locator('[data-clock-choice] button:not([data-clock-pass])').tap();
  else await choose(next);
  await button(page, 'Save on this device').waitFor();
  assert.equal(await page.locator('[data-saved-today]').count(), 0);
  await page.locator('[data-chart-card-link][href="/big-three/#from-chart"]').waitFor();
  await checkTime();
  const selfTime = () => page.evaluate(() => JSON.parse(localStorage.getItem('zodiacs.profile.v1'))
    .charts.find(c => c.relationship === 'self')?.summary.utcISO);
  assert.equal(await selfTime(), '1990-10-28T' + (start === 'later' ? '06:30' : '05:30') + ':00.000Z');
  if (next === 'later') {
    // Compare before writing, with a different hour still in the library.
    const link = page.locator('[data-read-another-chart]').first();
    assert.equal(await link.getAttribute('href'), '/birth-chart/someone-else/#from-chart');
    await link.tap();
    await page.waitForURL(url + '/birth-chart/someone-else/');
    await button(page, 'Compare with mine').waitFor();
    assert.deepEqual(await page.evaluate(() => {
      const visit = window.zodiacsVisit?.read();
      return [
        visit?.fold, !!visit?.chart.summary.calendarChecked,
        Object.keys(sessionStorage).some(k => k.startsWith('zodiacs.handoff.') || k.startsWith('zodiacs.visit-chart.')),
      ];
    }), ['later', clearVisit, false]);
    if (clearVisit) {
      await page.evaluate(() => window.zodiacsVisit.clear());
      await button(page, 'Add my chart to compare').waitFor();
      assert.equal(await button(page, 'Compare with mine').count(), 0);
      assert.equal(await selfTime(), '1990-10-28T05:30:00.000Z');
      return;
    }
    await compareWithFirstPass(page, url);
    return;
  }
  await save();
  assert.equal(await selfTime(), '1990-10-28T' + (next === 'unknown' ? '17:00' : '05:30') + ':00.000Z');
  await reopen();
  await checkTime();
}

async function matchingVisit(browser, url) {
  const context = await browser.newContext(touch(390, 844));
  try {
    const seed = await context.newPage();
    await form(seed, url, '1990-07-15', '14:30');
    await button(seed, 'Save on this device').tap();
    await seed.locator('[data-saved-today]').first().waitFor({ state: 'attached' });
    await seed.close();
    // Same library, new tab, fresh entry. Do not explicitly save again.
    const page = await context.newPage();
    await form(page, url, '1990-07-15', '14:30');
    await page.locator(wheel).first().waitFor();
    const first = await page.locator('.chart-glance__choices strong').allTextContents();
    await page.locator('[data-chart-card-link][href="/big-three/#from-chart"]').tap();
    await page.locator('[data-big-three-result]').waitFor();
    await page.goBack();
    assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].type), 'back_forward');
    await page.locator(wheel).first().waitFor();
    assert.deepEqual(await page.locator('.chart-glance__choices strong').allTextContents(), first);
    await button(page, 'Save on this device').waitFor();
  } finally { await context.close(); }
}

async function compareRepeatedHours(page, url) {
  // Person A entered the second pass. Person B was born one hour earlier.
  // The city, date and clock read identically on both sides.
  await form(page, url, '1990-10-28', '01:30');
  await page.locator('[data-clock-pass="later"]').tap();
  await page.locator('[data-read-another-chart]').first().tap();
  await compareWithFirstPass(page, url);
}

async function enterOtherTime(page) {
  await page.locator('#other-chart-name').fill('River');
  await page.locator('#other-birth-date').fill('1990-10-28');
  await page.locator('#other-birth-time').fill('01:30');
  const field = page.locator('#other-birth-place');
  await field.tap();
  await field.pressSequentially('New York', { delay: 60 });
  await page.getByRole('option', { name: /New York/ }).first().tap();
  await page.locator('form[data-entry-mode="details"] input[type=checkbox]:visible').last().check();
}

async function compareDirectly(page, url, delayed = false) {
  await form(page, url, '1990-10-28', '01:30');
  await page.locator('[data-clock-pass="earlier"]').tap();
  const later = page.locator('[data-clock-pass="later"]');
  if (delayed) {
    // Take the same synthetic visit, but admit it only after the first
    // prompt. The chart labelled as mine must stay on side A.
    await page.waitForFunction(() => !!window.zodiacsVisit?.read());
    const visit = await page.evaluate(() => window.zodiacsVisit.read());
    await page.goto(url + '/birth-chart/someone-else/#from-chart');
    await page.waitForURL(url + '/birth-chart/someone-else/');
    await enterOtherTime(page);
    await button(page, 'Add my chart to compare').tap();
    await later.waitFor();
    await page.waitForFunction(() => !!window.zodiacsVisit);
    await page.evaluate(value => window.zodiacsVisit.remember(value), visit);
    await later.waitFor({ state: 'detached' });
  } else {
    await page.locator('[data-read-another-chart]').first().tap();
    await enterOtherTime(page);
  }
  const compare = button(page, 'Compare with mine');
  await compare.tap();
  await later.waitFor();
  const permission = page.locator('form[data-entry-mode="details"] input[type=checkbox]:visible').last();
  await permission.uncheck();
  await later.waitFor({ state: 'detached' });
  await permission.check();
  await compare.tap();
  await later.waitFor();
  await page.locator('#other-birth-time').fill('01:31');
  await later.waitFor({ state: 'detached' });
  await page.locator('#other-birth-time').fill('01:30');
  await compare.tap();
  await button(page, 'I’m not sure').tap();
  assert.match(await later.innerText(), /Virgo/);
  await page.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('[data-clock-choice] button')];
    return buttons.length === 3 && buttons.every(el => {
      const box = el.getBoundingClientRect();
      const x = box.left + box.width / 2;
      return box.left >= 0 && box.right <= innerWidth && box.height >= 44
        && [box.top + 4, box.bottom - 4].every(y => el.contains(document.elementFromPoint(x, y)));
    }) && document.documentElement.scrollWidth <= innerWidth;
  });
  await later.tap();
  await page.locator('.syn__person').first().waitFor();
  assert.deepEqual(await page.locator('.syn-meet [data-check-our-math] time').allTextContents(), [
    '1990-10-28T05:30:00.000Z', '1990-10-28T06:30:00.000Z',
  ]);
  assert.equal(page.url(), url + '/compatibility/');
}

async function compareWithFirstPass(page, url) {
  await enterOtherTime(page);
  await button(page, 'Open their full chart').tap();
  await page.locator('[data-clock-pass="earlier"]').tap();
  await page.locator('[data-compare-with-mine]').first().tap();
  const checkSides = async () => {
    const people = page.locator('.syn__person');
    await people.first().waitFor();
    assert.equal(await people.count(), 2);
    assert.match(await people.nth(0).innerText(), /Rising\s+Virgo/i);
    assert.match(await people.nth(1).innerText(), /Rising\s+Leo/i);
    assert.deepEqual(await page.locator('.syn-meet [data-check-our-math] time').allTextContents(), [
      '1990-10-28T06:30:00.000Z', '1990-10-28T05:30:00.000Z',
    ]);
    assert.equal(page.url(), url + '/compatibility/');
    assert.ok(await page.evaluate(() => !Object.keys(sessionStorage).some(k => k.startsWith('zodiacs.handoff.'))));
  };
  await checkSides();
  await page.locator('[data-save-pair]').tap();
  await page.locator('[data-pair-status]').waitFor();
  await page.reload();
  await page.locator('.syn__pair-restore').first().tap();
  await checkSides();
}

async function savedMoment(page) {
  await page.locator('[data-saved-today]:visible').first().tap();
  await page.waitForURL('**/today/');
  await button(page, 'Save this moment').tap();
  await page.locator('main textarea').first().fill('Synthetic mobile check');
  await button(page, 'Save moment').tap();
  const keep = page.getByRole('link', { name: 'Keep this on every device' });
  await keep.waitFor();
  const contrast = await keep.evaluate(el => {
    const style = getComputedStyle(el);
    const light = color => color.match(/\d+/g).slice(0, 3).map(s => {
      const c = Number(s) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const fg = light(style.color), bg = light(style.backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  assert.ok(contrast >= 4.5, 'The saved moment action must be legible');
  await keep.tap();
  await page.waitForURL('**/profile/#profile-sync');
  await page.waitForFunction(() => {
    const heading = document.querySelector('#profile-sync [role="heading"], #profile-sync strong');
    if (!heading || document.activeElement !== heading) return false;
    const r = heading.getBoundingClientRect();
    return r.height && r.y >= 0 && r.bottom < innerHeight;
  });
}

export async function checkMobileChartUpdates(browser, url) {
  for (const choices of [[1], [2], [1, 2]]) {
    const early = await browser.newPage({ ...touch(390, 844), serviceWorkers: 'block' });
    try { await beforeWheel(early, url, choices); }
    finally { await early.close(); }
  }
  await matchingVisit(browser, url);
  for (const [w, h, delayed] of [[320, 568, true], [360, 740, false]]) {
    const direct = await browser.newPage(touch(w, h));
    try { await compareDirectly(direct, url, delayed); }
    finally { await direct.close(); }
  }
  for (const [start, next, clear] of [
    ['earlier', 'later'], ['earlier', 'later', true], ['later', 'earlier'], ['earlier', 'unknown'],
  ]) {
    const edit = await browser.newPage(touch(390, 844));
    try { await changeSavedTime(edit, url, start, next, clear); }
    finally { await edit.close(); }
  }
  console.log('Early choices, a matching return and edits to saved clock choices passed');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const browser = await chromium.launch({ executablePath: await findChromium() });
  try {
    await withPreview({ port: 4397 }, async url => {
      const prepared = await receiptFor(browser, url, true);
      assert.ok(prepared.equals(await receiptFor(browser, url, false)), 'The two receipt files differ');
      console.log('Worker and no-worker receipts match byte for byte');
      for (const [width, height] of [[320, 568], [360, 740], [390, 844], [430, 932]]) {
        const page = await browser.newPage(touch(width, height));
        await chart(page, url);
        await page.close();
        console.log('Chart, tour, data and card passed at', width);
      }
      for (const pass of ['earlier', 'later']) {
        const page = await browser.newPage(touch(390, 844));
        await repeatedHour(page, url, pass);
        await page.close();
      }
      for (const saved of [false, true]) {
        const page = await browser.newPage(touch(390, 844));
        await deepReload(page, url, saved);
        await page.close();
      }
      console.log('Deep reloads show recovery actions only when a chart was open');
      await checkMobileChartUpdates(browser, url);
      const comparison = await browser.newPage(touch(390, 844));
      await compareRepeatedHours(comparison, url);
      await comparison.close();
      console.log('Comparison retained both clock choices before and after reopening');
      const page = await browser.newPage(touch(320, 568));
      await form(page, url, '1990-07-15', null);
      await checkRows(page, 14);
      await page.close();
      console.log('Both passes, reload, saved moment and untimed data passed');
    });
  } finally {
    await browser.close();
  }
}

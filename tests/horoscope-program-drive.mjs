/**
 * Browser contract for the Phase 1 horoscope program.
 *
 *   npm run build
 *   OUT_DIR=/tmp/horoscope-program node tests/horoscope-program-drive.mjs
 *
 * Point ZODIACS_TEST_BASE_URL at an existing preview to skip spawning one.
 */
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';
import { startStreamedPreview } from './visual/streamed-preview.mjs';

const OUT = process.env.OUT_DIR ?? null;
const CHROMIUM = await findChromium();
const DAILY = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
const PROGRAM = JSON.parse(await readFile(new URL('../src/data/horoscope-program.json', import.meta.url), 'utf8'));
const LONG_CHART_NAME = 'AChartNameThatKeepsGoingWithoutAnyBreakOpportunityForTheEntireMobileViewport';
const DAILY_FOR_YOU_MOVERS = new Set(['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']);
const MAJOR_ASPECT_ANGLES = [0, 60, 90, 120, 180];

function quietAriesLongitude() {
  const sky = DAILY.bodies.filter((body) => DAILY_FOR_YOU_MOVERS.has(body.body));
  const candidates = Array.from({ length: 300 }, (_, index) => index / 10).map((lon) => {
    const nearestOrb = Math.min(...sky.flatMap((body) => {
      const rawSeparation = Math.abs(body.lon - lon) % 360;
      const separation = rawSeparation > 180 ? 360 - rawSeparation : rawSeparation;
      return MAJOR_ASPECT_ANGLES.map((angle) => Math.abs(separation - angle));
    }));
    return { lon, nearestOrb };
  });
  const best = candidates.sort((a, b) => b.nearestOrb - a.nearestOrb)[0];
  if (!best || best.nearestOrb <= 3) {
    throw new Error(`No deterministic quiet Aries fixture exists for ${DAILY.date}.`);
  }
  return best.lon;
}

const RETURNING_PROFILE = {
  version: 1,
  settings: { houseSystem: 'whole' },
  charts: [{
    id: 'phase1-returning-aries',
    name: 'Fixture chart',
    createdAt: '2026-07-11T00:00:00.000Z',
    updatedAt: '2026-07-11T00:00:00.000Z',
    birth: { date: '1990-01-01', time: '12:00', timeKnown: true, place: null },
    summary: {
      engineVersion: 'fixture',
      utcISO: '1990-01-01T12:00:00.000Z',
      houseSystem: 'whole',
      bodies: DAILY.bodies.map((body) => ({
        body: body.body,
        lon: body.body === 'Sun' ? 20.2 : body.lon,
        retrograde: body.retrograde === true,
      })),
      angles: { asc: 290, mc: 200 },
      flags: [],
    },
  }],
};
const THREE_HIT_MOBILE_PROFILE = {
  ...RETURNING_PROFILE,
  charts: [{ ...RETURNING_PROFILE.charts[0], id: 'phase1-mobile-active', name: LONG_CHART_NAME }],
};
const QUIET_MOBILE_PROFILE = {
  ...RETURNING_PROFILE,
  charts: [{
    ...RETURNING_PROFILE.charts[0],
    id: 'phase1-mobile-quiet',
    name: LONG_CHART_NAME,
    summary: {
      ...RETURNING_PROFILE.charts[0].summary,
      bodies: [{ body: 'Sun', lon: quietAriesLongitude(), retrograde: false }],
      angles: null,
    },
  }],
};
const tomorrowDate = PROGRAM.signs[0].readings.tomorrow.period.from;
// The Moon's name as the pages print it, from the program's own receipts. From 1 January 2027 daily.json keeps the
// engine's name and the edition uses the site's rule (src/lib/edition-moon.ts), so the two differ on some days.
const moonPhaseOn = (date) => PROGRAM.evidence.find((receipt) => (
  receipt.id === `fact:${date}:body:moon:1200z`
))?.moonPhase;
const TODAY_MOON_PHASE = moonPhaseOn(DAILY.date);
const TOMORROW_MOON_PHASE = moonPhaseOn(tomorrowDate);
if (!TODAY_MOON_PHASE || !TOMORROW_MOON_PHASE) throw new Error('The horoscope program names no Moon phase for today or tomorrow');

// Today, This week and This month form the period switch; Tomorrow, Love,
// Career and the year (with the week and month again) are the "More for"
// list under the reading. Every canonical period stays one link away.
const SWITCH = [
  ['Today', ''],
  ['This week', 'weekly'],
  ['This month', 'monthly'],
];
const PERIOD_SUFFIXES = ['', 'tomorrow', 'weekly', 'monthly', 'love', 'career', '2027'];

const ROUTES = [
  { key: 'daily', sign: 'aries', name: 'Aries', suffix: '', title: 'daily horoscope', active: 'Today', minWords: 90 },
  { key: 'tomorrow', sign: 'taurus', name: 'Taurus', suffix: 'tomorrow', title: 'tomorrow horoscope', active: 'Tomorrow', minWords: 90 },
  { key: 'weekly', sign: 'libra', name: 'Libra', suffix: 'weekly', title: 'weekly horoscope', active: 'This week', minWords: 200 },
  { key: 'monthly', sign: 'cancer', name: 'Cancer', suffix: 'monthly', title: 'monthly horoscope', active: 'This month', minWords: 250 },
  { key: 'love', sign: 'scorpio', name: 'Scorpio', suffix: 'love', title: 'love horoscope', active: 'Love', minWords: 60 },
  { key: 'career', sign: 'capricorn', name: 'Capricorn', suffix: 'career', title: 'career horoscope', active: 'Career', minWords: 60 },
  { key: 'year', sign: 'pisces', name: 'Pisces', suffix: '2027', title: '2027 horoscope', active: 'Pisces in 2027', minWords: 1_200 },
].map((route) => ({
  ...route,
  path: `/horoscopes/${route.sign}/${route.suffix ? `${route.suffix}/` : ''}`,
  heading: `${route.name} ${route.title}`,
}));

const VIEWPORTS = [
  { key: 'desktop', width: 1280, height: 900, deviceScaleFactor: 1, hasTouch: false },
  { key: 'mobile', width: 360, height: 800, deviceScaleFactor: 2, hasTouch: true },
];

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

function countWords(value) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function safeName(value) {
  return value.replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
}

async function installLayoutShiftObserver(page) {
  await page.addInitScript(() => {
    globalThis.__zdxProgramLayoutShifts = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) globalThis.__zdxProgramLayoutShifts.push(entry.value);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

async function inspectReturningDailyForYou(browser, baseURL) {
  const context = await browser.newContext({
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 1280, height: 1400 },
  });
  const page = await context.newPage();
  try {
    await installLayoutShiftObserver(page);
    await page.addInitScript((value) => {
      localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
    }, RETURNING_PROFILE);
    await page.goto('/horoscopes/aries/', { waitUntil: 'networkidle' });
    // DailyForYou hydrates with client:visible, and the reading now fills the
    // first screen above it. Bring its reserved block into view first.
    await page.locator('.dfy').first().scrollIntoViewIfNeeded();
    await page.waitForSelector('.dfy:not(.dfy--placeholder)');
    const evidence = await page.evaluate(() => new Promise((resolveEvidence) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const block = document.querySelector('.dfy:not(.dfy--placeholder)');
        resolveEvidence({
          cls: globalThis.__zdxProgramLayoutShifts.reduce((sum, value) => sum + value, 0),
          height: block?.getBoundingClientRect().height ?? 0,
          prepaintHint: document.documentElement.hasAttribute('data-dfy-saved-chart'),
        });
      }));
    }));
    check(
      'daily returning chart: DailyForYou hydration has exactly zero CLS',
      evidence.cls === 0,
      `${evidence.cls} · ${evidence.height}px block`,
    );
    check(
      'daily returning chart: matching Sun-sign prepaint hint is present',
      evidence.prepaintHint,
      String(evidence.prepaintHint),
    );
    check(
      'daily returning chart: personalized lines replace the placeholder',
      await page.locator('.dfy--placeholder').count() === 0
        && await page.locator('.dfy__lines li').count() === 3,
    );
  } finally {
    await context.close();
  }
}

async function inspectReturningDailyForYouMobile(browser, baseURL, fixtureProfile, state, expectedContacts) {
  const context = await browser.newContext({
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 360, height: 1800 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await installLayoutShiftObserver(page);
    await page.addInitScript((value) => {
      localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
    }, fixtureProfile);
    await page.goto('/horoscopes/aries/', { waitUntil: 'networkidle' });
    await page.locator('.dfy').first().scrollIntoViewIfNeeded();
    await page.waitForSelector(`.dfy${state === 'quiet' ? ':has(.dfy__quiet)' : ':has(.dfy__lines)'}`);
    const evidence = await page.evaluate(() => new Promise((resolveEvidence) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const block = document.querySelector('.dfy:not(.dfy--placeholder)');
        const stamp = block.querySelector('.dfy__stamp');
        const body = block.querySelector('.dfy__body');
        const bodyLast = body.lastElementChild;
        const blockStyle = getComputedStyle(block);
        const stampStyle = getComputedStyle(stamp);
        resolveEvidence({
          cls: globalThis.__zdxProgramLayoutShifts.reduce((sum, value) => sum + value, 0),
          pageWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          viewportWidth: innerWidth,
          blockHeight: block.getBoundingClientRect().height,
          blockMinHeight: blockStyle.minHeight,
          bodyBottomGap: body.getBoundingClientRect().bottom - bodyLast.getBoundingClientRect().bottom,
          bodyClientHeight: body.clientHeight,
          bodyScrollHeight: body.scrollHeight,
          stampTitle: stamp.getAttribute('title'),
          stampText: stamp.textContent.trim(),
          stampOverflow: stampStyle.overflow,
          stampTextOverflow: stampStyle.textOverflow,
          stampRight: stamp.getBoundingClientRect().right,
          blockRight: block.getBoundingClientRect().right,
        });
      }));
    }));
    check(`DailyForYou 360px ${state}: hydration has exactly zero CLS`, evidence.cls === 0, JSON.stringify(evidence));
    check(
      `DailyForYou 360px ${state}: resolved card has no outer fallback reservation or dead body tail`,
      // 'auto' as a grid item, '0px' in block flow: either way, no reservation.
      ['auto', '0px'].includes(evidence.blockMinHeight)
        && Math.abs(evidence.bodyBottomGap) <= 1
        && evidence.bodyScrollHeight <= evidence.bodyClientHeight + 1,
      JSON.stringify(evidence),
    );
    check(
      `DailyForYou 360px ${state}: long saved-chart name is accessibly contained`,
      evidence.stampTitle === `${LONG_CHART_NAME} · ${DAILY.date}`
        && evidence.stampText === `Saved chart · ${DAILY.date}`
        && evidence.stampOverflow === 'hidden'
        && evidence.stampTextOverflow === 'ellipsis'
        && evidence.stampRight <= evidence.blockRight + 0.5,
      JSON.stringify(evidence),
    );
    check(
      `DailyForYou 360px ${state}: page has no horizontal overflow`,
      evidence.pageWidth <= evidence.viewportWidth,
      `${evidence.pageWidth}/${evidence.viewportWidth}`,
    );
    check(
      `DailyForYou 360px ${state}: expected contact state renders`,
      await page.locator('.dfy__lines li').count() === expectedContacts
        && (state === 'quiet' ? await page.locator('.dfy__quiet').isVisible() : true),
    );
    if (OUT) await page.screenshot({ path: `${OUT}/daily-for-you-returning-${state}-360.png`, fullPage: true });
  } finally {
    await context.close();
  }
}

async function inspectHubFocusRing(browser, baseURL) {
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto('/horoscopes/', { waitUntil: 'networkidle' });
    const summary = page.locator('.horo-method summary');
    await summary.focus();
    const ring = await summary.evaluate((node) => {
      const style = getComputedStyle(node);
      return { color: style.outlineColor, style: style.outlineStyle, width: style.outlineWidth };
    });
    const focusRingPass = ring.color === 'rgb(238, 241, 247)'
      && ring.style !== 'none'
      && Number.parseFloat(ring.width) >= 2;
    check(
      'horoscopes hub: focus-visible disclosure uses the high-contrast ink ring',
      focusRingPass,
      JSON.stringify(ring),
    );
  } finally {
    await context.close();
  }
}

/** The English hub: twelve paintings, discs and readings on one dial (src/components/HoroscopeDial.astro). */
const SIGN_SLUGS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const DIAL_STATE = () => {
  const dial = document.querySelector('[data-horo-dial]');
  const reading = dial.querySelector('.horo-dial__sign[data-on]');
  const scroll = dial.querySelector('[data-dial-scroll]');
  // The painting on top, if it has been drawn, and the word standing in the line's small window.
  const wall = [...dial.querySelectorAll('.horo-dial__wall picture')].filter((node) => getComputedStyle(node).visibility === 'visible').at(-1);
  const line = dial.querySelector('.horo-dial__drum')?.getBoundingClientRect();
  const word = line && [...dial.querySelectorAll('.horo-dial__drum b')].find((node) => {
    const own = node.getBoundingClientRect();
    return Math.abs(own.top + own.height / 2 - line.top - line.height / 2) < 3;
  });
  return {
    painted: wall?.querySelector('img').naturalWidth ? wall.dataset.sign : null,
    about: !line || reading.textContent.includes(` is about ${word?.textContent}.`),
    sign: reading.dataset.sign,
    // A reading is seen when every part of it is.
    seen: [...dial.querySelectorAll('.horo-dial__sign')].filter((node) => [node, ...node.children].every((part) => getComputedStyle(part).visibility === 'visible')).map((node) => node.dataset.sign).join(),
    chosen: [...dial.querySelectorAll('[role="tab"][aria-selected="true"]')].map((tab) => tab.id).join(),
    focus: document.activeElement.id,
    left: scroll.scrollLeft,
    note: [...dial.querySelectorAll('.horo-dial__note > *')].filter((node) => getComputedStyle(node).visibility === 'visible').map((node) => node.textContent).join(),
    button: reading.querySelector('.btn').getBoundingClientRect().top + scrollY,
    // The disc in the middle is the one drawn largest.
    largest: [...dial.querySelectorAll('.horo-dial__disc > *')].reduce((a, b) => (b.getBoundingClientRect().width > a.getBoundingClientRect().width ? b : a)).parentElement.id,
    season: dial.dataset.season,
  };
};

/** Swiped before its script arrived: the dial has to take the reader from where they left it. */
async function inspectEarlySwipe(browser, baseURL) {
  for (const [name, storage, opened, note] of [
    ['guest', {}, null, 'Swipe or tap to find your sign'],
    ['remembered Leo', { 'zodiacs:today-sun-sign:v1': 'leo' }, 'leo', 'Back to Leo'],
  ]) {
    const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    let release;
    const held = new Promise((resolve) => { release = resolve; });
    let asked = 0;
    await page.route(/\/_astro\/HoroscopeDial\.[^/]+\.js$/u, async (route) => { asked += 1; await held; await route.continue(); });
    await page.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    }, storage);
    await page.goto('/horoscopes/', { waitUntil: 'commit' });
    await page.locator('[data-dial-back]').waitFor({ state: 'attached' });
    const [from, to] = await page.evaluate(() => {
      const scroll = document.querySelector('[data-dial-scroll]');
      const start = Math.round(scroll.scrollLeft / 64);
      const end = start < 6 ? start + 3 : start - 3;
      scroll.scrollLeft = end * 64;
      return [start, end];
    });
    release();
    await page.locator('[data-horo-dial][data-live]').waitFor();
    const painting = page.locator(`.horo-dial__wall picture[data-sign="${SIGN_SLUGS[to]}"] img`);
    const drawn = await painting.evaluate((img) => new Promise((resolve) => {
      const done = () => resolve(img.naturalWidth > 0);
      if (img.complete && img.naturalWidth) done(); else { img.addEventListener('load', done, { once: true }); setTimeout(done, 8_000); }
    }));
    await page.waitForLoadState('networkidle');
    const state = await page.evaluate(DIAL_STATE);
    check(`dial ${name}: a swipe before the script arrives keeps its sign and gets its painting`, asked === 1 && drawn
      && (!opened || SIGN_SLUGS[from] === opened) && state.seen === SIGN_SLUGS[to] && state.note === note, JSON.stringify({ asked, drawn, from, to, ...state }));
    await context.close();
  }
}

async function openDial(browser, baseURL, { storage = {}, reducedMotion = 'no-preference', javaScriptEnabled = true, width = 390, isMobile = width < 920, block, before } = {}) {
  const context = await browser.newContext({
    baseURL, reducedMotion, javaScriptEnabled, viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: width < 920, isMobile,
  });
  const page = await context.newPage();
  const paintings = [];
  // The discs on the dial, and what had come by the time the first of them was asked for.
  const discs = [];
  const come = [];
  // The code that reads a saved chart.
  const chartCode = [];
  const pathOf = (request) => new URL(request.url()).pathname;
  page.on('request', (request) => {
    const asked = pathOf(request).match(/^\/assets\/sign-art\/(.+)$/u);
    if (asked) paintings.push(asked[1]);
    const disc = pathOf(request).match(/^\/assets\/zodiac-icons\/128\/(\w+)\.\w+$/u);
    if (disc) discs.push({ sign: disc[1], after: come.join(' ') });
    if (/\/_astro\/(?:dial-sign|read-store|visit-navigation)\./u.test(pathOf(request))) chartCode.push(pathOf(request));
  });
  page.on('requestfinished', (request) => {
    if (pathOf(request).startsWith('/assets/sign-art/')) come.push(pathOf(request).split('/').at(-1).split('-')[0]);
  });
  if (block) await page.route(block, (route) => route.abort());
  await before?.(page);
  if (javaScriptEnabled) {
    await installLayoutShiftObserver(page);
    await page.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    }, storage);
  }
  await page.goto('/horoscopes/', { waitUntil: 'networkidle' });
  if (javaScriptEnabled && width < 920) await page.locator('[data-horo-dial][data-live]').waitFor();
  return { context, page, paintings, discs, chartCode };
}

async function inspectDial(browser, baseURL) {
  // A reader this device knows nothing about.
  {
    const { context, page, paintings, discs, chartCode } = await openDial(browser, baseURL);
    const first = await page.evaluate(DIAL_STATE);
    check('dial guest: fetches none of the code that reads a chart', chartCode.length === 0, chartCode.join(' '));
    check('dial guest: the twelve discs come in zodiac order, after the painting', discs.map(({ sign }) => sign).join() === SIGN_SLUGS.join()
      && discs[0].after === first.season && await page.locator('.horo-dial__disc img').evaluateAll((nodes) => nodes.every((node) => node.naturalWidth > 0)), JSON.stringify(discs));
    check('dial guest: opens on the sign of the season, one reading shown', first.sign === first.season && first.seen === first.season && first.chosen === `dial-${first.season}`
      && first.painted === first.season && first.about, JSON.stringify(first));
    check('dial guest: says how to find a sign', first.note === 'Swipe or tap to find your sign', first.note);
    check('dial guest: only the season\'s painting is fetched before a touch', paintings.length === 1 && paintings[0].startsWith(`${first.season}-`), paintings.join(' '));
    const at = SIGN_SLUGS.indexOf(first.season);
    const beside = at < 6 ? at + 2 : at - 2;
    await page.locator('[role="tab"]').nth(beside).tap();
    await page.waitForFunction((sign) => document.querySelector('.horo-dial__sign[data-on]').dataset.sign === sign, SIGN_SLUGS[beside]);
    await page.waitForFunction((left) => Math.abs(document.querySelector('[data-dial-scroll]').scrollLeft - left) < 1, beside * 64);
    await page.waitForFunction((sign) => document.querySelector(`.horo-dial__wall picture[data-sign="${sign}"] img`).naturalWidth > 0, SIGN_SLUGS[beside]);
    await page.evaluate(() => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
    const tapped = await page.evaluate(DIAL_STATE);
    check('dial guest: a tap brings its sign, reading and painting to the middle', tapped.seen === SIGN_SLUGS[beside] && tapped.chosen === `dial-${SIGN_SLUGS[beside]}`
      && tapped.largest === tapped.chosen && tapped.painted === SIGN_SLUGS[beside] && tapped.about, JSON.stringify({ ...tapped, paintings }));
    check('dial guest: the button stays where it was', Math.abs(tapped.button - first.button) < 1, `${first.button} ${tapped.button}`);
    await page.keyboard.press('End');
    const end = await page.evaluate(DIAL_STATE);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    const taurus = await page.evaluate(DIAL_STATE);
    check('dial guest: the arrow keys, Home and End turn it with the focus', end.sign === 'pisces' && end.focus === 'dial-pisces' && taurus.sign === 'taurus' && taurus.focus === 'dial-taurus', JSON.stringify([end, taurus]));
    await page.keyboard.press('Alt+ArrowRight');
    await page.keyboard.press('Control+End');
    check('dial guest: leaves the browser its own shortcuts', (await page.evaluate(DIAL_STATE)).sign === 'taurus');
    check('dial guest: turning it stores no sign', await page.evaluate(() => localStorage.getItem('zodiacs:today-sun-sign:v1')) === null);
    check('dial guest: exactly zero CLS', await page.evaluate(() => globalThis.__zdxProgramLayoutShifts.reduce((sum, value) => sum + value, 0)) === 0);
    const fit = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, window: innerWidth }));
    check('dial guest: no horizontal overflow', fit.page <= fit.window + 1, JSON.stringify(fit));
    if (OUT) await page.screenshot({ path: `${OUT}/horoscopes-dial.png` });
    // The narrowest phone, with text twice the size.
    await page.setViewportSize({ width: 320, height: 700 });
    const cut = await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      return [...document.querySelectorAll('.horo-dial__sign :is(h2, nav a)')].filter((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const { left, right } = range.getBoundingClientRect();
        // Not innerWidth: a phone zooms out to what sticks out, and that grows with it.
        return left < 0 || right > document.documentElement.clientWidth;
      }).map((node) => node.textContent);
    });
    check('dial guest: large text keeps every sign\'s name and links on the screen', cut.length === 0, cut.join(', '));
    await context.close();
  }
  {
    // A browser can paint while the page still comes in: the sign's name stands where it stays before its dates have come,
    // and the button, the three links and the last line are drawn once they are whole.
    // Not as a phone: there Chrome counts no move of the first half second, when the viewport tag sets the window's size.
    const proxy = await startStreamedPreview(baseURL, (path, html) => {
      if (path !== '/horoscopes/') return [];
      const reading = html.indexOf(`id="reading-${html.match(/data-season="(\w+)"/u)[1]}"`);
      const button = html.indexOf('>', html.indexOf('<a class="btn', reading)) + 1;
      const links = html.indexOf('<nav', button);
      const weekly = html.indexOf('</a>', links) + '</a>'.length;
      const why = html.indexOf('</span>', html.indexOf('class="horo-dial__why"', weekly)) + '</span>'.length;
      return [html.indexOf('</h2>', reading) + '</h2>'.length, button, links, weekly, html.indexOf('</a>', weekly) + '</a>'.length, why];
    });
    try {
      const { context, page } = await openDial(browser, proxy.origin, { isMobile: false });
      const slow = await page.evaluate(() => ({ cls: globalThis.__zdxProgramLayoutShifts.reduce((sum, value) => sum + value, 0),
        painted: performance.getEntriesByName('first-contentful-paint')[0].startTime < performance.getEntriesByType('navigation')[0].responseEnd }));
      check('dial guest: drawn while the page still comes in, exactly zero CLS', slow.painted && slow.cls === 0, JSON.stringify(slow));
      await context.close();
    } finally {
      await proxy.close();
    }
  }

  // A remembered sign, and a saved chart that names one: the same pictures in the same order, whichever sign it is.
  const asked = [];
  for (const [name, storage, sign] of [
    ['remembered Leo', { 'zodiacs:today-sun-sign:v1': 'leo' }, 'leo'],
    ['remembered Pisces', { 'zodiacs:today-sun-sign:v1': 'pisces' }, 'pisces'],
    ['saved Aries chart', { 'zodiacs.profile.v1': JSON.stringify({
      ...RETURNING_PROFILE, charts: [{ ...RETURNING_PROFILE.charts[0], relationship: 'self' }],
    }) }, 'aries'],
  ]) {
    const { context, page, paintings, discs, chartCode } = await openDial(browser, baseURL, { storage });
    await page.locator('[data-horo-dial][data-note="own"]').waitFor();
    const own = await page.evaluate(DIAL_STATE);
    check(`dial ${name}: opens on the reader's own sign`, own.seen === sign && own.note === 'Your sign' && own.about, JSON.stringify(own));
    await page.waitForLoadState('networkidle');
    const signs = paintings.map((file) => file.split('-')[0]);
    asked.push([...[...paintings].sort(), ...discs.map(({ sign }) => sign), ...[...chartCode].sort()].join(' '));
    check(`dial ${name}: fetches the code that reads a chart, with a chart or with only a sign`, chartCode.length > 0, chartCode.join(' '));
    check(`dial ${name}: fetches all twelve paintings, once, in zodiac order after the season's`,
      signs.join() === [own.season, ...SIGN_SLUGS.filter((slug) => slug !== own.season)].join(), signs.join(' '));
    check(`dial ${name}: exactly zero CLS`, await page.evaluate(() => globalThis.__zdxProgramLayoutShifts.reduce((sum, value) => sum + value, 0)) === 0);
    const away = SIGN_SLUGS.indexOf(sign) < 6 ? SIGN_SLUGS.indexOf(sign) + 2 : SIGN_SLUGS.indexOf(sign) - 2;
    await page.locator('[role="tab"]').nth(away).tap();
    const back = page.locator('[data-dial-back]');
    await back.waitFor({ state: 'visible' });
    const reach = await back.evaluate((node) => {
      const own = node.getBoundingClientRect();
      const more = getComputedStyle(node, '::before');
      return own.height - Number.parseFloat(more.top) - Number.parseFloat(more.bottom);
    });
    check(`dial ${name}: the way back is easy to hit`, reach >= 44, String(reach));
    await back.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction((slug) => document.querySelector('[data-horo-dial]').dataset.note === 'own'
      && document.querySelector('.horo-dial__sign[data-on]').dataset.sign === slug, sign);
    check(`dial ${name}: offers the way back to it, and the focus goes with it`,
      await page.evaluate((slug) => document.activeElement?.id === `dial-${slug}`, sign));
    await context.close();
  }
  check('dial: three readers with different signs make the same requests', new Set(asked).size === 1, asked.join(' | '));

  // The page stays open while a chart is saved, taken away and given back, and while a sign is remembered on another page.
  {
    const { context, page, chartCode } = await openDial(browser, baseURL);
    const profile = JSON.stringify({ ...RETURNING_PROFILE, charts: [{ ...RETURNING_PROFILE.charts[0], relationship: 'self' }] });
    const stands = (sign, note) => page.waitForFunction(([slug, says]) => document.querySelector('[data-horo-dial]').dataset.note === says
      && document.querySelector('.horo-dial__sign[data-on]').dataset.sign === slug, [sign, note], { timeout: 5_000 }).then(() => true, () => false);
    const { season } = await page.evaluate(DIAL_STATE);
    const keep = (value) => page.evaluate((saved) => {
      if (saved) localStorage.setItem('zodiacs.profile.v1', saved); else localStorage.removeItem('zodiacs.profile.v1');
      dispatchEvent(new Event('zodiacs:profile'));
    }, value);
    await keep(profile);
    check('dial: a chart saved while the page is open turns it to its sign', await stands('aries', 'own') && chartCode.length > 0, chartCode.join(' '));
    await keep(null);
    check('dial: a chart taken away takes its sign along', await stands(season, 'find'));
    await keep(profile);
    check('dial: the same chart given back returns to its sign', await stands('aries', 'own'));
    await keep(null);
    await stands(season, 'find');
    await page.locator('[role="tab"]').nth(4).tap();
    await stands('leo', 'find');
    await page.evaluate(() => {
      localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    check('dial: coming back after remembering a sign on its own page says it is theirs', await stands('leo', 'own'), JSON.stringify(await page.evaluate(DIAL_STATE)));
    await context.close();
  }

  {
    const { context, page } = await openDial(browser, baseURL, { reducedMotion: 'reduce' });
    await page.locator('[role="tab"]').nth(7).focus();
    await page.locator('[role="tab"]').nth(7).press('Enter');
    const jumped = await page.evaluate(DIAL_STATE);
    check('dial reduced motion: a tap jumps', jumped.sign === 'scorpio' && jumped.left === 7 * 64, JSON.stringify(jumped));
    await context.close();
  }
  {
    const { context, page } = await openDial(browser, baseURL, { javaScriptEnabled: false });
    check('dial without JavaScript: one reading is shown, with its links', await page.locator('.horo-dial__sign:visible').count() === 1
      && await page.locator('.horo-dial__sign:visible a:visible').count() === 4 && await page.locator('.horo-dial__why:visible').count() === 1);
    check('dial without JavaScript: no dial that cannot turn, and all twelve links', !await page.locator('[role="tablist"]').isVisible()
      && await page.locator('.horo-picker a:visible').count() === 12);
    await context.close();
  }
  {
    const { context, page, paintings } = await openDial(browser, baseURL);
    await page.emulateMedia({ media: 'print' });
    check('dial: on paper the page is its list of twelve', !await page.locator('.horo-dial').isVisible()
      && await page.locator('.horo-grid .horo-card:visible').count() === 12);
    check('dial: a phone fetches no picture for the cards it does not show', paintings.every((name) => !/-1200\.webp$/u.test(name))
      && !await page.locator('.horo-card img').evaluateAll((nodes) => nodes.some((node) => node.currentSrc)), paintings.join(' '));
    await context.close();
  }
  await inspectWideDial(browser, baseURL);
  {
    const { context, page, discs } = await openDial(browser, baseURL, { block: '**/assets/sign-art/**' });
    check('dial: without its painting the discs still come', discs.map(({ sign }) => sign).join() === SIGN_SLUGS.join()
      && await page.locator('.horo-dial__disc img').evaluateAll((nodes) => nodes.every((node) => node.naturalWidth > 0)), JSON.stringify(discs));
    await context.close();
  }
}

/** On a wide screen all twelve discs stand in one row under one large painting. */
async function inspectWideDial(browser, baseURL) {
  for (const [width, height] of [[1440, 900], [1280, 720], [920, 700]]) {
    const name = `dial ${width}px`;
    const { context, page, paintings, discs } = await openDial(browser, baseURL, { width });
    await page.setViewportSize({ width, height });
    await page.locator('[data-horo-dial][data-live]').waitFor();
    const wide = () => page.evaluate(() => {
      const box = (node) => node.getBoundingClientRect();
      const dial = document.querySelector('[data-horo-dial]');
      const reading = dial.querySelector('.horo-dial__sign[data-on]');
      const tabs = [...dial.querySelectorAll('[role="tab"]')].map(box);
      const shown = [...reading.children].filter((node) => !node.matches('.sr-only') && node.checkVisibility());
      // In a low window the last line, how much birth detail was used, stands beside "Today is about" instead.
      const parts = shown.filter((node) => innerHeight > 760 || !node.matches('.horo-dial__why')).map(box);
      const name = document.createRange();
      name.selectNodeContents(reading.querySelector('h2'));
      return {
        inWindow: box(dial).bottom <= innerHeight && tabs[0].left >= 0 && tabs[11].right <= innerWidth && document.documentElement.scrollWidth <= innerWidth,
        inOrder: parts.every((part, index) => index === 0 || part.top >= parts[index - 1].top) && Math.max(...shown.map((node) => box(node).bottom)) <= Math.min(...tabs.map((tab) => tab.top)),
        named: [...dial.querySelectorAll('[role="tab"]')].every((tab) => getComputedStyle(tab, '::after').content.includes(tab.dataset.name)),
        clear: name.getBoundingClientRect().right <= innerWidth * 0.58,
      };
    });
    const opened = { ...await page.evaluate(DIAL_STATE), ...await wide() };
    // The page's own painting comes first and alone; the discs after it; the twelve in the list as they come near.
    check(`${name}: opens on the season's sign, its painting drawn, all twelve signs named in a row inside the window`,
      opened.sign === opened.season && opened.painted === opened.season && opened.seen === opened.season && opened.largest === `dial-${opened.season}` && opened.about
        && opened.inWindow && opened.inOrder && opened.named && opened.clear && opened.note === ''
        && new RegExp(`^${opened.season}-\\d+\\.avif$`, 'u').test(paintings[0]) && discs.map(({ sign }) => sign).slice(0, 12).join() === SIGN_SLUGS.join(), JSON.stringify({ ...opened, paintings }));

    const from = SIGN_SLUGS.indexOf(opened.season);
    const to = (from + 5) % 12;
    const settled = (sign) => page.waitForFunction((slug) => {
      const shown = [...document.querySelectorAll('.horo-dial__wall picture')].filter((node) => getComputedStyle(node).visibility === 'visible');
      return document.querySelector('.horo-dial__sign[data-on]').dataset.sign === slug && shown.length === 1 && shown[0].dataset.sign === slug;
    }, sign, { timeout: 8_000 }).then(() => true, () => false);
    await page.locator('[role="tab"]').nth(to).click();
    const came = await settled(SIGN_SLUGS[to]);
    const clicked = { ...await page.evaluate(DIAL_STATE), ...await wide() };
    check(`${name}: a click brings up the sign, its painting over the last one, and the button stays put`,
      came && clicked.seen === SIGN_SLUGS[to] && clicked.painted === SIGN_SLUGS[to] && clicked.chosen === `dial-${SIGN_SLUGS[to]}` && clicked.about && clicked.inOrder
        && Math.abs(clicked.button - opened.button) < 0.6, JSON.stringify(clicked));
    await page.keyboard.press('ArrowRight');
    const next = SIGN_SLUGS[Math.min(11, to + 1)];
    const keyed = await settled(next);
    await page.keyboard.press('End');
    check(`${name}: the arrow keys and End go along the row, the focus with them`, keyed && await settled('pisces')
      && (await page.evaluate(DIAL_STATE)).focus === 'dial-pisces', next);
    const [first, last] = await Promise.all([1, 6].map((index) => page.locator('[role="tab"]').nth(index).boundingBox()));
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 24 });
    await page.mouse.up();
    check(`${name}: with the button held the row follows the pointer`, await settled('libra') && (await page.evaluate(DIAL_STATE)).largest === 'dial-libra');
    await context.close();
  }
  {
    // One words-and-paintings card for each sign further down, and nothing said twice about how to choose.
    const { context, page } = await openDial(browser, baseURL, { width: 1440 });
    const cards = page.locator('.horo-grid .horo-card');
    await cards.last().scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    check('dial 1440px: under it, a card with its painting for each of the twelve', await cards.count() === 12
      && await cards.evaluateAll((nodes) => nodes.every((node) => node.innerText.trim().split('\n').length >= 4 && node.querySelector('img').getBoundingClientRect().width > 200))
      && !await page.locator('.horo-picker').isVisible());
    await context.close();
  }
  {
    const { context, page } = await openDial(browser, baseURL, { width: 1440, storage: { 'zodiacs:today-sun-sign:v1': 'leo' } });
    await page.locator('[data-horo-dial][data-note="own"]').waitFor();
    const own = await page.evaluate(DIAL_STATE);
    await page.locator('[role="tab"]').nth(0).click();
    await page.locator('[data-horo-dial][data-note="back"]').waitFor();
    const away = await page.evaluate(DIAL_STATE);
    await page.locator('[data-dial-back]').click();
    await page.locator('[data-horo-dial][data-note="own"]').waitFor();
    check('dial 1440px: a remembered sign opens it, and is one click away from any other', own.sign === 'leo' && own.note === 'Your sign'
      && away.sign === 'aries' && away.note === 'Back to Leo' && (await page.evaluate(DIAL_STATE)).focus === 'dial-leo', JSON.stringify({ own, away }));
    // Narrowed to a phone's width and back, it keeps its sign.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.querySelector('[data-dial-scroll]').scrollLeft === 4 * 64);
    const narrow = await page.evaluate(DIAL_STATE);
    await page.setViewportSize({ width: 1440, height: 844 });
    await page.waitForFunction(() => document.querySelector('.horo-dial__disc[aria-selected="true"] .sign-icon').getBoundingClientRect().width > 70);
    check('dial: it keeps its sign as the window narrows and widens', narrow.sign === 'leo' && narrow.seen === 'leo' && (await page.evaluate(DIAL_STATE)).painted === 'leo', JSON.stringify(narrow));
    await context.close();
  }
  {
    const { context, page } = await openDial(browser, baseURL, { width: 1440, reducedMotion: 'reduce' });
    await page.locator('[role="tab"]').nth(2).click();
    const still = await page.evaluate(DIAL_STATE);
    check('dial 1440px reduced motion: the sign changes at once', still.sign === 'gemini' && still.largest === 'dial-gemini', JSON.stringify(still));
    // In a low window too no disc, however far it is raised, stands on a word of its sign's reading.
    const covered = [];
    for (const [width, height] of [[1366, 768], [1366, 650], [1280, 720], [1280, 620], [1024, 700], [920, 600]]) {
      await page.setViewportSize({ width, height });
      for (const index of [0, 1, 2, 3]) {
        await page.locator('[role="tab"]').nth(index).click();
        covered.push(...await page.evaluate(() => {
          const reading = document.querySelector('.horo-dial__sign[data-on]');
          const words = [...reading.querySelectorAll('h2, header p, .horo-dial__line, .btn, nav a, .horo-dial__why span')].filter((node) => node.checkVisibility()).map((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return [node, node.matches('a') ? node.getBoundingClientRect() : range.getBoundingClientRect()];
          });
          return [...document.querySelectorAll('.horo-dial__disc .sign-icon')].flatMap((disc) => {
            const one = disc.getBoundingClientRect();
            return words.filter(([, two]) => one.left < two.right && one.right > two.left && one.top < two.bottom && one.bottom > two.top)
              .map(([node]) => `${innerWidth}x${innerHeight} ${reading.dataset.sign}: ${node.textContent.trim().slice(0, 30)}`);
          });
        }));
      }
    }
    check('dial: in a low window too no raised disc stands on the reading', covered.length === 0, covered.slice(0, 4).join(' | '));
    await context.close();
  }
  {
    // From midnight UTC until the day's own edition is out the page names the edition's date. In a low window the label stands beside that line.
    const { context, page } = await openDial(browser, baseURL, {
      width: 1280, reducedMotion: 'reduce', storage: { 'zodiacs:today-sun-sign:v1': 'taurus' },
      before: (target) => target.clock.install({ time: new Date(Date.parse(`${PROGRAM.anchorDate}T06:00:00Z`) + 86_400_000) }),
    });
    const crossed = [];
    for (const [width, height] of [[1280, 720], [1440, 760], [920, 700], [1280, 900]]) {
      await page.setViewportSize({ width, height });
      crossed.push(...await page.evaluate(() => {
        const lines = ['.horo-hero h1', '.horo-hero .dateline', '.horo-dial__about > :first-child', '.horo-dial__drum', '.horo-dial__own', ...['h2', 'header p', '.horo-dial__line', '.btn', 'nav', '.horo-dial__why'].map((part) => `.horo-dial__sign[data-on] ${part}`)]
          .map((selector) => document.querySelector(selector)).filter((node) => node.checkVisibility({ visibilityProperty: true })).map((node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return [node.textContent.trim().slice(0, 30), node.matches('.horo-dial__drum') ? node.getBoundingClientRect() : range.getBoundingClientRect()];
          });
        return lines.flatMap(([one, a], index) => lines.slice(index + 1)
          .filter(([, b]) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4)
          .map(([two]) => `${innerWidth}x${innerHeight} ${one} / ${two}`));
      }));
    }
    const about = (await page.locator('.horo-dial__about > :first-child').textContent()).trim();
    check('dial: a day later no line stands on another, the label in a low window included', /^\w+ \d{1,2} is about$/u.test(about) && crossed.length === 0, `${about} | ${crossed.join(' | ')}`);
    await context.close();
  }
  {
    // A saved chart alone names the reader's sign a moment after the page: its painting is the first on the wall all the same.
    const { context, page } = await openDial(browser, baseURL, {
      width: 1440,
      storage: { 'zodiacs.profile.v1': JSON.stringify({ ...RETURNING_PROFILE, charts: [{ ...RETURNING_PROFILE.charts[0], relationship: 'self' }] }) },
      before: async (target) => {
        await target.route('**/assets/sign-art/aries-*', async (route) => { await new Promise((resolve) => setTimeout(resolve, 700)); await route.continue(); });
        await target.addInitScript(() => {
          globalThis.__wall = [];
          const look = () => {
            const seen = [...document.querySelectorAll('.horo-dial__wall picture')].filter((node) => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
            for (const node of seen) if (globalThis.__wall.at(-1) !== node.dataset.sign) globalThis.__wall.push(node.dataset.sign);
            requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        });
      },
    });
    await page.locator('[data-horo-dial][data-note="own"]').waitFor();
    await page.waitForTimeout(900);
    const wall = await page.evaluate(() => globalThis.__wall);
    check('dial 1440px: a saved chart alone opens it on its own painting, with no other sign\'s before it', wall.join() === 'aries' && (await page.evaluate(DIAL_STATE)).sign === 'aries', wall.join(' '));
    await context.close();
  }
  {
    // The painting of a sign that failed while the pointer stood on its disc still gives way when the sign is chosen.
    const { context, page } = await openDial(browser, baseURL, { width: 1440, block: '**/assets/sign-art/cancer-*' });
    await page.locator('#dial-cancer').hover();
    await page.waitForLoadState('networkidle');
    await page.locator('#dial-cancer').click();
    const gone = await page.waitForFunction(() => [...document.querySelectorAll('.horo-dial__wall picture')].filter((node) => getComputedStyle(node).visibility === 'visible').map((node) => node.dataset.sign).join() === 'cancer', null, { timeout: 5_000 }).then(() => true, () => false);
    check('dial 1440px: a painting that never comes does not leave another sign\'s in its place', gone);
    await context.close();
  }
}

async function inspectStaleEditionLabels(browser, baseURL) {
  const staleInstant = new Date(`${PROGRAM.anchorDate}T12:00:00.000Z`);
  staleInstant.setUTCDate(staleInstant.getUTCDate() + 1);
  const editionLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${PROGRAM.anchorDate}T00:00:00.000Z`));
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 900, height: 1000 },
  });
  await context.addInitScript((fixedInstant) => {
    const NativeDate = Date;
    class FixedDate extends NativeDate {
      constructor(...args) {
        super(...(args.length ? args : [fixedInstant]));
      }

      static now() {
        return new NativeDate(fixedInstant).getTime();
      }
    }
    globalThis.Date = FixedDate;
  }, staleInstant.toISOString());

  try {
    for (const route of [
      { path: '/today/', scope: '.today-page', name: 'today brief' },
      { path: '/horoscopes/', scope: '[data-edition-content]', name: 'horoscope hub' },
      { path: '/horoscopes/aries/', scope: '.program[data-edition-content]', name: 'daily sign' },
    ]) {
      const page = await context.newPage();
      try {
        await page.goto(route.path, { waitUntil: 'networkidle' });
        await page.waitForFunction(() => document.documentElement.dataset.editionState === 'dated');
        await page.evaluate(() => new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        }));
        const text = await page.locator(route.scope).innerText();
        check(
          `${route.name}: prior-day edition is marked dated`,
          await page.locator('html[data-edition-state="dated"]').count() === 1,
        );
        check(
          `${route.name}: prior-day edition never presents relative Today copy`,
          !/\btoday(?:[’']s)?\b/iu.test(text) && text.includes(editionLabel),
          text.match(/.{0,35}\btoday(?:[’']s)?\b.{0,35}/iu)?.[0] ?? 'dated copy shown',
        );
      } finally {
        await page.close();
      }
    }
  } finally {
    await context.close();
  }
}

async function inspectEditionMidnightRollover(browser, baseURL) {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 900, height: 1000 },
  });
  const page = await context.newPage();
  const editionLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${PROGRAM.anchorDate}T00:00:00.000Z`));

  try {
    // Leave enough frozen-clock headroom for slower CI navigation before the
    // deliberate rollover; a 500 ms margin made this probe timing-dependent.
    await page.clock.install({ time: new Date(`${PROGRAM.anchorDate}T23:59:50.000Z`) });
    await page.goto('/today/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.documentElement.dataset.editionState === 'current');
    await page.waitForSelector('[data-today-state="empty"]');
    await page.clock.fastForward(11_000);
    await page.waitForFunction(() => document.documentElement.dataset.editionState === 'dated');
    await page.locator('.today-page').evaluate((scope) => {
      const probe = document.createElement('p');
      probe.dataset.rolloverProbe = 'true';
      probe.setAttribute('aria-label', 'Today’s hydrated label');
      probe.textContent = 'Today’s hydrated note';
      scope.append(probe);
    });
    await page.waitForFunction((label) => {
      const probe = document.querySelector('[data-rollover-probe]');
      return probe?.textContent?.includes(label)
        && probe.getAttribute('aria-label')?.includes(label);
    }, editionLabel);
    const probe = page.locator('[data-rollover-probe]');
    const [text, ariaLabel] = await Promise.all([
      probe.innerText(),
      probe.getAttribute('aria-label'),
    ]);
    check(
      'today brief: open page changes from current to dated at UTC midnight',
      await page.locator('html[data-edition-state="dated"]').count() === 1,
    );
    check(
      'today brief: post-rollover hydrated text and labels are dated',
      [text, ariaLabel ?? ''].every((value) => (
        value.includes(editionLabel) && !/\btoday(?:[’']s)?\b/iu.test(value)
      )),
      `${text} · ${ariaLabel ?? ''}`,
    );
  } finally {
    await context.close();
  }
}

async function inspectDailyForYouChunkFailure(browser, baseURL) {
  const context = await browser.newContext({
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 1280, height: 900 },
    // The production worker precaches hashed Astro chunks. Block it here so
    // this probe exercises a real network failure instead of a cached module.
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  try {
    let blockedChunkRequests = 0;
    await page.addInitScript((value) => {
      localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
    }, RETURNING_PROFILE);
    await page.route(/DailyForYou[^/]*\.js(?:\?.*)?$/u, async (route) => {
      blockedChunkRequests += 1;
      await route.abort();
    });
    await page.goto('/horoscopes/aries/', { waitUntil: 'networkidle' });
    const fallback = page.locator('.dfy--placeholder');
    // DailyForYou hydrates with client:visible. Move the reserved fallback into
    // view so this probe actually requests—and blocks—the island chunk.
    await fallback.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    check(
      'daily island failure: the DailyForYou chunk was blocked by the harness',
      blockedChunkRequests > 0,
      String(blockedChunkRequests),
    );
    check(
      'daily island failure: the reserved saved-chart fallback stays visible and useful',
      await fallback.isVisible()
        && (await fallback.innerText()).includes('Your Sun-sign reading is ready above'),
    );
  } finally {
    await context.close();
  }
}

async function checkStaticHtml(baseURL, route) {
  const response = await fetch(`${baseURL}${route.path}`);
  const html = await response.text();
  const canonical = `https://zodiacs.org${route.path}`;

  check(`${route.key}: static response is 200`, response.status === 200, String(response.status));
  check(`${route.key}: heading is present in initial HTML`, html.includes(route.heading));
  check(
    `${route.key}: canonical is present in initial HTML`,
    html.includes(`rel="canonical" href="${canonical}"`),
    canonical,
  );
  check(`${route.key}: shared reading is server-rendered`, html.includes('class="program__reading'));
  check(`${route.key}: sky behind the reading is server-rendered`, html.includes('class="program__sky"'));
  if (route.key === 'daily') {
    check(`${route.key}: sky strip includes the current Moon phase`, html.includes(TODAY_MOON_PHASE));
  }
  if (route.key === 'tomorrow') {
    check(`${route.key}: sky strip includes tomorrow’s Moon phase`, html.includes(TOMORROW_MOON_PHASE));
  }
  check(
    `${route.key}: sign hero art is present in initial HTML`,
    html.includes(`/assets/sign-art/${route.sign}-1200.webp`),
  );
  check(
    `${route.key}: hero art is preloaded from the document head`,
    new RegExp(`<link[^>]+rel="preload"[^>]+as="image"[^>]+imagesrcset="[^"]*/assets/sign-art/${route.sign}-720\\.webp`).test(html),
  );
  check(`${route.key}: period navigation is present in initial HTML`, /class="[^"]*\bprogram__periods\b/.test(html));
  check(`${route.key}: more periods are present in initial HTML`, html.includes('class="program__more"'));
  const wheelSurface = { daily: 'today', year: 'year' }[route.key] ?? route.key;
  const wheelPath = `/horoscopes/${route.sign}/sky-wheel-${wheelSurface}.svg`;
  check(
    `${route.key}: the wheel of the edition sky is a lazy, sized image`,
    new RegExp(`<img[^>]+src="${wheelPath}"[^>]+width="462"[^>]+height="462"[^>]+alt="The sky at noon UTC[^"]+"[^>]+loading="lazy"`).test(html),
    wheelPath,
  );
  const wheelResponse = await fetch(`${baseURL}${wheelPath}`);
  const wheelSvg = await wheelResponse.text();
  check(
    `${route.key}: the wheel SVG is built by the shared Wheel and loads nothing else`,
    wheelResponse.status === 200
      && /^image\/svg\+xml/.test(wheelResponse.headers.get('content-type') ?? '')
      && wheelSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')
      && wheelSvg.includes('class="wheel"')
      && (wheelSvg.match(/<image href="data:image\/webp;base64,/g) ?? []).length === 12
      && !/href="\//.test(wheelSvg),
    `${wheelResponse.status} · ${wheelSvg.length} bytes`,
  );
  check(`${route.key}: the Zodiac Games strip is not on the reading`, !html.includes('race-ramp'));
  check(
    `${route.key}: sign feed is discoverable in the document head`,
    new RegExp(`<link[^>]+rel="alternate"[^>]+type="application/rss\\+xml"[^>]+href="/feeds/horoscopes/${route.sign}\\.xml"`).test(html),
  );
}

async function inspectRenderedPage(page, route, viewportKey) {
  const response = await page.goto(route.path, {
    waitUntil: 'networkidle',
  });
  check(`${route.key} ${viewportKey}: browser response is 200`, response?.status() === 200, String(response?.status()));

  const canonical = `https://zodiacs.org${route.path}`;
  const canonicalNode = page.locator('link[rel="canonical"]');
  const canonicalHref = await canonicalNode.count() > 0 ? await canonicalNode.getAttribute('href') : null;
  check(
    `${route.key} ${viewportKey}: canonical URL is exact`,
    canonicalHref === canonical,
    canonicalHref ?? 'missing',
  );
  const headingNode = page.locator('h1').first();
  const headingText = await headingNode.count() > 0 ? (await headingNode.innerText()).trim() : '';
  check(
    `${route.key} ${viewportKey}: expected heading renders`,
    headingText === route.heading,
    headingText || 'missing',
  );

  const artNode = page.locator('.program__hero .artframe img');
  const art = await artNode.count() === 1 ? await artNode.evaluate((image) => ({
    src: image.getAttribute('src'),
    current: new URL(image.currentSrc).pathname,
    loading: image.getAttribute('loading'),
    priority: image.getAttribute('fetchpriority'),
    width: image.getAttribute('width'),
    height: image.getAttribute('height'),
    alt: image.getAttribute('alt'),
  })) : null;
  check(
    `${route.key} ${viewportKey}: hero uses the sign art in the cinematic frame`,
    art?.src === `/assets/sign-art/${route.sign}-1200.webp?v=vespro` && Boolean(art?.alt),
    JSON.stringify(art),
  );
  check(
    `${route.key} ${viewportKey}: hero art loads first, at a reserved size`,
    art?.loading === 'eager' && art?.priority === 'high' && art?.width === '1200' && art?.height === '800',
    JSON.stringify(art),
  );
  check(
    `${route.key} ${viewportKey}: hero art selects a published derivative`,
    [`/assets/sign-art/${route.sign}-720.webp`, `/assets/sign-art/${route.sign}-1200.webp`].includes(art?.current ?? ''),
    art?.current ?? 'missing',
  );

  const signFeed = page.locator(
    `head link[rel="alternate"][type="application/rss+xml"][href="/feeds/horoscopes/${route.sign}.xml"]`,
  );
  check(
    `${route.key} ${viewportKey}: head advertises the matching sign feed`,
    await signFeed.count() === 1,
  );

  const skyStrip = page.locator('.program__sky');
  check(
    `${route.key} ${viewportKey}: the sky behind the reading lists one to four planets`,
    await skyStrip.count() === 1
      && await skyStrip.locator('.program__sky-marker').count() >= 1
      && await skyStrip.locator('.program__sky-marker').count() <= 4,
  );
  if (route.key === 'daily') {
    check(
      `${route.key} ${viewportKey}: sky strip exposes the current Moon phase`,
      (await skyStrip.innerText()).includes(TODAY_MOON_PHASE),
      await skyStrip.innerText(),
    );
  }
  if (route.key === 'tomorrow') {
    check(
      `${route.key} ${viewportKey}: sky strip exposes tomorrow’s Moon phase`,
      (await skyStrip.innerText()).includes(TOMORROW_MOON_PHASE),
      await skyStrip.innerText(),
    );
  }
  const markerCopy = await skyStrip.locator('.program__sky-marker').evaluateAll((markers) => markers.map((marker) => ({
    label: (marker.querySelector('.mono')?.textContent ?? '').trim(),
    value: (marker.querySelector('time, strong')?.textContent ?? '').trim(),
  })));
  check(
    `${route.key} ${viewportKey}: marker values do not repeat their labels`,
    markerCopy.every(({ label, value }) => !value.toLocaleLowerCase('en').startsWith(`${label.toLocaleLowerCase('en')} `)),
    JSON.stringify(markerCopy),
  );
  const skyAnimation = await skyStrip.evaluate((node) => getComputedStyle(node, '::before').animationName);
  check(
    `${route.key} ${viewportKey}: reduced motion removes the sky-line drift`,
    skyAnimation === 'none',
    skyAnimation,
  );

  // A label set as edition text reads "Today" while the edition is the day's
  // and its dated form ("Oct 16") once a day has passed. Either is right, so
  // a correctly dated label is compared by the current form it carries.
  const linkFacts = (links) => links.map((link) => {
    const shown = (link.querySelector('.program__more-label')?.textContent ?? link.textContent ?? '').trim();
    const edition = link.querySelector('[data-edition-text]');
    return {
      text: edition && shown === edition.getAttribute('data-edition-dated')?.trim()
        ? edition.getAttribute('data-edition-current') ?? shown
        : shown,
      href: link.getAttribute('href'),
      current: link.getAttribute('aria-current'),
    };
  });
  const switchLinks = await page.locator('.program__periods a').evaluateAll(linkFacts);
  const moreLinks = await page.locator('.program__more a').evaluateAll(linkFacts);
  const periodLinks = [...switchLinks, ...moreLinks];
  const expectedSwitch = SWITCH.map(([label, suffix]) => ({
    text: label,
    href: `/horoscopes/${route.sign}/${suffix ? `${suffix}/` : ''}`,
  }));
  check(
    `${route.key} ${viewportKey}: the period switch is Today, This week and This month`,
    JSON.stringify(switchLinks.map(({ text, href }) => ({ text, href }))) === JSON.stringify(expectedSwitch),
    JSON.stringify(switchLinks),
  );
  const reachable = new Set(periodLinks.map(({ href }) => href));
  check(
    `${route.key} ${viewportKey}: period navigation reaches all seven canonical periods`,
    PERIOD_SUFFIXES.every((suffix) => reachable.has(`/horoscopes/${route.sign}/${suffix ? `${suffix}/` : ''}`)),
    JSON.stringify([...reachable]),
  );
  check(
    `${route.key} ${viewportKey}: one period is marked current`,
    periodLinks.filter(({ current }) => current === 'page').length === 1
      && periodLinks.find(({ current }) => current === 'page')?.text === route.active
      && periodLinks.find(({ current }) => current === 'page')?.href === route.path,
    JSON.stringify(periodLinks.filter(({ current }) => current === 'page')),
  );
  // A phone has the twelve signs once, after the reading; a wide screen has them beside the periods as well.
  const phone = page.viewportSize().width < 920;
  const signLinks = page.locator(phone ? '.program__signs a' : 'nav[aria-label="Switch sign"] a');
  const signRail = await signLinks.evaluateAll((links) => links.filter((link) => link.checkVisibility()).map((link) => ({
    href: link.getAttribute('href'),
    current: link.getAttribute('aria-current'),
  })));
  if (phone) {
    const title = await page.locator('h1').evaluate((node) => node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight));
    check(`${route.key} ${viewportKey}: the title stands on one line, so the date over it stays off the figure`, Math.round(title) === 1, String(title));
  }
  check(
    `${route.key} ${viewportKey}: the sign switch keeps the period for all twelve signs`,
    signRail.length === 12
      && signRail.every(({ href }) => href?.endsWith(`/${route.suffix ? `${route.suffix}/` : ''}`))
      && signRail.filter(({ current }) => current === 'page').map(({ href }) => href).join() === route.path,
    JSON.stringify(signRail),
  );

  const readingNode = page.locator('.program__reading');
  const readingText = await readingNode.count() > 0 ? await readingNode.innerText() : '';
  const words = countWords(readingText);
  check(
    `${route.key} ${viewportKey}: complete editorial reading renders`,
    words >= route.minWords,
    `${words} words / ${route.minWords} minimum`,
  );
  const sourceNode = page.locator('.program__basis');
  const sourceSummary = sourceNode.locator('summary');
  check(
    `${route.key} ${viewportKey}: astrology details stay out of the primary reading`,
    await sourceNode.count() === 1 && !await sourceNode.evaluate((node) => node.hasAttribute('open')),
  );
  check(
    `${route.key} ${viewportKey}: evidence disclosure is keyboard and touch reachable`,
    (await sourceSummary.innerText()).includes('Behind this reading'),
  );
  await sourceSummary.click();
  const sourceText = await sourceNode.innerText();
  check(
    `${route.key} ${viewportKey}: evidence and method remain available on demand`,
    await sourceNode.evaluate((node) => node.hasAttribute('open'))
      && sourceText.includes('Read our method and sources'),
  );

  const layout = await page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    return {
      viewport: innerWidth,
      root: root.scrollWidth,
      body: body.scrollWidth,
      periodClient: document.querySelector('.program__periods')?.clientWidth ?? 0,
      periodScroll: document.querySelector('.program__periods')?.scrollWidth ?? 0,
      periodRight: document.querySelector('.program__periods')?.getBoundingClientRect().right ?? Infinity,
    };
  });
  check(
    `${route.key} ${viewportKey}: page has no horizontal overflow`,
    Math.max(layout.root, layout.body) <= layout.viewport + 1,
    JSON.stringify(layout),
  );
  if (viewportKey === 'mobile') {
    check(
      `${route.key} mobile: the period switch fits the screen without scrolling`,
      layout.periodScroll <= layout.periodClient + 1 && layout.periodRight <= layout.viewport,
      JSON.stringify(layout),
    );
  }

  if (OUT) {
    await page.screenshot({ path: `${OUT}/${safeName(`${route.key}-${viewportKey}`)}.png`, fullPage: true });
  }
}

async function inspectNoJavaScript(browser, baseURL, route) {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 900, height: 800 },
  });
  const page = await context.newPage();
  try {
    const response = await page.goto(route.path, { waitUntil: 'networkidle' });
    const readingNode = page.locator('.program__reading');
    const readingText = await readingNode.count() > 0 ? await readingNode.innerText() : '';
    check(`${route.key} no-JavaScript: response is 200`, response?.status() === 200, String(response?.status()));
    check(
      `${route.key} no-JavaScript: heading remains visible`,
      await page.getByRole('heading', { level: 1, name: route.heading, exact: true }).isVisible(),
    );
    check(
      `${route.key} no-JavaScript: editorial copy remains visible`,
      await readingNode.isVisible() && countWords(readingText) >= route.minWords,
    );
    check(
      `${route.key} no-JavaScript: sky facts remain visible`,
      await page.locator('.program__sky').isVisible()
        && await page.locator('.program__sky-marker').count() >= 1,
    );
    const noJsHrefs = new Set(await page.locator('.program__periods a, .program__more a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href'))));
    check(
      `${route.key} no-JavaScript: native period links remain available`,
      await page.locator('.program__periods a').count() === SWITCH.length
        && PERIOD_SUFFIXES.every((suffix) => noJsHrefs.has(`/horoscopes/${route.sign}/${suffix ? `${suffix}/` : ''}`)),
    );
    const basis = page.locator('.program__basis');
    await basis.locator('summary').click();
    check(
      `${route.key} no-JavaScript: astrology disclosure remains usable`,
      await basis.evaluate((node) => node.hasAttribute('open'))
        && (await basis.innerText()).includes('Read our method and sources'),
    );
    check(
      `${route.key} no-JavaScript: page is not a loading shell`,
      readingText.length > 0 && !/\bloading\b/i.test(readingText),
    );
  } finally {
    await context.close();
  }
}

async function inspectKeyboardAndDefaultMotion(browser, baseURL) {
  const route = ROUTES[0];
  const context = await browser.newContext({
    baseURL,
    reducedMotion: 'no-preference',
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  try {
    await page.goto(route.path, { waitUntil: 'networkidle' });
    const skyStrip = page.locator('.program__sky');
    const skyAnimation = await skyStrip.evaluate((node) => getComputedStyle(node, '::before').animationName);
    check(
      'daily keyboard: default motion keeps the restrained sky-line drift',
      skyAnimation !== 'none',
      skyAnimation,
    );

    const summary = page.locator('.program__basis summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    check(
      'daily keyboard: Enter opens the native evidence disclosure',
      await page.locator('.program__basis').evaluate((node) => node.hasAttribute('open')),
    );

    const tomorrow = page.locator('.program__more a', { hasText: 'Tomorrow' });
    await tomorrow.focus();
    await Promise.all([
      page.waitForURL('**/horoscopes/aries/tomorrow/'),
      page.keyboard.press('Enter'),
    ]);
    check(
      'daily keyboard: Enter follows the period navigation',
      new URL(page.url()).pathname === '/horoscopes/aries/tomorrow/',
      page.url(),
    );
  } finally {
    await context.close();
  }
}

await withPreview({ port: 4409 }, async (baseURL) => {
  if (OUT) await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({
    executablePath: CHROMIUM,
    args: STABLE_CHROMIUM_ARGS,
  });
  try {
    for (const route of ROUTES) await checkStaticHtml(baseURL, route);

    for (const viewport of VIEWPORTS) {
      const context = await browser.newContext({
        baseURL,
        reducedMotion: 'reduce',
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: viewport.deviceScaleFactor,
        hasTouch: viewport.hasTouch,
      });
      for (const route of ROUTES) {
        const page = await context.newPage();
        const runtimeErrors = [];
        page.on('pageerror', (error) => runtimeErrors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error') runtimeErrors.push(message.text());
        });
        try {
          await inspectRenderedPage(page, route, viewport.key);
          check(
            `${route.key} ${viewport.key}: no browser runtime errors`,
            runtimeErrors.length === 0,
            runtimeErrors.slice(0, 3).join(' | '),
          );
        } finally {
          await page.close();
        }
      }
      await context.close();
    }

    for (const route of ROUTES) await inspectNoJavaScript(browser, baseURL, route);
    await inspectKeyboardAndDefaultMotion(browser, baseURL);
    await inspectReturningDailyForYou(browser, baseURL);
    await inspectReturningDailyForYouMobile(browser, baseURL, THREE_HIT_MOBILE_PROFILE, 'active', 3);
    await inspectReturningDailyForYouMobile(browser, baseURL, QUIET_MOBILE_PROFILE, 'quiet', 0);
    await inspectDailyForYouChunkFailure(browser, baseURL);
    await inspectHubFocusRing(browser, baseURL);
    await inspectDial(browser, baseURL);
    await inspectEarlySwipe(browser, baseURL);
    await inspectStaleEditionLabels(browser, baseURL);
    await inspectEditionMidnightRollover(browser, baseURL);
  } finally {
    await browser.close();
  }
});

let failures = 0;
for (const result of results) {
  if (!result.ok) failures += 1;
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ` · ${result.detail}` : ''}`);
}
console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

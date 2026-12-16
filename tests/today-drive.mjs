/**
 * Drive /today/ against the static preview.
 *
 *   npm run build
 *   OUT_DIR=/tmp/today-shots npm run test:today:browser
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startStreamedPreview } from './visual/streamed-preview.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';
import { quietSunFixture } from './visual/quiet-sun-fixture.mjs';
import { withFullLevel } from './level-fixture.mjs';

const OUT = process.env.OUT_DIR ?? null;
const CHROMIUM = await findChromium();
const manifest = JSON.parse(await readFile(
  new URL('../src/data/daily-publication-manifest.json', import.meta.url),
  'utf8',
));
const daily = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
const QUIET_SUN = quietSunFixture(daily);

const profile = {
  version: 1,
  settings: { houseSystem: 'whole' },
  charts: [{
    id: 'today-drive',
    name: 'Fixture chart',
    relationship: 'self',
    createdAt: '2026-07-11T00:00:00.000Z',
    updatedAt: '2026-07-11T00:00:00.000Z',
    birth: { date: '1990-01-01', time: '12:00', timeKnown: true, place: null },
    summary: {
      engineVersion: 'fixture',
      utcISO: '1990-01-01T12:00:00.000Z',
      houseSystem: 'whole',
      // These positions deliberately make several contacts with the committed
      // daily snapshot while containing no birth details beyond the local fixture.
      bodies: [
        { body: 'Sun', lon: 20.2, retrograde: false },
        { body: 'Moon', lon: 213.1, retrograde: false },
        { body: 'Mercury', lon: 51.1, retrograde: false },
        { body: 'Venus', lon: 93.1, retrograde: false },
        { body: 'Mars', lon: 279.7, retrograde: false },
        { body: 'Jupiter', lon: 302.7, retrograde: false },
        { body: 'Saturn', lon: 104.6, retrograde: false },
        { body: 'Uranus', lon: 244.3, retrograde: false },
        { body: 'Neptune', lon: 184.4, retrograde: false },
        { body: 'Pluto', lon: 124.6, retrograde: false },
      ],
      angles: { asc: 290, mc: 200 },
      flags: [],
    },
  }],
};

const LONG_CHART_NAME = 'AChartNameThatKeepsGoingWithoutAnyBreakOpportunityForTheEntireMobileViewport';
const threeHitMobileProfile = {
  ...profile,
  charts: [{ ...profile.charts[0], id: 'today-drive-mobile-active', name: LONG_CHART_NAME }],
};
const quietMobileProfile = {
  ...profile,
  charts: [{
    ...profile.charts[0],
    id: 'today-drive-mobile-quiet',
    name: LONG_CHART_NAME,
    summary: {
      ...profile.charts[0].summary,
      bodies: [{ body: 'Sun', lon: QUIET_SUN.longitude, retrograde: false }],
      angles: null,
    },
  }],
};

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

async function newTodayPage(browser, options) {
  const page = await browser.newPage(options);
  return page;
}

async function observeLayoutShifts(page) {
  await page.addInitScript(() => {
    globalThis.__zdxLayoutShifts = [];
    globalThis.__zdxLayoutShiftDetails = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          globalThis.__zdxLayoutShifts.push(entry.value);
          globalThis.__zdxLayoutShiftDetails.push({
            value: entry.value,
            startTime: entry.startTime,
            readyState: document.readyState,
            fonts: document.fonts.status,
            sources: entry.sources.map(({ node, previousRect, currentRect }) => ({
              node: node ? { tag: node.nodeName, id: node.id, class: node.getAttribute?.('class') } : null,
              previousRect: previousRect.toJSON(),
              currentRect: currentRect.toJSON(),
            })),
          });
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

async function measuredCls(page) {
  await page.evaluate(() => new Promise((resolvePaint) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolvePaint()));
  }));
  const cls = await page.evaluate(() => globalThis.__zdxLayoutShifts.reduce((sum, value) => sum + value, 0));
  if (cls !== 0) {
    const failureDir = OUT ?? 'tests/visual/artifacts/today';
    await mkdir(failureDir, { recursive: true });
    const shifts = await page.evaluate(() => globalThis.__zdxLayoutShiftDetails);
    await writeFile(`${failureDir}/layout-shifts-${Date.now()}.json`, JSON.stringify(shifts, null, 2));
  }
  return cls;
}

async function inspectReturningMobile(BASE, browser, fixtureProfile, state, expectedContacts, scenario = state) {
  const page = await newTodayPage(browser, {
    // Tall enough that content after the card participates in the CLS impact
    // region; a placeholder collapse cannot hide below the fold.
    viewport: { width: 360, height: 1800 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await observeLayoutShifts(page);
  await page.addInitScript(({ savedProfile }) => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(savedProfile));
    localStorage.setItem('zodiacs.today.v1', JSON.stringify({
      version: 1,
      count: 364,
      lastOpenedUtcDay: yesterday,
    }));
  }, { savedProfile: fixtureProfile });
  await page.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await page.waitForSelector(`.today-reading--${state}`);
  const evidence = await page.evaluate(() => new Promise((resolveEvidence) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const reading = document.querySelector('.today-reading--resolved');
      const chartName = document.querySelector('.today-reading__chart-name');
      const body = reading.querySelector('.focus-reading');
      const bodyLast = body.querySelector('.focus-actions');
      const details = reading.querySelector('.today-private');
      const streak = document.querySelector('.today-streak');
      const count = document.querySelector('.today-streak__count');
      const unit = document.querySelector('.today-streak > span');
      const readingStyle = getComputedStyle(reading);
      const chartNameStyle = getComputedStyle(chartName);
      resolveEvidence({
        cls: globalThis.__zdxLayoutShifts.reduce((sum, value) => sum + value, 0),
        pageWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        viewportWidth: innerWidth,
        readingHeight: reading.getBoundingClientRect().height,
        readingMinHeight: readingStyle.minHeight,
        bodyBottomGap: body.getBoundingClientRect().bottom - bodyLast.getBoundingClientRect().bottom,
        readingBottomGap: reading.getBoundingClientRect().bottom - details.getBoundingClientRect().bottom,
        chartNameTitle: chartName.getAttribute('title'),
        chartNameOverflow: chartNameStyle.overflow,
        chartNameTextOverflow: chartNameStyle.textOverflow,
        chartNameRight: chartName.getBoundingClientRect().right,
        headingRight: chartName.parentElement.getBoundingClientRect().right,
        streakText: count.textContent.trim(),
        streakLabel: streak.getAttribute('aria-label'),
        countRight: count.getBoundingClientRect().right,
        unitLeft: unit.getBoundingClientRect().left,
      });
    }));
  }));
  if (evidence.cls !== 0) {
    const failureDir = OUT ?? 'tests/visual/artifacts/today';
    await mkdir(failureDir, { recursive: true });
    const shifts = await page.evaluate(() => globalThis.__zdxLayoutShiftDetails);
    await writeFile(`${failureDir}/returning-${scenario}-360-layout-shifts.json`, JSON.stringify(shifts, null, 2));
  }
  check(`360px returning ${scenario}: hydration has exactly zero CLS`, evidence.cls === 0, JSON.stringify(evidence));
  check(
    `360px returning ${scenario}: resolved reading has no outer fallback reservation or dead tail`,
    evidence.readingMinHeight === '0px'
      && evidence.bodyBottomGap <= 1
      && evidence.readingBottomGap <= 1,
    JSON.stringify(evidence),
  );
  check(
    `360px returning ${scenario}: long saved-chart name stays inside its heading`,
    evidence.chartNameTitle === LONG_CHART_NAME
      && evidence.chartNameOverflow === 'hidden'
      && evidence.chartNameTextOverflow === 'ellipsis'
      && evidence.chartNameRight <= evidence.headingRight + 0.5,
    JSON.stringify(evidence),
  );
  check(
    `360px returning ${scenario}: page has no horizontal overflow`,
    evidence.pageWidth <= evidence.viewportWidth,
    `${evidence.pageWidth}/${evidence.viewportWidth}`,
  );
  check(
    `360px returning ${scenario}: a 365-day streak has a collision-free digit lane`,
    evidence.streakText === '365'
      && evidence.streakLabel === '365 day streak'
      && evidence.countRight <= evidence.unitLeft,
    JSON.stringify(evidence),
  );
  check(
    `360px returning ${scenario}: expected contact state renders`,
    await page.locator('.today-lines li').count() === expectedContacts
      && await page.locator('.focus-deck .focus-note').isVisible()
      && await page.locator('.focus-deck .focus-why summary').isVisible()
      && await page.locator('.focus-days button[aria-pressed=true]').count() === 1
      && await page.locator('.focus-days button').count() === 5
      && await page.locator('.focus-why').textContent().then(text => text.includes('° from exact') === (state === 'active')),
  );
  if (OUT) await page.screenshot({ path: `${OUT}/today-returning-${scenario}-360.png`, fullPage: true });
  await page.close();
}

async function drive(BASE, browser) {
  if (OUT) await mkdir(OUT, { recursive: true });
  // The tall viewport keeps the SSR reading grid inside the impact region, so
  // a returning-user collapse cannot hide below the fold and evade CLS.
  const desktop = await newTodayPage(browser, { viewport: { width: 1440, height: 1400 } });
  await observeLayoutShifts(desktop);
  await desktop.addInitScript((value) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
  }, profile);
  let apiRequests = 0;
  await desktop.route('**/api/**', (route) => {
    apiRequests += 1;
    return route.abort();
  });
  await desktop.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await desktop.waitForSelector('[data-today-state="chart"]');
  await desktop.waitForTimeout(2_100);
  check(
    'Today geometry stays free of proactive Guide popovers',
    await desktop.locator('.zguide-invite').count() === 0,
  );
  const savedChartHeight = await desktop.locator('.today-reading').evaluate((node) => node.getBoundingClientRect().height);
  const savedChartCls = await measuredCls(desktop);
  check('saved-chart hydration has exactly zero CLS', savedChartCls === 0, `${savedChartCls} · ${savedChartHeight}px reading`);
  check('saved chart renders a real brief', await desktop.locator('.today-lines li').count() >= 2);
  check('saved chart replaces the Sun-sign baseline', await desktop.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 0);
  check('brief makes no backend requests', apiRequests === 0, `${apiRequests} requests`);
  await desktop.context().setOffline(true);
  check('rendered brief remains available offline', await desktop.locator('.today-lines').isVisible());
  await desktop.context().setOffline(false);
  if (OUT) await desktop.screenshot({ path: `${OUT}/today-1440.png`, fullPage: true });
  await desktop.close();

  const failedMainIsland = await newTodayPage(browser, { viewport: { width: 900, height: 1400 } });
  await observeLayoutShifts(failedMainIsland);
  let failedMainAborts = 0;
  let resolveFailedMainRetry;
  let rejectFailedMainRetry;
  const failedMainRetry = new Promise((resolve, reject) => {
    resolveFailedMainRetry = resolve;
    rejectFailedMainRetry = reject;
  });
  await failedMainIsland.context().route('**/_astro/TodayBrief.*.js*', (route) => {
    failedMainAborts += 1;
    if (failedMainAborts >= 2) resolveFailedMainRetry();
    return route.abort();
  });
  await failedMainIsland.addInitScript((value) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
  }, profile);
  await failedMainIsland.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const failedMainRetryTimeout = setTimeout(() => {
    rejectFailedMainRetry(new Error('TodayBrief retry was not intercepted within 3 seconds.'));
  }, 3_000);
  try {
    await failedMainRetry;
  } finally {
    clearTimeout(failedMainRetryTimeout);
  }
  const savedChartFallback = failedMainIsland.locator('.today-returning-chart-placeholder');
  const failedMainEvidence = {
    aborts: failedMainAborts,
    profilePresent: await failedMainIsland.evaluate(() => localStorage.getItem('zodiacs.profile.v1') !== null),
    savedChart: await failedMainIsland.locator('html').getAttribute('data-today-saved-chart'),
    chartSign: await failedMainIsland.locator('html').getAttribute('data-today-chart-sun-sign'),
    fallback: await savedChartFallback.isVisible(),
    aries: await failedMainIsland.locator('[data-today-chart-sun="aries"]').isVisible(),
    label: await failedMainIsland.getByText('Aries Sun-sign baseline', { exact: true }).isVisible(),
    link: await failedMainIsland.locator('[data-today-chart-sun="aries"] a[href="/horoscopes/aries/"]').isVisible(),
  };
  check(
    'failed Today island keeps a useful Aries Sun-sign baseline in the reserved shell',
    failedMainEvidence.aborts >= 2
      && failedMainEvidence.profilePresent
      && failedMainEvidence.savedChart === ''
      && failedMainEvidence.chartSign === 'aries'
      && failedMainEvidence.fallback
      && failedMainEvidence.aries
      && failedMainEvidence.label
      && failedMainEvidence.link,
    JSON.stringify(failedMainEvidence),
  );
  const failedMainCls = await measuredCls(failedMainIsland);
  check('failed Today island fallback has exactly zero CLS', failedMainCls === 0, String(failedMainCls));
  await failedMainIsland.close();

  const failedTransits = await newTodayPage(browser, { viewport: { width: 900, height: 1400 } });
  await observeLayoutShifts(failedTransits);
  const failedTransitsErrors = [];
  failedTransits.on('pageerror', (error) => failedTransitsErrors.push(error.message));
  await failedTransits.route('**/_astro/transits.*.js', (route) => route.abort());
  await failedTransits.addInitScript((value) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
  }, profile);
  await failedTransits.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await failedTransits.waitForFunction(() => (
    document.querySelector('.today-returning-chart-status.is-visible')
      && getComputedStyle(document.querySelector('.today-returning-chart-placeholder')).display !== 'none'
  ));
  check(
    'failed transit chunk keeps the compact Sun-sign baseline in the reserved shell',
    await failedTransits.locator('.today-returning-chart-placeholder').isVisible()
      && await failedTransits.locator('[data-today-chart-sun="aries"]').isVisible()
      && !await failedTransits.locator('.today-fallback').isVisible(),
  );
  check(
    'failed transit chunk explains the fallback without a broken page',
    await failedTransits.locator('.today-returning-chart-placeholder')
      .getByText('saved-chart comparison is temporarily unavailable', { exact: false }).isVisible()
      && failedTransitsErrors.length === 0,
    failedTransitsErrors.join(' | '),
  );
  const failedTransitsCls = await measuredCls(failedTransits);
  check('failed transit chunk has exactly zero CLS', failedTransitsCls === 0, String(failedTransitsCls));
  await failedTransits.close();

  const invalidProfile = await newTodayPage(browser, { viewport: { width: 900, height: 1000 } });
  const invalidProfileErrors = [];
  invalidProfile.on('pageerror', (error) => invalidProfileErrors.push(error.message));
  await invalidProfile.addInitScript(() => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify({
      version: 1,
      settings: { houseSystem: 'whole' },
      charts: [{ id: 'invalid-local-chart' }],
    }));
  });
  await invalidProfile.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await invalidProfile.waitForFunction(() => getComputedStyle(document.querySelector('.today-fallback')).display !== 'none');
  check(
    'invalid local profile never traps Today behind the chart placeholder',
    !await invalidProfile.locator('html').getAttribute('data-today-saved-chart')
      && await invalidProfile.locator('.today-fallback').isVisible()
      && invalidProfileErrors.length === 0,
    invalidProfileErrors.join(' | '),
  );
  await invalidProfile.close();

  const hintedInvalidProfile = await newTodayPage(browser, {
    viewport: { width: 360, height: 1800 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await observeLayoutShifts(hintedInvalidProfile);
  const hintedInvalidErrors = [];
  hintedInvalidProfile.on('pageerror', (error) => hintedInvalidErrors.push(error.message));
  await hintedInvalidProfile.addInitScript((validProfile) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify({
      ...validProfile,
      charts: [
        validProfile.charts[0],
        {
          id: 'newer-malformed-local-chart',
          name: 'Malformed newer chart',
          createdAt: '2026-07-12T00:00:00.000Z',
          updatedAt: '2026-07-12T00:00:00.000Z',
        },
      ],
    }));
  }, profile);
  await hintedInvalidProfile.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await hintedInvalidProfile.waitForSelector('[data-today-state="chart"]');
  const hintedInvalidCls = await measuredCls(hintedInvalidProfile);
  check(
    'hint-passing malformed newer chart falls back to the valid saved chart without collapsing',
    await hintedInvalidProfile.locator('html').getAttribute('data-today-saved-chart') === ''
      && await hintedInvalidProfile.locator('.today-reading--resolved').isVisible()
      && hintedInvalidErrors.length === 0,
    hintedInvalidErrors.join(' | '),
  );
  check(
    'hint-passing malformed profile has exactly zero CLS at tall 360px',
    hintedInvalidCls === 0,
    String(hintedInvalidCls),
  );
  await hintedInvalidProfile.close();

  const returningSign = await newTodayPage(browser, { viewport: { width: 900, height: 1400 } });
  await observeLayoutShifts(returningSign);
  await returningSign.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
  });
  await returningSign.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await returningSign.waitForFunction(() => (
    document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
      && document.querySelectorAll('#today-sun-sign-reading [data-today-sun-sign]').length === 12
  ));
  const returningSignCls = await measuredCls(returningSign);
  const returningSignShifts = await returningSign.evaluate(() => globalThis.__zdxLayoutShiftDetails);
  check('stored Sun-sign hydration has exactly zero CLS', returningSignCls === 0, JSON.stringify({ cls: returningSignCls, shifts: returningSignShifts }));
  if (returningSignCls !== 0) {
    const failureDir = OUT ?? 'tests/visual/artifacts/today';
    await mkdir(failureDir, { recursive: true });
    await writeFile(`${failureDir}/stored-sign-layout-shifts.json`, JSON.stringify(returningSignShifts, null, 2));
    await returningSign.screenshot({ path: `${failureDir}/stored-sign-layout-shift-900.png`, fullPage: true });
  }
  const returningSignState = await returningSign.evaluate(() => ({
    totalReadings: document.querySelectorAll('#today-sun-sign-reading [data-today-sun-sign]').length,
    visibleReadings: Array.from(document.querySelectorAll('#today-sun-sign-reading [data-today-sun-sign]'))
      .filter((node) => getComputedStyle(node).display !== 'none')
      .map((node) => node.getAttribute('data-today-sun-sign')),
    selectedHref: document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') ?? null,
  }));
  check(
    'stored Sun sign preserves the SSR readings and restores only Leo visibly',
    returningSignState.totalReadings === 12
      && returningSignState.visibleReadings.length === 1
      && returningSignState.visibleReadings[0] === 'leo'
      && returningSignState.selectedHref === '#today-sun-sign-leo',
    JSON.stringify(returningSignState),
  );
  await returningSign.close();

  const empty = await newTodayPage(browser, { viewport: { width: 900, height: 1400 } });
  const emptyPersonalizationRequests = [];
  empty.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (/^\/_astro\/(?:transits|compat)\.[^/]+\.js$/.test(pathname)) {
      emptyPersonalizationRequests.push(pathname);
    }
  });
  await observeLayoutShifts(empty);
  await empty.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await empty.waitForSelector('[data-today-state="empty"]');
  const emptyCls = await measuredCls(empty);
  check('empty Today hydration has exactly zero CLS', emptyCls === 0, String(emptyCls));
  check('no-chart state is honest', await empty.getByText('No saved chart on this device.').isVisible());
  check(
    'a first visit with no sign shows no visit count',
    await empty.locator('.today-streak').evaluate((node) => node.hasAttribute('data-ready') && getComputedStyle(node).visibility === 'hidden'),
  );
  check('no-chart state renders all twelve sign notes', await empty.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 12);
  check(
    'sign picker uses all twelve pastel icon assets',
    await empty.locator('.today-sign-picker .today-sign__icon img[src^="/assets/zodiac-icons/48/"]').count() === 12,
  );
  check(
    'sign notes use all twelve pastel icon assets',
    await empty.locator('[data-today-all-signs] .today-sign-reading__icon img[src^="/assets/zodiac-icons/128/"]').count() === 12,
  );
  check('no-chart state links to the calculator', await empty.locator('.today-fallback__personalize a[href="/birth-chart/"]').isVisible());
  check(
    'verified edition markers match the manifest',
    await empty.locator(`[data-daily-date="${manifest.date}"][data-generation-mode="${manifest.generation.mode}"]`).count() === 1,
  );
  check('edition details are summarized without leading the page', await empty.locator('.today-provenance summary').isVisible());
  check('edition details are closed by default', await empty.locator('.today-provenance').evaluate((node) => !node.open));
  check('public provenance link remains available', await empty.locator('a[href="/data/daily-publication.json"]').count() === 1);
  if (OUT) await empty.screenshot({ path: `${OUT}/today-empty-900.png`, fullPage: true });
  await empty.locator('a[href="#today-sun-sign-leo"]').click();
  await empty.waitForFunction(() => document.querySelectorAll('#today-sun-sign-reading [data-today-sun-sign]').length === 1);
  check('enhanced sign link narrows to one note', await empty.locator('#today-sun-sign-reading [data-today-sun-sign="leo"]').count() === 1);
  check('selected sign keeps its pastel icon', await empty.locator('#today-sun-sign-reading [data-today-sun-sign="leo"] .today-sign-reading__icon img[src$="/leo.webp"]').count() === 1);
  const selectedHash = await empty.evaluate(() => location.hash);
  check('enhanced sign link keeps native hash navigation', selectedHash === '#today-sun-sign-leo', selectedHash);
  check(
    'first visit and Sun-sign selection do not request transit or compatibility chunks',
    emptyPersonalizationRequests.length === 0,
    JSON.stringify(emptyPersonalizationRequests),
  );
  const requestsBeforeChartSave = emptyPersonalizationRequests.length;
  await empty.evaluate((savedProfile) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(savedProfile));
    window.dispatchEvent(new CustomEvent('zodiacs:profile', { detail: savedProfile }));
  }, profile);
  await empty.waitForSelector('[data-today-state="chart"]');
  const chartSaveRequests = emptyPersonalizationRequests.slice(requestsBeforeChartSave);
  check(
    'same-window chart save requests transit copy on demand',
    chartSaveRequests.some((pathname) => pathname.startsWith('/_astro/transits.')),
    JSON.stringify(chartSaveRequests),
  );
  check(
    'same-window chart save renders the current saved chart and replaces the Sun-sign notes',
    await empty.locator('.today-reading--resolved').isVisible()
      && await empty.locator('.today-reading__chart-name').innerText() === profile.charts[0].name
      && await empty.locator('.today-lines li').count() >= 2
      && await empty.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 0,
  );
  await empty.close();

  const noJs = await newTodayPage(browser, {
    viewport: { width: 900, height: 800 },
    javaScriptEnabled: false,
  });
  await noJs.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  check('no-JavaScript page renders all twelve sign notes', await noJs.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 12);
  check('no-JavaScript sign notes link to full horoscopes', await noJs.locator('#today-sun-sign-reading [data-today-sun-sign] a[href^="/horoscopes/"]').count() === 12);
  check('no-JavaScript page has no loading gate', await noJs.locator('.today-loading').count() === 0);
  const noJsEdition = noJs.locator('.today-provenance');
  check('no-JavaScript page keeps native edition details', await noJsEdition.count() === 1);
  check('no-JavaScript edition details start closed', await noJsEdition.evaluate((node) => !node.open));
  check('no-JavaScript edition summary stays visible', await noJsEdition.locator('summary').isVisible());
  await noJsEdition.locator('summary').click();
  check(
    'no-JavaScript edition evidence opens on request',
    await noJs.getByText('Each reading is tied to the recorded sky', { exact: false }).isVisible(),
  );
  check(
    'edition note keeps a space before its date',
    (await noJsEdition.innerText()).includes(`for ${manifest.date}`),
  );
  check(
    'Today does not lead with AI-operations language',
    await noJs.getByText('Zodiacs.org is AI-operated.', { exact: false }).count() === 0,
  );
  if (OUT) await noJs.screenshot({ path: `${OUT}/today-nojs-900.png`, fullPage: true });
  await noJs.close();

  const fallbackMobile = await newTodayPage(browser, {
    // Match Lighthouse's default mobile screen so its zero-CLS contract is
    // covered by the browser drive as well as the performance audit.
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    hasTouch: true,
  });
  await observeLayoutShifts(fallbackMobile);
  await fallbackMobile.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await fallbackMobile.waitForSelector('[data-today-state="empty"]');
  const fallbackEvidence = await fallbackMobile.evaluate(() => new Promise((resolveEvidence) => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const cards = [...document.querySelectorAll('.today-sign')];
      const icons = cards.map((card) => card.querySelector('.today-sign__icon'));
      const cardRects = cards.map((card) => card.getBoundingClientRect());
      const iconRects = icons.map((icon) => icon.getBoundingClientRect());
      resolveEvidence({
        cls: globalThis.__zdxLayoutShifts.reduce((sum, value) => sum + value, 0),
        page: document.documentElement.scrollWidth,
        viewport: innerWidth,
        cardHeights: cardRects.map((rect) => rect.height),
        iconSizes: iconRects.map((rect) => [rect.width, rect.height]),
        iconInsets: iconRects.map((rect, index) => rect.top - cardRects[index].top),
        // A new visitor's twelve signs on a phone: three rows of four, one
        // column pitch and one row pitch, all on the first screen above the
        // tab bar.
        rowTops: cardRects.map((rect) => rect.top - cardRects[0].top),
        columnLefts: cardRects.map((rect) => rect.left - cardRects[0].left),
        lastCardBottom: cardRects.at(-1).bottom + scrollY,
        firstScreenBottom: document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight,
      });
    }));
  }));
  check(
    '412px Sun-sign baseline has no horizontal overflow',
    fallbackEvidence.page <= fallbackEvidence.viewport,
    `${fallbackEvidence.page}/${fallbackEvidence.viewport}`,
  );
  check(
    '412px Sun-sign picker hydration has exactly zero CLS',
    fallbackEvidence.cls === 0,
    JSON.stringify(fallbackEvidence),
  );
  check(
    '412px Sun-sign picker keeps fixed card and icon geometry',
    fallbackEvidence.cardHeights.length === 12
      && fallbackEvidence.cardHeights.every((height) => height === 82)
      && fallbackEvidence.iconSizes.every(([width, height]) => width === 30 && height === 30)
      && fallbackEvidence.iconInsets.every((inset) => inset === 10)
      && fallbackEvidence.rowTops.every((top, index) => top === Math.floor(index / 4) * fallbackEvidence.rowTops[4])
      && fallbackEvidence.rowTops[4] > 82
      && fallbackEvidence.columnLefts.every((left, index) => left === (index % 4) * fallbackEvidence.columnLefts[1])
      && fallbackEvidence.columnLefts[1] > 0,
    JSON.stringify(fallbackEvidence),
  );
  check(
    '412px new visitor sees all twelve signs on the first screen, above the tab bar',
    fallbackEvidence.lastCardBottom <= fallbackEvidence.firstScreenBottom,
    `${fallbackEvidence.lastCardBottom}/${fallbackEvidence.firstScreenBottom}`,
  );
  await fallbackMobile.setViewportSize({ width: 375, height: 812 });
  const fallbackNarrowWidth = await fallbackMobile.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  check(
    '375px Sun-sign baseline has no horizontal overflow',
    fallbackNarrowWidth.page <= fallbackNarrowWidth.viewport,
    `${fallbackNarrowWidth.page}/${fallbackNarrowWidth.viewport}`,
  );
  if (OUT) await fallbackMobile.screenshot({ path: `${OUT}/today-empty-375.png`, fullPage: true });
  await fallbackMobile.close();

  // A phone that remembers a sign opens on that sign's reading, as three
  // cards in a row (Today in three cards, owner-approved 2026-12-10): the
  // first card, on its painting, starts on the first screen with the start of
  // its lead line above the tab bar, and nothing moves while the page loads.
  const returningPhone = await newTodayPage(browser, {
    viewport: { width: 390, height: 664 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await observeLayoutShifts(returningPhone);
  await returningPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
  });
  await returningPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await returningPhone.waitForFunction(() => (
    document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
  ));
  const returningPhoneCls = await measuredCls(returningPhone);
  const returningPhoneState = await returningPhone.evaluate(() => {
    const card = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card');
    const rect = card.getBoundingClientRect();
    const reading = card.querySelector('.today-cards__lead');
    return {
      scrollY,
      top: rect.top,
      bottom: rect.bottom,
      readingTop: reading.getBoundingClientRect().top,
      readingLine: Number.parseFloat(getComputedStyle(reading).lineHeight),
      firstScreenBottom: document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight,
      art: getComputedStyle(card, '::before').backgroundImage,
      figure: getComputedStyle(card, '::after').backgroundImage,
      line: reading.textContent?.trim().length ?? 0,
      page: document.documentElement.scrollWidth,
      viewport: innerWidth,
      rows: [...document.querySelectorAll('.today-cards__row')]
        .filter((row) => getComputedStyle(row).display !== 'none')
        .map((row) => [row.getAttribute('data-sign'), row.querySelectorAll('.today-cards__card').length]),
      note: getComputedStyle(document.querySelector('#today-sun-sign-reading')).display,
      streak: getComputedStyle(document.querySelector('.today-streak')).visibility,
    };
  });
  check('390px stored Sun sign loads with exactly zero CLS', returningPhoneCls === 0, String(returningPhoneCls));
  // The card opens on the first screen with its picture, its sign and the
  // start of its reading above the tab bar. Not the whole card: the sentence
  // above it and the reading itself are the day's own words, one line some
  // days and four on others, and a check that needed the card's last line on
  // the first screen would fail the edition of a day with more to say.
  check(
    '390px stored Sun sign reading starts on the first screen, above the tab bar',
    returningPhoneState.scrollY === 0
      && returningPhoneState.top > 0
      && returningPhoneState.readingTop + 2 * returningPhoneState.readingLine <= returningPhoneState.firstScreenBottom
      && returningPhoneState.line > 20,
    JSON.stringify(returningPhoneState),
  );
  // Where scroll-driven animations run, the painting is two layers: the
  // clock face, which turns as the page scrolls, under the still figure.
  check(
    '390px stored Sun sign reading sits on its own sign painting, dial under figure',
    returningPhoneState.art.includes('/assets/sign-card/leo-dial-900.webp')
      && returningPhoneState.figure.includes('/assets/sign-card/leo-figure-720.webp'),
    `${returningPhoneState.art} / ${returningPhoneState.figure}`,
  );
  check(
    '390px stored Sun sign has no horizontal overflow',
    returningPhoneState.page <= returningPhoneState.viewport,
    `${returningPhoneState.page}/${returningPhoneState.viewport}`,
  );
  check(
    '390px stored Sun sign shows its own three cards and ending in place of its note, with no visit count',
    JSON.stringify(returningPhoneState.rows) === JSON.stringify([['leo', 4]])
      && returningPhoneState.note === 'none'
      && returningPhoneState.streak === 'hidden',
    JSON.stringify(returningPhoneState),
  );
  if (OUT) await returningPhone.screenshot({ path: `${OUT}/today-stored-sign-390.png` });
  // The dial is at rest at the top of the page and has turned well round
  // after the first 170px of scrolling; with reduced motion the card keeps
  // its painting still, including the separate portrait layer.
  const dialTurn = async (y) => {
    await returningPhone.evaluate((top) => window.scrollTo(0, top), y);
    await returningPhone.waitForTimeout(150);
    return returningPhone.evaluate(() => {
      const card = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card');
      const rotate = getComputedStyle(card, '::before').rotate;
      return rotate === 'none' ? 0 : Number.parseFloat(rotate);
    });
  };
  const dialAtRest = await dialTurn(0);
  const dialScrolled = await dialTurn(170);
  await dialTurn(0);
  check(
    '390px stored Sun sign dial rests at the top and turns as the page scrolls',
    dialAtRest < 0.2 && dialScrolled > 2.5 && dialScrolled <= 3.2,
    `${dialAtRest}deg at 0px, ${dialScrolled}deg at 170px`,
  );
  // The text above the card changes height with each day's sentence (the
  // 2026-12-10 edition's was a line shorter, and the dial, then timed from
  // the card's place on the screen, stood part turned at the top of the
  // page). The rest must not move with it: with the lede gone and with it
  // 80px taller the card stands elsewhere and the dial is still at rest.
  const dialWithLede = async (style) => {
    const top = await returningPhone.evaluate((value) => {
      document.querySelector('.today-hero__lede').style.cssText = value;
      return document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card').getBoundingClientRect().top + scrollY;
    }, style);
    return { top, rest: await dialTurn(0) };
  };
  const ledeAsPublished = await dialWithLede('');
  const ledeGone = await dialWithLede('display:none');
  const ledeTaller = await dialWithLede('padding-bottom:80px');
  await dialWithLede('');
  check(
    '390px stored Sun sign dial rests at the top whatever the height of the text above the card',
    ledeGone.top < ledeAsPublished.top - 20 && ledeTaller.top > ledeAsPublished.top + 60
      && ledeGone.rest < 0.2 && ledeTaller.rest < 0.2,
    JSON.stringify({ ledeAsPublished, ledeGone, ledeTaller }),
  );
  await returningPhone.emulateMedia({ reducedMotion: 'reduce' });
  const stillArt = await returningPhone.evaluate(() => {
    const [first, second] = document.querySelectorAll('.today-cards__row[data-sign="leo"] .today-cards__card');
    const dial = getComputedStyle(first, '::before');
    const portrait = getComputedStyle(first, '::after');
    const trace = getComputedStyle(first.querySelector('.today-cards__who'), '::after');
    return {
      dial: dial.backgroundImage,
      portrait: portrait.backgroundImage,
      animations: [dial.animationName, portrait.animationName, trace.animationName],
      trace: trace.display,
      remainingArt: getComputedStyle(second, '::before').backgroundImage,
      remainingFigure: getComputedStyle(second, '::after').backgroundImage,
    };
  });
  check(
    '390px stored Sun sign keeps its still painting with reduced motion',
    stillArt.dial.includes('/assets/sign-card/leo-dial-900.webp')
      && stillArt.portrait.includes('/assets/sign-card/leo-figure-720.webp')
      && stillArt.animations.every(name => name === 'none')
      && stillArt.trace === 'none'
      && stillArt.remainingArt.includes('/assets/sign-card/leo-720.webp')
      && stillArt.remainingFigure === 'none',
    JSON.stringify(stillArt),
  );
  const firstReading = returningPhone.locator('.today-cards__row[data-sign="leo"] .today-cards__card').first();
  const portraitWidth = await firstReading.evaluate(card => card.offsetWidth);
  const reason = firstReading.locator('.card-why > summary');
  await reason.press('Enter');
  const revealed = await firstReading.evaluate(card => {
    const map = card.querySelector('.card-why__map');
    const figures = [...map.querySelectorAll('span')];
    const same = map.querySelector('i').textContent === 'Same sign';
    return card.querySelector('.card-why').open && map.offsetWidth > 0
      && getComputedStyle(card, '::after').display === 'none'
      && figures.length === (same ? 1 : 2) && figures[0].textContent === 'Leo'
      && figures.every(fig => getComputedStyle(fig).animationName === 'none'
        && getComputedStyle(fig, '::before').backgroundImage.includes('-figure-720.webp'));
  });
  await reason.press('Enter');
  check('The reason opens with still figures and closes from the keyboard',
    revealed && !await firstReading.locator('.card-why__map').isVisible());
  await returningPhone.locator('.today-sign[href="#today-sun-sign-gemini"]').click();
  const selected = returningPhone.locator('.today-cards__row[data-sign="gemini"]');
  await selected.waitFor({ state: 'visible' });
  check('Switching from a remembered sign to Gemini keeps one full-width reading',
    !await returningPhone.locator('#today-sun-sign-reading').isVisible()
      && await selected.evaluate(row => row.querySelector('article').offsetWidth) === portraitWidth);
  await returningPhone.close();

  // Next and Done move the row one card at a time; the ending card counts
  // the reader's local date as read, once, in this browser only, and fills
  // its ring. Nothing on the page moves on the way.
  const cardsPhone = await newTodayPage(browser, {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    timezoneId: 'America/New_York',
  });
  await observeLayoutShifts(cardsPhone);
  const otherSignArt = [];
  cardsPhone.on('request', (request) => {
    const match = /\/assets\/sign-card\/([a-z]+)-/u.exec(new URL(request.url()).pathname);
    if (match && match[1] !== 'leo') otherSignArt.push(match[0]);
  });
  await cardsPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
  });
  await cardsPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const cardIndex = () => cardsPhone.evaluate(() => {
    const row = document.querySelector('.today-cards__row[data-sign="leo"]');
    const left = row.getBoundingClientRect().left;
    return [...row.children].findIndex((card) => Math.abs(card.getBoundingClientRect().left - left - 20) < 4);
  });
  const go = async (expected) => {
    await cardsPhone.locator(`.today-cards__row[data-sign="leo"] > :nth-child(${expected}) .today-cards__go`).click();
    await cardsPhone.waitForFunction((index) => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      const card = row.children[index];
      return Math.abs(card.getBoundingClientRect().left - row.getBoundingClientRect().left - 20) < 2;
    }, expected);
  };
  const before = await cardsPhone.evaluate(() => localStorage.getItem('zodiacs.today.v1'));
  const startCard = await cardIndex();
  await go(1);
  await go(2);
  // The ending card's edge shows beside the third card; that is not a read.
  const edgeOnly = await cardsPhone.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      const end = row.querySelector('.today-cards__end').getBoundingClientRect();
      const box = row.getBoundingClientRect();
      resolve({
        edge: Math.max(0, Math.min(end.right, box.right) - Math.max(end.left, box.left)),
        record: localStorage.getItem('zodiacs.today.v1'),
      });
    }, 300)));
  }));
  const doneLabel = await cardsPhone.locator('.today-cards__row[data-sign="leo"] > :nth-child(3) .today-cards__go').innerText();
  await go(3);
  await cardsPhone.waitForFunction(() => JSON.parse(localStorage.getItem('zodiacs.today.v1') || '{}').readLocalDays?.length === 1);
  const ending = await cardsPhone.evaluate(() => {
    const end = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__end');
    const local = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return {
      local,
      record: JSON.parse(localStorage.getItem('zodiacs.today.v1')),
      read: end.querySelectorAll('.today-lunation__rings > i.r').length,
      rings: end.querySelectorAll('.today-lunation__rings > i:not(.o)').length,
      count: end.querySelector('[data-today-read-count]').textContent,
      next: end.querySelector('[data-today-next-sky]')?.textContent ?? '',
      focused: document.activeElement === end,
    };
  });
  const cardsCls = await measuredCls(cardsPhone);
  check('390px cards open on the first card', startCard === 0, String(startCard));
  check('the third card ends with Done', doneLabel.startsWith('Done'), doneLabel);
  check(
    'the ending card\'s edge beside the third card records no read',
    edgeOnly.edge > 0 && !(edgeOnly.record ?? '').includes('readLocalDays'),
    JSON.stringify(edgeOnly),
  );
  check(
    'the ending card records the local date read, once, as a date beside the visit count',
    ending.record.readLocalDays.length === 1 && ending.record.readLocalDays[0] === ending.local
      && Number.isInteger(ending.record.count) && Object.keys(ending.record).sort().join() === 'count,lastOpenedUtcDay,readLocalDays,version'
      && (before === null || !before.includes('readLocalDays')),
    JSON.stringify(ending),
  );
  check(
    'the ending card fills one ring of this Moon and says so',
    ending.read === 1 && ending.rings >= 29 && ending.count.startsWith('1 day read this Moon.') && ending.focused,
    JSON.stringify(ending),
  );
  check('the next event is on the reader\'s clock', /, your time\.$/u.test(ending.next) && !/\btoday\b/iu.test(ending.next), ending.next);
  check('Next and Done move nothing on the page', cardsCls === 0, String(cardsCls));
  check('only the stored sign\'s pictures are fetched', otherSignArt.length === 0, JSON.stringify(otherSignArt));
  await cardsPhone.reload({ waitUntil: 'networkidle' });
  const returned = await cardsPhone.evaluate(() => ({
    read: document.querySelectorAll('.today-cards__row[data-sign="leo"] .today-lunation__rings > i.r').length,
    count: document.querySelector('.today-cards__row[data-sign="leo"] [data-today-read-count]').textContent,
  }));
  check('a return the same day keeps the one ring', returned.read === 1 && returned.count.startsWith('1 day read'), JSON.stringify(returned));
  await cardsPhone.close();

  // On a short phone (360 by 640) a whole card fits between the top bar and
  // the tab bar once its row is at the top of the view: the painting gives up
  // some height and the lines close up. The words are a fixed long day (the
  // 2026-12-10 Libra reading, a three-line lead over a five-line reason) in
  // all three cards, so the check holds the layout and not the day's text. It
  // runs on the edition's own day and on the day after, when the page shows
  // the edition in its dated words (from 00:00 UTC until the day's edition
  // lands), whose lead runs a line longer. The clock is set for each, so the
  // check does not depend on when it runs.
  const editionDate = JSON.parse(await readFile(new URL('../src/data/daily-publication.json', import.meta.url), 'utf8')).date;
  const editionLabel = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${editionDate}T12:00:00Z`));
  const nextDay = new Date(Date.parse(`${editionDate}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  for (const [state, now, lead] of [
    ['current', `${editionDate}T12:00:00Z`, 'Today, protect the conditions that make home and private life workable.'],
    ['dated', `${nextDay}T06:00:00Z`, `For the ${editionLabel} edition, protect the conditions that make home and private life workable.`],
  ]) {
    const shortPhone = await newTodayPage(browser, {
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    await shortPhone.clock.install({ time: new Date(now) });
    await observeLayoutShifts(shortPhone);
    await shortPhone.addInitScript(() => {
      localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    });
    await shortPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
    const shortPhoneCls = await measuredCls(shortPhone);
    const shortCard = await shortPhone.evaluate((text) => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      for (const card of row.querySelectorAll('.today-cards__card:not(.today-cards__end)')) {
        const lead = card.querySelector('.today-cards__lead');
        lead.textContent = text;
        let rest = card.querySelector('.today-cards__rest');
        if (!rest) {
          rest = Object.assign(document.createElement('p'), { className: 'today-cards__rest' });
          lead.after(rest);
        }
        rest.textContent = 'For Libra, balance comes from a clear choice, not from extending every negotiation. The new moon puts home, family, and your private life on the day’s agenda.';
      }
      const topBar = document.querySelector('.nav-wrap').getBoundingClientRect().bottom;
      window.scrollTo({ top: row.getBoundingClientRect().top + scrollY - topBar, behavior: 'instant' });
      const card = row.querySelector('.today-cards__card');
      const box = (selector) => card.querySelector(selector).getBoundingClientRect();
      return {
        state: document.documentElement.getAttribute('data-edition-state'),
        topBar,
        tabBar: document.querySelector('[data-mobile-dock]').getBoundingClientRect().top,
        card: card.getBoundingClientRect().top,
        art: Number.parseFloat(getComputedStyle(card).gridTemplateRows),
        width: card.getBoundingClientRect().width,
        lead: [box('.today-cards__lead').top, box('.today-cards__lead').bottom],
        rest: [box('.today-cards__rest').top, box('.today-cards__rest').bottom],
        next: [box('.today-cards__go').top, box('.today-cards__go').bottom],
      };
    }, lead);
    check(`360x640 ${state} edition: stored Sun sign loads with exactly zero CLS`, shortPhoneCls === 0 && shortCard.state === state, `${shortPhoneCls} ${shortCard.state}`);
    check(
      `360x640 ${state} edition: with the row at the top, card 1's lead, its reason and Next all sit between the top bar and the tab bar`,
      shortCard.card >= shortCard.topBar
        && [shortCard.lead, shortCard.rest, shortCard.next].every(([top, bottom]) => top >= shortCard.topBar && bottom <= shortCard.tabBar),
      JSON.stringify(shortCard),
    );
    check(
      `360x640 ${state} edition: the shorter painting stays inside the clock face's window`,
      shortCard.art >= 0.25 * shortCard.width && shortCard.art <= 0.65 * shortCard.width && shortCard.art < 128,
      JSON.stringify(shortCard),
    );
    await shortPhone.close();
  }

  // The cards' events run from the start of the edition's day, so a reader
  // who opens it before noon UTC sees an event due that morning as next.
  // Every ingress, station and lunation (eclipse days aside) of that day is
  // in the cards' data (the page prints the planets' times from NASA JPL
  // Horizons, seconds from the catalog's, so they match within two minutes),
  // and with the clock at 00:30 UTC the ending card's line names the first
  // event after that moment.
  const dayStart = Date.parse(`${editionDate}T00:00:00Z`);
  const morningAt = dayStart + 30 * 60_000;
  const transits = JSON.parse(await readFile(new URL(`../src/data/transits-${editionDate.slice(0, 7)}.json`, import.meta.url), 'utf8'));
  const eclipseDays = new Set(JSON.parse(await readFile(new URL('../src/data/eclipses.json', import.meta.url), 'utf8')).eclipses.map((eclipse) => eclipse.peak.slice(0, 10)));
  const dayEvents = [...transits.ingresses, ...transits.stations, ...transits.lunations.filter((lunation) => !eclipseDays.has(lunation.at.slice(0, 10)))]
    .map((event) => event.at)
    .filter((at) => at.slice(0, 10) === editionDate && Date.parse(at) > dayStart);
  const morning = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await morning.clock.install({ time: new Date(morningAt) });
  await morning.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
  });
  await morning.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const morningCards = await morning.evaluate(() => ({
    events: JSON.parse(document.getElementById('today-cards-data').textContent).events,
    next: document.querySelector('.today-cards__row[data-sign="leo"] [data-today-next-sky]')?.textContent ?? '',
  }));
  const firstAfterMorning = morningCards.events.find((event) => Date.parse(event.at) > morningAt);
  check(
    'the cards\' events start at the beginning of the edition\'s day, its morning included',
    dayEvents.every((at) => morningCards.events.some((event) => Math.abs(Date.parse(event.at) - Date.parse(at)) < 120_000))
      && morningCards.events.every((event) => Date.parse(event.at) > dayStart),
    JSON.stringify({ dayEvents, first: morningCards.events[0] }),
  );
  check(
    'before noon UTC the ending card names the next event on the reader\'s clock',
    !firstAfterMorning || (morningCards.next.startsWith(firstAfterMorning.text) && /, your time\.$/u.test(morningCards.next)),
    JSON.stringify({ next: morningCards.next, expected: firstAfterMorning }),
  );
  await morning.close();

  // Send today's card (owner-approved 2026-12-10): the ending card's button
  // opens a sheet whose script and picture are fetched on the tap, never with
  // the page. The sheet is a real dialog: focus goes in, Escape closes it and
  // focus comes back to the button. A sign circle switches the picture and
  // what Send sends; Send hands the phone's share sheet the picture file and
  // the link, which carries a sign and a date and nothing else.
  const sendPhone = await newTodayPage(browser, {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await observeLayoutShifts(sendPhone);
  const sendRequests = [];
  sendPhone.on('request', (request) => {
    const { pathname, search } = new URL(request.url());
    if (pathname === '/api/og/horoscope-story' || /\/send-card\.[^/]*\.js$/u.test(pathname)) sendRequests.push(`${pathname}${search}`);
  });
  const storyFixture = await readFile(new URL('../public/assets/og/v8/home-20261210.jpg', import.meta.url));
  await sendPhone.route('**/api/og/horoscope-story?*', (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: storyFixture }));
  await sendPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    // A stand-in for the phone's own share sheet, which headless Chromium lacks.
    globalThis.__zdxShared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (data) => Array.isArray(data?.files) });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data) => {
        globalThis.__zdxShared.push({ ...data, files: (data.files ?? []).map((file) => ({ name: file.name, type: file.type, size: file.size })) });
      },
    });
  });
  await sendPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  // From 00:00 UTC until the day's edition lands, the page shows the day
  // before's edition in its dated words (EditionFreshnessGuard).
  const sendEdition = await sendPhone.evaluate(() => ({
    date: document.querySelector('[data-daily-date]')?.getAttribute('data-daily-date'),
    dated: document.documentElement.getAttribute('data-edition-state') === 'dated',
    label: JSON.parse(document.getElementById('today-cards-data').textContent).send?.label,
  }));
  const sendDate = sendEdition.date;
  const sendTitle = sendEdition.dated ? 'Send this card' : 'Send today’s card';
  const sendLine = (name) => (sendEdition.dated
    ? `A picture of the ${name} reading for ${sendEdition.label}. It shows a sign and a date, nothing about you.`
    : `A picture of today’s ${name} reading. It shows a sign and a date, nothing about you.`);
  const beforeTap = [...sendRequests];
  const sendButton = sendPhone.locator('.today-cards__row[data-sign="leo"] [data-today-send]');
  await sendPhone.evaluate(() => {
    const row = document.querySelector('.today-cards__row[data-sign="leo"]');
    row.scrollTo({ left: row.scrollWidth, behavior: 'instant' });
  });
  const sendLabel = (await sendButton.innerText()).trim();
  await sendButton.click();
  await sendPhone.waitForSelector('dialog.send-sheet[open] .send-sheet__picture img[data-ready]');
  const opened = await sendPhone.evaluate(() => {
    const sheet = document.querySelector('dialog.send-sheet');
    return {
      modal: sheet.matches(':modal'),
      focusInside: sheet.contains(document.activeElement),
      focused: document.activeElement?.textContent?.trim(),
      title: sheet.querySelector('#send-sheet-title').textContent,
      labelled: sheet.getAttribute('aria-labelledby'),
      line: sheet.querySelector('#send-sheet-line').textContent,
      pressed: [...sheet.querySelectorAll('.send-sheet__sign[aria-pressed="true"]')].map((button) => button.dataset.sign),
      signs: sheet.querySelectorAll('.send-sheet__sign').length,
      alt: sheet.querySelector('.send-sheet__picture img').alt,
      animation: getComputedStyle(sheet).animationName,
      scrollX: window.scrollX,
    };
  });
  check('Send today\'s card fetches neither its script nor a picture with the page', beforeTap.length === 0, JSON.stringify(beforeTap));
  check('the ending card offers Send today\'s card', sendLabel.startsWith(sendTitle), sendLabel);
  check(
    'Send today\'s card opens a modal dialog on the reader\'s sign, with focus inside',
    opened.modal && opened.focusInside && opened.focused === 'Send' && opened.title === sendTitle && opened.labelled === 'send-sheet-title'
      && opened.line === sendLine('Leo')
      && JSON.stringify(opened.pressed) === '["leo"]' && opened.signs === 12 && opened.alt.startsWith('The Leo picture'),
    JSON.stringify(opened),
  );
  check('the sheet slides up only when motion is welcome', opened.animation === 'send-sheet-in', opened.animation);
  check(
    'the picture is the day\'s story picture for the sign, fetched on the tap',
    sendRequests.some((path) => /\/send-card\.[^/]*\.js$/u.test(path)) && sendRequests.includes(`/api/og/horoscope-story?s=leo&d=${sendDate}`),
    JSON.stringify(sendRequests),
  );
  await sendPhone.locator('.send-sheet__sign[data-sign="aries"]').click();
  await sendPhone.waitForFunction(() => document.querySelector('.send-sheet__picture img[data-ready]') && document.querySelector('#send-sheet-line').textContent.includes('Aries'));
  await sendPhone.locator('[data-send-go]').click();
  await sendPhone.waitForFunction(() => globalThis.__zdxShared.length === 1);
  const shared = await sendPhone.evaluate(() => ({
    data: globalThis.__zdxShared[0],
    pressed: [...document.querySelectorAll('.send-sheet__sign[aria-pressed="true"]')].map((button) => button.dataset.sign),
  }));
  const sentLink = /(https?:\/\/\S+)$/u.exec(shared.data.text ?? '')?.[1] ?? '';
  check(
    'a sign circle switches the picture and what Send sends',
    JSON.stringify(shared.pressed) === '["aries"]' && sendRequests.includes(`/api/og/horoscope-story?s=aries&d=${sendDate}`),
    JSON.stringify({ shared, sendRequests }),
  );
  check(
    'Send hands the share sheet the picture file and a link that carries a sign and a date and nothing else',
    shared.data.files.length === 1 && shared.data.files[0].name === 'zodiacs-aries-horoscope-story.jpg' && shared.data.files[0].type === 'image/jpeg'
      && shared.data.text.startsWith('Aries, ') && sentLink === `${BASE}/share/horoscope/?s=aries&d=${sendDate}`
      && JSON.stringify([...new URL(sentLink).searchParams.keys()]) === '["s","d"]',
    JSON.stringify(shared),
  );
  await sendPhone.keyboard.press('Escape');
  await sendPhone.waitForFunction(() => !document.querySelector('dialog.send-sheet[open]'));
  const closed = await sendPhone.evaluate(() => ({
    focus: document.activeElement?.matches('[data-today-send]') && document.activeElement.closest('.today-cards__row')?.dataset.sign,
    record: localStorage.getItem('zodiacs:today-sun-sign:v1'),
  }));
  const sendCls = await measuredCls(sendPhone);
  check('Escape closes the sheet and focus returns to its button', closed.focus === 'leo' && closed.record === 'leo', JSON.stringify(closed));
  check('sending a card moves nothing on the page', sendCls === 0, String(sendCls));
  await sendPhone.emulateMedia({ reducedMotion: 'reduce' });
  await sendButton.click();
  await sendPhone.waitForSelector('dialog.send-sheet[open]');
  const stillSheet = await sendPhone.evaluate(() => getComputedStyle(document.querySelector('dialog.send-sheet')).animationName);
  check('with reduced motion the sheet appears without sliding', stillSheet === 'none', stillSheet);
  await sendPhone.locator('[data-send-close]').click();
  await sendPhone.waitForFunction(() => !document.querySelector('dialog.send-sheet[open]'));
  await sendPhone.close();

  // A picture still on its way. Send tapped before it arrives shares the link
  // at once, from the tap itself, rather than waiting for the download (Safari
  // on iPhone refuses a share once a wait has used up the tap). A sheet closed
  // and opened again on the same sign during that download shows the new
  // opening's picture with Save ready and no error once the first one lands.
  const slowPhone = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, hasTouch: true });
  let slowFirst = true;
  await slowPhone.route('**/api/og/horoscope-story?*', async (route) => {
    const wait = slowFirst ? 1500 : 300;
    slowFirst = false;
    await new Promise((resolve) => setTimeout(resolve, wait));
    await route.fulfill({ status: 200, contentType: 'image/jpeg', body: storyFixture }).catch(() => {});
  });
  await slowPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    globalThis.__zdxShared = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (data) => Array.isArray(data?.files) });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data) => {
        globalThis.__zdxShared.push({
          url: data.url,
          files: (data.files ?? []).length,
          pictureShown: Boolean(document.querySelector('.send-sheet__picture img[data-ready]')),
        });
      },
    });
  });
  await slowPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const slowButton = slowPhone.locator('.today-cards__row[data-sign="leo"] [data-today-send]');
  await slowPhone.evaluate(() => {
    const row = document.querySelector('.today-cards__row[data-sign="leo"]');
    row.scrollTo({ left: row.scrollWidth, behavior: 'instant' });
  });
  await slowButton.click();
  await slowPhone.waitForSelector('dialog.send-sheet[open]');
  await slowPhone.locator('[data-send-go]').click();
  await slowPhone.waitForFunction(() => globalThis.__zdxShared.length === 1);
  const early = await slowPhone.evaluate(() => globalThis.__zdxShared[0]);
  check(
    'Send tapped before the picture arrives shares the link at once',
    early.files === 0 && !early.pictureShown && early.url === `${BASE}/share/horoscope/?s=leo&d=${sendDate}`,
    JSON.stringify(early),
  );
  await slowPhone.keyboard.press('Escape');
  await slowPhone.waitForFunction(() => !document.querySelector('dialog.send-sheet[open]'));
  await slowButton.click();
  await slowPhone.waitForSelector('dialog.send-sheet[open] .send-sheet__picture img[data-ready]');
  await slowPhone.waitForTimeout(1800);
  const reopened = await slowPhone.evaluate(() => ({
    ready: Boolean(document.querySelector('.send-sheet__picture img[data-ready]')),
    status: document.querySelector('.send-sheet__status')?.textContent ?? '',
    saveDisabled: document.querySelector('[data-send-save]')?.disabled,
  }));
  check(
    'a sheet opened again while its first picture was downloading shows the picture with Save ready',
    reopened.ready && reopened.status === '' && reopened.saveDisabled === false,
    JSON.stringify(reopened),
  );
  await slowPhone.close();

  // A friend's tap under "And yours?" on a shared card's page opens Today on
  // that sign: it becomes the sign picked here, and the address keeps none of it.
  const friendPhone = await newTodayPage(browser, {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await observeLayoutShifts(friendPhone);
  await friendPhone.goto(`${BASE}/today/?sun=aries`, { waitUntil: 'networkidle' });
  const friendCls = await measuredCls(friendPhone);
  const friend = await friendPhone.evaluate(() => ({
    address: location.pathname + location.search,
    chosen: localStorage.getItem('zodiacs:today-sun-sign:v1'),
    rows: [...document.querySelectorAll('.today-cards__row')].filter((row) => getComputedStyle(row).display !== 'none').map((row) => row.dataset.sign),
  }));
  check('a sign from a shared card\'s page opens Today on it, remembered, with exactly zero CLS', friendCls === 0 && friend.chosen === 'aries' && friend.address === '/today/' && friend.rows.join() === 'aries', JSON.stringify({ friendCls, friend }));
  await friendPhone.goto(`${BASE}/today/?sun=ophiuchus`, { waitUntil: 'networkidle' });
  const notASign = await friendPhone.evaluate(() => ({ address: location.pathname + location.search, chosen: localStorage.getItem('zodiacs:today-sun-sign:v1') }));
  check('anything but a sign in that link is dropped and changes nothing', notASign.address === '/today/' && notASign.chosen === 'aries', JSON.stringify(notASign));
  await friendPhone.close();

  // A response can pause anywhere in the brief, and a browser can paint
  // there. Which sign's cards show is decided before the parser reaches
  // them, so each paint shows them where they stay.
  const cardsProxy = await startStreamedPreview(BASE, (path, html) => {
    if (path !== '/today/') return [];
    const row = html.indexOf('<div class="today-cards__row" data-sign="leo"');
    const nextRow = html.indexOf('<div class="today-cards__row" data-sign="virgo"', row);
    const link = html.indexOf('<a class="today-cards__all"', nextRow);
    const brief = html.indexOf('</astro-island>', link) + '</astro-island>'.length;
    assert.ok(row > 0 && nextRow > row && link > nextRow && brief > link);
    return [row, html.indexOf('</article>', row), nextRow, link, brief];
  }, 400);
  try {
    const streamedCards = await newTodayPage(browser, {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
    });
    await observeLayoutShifts(streamedCards);
    await streamedCards.addInitScript(() => {
      localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    });
    await streamedCards.goto(`${cardsProxy.origin}/today/`, { waitUntil: 'networkidle' });
    const streamedCls = await measuredCls(streamedCards);
    const shown = await streamedCards.evaluate(() => [...document.querySelectorAll('.today-cards__row')]
      .filter((row) => row.checkVisibility()).map((row) => row.dataset.sign));
    check('390px stored Sun sign: a streamed response shows the cards with exactly zero CLS', streamedCls === 0 && shown.join() === 'leo', JSON.stringify({ streamedCls, shown }));
    await streamedCards.close();
  } finally {
    await cardsProxy.close();
  }

  // Sign guide hand-off: a visitor who has only read a sign's guide finds
  // Today open on that sign, with nothing moving, and the guide never becomes
  // their chosen sign: the Signs tab labels no card "Your sign".
  const guideReader = await newTodayPage(browser, {
    viewport: { width: 390, height: 664 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await guideReader.goto(`${BASE}/virgo/`, { waitUntil: 'networkidle' });
  await observeLayoutShifts(guideReader);
  await guideReader.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await guideReader.waitForFunction(() => (
    document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-virgo'
  ));
  const guideReaderCls = await measuredCls(guideReader);
  const guideReaderState = await guideReader.evaluate(() => {
    const card = document.querySelector('.today-cards__row[data-sign="virgo"] .today-cards__card');
    const rect = card.getBoundingClientRect();
    const reading = card.querySelector('.today-cards__lead');
    return {
      top: rect.top,
      bottom: rect.bottom,
      readingTop: reading.getBoundingClientRect().top,
      readingLine: Number.parseFloat(getComputedStyle(reading).lineHeight),
      firstScreenBottom: document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight,
      hint: localStorage.getItem('zodiacs:last-sign-guide:v1'),
      chosen: localStorage.getItem('zodiacs:today-sun-sign:v1'),
    };
  });
  check('390px guide reader: Today loads with exactly zero CLS', guideReaderCls === 0, String(guideReaderCls));
  check(
    '390px guide reader: Today opens on the guide\'s sign, its reading started on the first screen',
    guideReaderState.top > 0 && guideReaderState.readingTop + 2 * guideReaderState.readingLine <= guideReaderState.firstScreenBottom,
    JSON.stringify(guideReaderState),
  );
  check(
    'reading a guide leaves the chosen sign unset',
    guideReaderState.hint === 'virgo' && guideReaderState.chosen === null,
    JSON.stringify(guideReaderState),
  );
  await guideReader.goto(`${BASE}/horoscopes/`, { waitUntil: 'networkidle' });
  const guideReaderSigns = await guideReader.evaluate(() => ({
    attribute: document.documentElement.getAttribute('data-your-sign'),
    labels: [...document.querySelectorAll('.horo-card__yours')].filter((node) => getComputedStyle(node).display !== 'none').length,
  }));
  check(
    'reading a guide marks no card "Your sign" on the Signs tab',
    guideReaderSigns.attribute === null && guideReaderSigns.labels === 0,
    JSON.stringify(guideReaderSigns),
  );
  await guideReader.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await guideReader.locator('.today-sign[href="#today-sun-sign-leo"]').click();
  await guideReader.goto(`${BASE}/libra/`, { waitUntil: 'networkidle' });
  await guideReader.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await guideReader.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]'));
  const afterChoice = await guideReader.evaluate(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href'));
  check('a chosen sign outranks a guide read later', afterChoice === '#today-sun-sign-leo', String(afterChoice));
  await guideReader.close();

  const reduced = await newTodayPage(browser, {
    viewport: { width: 900, height: 800 },
    reducedMotion: 'reduce',
  });
  await reduced.addInitScript((value) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
  }, profile);
  await reduced.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await reduced.waitForSelector('.today-streak__count');
  const animation = await reduced.locator('.today-streak__count').evaluate((node) => {
    const style = getComputedStyle(node);
    return { name: style.animationName, duration: style.animationDuration };
  });
  check('reduced motion makes the streak instant', animation.name === 'none' || animation.duration === '0s', JSON.stringify(animation));
  await reduced.close();

  const mobile = await newTodayPage(browser, {
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  await mobile.addInitScript((value) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
  }, profile);
  await mobile.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await mobile.waitForSelector('[data-today-state="chart"]');
  const width = await mobile.evaluate(() => ({ page: document.documentElement.scrollWidth, viewport: innerWidth }));
  check('375px layout has no horizontal overflow', width.page <= width.viewport, `${width.page}/${width.viewport}`);
  if (OUT) await mobile.screenshot({ path: `${OUT}/today-375.png`, fullPage: true });
  await mobile.close();

  await inspectReturningMobile(BASE, browser, threeHitMobileProfile, 'active', 3);
  await inspectReturningMobile(BASE, browser, quietMobileProfile, 'quiet', 0);

  const proxy = await startStreamedPreview(BASE, (path, html) => {
    if (path !== '/today/') return [];
    const start = html.indexOf('<figcaption class="today-legend"');
    const end = html.indexOf('</figcaption>', start);
    assert.ok(start > 0 && end > start);
    const legend = html.slice(start, end);
    // A packet can end between empty reservations, after an entry opens,
    // or between its glyph and text. Exercise each of these parser states.
    const boundaries = [...legend.matchAll(/data-slot="[^"]+"[^>]*><\/span>|data-entry="[^"]+"[^>]*>|<\/i>/g)];
    assert.ok(boundaries.length >= 3);
    return boundaries.map((match) => start + match.index + match[0].length);
  }, 600);
  try {
    await inspectReturningMobile(proxy.origin, browser, threeHitMobileProfile, 'active', 3, 'active-streamed-legend');
    await inspectReturningMobile(proxy.origin, browser, quietMobileProfile, 'quiet', 0, 'quiet-streamed-legend');
  } finally {
    await proxy.close();
  }
}

await withPreview({ port: 4398 }, async (BASE) => {
  const browser = withFullLevel(await chromium.launch({
    executablePath: CHROMIUM,
    args: STABLE_CHROMIUM_ARGS,
  }));
  try {
    await drive(BASE, browser);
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

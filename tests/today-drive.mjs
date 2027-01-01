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

/**
 * A phone opens on the Moon in its ring of signs, with its one row of days
 * under it, and the signs, or the day's own reading, start right below, above
 * the tab bar (src/components/TodayMoon.astro). Then the reading comes to the
 * top, as a finger would bring it.
 */
async function moonOpening(page) {
  const opening = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    return {
      scrollY,
      ring: box('.moon-ring').toJSON(),
      moon: box('.moon-days__disc').toJSON(),
      daysBottom: box('.moon-days__frame').bottom,
      reading: box('#signs').top,
      buttons: [...document.querySelectorAll('.moon-days__go .btn')].filter((node) => node.checkVisibility()).length,
      rows: [...document.querySelectorAll('[role="tablist"], .focus-days')].filter((node) => node.checkVisibility()).length,
      lit: document.querySelectorAll('.moon-ring__sign[data-on]').length,
      dock: document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight,
    };
  });
  await page.evaluate(() => document.getElementById('signs').scrollIntoView({ behavior: 'instant' }));
  return {
    ...opening,
    opensOnTheMoon: opening.scrollY === 0 && opening.ring.top > 0 && opening.ring.width >= 200
      && opening.moon.left > opening.ring.left && opening.moon.right < opening.ring.right
      && opening.ring.bottom < opening.daysBottom && opening.daysBottom < opening.reading
      && opening.reading + 40 <= opening.dock && opening.buttons === 0 && opening.rows === 1 && opening.lit === 1,
  };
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
      const chartName = reading.querySelector('.focus-date h3');
      const body = reading.querySelector('.focus-reading');
      const bodyLast = body.querySelector('.focus-actions');
      const details = reading.querySelector('.today-private');
      const streak = document.querySelector('.today-streak');
      const count = document.querySelector('.today-streak__count');
      const unit = document.querySelector('.today-streak > span');
      const readingStyle = getComputedStyle(reading);
      const chartNameStyle = getComputedStyle(chartName);
      // On a phone the chart's name is said under "Why this?".
      const why = reading.querySelector('.focus-why');
      why.open = true;
      const from = reading.querySelector('.focus-from');
      const said = { text: from.textContent, width: from.clientWidth, needs: from.scrollWidth, page: document.documentElement.scrollWidth };
      why.open = false;
      resolveEvidence({
        said,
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
      && evidence.chartNameRight <= evidence.headingRight + 0.5
      && evidence.said.text.includes(LONG_CHART_NAME)
      && evidence.said.width > 0
      && evidence.said.needs <= evidence.said.width
      && evidence.said.page <= evidence.viewportWidth,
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
    await page.locator('.today-reading--resolved .today-method-details li').count() === expectedContacts
      && await page.locator('.focus-deck .focus-note').isVisible()
      && await page.locator('.focus-deck .focus-why summary').isVisible()
      && await page.locator('.focus-days').count() === 0
      // Without a birth time a chart has no places, so the day has a mood and no part of life.
      && (state === 'quiet' ? /^An? \w+ day\.$/u : /^An? \w+ day for \w+\.$/u).test(await page.locator('.focus-reading h2').innerText())
      && await page.locator('.focus-why').textContent().then(text => text.includes('° from exact') === (state === 'active')),
  );
  if (OUT) await page.screenshot({ path: `${OUT}/today-returning-${scenario}-360.png`, fullPage: true });
  if (scenario === 'active') {
    const preview = page.locator('.story-sheet');
    const open = page.locator('.focus-actions .story-open');
    const choice = preview.locator('.story-styles button[aria-pressed=true]');
    const photo = preview.locator('.story-print img');
    const readPreview = async (label) => {
      await preview.locator('.story-send:enabled').waitFor();
      const result = await photo.evaluate(async (img) => {
        await img.decode();
        return { url: img.src, width: img.naturalWidth, height: img.naturalHeight };
      });
      check(`Daily share selects ${label} at full Story resolution`,
        (await choice.textContent()) === label && result.width === 1080 && result.height === 1920);
      return result.url;
    };
    await open.click();
    const note = await readPreview('The Note');
    await preview.getByRole('button', { name: 'Moonrise' }).click();
    const moonrise = await readPreview('Moonrise');
    await preview.getByRole('button', { name: 'The Note' }).click();
    check('Daily designs are distinct and switching back restores the first image',
      moonrise !== note && await readPreview('The Note') === note);
    await preview.getByRole('button', { name: 'Close' }).click();
    await preview.waitFor({ state: 'detached' });
    await open.click();
    await readPreview('The Note');
  }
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
  check('saved chart renders a real brief', await desktop.locator('.today-reading--resolved .today-method-details li').count() >= 2);
  check('saved chart replaces the Sun-sign baseline', await desktop.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 0);
  check('brief makes no backend requests', apiRequests === 0, `${apiRequests} requests`);
  await desktop.context().setOffline(true);
  check('rendered brief remains available offline', await desktop.locator('.focus-deck .focus-note').isVisible());
  await desktop.context().setOffline(false);
  // The same reading a phone shows, as one spread: the day's picture beside the words.
  const deckState = () => desktop.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const [deck, hero, date, words, streak] = ['.focus-deck', '.focus-hero', '.focus-date', '.focus-reading', '.today-streak'].map(box);
    return {
      beside: hero.right <= words.left && words.bottom <= deck.bottom,
      picture: hero.height, date: [date.left - hero.left, hero.bottom - date.bottom], height: deck.height,
      visits: streak.top > words.top && streak.right < deck.right && streak.bottom < deck.bottom,
      scene: document.querySelector('.focus-scene[data-visible] img').naturalWidth,
      day: document.querySelector('.focus-date time').dateTime,
      head: document.querySelector('.focus-reading h2').innerText,
      where: document.querySelector('.focus-aspect').innerText,
      words: document.querySelector('.focus-note').textContent,
      marks: document.querySelectorAll('[data-ring-marks] > g').length,
      wide: document.documentElement.scrollWidth > innerWidth,
    };
  });
  await desktop.locator('.focus-deck').scrollIntoViewIfNeeded();
  await desktop.waitForFunction(() => document.querySelector('.focus-scene[data-visible] img').naturalWidth > 0);
  const deckOpen = await deckState();
  check('on a wide screen the chart reading is one spread, picture beside words',
    deckOpen.beside && deckOpen.visits && deckOpen.scene > 0 && !deckOpen.wide, JSON.stringify(deckOpen));
  // The page has one row of days, under the Moon. It turns the reading as well.
  const turnDeck = async (days) => {
    const date = new Date(Date.parse(manifest.date) + days * 86_400_000).toISOString().slice(0, 10);
    await desktop.evaluate((wanted) => document.querySelector(`.moon-days [data-date="${wanted}"]`).click(), date);
    await desktop.waitForFunction((wanted) => document.querySelector('.focus-date time').dateTime === wanted, date);
    return deckState();
  };
  const deckTurned = await turnDeck(2);
  check('a day in the Moon\'s row changes the reading and keeps the spread as it was',
    deckTurned.day !== deckOpen.day && deckTurned.words !== deckOpen.words && deckTurned.height === deckOpen.height && deckTurned.beside
      && deckOpen.where.startsWith('The Moon is in ') && deckTurned.where.startsWith('The Moon will be in '), JSON.stringify(deckTurned));
  const deckLater = await turnDeck(9);
  check('a day after the outlook says when its question opens',
    deckLater.words.startsWith('Your question for this day opens on ') && deckLater.head.startsWith('A') && deckLater.beside, JSON.stringify(deckLater));
  await turnDeck(0);
  // Under a pointer only the Moon and its ring look ahead. The reading waits for a click.
  const ahead = new Date(Date.parse(manifest.date) + 6 * 86_400_000).toISOString().slice(0, 10);
  const chosenDay = () => desktop.evaluate(() => [document.querySelector('.moon-days [aria-selected="true"]').dataset.date, document.querySelector('.focus-date time').dateTime]);
  await desktop.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await desktop.locator(`.moon-days [data-date="${ahead}"]`).hover();
  await desktop.waitForFunction((wanted) => document.querySelector('.moon-days [aria-selected="true"]').dataset.date === wanted, ahead);
  await desktop.waitForTimeout(100);
  const looked = await chosenDay();
  await desktop.mouse.down();
  await desktop.mouse.up();
  await desktop.waitForFunction((wanted) => document.querySelector('.focus-date time').dateTime === wanted, ahead);
  await desktop.mouse.move(2, 2);
  await desktop.waitForTimeout(100);
  const clicked = await chosenDay();
  check('on a wide screen the reading waits for a click while the pointer looks along the month',
    looked[0] === ahead && looked[1] === manifest.date && clicked.every((day) => day === ahead), JSON.stringify({ looked, clicked }));
  await turnDeck(0);
  // The ring round the Moon is the reader's own: turned to their rising sign, their planets in it, and the tapped sign says why.
  const ringOwn = await desktop.evaluate(() => {
    const ring = document.querySelector('[data-moon-ring]');
    const lit = ring.querySelector('.moon-ring__sign[data-on] image').getBoundingClientRect();
    return { turn: getComputedStyle(ring).getPropertyValue('--today-turn').trim(), marks: ring.querySelectorAll('[data-ring-marks] > g').length,
      at: [lit.left + lit.width / 2, lit.top + lit.height / 2] };
  });
  check('the ring round the Moon carries the chart', /^\d+deg$/u.test(ringOwn.turn) && ringOwn.marks >= 3, JSON.stringify(ringOwn));
  await desktop.evaluate(([x, y]) => document.querySelector('.moon-days').dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y, bubbles: true })), ringOwn.at);
  check('a tap on the lit sign opens the reason', await desktop.locator('.focus-why').evaluate((node) => node.open));
  await desktop.locator('.focus-why summary').click();
  await desktop.locator('.focus-why summary').click();
  const deckReason = { ...await deckState(), count: await desktop.locator('.today-streak').evaluate((node) => getComputedStyle(node).visibility) };
  check('its reason makes the spread longer, takes the visit count\'s line, and leaves the picture and the date where they were',
    deckReason.count === 'hidden' && deckReason.height > deckOpen.height && deckReason.picture === deckOpen.picture && String(deckReason.date) === String(deckOpen.date), JSON.stringify(deckReason));
  if (OUT) await desktop.screenshot({ path: `${OUT}/today-1440.png`, fullPage: true });
  await desktop.close();

  const failedMainIsland = await newTodayPage(browser, { viewport: { width: 960, height: 1400 } });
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
  // The panel holds the picture while the chart is awaited, and gives its place to the Sun sign's reading if that never comes.
  await failedMainIsland.locator('[data-today-chart-sun="aries"] a').waitFor({ state: 'visible', timeout: 7500 });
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
  // The mobile loading illustration must give way to the useful server
  // reading even when neither the initial module nor its retry can load.
  await failedMainIsland.setViewportSize({ width: 390, height: 680 });
  await failedMainIsland.locator('[data-today-chart-sun="aries"] a').waitFor({ state: 'visible', timeout: 7500 });
  const failedMainOpening = await moonOpening(failedMainIsland);
  check('phone: a failed Today island still opens on the Moon, with the reading right under its days',
    failedMainOpening.opensOnTheMoon,
    JSON.stringify(failedMainOpening));
  check('phone: failed Today island releases the loader and shows the chart sign and link',
    !(await failedMainIsland.locator('.focus-pending').isVisible())
    && await failedMainIsland.getByText('Aries Sun-sign baseline', { exact: true }).isVisible()
    && await failedMainIsland.locator('[data-today-chart-sun="aries"] a[href="/horoscopes/aries/"]').evaluate(link => {
      const box = link.getBoundingClientRect();
      return box.height >= 44 && box.top > 0 && box.bottom <= innerHeight - 70;
    }));
  await failedMainIsland.close();

  const lateAccess = await newTodayPage(browser, { viewport: { width: 390, height: 680 } });
  await lateAccess.context().route('**/_astro/TodayBrief.*.js*', route => route.abort());
  // Start locked. Grant access after the HTML (including the fallback) has
  // parsed, then revoke it again. The timeout must never grant access itself.
  await lateAccess.addInitScript(value => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
    window.zodiacsProfileAccess = { canRead: () => false };
    new MutationObserver((_, observer) => {
      if (!document.documentElement) return;
      document.documentElement.setAttribute('data-account-sync-v2', '');
      observer.disconnect();
    }).observe(document, { childList: true });
  }, profile);
  await lateAccess.goto(BASE + '/today/', { waitUntil: 'domcontentloaded' });
  const lateLink = lateAccess.locator('[data-today-chart-sun="aries"] a');
  check('phone: locked profile does not reveal the saved sign', !(await lateLink.isVisible())
    && await lateAccess.locator('html').getAttribute('data-today-saved-chart') === null);
  const access = allowed => lateAccess.evaluate(canRead => {
    window.zodiacsProfileAccess = { canRead: () => canRead };
    window.dispatchEvent(new Event('zodiacs:profile-access'));
  }, allowed);
  await access(true);
  await lateLink.waitFor({ state: 'visible', timeout: 7500 });
  check('phone: late access still releases the failed loader', !(await lateAccess.locator('.focus-pending').isVisible()));
  await access(false);
  check('phone: revoking access hides the fallback', !(await lateLink.isVisible())
    && await lateAccess.locator('html').getAttribute('data-today-chart-sun-sign') === null);
  await lateAccess.close();

  const failedTransits = await newTodayPage(browser, { viewport: { width: 960, height: 1400 } });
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

  const invalidProfile = await newTodayPage(browser, { viewport: { width: 960, height: 1000 } });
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

  const returningSign = await newTodayPage(browser, { viewport: { width: 960, height: 1400 } });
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
    await returningSign.screenshot({ path: `${failureDir}/stored-sign-layout-shift-960.png`, fullPage: true });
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
  // One sign's reading on a wide screen: its three passages in one spread beside its painting.
  const spreadOf = (page) => page.evaluate(() => {
    const shown = [...document.querySelectorAll('.today-cards__row')].filter((row) => row.getClientRects().length);
    const row = shown[0];
    if (!row) return null;
    const box = row.getBoundingClientRect();
    const parts = [...row.querySelectorAll('.today-cards__card:not(.today-cards__end)')];
    const tops = (selector) => parts.map((part) => Math.round(part.querySelector(selector).getBoundingClientRect().top));
    const painting = getComputedStyle(row, '::before');
    const words = parts[0].querySelector('.today-cards__part').getBoundingClientRect();
    return {
      signs: shown.map((node) => node.dataset.sign), parts: parts.length,
      lead: words.left > box.left + parseFloat(painting.width) * 0.9, first: tops('.today-cards__part')[0] < tops('.today-cards__part')[1],
      level: ['.today-cards__part', '.today-cards__lead'].every((selector) => tops(selector)[1] === tops(selector)[2]),
      painted: painting.backgroundImage.includes(`/sign-art/${row.dataset.sign}-`),
      link: row.querySelector('.today-cards__full').getAttribute('href'),
      underPicker: box.top > document.querySelector('.today-sign-picker').getBoundingClientRect().bottom,
      others: ['.today-fallback__result', '.today-cards__end', '.today-cards__go', '.card-since', '.today-cards__exact']
        .filter((selector) => [...document.querySelectorAll(selector)].some((node) => node.getClientRects().length)),
      confidence: [...row.querySelectorAll('.today-cards__confidence')].filter((node) => node.getClientRects().length).length,
      top: Math.round(box.top), bottom: Math.round(box.bottom), focused: document.activeElement === row,
      wide: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const spreadIs = (state, sign) => state && state.signs.join() === sign && state.parts === 3 && state.lead && state.first && state.level
    && state.painted && state.link === `/horoscopes/${sign}/` && state.others.length === 0 && state.confidence === 1 && !state.wide;
  const returningSpread = await spreadOf(returningSign);
  check('a remembered sign opens on its three passages, one spread above the twelve',
    spreadIs(returningSpread, 'leo') && !returningSpread.underPicker
      && !await returningSign.getByRole('heading', { name: 'Start with your Sun sign' }).isVisible(),
    JSON.stringify(returningSpread));
  await returningSign.locator('.today-cards__row[data-sign="leo"] [data-why-lead]').nth(1).click();
  check('a first sentence opens its own reason', await returningSign.locator('.today-cards__row[data-sign="leo"] .card-why').nth(1).evaluate((node) => node.open));
  await returningSign.close();

  const empty = await newTodayPage(browser, { viewport: { width: 960, height: 1400 } });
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
  check('without a sign or a chart the page leads straight into the twelve signs',
    await empty.getByRole('heading', { name: 'Start with your Sun sign' }).isVisible() && !await empty.getByText('No saved chart on this device.').isVisible());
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
  if (OUT) await empty.screenshot({ path: `${OUT}/today-empty-960.png`, fullPage: true });
  await empty.locator('a[href="#today-sun-sign-leo"]').click();
  await empty.waitForFunction(() => document.querySelectorAll('#today-sun-sign-reading [data-today-sun-sign]').length === 1);
  check('enhanced sign link narrows to one note', await empty.locator('#today-sun-sign-reading [data-today-sun-sign="leo"]').count() === 1);
  check('selected sign keeps its pastel icon', await empty.locator('#today-sun-sign-reading [data-today-sun-sign="leo"] .today-sign-reading__icon img[src$="/leo.webp"]').count() === 1);
  // The page glides to the spread; what counts is where it comes to rest.
  const rested = async (sign) => {
    await empty.waitForFunction((slug) => document.activeElement?.matches(`.today-cards__row[data-sign="${slug}"]`), sign);
    let last = NaN;
    for (let i = 0; i < 40; i += 1) { const at = await empty.evaluate(() => scrollY); if (at === last) return; last = at; await empty.waitForTimeout(120); }
  };
  await rested('leo');
  const pickedSpread = await spreadOf(empty);
  check('a sign just picked opens its spread under the twelve, whole and with the focus on it',
    spreadIs(pickedSpread, 'leo') && pickedSpread.underPicker && pickedSpread.focused && pickedSpread.bottom <= 1400, JSON.stringify(pickedSpread));
  const beforeNext = await empty.evaluate(() => scrollY);
  await empty.locator('a[href="#today-sun-sign-virgo"]').click();
  await rested('virgo');
  const nextSpread = await spreadOf(empty);
  // On a day whose words for the next sign need more room its spread is taller, and the page may move to show all of it:
  // it must still open under the twelve and whole in the window.
  const taller = Boolean(nextSpread && pickedSpread) && nextSpread.bottom - nextSpread.top > pickedSpread.bottom - pickedSpread.top;
  check('the next sign takes its place without moving the page', spreadIs(nextSpread, 'virgo')
    && (taller ? nextSpread.underPicker && nextSpread.bottom <= 1400 : await empty.evaluate(() => scrollY) === beforeNext && nextSpread.top === pickedSpread.top),
    JSON.stringify({ nextSpread, beforeNext, taller }));
  await empty.locator('a[href="#today-sun-sign-leo"]').click();
  await rested('leo');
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
      && await empty.locator('.today-reading--resolved .today-method-details li').count() >= 2
      && await empty.locator('#today-sun-sign-reading [data-today-sun-sign]').count() === 0,
  );
  await empty.close();

  const noJs = await newTodayPage(browser, {
    viewport: { width: 960, height: 800 },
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
  if (OUT) await noJs.screenshot({ path: `${OUT}/today-nojs-960.png`, fullPage: true });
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
        // column pitch and one row pitch.
        rowTops: cardRects.map((rect) => rect.top - cardRects[0].top),
        columnLefts: cardRects.map((rect) => rect.left - cardRects[0].left),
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
  const newVisitorOpening = await moonOpening(fallbackMobile);
  check(
    '412px new visitor opens on the Moon, with the signs starting above the tab bar',
    newVisitorOpening.opensOnTheMoon,
    JSON.stringify(newVisitorOpening),
  );
  const newVisitorSigns = await fallbackMobile.evaluate(() => {
    const cards = [...document.querySelectorAll('.today-sign')].map((card) => card.getBoundingClientRect());
    return {
      headerBottom: document.querySelector('.nav-wrap').getBoundingClientRect().bottom,
      first: cards[0].top,
      last: cards.at(-1).bottom,
      dock: document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight,
    };
  });
  check(
    '412px new visitor sees all twelve signs at once, right under the Moon',
    newVisitorSigns.first > Math.max(0, newVisitorSigns.headerBottom) && newVisitorSigns.last <= newVisitorSigns.dock,
    JSON.stringify(newVisitorSigns),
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

  // The Moon's days turn by finger, button and key; nothing under them moves,
  // and a wide screen's picture is not fetched. These pages have noon of the
  // edition's own day on their clocks, so they read the same at any hour.
  const moonNoon = { time: new Date(`${manifest.date}T12:00:00Z`) };
  const moonPhone = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const moonAsked = [];
  moonPhone.on('request', (request) => moonAsked.push(new URL(request.url()).pathname));
  await moonPhone.clock.install(moonNoon);
  await observeLayoutShifts(moonPhone);
  const moonFace = moonPhone.waitForResponse('**/assets/moon/face.webp');
  await moonPhone.goto(`${BASE}/today/`, { waitUntil: 'load' });
  await moonFace;
  const moonState = () => moonPhone.evaluate(() => {
    const tab = document.querySelector('.moon-days [role="tab"][aria-selected="true"]');
    const shown = (selector) => [...document.querySelectorAll(selector)].filter((node) => node.checkVisibility()).map((node) => node.innerText.trim()).join(' ');
    return {
      date: shown('.moon-days__date'), name: shown('[data-moon-name]'), title: shown('[data-moon-title]'),
      on: shown('.moon-days__on'), back: shown('.moon-days__back'),
      // The sign in the title, and how many pixels of the button in the top row answer a finger.
      disc: [...document.querySelectorAll('.moon-days__signs [data-on]')].map((node) => `${node.dataset.sign} ${node.querySelector('img').naturalWidth}`).join(),
      reach: [...document.querySelectorAll('.moon-days__top button')].filter((node) => node.checkVisibility()).map((node) => {
        const box = node.getBoundingClientRect();
        return Array.from({ length: 80 }, (_, index) => box.top + box.height / 2 - 40 + index)
          .filter((y) => node.contains(document.elementFromPoint(box.left + box.width / 2, y))).length;
      }),
      day: tab.dataset.date, middle: Math.abs(tab.getBoundingClientRect().left + tab.offsetWidth / 2 - innerWidth / 2),
      focus: document.activeElement === tab, drawn: document.querySelector('.moon-days').hasAttribute('data-live'),
      signsTop: document.querySelector('#signs').getBoundingClientRect().top + scrollY,
      page: document.documentElement.scrollWidth,
    };
  });
  const moonDay = (date, page = moonPhone) => page.waitForFunction((wanted) => {
    const tab = document.querySelector('.moon-days [role="tab"][aria-selected="true"]');
    return tab.dataset.date === wanted && Math.abs(tab.getBoundingClientRect().left + 26 - innerWidth / 2) < 1;
  }, date);
  const moonDate = (days) => new Date(Date.parse(manifest.date) + days * 86_400_000).toISOString().slice(0, 10);
  const moonStart = await moonState();
  check('390px Today opens on its own day',
    moonStart.day === manifest.date && moonStart.date.startsWith('Today, ') && moonStart.back === '' && moonStart.middle < 1
      && moonAsked.some((path) => path === '/today/moon.webp') && !moonAsked.some((path) => path.includes('today-sunrise')),
    JSON.stringify({ moonStart, pictures: moonAsked.filter((path) => /moon|sunrise/u.test(path)) }));
  await moonPhone.locator(`.moon-days [data-date="${moonDate(1)}"]`).click();
  await moonDay(moonDate(1));
  // The sign's disc is fetched when its day is turned to. A busy machine can stand the strip still before it has come.
  await moonPhone.waitForFunction(() => [...document.querySelectorAll('.moon-days__signs [data-on] img')]
    .every((image) => image.naturalWidth > 0), null, { timeout: 10_000 }).catch(() => {});
  const moonTomorrow = await moonState();
  check('a tap on the next day turns to it and names it Tomorrow',
    moonTomorrow.date.startsWith('Tomorrow, ') && moonTomorrow.back === 'Back to today' && moonTomorrow.drawn
      && moonTomorrow.signsTop === moonStart.signsTop && !moonTomorrow.disc.endsWith(' 0'),
    JSON.stringify(moonTomorrow));
  check('the buttons over the Moon answer a finger over 44 pixels',
    [...moonStart.reach, ...moonTomorrow.reach].every((reach) => reach >= 44), JSON.stringify([moonStart.reach, moonTomorrow.reach]));
  await moonPhone.locator('.moon-days__back').click();
  await moonDay(manifest.date);
  const moonBack = await moonState();
  check('"Back to today" goes back, with the focus on the day',
    moonBack.back === '' && moonBack.on === moonStart.on && moonBack.focus && moonBack.title === moonStart.title, JSON.stringify(moonBack));
  if (moonStart.on) {
    const named = await moonPhone.locator('.moon-days__on').evaluate((button) => {
      const tab = document.querySelectorAll('.moon-days [role="tab"]')[Number(button.dataset.moonTurn)];
      return { date: tab.dataset.date, marked: tab.classList.contains('is-marked') };
    });
    await moonPhone.locator('.moon-days__on').click();
    await moonDay(named.date);
    const moonNext = await moonState();
    check('the link over the Moon names the next day everyone knows, and goes to it',
      /^(?:Full Moon|New Moon|New season|Eclipse), \w{3} \d{1,2}$/u.test(moonStart.on) && named.marked && named.date > manifest.date
        && Number(moonStart.on.split(' ').at(-1)) === Number(named.date.slice(8)) && moonNext.on === '' && moonNext.back === 'Back to today' && moonNext.focus,
      JSON.stringify({ link: moonStart.on, named, moonNext }));
  }
  await moonPhone.locator('.moon-days [aria-selected="true"]').focus();
  await moonPhone.keyboard.press('Home');
  const moonFirst = await moonState();
  await moonPhone.keyboard.press('End');
  const moonLast = await moonState();
  const moonTabs = await moonPhone.locator('.moon-days [role="tab"]').evaluateAll((nodes) => nodes.map((node) => node.dataset.date));
  check('Home and End go to the first and the last of the days, the focus with them',
    moonFirst.day === moonTabs[0] && moonLast.day === moonTabs.at(-1) && moonLast.focus && moonLast.middle < 1, JSON.stringify({ moonFirst, moonLast }));
  await moonPhone.keyboard.press('Alt+ArrowLeft');
  await moonPhone.keyboard.press('Control+Home');
  check('with Alt or Ctrl the keys stay the browser’s own', (await moonState()).day === moonTabs.at(-1));
  check('390px turning the Moon moves nothing on the page',
    await measuredCls(moonPhone) === 0 && moonLast.signsTop === moonStart.signsTop && moonLast.page <= 390, JSON.stringify(moonLast));
  const moonLarge = await moonPhone.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    const top = document.querySelector('.moon-days__top');
    return { row: top.scrollWidth, room: top.clientWidth, words: [...top.children].filter((node) => node.checkVisibility()).map((node) => node.getBoundingClientRect()).map(({ left, right }) => [left, right]) };
  });
  check('390px the row over the Moon fits text twice the size', moonLarge.row <= moonLarge.room
    && moonLarge.words.length === 2 && moonLarge.words.every(([left, right]) => left >= 0 && right <= 390), JSON.stringify(moonLarge));
  await moonPhone.close();

  // On a wide screen the whole month stands in one row. The light on the large Moon follows the pointer along it, and goes
  // back when the pointer leaves; a click or a key keeps a day. The opening fits the window and nothing in it moves.
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 960, height: 700 }]) {
    const wideMoon = await newTodayPage(browser, { viewport });
    const wideAsked = [];
    wideMoon.on('request', (request) => wideAsked.push(new URL(request.url()).pathname));
    await wideMoon.clock.install(moonNoon);
    await observeLayoutShifts(wideMoon);
    const wideFace = wideMoon.waitForResponse('**/assets/moon/face.webp');
    await wideMoon.goto(`${BASE}/today/`, { waitUntil: 'load' });
    await wideFace;
    const row = wideMoon.locator('[data-moon-scroll]');
    const wideState = () => wideMoon.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const [tabs, frame] = [[...document.querySelectorAll('.moon-days [role="tab"]')], box('.moon-days__frame')];
      const tab = tabs.find((node) => node.getAttribute('aria-selected') === 'true');
      const [stage, moon, words, button, last] = ['.moon-days', '.moon-ring', '[data-moon-name]', '.moon-days__chart'].map(box).concat(tabs.at(-1).getBoundingClientRect());
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('[data-moon-name]'));
      return {
        day: tab.dataset.date, drawn: document.querySelector('.moon-days').hasAttribute('data-live'), focus: document.activeElement === tab,
        framed: Math.abs(frame.left + frame.width / 2 - tab.getBoundingClientRect().left - tab.offsetWidth / 2),
        inWindow: stage.bottom <= innerHeight && last.right <= innerWidth && tabs[0].getBoundingClientRect().left >= 0,
        clear: range.getBoundingClientRect().right <= moon.left + 1 && button.right < moon.left && button.bottom < tabs[0].getBoundingClientRect().top && moon.bottom < last.top,
        words: words.top, link: [...document.querySelectorAll('.moon-days__top button')].find((node) => node.checkVisibility())?.getBoundingClientRect().left,
        signs: box('#signs').top + scrollY, page: document.documentElement.scrollWidth,
      };
    });
    const rests = (date) => wideMoon.waitForFunction((wanted) => {
      const root = document.querySelector('.moon-days');
      const at = [...root.querySelectorAll('[role="tab"]')].findIndex((tab) => tab.dataset.date === wanted);
      return Math.abs(Number(root.querySelector('.moon-days__frame').style.getPropertyValue('--at')) - at) < 0.004 && root.querySelector('[aria-selected="true"]').dataset.date === wanted;
    }, date);
    const over = async (date) => {
      const [day, all] = [await wideMoon.locator(`.moon-days [data-date="${date}"]`).boundingBox(), await row.boundingBox()];
      await wideMoon.mouse.move(day.x + day.width / 2, all.y + all.height / 2, { steps: 8 });
    };
    const opened = await wideState();
    const lit = await wideMoon.locator('.moon-days__disc i').evaluate((node) => node.getAnimations().map((run) => run.effect.getKeyframes().length));
    check(`${viewport.width}px the light crosses the Moon once as Today opens`, lit.join() === '2', lit.join());
    check(`${viewport.width}px Today opens on its own Moon, whole and clear of the words, with the month under it`,
      opened.day === manifest.date && opened.inWindow && opened.clear && opened.framed < 1 && opened.page <= viewport.width
        && wideAsked.includes('/today/moon.webp') && !wideAsked.some((path) => path.includes('today-sunrise')), JSON.stringify(opened));
    await over(moonDate(4));
    await rests(moonDate(4));
    const pointed = await wideState();
    await wideMoon.mouse.move(viewport.width / 2, 20);
    await rests(manifest.date);
    const left = await wideState();
    check(`${viewport.width}px the Moon follows the pointer along the month and goes back when it leaves`,
      pointed.drawn && pointed.framed < 1 && pointed.words === opened.words && pointed.signs === opened.signs && left.day === manifest.date
        && (!moonStart.on || pointed.link === opened.link), JSON.stringify({ pointed, left }));
    // Whatever the day: its words stay off the ring round the Moon, and nothing under them moves.
    const crowded = await wideMoon.evaluate(() => {
      const [name, title, line, button] = ['[data-moon-name]', '[data-moon-title]', '[data-moon-line]', '.moon-days__read'].map((selector) => document.querySelector(selector));
      const moon = document.querySelector('.moon-ring').getBoundingClientRect();
      const kept = [name, title, line].map((node) => node.textContent);
      const right = (node) => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect().right; };
      const names = ['New Moon', 'Growing crescent', 'Half Moon, growing', 'Growing Moon', 'Almost full', 'Full Moon', 'Just past full', 'Fading Moon', 'Half Moon, fading', 'Fading crescent'];
      const titles = ['Mercury moves into Sagittarius', 'The Sun and Neptune get along'];
      const lines = [...JSON.parse(document.querySelector('[data-moon-days]').textContent).map((day) => day[4]), 'It seems to move backward until February 16. In astrology, a time to rethink surprises.'];
      const top = button.getBoundingClientRect().top;
      const bad = [];
      for (const text of names) { name.textContent = text; if (right(name) > moon.left + 1 || button.getBoundingClientRect().top !== top) bad.push(text); }
      for (const text of titles) { title.textContent = text; if (right(title) > moon.left + 1) bad.push(text); }
      for (const text of lines) { line.textContent = text; if (button.getBoundingClientRect().top !== top) bad.push(text); }
      [name, title, line].forEach((node, index) => { node.textContent = kept[index]; });
      return bad;
    });
    check(`${viewport.width}px every day's words have room beside the Moon`, crowded.length === 0, crowded.join(' | '));
    await wideMoon.locator(`.moon-days [data-date="${moonDate(2)}"]`).click();
    await wideMoon.mouse.move(viewport.width / 2, 20);
    await rests(moonDate(2));
    await wideMoon.keyboard.press('ArrowRight');
    await rests(moonDate(3));
    const kept = await wideState();
    const stillCls = await measuredCls(wideMoon);
    // Narrowed to a phone's width and back it keeps the day.
    await wideMoon.setViewportSize({ width: 390, height: 844 });
    await moonDay(moonDate(3), wideMoon);
    await wideMoon.setViewportSize(viewport);
    await rests(moonDate(3));
    await wideMoon.locator('.moon-days__back').click();
    await rests(manifest.date);
    check(`${viewport.width}px a click keeps a day, also as the window narrows and widens, a key goes on from it, and "Back to today" goes back`,
      kept.focus && kept.signs === opened.signs && stillCls === 0 && (await wideState()).focus, JSON.stringify({ kept, stillCls }));
    await wideMoon.close();
  }
  // The sharp screen of a computer gets the finer Moon, and only that one; the days turn on it as well.
  const sharpMoon = await newTodayPage(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const sharpAsked = [];
  sharpMoon.on('request', (request) => sharpAsked.push(new URL(request.url()).pathname));
  const sharpFace = sharpMoon.waitForResponse('**/assets/moon/face-1280.webp');
  await sharpMoon.goto(`${BASE}/today/`, { waitUntil: 'load' });
  await sharpFace;
  await sharpMoon.locator(`.moon-days [data-date="${moonDate(3)}"]`).click();
  await sharpMoon.waitForFunction(() => document.querySelector('.moon-days__disc canvas').width === 1280, null, { timeout: 15_000 }).catch(() => {});
  const sharpState = await sharpMoon.evaluate(() => ({ canvas: document.querySelector('.moon-days__disc canvas').width, live: document.querySelector('.moon-days').hasAttribute('data-live') }));
  check('a sharp wide screen gets the finer Moon and no other', sharpState.live && sharpState.canvas === 1280
    && sharpAsked.includes('/today/moon-1280.webp') && !sharpAsked.some((path) => /\/(?:moon|face)\.webp$/u.test(path)), JSON.stringify({ sharpState, asked: sharpAsked.filter((path) => /moon|face/u.test(path)) }));
  await sharpMoon.close();
  // One press on the opening's button shows a known sign's whole reading on a laptop.
  const laptop = await newTodayPage(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await laptop.addInitScript(() => localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo'));
  await laptop.goto(`${BASE}/today/`, { waitUntil: 'load' });
  await laptop.locator('.moon-days__read').click();
  await laptop.waitForFunction(() => scrollY > 400);
  await laptop.waitForTimeout(200);
  const whole = await laptop.locator('.today-cards__row[data-sign="leo"]').evaluate((row) => {
    const [reading, bar, title] = [row, document.querySelector('.nav'), document.querySelector('#signs h2')].map((node) => node.getBoundingClientRect());
    // A day whose words outgrow the room kept for them makes the spread taller: then only where it stops is checked.
    const longer = [...row.querySelectorAll('.today-cards__text')].filter((node) => node.checkVisibility())
      .some((node) => node.getBoundingClientRect().height > parseFloat(getComputedStyle(node).minHeight) + 0.5);
    return { title: title.top - bar.bottom, end: innerHeight - reading.bottom, longer };
  });
  check('1440px: the way down from the Moon stops with the title just under the bar and the sign\'s whole reading in view',
    whole.title > 0 && whole.title < 60 && (whole.end >= 0 || whole.longer), JSON.stringify(whole));
  await laptop.close();
  // A tablet held sideways: a finger that comes down on the row to scroll the page chooses no day, and one that moves along the row does.
  const tablet = await newTodayPage(browser, { viewport: { width: 1180, height: 820 }, hasTouch: true });
  await tablet.goto(`${BASE}/today/`, { waitUntil: 'load' });
  const tabletTouch = await tablet.context().newCDPSession(tablet);
  const tabletRow = await tablet.locator('[data-moon-scroll]').boundingBox();
  const swipe = async (from, by) => {
    const point = (part) => [{ x: from.x + by.x * part, y: from.y + by.y * part }];
    await tabletTouch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
    for (let i = 1; i <= 12; i += 1) {
      await tabletTouch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(i / 12) });
      await tablet.waitForTimeout(16);
    }
    await tabletTouch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await tablet.waitForTimeout(700);
    return tablet.evaluate(() => ({ away: document.querySelector('.moon-days').hasAttribute('data-away'), scrolled: scrollY }));
  };
  const onRow = { x: tabletRow.x + 90, y: tabletRow.y + 50 };
  const scrolledFrom = await swipe(onRow, { x: 6, y: -380 });
  await tablet.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await tablet.waitForTimeout(200);
  // Far enough along the row that the finger never lifts on today, wherever today stands in it.
  const turnedBy = await swipe(onRow, { x: 800, y: 4 });
  check('a finger that scrolls the page from the row of days chooses none, and one that moves along the row does',
    !scrolledFrom.away && scrolledFrom.scrolled > 100 && turnedBy.away && turnedBy.scrolled === 0, JSON.stringify({ scrolledFrom, turnedBy }));
  await tablet.close();
  // The typefaces can come a moment after the first paint: what stands in for them takes the same room.
  const roomOf = async (viewport, block) => {
    const page = await newTodayPage(browser, { viewport });
    if (block) await page.route('**/*.woff2', (route) => route.abort());
    await page.goto(`${BASE}/today/?sun=leo#signs`, { waitUntil: 'load' });
    await page.locator('.today-cards__row[data-sign="leo"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const rects = await page.evaluate(() => {
      const box = (node) => { const { left, top, right } = node.getBoundingClientRect(); return [left, top + scrollY, ...(node.matches('.btn') ? [right] : [])].map(Math.round).join(' '); };
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      const label = document.querySelector('.moon-days__day.is-today [data-edition-text]').getBoundingClientRect();
      const inside = [...document.querySelectorAll('.moon-days__go .btn')].every((node) => node.scrollWidth <= node.clientWidth);
      // Words that outgrow the room kept for them make their spread taller in one face or both: such a spread is left
      // out, so that a day with longer words can never fail this check. A first sentence and its rest share one room:
      // the room, its first sentence and all that follows it keep their places. The rest is not held: when its first
      // sentence breaks otherwise in the stand-in face, it moves by a line inside the room.
      const kept = (spread) => [...spread.querySelectorAll('.today-cards__text')].filter((node) => node.checkVisibility())
        .every((node) => node.getBoundingClientRect().height <= parseFloat(getComputedStyle(node).minHeight) + 0.5);
      const passages = kept(row) ? [...row.querySelectorAll('.today-cards__part, .today-cards__text, .today-cards__lead, .card-why')].filter((node) => node.checkVisibility()) : [];
      const buttons = [...document.querySelectorAll('.moon-days__go .btn')].map(box);
      const spread = passages.length ? [row, ...passages].map(box) : null;
      const heights = Object.fromEntries([...document.querySelectorAll('.today-cards__row')].map((other) => {
        document.documentElement.dataset.todaySunSign = other.dataset.sign;
        return [other.dataset.sign, kept(other) ? Math.round(other.getBoundingClientRect().height) : null];
      }));
      return { buttons, spread, heights, inside: inside && label.width < document.querySelector('.moon-days__day.is-today').getBoundingClientRect().width };
    });
    await page.close();
    return rects;
  };
  for (const viewport of [{ width: 940, height: 768 }, { width: 1040, height: 768 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
    const [own, standIn] = [await roomOf(viewport, false), await roomOf(viewport, true)];
    // Every sign whose words keep to their lines in both faces has one height, in both: nothing moves when the faces come, or another sign is picked.
    const heights = Object.keys(own.heights).filter((sign) => own.heights[sign] !== null && standIn.heights[sign] !== null)
      .map((sign) => `${own.heights[sign]}/${standIn.heights[sign]}`);
    const sameRoom = own.buttons.join() === standIn.buttons.join() && (!own.spread || !standIn.spread || own.spread.join() === standIn.spread.join());
    check(`${viewport.width}px: the buttons, the day's label and a sign's passages keep their places in either face`,
      own.inside && standIn.inside && sameRoom && new Set(heights).size <= 1 && (!heights.length || heights[0].split('/')[0] === heights[0].split('/')[1]),
      JSON.stringify({ own, standIn }));
  }

  // A page that stays open over midnight (UTC) stops calling the edition's neighbours tomorrow and yesterday.
  const lateMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await lateMoon.clock.install({ time: new Date(`${manifest.date}T23:50:00Z`) });
  await lateMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const lateNames = () => lateMoon.evaluate(() => ({
    day: document.querySelector('[data-moon-other]').textContent,
    state: document.documentElement.dataset.editionState,
  }));
  const spokenToday = () => lateMoon.getByRole('tab', { name: /^Today, \w+ \d+\. \w/u }).count();
  const longDay = (days) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${moonDate(days)}T12:00:00Z`));
  const lateSpoken = await spokenToday();
  await lateMoon.locator(`.moon-days [data-date="${moonDate(1)}"]`).click();
  await moonDay(moonDate(1), lateMoon);
  const beforeMidnight = await lateNames();
  await lateMoon.clock.fastForward('15:00');
  await lateMoon.waitForFunction(() => document.documentElement.dataset.editionState === 'dated');
  const afterMidnight = await lateNames();
  await lateMoon.locator(`.moon-days [data-date="${moonDate(-1)}"]`).click();
  await moonDay(moonDate(-1), lateMoon);
  const dayBefore = await lateNames();
  check('past midnight the days beside the edition are named by their weekdays',
    beforeMidnight.day === `Tomorrow, ${longDay(1).split(', ')[1]}` && afterMidnight.day === longDay(1) && dayBefore.day === longDay(-1)
      && lateSpoken === 1 && await spokenToday() === 0,
    JSON.stringify({ beforeMidnight, afterMidnight, dayBefore, lateSpoken }));
  await lateMoon.close();

  // A response can pause anywhere in the opening, and a browser can paint there.
  // Each word, the title's disc and every day of the strip come in where they stay,
  // and so do the tab bar's icons and the box of the visit count.
  // Not as a phone: there Chrome counts no move of the first half second, when the viewport tag sets the window's size.
  const moonProxy = await startStreamedPreview(BASE, (path, html) => {
    if (path !== '/today/') return [];
    const after = (text, from) => {
      const at = html.indexOf(text, from);
      assert.ok(from > 0 && at > 0, `${text} after ${from}`);
      return at + text.length;
    };
    const title = html.indexOf('data-moon-title');
    const disc = html.slice(title, html.indexOf('data-moon-line', title)).indexOf(' data-on');
    return [
      ...[...html.matchAll(/class="mobile-dock__icon"/gu)].map((icon) => after('</svg>', icon.index)),
      after('</span>', title),
      ...(disc > 0 ? [after('</picture>', title + disc)] : []),
      ...[-3, -2, -1, 0, 1, 2, 3].flatMap((days) => {
        const day = html.indexOf(`data-date="${moonDate(days)}"`);
        return [after('</span>', day), after('</svg>', day)];
      }),
      after('</strong>', html.indexOf('class="today-streak__count"')),
    ];
  }, 150);
  try {
    const slowMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, hasTouch: true });
    await observeLayoutShifts(slowMoon);
    await slowMoon.goto(`${moonProxy.origin}/today/`, { waitUntil: 'networkidle' });
    const slowCls = await measuredCls(slowMoon);
    const painted = await slowMoon.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0].startTime
      < performance.getEntriesByType('navigation')[0].responseEnd);
    check('390px: the tab bar, the opening Moon and the sign picker drawn while the page still comes in have exactly zero CLS', painted && slowCls === 0, JSON.stringify({ painted, slowCls }));
    await slowMoon.close();
    for (const viewport of [{ width: 1440, height: 900 }, { width: 960, height: 700 }]) {
      const slowWide = await newTodayPage(browser, { viewport });
      await observeLayoutShifts(slowWide);
      await slowWide.goto(`${moonProxy.origin}/today/`, { waitUntil: 'networkidle' });
      const wideCls = await measuredCls(slowWide);
      check(`${viewport.width}px: the opening drawn while the page still comes in has exactly zero CLS`, wideCls === 0, String(wideCls));
      await slowWide.close();
    }
  } finally {
    await moonProxy.close();
  }

  // Without the Moon's face, a plain Moon of each day's own shape takes the place of today's picture.
  const plainMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await plainMoon.route('**/assets/moon/face.webp', (route) => route.abort());
  await plainMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const plainState = () => plainMoon.evaluate(() => {
    const seen = (selector) => getComputedStyle(document.querySelector(`.moon-days__disc ${selector}`)).visibility === 'visible';
    const shape = (root) => document.querySelector(`${root} .small-moon path`).getAttribute('d');
    // Its circle is 20 of its 24 units across, and it is as large as the Moon it stands in for, less a hair and
    // without an outline, so that nothing of it shows round today's picture, which lies over it.
    const [disc, plain] = ['.moon-days__disc', '.moon-days__disc > .small-moon'].map((selector) => document.querySelector(selector).getBoundingClientRect());
    return { picture: seen('picture'), drawn: seen('canvas'), own: shape('.moon-days__disc') === shape('.moon-days [aria-selected="true"]'),
      fits: getComputedStyle(document.querySelector('.moon-days__disc > .small-moon circle')).stroke === 'none'
        && Math.abs(plain.width * (20 / 24) / disc.width - 0.985) < 0.01 && Math.abs(plain.left + plain.width / 2 - disc.left - disc.width / 2) < 1 };
  });
  const plainStart = await plainState();
  await plainMoon.locator(`.moon-days [data-date="${moonDate(3)}"]`).click();
  await plainMoon.waitForFunction(() => getComputedStyle(document.querySelector('.moon-days__disc picture')).visibility === 'hidden', null, { timeout: 5000 }).catch(() => {});
  const plainAway = await plainState();
  await plainMoon.locator('.moon-days__back').click();
  await plainMoon.waitForFunction(() => getComputedStyle(document.querySelector('.moon-days__disc picture')).visibility === 'visible', null, { timeout: 5000 }).catch(() => {});
  const plainBack = await plainState();
  check('without its face the Moon still has the shape of the day it stands on',
    plainStart.picture && plainStart.own && !plainAway.picture && !plainAway.drawn && plainAway.own && plainAway.fits && plainBack.picture && plainBack.own,
    JSON.stringify({ plainStart, plainAway, plainBack }));
  await plainMoon.close();

  // Offline, or where the picture fails, the plain Moon stands alone. (Safari draws a mark over a picture it could not get.)
  const lostMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await lostMoon.route(/\/today\/moon\.webp/u, (route) => route.abort());
  await lostMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const lostPicture = await lostMoon.evaluate(() => ({ pictures: document.querySelectorAll('.moon-days__disc img').length,
    plain: document.querySelector('.moon-days__disc > .small-moon').getBoundingClientRect().width > 200 }));
  check('a picture of the Moon that cannot be fetched leaves the plain Moon and no broken picture',
    lostPicture.pictures === 0 && lostPicture.plain, JSON.stringify(lostPicture));
  await lostMoon.close();

  // The day after, on the narrowest phone: the longest names of the days still leave the way back on their line.
  const narrowMoon = await newTodayPage(browser, { viewport: { width: 320, height: 690 }, isMobile: true, hasTouch: true });
  await narrowMoon.clock.install({ time: new Date(`${moonDate(1)}T12:00:00Z`) });
  await narrowMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await narrowMoon.locator('.moon-days [aria-selected="true"]').focus();
  await narrowMoon.keyboard.press('Home');
  const narrowRows = [];
  for (let day = 0; day < moonTabs.length; day += 1) {
    narrowRows.push(await narrowMoon.evaluate(() => ({
      state: document.documentElement.dataset.editionState,
      row: document.querySelector('.moon-days__top').getBoundingClientRect().height,
      signs: document.querySelector('#signs').getBoundingClientRect().top + scrollY,
    })));
    await narrowMoon.keyboard.press('ArrowRight');
  }
  check('320px on a dated page nothing moves as the days turn',
    narrowRows.every(({ state, row, signs }) => state === 'dated' && row === 44 && signs === narrowRows[0].signs), JSON.stringify(narrowRows));
  await narrowMoon.close();

  // A finger that turns the days while the page is still arriving: the words
  // and the picture are that day's once the page is there.
  const earlyMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await earlyMoon.clock.install(moonNoon);
  let letEnd;
  const rest = new Promise((resolve) => { letEnd = resolve; });
  await earlyMoon.route(`${BASE}/today/`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('</body>', '<script src="/zz-rest-of-the-page.js"></script></body>') });
  });
  await earlyMoon.route('**/zz-rest-of-the-page.js', async (route) => { await rest; await route.fulfill({ contentType: 'text/javascript', body: '' }); });
  await earlyMoon.goto(`${BASE}/today/`, { waitUntil: 'commit' });
  await earlyMoon.locator('.moon-days__go').waitFor({ state: 'attached' });
  const earlyTurn = await earlyMoon.evaluate((date) => new Promise((resolve) => {
    const scroll = document.querySelector('[data-moon-scroll]');
    const day = () => document.querySelector('.moon-days [role="tab"][aria-selected="true"]').dataset.date;
    scroll.addEventListener('scroll', () => requestAnimationFrame(() => resolve({ day: day(), drawn: document.querySelector('.moon-days').hasAttribute('data-live') })), { once: true });
    scroll.scrollLeft = 52 * [...document.querySelectorAll('.moon-days [role="tab"]')].findIndex((tab) => tab.dataset.date === date);
  }), moonDate(1));
  letEnd();
  await earlyMoon.locator('.moon-days[data-live]').waitFor({ timeout: 10_000 }).catch(() => {});
  const earlyMoonState = await earlyMoon.evaluate(() => ({
    day: document.querySelector('.moon-days [role="tab"][aria-selected="true"]').dataset.date,
    date: document.querySelector('[data-moon-other]').textContent,
    drawn: document.querySelector('.moon-days').hasAttribute('data-live'),
  }));
  check('a day turned to before the page has arrived gets its words and its Moon',
    earlyTurn.day === manifest.date && !earlyTurn.drawn && earlyMoonState.day === moonDate(1) && earlyMoonState.date.startsWith('Tomorrow, ') && earlyMoonState.drawn,
    JSON.stringify({ earlyTurn, earlyMoonState }));
  await earlyMoon.close();

  // On the smallest phones too the Moon, its line and its days keep their places, and the reading starts above the tab bar.
  for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 320, height: 568 }]) {
    const small = await newTodayPage(browser, { viewport, isMobile: true, hasTouch: true });
    await small.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
    await small.locator('.zguide-launcher').waitFor();
    const sides = await small.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const [name, fact] = ['[data-moon-name]', '[data-moon-fact]'].map((selector) => document.querySelector(selector));
      const kept = [name.textContent, fact.textContent];
      // How the Moon looks stays on one line, whatever the day.
      const wrapped = [['Just past full', 'Over 99% lit. New Moon in 14 days.'], ['Fading crescent', 'Under 1% lit. New Moon next day.'], ['Full Moon', 'Fully lit. Exactly full at 23:59 UTC.'], ['Half Moon, growing', '48% lit. Full in 8 days.']]
        .filter(([look, words]) => { name.textContent = look; fact.textContent = words; return Math.abs(box('[data-moon-name]').top - box('[data-moon-fact]').top) > 1 || fact.getClientRects().length > 1 || box('[data-moon-fact]').height > 24; });
      [name.textContent, fact.textContent] = kept;
      return { ring: box('.moon-ring').width, reading: box('#signs').top, dock: box('[data-mobile-dock]').top, wrapped, page: document.documentElement.scrollWidth };
    });
    check(`${viewport.width}px the Moon's looks stay on one line and nothing is wider than the phone`,
      sides.ring >= 200 && sides.wrapped.length === 0 && sides.page <= viewport.width, JSON.stringify(sides));
    // The smallest has room for the Moon and its days; the signs' heading peeks in on every other.
    if (viewport.height >= 640) check(`${viewport.width}px the signs start above the tab bar`, sides.reading + 40 <= sides.dock, JSON.stringify(sides));
    // With one of the longest sentences the Moon has: nothing under it moves as the days turn.
    const tall = await small.evaluate(() => {
      const line = document.querySelector('[data-moon-line]');
      const days = JSON.parse(document.querySelector('[data-moon-days]').textContent).map((day) => day[4]);
      line.textContent = '';
      const kept = line.getBoundingClientRect().height;
      return [...days, 'It seems to move backward until February 16. In astrology, a time to rethink surprises.'].filter((text) => {
        line.textContent = text;
        return line.getBoundingClientRect().height > kept + 0.5;
      });
    });
    check(`${viewport.width}px every day's sentence keeps to its two lines`, tall.length === 0, tall.join(' | '));
    await small.close();
  }

  // With a saved chart the reading itself starts on the first screen: its headline whole, and the sentence under it begun.
  // The ring stands turned to the rising sign from the first paint, with every symbol of the chart in its own sign.
  for (const viewport of [{ width: 390, height: 844 }, { width: 412, height: 780 }, { width: 360, height: 640 }]) {
    const own = await newTodayPage(browser, { viewport, isMobile: true, hasTouch: true });
    await observeLayoutShifts(own);
    await own.addInitScript((saved) => localStorage.setItem('zodiacs.profile.v1', JSON.stringify(saved)), profile);
    await own.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
    await own.locator('.today-reading--resolved .focus-note').waitFor();
    if (OUT) await own.screenshot({ path: `${OUT}/today-own-chart-${viewport.width}.png` });
    const first = await own.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      return { scrollY, ring: box('.moon-ring').width, days: box('.moon-days__frame').bottom, head: box('.focus-reading h2').top, headEnds: box('.focus-reading h2').bottom,
        sentence: box('.focus-aspect').top, dock: box('[data-mobile-dock]').top, rows: document.querySelectorAll('.focus-days').length,
        marks: document.querySelectorAll('[data-ring-marks] > g').length, cls: globalThis.__zdxLayoutShifts.reduce((sum, value) => sum + value, 0) };
    });
    check(`${viewport.width}px the reading of a saved chart starts on the first screen, under the one row of days`,
      first.scrollY === 0 && first.ring >= 200 && first.days < first.head && first.headEnds <= first.dock && first.sentence + 20 <= first.dock
        && first.rows === 0 && first.marks > 0 && first.cls === 0, JSON.stringify(first));
    await own.close();
  }

  // Printed from a computer, the page opens with its headline: the days cannot be turned on paper.
  const paper = await newTodayPage(browser, { viewport: { width: 718, height: 1020 } });
  await paper.emulateMedia({ media: 'print' });
  await paper.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  check('on paper Today opens with its headline', await paper.evaluate(() => {
    const title = document.querySelector('.today-hero h1').getBoundingClientRect();
    return title.width > 100 && title.height > 20 && !document.querySelector('.moon-days').checkVisibility();
  }));
  await paper.close();

  // With reduced motion the light does not cross the Moon, and a day changes at once.
  const stillMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await stillMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const stillMoonState = await stillMoon.evaluate((tomorrow) => {
    const scroll = document.querySelector('[data-moon-scroll]');
    const before = scroll.scrollLeft;
    document.querySelector(`.moon-days [data-date="${tomorrow}"]`).click();
    return { animation: getComputedStyle(document.querySelector('.moon-days__disc i')).animationName, moved: scroll.scrollLeft - before };
  }, moonDate(1));
  check('reduced motion keeps the Moon still and turns a day at once', stillMoonState.animation === 'none' && Math.abs(stillMoonState.moved - 52) < 1, JSON.stringify(stillMoonState));
  await stillMoon.close();

  // "Light today's Moon": for a reader with a chart, the day is kept by
  // holding, not by a tap, and shows here and among the days at the top. The
  // visit the page has counted in the same record stays counted.
  const lightPhone = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC' });
  await lightPhone.clock.install(moonNoon);
  await lightPhone.addInitScript(([saved, record]) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(saved));
    localStorage.setItem('zodiacs.today.v1', JSON.stringify(record));
  }, [profile, { version: 1, count: 4, lastOpenedUtcDay: moonDate(-1) }]);
  await lightPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await lightPhone.waitForFunction(() => JSON.parse(localStorage.getItem('zodiacs.today.v1')).count === 5);
  const lightState = () => lightPhone.evaluate(() => {
    const record = JSON.parse(localStorage.getItem('zodiacs.today.v1') ?? '{}');
    return {
      title: document.querySelector('#moon-light-title').innerText,
      count: document.querySelector('[data-light-count]').innerText,
      kept: record.readLocalDays ?? [],
      visits: `${record.count} ${record.lastOpenedUtcDay}`,
      days: [...document.querySelectorAll('.moon-days__day[data-read]')].map((day) => day.dataset.date),
    };
  });
  const lightPress = lightPhone.locator('[data-light-press]');
  await lightPress.scrollIntoViewIfNeeded();
  await lightPress.click();
  const lightTapped = await lightState();
  const lightBox = await lightPress.boundingBox();
  await lightPhone.mouse.move(lightBox.x + lightBox.width / 2, lightBox.y + lightBox.height / 2);
  await lightPhone.mouse.down();
  await lightPhone.locator('.moon-light[data-lit]').waitFor({ timeout: 5000 });
  await lightPhone.mouse.up();
  const lightHeld = await lightState();
  check('a tap leaves today\'s Moon dark; holding it lights the day here and at the top',
    lightTapped.title === 'Light today’s Moon' && lightTapped.kept.length === 0
      && lightHeld.title === 'Today is lit' && /^1 of (29|30) Moons lit this month\.$/u.test(lightHeld.count)
      && lightHeld.kept.join() === manifest.date && lightHeld.days.join() === manifest.date && lightHeld.visits === `5 ${manifest.date}`,
    JSON.stringify({ lightTapped, lightHeld }));
  await lightPhone.close();

  // Days the reader has cleared since the page opened do not come back with the next one.
  const clearedMoon = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'UTC' });
  await clearedMoon.clock.install(moonNoon);
  await clearedMoon.addInitScript(([saved, record]) => {
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(saved));
    localStorage.setItem('zodiacs.today.v1', JSON.stringify(record));
  }, [profile, { version: 1, count: 2, lastOpenedUtcDay: moonDate(-1), readLocalDays: [moonDate(-2), moonDate(-1)] }]);
  await clearedMoon.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  const clearedBefore = await clearedMoon.locator('.moon-days__day[data-read]').count();
  await clearedMoon.evaluate(() => localStorage.removeItem('zodiacs.today.v1'));
  await clearedMoon.locator('[data-light-press]').focus();
  await clearedMoon.keyboard.press('Enter');
  const clearedAfter = await clearedMoon.evaluate(() => ({
    kept: JSON.parse(localStorage.getItem('zodiacs.today.v1') ?? '{}').readLocalDays?.join(),
    days: [...document.querySelectorAll('.moon-days__day[data-read]')].map((day) => day.dataset.date).join(),
  }));
  check('a key lights the day at once, and cleared days stay cleared',
    clearedBefore === 2 && clearedAfter.kept === manifest.date && clearedAfter.days === manifest.date, JSON.stringify({ clearedBefore, clearedAfter }));
  await clearedMoon.close();

  // A phone that remembers a sign has that sign's reading right under the
  // Moon, as three cards in a row (Today in three cards, owner-approved
  // 2026-12-10): the first card, on its painting, with the start of its lead
  // line above the tab bar, and nothing moves while the page loads.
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
  const returningPhoneOpening = await moonOpening(returningPhone);
  check(
    '390px stored Sun sign opens on the Moon, with its reading starting above the tab bar',
    returningPhoneOpening.opensOnTheMoon,
    JSON.stringify(returningPhoneOpening),
  );
  const returningPhoneState = await returningPhone.evaluate(() => {
    const card = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card');
    const rect = card.getBoundingClientRect();
    const reading = card.querySelector('.today-cards__lead');
    return {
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
      streakBoxes: document.querySelector('.today-card__head').getClientRects().length,
    };
  });
  check('390px stored Sun sign loads with exactly zero CLS', returningPhoneCls === 0, String(returningPhoneCls));
  // The card comes with its picture, its sign and the start of its reading
  // above the tab bar. Not the whole card: the sentence above it and
  // the reading itself are the day's own words, one line some days and four
  // on others, and a check that needed the card's last line on that screen
  // would fail the edition of a day with more to say.
  check(
    '390px stored Sun sign reading starts under the Moon, above the tab bar',
    returningPhoneState.top > 0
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
      && returningPhoneState.streak === 'hidden'
      && returningPhoneState.streakBoxes === 0,
    JSON.stringify(returningPhoneState),
  );
  if (OUT) await returningPhone.screenshot({ path: `${OUT}/today-stored-sign-390.png` });
  // The dial is at rest at the top of the page and has turned well round
  // once the page has scrolled 400px, the card by then in full view; with
  // reduced motion the card keeps its painting still, including the separate
  // portrait layer.
  const dialTurn = async (y) => {
    // At once: the page's own scrolling is smooth, and after the Moon's button
    // it has a way to come back.
    await returningPhone.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await returningPhone.waitForTimeout(150);
    return returningPhone.evaluate(() => {
      const card = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card');
      const rotate = getComputedStyle(card, '::before').rotate;
      return rotate === 'none' ? 0 : Number.parseFloat(rotate);
    });
  };
  const dialAtRest = await dialTurn(0);
  const dialScrolled = await dialTurn(400);
  await dialTurn(0);
  check(
    '390px stored Sun sign dial rests at the top and turns as the page scrolls',
    dialAtRest < 0.2 && dialScrolled > 2.5 && dialScrolled <= 3.2,
    `${dialAtRest}deg at 0px, ${dialScrolled}deg at 400px`,
  );
  // The text above the card changes height with each day's sentence (the
  // 2026-12-10 edition's was a line shorter, and the dial, then timed from
  // the card's place on the screen, stood part turned at the top of the
  // page). The rest must not move with it: with the opening 40px shorter and
  // 80px taller the card stands elsewhere and the dial is still at rest.
  const dialWithOpening = async (style) => {
    const top = await returningPhone.evaluate((value) => {
      document.querySelector('.moon-days').style.cssText = value;
      return document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card').getBoundingClientRect().top + scrollY;
    }, style);
    return { top, rest: await dialTurn(0) };
  };
  const openingAsPublished = await dialWithOpening('');
  const openingShorter = await dialWithOpening('margin-bottom:-40px');
  const openingTaller = await dialWithOpening('margin-bottom:80px');
  await dialWithOpening('');
  check(
    '390px stored Sun sign dial rests at the top whatever the height of the text above the card',
    openingShorter.top < openingAsPublished.top - 20 && openingTaller.top > openingAsPublished.top + 60
      && openingShorter.rest < 0.2 && openingTaller.rest < 0.2,
    JSON.stringify({ openingAsPublished, openingShorter, openingTaller }),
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
  // A narrow short phone (320 by 700) is held to the same: the painting gives
  // up more there, and an earlier day's ending keeps a smaller heading, so the
  // row is no taller than its readings need.
  for (const [shortWidth, shortHeight, state, now, lead] of [[360, 640], [320, 700]].flatMap((shortScreen) => [
    ['current', `${editionDate}T12:00:00Z`, 'Today, protect the conditions that make home and private life workable.'],
    ['dated', `${nextDay}T06:00:00Z`, `For the ${editionLabel} edition, protect the conditions that make home and private life workable.`],
  ].map((edition) => [...shortScreen, ...edition]))) {
    const shortSize = `${shortWidth}x${shortHeight}`;
    const shortPhone = await newTodayPage(browser, {
      viewport: { width: shortWidth, height: shortHeight },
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
    const shortCard = await shortPhone.evaluate(([text, endSky]) => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      // The ending's "Next in the sky" sentence is the day's own too: at 320
      // wide it is held to one fixed sentence, as the readings are.
      if (endSky) for (const node of row.querySelectorAll('.today-cards__next > span')) node.textContent = endSky;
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
    }, [lead, shortWidth < 350 ? 'The Sun enters Capricorn on Monday, December 21, at 20:50, your time.' : null]);
    check(`${shortSize} ${state} edition: stored Sun sign loads with exactly zero CLS`, shortPhoneCls === 0 && shortCard.state === state, `${shortPhoneCls} ${shortCard.state}`);
    check(
      `${shortSize} ${state} edition: with the row at the top, card 1's lead, its reason and Next all sit between the top bar and the tab bar`,
      shortCard.card >= shortCard.topBar
        && [shortCard.lead, shortCard.rest, shortCard.next].every(([top, bottom]) => top >= shortCard.topBar && bottom <= shortCard.tabBar),
      JSON.stringify(shortCard),
    );
    check(
      `${shortSize} ${state} edition: the shorter painting stays inside the clock face's window`,
      shortCard.art >= 0.25 * shortCard.width && shortCard.art <= 0.65 * shortCard.width && shortCard.art < 128,
      JSON.stringify(shortCard),
    );
    // A passage's first sentence and its rest sit in a wrapper that a phone lays out as part of the card: they line up
    // with the card's heading, and a word too long for the line leaves the card's other parts inside it.
    const lined = await shortPhone.evaluate((long) => {
      const card = document.querySelector('.today-cards__row[data-sign="leo"] .today-cards__card');
      const edges = ['.today-cards__part', '.today-cards__lead', '.today-cards__rest'].map((selector) => Math.round(card.querySelector(selector).getBoundingClientRect().left));
      if (!long) return { edges };
      card.querySelector('.today-cards__lead').textContent = 'Today, Kommunikationsschwierigkeiten ask for patience.';
      const { right } = card.getBoundingClientRect();
      const out = ['.today-cards__part', '.today-cards__confidence', '.today-cards__rest', '.today-cards__go']
        .map((selector) => Math.round(card.querySelector(selector).getBoundingClientRect().right - right));
      return { edges, out };
    }, shortWidth < 350 && state === 'current');
    check(`${shortSize} ${state} edition: card 1's first sentence and its rest line up with its heading`,
      lined.edges.every((edge) => edge === lined.edges[0]), JSON.stringify(lined));
    if (lined.out) {
      check(`${shortSize}: a word too long for the line keeps card 1's heading, confidence, rest and Next inside the card`,
        lined.out.every((overflow) => overflow <= 0), JSON.stringify(lined));
    }
    await shortPhone.close();
  }

  // The first card says what differs from the edition before (ZOD-473): one
  // control opposite the count, lying over the picture, so the card and its
  // Next button stand exactly where they stood without it. Open, it shows
  // what was calculated for the two dates' noons apart from the reading, and
  // it names dates, never a visit. Checked at 320 by 700 and 360 by 640, on
  // the edition's own day and on the day after.
  const priorDay = new Date(Date.parse(`${editionDate}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const shortDay = (day) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
  let comparisonBuilt = null;
  for (const [width, height] of [[320, 700], [360, 640]]) {
    for (const [state, now] of [['current', `${editionDate}T12:00:00Z`], ['dated', `${nextDay}T06:00:00Z`]]) {
      const size = `${width}x${height} ${state} edition`;
      const sincePhone = await newTodayPage(browser, { viewport: { width, height }, isMobile: true, hasTouch: true });
      await sincePhone.clock.install({ time: new Date(now) });
      await observeLayoutShifts(sincePhone);
      await sincePhone.addInitScript(() => {
        localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
      });
      await sincePhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
      await sincePhone.waitForFunction(() => (
        document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
      ));
      const sinceCls = await measuredCls(sincePhone);
      // The build compares only when its own recalculation of the edition's
      // sky agrees with the published one and the edition before is at hand;
      // on a day it cannot, the card must carry no comparison at all.
      comparisonBuilt = await sincePhone.evaluate(() => JSON.parse(document.getElementById('today-cards-data').textContent).prior ?? null);
      if (comparisonBuilt === null) {
        const stray = await sincePhone.evaluate(() => document.querySelectorAll('.card-since, .card-since__new').length);
        check(`${size}: with no edition before to compare, the first card says nothing about change`, stray === 0, String(stray));
        await sincePhone.close();
        continue;
      }
      check(`${size}: the comparison is with the edition one day before`, comparisonBuilt === priorDay, String(comparisonBuilt));
      const closed = await sincePhone.evaluate(() => {
        const row = document.querySelector('.today-cards__row[data-sign="leo"]');
        const topBar = document.querySelector('.nav-wrap').getBoundingClientRect().bottom;
        window.scrollTo({ top: row.getBoundingClientRect().top + scrollY - topBar, behavior: 'instant' });
        const card = row.querySelector('.today-cards__card');
        const since = card.querySelector('.card-since');
        const rect = (node) => {
          const box = node.getBoundingClientRect();
          return [box.left, box.top, box.right, box.bottom].map((value) => Math.round(value * 100) / 100);
        };
        const layout = () => JSON.stringify([
          rect(card),
          ...['.today-cards__count', '.today-cards__part', '.today-cards__basis', '.today-cards__lead', '.card-why > summary', '.today-cards__go']
            .map((selector) => rect(card.querySelector(selector))),
          rect(document.querySelector('.today-sign-picker')),
        ]);
        const withControl = layout();
        since.style.display = 'none';
        const withoutControl = layout();
        since.style.display = '';
        const summary = since.querySelector('summary');
        const label = summary.querySelector('[data-edition-text]');
        return {
          state: document.documentElement.getAttribute('data-edition-state'),
          sameLayout: withControl === withoutControl,
          topBar,
          tabBar: document.querySelector('[data-mobile-dock]').getBoundingClientRect().top,
          card: rect(card),
          summary: rect(summary),
          label: label.textContent,
          labelBox: rect(label),
          count: rect(card.querySelector('.today-cards__count')),
          next: rect(card.querySelector('.today-cards__go')),
          open: since.open,
          newLabel: [...card.querySelectorAll('.card-since__new')].map((node) => getComputedStyle(node).display),
        };
      });
      check(`${size}: the first card with its comparison loads with exactly zero CLS`, sinceCls === 0 && closed.state === state, `${sinceCls} ${closed.state}`);
      check(
        `${size}: the comparison costs the first card no height, so Next stands where it stood`,
        closed.sameLayout && !closed.open,
        JSON.stringify(closed),
      );
      check(
        `${size}: the comparison names the edition before by its date, in this edition's own terms`,
        closed.label === (state === 'current' ? `Since ${shortDay(priorDay)}` : `${shortDay(priorDay)} to ${priorDay.slice(0, 7) === editionDate.slice(0, 7) ? Number(editionDate.slice(8)) : shortDay(editionDate)}`),
        closed.label,
      );
      const [sLeft, sTop, sRight, sBottom] = closed.summary;
      check(
        `${size}: the comparison's control is a full 44px target between the top bar and the tab bar, clear of the count`,
        sTop >= closed.topBar && sBottom <= closed.tabBar
          && sLeft >= closed.card[0] && sRight <= closed.count[0]
          && sBottom - sTop >= 44
          && Math.abs((closed.labelBox[1] + closed.labelBox[3]) / 2 - (closed.count[1] + closed.count[3]) / 2) <= 2,
        JSON.stringify(closed),
      );
      check(
        `${size}: no reader is told a part is new unless this browser read the edition before`,
        closed.newLabel.every((display) => display === 'none'),
        JSON.stringify(closed.newLabel),
      );

      // Opened from the keyboard: the focus ring shows, the measured sky
      // comes first under its own heading, the reading under another, and
      // the reason and the comparison never stand open together.
      const firstCard = sincePhone.locator('.today-cards__row[data-sign="leo"] .today-cards__card').first();
      const sinceSummary = firstCard.locator('.card-since > summary');
      const kept = () => sincePhone.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort(), document.cookie]));
      const keptBefore = await kept();
      const asked = [];
      const onRequest = (request) => {
        const url = new URL(request.url());
        if (url.origin !== new URL(BASE).origin || url.pathname.startsWith('/api/')) asked.push(url.href);
      };
      sincePhone.on('request', onRequest);
      await sinceSummary.focus();
      await sinceSummary.press('Enter');
      const opened = await firstCard.evaluate((card) => {
        const since = card.querySelector('.card-since');
        const summary = since.querySelector('summary');
        const ring = getComputedStyle(summary);
        const panel = since.querySelector('.card-since__panel');
        const kickers = [...panel.querySelectorAll('.card-since__kicker')];
        const sky = panel.querySelector('.card-since__sky');
        return {
          open: since.open,
          focused: document.activeElement === summary && summary.matches(':focus-visible'),
          ring: [ring.outlineStyle, ring.outlineWidth],
          rest: card.querySelector('.today-cards__rest') ? getComputedStyle(card.querySelector('.today-cards__rest')).display : 'none',
          kickers: kickers.map((node) => node.textContent),
          rows: [...sky.querySelectorAll('div')].map((node) => [node.querySelector('dt').textContent, node.querySelector('dd').textContent]),
          // The sky's rows stand before the reading's heading, which draws its own rule.
          apart: kickers.length === 2
            && Boolean(sky.compareDocumentPosition(kickers[1]) & Node.DOCUMENT_POSITION_FOLLOWING)
            && getComputedStyle(kickers[1]).borderTopWidth === '1px',
          line: panel.querySelector('.card-since__line')?.textContent ?? '',
          words: panel.textContent,
          moving: [getComputedStyle(summary).animationName, getComputedStyle(panel).animationName],
          panelBottom: panel.getBoundingClientRect().bottom,
          cardBottom: card.getBoundingClientRect().bottom,
        };
      });
      check(
        `${size}: the comparison opens from the keyboard with a visible focus ring`,
        opened.open && opened.focused && opened.ring[0] === 'solid' && opened.ring[1] === '2px',
        JSON.stringify(opened.ring),
      );
      check(
        `${size}: open, the two dates' Moon is measured apart from the reading`,
        opened.rest === 'none'
          // The reading's half is there whenever the earlier edition's words are at hand.
          && JSON.stringify(opened.kickers) === JSON.stringify(opened.line ? ['Calculated for noon UTC', 'The reading'] : ['Calculated for noon UTC'])
          && opened.rows.length === 2
          && opened.rows[0][0] === shortDay(priorDay) && opened.rows[1][0] === shortDay(editionDate)
          && opened.rows.every(([, fact]) => /^Moon \d{1,3}\.\d% lit, in [A-Z][a-z]+$/u.test(fact))
          && (!opened.line || (opened.apart && /^(All three parts (changed|read as they did on [A-Z][a-z]+ \d{1,2})\.|Parts? \d)/u.test(opened.line)))
          && opened.panelBottom <= opened.cardBottom,
        JSON.stringify(opened),
      );
      check(
        `${size}: the comparison names dates, never a visit, and calls nothing new`,
        !/\bnew\b|miss|last visit|since you|while you|welcome back/iu.test(opened.words)
          && !/[–—]/u.test(opened.words),
        opened.words,
      );
      check(`${size}: the comparison opens without animation`, opened.moving.every((name) => name === 'none'), JSON.stringify(opened.moving));
      // Opening one panel closes the other in the details element's toggle
      // event, a task after the key press. Each step focuses the summary,
      // confirms it holds focus, presses Enter, then waits (up to 3 s) for
      // the state it expects before reading it; a step that never gets there
      // is read as it stands and fails below, with what held focus.
      const cardHandle = await firstCard.elementHandle();
      const panels = () => firstCard.evaluate((card) => [card.querySelector('.card-why').open, card.querySelector('.card-since').open]);
      const step = async (summary, expected) => {
        await summary.focus();
        const handle = await summary.elementHandle();
        await sincePhone.waitForFunction((node) => document.activeElement === node, handle, { timeout: 2000 }).catch(() => {});
        const focused = await sincePhone.evaluate(() => {
          const node = document.activeElement;
          return node ? `${node.tagName.toLowerCase()}${node.parentElement?.className ? ` in .${String(node.parentElement.className).split(' ')[0]}` : ''}` : 'none';
        });
        await sincePhone.keyboard.press('Enter');
        await sincePhone.waitForFunction(({ card, want }) => (
          card.querySelector('.card-why').open === want[0] && card.querySelector('.card-since').open === want[1]
        ), { card: cardHandle, want: expected }, { timeout: 3000 }).catch(() => {});
        return { state: await panels(), focused };
      };
      const reason = await step(firstCard.locator('.card-why > summary'), [true, false]);
      const since = await step(sinceSummary, [false, true]);
      const closing = await step(sinceSummary, [false, false]);
      const reasonOpen = reason.state;
      const sinceOpen = since.state;
      const bothClosed = await firstCard.evaluate((card) => [card.querySelector('.card-why').open, card.querySelector('.card-since').open, card.querySelector('.today-cards__rest') ? getComputedStyle(card.querySelector('.today-cards__rest')).display : 'block']);
      check(
        `${size}: the reason and the comparison take turns, and closing gives the passage back`,
        JSON.stringify(reasonOpen) === '[true,false]' && JSON.stringify(sinceOpen) === '[false,true]'
          && bothClosed[0] === false && bothClosed[1] === false && bothClosed[2] !== 'none',
        JSON.stringify({ reasonOpen, sinceOpen, bothClosed, focused: [reason.focused, since.focused, closing.focused] }),
      );
      // A quick switch can precede either queued toggle event. In a browser
      // with native details grouping the most recent action wins immediately.
      const quickSwitch = await firstCard.evaluate((card) => {
        const why = card.querySelector('.card-why');
        const since = card.querySelector('.card-since');
        const states = [];
        for (const panel of [since, why, since, since]) {
          panel.querySelector('summary').click();
          states.push([why.open, since.open]);
        }
        return states;
      });
      check(
        `${size}: rapid switches keep only the last explanation open, then close it`,
        JSON.stringify(quickSwitch) === '[[false,true],[true,false],[false,true],[false,false]]',
        JSON.stringify(quickSwitch),
      );
      sincePhone.off('request', onRequest);
      check(
        `${size}: the comparison stores nothing and sends nothing`,
        await kept() === keptBefore && asked.length === 0,
        JSON.stringify(asked),
      );
      if (OUT) await sincePhone.screenshot({ path: `${OUT}/today-since-${width}x${height}-${state}.png` });
      await sincePhone.close();
    }
  }

  // "New in part N" is the one place the word appears, and only for a
  // browser whose own record says it last opened Today on the earlier
  // edition's date, while this edition is the day's own. A reader who was
  // away longer, or who has already opened this edition, or who is looking
  // at an earlier day's edition, never sees it. The label's part depends on
  // the day's words, so on a day whose first part changed (no jump to offer)
  // the check stands a label in the card as the component writes it.
  const twoDaysBefore = new Date(Date.parse(`${editionDate}T12:00:00Z`) - 2 * 86_400_000).toISOString().slice(0, 10);
  for (const [who, lastOpened, now, shown] of comparisonBuilt === null ? [] : [
    ['was here for the edition before', priorDay, `${editionDate}T12:00:00Z`, true],
    ['has already opened this edition', editionDate, `${editionDate}T12:00:00Z`, false],
    ['was last here two days before', twoDaysBefore, `${editionDate}T12:00:00Z`, false],
    ['is shown an earlier day\'s edition', priorDay, `${nextDay}T06:00:00Z`, false],
    ['has no record at all', null, `${editionDate}T12:00:00Z`, false],
  ]) {
    const newPhone = await newTodayPage(browser, { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    await newPhone.clock.install({ time: new Date(now) });
    await observeLayoutShifts(newPhone);
    await newPhone.addInitScript((day) => {
      localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
      if (day && !sessionStorage.getItem('zdx-seeded')) {
        sessionStorage.setItem('zdx-seeded', '1');
        localStorage.setItem('zodiacs.today.v1', JSON.stringify({ version: 1, count: 3, lastOpenedUtcDay: day }));
      }
    }, lastOpened);
    await newPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
    await newPhone.waitForFunction(() => (
      document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
    ));
    const newCls = await measuredCls(newPhone);
    const label = await newPhone.evaluate(() => {
      const row = document.querySelector('.today-cards__row[data-sign="leo"]');
      const topBar = document.querySelector('.nav-wrap').getBoundingClientRect().bottom;
      window.scrollTo({ top: row.getBoundingClientRect().top + scrollY - topBar, behavior: 'instant' });
      const card = row.querySelector('.today-cards__card');
      let link = card.querySelector('.card-since__new');
      const stoodIn = !link;
      if (!link) {
        link = Object.assign(document.createElement('a'), { className: 'card-since__new', href: '#today-card-leo-3' });
        link.setAttribute('data-today-cards-jump', '');
        link.innerHTML = 'New in part 3<span aria-hidden="true"> →</span>';
        card.append(link);
      }
      const box = link.getBoundingClientRect();
      const count = card.querySelector('.today-cards__count').getBoundingClientRect();
      const cardBox = card.getBoundingClientRect();
      return {
        stoodIn,
        text: link.textContent,
        part: Number(link.getAttribute('href').split('-').pop()),
        display: getComputedStyle(link).display,
        returning: document.querySelector('[data-today-cards]').hasAttribute('data-today-returning'),
        state: document.documentElement.getAttribute('data-edition-state'),
        inPlace: box.top >= count.bottom - 12 && box.right <= cardBox.right && box.left >= cardBox.left
          && box.bottom <= card.querySelector('.today-cards__part').getBoundingClientRect().top && box.height >= 24,
        tabBar: document.querySelector('[data-mobile-dock]').getBoundingClientRect().top,
        box: [box.left, box.top, box.right, box.bottom],
      };
    });
    check(
      `"New in part N" ${shown ? 'shows' : 'stays hidden'} for a reader who ${who}`,
      (label.display !== 'none') === shown && newCls === 0 && /^New in parts? \d/u.test(label.text)
        && (!shown || (label.inPlace && label.box[3] <= label.tabBar)),
      JSON.stringify(label),
    );
    if (shown) {
      if (OUT) await newPhone.screenshot({ path: `${OUT}/today-new-in-part-360x640.png` });
      await newPhone.locator('.today-cards__row[data-sign="leo"] .card-since__new').click();
      await newPhone.waitForFunction((part) => {
        const row = document.querySelector('.today-cards__row[data-sign="leo"]');
        const card = row.children[part - 1];
        return Math.abs(card.getBoundingClientRect().left - row.getBoundingClientRect().left - 20) < 4;
      }, label.part);
      const landed = await newPhone.evaluate((part) => {
        const row = document.querySelector('.today-cards__row[data-sign="leo"]');
        return { focus: document.activeElement === row.children[part - 1], hash: location.hash };
      }, label.part);
      check(
        '"New in part N" goes straight to that part and moves the focus there',
        landed.focus && landed.hash === '' && await measuredCls(newPhone) === 0,
        JSON.stringify(landed),
      );
      // Opened again the same day, this edition is not new a second time.
      await newPhone.reload({ waitUntil: 'networkidle' });
      const again = await newPhone.evaluate(() => document.querySelector('[data-today-cards]').hasAttribute('data-today-returning'));
      check('the same edition is not called new on a second visit', again === false, String(again));
    }
    await newPhone.close();
  }

  // The twelve signs as a dial (ZOD-468). With a remembered sign, the row
  // under the cards turns with a thumb and each sign snaps to the middle,
  // under the index; the sign it rests on shows its cards. The dial is the
  // row's own scroll: the cards above keep their swipe, an upward drag that
  // starts on the dial still scrolls the page, and nothing on screen jumps
  // when the cards change. A tap and the keyboard still choose a sign.
  const dialPhone = await newTodayPage(browser, {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await observeLayoutShifts(dialPhone);
  const dialErrors = [];
  dialPhone.on('pageerror', (error) => dialErrors.push(String(error)));
  dialPhone.on('console', (message) => {
    if (message.type() === 'error' || /vibrate/iu.test(message.text())) dialErrors.push(message.text());
  });
  const dialAsked = [];
  dialPhone.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== new URL(BASE).origin || url.pathname.startsWith('/api/')) dialAsked.push(url.href);
  });
  await dialPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    globalThis.__zdxTicks = [];
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value(pattern) {
        globalThis.__zdxTicks.push(pattern);
        return true;
      },
    });
  });
  await dialPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await dialPhone.waitForFunction(() => (
    document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
  ));
  // A thumb: a touch that goes down, moves and rests before it lifts, so the
  // row is let go without a fling and the snap alone decides where it rests.
  const thumbDrag = async (target, point, { x = 0, y = 0 }) => {
    const touch = await target.context().newCDPSession(target);
    const from = { x: Math.round(point.x), y: Math.round(point.y) };
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    for (let step = 1; step <= 12; step += 1) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: from.x + Math.round((x * step) / 12), y: from.y + Math.round((y * step) / 12) }],
      });
      await target.waitForTimeout(16);
    }
    await target.waitForTimeout(120);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
    await target.waitForTimeout(600);
  };
  const drag = (point, by) => thumbDrag(dialPhone, point, by);
  const dialState = () => dialPhone.evaluate(() => {
    const dial = document.querySelector('.today-sign-picker__grid');
    const box = dial.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    const stops = [...dial.querySelectorAll('.today-sign')];
    const slug = (stop) => stop?.getAttribute('href').replace('#today-sun-sign-', '') ?? null;
    const centre = (stop) => stop.getBoundingClientRect().left + stop.getBoundingClientRect().width / 2;
    const nearest = stops.reduce((best, stop) => (Math.abs(centre(stop) - middle) < Math.abs(centre(best) - middle) ? stop : best));
    const rows = [...document.querySelectorAll('.today-cards__row')].filter((row) => getComputedStyle(row).display !== 'none');
    const row = rows[0];
    return {
      chosen: slug(dial.querySelector('.today-sign[aria-current="true"]')),
      resting: slug(nearest),
      offCentre: Math.round(Math.abs(centre(nearest) - middle) * 10) / 10,
      left: dial.scrollLeft,
      top: Math.round(box.top * 10) / 10,
      middle: { x: middle, y: box.top + box.height / 2 },
      rows: rows.map((entry) => entry.getAttribute('data-sign')),
      card: row ? [...row.children].findIndex((card) => Math.abs(card.getBoundingClientRect().left - row.getBoundingClientRect().left - 20) < 4) : -1,
      cardPoint: row ? { x: row.getBoundingClientRect().left + row.getBoundingClientRect().width / 2, y: Math.max(120, row.getBoundingClientRect().bottom - 160) } : null,
      saved: localStorage.getItem('zodiacs:today-sun-sign:v1'),
      scrollY: Math.round(scrollY),
      ticks: globalThis.__zdxTicks.slice(),
      focus: slug(document.activeElement?.closest?.('.today-sign')),
    };
  });
  const dialMade = await dialPhone.evaluate(() => {
    const nav = document.querySelector('.today-sign-picker');
    const dial = nav.querySelector('.today-sign-picker__grid');
    const style = getComputedStyle(dial);
    const stops = [...dial.querySelectorAll('.today-sign')];
    return {
      flag: style.getPropertyValue('--today-dial').trim(),
      snap: style.scrollSnapType,
      touch: style.touchAction,
      over: style.overscrollBehaviorX,
      align: getComputedStyle(stops[0]).scrollSnapAlign,
      height: nav.getBoundingClientRect().height,
      index: getComputedStyle(nav, '::before').content !== 'none',
      tabbable: stops.every((stop) => stop.tabIndex === 0),
      page: document.documentElement.scrollWidth,
      viewport: innerWidth,
    };
  });
  const dialStart = await dialState();
  check(
    'the sign dial is the row\'s own scroll, snapping each sign to the middle under a fixed index',
    dialMade.flag === '1' && dialMade.snap === 'x mandatory' && dialMade.align === 'center'
      && dialMade.touch === 'auto' && dialMade.over === 'contain' && dialMade.index,
    JSON.stringify(dialMade),
  );
  check(
    'the sign dial opens with the remembered sign in the middle, in the row\'s old height, with no sideways overflow',
    dialStart.chosen === 'leo' && dialStart.resting === 'leo' && dialStart.offCentre <= 1
      && dialMade.height === 90 && dialMade.page <= dialMade.viewport && dialMade.tabbable,
    JSON.stringify({ dialStart, dialMade }),
  );
  check('the sign dial loads with exactly zero CLS', await measuredCls(dialPhone) === 0);
  if (OUT) await dialPhone.screenshot({ path: `${OUT}/today-sign-dial-390-top.png` });

  // A tap anywhere (here, on the card's heading, which does nothing) is the
  // activation Chrome asks for before a page may vibrate; cards.test.ts holds
  // the tick back until then. Bring the dial into reach, then turn it one
  // sign with a thumb.
  await dialPhone.locator('.today-cards__row[data-sign="leo"] .today-cards__part').first().tap();
  await dialPhone.evaluate(() => {
    const dial = document.querySelector('.today-sign-picker__grid');
    window.scrollTo({ top: dial.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' });
  });
  await dialPhone.waitForTimeout(200);
  const beforeTurn = await dialState();
  if (OUT) await dialPhone.screenshot({ path: `${OUT}/today-sign-dial-390.png` });
  await drag(beforeTurn.middle, { x: -90 });
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') !== '#today-sun-sign-leo', null, { timeout: 5_000 }).catch(() => {});
  const afterTurn = await dialState();
  check(
    'a thumb turn of one sign rests the dial on Virgo and shows Virgo\'s cards, remembered as a tap would',
    afterTurn.resting === 'virgo' && afterTurn.chosen === 'virgo' && afterTurn.offCentre <= 1
      && JSON.stringify(afterTurn.rows) === '["virgo"]' && afterTurn.saved === 'virgo' && afterTurn.card === 0,
    JSON.stringify(afterTurn),
  );
  check(
    'turning the dial keeps it under the thumb and moves nothing on screen',
    Math.abs(afterTurn.top - beforeTurn.top) <= 1 && await measuredCls(dialPhone) === 0,
    JSON.stringify({ before: beforeTurn.top, after: afterTurn.top, scrolled: afterTurn.scrollY - beforeTurn.scrollY }),
  );
  check(
    'a sign that comes to rest gives one light tick',
    beforeTurn.ticks.length === 0 && afterTurn.ticks.length === 1 && afterTurn.ticks[0] > 0 && afterTurn.ticks[0] <= 12,
    JSON.stringify(afterTurn.ticks),
  );
  if (OUT) await dialPhone.screenshot({ path: `${OUT}/today-sign-dial-390-turned.png` });

  // A longer turn passes a sign without stopping on it: one more tick.
  await drag(afterTurn.middle, { x: -166 });
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-scorpio', null, { timeout: 5_000 }).catch(() => {});
  const twoOn = await dialState();
  check(
    'a longer turn passes Libra and rests on Scorpio, with one more tick',
    twoOn.chosen === 'scorpio' && twoOn.resting === 'scorpio' && JSON.stringify(twoOn.rows) === '["scorpio"]'
      && twoOn.ticks.length === 2 && twoOn.ticks[1] > 0 && twoOn.ticks[1] <= 12
      && Math.abs(twoOn.top - afterTurn.top) <= 1 && await measuredCls(dialPhone) === 0,
    JSON.stringify(twoOn),
  );

  // The cards keep their own swipe: it changes the card, never the sign,
  // and the dial does not move. A card that comes to rest ticks once.
  await drag(twoOn.cardPoint, { x: -260 });
  const cardSwiped = await dialState();
  check(
    'a swipe on the cards turns the card and leaves the dial and the sign alone',
    cardSwiped.card === 1 && cardSwiped.chosen === 'scorpio' && cardSwiped.left === twoOn.left
      && cardSwiped.ticks.length === 3 && Math.abs(cardSwiped.top - twoOn.top) <= 1,
    JSON.stringify(cardSwiped),
  );
  // An upward drag that starts on the dial scrolls the page, as anywhere else.
  await drag(cardSwiped.middle, { y: -150 });
  const pageDragged = await dialState();
  check(
    'an upward drag that starts on the dial still scrolls the page and picks nothing',
    pageDragged.scrollY - cardSwiped.scrollY >= 100 && pageDragged.chosen === 'scorpio'
      && pageDragged.left === cardSwiped.left && pageDragged.ticks.length === 3,
    JSON.stringify(pageDragged),
  );
  check('turning the dial and swiping the cards moves nothing on screen', await measuredCls(dialPhone) === 0);

  // A tap still chooses a sign, brings it to the middle and brings its cards up.
  await dialPhone.locator('.today-sign[href="#today-sun-sign-libra"]').tap();
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-libra');
  await dialPhone.waitForTimeout(700);
  const tapped = await dialState();
  const tappedRow = await dialPhone.evaluate(() => ({
    top: document.querySelector('.today-cards__row[data-sign="libra"]').getBoundingClientRect().top,
    bar: document.querySelector('.nav-wrap').getBoundingClientRect().bottom,
  }));
  check(
    'a tap on a sign still chooses it, brings it to the middle and brings its cards up',
    tapped.chosen === 'libra' && tapped.resting === 'libra' && tapped.offCentre <= 1
      && JSON.stringify(tapped.rows) === '["libra"]' && tapped.saved === 'libra'
      && tappedRow.top >= tappedRow.bar - 1 && tappedRow.top <= 260,
    JSON.stringify({ tapped, tappedRow }),
  );

  // The keyboard: every sign is a tab stop, the arrow keys, Home and End
  // move along the dial with the focused sign in the middle, and only Enter
  // chooses. A hand that touched the dial without turning it (here a
  // vertical wheel, which scrolls the page and not the dial) must not leave
  // the next keyboard move able to choose a sign.
  await dialPhone.locator('.today-sign-picker__grid').dispatchEvent('wheel', { deltaY: 40 });
  await dialPhone.locator('.today-sign[href="#today-sun-sign-libra"]').focus();
  await dialPhone.keyboard.press('ArrowRight');
  await dialPhone.waitForTimeout(700);
  const arrowed = await dialState();
  const ring = await dialPhone.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return [document.activeElement.matches(':focus-visible'), style.outlineStyle, style.outlineWidth];
  });
  await dialPhone.keyboard.press('Home');
  await dialPhone.waitForTimeout(700);
  const home = await dialState();
  await dialPhone.keyboard.press('End');
  await dialPhone.waitForTimeout(700);
  const end = await dialState();
  await dialPhone.keyboard.press('ArrowLeft');
  await dialPhone.waitForTimeout(700);
  await dialPhone.keyboard.press('Enter');
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-aquarius');
  await dialPhone.waitForTimeout(700);
  const entered = await dialState();
  check(
    'the arrow keys, Home and End move along the dial with a visible focus ring and choose nothing',
    arrowed.focus === 'scorpio' && arrowed.resting === 'scorpio' && arrowed.chosen === 'libra'
      && ring[0] === true && ring[1] === 'solid' && ring[2] === '2px'
      && home.focus === 'aries' && home.resting === 'aries' && home.chosen === 'libra'
      && end.focus === 'pisces' && end.resting === 'pisces' && end.chosen === 'libra',
    JSON.stringify({ arrowed: [arrowed.focus, arrowed.resting, arrowed.chosen], ring, home: [home.focus, home.resting], end: [end.focus, end.resting] }),
  );
  check(
    'Enter chooses the focused sign',
    entered.chosen === 'aquarius' && entered.resting === 'aquarius' && JSON.stringify(entered.rows) === '["aquarius"]' && entered.saved === 'aquarius',
    JSON.stringify(entered),
  );

  // A thumb that flicks the dial, catches it while it spins and turns it on.
  // The pauses differ so that some catch the dial still moving. How many do
  // depends on the machine's speed, so this asks only that every turn ends
  // on the right sign; the check after it fixes the order of the events.
  await dialPhone.evaluate(() => {
    const dial = document.querySelector('.today-sign-picker__grid');
    window.scrollTo({ top: dial.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' });
    globalThis.__zdxDown = false;
    globalThis.__zdxCaught = 0;
    dial.addEventListener('touchstart', () => { globalThis.__zdxDown = true; }, { passive: true });
    dial.addEventListener('touchend', () => { globalThis.__zdxDown = false; }, { passive: true });
    dial.addEventListener('scrollend', () => { if (globalThis.__zdxDown) globalThis.__zdxCaught += 1; });
  });
  await dialPhone.waitForTimeout(200);
  const spins = [];
  {
    const touch = await dialPhone.context().newCDPSession(dialPhone);
    const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    const { middle } = await dialState();
    const y = Math.round(middle.y);
    const slide = async (from, by, steps, pause) => {
      for (let step = 1; step <= steps; step += 1) {
        await send('touchMove', [{ x: Math.round(from + (by * step) / steps), y }]);
        await dialPhone.waitForTimeout(pause);
      }
    };
    for (const pause of [40, 70, 100, 130, 160, 190, 40, 70, 100, 130]) {
      // Turn toward the end of the dial with more signs left on it.
      const way = (await dialState()).left < 5 * 76 ? -1 : 1;
      const start = Math.round(middle.x - way * 60);
      await send('touchStart', [{ x: start, y }]);
      await slide(start, way * 150, 4, 8);
      await send('touchEnd', []);
      await dialPhone.waitForTimeout(pause);
      await send('touchStart', [{ x: Math.round(middle.x), y }]);
      await dialPhone.waitForTimeout(90);
      await slide(middle.x, way * -150, 8, 16);
      await dialPhone.waitForTimeout(120);
      await send('touchEnd', []);
      await dialPhone.waitForTimeout(1100);
      const { chosen, resting, rows } = await dialState();
      spins.push({ pause, chosen, resting, right: chosen === resting && JSON.stringify(rows) === JSON.stringify([resting]) });
    }
    await touch.detach();
  }
  const caught = await dialPhone.evaluate(() => globalThis.__zdxCaught);
  check(
    'a spinning dial that is caught and turned on chooses the sign it comes to rest on',
    spins.every((spin) => spin.right),
    JSON.stringify({ caught, spins }),
  );
  // The same catch with nothing left to timing: the finger goes down, the
  // first turn is reported at rest while it is still down, it lifts, and the
  // second turn comes to rest. Each step waits for the browser's own event.
  const order = await dialPhone.evaluate(async () => {
    const dial = document.querySelector('.today-sign-picker__grid');
    const stops = [...dial.querySelectorAll('.today-sign')];
    const finger = new Touch({ identifier: 1, target: dial, clientX: 195, clientY: 400 });
    const touch = (type, touches) => dial.dispatchEvent(new TouchEvent(type, { bubbles: true, touches, targetTouches: touches, changedTouches: [finger] }));
    const turnTo = (stop) => new Promise((resolve, reject) => {
      const late = setTimeout(() => reject(new Error('the dial never came to rest')), 10_000);
      dial.addEventListener('scrollend', () => { clearTimeout(late); resolve(); }, { once: true });
      dial.scrollTo({ left: stop.offsetLeft - dial.offsetLeft - (dial.clientWidth - stop.offsetWidth) / 2, behavior: 'instant' });
    });
    const painted = () => new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
    const chosen = () => dial.querySelector('[aria-current="true"]')?.getAttribute('href').replace('#today-sun-sign-', '');
    const at = stops.findIndex((stop) => stop.getAttribute('aria-current') === 'true');
    const [first, second] = at < 6 ? [at + 2, at + 4] : [at - 2, at - 4];
    const name = (index) => stops[index].getAttribute('href').replace('#today-sun-sign-', '');
    touch('touchstart', [finger]);
    await turnTo(stops[first]);
    await painted();
    const whileDown = chosen();
    touch('touchend', []);
    await turnTo(stops[second]);
    await painted();
    const afterLift = chosen();
    // With the finger up and the turn at rest, scrolling by itself picks nothing.
    await turnTo(stops[first]);
    await painted();
    return { first: name(first), whileDown, second: name(second), afterLift, byItself: chosen() };
  });
  check(
    'a turn that began before the last one was at rest still chooses its sign, and scrolling by itself never does',
    order.whileDown === order.first && order.afterLift === order.second && order.byItself === order.second,
    JSON.stringify(order),
  );
  check('catching the dial moves nothing on screen', await measuredCls(dialPhone) === 0);
  await dialPhone.locator('.today-sign[href="#today-sun-sign-aquarius"]').tap();
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-aquarius');
  await dialPhone.waitForTimeout(700);

  // With reduced motion the dial still turns and chooses, but nothing
  // ticks, nothing is animated and the turn to a tapped sign is instant.
  await dialPhone.emulateMedia({ reducedMotion: 'reduce' });
  await dialPhone.evaluate(() => {
    const dial = document.querySelector('.today-sign-picker__grid');
    window.scrollTo({ top: dial.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' });
  });
  await dialPhone.waitForTimeout(200);
  const calmBefore = await dialState();
  await drag(calmBefore.middle, { x: 90 });
  await dialPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-capricorn', null, { timeout: 5_000 }).catch(() => {});
  const calm = await dialState();
  const calmStyle = await dialPhone.evaluate(() => {
    const stop = document.querySelector('.today-sign[aria-current="true"]');
    const other = document.querySelector('.today-sign:not([aria-current="true"])');
    return [getComputedStyle(stop).animationName, getComputedStyle(stop.querySelector('.today-sign__icon')).animationName, getComputedStyle(other).opacity, getComputedStyle(stop.querySelector('.today-sign__icon')).scale];
  });
  check(
    'with reduced motion the dial still turns and chooses, with no tick and no animation',
    calm.chosen === 'capricorn' && calm.resting === 'capricorn' && calm.ticks.length === calmBefore.ticks.length
      && calmStyle[0] === 'none' && calmStyle[1] === 'none' && calmStyle[2] === '1' && calmStyle[3] === '1.3'
      && Math.abs(calm.top - calmBefore.top) <= 1,
    JSON.stringify({ chosen: calm.chosen, ticks: [calmBefore.ticks.length, calm.ticks.length], calmStyle }),
  );
  check(
    'the dial sends nothing and logs no error',
    dialAsked.length === 0 && dialErrors.length === 0,
    JSON.stringify({ dialAsked, dialErrors }),
  );
  await dialPhone.close();

  // A chart made in this visit takes the place of the signs on Today, and
  // Clear builds them again. The new cards and the new dial must answer at
  // once, without a reload. The birth details here are made up.
  const clearedVisit = async (sign) => {
    const page = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    if (sign) await page.addInitScript((slug) => { localStorage.setItem('zodiacs:today-sun-sign:v1', slug); }, sign);
    await page.goto(`${BASE}/birth-chart/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const island = document.querySelector('astro-island:has(.calc)');
      return island && !island.hasAttribute('ssr');
    });
    await page.fill('#birth-date', '1990-01-01');
    await page.fill('#birth-time', '12:30');
    await page.fill('#place', 'London');
    await page.click('#place-opt-0');
    await page.click('.calc__submit');
    await page.locator('.wheel--interactive').first().waitFor({ state: 'attached' });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator('[data-mobile-dock] a[href="/today/"]').click();
    await page.waitForURL(/\/today\/$/u);
    await page.locator('[data-today-state="chart"] [data-today-chart-source] button').click();
    await page.locator('[data-today-state="empty"], [data-today-state="sun-sign"]').first().waitFor({ state: 'attached' });
    return page;
  };
  const clearedPhone = await clearedVisit('leo');
  await clearedPhone.locator('.today-cards__row[data-sign="leo"] [data-today-cards-go]').first().tap();
  await clearedPhone.waitForTimeout(700);
  const clearedNext = await clearedPhone.evaluate(() => {
    const row = document.querySelector('.today-cards__row[data-sign="leo"]');
    return { left: row.scrollLeft, second: row.children[1].offsetLeft - row.children[0].offsetLeft, focused: document.activeElement === row.children[1] };
  });
  await clearedPhone.locator('.today-cards__row[data-sign="leo"] [data-why-lead]').nth(1).tap();
  const clearedWhy = await clearedPhone.evaluate(() => document.querySelector('.today-cards__row[data-sign="leo"]').children[1].querySelector('.card-why')?.open);
  // On to the ending card: Done works, the day is marked read, and the
  // day's picture can be sent.
  const clearedDay = await clearedPhone.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').readLocalDays?.length ?? 0, 'zodiacs.today.v1');
  for (const index of [1, 2]) {
    await clearedPhone.locator('.today-cards__row[data-sign="leo"] .today-cards__card').nth(index).locator('[data-today-cards-go]').tap();
    await clearedPhone.waitForTimeout(700);
  }
  await clearedPhone.waitForTimeout(400);
  const clearedEnd = await clearedPhone.evaluate((key) => {
    const row = document.querySelector('.today-cards__row[data-sign="leo"]');
    return {
      focused: document.activeElement === row.querySelector('.today-cards__end'),
      read: JSON.parse(localStorage.getItem(key) ?? '{}').readLocalDays?.length ?? 0,
      ring: row.querySelectorAll('.today-lunation__rings > i.r').length,
    };
  }, 'zodiacs.today.v1');
  await clearedPhone.locator('.today-cards__row[data-sign="leo"] [data-today-send]').first().tap();
  const clearedSheet = await clearedPhone.waitForFunction(() => document.querySelector('dialog[open], [role="dialog"]'), null, { timeout: 8_000 }).then(() => true, () => false);
  await clearedPhone.keyboard.press('Escape');
  await clearedPhone.waitForTimeout(500);
  const clearedPoint = await clearedPhone.evaluate(() => {
    const grid = document.querySelector('.today-sign-picker__grid');
    window.scrollTo({ top: grid.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' });
    const box = grid.getBoundingClientRect();
    return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
  });
  await thumbDrag(clearedPhone, clearedPoint, { x: -90 });
  await clearedPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-virgo', null, { timeout: 5_000 }).catch(() => {});
  const clearedTurn = await clearedPhone.evaluate(() => ({
    chosen: document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href'),
    rows: [...document.querySelectorAll('.today-cards__row')].filter((row) => getComputedStyle(row).display !== 'none').map((row) => row.dataset.sign),
    saved: localStorage.getItem('zodiacs.profile.v1'),
  }));
  check(
    'after Clear, Next moves the cards and the lead opens its reason without a reload',
    Math.abs(clearedNext.left - clearedNext.second) <= 1 && clearedNext.focused && clearedWhy === true,
    JSON.stringify({ clearedNext, clearedWhy }),
  );
  check(
    'after Clear, Done reaches the ending card, the day is marked read and the send sheet opens',
    clearedDay === 0 && clearedEnd.focused && clearedEnd.read === 1 && clearedEnd.ring === 1 && clearedSheet,
    JSON.stringify({ clearedDay, clearedEnd, clearedSheet }),
  );
  check(
    'after Clear, the dial turns the cards without a reload, and nothing was saved',
    clearedTurn.chosen === '#today-sun-sign-virgo' && JSON.stringify(clearedTurn.rows) === '["virgo"]' && clearedTurn.saved === null,
    JSON.stringify(clearedTurn),
  );
  await clearedPhone.close();
  // With no sign remembered, the reader picks one after Clear.
  const pickedPhone = await clearedVisit(null);
  await pickedPhone.locator('.today-sign[href="#today-sun-sign-gemini"]').tap();
  const pickedGo = pickedPhone.locator('.today-cards__row[data-sign="gemini"] [data-today-cards-go]').first();
  await pickedGo.waitFor({ state: 'visible' });
  await pickedPhone.waitForTimeout(500);
  await pickedGo.tap();
  await pickedPhone.waitForTimeout(700);
  const pickedNext = await pickedPhone.evaluate(() => {
    const row = document.querySelector('.today-cards__row[data-sign="gemini"]');
    return { left: row.scrollLeft, second: row.children[1].offsetLeft - row.children[0].offsetLeft };
  });
  check(
    'after Clear with no sign remembered, the sign picked then has cards that answer',
    pickedNext.second > 0 && Math.abs(pickedNext.left - pickedNext.second) <= 1,
    JSON.stringify(pickedNext),
  );
  await pickedPhone.close();

  // A phone with no vibration call at all (every iPhone): the dial and the
  // cards work the same, silently.
  const quietPhone = await newTodayPage(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const quietErrors = [];
  quietPhone.on('pageerror', (error) => quietErrors.push(String(error)));
  quietPhone.on('console', (message) => {
    if (message.type() === 'error') quietErrors.push(message.text());
  });
  await quietPhone.addInitScript(() => {
    localStorage.setItem('zodiacs:today-sun-sign:v1', 'leo');
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: undefined });
  });
  await quietPhone.goto(`${BASE}/today/`, { waitUntil: 'networkidle' });
  await quietPhone.waitForFunction(() => (
    document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-leo'
  ));
  await quietPhone.locator('.today-cards__row[data-sign="leo"] .today-cards__part').first().tap();
  const quietPoint = await quietPhone.evaluate(() => {
    const dial = document.querySelector('.today-sign-picker__grid');
    window.scrollTo({ top: dial.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: 'instant' });
    const box = dial.getBoundingClientRect();
    return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
  });
  await thumbDrag(quietPhone, quietPoint, { x: 90 });
  await quietPhone.waitForFunction(() => document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href') === '#today-sun-sign-cancer', null, { timeout: 5_000 }).catch(() => {});
  const quiet = await quietPhone.evaluate(() => ({
    chosen: document.querySelector('.today-sign[aria-current="true"]')?.getAttribute('href'),
    vibrate: typeof navigator.vibrate,
  }));
  check(
    'without a vibration call the dial turns the same, silently',
    quiet.chosen === '#today-sun-sign-cancer' && quiet.vibrate === 'undefined' && quietErrors.length === 0,
    JSON.stringify({ quiet, quietErrors }),
  );
  await quietPhone.close();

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
  // them, so each paint shows them where they stay. So does each paint of a
  // card that is still half there: the first one's marks and sign name.
  const cardsProxy = await startStreamedPreview(BASE, (path, html) => {
    if (path !== '/today/') return [];
    const row = html.indexOf('<div class="today-cards__row" data-sign="leo"');
    const nextRow = html.indexOf('<div class="today-cards__row" data-sign="virgo"', row);
    const link = html.indexOf('<a class="today-cards__all"', nextRow);
    const brief = html.indexOf('</astro-island>', link) + '</astro-island>'.length;
    assert.ok(row > 0 && nextRow > row && link > nextRow && brief > link);
    const mark = html.indexOf('</i>', row) + '</i>'.length;
    const unnamed = html.indexOf('>', html.indexOf('class="today-cards__name"', mark)) + 1;
    const name = html.indexOf('</p>', unnamed) + '</p>'.length;
    const heading = html.indexOf('</h3>', name) + '</h3>'.length;
    return [row, mark, unnamed, name, heading, html.indexOf('</article>', row), nextRow, link, brief];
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
  // their chosen sign: the dial on the Signs tab never calls it "Your sign".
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
  const guideReaderOpening = await moonOpening(guideReader);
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
    '390px guide reader: Today has the guide\'s sign, its reading right under the Moon',
    guideReaderOpening.opensOnTheMoon
      && guideReaderState.top > 0 && guideReaderState.readingTop + 2 * guideReaderState.readingLine <= guideReaderState.firstScreenBottom,
    JSON.stringify({ guideReaderOpening, guideReaderState }),
  );
  check(
    'reading a guide leaves the chosen sign unset',
    guideReaderState.hint === 'virgo' && guideReaderState.chosen === null,
    JSON.stringify(guideReaderState),
  );
  await guideReader.goto(`${BASE}/horoscopes/`, { waitUntil: 'networkidle' });
  const guideReaderSigns = await guideReader.evaluate(() => ({
    attribute: document.documentElement.getAttribute('data-your-sign'),
    labels: [...document.querySelectorAll('.horo-dial__own')].filter((node) => getComputedStyle(node).visibility !== 'hidden').length,
  }));
  check(
    'reading a guide marks no sign "Your sign" on the Signs tab',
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
    viewport: { width: 960, height: 800 },
    reducedMotion: 'reduce',
  });
  await reduced.addInitScript((value) => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    localStorage.setItem('zodiacs.profile.v1', JSON.stringify(value));
    // A first visit hides a "1 day streak" (data-first); seed a returning second day to test streak motion.
    localStorage.setItem('zodiacs.today.v1', JSON.stringify({
      version: 1,
      count: 1,
      lastOpenedUtcDay: yesterday,
    }));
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

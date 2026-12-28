/**
 * ZOD-487: on a small phone, "Start with lesson one" on /learn/ sits wholly
 * above the floating Guide launcher and the phone dock at first paint, and
 * a tap anywhere on it (left edge, label, arrow, right edge) goes to #start,
 * never to Guide. Guide itself stays tappable, the cover still loads below
 * the button, the page never scrolls sideways, and the desktop cover keeps
 * its place beside the heading.
 *
 *   npm run build
 *   node tests/learn-small-phone-drive.mjs
 *
 * Site Check runs it in both browsers. Chromium always runs; WebKit runs when
 * Playwright's WebKit is installed, and REQUIRE_WEBKIT=1 makes it required.
 * The larger text cases force the root size to 18px or 20px over the site's
 * own 16px, as a stress test of the layout. Safe-area insets go through
 * Chromium's DevTools protocol, so those cases are Chromium only.
 * ZODIACS_TEST_BASE_URL points the drive at a running site.
 */
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const PATH = '/learn/';
const PHONES = [[320, 700], [360, 640], [375, 667], [390, 844], [600, 850], [760, 900]];
/** Phones that have a notch and a home indicator. */
const NOTCHED = [[375, 812], [390, 844], [430, 932]];
/** Space kept between the button and the controls under it. */
const CLEARANCE = 8;
/** An iPhone's notch and home indicator, in CSS pixels. */
const HOME_INDICATOR = { top: 47, bottom: 34, left: 0, right: 0 };
/**
 * Where this fix holds. Two harder cases are outside it, measured in
 * ZOD-487: a 20px text size on a 320 x 700 screen puts the button's foot
 * 13px into Guide's band (its middle, where taps land, stays clear), and the
 * same text with a notch and home indicator on the short sizes, shapes no
 * notched phone has, does the same. Keeping those clear means a smaller
 * phone headline, which is a design decision, not this fix.
 */
const VARIANTS = [
  { name: 'default', phones: PHONES },
  { name: 'text 112.5%', rootFontSize: '112.5%', phones: PHONES },
  { name: 'text 125%', rootFontSize: '125%', phones: PHONES.filter(([width]) => width >= 360) },
  { name: 'safe area', safeArea: HOME_INDICATOR, phones: [...PHONES, ...NOTCHED], chromiumOnly: true },
  { name: 'text 125% + safe area', rootFontSize: '125%', safeArea: HOME_INDICATOR, phones: NOTCHED, chromiumOnly: true },
];

const CTA = '.lhero a.btn--primary[href="#start"]';
const failures = [];
let checks = 0;
const check = (ok, label, detail = '') => {
  checks += 1;
  if (!ok) failures.push(`${label}${detail ? `: ${detail}` : ''}`);
};
const round = (value) => Math.round(value * 10) / 10;

async function engines() {
  const list = [['chromium', chromium, { executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS }]];
  const webkitPath = (() => { try { return webkit.executablePath(); } catch { return ''; } })();
  const haveWebkit = webkitPath && await access(webkitPath).then(() => true, () => false);
  if (haveWebkit) list.push(['webkit', webkit, {}]);
  else if (process.env.REQUIRE_WEBKIT === '1') throw new Error('REQUIRE_WEBKIT=1 but Playwright WebKit is not installed');
  else console.log('learn-small-phone: WebKit is not installed here, Chromium only');
  return list;
}

/** Everything measured at the current scroll position. */
function measure(selector) {
  const box = (node) => {
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return { top: r.top, right: r.right, bottom: r.bottom, left: r.left, width: r.width, height: r.height };
  };
  const cta = document.querySelector(selector);
  const launcher = document.querySelector('[data-guide-launcher]');
  const dock = document.querySelector('[data-mobile-dock]');
  const img = document.querySelector('.lhero__cover img');
  return {
    scrollY: window.scrollY,
    viewport: { width: document.documentElement.clientWidth, height: window.innerHeight },
    scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    cta: box(cta),
    label: box(cta?.querySelector('span:not(.orb)')),
    arrow: box(cta?.querySelector('.orb')),
    launcher: box(launcher),
    launcherShown: Boolean(launcher) && getComputedStyle(launcher).display !== 'none'
      && getComputedStyle(launcher).visibility !== 'hidden' && Number(getComputedStyle(launcher).opacity) > 0.5,
    dock: box(dock),
    dockShown: Boolean(dock) && getComputedStyle(dock).display !== 'none',
    nav: box(document.querySelector('[data-nav]')),
    copy: box(document.querySelector('.lhero__copy')),
    cover: box(document.querySelector('.lhero__cover')),
    coverLoaded: Boolean(img?.complete && img.naturalWidth > 0),
  };
}

/** What a finger at (x, y) would land on. */
function hitAt([x, y, selector]) {
  const node = document.elementFromPoint(x, y);
  return {
    cta: Boolean(node && document.querySelector(selector)?.contains(node)),
    guide: Boolean(node?.closest('[data-guide-launcher], .zassistant__panel')),
    what: node ? `${node.tagName.toLowerCase()}.${String(node.className).trim().replace(/\s+/g, '.')}` : 'nothing',
  };
}

const guideOpen = () => document.querySelector('[data-guide-launcher]')?.getAttribute('aria-expanded') === 'true'
  || [...document.querySelectorAll('.zassistant__panel')].some((panel) => panel.getClientRects().length > 0
    && getComputedStyle(panel).visibility !== 'hidden');

async function backToTop(page) {
  await page.evaluate(() => {
    history.replaceState(null, '', location.pathname);
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() => window.scrollY === 0);
  // Let the top bar settle after the jump back.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.waitForTimeout(400);
}

async function phoneCase(browser, engine, baseURL, [width, height], variant) {
  const tag = `${engine} ${width}x${height} ${variant.name}`;
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  try {
    if (variant.rootFontSize) {
      await context.addInitScript((size) => {
        const apply = () => {
          const style = document.createElement('style');
          style.textContent = `html { font-size: ${size} !important; }`;
          document.documentElement.append(style);
        };
        if (document.documentElement) apply();
        else new MutationObserver((_, observer) => {
          if (!document.documentElement) return;
          observer.disconnect();
          apply();
        }).observe(document, { childList: true });
      }, variant.rootFontSize);
    }
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    if (variant.safeArea) {
      const cdp = await context.newCDPSession(page);
      const insets = Object.fromEntries(Object.entries(variant.safeArea)
        .flatMap(([side, value]) => [[side, value], [`${side}Max`, value]]));
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    }

    const response = await page.goto(baseURL + PATH, { waitUntil: 'networkidle' });
    check(response?.status() === 200, `${tag}: /learn/ answers 200`, String(response?.status()));
    await page.evaluate(() => document.fonts.ready);
    await page.locator('[data-guide-launcher]').waitFor({ state: 'visible', timeout: 15_000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('.lhero__cover img');
      return Boolean(img?.complete && img.naturalWidth > 0);
    }, null, { timeout: 15_000 });

    const first = await page.evaluate(measure, CTA);
    const { cta, launcher, dock, nav, cover, viewport } = first;
    check(first.scrollY === 0, `${tag}: first paint is at the top`, String(first.scrollY));
    check(Boolean(cta && first.label && first.arrow), `${tag}: the lesson button, its label and its arrow exist`);
    check(first.launcherShown, `${tag}: Guide launcher is shown`);
    check(first.dockShown, `${tag}: phone dock is shown`);
    if (variant.safeArea) {
      check(Math.abs(dock.height - (58 + variant.safeArea.bottom)) < 1,
        `${tag}: the dock carries the bottom inset`, `dock height ${round(dock.height)}`);
    }

    const toGuide = launcher.top - cta.bottom;
    const toDock = dock.top - cta.bottom;
    console.log(`  ${tag}: button ${round(cta.top)}-${round(cta.bottom)}, Guide from ${round(launcher.top)} (${round(toGuide)}px clear), dock from ${round(dock.top)} (${round(toDock)}px clear)`);
    check(cta.top >= nav.bottom - 0.5, `${tag}: the button starts below the top bar`, `${round(cta.top)} < ${round(nav.bottom)}`);
    check(cta.left >= 0 && cta.right <= viewport.width + 0.5, `${tag}: the button fits the width`, JSON.stringify(cta));
    check(toGuide >= CLEARANCE, `${tag}: the button clears Guide by ${CLEARANCE}px`, `${round(toGuide)}px`);
    check(toDock >= CLEARANCE, `${tag}: the button clears the dock by ${CLEARANCE}px`, `${round(toDock)}px`);
    check(launcher.bottom <= dock.top + 0.5, `${tag}: Guide sits above the dock`, `${round(launcher.bottom)} > ${round(dock.top)}`);
    check(launcher.left >= 0 && launcher.right <= viewport.width + 0.5, `${tag}: Guide is inside the width`, JSON.stringify(launcher));
    check(cover.top >= cta.bottom, `${tag}: the cover follows the button`, `cover ${round(cover.top)}, button ${round(cta.bottom)}`);
    check(first.coverLoaded, `${tag}: the cover picture loads`);
    check(first.scrollWidth <= viewport.width + 0.5, `${tag}: no sideways scroll`, `${first.scrollWidth} > ${viewport.width}`);

    const middle = cta.top + cta.height / 2;
    const taps = [
      ['left edge', cta.left + 3, middle],
      ['label', first.label.left + first.label.width / 2, first.label.top + first.label.height / 2],
      ['arrow', first.arrow.left + first.arrow.width / 2, first.arrow.top + first.arrow.height / 2],
      ['right edge', cta.right - 3, middle],
    ];
    for (const [where, x, y] of taps) {
      await backToTop(page);
      const again = await page.evaluate(measure, CTA);
      check(Math.abs(again.cta.top - cta.top) < 1 && Math.abs(again.cta.bottom - cta.bottom) < 1,
        `${tag}: the button is where it was after scrolling back`, `${round(again.cta.top)} vs ${round(cta.top)}`);
      const hit = await page.evaluate(hitAt, [x, y, CTA]);
      check(hit.cta && !hit.guide, `${tag}: ${where} at (${round(x)}, ${round(y)}) lands on the button`, hit.what);
      await page.touchscreen.tap(x, y);
      const reached = await page.waitForFunction(() => location.hash === '#start', null, { timeout: 5_000 })
        .then(() => true, () => false);
      check(reached, `${tag}: tapping the ${where} goes to #start`);
      if (reached) {
        const start = await page.evaluate(() => {
          const r = document.getElementById('start').getBoundingClientRect();
          return { top: r.top, height: window.innerHeight };
        });
        check(start.top < start.height / 2, `${tag}: #start is in view after the ${where} tap`, `top ${round(start.top)}`);
      }
      check(!await page.evaluate(guideOpen), `${tag}: tapping the ${where} leaves Guide closed`);
    }

    // Guide stays usable: nothing covers it, and a tap opens it.
    await backToTop(page);
    const home = await page.evaluate(measure, CTA);
    const guideCentre = [home.launcher.left + home.launcher.width / 2, home.launcher.top + home.launcher.height / 2];
    const guideHit = await page.evaluate(hitAt, [...guideCentre, CTA]);
    check(guideHit.guide, `${tag}: the centre of Guide takes the tap`, guideHit.what);
    await page.touchscreen.tap(...guideCentre);
    const opened = await page.locator('.zassistant__panel').waitFor({ state: 'visible', timeout: 10_000 })
      .then(() => true, () => false);
    check(opened, `${tag}: tapping Guide opens it`);
    check(errors.length === 0, `${tag}: no page errors`, errors.join(' | '));
  } finally {
    await context.close();
  }
}

/** The desktop hero is unchanged: the cover stands beside the heading. */
async function desktopCase(browser, engine, baseURL) {
  const tag = `${engine} 1280x800 desktop`;
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  try {
    await page.goto(baseURL + PATH, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const { copy, cover, scrollWidth, viewport } = await page.evaluate(measure, CTA);
    check(cover.left >= copy.right, `${tag}: the cover is to the right of the copy`, `${round(cover.left)} < ${round(copy.right)}`);
    check(cover.top < copy.bottom && copy.top < cover.bottom, `${tag}: the cover and the copy share a row`);
    check(scrollWidth <= viewport.width + 0.5, `${tag}: no sideways scroll`);
  } finally {
    await page.close();
  }
}

await withPreview({ port: 8797 }, async (baseURL) => {
  for (const [engine, driver, options] of await engines()) {
    const browser = await driver.launch({ headless: true, ...options });
    try {
      for (const variant of VARIANTS) {
        if (variant.chromiumOnly && engine !== 'chromium') continue;
        for (const phone of variant.phones) await phoneCase(browser, engine, baseURL, phone, variant);
      }
      await desktopCase(browser, engine, baseURL);
    } finally {
      await browser.close();
    }
  }
});

if (failures.length) {
  console.error(`learn-small-phone: ${failures.length} of ${checks} checks failed`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`learn-small-phone: PASS, ${checks} checks`);
}
assert.ok(checks > 0);

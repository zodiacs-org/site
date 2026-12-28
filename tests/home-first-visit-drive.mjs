/**
 * First visit gives before it asks (ZOD-470, idea 8 of ZOD-462), against the
 * production build on small phones (320 by 700 and 360 by 640).
 *
 * A first visit (nothing saved on the device) gets the twelve signs as the
 * choice below the unchanged hero; a tap opens Today on that sign's three cards, with no
 * birth detail asked for; the exact chart is offered in one line under the
 * cards once the ending card is in view, and not before it. A visitor the device knows (a saved chart, a sign made
 * theirs, a sign picked on Today) keeps the hero's two buttons. Every state
 * loads with exactly zero layout shift.
 *
 *   npm run build
 *   node tests/home-first-visit-drive.mjs
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const OUT_DIR = process.env.OUT_DIR || 'tests/visual/artifacts/home-first-visit';
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const PHONES = [{ width: 320, height: 700 }, { width: 360, height: 640 }];
const failures = [];
let passed = 0;

function check(label, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`ok   ${label}`);
  } else {
    failures.push(label);
    console.log(`FAIL ${label}${detail ? `\n     ${detail}` : ''}`);
  }
}

/** Record every layout shift from the first paint. */
function observeShifts() {
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) window.__shifts.push(entry.value);
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

const cls = (page) => page.evaluate(() => window.__shifts.reduce((sum, value) => sum + value, 0));

async function phonePage(browser, viewport, storage = {}) {
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await context.addInitScript(observeShifts);
  await context.addInitScript((entries) => {
    if (location.pathname !== '/' || sessionStorage.getItem('first-visit-drive-seeded')) return;
    sessionStorage.setItem('first-visit-drive-seeded', '1');
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, storage);
  return { context, page: await context.newPage() };
}

/** Where the hero stands: the original buttons and caption, and the signs' boxes. */
const heroState = (page) => page.evaluate(() => {
  const shown = (selector) => Boolean(document.querySelector(selector)?.getClientRects().length);
  const dock = document.querySelector('[data-mobile-dock]');
  return {
    known: document.documentElement.hasAttribute('data-home-known'),
    start: shown('.hero__start'),
    buttons: shown('.hero__content .hero__ctas') && shown('.hero__content .hero__sub') && shown('.hero__ghost'),
    heroBottom: document.querySelector('.hero').getBoundingClientRect().bottom + scrollY,
    ghost: document.querySelector('.hero__ghost')?.getAttribute('href'),
    dockTop: dock && dock.getClientRects().length ? dock.getBoundingClientRect().top : innerHeight,
    innerHeight,
    links: [...document.querySelectorAll('.hero__signs a')].map((link) => {
      const box = link.getBoundingClientRect();
      const name = link.querySelector('.hero__sign-name');
      return {
        href: link.getAttribute('href'),
        name: name.textContent,
        top: box.top + scrollY,
        bottom: box.bottom + scrollY,
        width: box.width,
        height: box.height,
        clipped: name.scrollWidth > name.clientWidth + 0.5 || name.getBoundingClientRect().width > box.width,
      };
    }),
    chartLink: (() => {
      const link = document.querySelector('.hero__content .btn--primary');
      const box = link.getBoundingClientRect();
      return { href: link.getAttribute('href'), height: box.height, bottom: box.bottom + scrollY };
    })(),
    waiting: document.querySelectorAll('.hero__signs img[data-src]').length,
    discs: [...document.querySelectorAll('.hero__signs img')].filter((image) => image.complete && image.naturalWidth > 0).length,
  };
});

await mkdir(OUT_DIR, { recursive: true });

await withPreview({ port: 0 }, async (base) => {
  const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });
  try {
    for (const viewport of PHONES) {
      const size = `${viewport.width}x${viewport.height}`;

      // 1. A first visit: the signs lead, and their discs wait for the poster.
      {
        const { context, page } = await phonePage(browser, viewport);
        const discRequests = [];
        page.on('request', (request) => {
          if (request.url().includes('/assets/zodiac-icons/128/')) discRequests.push(request.url());
        });
        let release;
        const held = new Promise((resolve) => { release = resolve; });
        await page.route('**/assets/hero/zodiacs-hero-poster*.avif', async (route) => {
          await held;
          await route.continue();
        });
        await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(500);
        const whileHeld = discRequests.length;
        release();
        await page.waitForLoadState('load');
        await page.waitForFunction(() => document.querySelectorAll('.hero__signs img[data-src]').length === 0);
        await page.waitForFunction(() => [...document.querySelectorAll('.hero__signs img')].every((image) => image.complete));
        await page.waitForTimeout(1500);
        const state = await heroState(page);
        const shift = await cls(page);
        await page.screenshot({ path: `${OUT_DIR}/home-first-visit-${size}.png` });

        check(`${size} first visit: the twelve signs follow the original caption and buttons`, !state.known && state.start && state.buttons, JSON.stringify(state));
        check(
          `${size} first visit: each sign opens Today on that sign, at its cards, with nothing else in the address`,
          state.links.map((link) => link.href).join() === SIGNS.map((slug) => `/today/?sun=${slug}#signs`).join(),
          JSON.stringify(state.links.map((link) => link.href)),
        );
        check(
          `${size} first visit: every sign is a tap target of at least 44 by 44 with its whole name`,
          state.links.every((link) => link.width >= 44 && link.height >= 44 && !link.clipped),
          JSON.stringify(state.links.filter((link) => link.width < 44 || link.height < 44 || link.clipped)),
        );
        check(
          `${size} first visit: the sign choice appears below the entire unchanged hero`,
          state.links.length === 12 && state.links.every((link) => link.top >= state.heroBottom),
          JSON.stringify({ heroBottom: state.heroBottom, first: state.links[0] }),
        );
        check(
          `${size} first visit: the free birth chart stays one tap away`,
          state.chartLink.href === '/birth-chart/' && state.chartLink.height >= 44 && state.chartLink.bottom <= state.heroBottom,
          JSON.stringify(state.chartLink),
        );
        check(`${size} first visit: no sign disc is fetched while the poster loads`, whileHeld === 0, String(whileHeld));
        check(`${size} first visit: all twelve discs arrive after it`, state.waiting === 0 && state.discs === 12, JSON.stringify({ waiting: state.waiting, discs: state.discs }));
        check(`${size} first visit: loads with exactly zero CLS`, shift === 0, String(shift));

        // Keyboard: Tab reaches the signs in order, and Enter opens the one chosen.
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        let focused = '';
        for (let step = 0; step < 40 && !focused.startsWith('/today/?sun=aries'); step += 1) {
          await page.keyboard.press('Tab');
          focused = await page.evaluate(() => document.activeElement?.getAttribute('href') ?? '');
        }
        const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
        check(`${size} keyboard: Tab reaches Aries first, with a visible focus ring`, focused === '/today/?sun=aries#signs' && ring !== 'none', `${focused} ${ring}`);
        for (let step = 0; step < 4; step += 1) await page.keyboard.press('Tab');
        const fifth = await page.evaluate(() => document.activeElement?.getAttribute('href'));
        check(`${size} keyboard: the signs follow in zodiac order`, fifth === '/today/?sun=leo#signs', fifth);
        await context.close();
      }

      // 2. A tap on Leo lands on Leo's three cards; the exact chart waits for the ending card.
      {
        const { context, page } = await phonePage(browser, viewport);
        await page.goto(`${base}/`, { waitUntil: 'load' });
        await page.tap('.hero__signs a[href="/today/?sun=leo#signs"]');
        await page.waitForURL(/\/today\//u);
        await page.waitForLoadState('load');
        await page.waitForTimeout(1500);
        await page.evaluate(() => {
          // The exact chart's line under the row: its box, whether it can be
          // seen, tapped or reached with Tab, and where it sits.
          window.offerState = () => {
            const wrap = document.querySelector('[data-today-cards]');
            const row = wrap.querySelector('.today-cards__row[data-sign="leo"]');
            const exact = wrap.querySelector('.today-cards__exact');
            const link = exact.querySelector('a');
            const style = getComputedStyle(exact);
            const box = link.getBoundingClientRect();
            const all = wrap.querySelector('.today-cards__all').getBoundingClientRect();
            const point = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return {
              visibility: style.visibility,
              opacity: Number(style.opacity),
              hitsLink: Boolean(point && link.contains(point)),
              text: link.textContent.replace(/\s+/gu, ' ').trim(),
              href: link.getAttribute('href'),
              height: box.height,
              belowRow: box.top >= row.getBoundingClientRect().bottom,
              aboveAll: box.bottom <= all.top,
              inRow: row.querySelectorAll('a[href="/birth-chart/"]').length,
              inCards: wrap.querySelectorAll('a[href="/birth-chart/"]').length,
            };
          };
        });
        const landing = await page.evaluate(() => {
          const row = document.querySelector('.today-cards__row[data-sign="leo"]');
          const first = row?.querySelector('.today-cards__card');
          const topBar = document.querySelector('.nav-wrap')?.getBoundingClientRect().bottom ?? 0;
          const box = first?.getBoundingClientRect();
          const asks = [...row.querySelectorAll('.today-cards__card:not(.today-cards__end) a[href]')]
            .map((link) => link.getAttribute('href'))
            .filter((href) => /birth-chart|transits|profile/u.test(href));
          return {
            address: location.pathname + location.search + location.hash,
            sign: document.documentElement.getAttribute('data-today-sun-sign'),
            stored: localStorage.getItem('zodiacs:today-sun-sign:v1'),
            rowShown: Boolean(row?.getClientRects().length),
            cardTop: box?.top,
            cardBottom: box?.bottom,
            topBar,
            innerHeight,
            asks,
            offer: offerState(),
          };
        });
        const shift = await cls(page);
        await page.screenshot({ path: `${OUT_DIR}/today-landing-${size}.png` });
        check(`${size} tap: Today opens on Leo and drops the sign from the address`, landing.address === '/today/#signs' && landing.sign === 'leo' && landing.stored === 'leo', JSON.stringify(landing));
        check(
          `${size} tap: Leo's first card is on screen, under the top bar`,
          landing.rowShown && landing.cardTop >= landing.topBar - 1 && landing.cardTop < landing.innerHeight / 2,
          JSON.stringify(landing),
        );
        check(`${size} tap: no card before the ending asks for birth details`, landing.asks.length === 0, JSON.stringify(landing.asks));
        check(`${size} tap: Today loads with exactly zero CLS`, shift === 0, String(shift));
        check(
          `${size} tap: the exact chart's line keeps its room under the row, hidden until the ending card`,
          landing.offer.visibility === 'hidden' && landing.offer.opacity === 0 && landing.offer.belowRow && landing.offer.aboveAll && landing.offer.height >= 44,
          JSON.stringify(landing.offer),
        );
        // Hidden, it takes no focus, so Tab passes it by.
        const focusable = await page.evaluate(() => {
          const link = document.querySelector('[data-today-cards] .today-cards__exact a');
          const before = document.activeElement;
          link.focus({ preventScroll: true });
          const took = document.activeElement === link;
          if (took) link.blur();
          before?.focus?.({ preventScroll: true });
          return took;
        });
        check(`${size} tap: before the ending, the hidden line takes no focus`, focusable === false, String(focusable));

        // Next, Next, Done: the ending card, and only then the exact chart.
        for (let index = 0; index < 3; index += 1) {
          await page.locator('.today-cards__row[data-sign="leo"] .today-cards__card').nth(index).locator('[data-today-cards-go]').tap();
          await page.waitForTimeout(700);
        }
        await page.waitForTimeout(400);
        const ending = await page.evaluate(() => {
          const row = document.querySelector('.today-cards__row[data-sign="leo"]');
          const end = row.querySelector('.today-cards__end');
          const exact = document.querySelector('[data-today-cards] .today-cards__exact');
          const rowHeight = row.getBoundingClientRect().height;
          exact.style.display = 'none';
          const rowWithout = row.getBoundingClientRect().height;
          exact.style.display = '';
          return {
            ...window.offerState(),
            focused: document.activeElement === end,
            endLeft: end.getBoundingClientRect().left,
            ended: document.querySelector('[data-today-cards]').hasAttribute('data-today-cards-ended'),
            rowHeight,
            rowWithout,
          };
        });
        const endingShift = await cls(page);
        await page.evaluate(() => {
          const link = document.querySelector('[data-today-cards] .today-cards__exact a');
          const box = link.getBoundingClientRect();
          const dock = document.querySelector('[data-mobile-dock]')?.getBoundingClientRect().top ?? innerHeight;
          if (box.bottom > dock) window.scrollBy({ top: box.bottom - dock + 24, behavior: 'instant' });
        });
        await page.screenshot({ path: `${OUT_DIR}/today-ending-${size}.png` });
        const onTop = await page.evaluate(() => window.offerState().hitsLink);
        check(`${size} ending: Done brings the ending card into place`, ending.focused && Math.abs(ending.endLeft - 20) <= 2, JSON.stringify(ending));
        check(
          `${size} ending: then the line under the row offers the exact chart`,
          ending.ended && ending.visibility === 'visible' && ending.opacity === 1
            && ending.text === 'Want your exact chart? Add birth date, time and place' && ending.href === '/birth-chart/',
          JSON.stringify(ending),
        );
        check(`${size} ending: the offer is a full tap target, under the row and above the whole sky`, ending.height >= 44 && ending.belowRow && ending.aboveAll && onTop, JSON.stringify({ ...ending, onTop }));
        check(`${size} ending: the offer makes no card taller`, ending.rowHeight === ending.rowWithout, JSON.stringify(ending));
        check(`${size} ending: showing it moves nothing`, endingShift === 0, String(endingShift));
        check(`${size} ending: no card holds a birth chart link, and the cards hold only this one`, ending.inRow === 0 && ending.inCards === 1, JSON.stringify(ending));
        await context.close();
      }

      // 3. The hero keeps its two actions. Both sign choices reach the reading.
      const known = [
        ['a sign made theirs', { 'zodiacs.my-sign.v1': 'leo' }, '/horoscopes/leo/'],
        ['a sign picked on Today', { 'zodiacs:today-sun-sign:v1': 'leo' }, '/horoscopes/leo/'],
        ['a device sign before a different Today sign', { 'zodiacs.my-sign.v1': 'leo', 'zodiacs:today-sun-sign:v1': 'virgo' }, '/horoscopes/leo/'],
        ['a saved chart', {
          'zodiacs.profile.v1': JSON.stringify({
            version: 1,
            charts: [{ id: 'drive', relationship: 'self', name: 'Drive', updatedAt: '2026-12-01T00:00:00.000Z', birth: { timeKnown: false }, summary: { bodies: [{ body: 'Sun', lon: 130 }] } }],
          }),
        }, '/horoscopes/'],
      ];
      for (const [who, storage, ghost] of known) {
        const { context, page } = await phonePage(browser, viewport, storage);
        const discRequests = [];
        page.on('request', (request) => {
          if (/\/assets\/zodiac-icons\/128\//u.test(request.url())) discRequests.push(request.url());
        });
        await page.goto(`${base}/`, { waitUntil: 'load' });
        await page.waitForTimeout(1500);
        const state = await heroState(page);
        const shift = await cls(page);
        const returning = await page.evaluate(() => document.documentElement.getAttribute('data-home-returning'));
        if (who === 'a saved chart') await page.screenshot({ path: `${OUT_DIR}/home-known-chart-${size}.png` });
        check(`${size} ${who}: the hero keeps its two buttons and shows no signs`, state.known && state.buttons && !state.start, JSON.stringify(state));
        check(`${size} ${who}: the horoscope button agrees with the remembered sign`, state.ghost === ghost, state.ghost);
        const marked = await page.locator('.home-today__grid a.is-mine').evaluateAll(links => links.map(link => link.getAttribute('href')));
        check(`${size} ${who}: the grid marks only that sign`, marked.join() === (ghost === '/horoscopes/' ? '' : ghost), marked.join());
        check(`${size} ${who}: the hidden signs fetch no discs`, state.waiting === 12, String(state.waiting));
        if (who === 'a saved chart') check(`${size} ${who}: the greeting still shows`, returning === 'chart', String(returning));
        check(`${size} ${who}: loads with exactly zero CLS`, shift === 0, String(shift));
        await context.close();
      }
    }

    // Wider screens: the same twelve, six across, and the sign's reading in the words.
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await context.addInitScript(observeShifts);
      const page = await context.newPage();
      await page.goto(`${base}/`, { waitUntil: 'load' });
      await page.waitForTimeout(1500);
      const wide = await page.evaluate(() => ({
        ask: document.querySelector('.hero__ask').innerText,
        tops: new Set([...document.querySelectorAll('.hero__signs a')].map((link) => Math.round(link.getBoundingClientRect().top))).size,
        buttons: Boolean(document.querySelector('.hero__content .hero__ctas').getClientRects().length),
      }));
      const shift = await cls(page);
      await page.screenshot({ path: `${OUT_DIR}/home-first-visit-1280x800.png` });
      check('1280x800 first visit: the signs sit in two rows of six', wide.tops === 2 && wide.buttons, JSON.stringify(wide));
      check('1280x800 first visit: the ask names the reading, not the phone cards', wide.ask === 'Tap your sign for today’s reading.', wide.ask);
      check('1280x800 first visit: loads with exactly zero CLS', shift === 0, String(shift));
      await context.close();
    }
  } finally {
    await browser.close();
  }
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);

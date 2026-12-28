/**
 * The Me page (/profile/) with encrypted account sync on, as production runs
 * it. Every navigation then starts with the profile locked, and the account
 * gate decides a moment later. A browser that keeps a chart or a sign must
 * never be shown "nobody yet" in between, nothing in view may move when the
 * decision comes, and a page that stays locked must say neither.
 *
 * Runs on the fixture build of tests/saved-records-account.mjs, which calls it.
 *
 *   node tests/profile-home-account-drive.mjs
 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { recordHelpers } from './saved-records-browser-lib.mjs';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const SIZES = [[390, 844], [360, 640], [1280, 800]];
const PROFILE = 'zodiacs.profile.v1';
const SIGN = 'zodiacs:today-sun-sign:v1';
const OWNER = 'zodiacs.account-sync-v2.local-owner.v1';
const bodies = [['Sun', 125.2], ['Moon', 190.3], ['Mercury', 148], ['Venus', 100], ['Mars', 50.2], ['Jupiter', 115],
  ['Saturn', 291], ['Uranus', 276], ['Neptune', 282], ['Pluto', 225], ['North Node', 306], ['South Node', 126]]
  .map(([body, lon]) => ({ body, lon, retrograde: false }));
const chart = {
  id: '11111111-1111-4111-8111-111111111111', name: 'Fixture', relationship: 'self',
  createdAt: '2026-10-01T12:00:00Z', updatedAt: '2026-10-01T12:00:00Z',
  birth: { date: '1990-07-28', time: '14:30', timeKnown: true, place: { name: 'Lisbon', admin1: '', country: 'PT', lat: 38.7, lon: -9.1, tz: 'Europe/Lisbon' } },
  summary: { engineVersion: 'fixture', utcISO: '1990-07-28T13:30:00Z', houseSystem: 'whole', bodies, angles: { asc: 235, mc: 150 }, flags: [] },
};
const untimed = { ...chart, birth: { ...chart.birth, time: null, timeKnown: false }, summary: { ...chart.summary, angles: null, flags: ['no-time'] } };
const friend = { ...chart, id: '22222222-2222-4222-8222-222222222222', name: 'Ben', relationship: 'other' };
const profile = (...charts) => JSON.stringify({ version: 1, settings: { houseSystem: 'whole' }, charts });

const CASES = [
  { name: 'nobody yet', local: {}, state: 'none', title: 'This is where your chart lives.' },
  { name: 'a remembered sign', local: { [SIGN]: 'leo' }, state: 'sun', title: 'Leo' },
  { name: 'a saved chart', local: { [PROFILE]: profile(chart) }, state: 'chart', title: 'Your chart' },
  { name: 'a saved chart and a sign', local: { [PROFILE]: profile(chart), [SIGN]: 'virgo' }, state: 'chart', title: 'Your chart' },
  { name: 'a chart without a birth time', local: { [PROFILE]: profile(untimed) }, state: 'chart', title: 'Your chart' },
  { name: 'only a friend’s chart', local: { [PROFILE]: profile(friend) }, state: 'none', title: 'This is where your chart lives.' },
  { name: 'a saved chart, slow decision', local: { [PROFILE]: profile(chart) }, state: 'chart', title: 'Your chart', slow: 1500 },
  // Kept, but not in a backup: the closing block must not say that nothing is kept.
  { name: 'only a saved comparison', local: { 'zodiacs.pairs.v1': JSON.stringify([{ id: 'p1', createdAt: '2026-10-01T12:00:00Z', a: { kind: 'input', input: { date: '1990-07-28' }, label: 'Anna' }, b: { kind: 'input', input: { date: '1991-02-03' }, label: 'Ben' } }]) }, state: 'none', title: 'This is where your chart lives.' },
  // The profile belongs to an account that is not signed in: it stays locked.
  { name: 'another account’s profile', local: { [PROFILE]: profile(chart), [SIGN]: 'leo', [OWNER]: JSON.stringify({ version: 1, accountId: '33333333-3333-4333-8333-333333333333' }) }, state: null, title: 'Your charts, today and ahead.' },
];

/** Records every head the page shows, frame by frame, and every layout shift. */
function watch({ local, slow }) {
  if (!sessionStorage.getItem('fixture')) {
    for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value);
    sessionStorage.setItem('fixture', '1');
  }
  if (slow) {
    const request = LockManager.prototype.request;
    LockManager.prototype.request = async function (...args) {
      await new Promise((done) => setTimeout(done, slow));
      return request.apply(this, args);
    };
  }
  window.__heads = [];
  window.__shifts = [];
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) {
      window.__shifts.push({ value: entry.value, moved: entry.sources.map((source) => {
        const node = source.node?.nodeType === 1 ? source.node : source.node?.parentElement;
        return `${node?.tagName}.${String(node?.className).slice(0, 50)} ${Math.round(source.previousRect.y)}>${Math.round(source.currentRect.y)}`;
      }) });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  const shown = (element) => element && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const frame = () => {
    const head = document.querySelector('.pf-page--home .pf-home');
    if (head) {
      const wait = head.querySelector('.pf-home__wait');
      const heading = head.querySelector('.pf-home__title');
      const words = heading?.querySelector('.pf-home__title-text');
      const seen = JSON.stringify({
        title: !shown(heading) ? null : shown(words) ? words.textContent
          : getComputedStyle(heading, '::before').content.replaceAll('"', ''),
        bodies: [...head.querySelectorAll('[data-pf-body]')].filter(shown).map((body) => body.dataset.pfBody),
        // A state shows whole or not at all: its body never without its headline.
        whole: [...head.querySelectorAll('[data-pf-body]')].some(shown) === Boolean(shown(heading)),
        signs: [...head.querySelectorAll('.pf-home__sign')].filter(shown).length,
        wait: shown(wait) ? wait.textContent : null,
      });
      if (window.__heads.at(-1) !== seen) window.__heads.push(seen);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const failures = [];
async function check(name, run) {
  try {
    const detail = await run();
    console.log(`PASS ${name}${detail ? ` ${detail}` : ''}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n${String(error?.stack ?? error).split('\n').slice(0, 30).join('\n')}`);
  }
}

const browser = await chromium.launch({ executablePath: await findChromium(), headless: true, args: STABLE_CHROMIUM_ARGS });
try {
  await withPreview({ port: 4413 }, async (base) => {
    const open = async (width, height) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 760, isMobile: width < 760 });
      // The fixture's account service is synthetic; nothing leaves loopback.
      await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
      return context;
    };
    const kept = (page) => page.locator('.pf-safety__line:visible').innerText();

    await Promise.all(SIZES.map(async ([width, height]) => {
      for (const item of CASES) await check(`${width}x${height} ${item.name}`, async () => {
        const context = await open(width, height);
        try {
          const page = await context.newPage();
          await page.addInitScript(watch, { local: item.local, slow: item.slow ?? 0 });
          await page.goto(`${base}/profile/`);
          if (item.state) await page.locator(`.pf-home[data-pf-state="${item.state}"]`).waitFor();
          else await page.locator('[data-pf-body="locked"]').waitFor();
          await page.waitForTimeout(1200);
          const { heads, shifts, waiting, fits } = await page.evaluate(() => ({
            heads: window.__heads.map((seen) => JSON.parse(seen)), shifts: window.__shifts,
            waiting: document.documentElement.hasAttribute('data-pf-wait'),
            fits: document.documentElement.scrollWidth <= innerWidth,
          }));
          assert.equal(waiting, false, 'the page must not stay held back');
          assert.ok(fits, 'the page must fit its width');
          const titles = [...new Set(heads.map((seen) => seen.title).filter(Boolean))];
          assert.deepEqual(titles, [item.title], `only the right headline may ever show: ${JSON.stringify(heads)}`);
          const bodiesShown = [...new Set(heads.flatMap((seen) => seen.bodies))];
          assert.deepEqual(bodiesShown, [item.state ?? 'locked'], `only the right state may ever show: ${JSON.stringify(heads)}`);
          assert.ok(heads.every((seen) => seen.whole), `no half page: ${JSON.stringify(heads)}`);
          if (item.state !== 'none') assert.ok(heads.every((seen) => seen.signs === 0), 'no sign can be tapped by mistake');
          if (item.slow) assert.ok(heads.some((seen) => seen.wait === 'Opening your page.'), 'a slow decision says so');
          else if (Object.keys(item.local).length === 0) assert.equal(heads[0].title, item.title, 'a new reader never waits');
          if (item.state === null) {
            assert.equal(await page.locator('.pf-safety').count(), 0, 'a locked page offers no backup of what it cannot read');
            assert.doesNotMatch(await page.locator('.pf-page--home').innerText(), /Fixture|Lisbon|Leo/u);
          } else if (item.local[PROFILE]) {
            assert.match(await kept(page), /^Saved in this browser\. Clearing the browser removes it/u);
          } else assert.match(await kept(page), item.local[SIGN] ? /^Your sign is remembered/u : /^Nothing to back up yet/u);
          const total = shifts.reduce((sum, shift) => sum + shift.value, 0);
          assert.equal(total, 0, `nothing may move: ${JSON.stringify(shifts)}`);
          return `(CLS ${total}, ${heads.length} heads)`;
        } finally {
          await context.close();
        }
      });
    }));

    await check('the Edit form goes when the page locks', async () => {
      const context = await open(390, 844);
      try {
        const page = await context.newPage();
        await page.addInitScript(watch, { local: { [PROFILE]: profile(chart) }, slow: 0 });
        await page.goto(`${base}/profile/`);
        await page.getByRole('button', { name: 'Edit profile' }).click();
        await page.locator('#pf-me-name').fill('Private name');
        // The profile becomes another account's, as a sign-in in another tab would make it.
        await page.evaluate(([key, value]) => {
          localStorage.setItem(key, value);
          window.dispatchEvent(new Event('zodiacs:profile-lease-revoke'));
        }, [OWNER, JSON.stringify({ version: 1, accountId: '33333333-3333-4333-8333-333333333333' })]);
        await page.locator('[data-pf-body="locked"]').waitFor();
        assert.equal(await page.locator('#pf-me-edit').count(), 0, 'no form of the last person is left');
        assert.doesNotMatch(await page.locator('.pf-page--home').innerText(), /Private name|Fixture|Lisbon/u);
      } finally {
        await context.close();
      }
    });

    await check('a chart just made, with a sign kept', async () => {
      // The shared calculator helper reads the wide result, which a phone folds away.
      const context = await open(1280, 800);
      try {
        const page = await context.newPage();
        await page.addInitScript(watch, { local: { [SIGN]: 'leo' }, slow: 0 });
        await recordHelpers(base).computeKnownTime(page, { expectKeep: false });
        await page.locator('.nav__profile-shortcut').click();
        await page.waitForURL(`${base}/profile/`);
        await page.locator('.pf-home[data-pf-state="chart"]').waitFor();
        await page.waitForTimeout(800);
        const heads = await page.evaluate(() => window.__heads.map((seen) => JSON.parse(seen)));
        assert.deepEqual([...new Set(heads.flatMap((seen) => seen.bodies))], ['chart'], JSON.stringify(heads));
        // The sign is still kept, so the page must not say that nothing is.
        assert.match(await kept(page), /^Your sign is remembered/u);
      } finally {
        await context.close();
      }
    });
  });
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`The Me page with account sync on: ${failures.length} failed`);
  process.exitCode = 1;
} else console.log('The Me page with account sync on: PASS');

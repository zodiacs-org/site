/**
 * The homes' first screen, drawn while the page is still coming in.
 *
 * A browser draws a page as it arrives, and the hero's words stand on the
 * bottom edge of its frame. On a slow line each line that came in late used to
 * push the headline up, by 37px at 390 by 844. Here the built page comes in one
 * tag at a time and is measured after each: what has been drawn once stays
 * where it is, the headline does not wait for the buttons, and in the end
 * nothing is left out. The web fonts stay out of it: they arrive in their own
 * time, and a line redrawn in its own font is another matter.
 *
 *   npm run build
 *   node tests/home-opening-stream-drive.mjs
 *
 * tests/home-scroll-cls-drive.mjs runs it in Chromium with the homepage's
 * other layout checks. HOME_STREAM_ENGINES=chromium,webkit adds the installed
 * WebKit runtime.
 */
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';
import { startStreamedPreview } from './visual/streamed-preview.mjs';

const SIZES = [[320, 568], [390, 844], [768, 1024], [1280, 800]];
const SAVED_CHART = { 'zodiacs.profile.v1': JSON.stringify({ version: 1, charts: [{
  id: 'drive', relationship: 'self', name: 'Drive', updatedAt: '2026-12-01T00:00:00.000Z',
  birth: { timeKnown: false }, summary: { bodies: [{ body: 'Sun', lon: 130 }] },
}] }) };
// The English home and the two templates of the translated homes. A first visit gets the sign choice under the hero; a
// saved chart gets the greeting in its place. `skip` is the one of the two that this visitor does not see.
const VISITS = [
  { path: '/', visitor: 'first visit', storage: {}, skip: ['<astro-island', '</astro-island>'],
    shown: ['.hero__title', '.hero__sub', '.hero__example-line', '.hero__ctas .btn--primary', '.hero__ghost', '.hero__trust', '.hero__ask', '.hero__signs li:last-child a', '.home-sky__link'] },
  { path: '/', visitor: 'saved chart', storage: SAVED_CHART, skip: ['<section class="container first-reading"', '</section>'],
    shown: ['.hero__title', '.hero__sub', '.hero__ctas .hero__door--returning.btn--primary', '.hero__ghost-return', '.hero__trust--returning', '.wb-chart .btn', '.home-sky__link'] },
  ...['/es/', '/ru/'].map((path) => ({ path, visitor: 'first visit', storage: {},
    shown: ['.lhero__title', '.lhero__sub', '.lhero__ctas .btn--primary', '.lhero__ghost', '.lhero__trust', '.lhome-sky__link'] })),
];

/** Offsets after each tag from the hero to the end of the sky line. Scripts, styles and drawings come in whole. */
function cutsOf(html, skip) {
  const body = html.indexOf('<body');
  const start = html.search(/<section class="l?hero container"/u);
  const sky = html.search(/<section class="l?home-sky /u);
  const end = html.indexOf('</section>', sky) + '</section>'.length;
  assert.ok(body > 0 && start > body && sky > start && end > sky, 'The page opens on its hero and its sky line');
  const from = skip ? html.indexOf(skip[0], start) : -1;
  const to = skip ? html.indexOf(skip[1], from) + skip[1].length : -1;
  assert.ok(!skip || (from > start && to > from && to < sky + 1), `Missing ${skip?.[0]}`);
  const cuts = [];
  const piece = /<!--[\s\S]*?-->|<(script|style|svg|template)\b[\s\S]*?<\/\1>|<\/?[a-z][^>]*>/giu;
  piece.lastIndex = start;
  for (let match; (match = piece.exec(html)) && match.index < end + 1;) {
    const cut = match.index + match[0].length;
    if (cut <= from || cut >= to) cuts.push(cut);
  }
  return cuts;
}

/** In the page: where every line of text, picture and box of the opening stands, and Chromium's own layout shifts. */
function watchOpening() {
  if (window !== window.top) return;
  const OPENING = '.hero, .lhero, .first-reading, .wb-greeting, .home-sky, .lhome-sky';
  const inOpening = (node) => (node?.nodeType === 1 ? node : node?.parentElement)?.closest(OPENING);
  let shift = 0;
  const count = (entries) => {
    for (const entry of entries) if (!entry.hadRecentInput && entry.sources.some(({ node }) => inOpening(node))) shift += entry.value;
  };
  let observer;
  if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
    observer = new PerformanceObserver((list) => count(list.getEntries()));
    observer.observe({ type: 'layout-shift', buffered: true });
  }
  const names = new WeakMap();
  let next = 1;
  const nameOf = (node) => names.get(node) ?? names.set(node, next++).get(node);
  const visible = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
  window.openingNow = () => {
    if (observer) count(observer.takeRecords());
    const places = {};
    const put = (node, what, rects) => {
      const boxes = [...rects].filter((r) => r.width && r.height).map((r) => [r.x + scrollX, r.y + scrollY, r.width, r.height]);
      if (boxes.length) places[nameOf(node)] = { what, boxes };
    };
    for (const part of document.querySelectorAll(OPENING)) {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeType === 3) {
          if (!node.data.trim() || node.parentElement.closest('script, style') || !visible(node.parentElement)) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          put(node, `"${node.data.trim().slice(0, 32)}"`, range.getClientRects());
        } else if (node.matches('[class$="hero__frame"], .btn, .hero__signs a, .hero__disc, .next-action__core, .skyticker__icon, button') && visible(node)) {
          put(node, `.${node.classList[node.classList.length - 1]}`, [node.getBoundingClientRect()]);
        }
      }
    }
    return { places, shift };
  };
  window.openingHides = (selectors) => selectors.filter((selector) => {
    const element = document.querySelector(selector.replace(/^(\.l?hero__(?:title|sub|example-line|ctas|trust))/u, ':is(.hero__content, .lhero__content) $1'));
    return !element || !visible(element);
  });
}

/** What stands elsewhere than it did when it was last read. */
function moved(before, after) {
  const show = (boxes) => boxes.map((box) => box.map((n) => +n.toFixed(2)).join(' ')).join(' / ');
  return Object.keys(before).filter((key) => after[key]).flatMap((key) => {
    const [a, b] = [before[key].boxes, after[key].boxes];
    const same = a.length === b.length && a.every((box, line) => box.every((n, side) => Math.abs(n - b[line][side]) < 0.02));
    return same ? [] : [`${after[key].what} ${show(a)} -> ${show(b)}`];
  });
}

async function streamOpening(browser, baseURL, { path, visitor, storage, skip, shown }, [width, height]) {
  const label = `${browser.browserType().name()} ${path} ${width}x${height}, ${visitor}`;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  await context.route('**/*.woff2', (route) => route.abort());
  await context.addInitScript(watchOpening);
  await context.addInitScript((entries) => {
    try { for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value); } catch {}
  }, storage);
  const page = await context.newPage();
  const problems = [];
  let html = '';
  let last = {};
  let begun = false;
  let firstButton = 0;
  const read = async (cut) => {
    // The piece has been sent: a moment for the parser, then the page as it would be drawn now.
    await pause(8);
    const { places } = await page.evaluate(() => window.openingNow());
    for (const move of moved(last, places)) {
      problems.push(`after ${html.slice(html.lastIndexOf('<', cut - 1), cut).slice(0, 60)}: ${move}`);
    }
    last = places;
  };
  /** The parts of the page that still do not show after a while. */
  const hidden = async (selectors, timeout) => {
    await page.waitForFunction((parts) => !window.openingHides(parts).length, selectors, { polling: 50, timeout }).catch(() => {});
    return page.evaluate((parts) => window.openingHides(parts), selectors);
  };
  const preview = await startStreamedPreview(baseURL, (url, source) => {
    if (new URL(url, baseURL).pathname !== path) return [];
    html = source;
    firstButton = source.indexOf('</a>', source.search(/<div class="l?hero__ctas[" ]/u)) + '</a>'.length;
    return cutsOf(source, skip);
  }, async (cut) => {
    try {
      if (!begun) {
        begun = true;
        // What stands before the hero comes in one piece. Nothing is drawn, or measured, before its styles are in.
        await page.waitForURL(`**${path}`, { waitUntil: 'commit' });
        await page.waitForFunction(() => document.querySelector('.hero, .lhero')
          && [...document.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet), null, { polling: 20 });
      }
      await read(cut);
      // A page that stops coming in after its first button already shows the headline and the paragraph under it.
      if (cut === firstButton) {
        const late = await hidden(shown.slice(0, 2), 3_000);
        if (late.length) problems.push(`the first button is in, and still hidden: ${late.join(', ')}`);
      }
    } catch (error) {
      problems.push(`reading the page failed: ${error}`);
      throw error;
    }
  });
  try {
    await page.goto(new URL(path, preview.origin).href, { waitUntil: 'load', timeout: 90_000 });
    await read(html.length);
    const missing = await hidden(shown, 10_000);
    if (missing.length) problems.push(`the whole page leaves out ${missing.join(', ')}`);
    await page.waitForTimeout(500);
    await read(html.length);
    const { shift } = await page.evaluate(() => window.openingNow());
    if (shift) problems.push(`layout shift ${shift.toFixed(4)}`);
    if (await page.locator('.hero__measure, .lhero__measure').evaluateAll((copies) => copies.length !== 1 || copies[0].getClientRects().length > 0)) {
      problems.push('the whole page still lays out the unseen copy of the words, or never had it');
    }
  } finally {
    await context.close();
    await preview.close();
  }
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${label}`);
  return problems.length ? [`${label}\n    ${problems.slice(0, 12).join('\n    ')}${problems.length > 12 ? `\n    and ${problems.length - 12} more` : ''}`] : [];
}

/** Every visit at every size, four pages at a time. */
export async function homeOpeningHoldsStill(browser, baseURL) {
  const runs = VISITS.flatMap((visit) => SIZES.map((size) => [visit, size]));
  const failures = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let run; (run = runs.shift());) failures.push(...await streamOpening(browser, baseURL, ...run));
  }));
  assert.equal(failures.length, 0, `The opening moved while the page came in:\n\n${failures.join('\n\n')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await withPreview({ port: 0 }, async (baseURL) => {
    for (const engine of (process.env.HOME_STREAM_ENGINES ?? 'chromium').split(',')) {
      const browser = engine === 'webkit' ? await webkit.launch()
        : await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });
      try { await homeOpeningHoldsStill(browser, baseURL); } finally { await browser.close(); }
    }
  });
}

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

// A response can pause between the period switch and the sign rail, or
// between a sign's image and its label. Both controls must have their final
// geometry before those later children arrive. Centred flex rows used to
// move the period switch down when the taller sign rail finished parsing.
// Today's Moon, its row of days and the list of dates similarly keep their
// places while the rest of the page is still on its way.
export async function editionLayoutStreaming(baseURL) {
  const publication = JSON.parse(await readFile(new URL('../src/data/daily-publication.json', import.meta.url), 'utf8'));
  const editionClock = Date.parse(`${publication.date}T00:17:00Z`);
  const datedClock = editionClock + 86_400_000;
  const response = await fetch(new URL('/horoscopes/aries/', baseURL));
  assert.equal(response.status, 200);
  const html = await response.text();
  const periods = html.indexOf('class="seg program__periods');
  const rail = html.indexOf('class="hz-signrail"', periods);
  const image = html.indexOf('</picture>', rail);
  const cuts = {
    periods: html.indexOf('</nav>', periods) + '</nav>'.length,
    icon: image + '</picture>'.length,
  };
  assert.ok(periods > 0 && rail > periods && image > rail, 'The real horoscope controls must be present');

  const todayResponse = await fetch(new URL('/today/', baseURL));
  assert.equal(todayResponse.status, 200);
  const todayHTML = await todayResponse.text();
  const cutAfter = (marker, end, from = 0) => {
    const start = todayHTML.indexOf(marker, from);
    const close = todayHTML.indexOf(end, start);
    assert.ok(start > 0 && close > start, `Today must have ${marker} ... ${end}`);
    return close + end.length;
  };
  // Before the Moon has come at all; under it and before its name; half way along the days; in the third of the dates coming up, before its words.
  const openingCut = todayHTML.indexOf('<section class="moon-days"');
  assert.ok(openingCut > 0, 'Today must open with its Moon');
  const moonCut = cutAfter('class="moon-days__disc"', '</canvas>');
  const middle = [...todayHTML.matchAll(/data-date="\d{4}-\d\d-\d\d"/gu)][14];
  assert.ok(middle?.index > moonCut, 'The real days must be present');
  const daysCut = cutAfter(middle[0], '</svg>', middle.index);
  const third = [...todayHTML.matchAll(/class="today-next__shows"/gu)][2];
  assert.ok(third?.index > daysCut, 'The dates coming up must be present');
  const datesCut = cutAfter('class="today-next__shows"', '</span>', third.index);

  function afterTag(source, marker, end) {
    const element = source.indexOf(marker, source.indexOf('<body'));
    const close = source.indexOf(end, element);
    assert.ok(element >= 0 && close > element, `Missing streamed boundary at ${marker} ... ${end}`);
    return close + end.length;
  }

  for (const cut of Object.values(cuts)) assert.ok(cut > periods, 'Every control pause must be inside the controls');
  const pages = new Map([
    ['/horoscopes/aries/', { html, cuts: { ...cuts, brand: afterTag(html, 'class="nav__mark"', '</a>') } }],
    ['/today/', { html: todayHTML, cuts: { opening: openingCut, moon: moonCut, days: daysCut, dates: datesCut } }],
  ]);
  const appsResponse = await fetch(new URL('/apps/', baseURL));
  assert.equal(appsResponse.status, 200);
  const appsHTML = await appsResponse.text();
  const figure = appsHTML.indexOf('<figure class="apps-hero__visual"');
  const caption = appsHTML.indexOf('<figcaption', figure);
  assert.ok(figure > 0 && caption > figure, 'The showcase caption must follow its image');
  pages.set('/apps/', { html: appsHTML, cuts: { image: caption, tools: afterTag(appsHTML, 'data-tools-toggle', '>') } });
  const guideResponse = await fetch(new URL('/aries/', baseURL));
  assert.equal(guideResponse.status, 200);
  const guideHTML = await guideResponse.text();
  pages.set('/aries/', { html: guideHTML, cuts: { title: afterTag(guideHTML, 'sg-hero__title"', '</h1>') } });
  const hubs = ['/es/horoscopes/', '/pt/horoscopes/'];
  for (const path of hubs) {
    const response = await fetch(new URL(path, baseURL));
    assert.equal(response.status, 200);
    const html = await response.text();
    // Split the visible teaser itself, even when the date and reading wrap.
    const label = html.indexOf('class="hhl-card__label"');
    const go = html.indexOf('class="hhl-card__go"', label);
    const teaser = [...html.slice(label, go).matchAll(/>([^<>]{24,})</gu)].at(-1);
    assert.ok(label > 0 && go > label && teaser, `Missing card reading on ${path}`);
    const picker = afterTag(html, 'class="hhl-picker"', '</picture>');
    const name = html.indexOf('>', html.indexOf('<span', picker)) + 1;
    assert.match(html.slice(name), /^(Aries|Áries)</u);
    pages.set(path, { html, cuts: {
      tools: afterTag(html, 'data-tools-toggle', '>'),
      picker,
      name: name + 1,
      date: afterTag(html, 'class="hhl-card__label"', '</span>'),
      card: afterTag(html, 'class="hhl-grid"', '</a>'),
      teaser: label + teaser.index + 1 + 18,
    } });
  }

  const paintTargets = new Map([
    ['tools', { first: '[data-tools-toggle]', box: '.nav__links' }],
    ['image', { first: '.apps-hero__image img', box: '.apps-hero__visual' }],
    ['title', { first: '.sg-hero__title', box: '.sg-hero' }],
  ]);
  let resumeResponse;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://local');
      const page = pages.get(url.pathname);
      if (page) {
        const pause = url.searchParams.get('pause');
        const cut = page.cuts[pause];
        assert.ok(cut > 0, `Unknown pause on ${url.pathname}`);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
        res.write(page.html.slice(0, cut));
        if (paintTargets.has(pause)) {
          await new Promise(resolve => { resumeResponse = resolve; });
        } else {
          await new Promise(resolve => setTimeout(resolve, 600));
        }
        res.end(page.html.slice(cut));
        return;
      }
      const asset = await fetch(new URL(req.url, baseURL));
      res.writeHead(asset.status, { 'content-type': asset.headers.get('content-type') ?? 'application/octet-stream' });
      res.end(Buffer.from(await asset.arrayBuffer()));
    } catch (error) {
      if (!res.headersSent) res.writeHead(500);
      res.end(String(error));
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  const failures = [];
  try {
    browser = await chromium.launch({ executablePath: await findChromium(), headless: true, args: STABLE_CHROMIUM_ARGS });
    const scenarios = [
      ...[360, 900, 1280].flatMap(width => Object.keys(cuts).map(pause => ({ path: '/horoscopes/aries/', width, pause }))),
      { path: '/horoscopes/aries/', width: 1280, pause: 'brand' },
      ...[768, 1040].map(width => ({ path: '/apps/', width, pause: 'image' })),
      { path: '/apps/', width: 920, pause: 'tools' },
      { path: '/aries/', width: 412, height: 823, pause: 'title' },
      { path: '/es/horoscopes/', width: 1040, pause: 'tools' },
      { path: '/pt/horoscopes/', width: 1280, pause: 'tools' },
      ...hubs.flatMap(path => [
        { path, width: 360, pause: 'picker' },
        { path, width: 700, pause: 'name' },
        { path, width: 900, pause: 'date' },
        { path, width: 1280, pause: 'card' },
        { path, width: 900, pause: 'teaser' },
      ]),
      ...['opening', 'moon', 'days'].flatMap(pause => [[360, 740], [412, 823], [960, 700], [1280, 800], [1366, 657]].map(([width, height]) => ({ path: '/today/', width, height, pause }))),
      ...[360, 900, 1280].map(width => ({ path: '/today/', width, height: 1400, pause: 'dates' })),
    ];
    for (const { path, width, height = 1600, pause } of scenarios) {
      const context = await browser.newContext({ viewport: { width, height } });
      try {
        if (pause === 'brand' || hubs.includes(path)) {
          await context.route('**/fonts/**', async route => {
            await new Promise(resolve => setTimeout(resolve, 300));
            await route.continue();
          });
        }
        const page = await context.newPage();
        await page.addInitScript(({ now }) => {
          const NativeDate = Date;
          function FixedDate(...args) {
            if (!new.target) return new NativeDate(now).toString();
            return Reflect.construct(NativeDate, args.length ? args : [now], new.target);
          }
          Object.setPrototypeOf(FixedDate, NativeDate);
          FixedDate.prototype = NativeDate.prototype;
          FixedDate.now = () => now;
          globalThis.Date = FixedDate;
          window.__controlShifts = [];
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (entry.hadRecentInput) continue;
              window.__controlShifts.push({
                value: entry.value,
                sources: (entry.sources ?? []).map(source => ({
                  node: source.node?.nodeName,
                  class: source.node?.className,
                  before: source.previousRect,
                  after: source.currentRect,
                })),
              });
            }
          }).observe({ type: 'layout-shift', buffered: true });
        }, { now: pause === 'dates' ? editionClock : datedClock });
        const url = `http://127.0.0.1:${server.address().port}${path}?pause=${pause}`;
        const target = paintTargets.get(pause);
        const reserved = target && page.locator(target.box);
        let earlyBounds;
        if (target) {
          // Paint the partial response even when the CI browser starts slowly.
          try {
            await page.goto(url, { waitUntil: 'commit' });
            await page.locator(target.first).waitFor({ state: 'visible' });
            await page.screenshot();
            earlyBounds = await reserved.boundingBox();
            assert.ok(earlyBounds);
          } finally {
            resumeResponse?.();
            resumeResponse = undefined;
          }
          await page.waitForLoadState('networkidle');
        } else {
          await page.goto(url, { waitUntil: 'networkidle' });
        }
        if (pause === 'dates') {
          await page.waitForSelector('[data-today-state="empty"]');
        }
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const shifts = await page.evaluate(() => window.__controlShifts);
        const cls = shifts.reduce((sum, shift) => sum + shift.value, 0);
        const scenario = `${path} ${width}px response paused after ${pause}`;
        console.log(JSON.stringify({ scenario, cls, shifts }));
        if (cls !== 0) failures.push(`${scenario}: ${cls}`);
        if (earlyBounds) {
          const finalBounds = await reserved.boundingBox();
          // Later text can grow the sign hero. Its origin and side gutters must already be final.
          const keys = pause === 'title' ? ['x', 'y', 'width'] : Object.keys(earlyBounds);
          if (!finalBounds || keys.some(key => earlyBounds[key] !== finalBounds[key])) {
            failures.push(`${scenario}: bounds changed from ${JSON.stringify(earlyBounds)} to ${JSON.stringify(finalBounds)}`);
          }
        }
        if (path === '/horoscopes/aries/') {
          assert.equal(await page.locator('.hz-signrail a').count(), 12);
          assert.equal(await page.locator('.hz-signrail a[aria-current="page"]').count(), 1);
        } else if (path === '/aries/') {
          assert.equal(await page.locator('.sg-hero__title').innerText(), 'Aries');
        } else if (path === '/apps/') {
          const link = page.getByRole('link', { name: 'View the full example', exact: true });
          assert.equal(await link.count(), 1);
          assert.equal(await link.isVisible(), true);
        } else if (hubs.includes(path)) {
          assert.equal(await page.locator('.hhl-picker a').count(), 12);
          assert.equal(await page.locator('.hhl-grid a').count(), 12);
        } else {
          assert.equal(await page.locator('.moon-days__disc').isVisible(), true);
          assert.ok(await page.locator('.moon-days [role="tab"]').count() >= 15);
          assert.equal(await page.locator('.today-next li').count(), 6);
        }
      } finally {
        await context.close();
      }
    }
    assert.deepEqual(failures, [], 'Streamed edition layouts must have exactly zero CLS');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await withPreview({ port: 4396 }, editionLayoutStreaming);
}

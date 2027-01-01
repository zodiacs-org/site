/** Regression coverage for the owner-reported mobile spacing and a buy area that moves as prices load. */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright-core';
import { EXCHANGE_POOLS } from '../src/exchange/pools.mjs';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const out = process.env.OUT_DIR ?? 'tests/visual/artifacts/visual-consistency';
const registry = JSON.parse(await readFile(new URL('../public/registry/zodiacs.registry.json', import.meta.url), 'utf8'));
const results = [];
const profile = { version: 1, settings: { houseSystem: 'whole' }, charts: [{
  id: '11111111-1111-4111-8111-111111111111', name: 'Maya', relationship: 'self',
  createdAt: '2026-10-01T12:00:00Z', updatedAt: '2026-10-01T12:00:00Z',
  birth: { date: '1990-01-01', time: '12:00', timeKnown: true,
    place: { name: 'London', admin1: '', country: 'GB', lat: 51.5, lon: 0, tz: 'Europe/London' } },
  summary: { engineVersion: '0.1.0', utcISO: '1990-01-01T12:00:00Z', houseSystem: 'whole',
    bodies: [{ body: 'Sun', lon: 280, retrograde: false }, { body: 'Moon', lon: 330, retrograde: false }],
    angles: { asc: 10, mc: 280 }, flags: [] },
}] };
const pairs = registry.assets.map((asset, index) => ({
  chainId: 'solana', pairAddress: EXCHANGE_POOLS[asset.sign],
  baseToken: { address: asset.native.address },
  quoteToken: { address: 'So11111111111111111111111111111111111111112' },
  // Deliberately exercise different string lengths and both movement directions.
  priceUsd: String(index === 0 ? 1234.5 : (index + 1) * 0.000000001),
  priceChange: { h24: index % 2 ? -123.45 : 9.2 },
  liquidity: { usd: 10000 }, marketCap: 10000, volume: { h24: 100 },
}));
await mkdir(out, { recursive: true });

// A sign the market feed leaves out shows its last recorded close and its day.
const RECORDED_CLOSE = /^closing price on \d{1,2} [A-Z][a-z]{2,3}$/u;

async function settleFooter(page) {
  // content-visibility can replace its intrinsic placeholder after the first
  // scroll. Reposition against the real brand bounds once it has rendered.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.locator('.zfooter__brand').evaluate(el => window.scrollTo({
      top: scrollY + el.getBoundingClientRect().top - 100, behavior: 'instant',
    }));
    await page.waitForTimeout(100);
  }
}

await withPreview({ port: 8787 }, async baseURL => {
  for (const engine of ['chromium', 'webkit']) {
    const browser = engine === 'chromium'
      ? await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS })
      : await webkit.launch();
    try {
      const widths = engine === 'chromium' ? [320, 360, 390, 430, 768, 1440] : [390];
      for (const width of widths) {
        const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        // No authentication, emails, purchases, or backend mutations.
        await context.route('https://*.supabase.co/**', route => route.abort());
        await context.route('https://api.geckoterminal.com/**', route => route.fulfill({ status: 503, body: 'Fixture unavailable' }));
        let state = 'unavailable';
        let release = [];
        await context.route('https://api.dexscreener.com/**', async route => {
          if (state === 'pending') await new Promise(resolve => release.push(resolve));
          try {
            if (state === 'unavailable') return await route.fulfill({ status: 503, body: 'Fixture unavailable' });
            const isPairs = route.request().url().includes('/latest/dex/pairs/solana/');
            const payload = state === 'partial' ? pairs.filter(pair => pair.pairAddress !== EXCHANGE_POOLS.sagittarius) : pairs;
            await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(isPairs ? { pairs: payload } : payload) });
          } catch { /* the pending document was closed after measurement */ }
        });
        const page = await context.newPage();
        await page.goto(`${baseURL}/profile/`, { waitUntil: 'load' });
        const empty = page.locator('.living-chart__empty-state');
        // The server-rendered empty state can be replaced while its island
        // hydrates and opens local storage. Measure the mounted client panel.
        await page.waitForFunction(() => {
          const panel = document.querySelector('.living-chart__empty-state');
          const island = panel?.closest('astro-island');
          return Boolean(panel && island && !island.hasAttribute('ssr'));
        });
        await empty.waitFor();
        // Measure the section as a visitor sees it, after scrolling and font
        // layout, rather than sampling below-fold geometry during hydration.
        await empty.scrollIntoViewIfNeeded();
        await page.evaluate(() => document.fonts.ready);
        const spacing = await empty.evaluate(el => {
          const button = el.querySelector('.btn').getBoundingClientRect();
          const paragraph = el.querySelector('p').getBoundingClientRect();
          const style = getComputedStyle(el);
          return { gap: button.top - paragraph.bottom, display: style.display,
            cssGap: style.gap, buttonHeight: button.height, paragraphHeight: paragraph.height };
        });
        if (spacing.gap < 20) {
          await empty.screenshot({ path: `${out}/${engine}-${width}-living-chart-failure.png` });
          await writeFile(`${out}/${engine}-${width}-spacing-failure.json`, JSON.stringify(spacing, null, 2));
        }
        assert.ok(spacing.gap >= 20, `${engine}/${width}: Open Today needs a clear paragraph gap (${JSON.stringify(spacing)})`);
        if (width === 390) await empty.screenshot({ path: `${out}/${engine}-living-chart.png` });
        await settleFooter(page);
        await page.evaluate(() => document.fonts.ready);
        const brand = await page.locator('.zfooter__brand').evaluate(el => {
          const mark = el.querySelector('.zfooter__brand-mark').getBoundingClientRect();
          const name = el.querySelector('.zfooter__brand-name').getBoundingClientRect();
          return { offset: Math.abs(mark.y + mark.height / 2 - name.y - name.height / 2), width: el.getBoundingClientRect().width };
        });
        assert.ok(brand.offset <= 3, `${engine}/${width}: brand mark and wordmark drifted`);
        assert.ok(brand.width <= width - 24);
        if (width === 390) await page.locator('.zfooter__brand').screenshot({ path: `${out}/${engine}-wordmark.png` });
        for (const phase of ['pending', 'unavailable', 'quoted', 'partial']) {
          state = phase;
          for (const asset of registry.assets) {
            await page.goto(`${baseURL}/astrofolio/?sign=${asset.sign}`, { waitUntil: 'domcontentloaded' });
            const stage = page.locator(`.you[data-stage-sign="${asset.sign}"]`);
            await stage.waitFor();
            await page.evaluate(() => document.fonts.ready);
            const movement = stage.locator('.vitrine-price__movement');
            if (phase === 'partial' && asset.sign === 'sagittarius') await movement.filter({ hasText: RECORDED_CLOSE }).waitFor();
            else if (phase === 'quoted' || phase === 'partial') await movement.filter({ hasText: /(?:up|down) [\d.]+%/u }).waitFor();
            const geometry = await stage.evaluate(el => {
              const top = el.getBoundingClientRect().top;
              const at = selector => {
                const { left, right, top: y, height } = el.querySelector(selector).getBoundingClientRect();
                return { left, right, y: y - top, height };
              };
              const name = el.querySelector('.you__name');
              return { card: at('.you__card'), price: at('.vitrine-price'), buy: at('.fomo-buy'), turner: at('.you__turner'), risk: at('.you__risk'),
                height: el.getBoundingClientRect().height, nameClipped: name.scrollWidth > name.clientWidth + 1 };
            });
            const at = `${engine}/${width}/${phase}/${asset.sign}`;
            for (const part of ['card', 'price', 'buy', 'turner', 'risk']) assert.ok(geometry[part].left >= 10 && geometry[part].right <= width - 10, `${at}: ${part} leaves the page margins ${JSON.stringify(geometry[part])}`);
            assert.ok(geometry.buy.height >= 48 && geometry.turner.height >= 44, `${at}: a control lost its target size`);
            assert.ok(!geometry.nameClipped, `${at}: clipped name`);
            const reference = results.find(row => row.engine === engine && row.viewportWidth === width && row.sign === asset.sign);
            if (reference) {
              assert.ok(Math.abs(geometry.height - reference.height) < 1 && Math.abs(geometry.buy.y - reference.buy.y) < 1, `${at}: the price moved the buy button ${JSON.stringify({ reference, geometry })}`);
            }
            const sibling = results.find(row => row.engine === engine && row.viewportWidth === width);
            if (sibling) assert.ok(Math.abs(geometry.card.right - geometry.card.left - sibling.card.right + sibling.card.left) < 1 && Math.abs(geometry.card.height - sibling.card.height) < 1, `${at}: sign selection resized the card`);
            results.push({ engine, viewportWidth: width, phase, sign: asset.sign, ...geometry });
            if (width === 390 && phase === 'quoted' && ['leo', 'sagittarius'].includes(asset.sign)) await stage.screenshot({ path: `${out}/${engine}-stage-${asset.sign}.png` });
            release.forEach(resolve => resolve()); release = [];
          }
        }
        await context.close();
      }
      {
        // The Guide launcher rests in its corner over the film and steps aside
        // wherever it would cover the button that buys.
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
        await context.route('https://*.supabase.co/**', route => route.abort());
        await context.route(/^https:\/\/api\.(?:dexscreener|geckoterminal)\.com\//, route => route.fulfill({ status: 503, body: 'Fixture unavailable' }));
        const page = await context.newPage();
        await page.goto(`${baseURL}/astrofolio/?sign=leo`, { waitUntil: 'load' });
        await page.locator('#campaign-hero-title').waitFor();
        await page.locator('.zguide-launcher').waitFor();
        await page.locator('.you .vitrine-price__movement').filter({ hasText: RECORDED_CLOSE }).waitFor();
        await page.locator('.you__turner').evaluate(el => {
          const guide = document.querySelector('.zguide-launcher').getBoundingClientRect();
          const box = el.getBoundingClientRect();
          window.scrollTo({ top: scrollY + box.top + box.height / 2 - guide.top - guide.height / 2, behavior: 'instant' });
        });
        await page.waitForFunction(() => {
          const guide = document.querySelector('.zguide-launcher');
          const box = guide.getBoundingClientRect();
          const covers = [...document.querySelectorAll('.you a, .you button')].some(el => {
            const r = el.getBoundingClientRect();
            return r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top;
          });
          return !covers || guide.hasAttribute('data-guide-avoid');
        });
        await context.close();
      }
      const context = await browser.newContext({ viewport: { width: 320, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
      await context.addInitScript(profile => localStorage.setItem('zodiacs.profile.v1', JSON.stringify(profile)), profile);
      await context.route('https://*.supabase.co/**', route => route.abort());
      const page = await context.newPage();
      for (const path of ['/gemini/', '/ru/', '/ru/profile/']) {
        await page.goto(`${baseURL}${path}`, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const selector = path === '/gemini/' ? '.guide-main, .guide-main h2'
          : path === '/ru/' ? '.home-tool h3'
          : '.pf-chart__action, .pf-foot .btn, .pf-sync__form input, .pf-sync__form .btn';
        if (path === '/ru/profile/') await page.locator('.pf-chart__actions').waitFor();
        const elements = page.locator(selector);
        for (let index = 0; index < await elements.count(); index += 1) {
          const element = elements.nth(index);
          await element.scrollIntoViewIfNeeded();
          const bounds = await element.evaluate(el => {
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, width: r.width, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
          });
          assert.ok(bounds.left >= -1 && bounds.right <= 321, `${engine}${path}: narrow-phone content escaped ${JSON.stringify(bounds)}`);
          if (path === '/ru/') assert.ok(bounds.scrollWidth <= bounds.clientWidth + 1, `${engine}: translated tool title clips`);
        }
        if (path === '/ru/profile/') {
          const card = page.locator('.pf-chart').first();
          await card.evaluate(el => window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - 90, behavior: 'instant' }));
          await card.screenshot({ path: `${out}/${engine}-translated-profile.png` });
        }
      }
      await context.close();
    } finally { await browser.close(); }
  }
});
await writeFile(`${out}/results.json`, JSON.stringify(results, null, 2));
console.log(`PASS ${results.length} buy-area measurements, clear Open Today spacing, and brand alignment in Chromium and WebKit.`);

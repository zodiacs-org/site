/**
 * The four card pictures on /apps/chatgpt/ (ZOD-446): the sky fact card that answers the listing's first starter
 * prompt, chart twins, two charts compared and the Year Ahead Score. Each is the generated panel the hosted server
 * serves (features-v6 and occasions-v13), filled with a real tool result on a fixed clock for invented people, as
 * the live server's switches give it. Real Chromium, the dark host theme, ChatGPT's window.openai bridge, no network:
 * the panels' art and fonts come from public/. Manual, not part of CI.
 *
 *   npx vite-node --script tests/apps-chatgpt-showcase-capture.ts -- --out <new folder> [--manifest <new file>] [--verify-live]
 *
 * Writes each card full length at 375 CSS pixels (750 wide) and its page crop: the first screen of the card, from
 * the nameplate to the answer, padded with the card's own background to 4:5 and faded where the card goes on.
 * The manifest (default <out>/captures.json) has the shape of src/data/apps-chatgpt-showcase-images.json. Both must
 * not exist yet, so a published family is never written over. --verify-live also reads both panels from
 * https://zodiacs.org/mcp and stops unless each equals the local generated panel byte for byte.
 */
// First: the hosted runtime calculates on JPL DE440, and so do these results.
import '../src/lib/engine/server-de440.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import sharp from 'sharp';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { executeAiTool, type AiDependencies } from '../src/ai-tools/tools';
import { AI_VERSION, FEATURES_URI, OCCASIONS_URI, type AiToolName } from '../src/ai-tools/contracts';

const argv = process.argv.slice(2);
const option = (name: string) => { const index = argv.indexOf(`--${name}`); return index >= 0 ? argv[index + 1] : undefined; };
const outArgument = option('out');
assert.ok(outArgument && !outArgument.startsWith('--'), 'Give --out <new folder> for the pictures.');
const out = resolve(outArgument);
const manifestPath = resolve(option('manifest') ?? `${out}/captures.json`);
for (const path of [out, manifestPath]) {
  try { await access(path); throw new Error(`${path} already exists. Use a new folder and file.`); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
}

// A generated module is one exported JSON string, read as text.
const panel = async (file: string, name: string) => {
  const source = await readFile(new URL(`../integrations/generated/${file}`, import.meta.url), 'utf8');
  const match = source.match(new RegExp(`export const ${name} = ("(?:[^"\\\\]|\\\\.)*");`, 'u'));
  assert.ok(match, `${name} in ${file}`);
  return JSON.parse(match[1]) as string;
};
const PANELS = {
  [FEATURES_URI]: await panel('features.mjs', 'FEATURES_HTML'),
  [OCCASIONS_URI]: await panel('occasions.mjs', 'OCCASIONS_HTML'),
};
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

if (argv.includes('--verify-live')) {
  const source = 'https://zodiacs.org/mcp';
  const rpc = async (method: string, params: unknown) => {
    const response = await fetch(source, { method: 'POST', signal: AbortSignal.timeout(60_000), headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    assert.equal(response.status, 200, `${method} answered`);
    const text = await response.text();
    const events = text.split('\n').filter((row) => row.startsWith('data: ')).map((row) => JSON.parse(row.slice(6)));
    const body = (events.length ? events : [JSON.parse(text)]).find((message) => 'result' in message || 'error' in message);
    assert.equal(body?.error, undefined, `${method} succeeded`);
    return body.result;
  };
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'apps-chatgpt-showcase-capture', version: '1' } });
  assert.equal(init.serverInfo.version, AI_VERSION, `the live server reports ${AI_VERSION}`);
  for (const [uri, html] of Object.entries(PANELS)) assert.equal(hash((await rpc('resources/read', { uri })).contents[0].text), hash(html), `${uri}: the local panel equals the live one`);
  console.log(`The live server reports ${AI_VERSION} and serves both panels byte for byte.`);
}

// The capture clock: 09:00 in New York on 11 December 2026.
const NOW = new Date('2026-12-11T14:00:00Z');
// Every switch the live connector has on (as src/ai-tools/release-073.test.ts lists the 27 tools).
const LIVE: AiDependencies = { occasions: true, coverage: true, yearScore: true, solarReturn: true, numerology: true, goodDays: true, personal: true, now: () => NOW };

/**
 * Invented people only: the same birth the listing's screenshots use (3 May 1990 at 08:30 in Madrid), and
 * Lucía and Mateo from the /apps/ showcase, compared as friends, as the listing's third starter asks. The sky fact is
 * "Is Mercury retrograde right now? I'm in New York." as an assistant sends it: the moment on the person's clock,
 * with the zone (an instant fixes the moment, so the server reads it in UTC).
 */
const madrid = { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' };
const CARDS: { name: string; tool: AiToolName; uri: string; args: Record<string, unknown>; heading: string; budget: { full: number; crop: number }; crop: 'hero' | 'preview' }[] = [
  { name: 'sky-fact-mercury', tool: 'check_sky_fact', uri: FEATURES_URI, args: { kind: 'retrograde', body: 'Mercury', instant: '2026-12-11T09:00:00-05:00', zone: 'America/New_York' }, heading: 'No, Mercury is moving direct', budget: { full: 160_000, crop: 90_000 }, crop: 'hero' },
  { name: 'chart-twins', tool: 'find_chart_twins', uri: OCCASIONS_URI, args: madrid, heading: 'Your chart twins', budget: { full: 160_000, crop: 110_000 }, crop: 'preview' },
  { name: 'comparison', tool: 'get_compatibility', uri: OCCASIONS_URI, args: { a: { name: 'Lucía', birthDate: '1994-05-14', time: '09:15', zone: 'Europe/Madrid', latitude: 37.3891, longitude: -5.9845, place: 'Seville, Spain' }, b: { name: 'Mateo', birthDate: '1991-08-04' }, relationship: 'friends' }, heading: 'Lucía and Mateo', budget: { full: 160_000, crop: 110_000 }, crop: 'preview' },
  { name: 'year-score', tool: 'get_year_score', uri: FEATURES_URI, args: { ...madrid, latitude: 40.4168, longitude: -3.7038 }, heading: 'Taurus year ahead', budget: { full: 160_000, crop: 110_000 }, crop: 'preview' },
];

async function deliver(page: Page, structuredContent: unknown) {
  await page.evaluate((content) => {
    const globals = { toolOutput: content, toolResponseMetadata: null, theme: 'dark' };
    (window as unknown as { openai: unknown }).openai = globals;
    window.dispatchEvent(new CustomEvent('openai:set_globals', { detail: { globals } }));
  }, structuredContent);
}

// WebP at quality 82, stepped down only as far as a byte budget needs (never below 70).
async function webp(input: Buffer, budget: number, width?: number) {
  for (let quality = 82; quality >= 70; quality -= 4) {
    const bytes = await sharp(input).resize(width ? { width, withoutEnlargement: true } : undefined).webp({ quality, effort: 6 }).toBuffer();
    if (bytes.length <= budget) return { bytes, quality };
  }
  throw new Error(`No WebP of quality 70 or more fits ${budget} bytes.`);
}

// The card's first screen: the nameplate, art, discs, kicker, title, meta line and the answer under them, with
// the run past it that the fade covers. Padded with the card's own background to 4:5.
async function crop(png: Buffer, region: { x: number; y: number; w: number; h: number }, budget: number) {
  const { width: fullWidth = 0, height: fullHeight = 0 } = await sharp(png).metadata();
  const left = Math.max(0, Math.round(region.x * 2)), top = Math.max(0, Math.round(region.y * 2));
  const width = Math.min(Math.round(region.w * 2), fullWidth - left), height = Math.min(Math.round(region.h * 2), fullHeight - top);
  const [r, g, b] = await sharp(png).extract({ left: 2, top: 2, width: 1, height: 1 }).raw().toBuffer();
  const background = { r, g, b, alpha: 1 };
  const shape = 4 / 5;
  const padX = width / height < shape ? Math.round((height * shape - width) / 2) : 0;
  const padY = width / height < shape ? 0 : Math.round((width / shape - height) / 2);
  const W = width + 2 * padX, H = height + 2 * padY, fadeHeight = Math.round(H * 0.16);
  const framed = await sharp(png).extract({ left, top, width, height }).extend({ left: padX, right: padX, top: padY, bottom: padY, background }).png().toBuffer();
  const veil = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${fadeHeight}"><defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(${r},${g},${b})" stop-opacity="0"/><stop offset="1" stop-color="rgb(${r},${g},${b})" stop-opacity="1"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#v)"/></svg>`;
  const faded = await sharp(framed).composite([{ input: Buffer.from(veil), top: H - fadeHeight, left: 0 }]).png().toBuffer();
  return webp(faded, budget, Math.min(W, 1100));
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS, headless: true });
const images: Record<string, unknown>[] = [];
const report: Record<string, unknown>[] = [];
try {
  for (const card of CARDS) {
    const answer = await executeAiTool(card.tool, card.args, LIVE, { ref: 'chatgpt' });
    assert.equal(answer.ok, true, `${card.tool} answered: ${JSON.stringify(answer).slice(0, 400)}`);
    const html = PANELS[card.uri];
    const context = await browser.newContext({ viewport: { width: 375, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
    await context.clock.setFixedTime(NOW);
    const page = await context.newPage();
    const errors: string[] = [];
    const foreign: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      // The panels' art from /assets/ and, since 0.7.5, their fonts from /fonts/, both served from public/.
      if (url.origin !== 'https://zodiacs.org' || !/^\/(assets|fonts)\//u.test(url.pathname)) { foreign.push(url.href); return route.abort(); }
      const body = await readFile(new URL(`../public${decodeURIComponent(url.pathname)}`, import.meta.url));
      const type = url.pathname.endsWith('.avif') ? 'image/avif' : url.pathname.endsWith('.svg') ? 'image/svg+xml' : url.pathname.endsWith('.woff2') ? 'font/woff2' : 'image/webp';
      await route.fulfill({ body, contentType: type });
    });
    await page.setContent(html);
    await deliver(page, answer);
    await page.locator('article.card h1').first().waitFor();
    assert.equal((await page.locator('article.card h1').first().innerText()).trim(), card.heading, `${card.name} title`);
    // Every picture on the card, and the fonts, before the shot; never more than 20 seconds.
    await page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await Promise.race([
        Promise.all([document.fonts.ready, ...[...document.images].filter((image) => image.getClientRects().length).map((image) => image.decode())]),
        new Promise((_, fail) => setTimeout(() => fail(new Error('fonts or pictures did not load in 20 s')), 20_000)),
      ]);
    });
    // Size the page to its content, as a host does from the panel's size reports.
    const height = await page.evaluate(() => {
      const root = document.documentElement, previous = root.style.height;
      root.style.height = 'max-content';
      const value = Math.ceil(root.getBoundingClientRect().height);
      root.style.height = previous;
      return value;
    });
    await page.setViewportSize({ width: 375, height });
    await page.waitForTimeout(150);
    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    assert.equal(noOverflow, true, `${card.name}: no horizontal overflow`);
    const png = await page.screenshot({ fullPage: true });
    assert.deepEqual(errors, [], `${card.name}: no browser errors`);
    assert.deepEqual(foreign, [], `${card.name}: only the panels' own art and fonts are requested`);
    // A gallery preview runs 128 CSS pixels past the answer, as the /apps/ previews do, so the page's "View full card"
    // label sits on the faded part; the hero carries no label and runs 64.
    const run = card.crop === 'hero' ? 64 : 128;
    const region = await page.evaluate((run) => {
      const box = (element: Element) => { const rect = element.getBoundingClientRect(); return { left: rect.left + scrollX, top: rect.top + scrollY, right: rect.right + scrollX, bottom: rect.bottom + scrollY }; };
      const article = box(document.querySelector('article.card')!);
      // The answer: the hero and, where the card has one, the italic line said under it.
      const hero = document.querySelector('article.card section.hero')!;
      const lead = hero.nextElementSibling?.matches('p.lead') ? hero.nextElementSibling : null;
      return { x: article.left - 6, y: 0, w: article.right - article.left + 12, h: box(lead ?? hero).bottom + run };
    }, run);
    // What the card says on its first screen, read off the page for the alt text and the copy beside it.
    const words = await page.evaluate(() => {
      const card = document.querySelector('article.card')!;
      const text = (selector: string) => [...card.querySelectorAll(selector)].map((element) => (element as HTMLElement).innerText.replace(/\s+/gu, ' ').trim()).filter(Boolean);
      return { kicker: text('.kicker'), title: text('h1'), meta: text('.meta'), verdict: text('.verdict'), summary: text('section.hero .summary'), lead: text('.lead'), nextStep: text('.next-step'), discs: card.querySelectorAll('.keepsake-discs img').length, actions: text('.actions a'), fold: text('.fold-label'), hint: text('.fold-hint'), fine: text('.fine') };
    });
    // And what its fold holds, opened after the shot.
    for (const summary of await page.locator('article.card details.fold > summary').all()) await summary.click();
    const fold = await page.locator('article.card details.fold .fold-body').evaluateAll((bodies) => bodies.map((body) => (body as HTMLElement).innerText.replace(/\n+/gu, ' | ').trim()));
    const foldLinks = await page.locator('article.card details.fold .fold-body a').evaluateAll((links) => links.map((link) => `${(link as HTMLElement).innerText.trim()} ${link.getAttribute('href')}`));
    const full = await webp(png, card.budget.full, 750);
    const cropped = await crop(png, region, card.budget.crop);
    const fullMeta = await sharp(full.bytes).metadata();
    const cropMeta = await sharp(cropped.bytes).metadata();
    const fullFile = `${card.name}.webp`, cropFile = `${card.name}-${card.crop}.webp`;
    await writeFile(`${out}/${fullFile}`, full.bytes);
    await writeFile(`${out}/${cropFile}`, cropped.bytes);
    images.push({
      name: card.name, file: fullFile, width: fullMeta.width, height: fullMeta.height, bytes: full.bytes.length, sha256: hash(full.bytes),
      resourceUri: card.uri, htmlSha256: hash(html), synthetic: true, noBrowserErrors: true, noOverflow,
      [card.crop]: { file: cropFile, width: cropMeta.width, height: cropMeta.height, bytes: cropped.bytes.length, sha256: hash(cropped.bytes) },
    });
    report.push({ name: card.name, tool: card.tool, args: card.args, quality: { full: full.quality, [card.crop]: cropped.quality }, words, fold, foldLinks });
    await context.close();
  }
} finally { await browser.close(); }
await mkdir(dirname(manifestPath), { recursive: true });
await writeFile(manifestPath, JSON.stringify({ capturedAt: new Date().toISOString(), clock: NOW.toISOString(), syntheticExamples: true, source: 'https://zodiacs.org/mcp', version: AI_VERSION, images }, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

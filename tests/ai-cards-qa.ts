/**
 * Accessibility and layout checks for every assistant card, at 760px and
 * 390px in the light and dark host themes: rendered text contrast (every
 * text element against the surface it sits on, WCAG AA), hero art that is
 * decorative with no text over it, shows the twin for the host theme (or its
 * one picture, for a piece with no daylight twin) and fades into the card on
 * every side with no frame, no sideways overflow, every link and
 * button reachable by Tab with a visible focus ring, and no motion when the
 * system asks for reduced motion. The occasion, horoscope, feature and reading
 * panels are each covered.
 * Real Chromium, synthetic host bridge; static art requests are served from
 * the checkout so the test does not depend on the live site.
 *
 * Each render also records, for the report, the card's first screen (its height
 * with every fold closed) and how long the visible hero art took to arrive after
 * the answer was delivered; and each card is rendered once more under a
 * Content-Security-Policy that allows only zodiacs.org for images and fonts, as a
 * host sandbox may, recording the fonts that failed and the console errors.
 * --strict-074 also requires a first screen of at most 760px at 760px wide (the
 * daily horoscope, whose three paragraphs stay readable at once, at most 1160px),
 * art within 800ms, every font loading with no console error under that policy,
 * each first-screen line said once (no title repeated as the verdict, no two
 * blocks alike), and each one-tap next step at least 44px tall, inside the
 * card, three at most and one to a row on a phone: the 0.7.4 card budgets.
 * Two friends or two relatives compared never read attraction or long-term
 * stability anywhere: not on the card, not in its open folds and not in the
 * text its Copy button gives (docs/positioning/sky.md).
 *
 *   npx vite-node --script tests/ai-cards-qa.ts [-- --out <report.json>] [--strict-074]
 */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { OCCASIONS_HTML } from '../integrations/generated/occasions.mjs';
import { HOROSCOPES_HTML } from '../integrations/generated/horoscopes.mjs';
import { FEATURES_HTML } from '../integrations/generated/features.mjs';
import { READINGS_HTML } from '../integrations/generated/readings.mjs';
import { executeAiTool, type AiCallContext } from '../src/ai-tools/tools';
import { loadPlaceTable } from '../src/ai-tools/features/place-table';
import type { AiToolName } from '../src/ai-tools/contracts';
import type { HoroscopeWindow } from '../src/ai-tools/horoscope/window';

const argv = process.argv.slice(2);
const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : undefined;
const previewDir = argv.includes('--preview-dir') ? argv[argv.indexOf('--preview-dir') + 1] : undefined;
const strict074 = argv.includes('--strict-074');
const NOW = new Date('2026-10-17T12:00:00Z');
const result = async (tool: AiToolName, args: Record<string, unknown>) => ({ structuredContent: await executeAiTool(tool, args, { occasions: true, now: () => NOW }), _meta: undefined as unknown });
// The feature and reading cards, with every switch they need on, as src/ai-tools/release-073.test.ts calls them, and
// the published horoscopes the month's reading is read from.
const readJson = async (path: string) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const [months, program] = await Promise.all([readJson('../src/data/horoscope-months.json'), readJson('../src/data/horoscope-program.json')]);
const ALL_ON = { occasions: true, solarReturn: true, coverage: true, personal: true, yearScore: true, numerology: true, placeTable: async () => loadPlaceTable(), now: () => NOW,
  horoscopeWindow: async () => window, horoscopeMonths: async () => months, horoscopeProgram: async () => program };
const card = async (tool: AiToolName, args: Record<string, unknown>) => {
  const answer = await executeAiTool(tool, args, ALL_ON);
  assert.ok(answer.ok, `${tool}: ${JSON.stringify(answer)}`);
  return { structuredContent: answer, _meta: undefined as unknown };
};
const window = JSON.parse(await readFile(new URL('../src/data/horoscope-window.json', import.meta.url), 'utf8')) as HoroscopeWindow;
async function horoscope(args: Record<string, unknown>) {
  const context: AiCallContext = {};
  const answer = await executeAiTool('get_horoscope', args, { now: () => new Date(`${window.generatedFor}T05:00:00Z`), horoscopeWindow: async () => window }, context);
  return { structuredContent: answer, _meta: context.horoscopePanel ? { 'zodiacs/horoscope': context.horoscopePanel } : undefined };
}
const ana = { name: 'Ana', birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 };
const CARDS: [string, string, () => Promise<{ structuredContent: unknown; _meta: unknown }>][] = [
  ['chart-comparison', OCCASIONS_HTML, () => result('get_compatibility', { a: ana, b: { name: 'Luis', birthDate: '1992-08-10', time: '21:15', zone: 'America/Mexico_City', latitude: 19.4326, longitude: -99.1332 } })],
  // Long names step the title down so the main action stays on the card's first screen.
  ['chart-comparison-long-names', OCCASIONS_HTML, () => result('get_compatibility', { a: { ...ana, name: 'Maximilien Robespierre' }, b: { name: 'Wilhelmina Featherstonehaugh', birthDate: '1992-08-10' } })],
  ['chart-comparison-famous', OCCASIONS_HTML, () => result('get_compatibility', { a: { name: 'Sam', birthDate: '1994-02-01' }, b: { famous: 'Frida Kahlo' } })],
  // 0.7.4: two friends compared lead with how they interact and one question to ask each other, with no overall score.
  ['chart-comparison-friends', OCCASIONS_HTML, () => result('get_compatibility', { a: ana, b: { name: 'Luis', birthDate: '1992-08-10', time: '21:15', zone: 'America/Mexico_City', latitude: 19.4326, longitude: -99.1332 }, relationship: 'friends' })],
  // A relative who is a famous person: how the two tend to interact, and no question, since a famous person is asked nothing.
  ['chart-comparison-family', OCCASIONS_HTML, () => result('get_compatibility', { a: ana, b: { famous: 'Frida Kahlo' }, relationship: 'family' })],
  ['chart-comparison-colleagues', OCCASIONS_HTML, () => result('get_compatibility', { a: ana, b: { birthDate: '1992-08-10' }, relationship: 'colleagues' })],
  ['wedding', OCCASIONS_HTML, () => result('get_occasion_sky', { occasion: 'wedding', date: '2027-06-12', time: '17:00', zone: 'Europe/Rome', latitude: 43.7696, longitude: 11.2558, place: 'Florence, Italy', names: 'Ana & Luis' })],
  ['wedding-best-days', OCCASIONS_HTML, () => result('get_occasion_sky', { occasion: 'wedding', searchFrom: '2027-06-01', searchTo: '2027-06-30', zone: 'Europe/Rome', latitude: 43.7696, longitude: 11.2558, place: 'Florence, Italy' })],
  ['birthday', OCCASIONS_HTML, () => result('get_birthday', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' })],
  ['birthday-cusp', OCCASIONS_HTML, () => result('get_birthday', { date: '03-20' })],
  ['chart-twins', OCCASIONS_HTML, () => result('find_chart_twins', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' })],
  ['famous-chart', OCCASIONS_HTML, () => result('get_famous_chart', { name: 'Frida Kahlo' })],
  ['milestones', OCCASIONS_HTML, () => result('get_life_milestones', { birthDate: '1997-03-15' })],
  ['sky-calendar', OCCASIONS_HTML, () => result('get_sky_calendar', {})],
  ['horoscope', HOROSCOPES_HTML, () => horoscope({ sign: 'leo', zone: 'Asia/Bangkok' })],
  ['horoscope-picker', HOROSCOPES_HTML, () => horoscope({})],
  // The feature cards: the sky fact check (the first starter prompt), retrogrades for you, the Year Ahead Score and numerology.
  ['sky-fact-mercury', FEATURES_HTML, () => card('check_sky_fact', { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' })],
  ['sky-fact-venus', FEATURES_HTML, () => card('check_sky_fact', { kind: 'retrograde', body: 'Venus', instant: '2026-12-07T14:00:00Z' })],
  ['sky-fact-full-moon', FEATURES_HTML, () => card('check_sky_fact', { kind: 'phase', phase: 'full', date: '2026-12-24', zone: 'Asia/Bangkok' })],
  ['sky-fact-sign', FEATURES_HTML, () => card('check_sky_fact', { kind: 'sign', body: 'Sun', sign: 'sagittarius', instant: '2026-12-07T14:00:00Z' })],
  ['retrogrades', FEATURES_HTML, () => card('get_retrograde_for_me', { birthDate: '1990-05-03' })],
  ['retrogrades-mercury', FEATURES_HTML, () => card('get_retrograde_for_me', { birthDate: '1990-05-03', planets: ['Mercury'] })],
  ['year-score', FEATURES_HTML, () => card('get_year_score', { birthDate: '1990-05-03' })],
  ['numerology', FEATURES_HTML, () => card('get_numerology', { birthDate: '1990-05-03' })],
  // The reading cards: a birth chart, a month's horoscope, the Chinese zodiac, an explainer and personal transits.
  ['natal', READINGS_HTML, () => card('get_natal_chart', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 })],
  ['natal-unknown', READINGS_HTML, () => card('get_natal_chart', { birthDate: '1990-05-03' })],
  ['pair', READINGS_HTML, () => card('explain_astrology', { topic: 'Are Leo and Scorpio compatible?' })],
  ['same-sign', READINGS_HTML, () => card('explain_astrology', { topic: 'Cancer and Cancer compatibility' })],
  ['solar-return', FEATURES_HTML, () => card('get_solar_return', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 })],
  ['horoscope-period', READINGS_HTML, () => card('get_horoscope_period', { sign: 'leo', period: 'month' })],
  ['chinese-zodiac', READINGS_HTML, () => card('get_chinese_zodiac', { birthDate: '1990-05-03' })],
  ['explainer', READINGS_HTML, () => card('explain_astrology', { topic: 'mercury retrograde' })],
  ['personal-transits', READINGS_HTML, () => card('get_personal_transits', { birthDate: '1990-05-03' })],
];

async function deliver(page: Page, value: { structuredContent: unknown; _meta: unknown }, theme: string) {
  await page.evaluate(([content, theme]) => {
    (window as any).openai = { toolOutput: content.structuredContent, toolResponseMetadata: content._meta, theme };
    window.dispatchEvent(new CustomEvent('openai:set_globals', { detail: { globals: { toolOutput: content.structuredContent, toolResponseMetadata: content._meta, theme } } }));
  }, [value, theme] as const);
}

/** Cards compared as friends or family: attraction and long-term stability are read for partners alone. */
const NOT_PARTNERS = ['chart-comparison-friends', 'chart-comparison-family', 'chart-comparison-colleagues'];
const PARTNERS_ONLY = /attraction|long-term stability/iu;

/** The first-screen budget at 760px wide: the daily horoscope keeps its three paragraphs readable at once (0.7.4). */
const FIRST_SCREEN = (card: string) => (card === 'horoscope' ? 1160 : 760);

async function serveArt(page: Page) {
  await page.route('https://zodiacs.org/assets/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = await readFile(new URL(`../public${pathname}`, import.meta.url));
    await route.fulfill({ body, contentType: pathname.endsWith('.avif') ? 'image/avif' : 'image/webp' });
  });
  // Since 0.7.4 the panels' fonts load from zodiacs.org first. Fonts are fetched in CORS mode, and these pages are
  // about:blank, so the route answers as vercel.json makes the site answer: with Access-Control-Allow-Origin: *.
  await page.route('https://zodiacs.org/fonts/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = await readFile(new URL(`../public${pathname}`, import.meta.url));
    await route.fulfill({ body, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } });
  });
}

/**
 * What the first screen says, each line once (0.7.4): the visible title, verdict, summary, lead, sky alert, meta lines,
 * next steps and fine print outside any closed fold, normalised. The title never repeats as the verdict, and no two
 * blocks of 20 or more characters are alike.
 */
const saidOnce = (page: Page) => page.evaluate(() => {
  const norm = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const shown = (element: Element) => !element.closest('details:not([open]) > :not(summary)') && (element as HTMLElement).offsetParent !== null;
  const blocks = [...document.querySelectorAll('h1, .verdict, .summary, .lead, .sky-alert, .meta, .next-chip, .fine')].filter(shown)
    .map((element) => ({ kind: element.matches('h1') ? 'h1' : element.matches('.verdict') ? 'verdict' : element.className, text: norm(element.textContent ?? '') }));
  const title = blocks.find((block) => block.kind === 'h1')?.text;
  const verdict = blocks.find((block) => block.kind === 'verdict')?.text;
  const long = blocks.filter((block) => block.text.length >= 20).map((block) => block.text);
  const repeated = [...new Set(long.filter((text, index) => long.indexOf(text) !== index))];
  return { titleIsVerdict: !!title && title === verdict, repeated };
});

/** The one-tap next steps: how many, the shortest, whether each sits inside the card, and how many share the first row. */
const chipLayout = (page: Page) => page.evaluate(() => {
  const chips = [...document.querySelectorAll<HTMLElement>('.next-chip')].filter((chip) => chip.offsetParent !== null);
  const boxes = chips.map((chip) => chip.getBoundingClientRect());
  const card = document.querySelector('.card')?.getBoundingClientRect();
  return {
    count: chips.length,
    minHeight: boxes.length ? Math.min(...boxes.map((box) => box.height)) : null,
    inside: !card || boxes.every((box) => box.left >= card.left - 0.5 && box.right <= card.right + 0.5),
    firstRow: boxes.filter((box) => Math.abs(box.top - (boxes[0]?.top ?? 0)) < 1).length,
  };
});

/** The lowest text contrast on the page: each element with its own text, against the nearest opaque background behind it. */
const lowestContrast = (page: Page) => page.evaluate(() => {
  const parse = (value: string) => { const m = value.match(/rgba?\(([^)]+)\)/u); if (!m) return null; const [r, g, b, a = '1'] = m[1].split(/[ ,/]+/u).filter(Boolean); return [Number(r), Number(g), Number(b), Number(a)]; };
  const lum = ([r, g, b]: number[]) => { const c = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b); };
  const background = (element: Element | null): number[] => {
    for (let node = element; node; node = node.parentElement) {
      const color = parse(getComputedStyle(node).backgroundColor);
      if (color && color[3] >= 0.99) return color;
    }
    return parse(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255, 1];
  };
  let lowest = { ratio: 99, text: '', color: '', on: '' };
  for (const element of document.querySelectorAll('body *')) {
    const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim());
    const style = getComputedStyle(element);
    if (!own || style.visibility === 'hidden' || (element as HTMLElement).offsetParent === null && style.position !== 'fixed') continue;
    const fg = parse(style.color)!, bg = background(element);
    const blended = fg[3] < 1 ? fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3])) : fg;
    const [hi, lo] = [lum(blended), lum(bg)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < lowest.ratio) lowest = { ratio: Math.round(ratio * 100) / 100, text: element.textContent!.trim().slice(0, 40), color: style.color, on: `rgb(${bg.slice(0, 3).join(', ')})` };
  }
  return lowest;
});

/** How long the visible hero art takes to arrive after the answer is delivered to a fresh page, in milliseconds. */
async function artArrival(page: Page, html: string, value: { structuredContent: unknown; _meta: unknown }, theme: string) {
  await page.setContent(html);
  const delivered = Date.now();
  await deliver(page, value, theme);
  await page.locator('h1').first().waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.art-frame img, .chart-signs img, .chat-orbits img')]
    .filter((img) => getComputedStyle(img).display !== 'none')
    .every((img) => img.complete && img.naturalWidth > 0));
  return Date.now() - delivered;
}

const browser = await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS, headless: true });
const report: Record<string, unknown>[] = [];
const cspReport: Record<string, unknown>[] = [];
try {
  // One render before any is measured, so the browser's own start-up is not counted as a card's art time.
  {
    const warm = await browser.newContext({ viewport: { width: 760, height: 900 } });
    const page = await warm.newPage();
    await serveArt(page);
    await artArrival(page, CARDS[0][1], await CARDS[0][2](), 'light').catch(() => 0);
    await warm.close();
  }
  for (const [card, html, make] of CARDS) {
    const value = await make();
    for (const width of [760, 390]) {
      for (const theme of ['light', 'dark'] as const) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce' });
        await context.clock.setFixedTime(new Date(`${window.generatedFor}T05:00:00Z`));
        const page = await context.newPage();
        await serveArt(page);
        const network: string[] = [];
        page.on('request', (request) => { if (!request.url().startsWith('data:')) network.push(request.url()); });
        await page.setContent(html);
        const delivered = Date.now();
        await deliver(page, value, theme);
        await page.locator('h1').first().waitFor();
        await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.art-frame img, .chart-signs img, .chat-orbits img')]
          .filter((img) => getComputedStyle(img).display !== 'none')
          .every((img) => img.complete && img.naturalWidth > 0));
        // How long the visible hero art took to arrive, with every art request answered at once from the checkout.
        const firstArtMs = Date.now() - delivered;
        // A busy machine can stall one reading: a time over the budget is measured once more on a fresh page, as the
        // known layout-shift flake gets exactly one rerun (AGENTS.md), and both are recorded.
        const artRetryMs = strict074 && firstArtMs > 800 ? await artArrival(await context.newPage().then(async (fresh) => { await serveArt(fresh); return fresh; }), html, value, theme) : null;
        const artMs = artRetryMs ?? firstArtMs;
        await page.evaluate(() => document.fonts.ready);
        // The card's first screen: its height as delivered, every fold closed.
        const firstScreenHeight = await page.evaluate(() => Math.ceil(Math.max(0, ...[...document.body.children].map((element) => element.getBoundingClientRect().bottom + scrollY))));
        // 0.7.4: each line said once on the first screen, and the next steps' layout.
        const said = await saidOnce(page);
        const chips = await chipLayout(page);
        // Open every disclosure so folded rows are checked too.
        await page.locator('details').evaluateAll((items) => items.forEach((item) => { (item as HTMLDetailsElement).open = true; }));
        const contrast = await lowestContrast(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth
          || [...document.querySelectorAll('.card *, .shell *')].some((element) => { const box = element.getBoundingClientRect(); return box.width > 0 && box.right > innerWidth + 0.5; }));
        // Hero art: decorative (empty alt, hidden from assistive technology, its size set), no text over it,
        // exactly one twin shown (the daylight twin in the light theme), and faded on every side with no frame.
        const art = await page.evaluate((theme) => {
          const frames = [...document.querySelectorAll('.art-frame')];
          const boxes = frames.map((frame) => frame.getBoundingClientRect());
          const textOver = [...document.querySelectorAll('body *')].filter((element) => {
            if (element.closest('.art')) return false;
            if (![...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim())) return false;
            const box = element.getBoundingClientRect();
            return boxes.some((frame) => box.left < frame.right && box.right > frame.left && box.top < frame.bottom && box.bottom > frame.top);
          }).length;
          const decorative = frames.every((frame) => frame.closest('[aria-hidden="true"]') && [...frame.querySelectorAll('img')].every((img) => img.getAttribute('alt') === '' && img.getAttribute('width')));
          // A piece with a daylight twin shows the twin for the theme; a dark-only piece (no art-twins) shows its one picture in both.
          const twin = frames.every((frame) => {
            const shown = [...frame.querySelectorAll('img')].filter((img) => getComputedStyle(img).display !== 'none');
            if (!frame.classList.contains('art-twins')) return shown.length === 1 && shown[0].classList.contains('art-dark');
            return shown.length === 1 && shown[0].classList.contains(theme === 'light' ? 'art-light' : 'art-dark');
          });
          const faded = frames.every((frame) => {
            const style = getComputedStyle(frame);
            const mask = style.maskImage || style.getPropertyValue('-webkit-mask-image');
            const plain = style.borderTopWidth === '0px' && style.boxShadow === 'none' && style.backgroundImage === 'none';
            // Since 0.7.0 a dark-only photograph alone in its frame sits whole in a rounded frame on the light theme, since a
            // dark picture cannot fade into a light card (src/ai-tools/card-kit/photo-art.css); on the dark theme it fades.
            const photo = !frame.classList.contains('art-twins') && frame.parentElement?.classList.contains('art-1')
              && [...frame.querySelectorAll('img')].some((img) => img.matches('[src*="/card-art/photo/"], [src*="/art/hero/"]'));
            if (photo && theme === 'light') return plain && !/linear-gradient/u.test(mask) && parseFloat(style.borderTopLeftRadius) > 0;
            return (mask.match(/linear-gradient/g) ?? []).length === 2 && plain && parseFloat(style.borderTopLeftRadius) === 0;
          });
          const visible = [...document.querySelectorAll<HTMLImageElement>('.art-frame img, .chart-signs img, .chat-orbits img')].filter((img) => getComputedStyle(img).display !== 'none');
          const minPixelsPerCssPixel = Math.min(...visible.map((img) => img.naturalWidth / img.getBoundingClientRect().width));
          return { frames: frames.length, textOver, decorative, twin, faded, minPixelsPerCssPixel };
        }, theme);
        // Keyboard: Tab reaches every link, button and disclosure, each with a visible focus ring.
        const focusable = await page.locator('a[href], button:not([disabled]), summary').count();
        const reached: string[] = [];
        let unringed = 0;
        for (let step = 0; step < focusable + 2; step++) {
          await page.keyboard.press('Tab');
          const focused = await page.evaluate(() => {
            const element = document.activeElement as HTMLElement | null;
            if (!element || element === document.body) return null;
            const style = getComputedStyle(element);
            return { key: `${element.tagName}:${element.textContent?.trim().slice(0, 30)}:${(element as HTMLAnchorElement).href ?? ''}`, ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 };
          });
          if (!focused) continue;
          if (!reached.includes(focused.key)) { reached.push(focused.key); if (!focused.ring) unringed++; }
        }
        // Friends or family: the whole card with every fold open, its labels, and what its Copy button gives. The clipboard
        // is the page's own stand-in, so nothing leaves the page.
        if (NOT_PARTNERS.includes(card)) {
          const words = await page.evaluate(async () => {
            const card = document.querySelector('.card')!;
            const labels = [...card.querySelectorAll('[aria-label], [title], [alt]')].map((element) => ['aria-label', 'title', 'alt'].map((name) => element.getAttribute(name) ?? '').join(' '));
            const copies: string[] = [];
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { copies.push(text); } } });
            for (const button of card.querySelectorAll<HTMLButtonElement>('button.copy')) button.click();
            await new Promise((resolve) => setTimeout(resolve, 0));
            return { text: card.textContent ?? '', labels: labels.join(' '), copies, rings: card.querySelectorAll('.ring').length };
          });
          assert.ok(words.copies.length > 0, `${card} ${width} ${theme}: the card's Copy button gives its text`);
          for (const [where, text] of [['card', words.text], ['labels', words.labels], ['copy', words.copies.join('\n')]] as const) {
            assert.doesNotMatch(text, /\b(?:undefined|NaN)\b/, `${card}: missing value in ${where}`);
            assert.doesNotMatch(text, PARTNERS_ONLY, `${card} ${width} ${theme}: attraction or long-term stability in its ${where}`);
          }
          assert.equal(words.rings, 0, `${card} ${width} ${theme}: no score ring`);
        }
        // Reduced motion: hovering the nameplate starts nothing, and nothing transitions.
        await page.locator('.nameplate').first().hover();
        const motion = await page.evaluate(() => ({
          animations: document.getAnimations().filter((animation) => animation.playState === 'running').length,
          transitions: [...document.querySelectorAll('*')].filter((element) => getComputedStyle(element).transitionDuration.split(',').some((value) => parseFloat(value) > 0)).length,
        }));
        const row = { card, width, theme, firstScreenHeight, budget: FIRST_SCREEN(card), artMs, ...(artRetryMs !== null ? { firstArtMs } : {}), saidOnce: said, chips, lowestContrast: contrast, overflow, artFrames: art.frames, artPixelsPerCssPixel: art.minPixelsPerCssPixel, textOverArt: art.textOver, focusable, reachedByTab: reached.length, focusWithoutRing: unringed, runningAnimations: motion.animations, transitions: motion.transitions, network: network.length };
        report.push(row);
        assert.ok(contrast.ratio >= 4.5, `${card} ${width} ${theme}: text contrast ${contrast.ratio}:1 for "${contrast.text}" (${contrast.color} on ${contrast.on})`);
        assert.equal(overflow, false, `${card} ${width} ${theme}: nothing runs off the side`);
        assert.equal(art.textOver, 0, `${card} ${width} ${theme}: no text over the hero art`);
        assert.ok(art.decorative, `${card} ${width} ${theme}: hero art is decorative, with its size set`);
        assert.ok(art.twin, `${card} ${width} ${theme}: hero art shows its ${theme} twin, or its one picture, and only that one`);
        assert.ok(art.faded, `${card} ${width} ${theme}: hero art fades into the card on every side with no frame, or, a dark photograph on the light theme, sits whole in its rounded frame`);
        assert.equal(await page.locator('.art-flip, .art-2').count(), 0, 'No mirrored or side-by-side paintings');
        if (card === 'natal' || card === 'natal-unknown') {
          assert.deepEqual(await page.locator('.chart-signs dt').allTextContents(), ['Sun', 'Moon', 'Rising']);
          assert.deepEqual(await page.locator('.chart-signs dd').allTextContents(), card === 'natal'
            ? ['Taurus', 'Leo', 'Gemini'] : ['Taurus', '?Leo or Virgo', '?Unknown']);
          assert.equal(await page.locator('.chart-signs img[alt=""]').count(), card === 'natal' ? 3 : 1);
        } else if (card === 'pair' || card === 'same-sign') {
          assert.equal(await page.locator('.chat-orbits[aria-hidden="true"] svg').count(), 1);
          assert.equal(await page.locator('.chat-orbits img[alt=""]').count(), card === 'pair' ? 2 : 1);
        } else if (card !== 'horoscope-picker') assert.ok(art.frames > 0, `${card} ${width} ${theme}: the card has its hero art`);
        if (card === 'chart-twins' || card.startsWith('chart-comparison')) {
          assert.equal(await page.locator('.art-frame img[src*="/photo/chart-twins-"]').evaluate(img => getComputedStyle(img).objectFit), 'contain');
        }
        if (card === 'solar-return' || card === 'birthday-cusp') {
          const key = card === 'solar-return' ? 'sun-limb' : 'birthday-candles';
          assert.equal(await page.locator('.art-frame img[src*="/art/hero/' + key + '-"]').count(), 1);
        }
        if (card !== 'horoscope-picker') assert.ok(art.minPixelsPerCssPixel >= 1.3, `${card} ${width} ${theme}: hero art has enough source pixels`);
        if (['chart-twins', 'milestones', 'sky-calendar'].includes(card)) {
          assert.ok(art.minPixelsPerCssPixel >= 2, `${card} ${width} ${theme}: the restored original supplies at least two pixels per display pixel`);
        }
        assert.equal(reached.length, focusable, `${card} ${width} ${theme}: Tab reaches all ${focusable} controls (reached ${reached.length})`);
        assert.equal(unringed, 0, `${card} ${width} ${theme}: every focused control shows a ring`);
        assert.equal(motion.animations + motion.transitions, 0, `${card} ${width} ${theme}: no motion under reduced motion`);
        assert.ok(network.every((url) => url.startsWith('https://zodiacs.org/assets/') || url.startsWith('https://zodiacs.org/fonts/')), `${card} ${width} ${theme}: only Zodiacs static art and fonts are requested`);
        if (strict074) {
          if (width === 760) assert.ok(firstScreenHeight <= FIRST_SCREEN(card), `${card} ${width} ${theme}: the first screen is ${firstScreenHeight}px with every fold closed, over the ${FIRST_SCREEN(card)}px budget`);
          if (card !== 'horoscope-picker') assert.ok(artMs <= 800, `${card} ${width} ${theme}: the hero art took ${artMs}ms after delivery, over 800ms`);
          assert.equal(said.titleIsVerdict, false, `${card} ${width} ${theme}: the title is said again as the verdict`);
          assert.deepEqual(said.repeated, [], `${card} ${width} ${theme}: a first-screen line is said twice`);
          assert.ok(chips.count <= 3, `${card} ${width} ${theme}: ${chips.count} next steps, more than three`);
          if (chips.count > 0) {
            assert.ok(chips.minHeight! >= 44, `${card} ${width} ${theme}: a next step is ${chips.minHeight}px tall, under 44px`);
            assert.ok(chips.inside, `${card} ${width} ${theme}: a next step runs outside the card`);
            if (width === 390) assert.equal(chips.firstRow, 1, `${card} ${width} ${theme}: next steps share a row on a phone`);
          }
        }
        if (previewDir && width === 760 && theme === 'light' && ['wedding', 'horoscope'].includes(card)) {
          await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
          await page.screenshot({ path: `${previewDir}/${card}-after.png`, fullPage: true });
        }
        if (card.endsWith('long-names')) {
          const lines = await page.evaluate(() => { const title = document.querySelector('h1')!; return title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight); });
          assert.ok(lines <= 2.05, `${card} ${width} ${theme}: the long names take ${lines.toFixed(1)} lines, not more than two`);
        }
        await context.close();
      }
    }
  }
  // Each card once more under a sandbox policy that allows only zodiacs.org for images and fonts: the fonts that fail and
  // the console errors are recorded, and --strict-074 requires none.
  // The sign discs are inline data: images, which the hosts draw; fonts are allowed from zodiacs.org alone.
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https://zodiacs.org data:; font-src https://zodiacs.org; style-src 'unsafe-inline'; script-src 'unsafe-inline'">`;
  for (const [card, html, make] of CARDS) {
    const context = await browser.newContext({ viewport: { width: 760, height: 900 }, colorScheme: 'dark', timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce' });
    await context.clock.setFixedTime(new Date(`${window.generatedFor}T05:00:00Z`));
    const page = await context.newPage();
    await serveArt(page);
    const errors: string[] = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text().slice(0, 160)); });
    page.on('pageerror', (error) => errors.push(error.message.slice(0, 160)));
    await page.setContent(html.replace(/<head>/iu, `<head>${policy}`));
    await deliver(page, await make(), 'dark');
    await page.locator('h1').first().waitFor();
    const fonts = await page.evaluate(async () => {
      await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 3000))]);
      const faces = [...document.fonts];
      // Load the three faces every card sets, as a card would, before checking each.
      await Promise.all(['16px "EB Garamond"', 'italic 16px "EB Garamond"', '16px "Instrument Sans"'].map((font) => document.fonts.load(font).catch(() => [])));
      return {
        faces: faces.length, failed: faces.filter((face) => face.status === 'error').map((face) => face.family.replace(/["']/gu, '')),
        display: document.fonts.check('16px "EB Garamond"'), italic: document.fonts.check('italic 16px "EB Garamond"'), sans: document.fonts.check('16px "Instrument Sans"'),
      };
    });
    const fontErrors = errors.filter((text) => /font/iu.test(text)).length;
    cspReport.push({ card, fontFaces: fonts.faces, fontsFailed: fonts.failed.length, failedFamilies: [...new Set(fonts.failed)], displayFontLoaded: fonts.display, italicFontLoaded: fonts.italic, sansFontLoaded: fonts.sans, consoleErrors: errors.length, fontConsoleErrors: fontErrors, firstError: errors[0] ?? null });
    if (strict074) {
      assert.equal(fonts.failed.length, 0, `${card}: ${fonts.failed.length} fonts fail under the sandbox policy`);
      assert.ok(fonts.display, `${card}: EB Garamond loads under the sandbox policy`);
      assert.ok(fonts.italic, `${card}: EB Garamond italic loads under the sandbox policy`);
      assert.ok(fonts.sans, `${card}: Instrument Sans loads under the sandbox policy`);
      assert.equal(errors.length, 0, `${card}: no console error under the sandbox policy (${errors[0] ?? ''})`);
    }
    await context.close();
  }
  // The cards' tilted mark (owner-chosen 2026-10-18) is still: even with motion allowed, hovering the nameplate starts nothing.
  const context = await browser.newContext({ viewport: { width: 760, height: 900 } });
  const page = await context.newPage();
  await serveArt(page);
  await page.setContent(OCCASIONS_HTML);
  await deliver(page, await CARDS[2][2](), 'light');
  await page.locator('h1').waitFor();
  await page.locator('.nameplate').hover();
  assert.equal(await page.locator('.nameplate svg.tilted-ring circle').count(), 12, 'The nameplate draws the tilted twelve-dot mark');
  assert.equal(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length), 0, 'The mark does not move on hover');
  await context.close();
} finally { await browser.close(); }
const lowest = report.reduce((min, row: any) => Math.min(min, row.lowestContrast.ratio), 99);
// The 0.7.4 budgets, as measured: the tallest first screen at 760px wide and the slowest hero art.
const wide = report.filter((row: any) => row.width === 760) as { card: string; firstScreenHeight: number; artMs: number }[];
const tallest = wide.reduce((max, row) => (row.firstScreenHeight > max.firstScreenHeight ? row : max), wide[0]);
const slowest = report.reduce((max: any, row: any) => (row.artMs > max.artMs ? row : max), report[0]) as { card: string; artMs: number };
const overBudget = [...new Set(wide.filter((row) => row.firstScreenHeight > 760).map((row) => row.card))];
const overOwnBudget = [...new Set(wide.filter((row) => row.firstScreenHeight > FIRST_SCREEN(row.card)).map((row) => row.card))];
const fontsFailing = cspReport.filter((row: any) => row.fontsFailed > 0 || !row.displayFontLoaded || !row.italicFontLoaded || !row.sansFontLoaded).map((row: any) => row.card);
const saidTwice = [...new Set(report.filter((row: any) => row.saidOnce.titleIsVerdict || row.saidOnce.repeated.length > 0).map((row: any) => row.card))];
const chipsUnder44 = [...new Set(report.filter((row: any) => row.chips.count > 0 && row.chips.minHeight < 44).map((row: any) => row.card))];
// Each card's first screen at 760px wide, the tallest of its two themes, against its own budget.
const firstScreens = Object.fromEntries(CARDS.map(([card]) => [card, { px: Math.max(...wide.filter((row) => row.card === card).map((row) => row.firstScreenHeight)), budget: FIRST_SCREEN(card) }]));
const others = Object.entries(firstScreens).filter(([card]) => card !== 'horoscope').map(([, value]) => value.px);
if (out) await writeFile(out, JSON.stringify({
  checked: report.length, cards: CARDS.length, strict074, lowestTextContrast: lowest,
  firstScreenOverBudget: overOwnBudget, firstScreenOver760: overBudget, firstScreens,
  firstScreenRange: { min: Math.min(...others), max: Math.max(...others), horoscope: firstScreens.horoscope?.px ?? null },
  tallestFirstScreen: { card: tallest.card, px: tallest.firstScreenHeight }, slowestArt: { card: slowest.card, ms: slowest.artMs },
  sandboxFontsFailing: fontsFailing, saidOnce: { failing: saidTwice }, chipsUnder44,
  rows: report, sandbox: cspReport,
}, null, 2) + '\n');
console.log(`Assistant card QA passed: ${report.length} renders, lowest text contrast ${lowest}:1, hero art on every card in its theme's twin or its one picture, faded on every side with no text over it, no overflow, every control reachable by Tab with a focus ring, no motion under reduced motion.`);
console.log(`${strict074 ? 'Held to' : 'Measured against'} the 0.7.4 budgets: ${overOwnBudget.length} of ${CARDS.length} cards over their first-screen budget at 760px wide (${overBudget.length} over 760px; tallest ${tallest.card}, ${tallest.firstScreenHeight}px), slowest hero art ${slowest.artMs}ms (${slowest.card}), fonts failing under the sandbox policy on ${fontsFailing.length} of ${CARDS.length} cards, ${saidTwice.length} cards saying a line twice.`);

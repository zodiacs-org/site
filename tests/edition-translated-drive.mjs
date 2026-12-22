/**
 * Most readers in other languages have their browser translate the daily
 * pages. The edition guard used to answer by writing the English back over
 * every EditionText: the page was translated and the horoscope was not, and
 * guard and translator went on replacing each other's text without end.
 *
 * Each page is opened and translated the way a browser does it, on a current
 * edition and on a day-old one, and must keep the translation, also after the
 * reader has been in another tab. When the day turns, the reading is dated
 * again in English, the translator takes that, and nothing on the page, in
 * whichever language, may still call it today's.
 *
 * How the browsers do it, by how it was seen in Google Chrome 159 and by the
 * public sources of WebKit and Firefox:
 *   Chrome   names the new language on <html> (class and lang), puts nested
 *            <font> elements in front of each text and takes the text out. It
 *            starts with what is near the screen; what the reader scrolls to
 *            later it translates from the wording it read at the start, unless
 *            the page has put a new text in its place.
 *   Safari   leaves no mark on <html>. It takes the texts and the elements
 *            between them out and puts them back with new texts.
 *   Firefox  names the language in <html lang>, then changes the texts
 *            themselves, in place or on their way out and in again.
 *
 *   npm run build
 *   node tests/edition-translated-drive.mjs
 */
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { datedEditionText } from '../src/lib/edition-freshness.ts';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const { date } = JSON.parse(await readFile(new URL('../src/data/daily-publication.json', import.meta.url), 'utf8'));
const noon = Date.parse(`${date}T12:00:00.000Z`);
const HALF_A_DAY = 12 * 3_600_000 + 2_000;

const visits = [
  // Read to the end before the day turns, or left half way.
  { path: '/today/', as: 'chrome' },
  { path: '/today/', as: 'chrome', halfWay: true },
  { path: '/horoscopes/', as: 'chrome' },
  { path: '/horoscopes/', as: 'chrome', halfWay: true },
  { path: '/horoscopes/leo/', as: 'chrome' },
  { path: '/horoscopes/leo/', as: 'chrome', halfWay: true },
  { path: '/es/today/', as: 'chrome', halfWay: true },
  { path: '/today/', as: 'safari' },
  { path: '/horoscopes/leo/', as: 'safari' },
  { path: '/es/horoscopes/leo/', as: 'safari' },
  { path: '/today/', as: 'firefox' },
  { path: '/horoscopes/', as: 'firefox' },
  { path: '/today/', as: 'chrome', dayOld: true },
  { path: '/horoscopes/', as: 'chrome', dayOld: true },
  { path: '/horoscopes/leo/', as: 'safari', dayOld: true },
];

/**
 * Runs in the page. Letters turned by thirteen places stand for the other
 * language: no dating rule finds a word in them, and turned once more they
 * say what was translated.
 */
function translator() {
  const DELAY = 40;
  const turn = (text) => text.replace(/[a-z]/gi, (letter) => {
    const first = letter < 'a' ? 65 : 97;
    return String.fromCharCode((letter.charCodeAt(0) - first + 13) % 26 + first);
  });
  const made = new WeakMap();
  const make = (text, node = document.createTextNode('')) => {
    node.data = turn(text);
    made.set(node, node.data);
    return node;
  };
  const own = (node) => made.get(node) === node.data;
  const wanted = (node) => node.isConnected && /[a-z]/i.test(node.data) && !own(node)
    && !node.parentElement.closest('script, style, noscript, textarea, canvas');
  const textsIn = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return [node];
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    return texts;
  };

  const ways = {
    chrome(parent, texts) {
      for (const [node, text] of texts) {
        const [outer, inner] = [document.createElement('font'), document.createElement('font')];
        outer.dir = 'auto';
        outer.style.verticalAlign = inner.style.verticalAlign = 'inherit';
        parent.insertBefore(outer, node);
        inner.append(make(text));
        outer.append(inner);
        node.remove();
      }
    },
    safari(parent, texts) {
      const children = [...parent.childNodes];
      const inline = children.every((child) => child.nodeType === Node.TEXT_NODE || child.matches('span, a, b, i, em, strong, small'));
      const taken = inline ? children : texts.map(([node]) => node);
      const next = inline ? null : taken.at(-1).nextSibling;
      const texted = new Map(texts);
      taken.forEach((child) => child.remove());
      taken.forEach((child) => parent.insertBefore(texted.has(child) ? make(texted.get(child)) : child, next));
    },
    firefox(parent, texts) {
      const texted = new Map(texts);
      if (parent.childNodes.length === 1) make(...texts[0].toReversed());
      else {
        const children = [...parent.childNodes];
        children.forEach((child) => child.remove());
        children.forEach((child) => parent.append(texted.has(child) ? make(texted.get(child), child) : child));
      }
    },
  };

  let way;
  let later = [];
  const translate = (texts) => {
    const parents = new Map();
    for (const [node, text] of texts) {
      if (!wanted(node)) continue;
      parents.set(node.parentNode, [...parents.get(node.parentNode) ?? [], [node, way === 'chrome' ? text : node.data]]);
    }
    parents.forEach((own, parent) => ways[way](parent, own));
  };

  globalThis.translator = {
    turn,
    start(as) {
      way = as;
      const root = document.documentElement;
      if (as !== 'safari') root.lang = 'xx';
      if (as === 'chrome') root.classList.add('translated-ltr');
      document.title = turn(document.title);
      document.querySelectorAll('[aria-label], [title]').forEach((element) => ['aria-label', 'title'].forEach((name) => {
        if (element.getAttribute(name)) element.setAttribute(name, turn(element.getAttribute(name)));
      }));
      const texts = textsIn(document.body).filter(wanted).map((node) => [node, node.data]);
      const near = ([node]) => {
        const { top, height } = node.parentElement.getBoundingClientRect();
        return height > 0 && top < 1.5 * innerHeight;
      };
      later = texts.filter((text) => !near(text));
      translate(texts.filter(near));
      // What the page writes from now on is translated a moment later; text it changes in place, not in Chrome.
      new MutationObserver((records) => {
        const added = records.flatMap((record) => record.type === 'characterData'
          ? way === 'chrome' ? [] : [record.target]
          : [...record.addedNodes].flatMap(textsIn));
        const fresh = [...new Set(added)].filter(wanted);
        if (fresh.length) setTimeout(() => translate(fresh.map((node) => [node, node.data])), DELAY);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    },
    /** The reader goes through the rest of the page. */
    scroll() {
      translate(later.splice(0));
    },
    /** What the page says, turned back into its own language. */
    read() {
      const say = (node) => (own(node) ? turn(node.data) : node.data);
      const spans = [...document.querySelectorAll('[data-edition-content] [data-edition-text][data-edition-current]')].map((span) => ({
        translated: textsIn(span).every((node) => own(node) || !/[a-z]/i.test(node.data)),
        text: textsIn(span).map(say).join(''),
        current: span.dataset.editionCurrent,
        dated: span.dataset.editionDated,
      }));
      const said = [...document.querySelectorAll('[data-edition-content]')].flatMap((scope) => [
        ...textsIn(scope).filter((node) => !node.parentElement.closest('script, style, noscript, [data-edition-current-only]')).map(say),
        ...[...scope.querySelectorAll('[aria-label], [title]')].flatMap((element) => ['aria-label', 'title'].flatMap((name) => {
          const value = element.getAttribute(name);
          return value ? [value, turn(value)] : [];
        })),
      ]);
      return { state: document.documentElement.dataset.editionState, spans, said, title: [document.title, turn(document.title)] };
    },
  };
}

/** Whether the page comes to stand still. A guard and a translator that undo each other never do. */
const rests = (page) => page.evaluate(() => new Promise((resolve) => {
  const start = performance.now();
  let last = start;
  const observer = new MutationObserver(() => { last = performance.now(); });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  (function look() {
    const now = performance.now();
    if (now - last < 200 && now - start < 5_000) { setTimeout(look, 40); return; }
    observer.disconnect();
    resolve(now - last >= 200);
  })();
}));

const RELATIVE = { en: /\btoday(?:[’']s)?\b/iu, es: /\bhoy\b/iu };
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

async function visit(browser, baseURL, { path, as, halfWay = false, dayOld = false }) {
  const where = `${path} translated as in ${as}${halfWay ? ', left half way' : ''}${dayOld ? ', a day old' : ''}`;
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, baseURL });
  const errors = [];
  try {
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.install({ time: dayOld ? noon + HALF_A_DAY : noon });
    await page.addInitScript(translator);
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    check(`${where}: answers 200`, response.status() === 200, String(response.status()));
    await page.waitForFunction(() => !document.querySelector('astro-island[client="idle"][ssr], astro-island[client="painted"][ssr]'));
    await rests(page);

    const relative = RELATIVE[path.startsWith('/es/') ? 'es' : 'en'];
    const form = (state) => (span) => span.text === span[state];
    const kept = (read, state) => read.state === state && read.spans.every((span) => span.translated && form(state)(span));
    const count = (read, state) => `${read.state}; ${read.spans.filter((span) => span.translated).length} of ${read.spans.length} translated, ${read.spans.filter(form(state)).length} in the ${state} wording`;
    const look = () => page.evaluate(() => globalThis.translator.read());
    const untouched = await look();
    check(`${where}: the page has text to date`, untouched.said.length > 40 && (dayOld || untouched.said.some((text) => relative.test(text))));

    await page.evaluate((name) => globalThis.translator.start(name), as);
    let still = await rests(page);
    if (!halfWay) {
      await page.evaluate(() => globalThis.translator.scroll());
      still = await rests(page) && still;
      const state = dayOld ? 'dated' : 'current';
      const first = await look();
      check(`${where}: every reading stays translated`, kept(first, state), count(first, state));
      check(`${where}: the page comes to rest`, still);
      await page.evaluate(() => {
        document.dispatchEvent(new Event('visibilitychange'));
        dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      });
      await rests(page);
      const back = await look();
      check(`${where}: and after the reader comes back to the tab`, kept(back, state) && back.title[0] === first.title[0], count(back, state));
    }

    if (!dayOld) {
      await page.clock.fastForward(HALF_A_DAY);
      still = await rests(page);
      if (halfWay) await page.evaluate(() => globalThis.translator.scroll());
      still = await rests(page) && still;
      check(`${where}: the page comes to rest after midnight`, still);
    }
    const last = await look();
    check(`${where}: past the day every reading is dated, and translated`, kept(last, 'dated'), count(last, 'dated'));
    const claims = last.said.filter((text) => relative.test(text));
    check(`${where}: past the day nothing says it is today's`, claims.length === 0, `${claims.length}: ${JSON.stringify(claims.slice(0, 3))}`);
    check(`${where}: past the day the tab title does not either`, !last.title.some((title) => relative.test(title)), JSON.stringify(last.title));
    check(`${where}: no page errors`, errors.length === 0, errors.join(' | '));
  } finally {
    await context.close();
  }
}

/** Not translated: what the page itself has changed or swapped since it opened stays when the day turns. */
async function untranslated(browser, baseURL) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, baseURL });
  try {
    const page = await context.newPage();
    await page.clock.install({ time: noon });
    await page.goto('/today/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !document.querySelector('astro-island[client="painted"][ssr]'));
    const note = page.locator('.today-sign-reading:not(.today-sign-reading--compact) .today-sign-reading__line');
    const picked = [];
    for (const sign of ['leo', 'virgo']) {
      await page.locator(`.today-sign[href="#today-sun-sign-${sign}"]`).click();
      picked.push(await note.innerText());
    }
    // The way an island takes out a line it showed while loading.
    await page.evaluate(() => {
      const box = document.createElement('div');
      box.id = 'loaded';
      box.textContent = 'Reading today’s sky';
      document.querySelector('[data-edition-content]').append(box);
    });
    await page.evaluate(() => {
      const box = document.querySelector('#loaded');
      const line = box.firstChild;
      box.insertBefore(document.createElement('p'), line).textContent = 'The Moon is in Leo.';
      line.remove();
    });
    await page.clock.fastForward(HALF_A_DAY);
    const dated = await note.innerText();
    check('/today/ not translated: the picked sign keeps its own note past midnight',
      picked[0] !== picked[1] && dated === datedEditionText(picked[1], date), JSON.stringify({ picked, dated }));
    const loaded = await page.locator('#loaded').innerHTML();
    check('/today/ not translated: what an island has loaded stays past midnight', loaded === '<p>The Moon is in Leo.</p>', loaded);
  } finally {
    await context.close();
  }
}

await withPreview({ port: 4397 }, async (baseURL) => {
  const browser = await chromium.launch({ executablePath: await findChromium(), headless: true, args: STABLE_CHROMIUM_ARGS });
  try {
    const jobs = [...visits.map((one) => () => visit(browser, baseURL, one)), () => untranslated(browser, baseURL)];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (jobs.length) await jobs.shift()();
    }));
    console.log(`Chromium ${browser.version()} · edition ${date}`);
  } finally {
    await browser.close();
  }
});

let failures = 0;
for (const result of results) {
  if (!result.ok) failures += 1;
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.detail && !result.ok ? ` · ${result.detail}` : ''}`);
}
console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

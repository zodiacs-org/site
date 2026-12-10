import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { observeFooterStyles, observeViewportRegions, viewportRegionFailures,
  observeMobileToolMenu, mobileToolMenuFailures } from './locale-capture-readiness.mjs';

// Invoked by Explorer in the existing Browser Evidence comparison job. These
// are real preview navigations; screenshots are review evidence, not baselines.

// The daily routes the drive walks, and the one more it opens from the homes.
export const DAILY_ROUTES = [['today', '/today/'], ['horoscopes', '/horoscopes/'], ['capricorn', '/horoscopes/capricorn/']];
const HOME_SIGN_ROUTE = '/horoscopes/aries/';

// What a reader must find in each language's daily edition: its address, its
// document language and its own words. WHICH languages publish a route is not
// written here. That comes from the site's own record (publishedLocales below),
// so a release or a withdrawal moves the expectation with it, and this table
// only has to know a language by the time the record publishes it
// (tests/locale-discovery-drive.test.mjs holds it to that).
// `dates` is Capricorn's, `first` is how the pages write the first of a month
// (src/lib/edition-freshness.ts) where Intl prints a bare 1, and `birthday` is
// the phone menu's row for the Birthday tool, which exists only in English.
export const EDITIONS = {
  en: { prefix: '', lang: 'en', today: 'Today', birthday: { label: 'Birthday', cue: null, title: null } },
  es: { prefix: '/es', lang: 'es', today: 'Hoy', dates: 'del 22 dic al 19 ene', intl: 'es-419',
    birthday: { label: 'Cumpleaños (en inglés)', cue: 'inglés', title: 'Contenido por ahora en inglés' } },
  pt: { prefix: '/pt', lang: 'pt-BR', today: 'Hoje', dates: 'de 22 dez a 19 jan', intl: 'pt-BR',
    first: [/(^|\D)1 de (?=\p{L})/u, '$11º de '],
    birthday: { label: 'Aniversário (em inglês)', cue: 'inglês', title: 'Conteúdo por enquanto em inglês' } },
  fr: { prefix: '/fr', lang: 'fr', today: 'Aujourd’hui', dates: 'du 22 déc. au 19 janv.', intl: 'fr-FR',
    first: [/^1 (?=\p{L})/u, '1er '],
    birthday: { label: 'Anniversaire (en anglais)', cue: 'anglais', title: 'Contenu pour l’instant en anglais' } },
  it: { prefix: '/it', lang: 'it', today: 'Oggi', dates: 'dal 22 dic al 19 gen', intl: 'it-IT',
    first: [/^1 (?=\p{L})/u, '1° '],
    birthday: { label: 'Compleanni (in inglese)', cue: 'inglese', title: 'Contenuto per ora in inglese' } },
};

/**
 * The languages the site publishes each English path in, read from its own
 * record, availableLocalesForPath (src/lib/i18n). That module is built for the
 * site's bundler, so plain Node asks it through tests/locale-record.ts.
 */
export async function publishedLocales(paths) {
  const { stdout } = await promisify(execFile)('npx',
    ['vite-node', '--script', 'tests/locale-record.ts', '--', ...paths],
    { cwd: fileURLToPath(new URL('..', import.meta.url)), timeout: 120_000 });
  const record = JSON.parse(stdout.trim().split('\n').at(-1));
  for (const path of paths) {
    assert.ok(Array.isArray(record[path]) && record[path][0] === 'en',
      `the site's record does not publish ${path} in English first: ${JSON.stringify(record[path])}`);
  }
  return record;
}

/** A published language as the drive walks it, or null when EDITIONS has no entry for it. */
const editionFor = (code) => (Object.hasOwn(EDITIONS, code) ? { code, ...EDITIONS[code] } : null);
// The Tools pages are written by hand per language (src/pages/{locale}/tools/).
// Where each one's Today card leads is the record's answer, as on the homes
// below (toolsTodayFailures). `promise` is a fragment of the line a local card
// prints and `cue` the word that marks a link as English, so either answer can
// be judged; neither is read back from the page. Russian publishes no Today,
// so it has no promise yet: should the record release one first, the check
// fails by name until this table learns the Russian words.
export const TOOLS = [
  { code: 'es', title: 'Herramientas gratis de astrología', promise: 'doce signos solares', cue: 'inglés' },
  { code: 'pt', title: 'Ferramentas gratuitas de astrologia', promise: 'doze signos solares', cue: 'inglês' },
  { code: 'fr', title: 'Outils d’astrologie gratuits', promise: 'douze signes solaires', cue: 'anglais' },
  { code: 'it', title: 'Strumenti astrologici gratuiti', promise: 'dodici segni solari', cue: 'inglese' },
  { code: 'ru', title: 'Бесплатные астроинструменты', cue: 'по-английски' },
];

/**
 * A Tools page's Today card, judged by the site's record. `rows` are the cards
 * in the page's tool grid that link to either Today, the language's own or the
 * English one, as the browser saw them; `tools` is the language's TOOLS entry;
 * `published` is the record's list for /today/. Where the record publishes the
 * language's Today, the one card must lead there, unmarked, with its promise
 * and no English cue; otherwise it must lead to the English page, marked
 * hreflang="en", with a title and visible text that name the language.
 */
export function toolsTodayFailures(rows, tools, published) {
  assert.ok(Array.isArray(published) && published[0] === 'en', `the site's record does not publish /today/ in English first: ${JSON.stringify(published)}`);
  assert.ok(typeof tools?.cue === 'string' && tools.cue.length > 0, `no English cue written for the ${tools?.code} Tools page`);
  if (rows.length !== 1) return [`expected one Today card, found ${rows.length}`];
  const [row] = rows;
  const cued = (value) => (value ?? '').includes(tools.cue);
  if (published.includes(tools.code)) {
    if (!tools.promise) return [`the record publishes Today in ${tools.code}, and this drive has no words for its card`];
    return [
      row.href === `/${tools.code}/today/` || `leads to ${row.href}, not the ${tools.code} Today the record publishes`,
      row.hreflang === null || 'the local card is marked as English',
      row.title === null || 'the local card carries a title',
      row.text.includes(tools.promise) || 'the local card does not say what its page is',
      (!cued(row.text) && !cued(row.ariaLabel)) || 'the local card carries the English cue',
    ].filter((entry) => entry !== true);
  }
  return [
    row.href === '/today/' || `leads to ${row.href}, though the record publishes no ${tools.code} Today`,
    row.hreflang === 'en' || 'the English card is not marked as English',
    cued(row.title) || 'the English card has no title naming the language',
    cued(row.text) || 'the English card has no visible English cue',
  ].filter((entry) => entry !== true);
}
// The translated homes, and the words each uses on a link to a page that
// exists only in English (src/lib/i18n/english-only.ts). Whether a home's
// forecast links need them is the record's answer, not this table's: Russian
// has no daily edition today, so its home is the one that shows the cue.
const HOMES = {
  es: { lang: 'es', text: '(por ahora en inglés)', title: 'Contenido por ahora en inglés' },
  pt: { lang: 'pt-BR', text: '(por enquanto em inglês)', title: 'Conteúdo por enquanto em inglês' },
  fr: { lang: 'fr', text: '(pour l’instant en anglais)', title: 'Contenu pour l’instant en anglais' },
  it: { lang: 'it', text: '(per ora in inglese)', title: 'Contenuto per ora in inglese' },
  ru: { lang: 'ru', text: '(пока по-английски)', title: 'Материал пока доступен по-английски' },
};
const TIMEOUT = 15_000;
const pathFor = (locale, route) => `${locale.prefix}${route}`;
const sorted = (entries) => [...entries].sort(([a], [b]) => a.localeCompare(b));

// Keep the observed DOM separate from its expectation so a wrong-language
// fallback cannot pass merely because the browser followed a valid URL.
// `published` is the record's list for this route; every address and language
// tag expected of it is written out from EDITIONS, never read back from the
// page or from the site's own link builder.
export function dailyRouteFailures(state, localeCode, route, published) {
  assert.ok(Array.isArray(published) && published.includes(localeCode),
    `the site's record does not publish ${route} in ${localeCode}`);
  const locale = editionFor(localeCode);
  assert.ok(locale, `unsupported daily locale: ${localeCode}`);
  const unread = published.filter((code) => !editionFor(code));
  const editions = published.map(editionFor).filter(Boolean);
  const expected = editions.map((entry) => [entry.lang, `https://zodiacs.org${pathFor(entry, route)}`]);
  const expectedRail = editions.map((entry) => [entry.lang, entry.code === localeCode ? null : pathFor(entry, route)]);
  return [
    unread.length === 0 || `the record publishes a language this drive has no expectations for: ${unread.join(', ')}`,
    state.path === pathFor(locale, route) || 'navigation changed the route',
    state.lang === locale.lang || 'wrong document language',
    state.canonical === `https://zodiacs.org${pathFor(locale, route)}` || 'wrong canonical',
    JSON.stringify(sorted(state.alternates)) === JSON.stringify(sorted([...expected, ['x-default', `https://zodiacs.org${route}`]])) || 'wrong reciprocal alternates',
    JSON.stringify(sorted(state.rail)) === JSON.stringify(sorted(expectedRail)) || 'language switch falls back or offers an unavailable edition',
    state.current.length === 1 && state.current[0] === locale.lang || 'wrong current language marker',
    state.width <= state.viewport + 1 || 'horizontal overflow',
  ].filter((entry) => entry !== true);
}

async function routeState(page) {
  return page.evaluate(() => ({
    path: location.pathname,
    lang: document.documentElement.lang,
    canonical: document.querySelector('link[rel="canonical"]')?.href,
    alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')]
      .map((node) => [node.getAttribute('hreflang'), node.href]),
    rail: [...document.querySelectorAll('.zfooter__locale')]
      .map((node) => [node.getAttribute('lang'), node.getAttribute('href')]),
    current: [...document.querySelectorAll('.zfooter__locale[aria-current="page"]')]
      .map((node) => node.getAttribute('lang')),
    width: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
}

export async function driveLocaleDiscovery({ browser, baseURL, check, outDir }) {
  const directory = outDir ? `${outDir}/locales` : null;
  if (directory) await mkdir(directory, { recursive: true });
  const daily = JSON.parse(await readFile(new URL('../src/data/daily.json', import.meta.url), 'utf8'));
  const published = await publishedLocales([...DAILY_ROUTES.map(([, route]) => route), HOME_SIGN_ROUTE]);
  const report = { editionDate: daily.date, published, checks: [], screenshots: [], captureDiagnostics: [] };
  const footerRequestsByPage = new WeakMap();
  const record = (name, ok, detail = '') => {
    report.checks.push({ name, ok, detail });
    check(`locale discovery: ${name}`, ok, detail);
  };
  const persist = async () => {
    if (directory) await writeFile(`${directory}/results.json`, `${JSON.stringify(report, null, 2)}\n`);
  };
  const waitForFooter = async (page, name) => {
    try {
      await page.waitForFunction(observeFooterStyles, { readyOnly: true }, { timeout: TIMEOUT });
    } catch (error) {
      const diagnostic = { name,
        footer: await page.evaluate(observeFooterStyles).catch((failure) => ({ error: failure.message })),
        requests: (footerRequestsByPage.get(page) ?? []).map((row) => ({ ...row })) };
      report.captureDiagnostics.push(diagnostic);
      console.error(`locale capture footer readiness: ${JSON.stringify(diagnostic)}`);
      throw error;
    }
    record(`${name} canonical footer CSS applied`, true);
  };
  const shot = async (target, name, options = {}) => {
    if (!directory) return;
    if (options.fullPage) {
      // Wait for the site's real deferred request and applied rules before
      // scrolling or awaiting fonts; neither DOMContentLoaded nor an earlier
      // document.fonts.ready waits for a stylesheet that has not been added.
      await waitForFooter(target, name);
      // Match the existing visual/Phase 1 capture preparation: Chromium may
      // otherwise paint the offscreen footer's intrinsic placeholder when it
      // returns to the top for a full-page raster. Only skip that paint
      // optimization; preserve the actual content, typography and geometry.
      await target.addStyleTag({ content: '.zfooter { content-visibility: visible !important; }' });
      const missing = await target.evaluate(async () => {
        const paint = () => new Promise((resolve) => requestAnimationFrame(resolve));
        for (const image of document.images) image.loading = 'eager';
        const step = Math.max(480, Math.floor(innerHeight * 0.8));
        for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
          scrollTo(0, y);
          await paint();
        }
        await Promise.race([
          Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))),
          new Promise((resolve) => setTimeout(resolve, 10_000)),
        ]);
        await document.fonts.ready;
        scrollTo(0, 0);
        await paint();
        await paint();
        return [...document.images].filter((image) => (image.currentSrc || image.src).includes('/assets/zodiac-icons/')
          && (!image.complete || image.naturalWidth === 0)).map((image) => image.currentSrc || image.src);
      });
      record(`${name} screenshot icons loaded`, missing.length === 0, missing.join(' | '));
    }
    await target.screenshot({ path: `${directory}/${name}.png`, animations: 'disabled', ...options });
    report.screenshots.push(`${name}.png`);
  };
  const todayGridShots = async (page, name) => {
    if (!directory) return;
    await waitForFooter(page, name);
    await page.waitForFunction(() => [...document.querySelectorAll('.home-today__grid img')]
      .every((image) => image.complete && image.naturalWidth > 0), undefined, { timeout: TIMEOUT });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(async () => {
      const node = document.querySelector('.home-today');
      if (!node) throw new Error('missing capture region .home-today');
      const navBottom = document.querySelector('.nav-wrap')?.getBoundingClientRect().bottom ?? 0;
      scrollTo({ top: scrollY + node.getBoundingClientRect().top - Math.max(0, navBottom) - 16, behavior: 'instant' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const state = await page.evaluate(observeViewportRegions, ['.home-today .section-head', '.home-today__grid']);
    const failures = viewportRegionFailures(state);
    record(`${name} important regions clear of navigation and viewport edges`, failures.length === 0, JSON.stringify(state));
    assert.deepEqual(failures, [], `${name}: ${failures.join('; ')}`);
    await shot(page, name);
  };

  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 1000 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', timezoneId: 'UTC' });
    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const footerRequests = [];
    footerRequestsByPage.set(page, footerRequests);
    const footerRequestRows = new WeakMap();
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin !== new URL(baseURL).origin || url.pathname !== '/assets/site-footer.css') return;
      const row = { path: url.pathname, status: null, finished: false, error: null };
      footerRequestRows.set(request, row);
      footerRequests.push(row);
    });
    page.on('response', (response) => {
      const row = footerRequestRows.get(response.request());
      if (row) row.status = response.status();
    });
    page.on('requestfinished', (request) => {
      const row = footerRequestRows.get(request);
      if (row) row.finished = true;
    });
    page.on('requestfailed', (request) => {
      const row = footerRequestRows.get(request);
      if (row) row.error = request.failure()?.errorText ?? 'request failed';
    });
    const open = async (path) => {
      footerRequests.length = 0;
      const response = await page.goto(`${baseURL}${path}`, { waitUntil: 'domcontentloaded' });
      assert.equal(response?.status(), 200, path);
      await page.locator('h1').first().waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
    };
    const follow = async (link, path) => {
      footerRequests.length = 0;
      const [response] = await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
        link.click(),
      ]);
      assert.equal(response?.status(), 200, `link to ${path}`);
      await page.waitForURL(`${baseURL}${path}`);
      await page.locator('h1').first().waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
    };
    const run = async (name, action) => {
      try {
        await action();
      } catch (error) {
        record(`${name}@${viewport.width}`, false, error.message);
      } finally {
        await persist();
      }
    };
    const mobileMenu = async (locale, width) => {
      const name = `${locale.code}-today-menu-${width}`;
      const burger = page.locator('[data-menu-toggle]');
      const guide = page.locator('[data-guide-launcher]');
      const birthday = page.locator('.mobile-menu__tool[href="/birthday/"]');
      const waitForGuide = async () => {
        await page.waitForFunction(() => {
          const node = document.querySelector('[data-guide-launcher]');
          if (!node) return false;
          const style = getComputedStyle(node);
          return style.visibility === 'visible' && style.pointerEvents !== 'none' && Number(style.opacity) === 1;
        }, null, { timeout: TIMEOUT });
      };
      const settleMenu = async () => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() => [...document.querySelectorAll('[data-mobile-menu] img, [data-guide-launcher] img')]
          .every((node) => node.complete && node.naturalWidth > 0), null, { timeout: TIMEOUT });
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      };
      const measure = async (suffix, requireBirthdayFocus = false) => {
        const state = await page.evaluate(observeMobileToolMenu);
        const failures = mobileToolMenuFailures(state, { requireBirthdayFocus });
        report.captureDiagnostics.push({ name: `${name}-${suffix}`, menu: state });
        record(`${name} ${suffix}: text, 44px targets and Guide clearance`, failures.length === 0, failures.join('; '));
        if (failures.length) console.log(`Locale menu failure geometry: ${JSON.stringify({ name: `${name}-${suffix}`, menu: state })}`);
        return state;
      };
      const tabToBirthday = async () => {
        const count = await page.locator('[data-mobile-menu] a, [data-mobile-menu] button').count();
        for (let step = 0; step < count; step += 1) {
          if (await birthday.evaluate((node) => document.activeElement === node)) break;
          await page.keyboard.press('Tab');
        }
        await settleMenu();
      };
      const closeWithEscape = async () => {
        await page.keyboard.press('Escape');
        await page.locator('[data-mobile-menu]').waitFor({ state: 'hidden' });
        record(`${name} Escape returns native focus`, await burger.evaluate((node) => document.activeElement === node)
          && await burger.getAttribute('aria-expanded') === 'false');
        await waitForGuide();
        record(`${name} closed menu restores Guide`, true);
      };

      await page.evaluate(() => scrollTo(0, 0));
      await waitForGuide();
      await burger.click();
      await settleMenu();
      const today = page.locator(`.mobile-menu__link[href="${pathFor(locale, '/today/')}"]`);
      record(`${locale.code} Today mobile discovery@${width}`, await today.isVisible() && (await today.locator(':scope > span').innerText()).trim() === locale.today
        && (await today.locator(':scope > small').innerText()).trim().length > 0);
      const initial = await measure('opened');
      const expected = locale.birthday;
      const observed = initial.rows.find((row) => row.href === '/birthday/');
      record(`${name} Birthday has one honest language cue`, observed?.text === expected.label
        && (expected.cue ? observed.ariaLabel?.split(expected.cue).length === 2 && observed.hreflang === 'en'
          : observed.hreflang === null) && observed.title === expected.title, JSON.stringify(observed));
      await shot(page, name);
      await tabToBirthday();
      await measure('native-birthday-focus', true);
      await shot(page, `${name}-birthday-focus`);
      await page.keyboard.press('Shift+Tab');
      await settleMenu();
      record(`${name} reverse native focus keeps the complete target visible`, await page.evaluate(() => {
        const menu = document.querySelector('[data-mobile-menu]');
        const focused = document.activeElement;
        const preceding = menu?.querySelector('.mobile-menu__tool[href="/birthday/"]')?.previousElementSibling;
        if (!menu || !focused || focused !== preceding || !menu.contains(focused)) return false;
        const row = focused.getBoundingClientRect();
        const navBottom = document.querySelector('[data-nav]')?.parentElement?.getBoundingClientRect().bottom ?? 0;
        return row.top >= navBottom && row.bottom <= innerHeight && row.height >= 44;
      }));
      await page.keyboard.press('Tab');
      await settleMenu();
      await measure('returned-native-birthday-focus', true);
      await closeWithEscape();

      // Exercise the same launcher after the real lazy drawer stylesheet loads.
      // No message is entered or sent; Escape closes the actual dialog.
      if (locale.code === 'en' && width === 390) {
        await guide.click();
        await page.locator('.zassistant__panel[role="dialog"]').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape');
        await page.locator('.zassistant').waitFor({ state: 'hidden' });
        await waitForGuide();
      }
      await burger.click();
      await tabToBirthday();
      await measure('reopened-native-birthday-focus', true);
      if (locale.code === 'en' && width === 390) {
        await shot(page, `${name}-loaded-guide`);
        await closeWithEscape();
        await burger.click();
        await tabToBirthday();
      }
      await follow(birthday, '/birthday/');
      record(`${name} native Birthday click reaches English destination`, await page.locator('html').getAttribute('lang') === 'en');
      await open(pathFor(locale, '/today/'));
      await waitForFooter(page, `${name} return to Today`);
    };

    try {
      // Each cycle clicks the actual language rail on the same route, through
      // every language the site's record publishes it in and back to English
      // (EN → ES → PT → FR → IT → EN while those five are published). The
      // daily-sign case uses non-English month abbreviations.
      for (const [slug, route] of DAILY_ROUTES) {
        await run(`${slug} reciprocal switch`, async () => {
          // A language the record publishes but EDITIONS cannot read fails each
          // identity check by name; the cycle still walks the ones it can.
          const cycle = published[route].map(editionFor).filter(Boolean);
          await open(route);
          for (let index = 0; index < cycle.length; index += 1) {
            const locale = cycle[index];
            const state = await routeState(page);
            const failures = dailyRouteFailures(state, locale.code, route, published[route]);
            record(`${locale.code} ${slug} identity@${viewport.width}`, failures.length === 0, failures.join('; '));
            if (locale.code !== 'en') {
              // The pages write the first of a month as an ordinal ("1º de dezembro", "1er décembre",
              // "1° dicembre": src/lib/edition-freshness.ts) where Intl gives a bare 1, so the
              // expectation follows the page's rule.
              const date = new Intl.DateTimeFormat(locale.intl, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
                .format(new Date(`${daily.date}T12:00:00Z`))
                .replace(...(locale.first ?? [/$^/u, '']));
              // The hub keeps its dateline; Today and the sign pages carry the
              // full date in the hero kicker, as the English pages do.
              const heading = await page.locator(`[data-edition-content] :is(.dateline, .tdl-hero__kicker, .hzl-hero__kicker)`).first().textContent();
              record(`${locale.code} ${slug} edition date@${viewport.width}`, heading.includes(date), heading.trim());
              if (slug !== 'today') {
                const dates = slug === 'horoscopes'
                  ? page.locator(`.hhl-card[href="${locale.prefix}/horoscopes/capricorn/"] .hhl-card__dates`)
                  : page.locator('.hzl-hero__facts');
                const text = await dates.textContent();
                record(`${locale.code} ${slug} localized sign dates@${viewport.width}`, text.includes(locale.dates), text.trim());
              }
            }
            await page.evaluate(() => scrollTo(0, 0));
            await shot(page, `${locale.code}-${slug}-${viewport.width}`, { fullPage: true });

            if (slug === 'today') {
              const footerLink = page.locator(`.zfooter__links a[href="${pathFor(locale, '/today/')}"]`);
              record(`${locale.code} Today footer is local@${viewport.width}`,
                await footerLink.count() === 1 && (await footerLink.textContent()).trim() === locale.today
                && await footerLink.getAttribute('hreflang') !== 'en');
              if (viewport.width === 390) {
                await mobileMenu(locale, 390);
                if (locale.code === 'pt') {
                  try {
                    await page.setViewportSize({ width: 320, height: 844 });
                    await mobileMenu(locale, 320);
                  } finally {
                    await page.setViewportSize(viewport);
                  }
                }
              } else {
                const nav = await page.locator('.nav__links').evaluate((node) => {
                  const bounds = node.getBoundingClientRect();
                  const children = [...node.children].map((child) => {
                    const rect = child.getBoundingClientRect();
                    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
                      fits: child.scrollWidth <= child.clientWidth + 1 };
                  });
                  return { tracks: getComputedStyle(node).gridTemplateColumns.split(' ').length, children,
                    fits: children.every((child, i) => child.fits && child.left >= bounds.left - 1 && child.right <= bounds.right + 1
                      && (i === 0 || child.left >= children[i - 1].right - 1)) };
                });
                const link = page.locator(`.nav__links a[href="${pathFor(locale, '/today/')}"]`);
                const profile = page.locator(`.nav__profile-shortcut[href="${pathFor(locale, '/profile/')}"]`);
                const profileBox = await profile.boundingBox();
                record(`${locale.code} five-track Today navigation and separate profile shortcut@1440`, nav.tracks === 5 && nav.children.length === 5 && nav.fits
                  && await link.isVisible() && (await link.textContent()).trim() === locale.today
                  && await profile.isVisible() && Boolean((await profile.getAttribute('aria-label'))?.trim())
                  && profileBox?.width >= 44 && profileBox?.height >= 44,
                JSON.stringify({ ...nav, profileBox }));
              }
            }

            const next = cycle[(index + 1) % cycle.length];
            await follow(page.locator(`.zfooter__locales a[hreflang="${next.lang}"]`), pathFor(next, route));
          }
          const failures = dailyRouteFailures(await routeState(page), 'en', route, published[route]);
          record(`${slug} completes reciprocal cycle@${viewport.width}`, failures.length === 0, failures.join('; '));
        });
      }

      for (const locale of TOOLS) {
        await run(`${locale.code} Tools`, async () => {
          await open(`/${locale.code}/tools/`);
          const headings = await page.locator('h1').allTextContents();
          const cards = await page.locator('.tool-card').count();
          record(`${locale.code} Tools heading hierarchy@${viewport.width}`, headings.length === 1 && headings[0].trim() === locale.title
            && cards > 0 && await page.locator('.tool-card > h2').count() === cards && await page.locator('.tool-card h3').count() === 0);
          // Cards to either Today, so one that leads to the wrong edition is
          // named rather than merely missed; the record decides which is right.
          const rows = await page.locator(`.tools-grid a:is([href="/today/"], [href="/${locale.code}/today/"])`)
            .evaluateAll((nodes) => nodes.map((node) => ({
              href: node.getAttribute('href'), hreflang: node.getAttribute('hreflang'), title: node.getAttribute('title'),
              ariaLabel: node.getAttribute('aria-label'), text: node.textContent })));
          const todayFailures = toolsTodayFailures(rows, locale, published['/today/']);
          record(`${locale.code} Tools Today availability@${viewport.width}`, todayFailures.length === 0,
            todayFailures.length ? `${todayFailures.join('; ')}: ${JSON.stringify(rows)}` : '');
          const state = await routeState(page);
          record(`${locale.code} Tools fits@${viewport.width}`, state.width <= state.viewport + 1);
          await shot(page, `${locale.code}-tools-${viewport.width}`, { fullPage: true });
        });
      }

      for (const [code, home] of Object.entries(HOMES)) {
        await run(`${code} homepage reading discovery`, async () => {
          await open(`/${code}/`);
          // The record decides where each forecast link must lead: the
          // locale's own edition where one is published, otherwise the
          // English one, announced as English.
          const hubLocal = published['/horoscopes/'].includes(code);
          const signLocal = published[HOME_SIGN_ROUTE].includes(code);
          const hub = hubLocal ? `/${code}/horoscopes/` : '/horoscopes/';
          const forecastState = await page.locator('.lhero__ghost').evaluate((node) => ({
            href: node.getAttribute('href'), hreflang: node.getAttribute('hreflang'),
            title: node.getAttribute('title'), text: node.textContent.trim() }));
          if (hubLocal) {
            record(`${code} hero forecast is the local edition, with no English cue@${viewport.width}`, forecastState.href === hub
              && forecastState.hreflang === null && forecastState.title === null
              && forecastState.text.length > 0 && !forecastState.text.includes(home.text), JSON.stringify(forecastState));
          } else {
            record(`${code} hero English forecast cue@${viewport.width}`, forecastState.href === hub
              && forecastState.text.includes(home.text) && forecastState.hreflang === 'en' && forecastState.title === home.title,
            JSON.stringify(forecastState));
          }
          await shot(page, `${code}-home-forecast-${viewport.width}`);
          // The sky today, by sign: twelve plain links, each to the edition
          // the locale has, the English one announced as English.
          const firstSign = page.locator('.home-today__grid a').first();
          await firstSign.scrollIntoViewIfNeeded();
          const expected = signLocal ? `/${code}${HOME_SIGN_ROUTE}` : HOME_SIGN_ROUTE;
          record(`${code} sign tile has honest destination@${viewport.width}`, await firstSign.getAttribute('href') === expected
            && (signLocal ? await firstSign.getAttribute('hreflang') === null && !(await firstSign.getAttribute('aria-label')).includes(home.title)
              : (await firstSign.getAttribute('aria-label')).includes(home.title) && await firstSign.getAttribute('hreflang') === 'en'));
          await todayGridShots(page, `${code}-home-today-by-sign-${viewport.width}`);
          await follow(firstSign, expected);
          record(`${code} sign tile opens the available edition@${viewport.width}`,
            await page.locator('html').getAttribute('lang') === (signLocal ? home.lang : 'en'));
          await open(`/${code}/`);
          await follow(page.locator('.lhero__ghost'), hub);
          record(`${code} hero opens the ${hubLocal ? 'local' : 'English'} forecast hub@${viewport.width}`,
            await page.locator('html').getAttribute('lang') === (hubLocal ? home.lang : 'en'));
        });
      }
      record(`no page errors@${viewport.width}`, errors.length === 0, errors.join(' | '));
    } finally {
      await context.close();
      await persist();
    }
  }
}

import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { LOCALE_META } from '../src/lib/i18n/core.ts';
import { editionDateLabel } from '../src/lib/edition-freshness.ts';
import { publishedLocalesForPath } from '../src/lib/locale-expansion/policy.mjs';
import { observeFooterStyles, observeViewportRegions, viewportRegionFailures,
  observeMobileToolMenu, mobileToolMenuFailures } from './locale-capture-readiness.mjs';

// Invoked by Explorer in the existing Browser Evidence comparison job. These
// are real preview navigations; screenshots are review evidence, not baselines.

// The languages each daily route is published in come from the site's own
// record, never a list kept here: the daily editions' base languages
// (DAILY_READING_ROUTE_LOCALES in src/lib/i18n/index.ts, which this plain
// Node drive cannot import) and every language the publication record
// (src/data/locale-expansion-publication.json) has released for the route.
// locale-discovery-drive.test.mjs holds the result to availableLocalesForPath,
// so a release, or a change to the base, cannot leave this drive behind.
export const DAILY_BASE_LOCALES = ['en', 'es', 'pt'];
export const DAILY_ROUTES = { today: '/today/', horoscopes: '/horoscopes/', capricorn: '/horoscopes/capricorn/' };
export const dailyLocaleCodes = (route) => [...new Set([...DAILY_BASE_LOCALES, ...publishedLocalesForPath(route)])];
const localeEntry = (code) => ({
  code, prefix: LOCALE_META[code].pathPrefix, lang: LOCALE_META[code].htmlLang, hreflang: LOCALE_META[code].hreflang,
});
const dailyLocales = (route) => dailyLocaleCodes(route).map(localeEntry);

// What each language's pages print. These are words, not availability, so
// they cannot come from the publication record: locale-discovery-drive.test.mjs
// holds every row to the site's catalogs, and fails until a language released
// for a daily route has one.
//   today          the Today label (navigation, footer and mobile menu)
//   birthday       the Birthday tool's label (the tool is the English hub)
//   english        the word for English that every English-only cue carries
//   englishOnly    the shared English-only courtesy (src/lib/i18n/english-only.ts)
//   capricornDates Capricorn's dates as the daily pages print them
//   tools          the Tools hub's heading; todayPromise, where given, is
//                  what its Today row promises
export const LOCALE_COPY = {
  en: { today: 'Today', birthday: 'Birthday' },
  es: {
    today: 'Hoy', birthday: 'Cumpleaños (en inglés)', english: 'inglés',
    englishOnly: { suffix: ' (por ahora en inglés)', aria: 'Contenido por ahora en inglés' },
    capricornDates: 'del 22 dic al 19 ene',
    tools: 'Herramientas gratis de astrología', todayPromise: 'doce signos solares',
  },
  pt: {
    today: 'Hoje', birthday: 'Aniversário (em inglês)', english: 'inglês',
    englishOnly: { suffix: ' (por enquanto em inglês)', aria: 'Conteúdo por enquanto em inglês' },
    capricornDates: 'de 22 dez a 19 jan',
    tools: 'Ferramentas gratuitas de astrologia', todayPromise: 'doze signos solares',
  },
  fr: {
    today: 'Aujourd’hui', birthday: 'Anniversaire (en anglais)', english: 'anglais',
    englishOnly: { suffix: ' (pour l’instant en anglais)', aria: 'Contenu pour l’instant en anglais' },
    capricornDates: 'du 22 déc. au 19 janv.',
    tools: 'Outils d’astrologie gratuits', todayPromise: 'douze signes solaires',
  },
  it: {
    today: 'Oggi', birthday: 'Compleanni (in inglese)', english: 'inglese',
    englishOnly: { suffix: ' (per ora in inglese)', aria: 'Contenuto per ora in inglese' },
    capricornDates: 'dal 22 dic al 19 gen',
    tools: 'Strumenti astrologici gratuiti', todayPromise: 'dodici segni solari',
  },
  ru: {
    today: 'Сегодня', english: 'по-английски',
    englishOnly: { suffix: ' (пока по-английски)', aria: 'Материал пока доступен по-английски' },
    tools: 'Бесплатные астроинструменты',
  },
};
/** The translated Tools hubs (every core-route language but English) and the translated homes this drive reads. */
export const TOOLS_LOCALES = ['es', 'pt', 'fr', 'it', 'ru'];
export const HOME_LOCALES = ['es', 'pt', 'fr', 'it'];
const copyFor = (code) => LOCALE_COPY[code]
  ?? assert.fail(`LOCALE_COPY in tests/locale-discovery-drive.mjs has no row for ${code}`);

const TIMEOUT = 15_000;
const pathFor = (locale, route) => `${locale.prefix}${route}`;
const sorted = (entries) => [...entries].sort(([a], [b]) => a.localeCompare(b));

// Keep the observed DOM separate from its expectation so a wrong-language
// fallback cannot pass merely because the browser followed a valid URL.
export function dailyRouteFailures(state, localeCode, route) {
  const locales = dailyLocales(route);
  const locale = locales.find(({ code }) => code === localeCode);
  assert.ok(locale, `${localeCode} has no published daily edition of ${route}`);
  const expected = locales.map((entry) => [entry.hreflang, `https://zodiacs.org${pathFor(entry, route)}`]);
  const expectedRail = locales.map((entry) => [entry.lang, entry.code === localeCode ? null : pathFor(entry, route)]);
  return [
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
  const report = { editionDate: daily.date, checks: [], screenshots: [], captureDiagnostics: [] };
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
      // When the launcher sits over an interactive control at the top of Today
      // (the Sun-sign picker on the English phone edition), it steps aside via
      // data-guide-avoid so the reader can tap that card. Scroll to a clear
      // reading corner and nudge up slightly so the sticky nav stays visible
      // while exercising the launcher and menu together.
      await page.waitForSelector('[data-guide-launcher]', { state: 'attached', timeout: TIMEOUT });
      if (await guide.evaluate((node) => node.hasAttribute('data-guide-avoid'))) {
        await page.evaluate(async () => {
          const node = document.querySelector('[data-guide-launcher]');
          const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
          for (let y = 260; y <= Math.min(maxY, 2600); y += 160) {
            scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 160));
            scrollTo(0, Math.max(0, y - 24));
            await new Promise((resolve) => setTimeout(resolve, 160));
            if (node && !node.hasAttribute('data-guide-avoid')) break;
          }
        });
      }
      await waitForGuide();
      await burger.click();
      await settleMenu();
      const copy = copyFor(locale.code);
      const today = page.locator(`.mobile-menu__link[href="${pathFor(locale, '/today/')}"]`);
      record(`${locale.code} Today mobile discovery@${width}`, await today.isVisible() && (await today.locator(':scope > span').innerText()).trim() === copy.today
        && (await today.locator(':scope > small').innerText()).trim().length > 0);
      const initial = await measure('opened');
      // Birthday is the English hub in every language: outside English its
      // label and its aria-label each name English once, with hreflang="en".
      const observed = initial.rows.find((row) => row.href === '/birthday/');
      record(`${name} Birthday has one honest language cue`, observed?.text === copy.birthday
        && (copy.english
          ? observed.ariaLabel?.split(copy.english).length === 2 && observed.hreflang === 'en' && observed.title === copy.englishOnly.aria
          : observed.hreflang === null && observed.title === null), JSON.stringify(observed));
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
      // Each cycle clicks the actual language rail through every published
      // edition of the route (EN → ES → PT → FR → IT → EN on 2026-12-10) and
      // back to English. The daily-sign case uses non-English month abbreviations.
      for (const [slug, route] of Object.entries(DAILY_ROUTES)) {
        await run(`${slug} reciprocal switch`, async () => {
          const locales = dailyLocales(route);
          await open(route);
          for (let index = 0; index < locales.length; index += 1) {
            const locale = locales[index];
            const copy = copyFor(locale.code);
            const state = await routeState(page);
            const failures = dailyRouteFailures(state, locale.code, route);
            record(`${locale.code} ${slug} identity@${viewport.width}`, failures.length === 0,
              failures.length ? `${failures.join('; ')} · ${JSON.stringify({ alternates: state.alternates, rail: state.rail })}` : '');
            if (locale.code !== 'en') {
              // The edition's date as the site writes it in this language
              // (src/lib/edition-freshness.ts): Intl's long date, with each
              // language's own first of the month ("1º de", "1er", "1°").
              const date = editionDateLabel(daily.date, locale.code);
              // The hub keeps its dateline; Today and the sign pages carry the
              // full date in the hero kicker, as the English pages do.
              const heading = await page.locator(`[data-edition-content] :is(.dateline, .tdl-hero__kicker, .hzl-hero__kicker)`).first().textContent();
              record(`${locale.code} ${slug} edition date@${viewport.width}`, heading.includes(date), heading.trim());
              if (slug !== 'today') {
                const dates = slug === 'horoscopes'
                  ? page.locator(`.hhl-card[href="${locale.prefix}/horoscopes/capricorn/"] .hhl-card__dates`)
                  : page.locator('.hzl-hero__facts');
                const text = await dates.textContent();
                record(`${locale.code} ${slug} localized sign dates@${viewport.width}`, text.includes(copy.capricornDates), text.trim());
              }
            }
            await page.evaluate(() => scrollTo(0, 0));
            await shot(page, `${locale.code}-${slug}-${viewport.width}`, { fullPage: true });

            if (slug === 'today') {
              const footerLink = page.locator(`.zfooter__links a[href="${pathFor(locale, '/today/')}"]`);
              record(`${locale.code} Today footer is local@${viewport.width}`,
                await footerLink.count() === 1 && (await footerLink.textContent()).trim() === copy.today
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
                  && await link.isVisible() && (await link.textContent()).trim() === copy.today
                  && await profile.isVisible() && Boolean((await profile.getAttribute('aria-label'))?.trim())
                  && profileBox?.width >= 44 && profileBox?.height >= 44,
                JSON.stringify({ ...nav, profileBox }));
              }
            }

            const next = locales[(index + 1) % locales.length];
            await follow(page.locator(`.zfooter__locales a[hreflang="${next.hreflang}"]`), pathFor(next, route));
          }
          const failures = dailyRouteFailures(await routeState(page), 'en', route);
          record(`${slug} completes reciprocal cycle@${viewport.width}`, failures.length === 0, failures.join('; '));
        });
      }

      // Each Tools hub's Today row opens Today in the hub's own language where
      // that edition is published, plainly; elsewhere the English page,
      // announced as English.
      for (const code of TOOLS_LOCALES) {
        await run(`${code} Tools`, async () => {
          const copy = copyFor(code);
          await open(`/${code}/tools/`);
          const headings = await page.locator('h1').allTextContents();
          const cards = await page.locator('.tool-card').count();
          record(`${code} Tools heading hierarchy@${viewport.width}`, headings.length === 1 && headings[0].trim() === copy.tools
            && cards > 0 && await page.locator('.tool-card > h2').count() === cards && await page.locator('.tool-card h3').count() === 0);
          const local = dailyLocaleCodes('/today/').includes(code);
          const todayPath = local ? `/${code}/today/` : '/today/';
          const rows = await page.locator('.tools-grid a').evaluateAll((nodes) => nodes
            .filter((node) => /\/today\/$/u.test(node.getAttribute('href') ?? ''))
            .map((node) => ({ href: node.getAttribute('href'), text: node.textContent.replace(/\s+/gu, ' ').trim(),
              hreflang: node.getAttribute('hreflang'), title: node.getAttribute('title') })));
          const today = rows.find((row) => row.href === todayPath);
          record(`${code} Tools Today availability@${viewport.width}`, Boolean(today) && (local
            ? today.hreflang === null && !today.text.includes(copy.english) && (!copy.todayPromise || today.text.includes(copy.todayPromise))
            : today.text.includes(copy.english) && today.hreflang === 'en' && Boolean(today.title)),
          JSON.stringify({ expected: todayPath, rows }));
          const state = await routeState(page);
          record(`${code} Tools fits@${viewport.width}`, state.width <= state.viewport + 1);
          await shot(page, `${code}-tools-${viewport.width}`, { fullPage: true });
        });
      }

      // The translated homes: the hero's forecast link and the sky today by
      // sign each open the edition the language has, plainly, or the English
      // one, announced as English.
      for (const code of HOME_LOCALES) {
        await run(`${code} homepage reading discovery`, async () => {
          const copy = copyFor(code);
          const edition = (route) => (dailyLocaleCodes(route).includes(code) ? `/${code}${route}` : route);
          const languageOf = (path) => (path.startsWith(`/${code}/`) ? LOCALE_META[code].htmlLang : 'en');
          await open(`/${code}/`);
          const hub = edition('/horoscopes/');
          const englishHub = languageOf(hub) === 'en';
          const heroes = await page.locator('.lhero__ghost').evaluateAll((nodes) => nodes.map((node) => ({
            href: node.getAttribute('href'), text: node.textContent.replace(/\s+/gu, ' ').trim(),
            hreflang: node.getAttribute('hreflang'), title: node.getAttribute('title') })));
          const hero = heroes.find((row) => row.href === hub);
          record(englishHub ? `${code} hero English forecast cue@${viewport.width}` : `${code} hero forecast link is local@${viewport.width}`,
            Boolean(hero) && (englishHub
              ? hero.text.includes(copy.englishOnly.suffix.trim()) && hero.hreflang === 'en' && hero.title === copy.englishOnly.aria
              : hero.hreflang === null && hero.title === null && !hero.text.includes(copy.english)),
            JSON.stringify({ expected: hub, heroes }));
          await shot(page, `${code}-home-forecast-${viewport.width}`);
          // The sky today, by sign: twelve plain links, each to the edition
          // the locale has, the English one announced as English.
          const firstSign = page.locator('.home-today__grid a').first();
          await firstSign.scrollIntoViewIfNeeded();
          const expected = edition('/horoscopes/aries/');
          const englishSign = languageOf(expected) === 'en';
          record(`${code} sign tile has honest destination@${viewport.width}`, await firstSign.getAttribute('href') === expected
            && (englishSign ? (await firstSign.getAttribute('aria-label')).includes(copy.englishOnly.aria) && await firstSign.getAttribute('hreflang') === 'en'
              : await firstSign.getAttribute('hreflang') === null));
          await todayGridShots(page, `${code}-home-today-by-sign-${viewport.width}`);
          await follow(firstSign, expected);
          record(`${code} sign tile opens the available edition@${viewport.width}`,
            await page.locator('html').getAttribute('lang') === languageOf(expected));
          await open(`/${code}/`);
          await follow(page.locator(`.lhero__ghost[href="${hub}"]`), hub);
          record(englishHub ? `${code} hero opens the English forecast hub@${viewport.width}` : `${code} hero opens the ${code} forecast hub@${viewport.width}`,
            await page.locator('html').getAttribute('lang') === languageOf(hub));
        });
      }
      record(`no page errors@${viewport.width}`, errors.length === 0, errors.join(' | '));
    } finally {
      await context.close();
      await persist();
    }
  }
}

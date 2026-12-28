/**
 * Homepage chart-preview drive against the production build.
 *
 *   npm run build
 *   node tests/home-demo-drive.mjs
 */
import { chromium } from 'playwright-core';
import { setTimeout as wait } from 'node:timers/promises';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const EXPECTED_HUES = [
  '--sign-leo',
  '--sign-cancer',
  '--sign-gemini',
  '--sign-taurus',
  '--sign-aries',
  '--sign-sagittarius',
  '--sign-capricorn',
  '--sign-aquarius',
  '--sign-pisces',
  '--sign-scorpio',
];
const EXPECTED_SIGNS = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
];
const TAURUS_COPY = 'Steady hands, good taste, and a long memory for comfort. Her Moon uses this style in this chart.';

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

async function settledBox(locator) {
  let previous = await locator.boundingBox();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await wait(100);
    const current = await locator.boundingBox();
    if (previous && current
      && Math.abs(current.x - previous.x) < 0.25
      && Math.abs(current.y - previous.y) < 0.25) return current;
    previous = current;
  }
  return previous;
}

/**
 * Her chart in plain words is what the frame opens on, to play with before
 * any form (src/home/plain-chart.ts): fetched as the section comes near, in a
 * box that has its size already. A symbol opens its card, and closing that
 * leaves the page as it was. Then the full wheel, one tap away.
 */
async function playInPlainWords(page, width) {
  const place = page.locator('[data-demo-plain]');
  const frame = page.locator('.demo__wheel');
  const before = await frame.evaluate((element) => element.getBoundingClientRect().height);
  check(`${width}px: the first screen does not fetch the chart to play with`, await place.locator('.cw').count() === 0);
  // At once: the site glides, and a symbol tapped while it still does makes the driver scroll the page again itself.
  await place.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await place.locator('.cw-symbol').first().waitFor();
  await wait(400);
  if (process.env.OUT_DIR) await page.screenshot({ path: `${process.env.OUT_DIR}/home-plain-${width}.png` });
  const at = await place.evaluate((element) => {
    const [box, wheel] = [element, element.querySelector('.cw-plate')].map((node) => node.getBoundingClientRect());
    return { square: Math.abs(box.width - box.height) < 1, wheel: wheel.width / box.width, symbols: element.querySelectorAll('.cw-symbol').length,
      words: element.querySelector('.cw').dataset.mode, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  check(`${width}px: the frame opens on her whole chart in plain words, and nothing moves as it comes`,
    at.square && at.wheel > 0.9 && at.wheel <= 1.01 && at.symbols === 11 && at.words === 'simple' && at.overflow <= 0
      && Math.abs(await frame.evaluate((element) => element.getBoundingClientRect().height) - before) < 0.5, JSON.stringify(at));
  check(`${width}px: only one of the two wheels shows`, await page.locator('.demo__wheel-stage').isHidden() && await page.locator('.demo__explore').isHidden());
  const scroll = await page.evaluate(() => scrollY);
  await place.locator('.cw-symbol').nth(1).click();
  const reader = page.locator('dialog[data-chart-words][open]');
  await reader.waitFor();
  await page.waitForFunction(() => {
    const cards = [...document.querySelectorAll('[data-chart-words] .cw-round')];
    return cards.filter((card) => !card.inert).length === 1 && !cards[1].inert;
  });
  check(`${width}px: a symbol opens its own card`, (await reader.locator('.cw-round:not([inert])').getAttribute('aria-label')).includes('Card 2 of 11'));
  await wait(1_000);
  if (process.env.OUT_DIR) await page.screenshot({ path: `${process.env.OUT_DIR}/home-plain-card-${width}.png` });
  await reader.locator('.cw-round:not([inert]) [data-chart-words-turn]').click();
  await reader.locator('.cw-round:not([inert]) .cw-answer').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('[data-chart-words] .cw')?.dataset.view === 'whole');
  check(`${width}px: the whole chart says what has been read`, await page.locator('#chart-words-title').textContent() === 'The chart so far');
  await page.keyboard.press('Escape');
  await reader.waitFor({ state: 'hidden' });
  const lit = await place.locator('.cw.is-in-page .cw-tint.is-on').count();
  const moved = await page.evaluate(() => scrollY) - scroll;
  check(`${width}px: closing it leaves the page where it was, with what was read still lit`, lit === 1 && Math.abs(moved) < 2, `lit ${lit}, moved ${moved}px`);
  await pickSomebodyElse(page, width);
  await page.locator('[data-demo-view=wheel]').click();
  check(`${width}px: the full wheel is one tap away`, await page.locator('.demo__wheel-stage').isVisible() && await place.isHidden()
    && await page.locator('[data-demo-view=wheel]').getAttribute('aria-pressed') === 'true');
}

/**
 * The row of names over the chart (src/lib/famous-charts.ts): each brings up
 * that person's chart in the same frame, says what a birth date alone leaves
 * open, and going back to Frida Kahlo finds hers as it was left.
 */
async function pickSomebodyElse(page, width) {
  const names = page.locator('[data-demo-person]');
  const place = page.locator('[data-demo-plain]');
  const pick = async (slug) => {
    await page.locator(`[data-demo-person=${slug}]`).click();
    await page.waitForFunction((name) => document.querySelector('[data-demo-plain]').getAttribute('aria-label').startsWith(name),
      await page.locator(`[data-demo-person=${slug}]`).getAttribute('aria-label'));
  };
  const at = () => page.evaluate(() => {
    const top = document.querySelector('.demo__wheel').getBoundingClientRect().top;
    const box = document.querySelector('[data-demo-plain]').getBoundingClientRect();
    return [document.querySelector('.demo__wheel').offsetHeight, Math.round(box.top - top), Math.round(box.width),
      document.documentElement.scrollWidth - innerWidth].join('/');
  });
  const sizes = await names.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));
  check(`${width}px: eight names stand over the chart, each a full-size control, and Frida Kahlo is picked`,
    sizes.length === 8 && sizes.every((height) => height >= 44)
      && await names.first().getAttribute('aria-pressed') === 'true' && await page.locator('.demo__sample-badge').isHidden(), sizes.join(', '));
  const before = await at();
  const seen = [];
  for (const slug of await names.evaluateAll((buttons) => buttons.map((button) => button.dataset.demoPerson))) {
    await pick(slug);
    const [name, who, symbols, frame] = await Promise.all([page.locator(`[data-demo-person=${slug}]`).getAttribute('aria-label'),
      page.locator('.demo__who').textContent(), place.locator('.cw-symbol').count(), at()]);
    seen.push({ slug, who: who.startsWith(`${name}. `) && /, \d{4} to \d{4}$/u.test(who), symbols, frame });
  }
  check(`${width}px: every name brings up that person's chart, and the frame keeps its size`,
    seen.every(({ who, symbols, frame }) => who && symbols >= 8 && frame === before), `${before} · ${JSON.stringify(seen)}`);

  await pick('bruce-lee');
  if (process.env.OUT_DIR) { await wait(400); await page.screenshot({ path: `${process.env.OUT_DIR}/home-famous-${width}.png` }); }
  const rows = page.locator('[data-demo-jump]');
  check(`${width}px: Bruce Lee's rows name his Sun and Moon and leave the rising sign open`,
    JSON.stringify(await rows.locator('strong').allTextContents()) === JSON.stringify(['Sun in Sagittarius', 'Moon in Scorpio', 'Rising sign left open'])
      && (await page.locator('.demo__receipt').textContent()).includes('birth time not in our sources'));
  check(`${width}px: his full wheel is on his own page`,
    await page.locator('.demo__views').isHidden() && await page.locator('.demo__full-chart').getAttribute('href') === '/people/bruce-lee/');
  await rows.nth(2).click();
  check(`${width}px: a row says why it is open`, await rows.nth(2).getAttribute('aria-pressed') === 'true'
    && (await page.locator('[data-demo-caption]').textContent()).startsWith('The rising sign changes about every two hours'));
  await place.locator('.cw-symbol').first().click();
  const reader = page.locator('dialog[data-chart-words][open]');
  await reader.waitFor();
  check(`${width}px: a symbol on his wheel opens his cards`, await reader.locator('.cw-round').count() === 10);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('dialog[data-chart-words][open] .cw')?.dataset.view === 'whole');
  await page.keyboard.press('Escape');
  await reader.waitFor({ state: 'hidden' });

  await pick('freddie-mercury');
  check(`${width}px: a Moon that changed signs that day is left open and off the wheel`,
    (await rows.nth(1).textContent()).includes('Moon in Sagittarius or Capricorn') && await place.locator('.cw-symbol').count() === 9
      && await place.locator('.cw-symbol[aria-label^="Moon"]').count() === 0);

  await pick('frida-kahlo');
  check(`${width}px: back to Frida Kahlo finds her chart, her words and what was read`,
    await place.locator('.cw-symbol').count() === 11 && await place.locator('.cw-tint.is-on').count() === 1
      && await page.locator('.demo__views').isVisible() && await page.locator('.demo__full-chart').isHidden()
      && (await page.locator('[data-demo-caption]').textContent()).startsWith('Her Sun ')
      && (await page.locator('.demo__receipt').textContent()).startsWith('July 6, 1907 · 8:30 AM'));
}

async function documentTop(locator) {
  return locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
}

async function settleGuideShell(page) {
  // This drive owns chart hit-testing, not the one-time proactive welcome.
  // Seed the existing preference before navigation, then wait for the
  // intentionally post-load launcher so its fixed compositing layer cannot
  // arrive in the middle of an elementFromPoint assertion.
}

await withPreview({ port: 4394 }, async (baseURL) => {
  const browser = await chromium.launch({
    executablePath: await findChromium(),
    args: STABLE_CHROMIUM_ARGS,
  });

  try {
    for (const width of [1440, 375]) {
      const page = await browser.newPage({
        viewport: { width, height: 1000 },
      });
      await settleGuideShell(page);
      await page.goto(`${baseURL}/`, { waitUntil: 'networkidle' });
      await page.locator('.zguide-launcher').waitFor({ state: 'visible', timeout: 5_000 });
      const demo = page.locator('[data-demo-preview]');
      const stage = page.locator('.demo__wheel-stage');
      await playInPlainWords(page, width);
      await stage.evaluate((element) => element.scrollIntoView({ block: 'center' }));
      const reveal = page.locator('.reveal.is-in', { has: demo });
      await reveal.waitFor({ state: 'visible' });
      // Do not mistake the intentional 12px entrance transition for chart
      // reflow when the first preview control is selected.
      await wait(300);
      await settledBox(stage);

      check(
        `${width}px: the zero-input daily signs come first, then the preview`,
        await page.locator('#chart-preview').evaluate((section) => {
          const daily = document.querySelector('#today-by-sign');
          return Boolean(daily) && Boolean(section.compareDocumentPosition(daily) & Node.DOCUMENT_POSITION_PRECEDING);
        }),
      );
      check(
        `${width}px: Sun is the useful default instead of an empty chart`,
        await demo.getAttribute('data-active-id') === 'body:Sun'
          && await demo.getAttribute('data-active-layer') === 'planets'
          && await page.locator('[data-demo-highlight][data-active="true"]').count() === 1,
      );

      const jumps = page.locator('[data-demo-jump]');
      check(`${width}px: three explicit preview starting points render`, await jumps.count() === 3);
      check(
        `${width}px: the starting points are her Sun, Moon and rising`,
        JSON.stringify(await jumps.evaluateAll((buttons) => buttons.map((button) => button.dataset.demoJump)))
          === JSON.stringify(['body:Sun', 'body:Moon', 'house:1']),
      );
      const jumpHeights = await jumps.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));
      check(
        `${width}px: preview controls meet the 44px touch floor`,
        jumpHeights.every((height) => height >= 44),
        jumpHeights.map((height) => height.toFixed(1)).join(', '),
      );

      const chartFrame = page.locator('.demo__wheel');
      const initialChartTop = await documentTop(chartFrame);
      const houseJump = page.locator('[data-demo-jump^="house:"]');
      await houseJump.click();
      await wait(70);
      const houseChartTop = await documentTop(chartFrame);
      check(
        `${width}px: house preview illuminates a wedge and updates the live explanation`,
        await demo.getAttribute('data-active-layer') === 'houses'
          && await page.locator('[data-demo-highlight-kind="house"][data-active="true"]').count() === 1
          && await page.locator('[data-demo-kind-output]').textContent() === 'Life area',
      );

      // Connections are reached from the full-size selector under the wheel.
      const aspectId = await page.locator('[data-demo-layer="aspects"]').first().getAttribute('data-demo-id');
      const aspectUrl = page.url();
      await page.getByLabel('Explore the chart', { exact: true }).selectOption(aspectId);
      await wait(70);
      const aspectChartTop = await documentTop(chartFrame);
      check(
        `${width}px: aspect preview traces one connection with two endpoints`,
        await demo.getAttribute('data-active-layer') === 'aspects'
          && await page.locator('[data-demo-highlight-kind="aspect"][data-active="true"] .demo__focus-node').count() === 2
          && await page.locator('[data-demo-kind-output]').textContent() === 'Connection',
      );
      check(`${width}px: preview exploration does not mutate the page URL`, page.url() === aspectUrl);
      check(
        `${width}px: chart frame stays pinned across preview states`,
        Math.max(
          Math.abs(houseChartTop - initialChartTop),
          Math.abs(aspectChartTop - initialChartTop),
        ) < 0.75,
        [initialChartTop, houseChartTop, aspectChartTop].map((top) => top.toFixed(2)).join(', '),
      );

      const signTargets = page.locator('[data-demo-sign]');
      const signSlugs = await signTargets.evaluateAll((buttons) => buttons.map((button) => button.dataset.demoSign));
      check(
        `${width}px: all twelve canonical sign targets render in zodiac order`,
        JSON.stringify(signSlugs) === JSON.stringify(EXPECTED_SIGNS),
        signSlugs.join(', '),
      );
      const signImages = page.locator('.demo__wheel-stage .wheel image');
      check(`${width}px: sign targets map one-to-one to the pastel discs`, await signImages.count() === 12);
      for (let index = 0; index < EXPECTED_SIGNS.length; index += 1) {
        const slug = EXPECTED_SIGNS[index];
        const target = signTargets.nth(index);
        const disc = signImages.nth(index);
        // The mobile guide can scroll the wheel away while exercising its jumps.
        // Hit testing must inspect the target inside the viewport.
        await target.scrollIntoViewIfNeeded();
        const [targetBox, discBox] = await Promise.all([
          settledBox(target),
          settledBox(disc),
        ]);
        const centerDelta = targetBox && discBox
          ? Math.hypot(
              targetBox.x + targetBox.width / 2 - discBox.x - discBox.width / 2,
              targetBox.y + targetBox.height / 2 - discBox.y - discBox.height / 2,
            )
          : Number.POSITIVE_INFINITY;
        check(
          `${width}px: ${slug} has a 44px target centered on its pastel disc`,
          Boolean(targetBox)
            && Math.abs(targetBox.width - 44) < 0.25
            && Math.abs(targetBox.height - 44) < 0.25
            && centerDelta < 0.75,
          `${targetBox?.width.toFixed(2) ?? 'none'}×${targetBox?.height.toFixed(2) ?? 'none'}; Δ${centerDelta.toFixed(3)}px`,
        );
        const centerOwner = await target.evaluate((button) => {
          const box = button.getBoundingClientRect();
          const owner = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return {
            owns: owner === button,
            id: owner?.getAttribute('data-demo-id') ?? '',
          };
        });
        check(
          `${width}px: ${slug} owns its pointer center`,
          centerOwner.owns,
          centerOwner.id,
        );
      }

      const taurus = page.locator('[data-demo-id="sign:taurus"]');
      const signUrl = page.url();
      await taurus.click();
      await wait(260);
      const signLayerOpacity = await Promise.all([
        page.locator('.demo__wheel-stage .wheel__body').first().evaluate((node) => getComputedStyle(node).opacity),
        page.locator('.demo__wheel-stage .wheel__house').first().evaluate((node) => getComputedStyle(node).opacity),
        page.locator('.demo__wheel-stage .wheel__aspect').first().evaluate((node) => getComputedStyle(node).opacity),
      ]);
      check(
        `${width}px: Taurus pointer selection illuminates its arc and explains the fixture placement`,
        await demo.getAttribute('data-active-layer') === 'signs'
          && await demo.getAttribute('data-active-id') === 'sign:taurus'
          && await taurus.getAttribute('aria-pressed') === 'true'
          && await page.locator('[data-demo-highlight-kind="sign"][data-active="true"]').getAttribute('data-demo-highlight') === 'sign:taurus'
          && await page.locator('[data-demo-kind-output]').textContent() === 'Sign'
          && await page.locator('[data-demo-title-output]').textContent() === 'Taurus'
          && await page.locator('[data-demo-caption]').textContent() === TAURUS_COPY
          && signLayerOpacity.every((opacity) => Number(opacity) <= 0.16),
        signLayerOpacity.join(', '),
      );
      check(`${width}px: sign exploration does not mutate the page URL`, page.url() === signUrl);

      await jumps.first().click();
      await taurus.focus();
      await taurus.press('Enter');
      check(
        `${width}px: Taurus is operable from the keyboard with an immediate update`,
        await page.evaluate(() => document.activeElement?.getAttribute('data-demo-id')) === 'sign:taurus'
          && await demo.getAttribute('data-demo-motion') === 'instant'
          && await demo.getAttribute('data-active-id') === 'sign:taurus'
          && await taurus.getAttribute('aria-pressed') === 'true'
          && await page.locator('[data-demo-caption]').textContent() === TAURUS_COPY,
      );

      await jumps.first().focus();
      await jumps.first().press('Enter');
      const keyboardTransitions = await Promise.all([
        jumps.first().evaluate((node) => getComputedStyle(node).transitionDuration),
        page.locator('.demo__wheel-stage .wheel__body').first().evaluate((node) => getComputedStyle(node).transitionDuration),
        page.locator('[data-demo-highlight="body:Sun"]').evaluate((node) => getComputedStyle(node).transitionDuration),
      ]);
      check(
        `${width}px: keyboard selection is immediate`,
        await demo.getAttribute('data-demo-motion') === 'instant'
          && await demo.getAttribute('data-active-id') === 'body:Sun'
          && keyboardTransitions.every((duration) => duration === '0s'),
        keyboardTransitions.join(', '),
      );

      await stage.evaluate((element) => element.scrollIntoView({ block: 'center' }));
      await settledBox(stage);

      const targets = page.locator('[data-demo-body]');
      const count = await targets.count();
      check(`${width}px: all planet targets render`, count === 11, String(count));

      for (let index = 0; index < count; index += 1) {
        const target = targets.nth(index);
        const body = await target.getAttribute('data-demo-body');
        const copy = await target.getAttribute('data-demo-copy');
        const marker = page.locator(`[data-preview-body="${body}"] circle`).first();

        await settledBox(target);
        const [targetBox, markerBox] = await Promise.all([
          target.boundingBox(),
          marker.boundingBox(),
        ]);
        const centerDelta = targetBox && markerBox
          ? Math.hypot(
              targetBox.x + targetBox.width / 2 - markerBox.x - markerBox.width / 2,
              targetBox.y + targetBox.height / 2 - markerBox.y - markerBox.height / 2,
            )
          : Number.POSITIVE_INFINITY;
        check(
          `${width}px: ${body} target follows its fanned marker`,
          centerDelta < 0.75,
          `${centerDelta.toFixed(3)}px`,
        );

        const centerOwner = await target.evaluate((button) => {
          const box = button.getBoundingClientRect();
          const owner = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return {
            owns: owner === button,
            tag: owner?.tagName ?? '',
            className: typeof owner?.className === 'string' ? owner.className : owner?.getAttribute('class') ?? '',
            demoId: owner?.getAttribute('data-demo-id') ?? '',
          };
        });
        check(
          `${width}px: ${body} owns its pointer center`,
          centerOwner.owns,
          `${centerOwner.tag}.${centerOwner.className} ${centerOwner.demoId}`,
        );

        await target.click();
        const caption = await page.locator('[data-demo-caption]').textContent();
        const pressed = await target.getAttribute('data-selected');
        if (index === 0) {
          check(
            `${width}px: pointer selection uses the explanatory arrival cue`,
            await demo.getAttribute('data-demo-motion') === 'animated',
          );
        }
        check(
          `${width}px: ${body} click selects its own caption`,
          pressed === 'true' && caption === copy && caption?.startsWith(`Her ${body} `),
          `${pressed} · ${caption ?? ''}`,
        );
      }

      const selector = page.getByLabel('Explore the chart', { exact: true });
      const selectorBox = await selector.boundingBox();
      check(`${width}px: every wheel mark has a full-size equivalent control`,
        Boolean(selectorBox) && selectorBox.height >= 44
          && await selector.locator('option').count() === await page.locator('[data-demo-target]').count());
      for (const id of await page.locator('[data-demo-target]').evaluateAll((marks) => marks.map((mark) => mark.dataset.demoId))) {
        await selector.selectOption(id);
        check(`${width}px: selector can explain ${id}`,
          await demo.getAttribute('data-active-id') === id
            && await page.locator('[data-demo-caption]').textContent() === await page.locator(`[data-demo-id="${id}"]`).getAttribute('data-demo-copy'));
      }
      await selector.focus();
      await selector.press('Home');
      await selector.press('ArrowDown');
      await selector.press('Enter');
      check(`${width}px: native selector supports keyboard selection`,
        await selector.evaluate((node) => node.value) === await demo.getAttribute('data-active-id')
          && await demo.getAttribute('data-demo-motion') === 'instant');

      const allTargets = page.locator('[data-demo-copy]');
      const secondPerson = await allTargets.evaluateAll((buttons) => buttons
        .map((button) => button.getAttribute('data-demo-copy') ?? '')
        .filter((copy) => /\b(?:you|your)\b/i.test(copy)));
      check(`${width}px: Frida captions stay third-person`, secondPerson.length === 0, secondPerson.join(' | '));
      const calloutSecondPerson = await page.locator('.demo__jump-copy').evaluateAll((paragraphs) => paragraphs
        .map((paragraph) => paragraph.textContent ?? '')
        .filter((copy) => /\b(?:you|your)\b/i.test(copy)));
      check(
        `${width}px: Frida big-three preview stays third-person`,
        calloutSecondPerson.length === 0 && await page.locator('.demo__jump-copy').count() === 3,
        calloutSecondPerson.join(' | '),
      );
      const malformed = await allTargets.evaluateAll((buttons) => buttons
        .map((button) => button.getAttribute('data-demo-copy') ?? '')
        .filter((copy) => /\bshe (?:arrive|point|seat|remember)\b/i.test(copy)));
      check(`${width}px: third-person verbs agree`, malformed.length === 0, malformed.join(' | '));
      check(
        `${width}px: visitor conversion link stays second-person`,
        await page.locator('.demo__cta').textContent() === 'See my birth chart',
      );
      check(
        `${width}px: the preview link has a visible decorative arrow`,
        await page.locator('.demo__cta .orb[aria-hidden="true"] svg').isVisible(),
      );
      await page.close();
    }

    const reducedPage = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    });
    await settleGuideShell(reducedPage);
    await reducedPage.goto(`${baseURL}/`, { waitUntil: 'networkidle' });
    await reducedPage.locator('.zguide-launcher').waitFor({ state: 'visible', timeout: 5_000 });
    const reducedDemo = reducedPage.locator('[data-demo-preview]');
    await reducedPage.locator('[data-demo-view=wheel]').click();
    const reducedTaurus = reducedPage.locator('[data-demo-id="sign:taurus"]');
    await reducedTaurus.click();
    const reducedHighlight = reducedPage.locator('[data-demo-highlight-kind="sign"][data-active="true"]');
    const reducedStyle = await reducedHighlight.evaluate((node) => {
      const style = getComputedStyle(node);
      return { transitionProperty: style.transitionProperty, transform: style.transform };
    });
    check(
      'reduced motion: sign preview keeps a gentle opacity cue without movement',
      await reducedDemo.getAttribute('data-demo-motion') === 'reduced'
        && await reducedDemo.getAttribute('data-active-id') === 'sign:taurus'
        && await reducedPage.locator('[data-demo-caption]').textContent() === TAURUS_COPY
        && reducedStyle.transitionProperty === 'opacity'
        && reducedStyle.transform === 'none',
      JSON.stringify(reducedStyle),
    );
    await reducedPage.close();

    const planetPage = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    });
    await planetPage.goto(`${baseURL}/learn/planets/`, { waitUntil: 'networkidle' });
    const discHues = await planetPage.locator('.cluster-row__glyph .pglyph--disc').evaluateAll((discs) =>
      discs.map((disc) => disc.getAttribute('style')?.match(/--sign:var\((--sign-[^)]+)\)/)?.[1] ?? ''),
    );
    check(
      'planet discs consume the existing ruler-sign CSS variables',
      JSON.stringify(discHues) === JSON.stringify(EXPECTED_HUES),
      discHues.join(', '),
    );
    await planetPage.close();
  } finally {
    await browser.close();
  }
});

let failed = 0;
for (const result of results) {
  if (!result.ok) failed += 1;
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ` · ${result.detail}` : ''}`);
}
console.log(failed ? `\n${failed} FAILURES` : `\nALL ${results.length} CHECKS PASS`);
process.exit(failed ? 1 : 0);

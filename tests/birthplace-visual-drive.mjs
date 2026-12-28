/**
 * Local regression for the birthplace combobox and chart confirmation.
 * Run against a local site with ZODIACS_TEST_BASE_URL set to its origin.
 * Set BROWSER=webkit to repeat with a Playwright WebKit installation.
 */
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';

const origin = new URL(process.env.ZODIACS_TEST_BASE_URL ?? 'http://127.0.0.1:4321').origin;
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname));
const browser = process.env.BROWSER === 'webkit'
  ? await webkit.launch()
  : await chromium.launch({ executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS });

try {
  for (const [width, height] of [[1363, 936], [390, 844], [375, 781], [360, 800], [360, 640], [320, 568]]) {
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: width < 800, hasTouch: width < 800,
      reducedMotion: 'reduce', locale: 'en-US',
    });
    try {
      await page.route('**/*', (route) => new URL(route.request().url()).origin === origin
        ? route.continue() : route.abort());
      await page.goto(origin + '/birth-chart/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
      const input = page.locator('#place[role=combobox]');
      const label = page.locator('.calc__form .place__chip-label');
      const submit = page.locator('.calc__form .calc__submit');
      await page.waitForFunction(() => {
        const field = document.querySelector('#birth-date');
        return field && !field.closest('astro-island[ssr]');
      });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await submit.locator('.orb[aria-hidden=true] svg').isVisible());
      // The following date adds a longer Moon notice above the cards.
      const date = width === 390 ? '1992-08-11' : '1992-08-10';
      await page.locator('#birth-date').fill(date);
      await page.locator('.calc__form .field__time-switch').check();
      if (width < 800) await input.tap();
      await input.fill('Florence');
      await page.locator('#place-opt-5').waitFor();
      const checkActive = async () => {
        const state = await input.evaluate((field) => {
          const option = document.getElementById(field.getAttribute('aria-activedescendant'));
          const list = document.getElementById(field.getAttribute('aria-controls'));
          const row = option.getBoundingClientRect();
          const frame = list.getBoundingClientRect();
          const dock = document.querySelector('.mobile-dock')?.getBoundingClientRect();
          const limit = dock?.height ? dock.top : innerHeight;
          return field === document.activeElement && option.getAttribute('aria-selected') === 'true'
            && row.top >= Math.max(0, frame.top) - 1 && row.bottom <= Math.min(limit, frame.bottom) + 1;
        });
        assert.ok(state, width + ': active option must be visible and the combobox must retain focus');
      };
      const arrow = async (direction) => {
        await input.press(direction);
        await checkActive();
      };
      await checkActive();
      for (let i = 0; i < 5; i++) await arrow('ArrowDown');
      for (let i = 0; i < 5; i++) await arrow('ArrowUp');
      await input.press('Enter');
      await label.waitFor();
      assert.match(await label.textContent(), /Tuscany, Italy/);
      await page.locator('.calc__form .place__clear').click();
      assert.ok(await input.evaluate((field) => document.activeElement === field),
        'clearing the location must immediately focus the search field');
      if (width < 800) await input.tap();
      else {
        // Enter via the keyboard while the cursor rests over a future option.
        await input.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const box = await input.boundingBox();
        await page.mouse.move(box.x + 50, box.y + box.height + 36);
        await input.focus();
      }
      await input.fill('Florence');
      await page.locator('#place-opt-5').waitFor();
      for (let i = 0; i < 5; i++) await arrow('ArrowDown');
      // WebKit may dispatch a delayed mousemove when the list scrolls under the tap.
      await page.waitForTimeout(550);
      assert.equal(await input.getAttribute('aria-activedescendant'), 'place-opt-5');
      await input.press('Enter');
      await label.waitFor();
      assert.match(await label.textContent(), /Arizona, United States/);
      assert.equal(await page.locator('#place').inputValue(), await label.textContent());
      assert.ok(await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      await submit.click();
      const expand = async () => {
        if (width >= 720) return;
        const more = page.locator('.chart-glance__tools [aria-expanded=false]');
        await more.waitFor();
        await more.tap();
      };
      await expand();
      const addTime = page.getByRole('button', { name: 'Add birth time', exact: true });
      await addTime.waitFor();
      const changes = page.locator('#chart-time-changes');
      assert.equal(await changes.count(), 0);
      const uncertain = await page.locator('.calc__three [data-moon-uncertain]').count() > 0;
      assert.equal(uncertain, width === 390);
      assert.equal(await page.locator('.calc__three .three-card__sign').count(), 2);
      if (width >= 960) {
        assert.match(await page.locator('.bc-edit').innerText(), /Florence, Arizona, United States/);
        assert.ok(await page.locator('.three-card--time').evaluate((el) => el.offsetWidth === el.parentElement.clientWidth));
      }
      if (width < 720) {
        assert.ok(await page.locator('#place.place__chip-value').evaluate(el =>
          parseFloat(getComputedStyle(el).fontSize) >= 16), 'Safari should not zoom the selected city');
        const visibleAboveDock = async (control) => {
          await control.waitFor();
          assert.ok(await control.evaluate(el => {
            const rect = el.getBoundingClientRect();
            const dock = document.querySelector('.mobile-dock').getBoundingClientRect();
            return rect.top >= 0 && rect.bottom <= dock.top + 1 && rect.left >= 0 && rect.right <= innerWidth;
          }), width + ': the current card action must be above the dock');
        };
        // Rising is the one placement this chart cannot name: it offers the time editor, above the dock.
        await page.locator('[data-chart-view=wheel]').tap();
        await page.locator('.chart-glance__choices button').nth(2).tap();
        const edit = page.locator('.chart-glance__reading button', { hasText: 'Add a birth time' });
        await edit.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await visibleAboveDock(edit);
        await edit.tap();
        await page.locator('dialog.calc-time-dialog[open]').waitFor();
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.activeElement?.closest('.chart-glance__reading'));
        assert.ok(await page.locator('.calc__form .field__time-switch').isChecked());
        // The chart reader offers the same editor at its end, and closing that goes back to the reader's button.
        const read = page.locator('[data-chart-words-open]');
        await read.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await visibleAboveDock(read);
        await read.tap();
        const reader = page.locator('dialog[data-chart-words][open]');
        await reader.waitFor();
        await page.keyboard.press('Escape');
        await reader.getByRole('button', { name: 'Add a birth time', exact: true }).tap();
        await page.locator('dialog.calc-time-dialog[open]').waitFor();
        assert.equal(await reader.count(), 0, 'the time editor must not open behind the reader');
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.activeElement?.matches('[data-chart-words-open]'));
        assert.ok(await page.locator('.calc__form .field__time-switch').isChecked());
      }
      await addTime.click();
      const editor = page.locator('dialog.calc-time-dialog[open]');
      const time = editor.locator('input[type=time]');
      await time.waitFor();
      assert.equal(await time.inputValue(), '');
      await editor.locator('[type=submit]').click();
      assert.ok(await editor.isVisible(), 'an empty time must not replace the reading');
      await time.fill('09:15');
      await editor.getByRole('button', { name: 'Cancel' }).click();
      await page.waitForFunction(() => document.activeElement?.closest('.three-card--time'));
      assert.equal(await page.locator('.calc__three .three-card__sign').count(), 2);
      assert.ok(await page.locator('.calc__form .field__time-switch').isChecked());
      assert.equal(await page.locator('#birth-date').inputValue(), date);
      assert.match(await label.textContent(), /Arizona, United States/);
      await addTime.click();
      assert.equal(await time.inputValue(), '', 'cancel must discard the draft');
      await time.fill('08:30');
      await editor.locator('[type=submit]').click();
      await expand();
      await page.locator('.calc__three .three-card__sign').nth(2).waitFor();
      assert.equal(await addTime.count(), 0);
      const summary = await changes.innerText();
      const signs = await page.locator('.calc__three .three-card__sign').allInnerTexts();
      assert.match(summary, /What changed\?/);
      assert.ok(summary.includes(signs[2].trim() + ' rising.'));
      assert.ok(summary.includes('all 12 houses'));
      assert.equal(summary.includes('Moon'), uncertain);
      if (uncertain) assert.ok(summary.includes('Moon in ' + signs[1].trim() + '.'));
      assert.equal(await page.locator('.calc__result > h2').getAttribute('aria-describedby'), 'chart-time-changes');
      assert.ok(!summary.includes(date) && !summary.includes('08:30') && !summary.includes('Florence'));
      await submit.evaluate(button => button.click());
      await expand();
      await page.locator('.calc__three .three-card__sign').nth(2).waitFor();
      assert.equal(await changes.count(), 0, 'a fresh calculation must not repeat the comparison');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log(browser.browserType().name(), width, 'passed');
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

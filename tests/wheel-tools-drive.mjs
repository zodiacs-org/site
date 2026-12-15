// Run after npm run build with node tests/wheel-tools-drive.mjs.
// A synthetic timed chart with visible houses and several kinds of aspects.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { withFullLevel } from './level-fixture.mjs';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const browser = withFullLevel(await chromium.launch({
  executablePath: await findChromium(), args: STABLE_CHROMIUM_ARGS,
}));

try {
  await withPreview({ port: 4386 }, async (base) => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/birth-chart/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
      const form = document.querySelector('.calc__form');
      return form && !form.closest('astro-island[ssr]');
    });
    await page.fill('#birth-date', '1994-01-18');
    await page.fill('#birth-time', '12:00');
    await page.fill('#place', 'London');
    await page.getByRole('option', { name: /Ontario/ }).first().click();
    await page.locator('.calc__form button[type="submit"]').click();

    const toggle = page.getByRole('button', { name: 'Magnify', exact: true });
    await toggle.click();
    const lens = page.locator('.wheel-tools__surface');
    await lens.press('ArrowRight');
    const reading = page.locator('.wheel-tools__step [role="status"]');
    const planet = await reading.innerText();
    assert.match(planet, /Moon/);

    const marks = selector => page.locator(selector).evaluate(svg =>
      Array.from(svg.querySelectorAll('[data-entity]'), el => el.getAttribute('data-entity')));
    const wheel = () => marks('.xplr__wheelbox svg.wheel--interactive');
    const original = await wheel();
    let changed = 0;
    const buttons = page.locator('button.xplr-chip');
    await buttons.first().waitFor();
    for (const button of await buttons.all()) {
      const label = (await button.innerText()).trim();
      for (const pressed of ['false', 'true']) {
        await button.press('Enter');
        assert.equal(await button.getAttribute('aria-pressed'), pressed, label);
        const current = await wheel();
        if (pressed === 'true') assert.deepEqual(current, original, label);
        else if (current.length < original.length) changed++;
        assert.deepEqual(await marks('.wheel-tools__glass svg'), current, label + ' lens');
        assert.equal(await reading.innerText(), planet, label + ' keeps the chosen planet');
        assert.ok(await button.evaluate(el => el === document.activeElement), label + ' keeps focus');
      }
    }
    assert.ok(changed >= 2, 'Exercise multiple layers that actually change the wheel');
    await lens.press('Escape');
    assert.equal(await lens.count(), 0);
    assert.ok(await toggle.evaluate(el => el === document.activeElement));
    assert.deepEqual(errors, []);
    console.log('PASS wheel magnifier follows layer changes and restores keyboard focus');
  });
} finally {
  await browser.close();
}

/**
 * A form shows before its own script has arrived, so on a slow connection a
 * visitor can already be filling it in. Here each form's script is held back
 * until the form is filled in, and then nothing typed or ticked may be gone,
 * and the form must know about all of it.
 *
 * Every person here is made up. Build first. ZODIACS_TEST_BASE_URL uses a
 * server that is already running, and CONSUMER_TEST_ENGINES=chromium,webkit
 * adds the installed WebKit. With --switched, only the pages behind a launch
 * switch that this build has; with paths, only those pages' forms; with
 * --journeys, only the four journeys that go on to an answer.
 */
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright-core';
import { findChromium, STABLE_CHROMIUM_ARGS } from './visual/browser.mjs';
import { withPreview } from './visual/preview-server.mjs';

const FORMS = [
  '/birth-chart/', '/moon-sign/', '/rising-sign/', '/big-three/', '/transits/', '/solar-return/', '/lunar-return/',
  '/saturn-return/', '/moon-phase/', '/compatibility/', '/compatibility/aries-leo/', '/group-charts/', '/chart-twins/',
  '/sky-calendar/', '/your-sky-wrapped/', '/numerology/', '/baby-zodiac/', '/occasions/', '/occasions/baby-shower/',
  '/occasions/milestones/', '/embed/chart/', '/developers/demo/', '/developers/playground/', '/es/compatibility/', '/ru/transits/',
];
const SWITCHED = ['/astrocartography/', '/birthday-report/', '/good-days/', '/retrogrades/for-you/', '/vedic-signs/', '/year-score/', '/your-day/'];
const FIELDS = 'input:not([type=hidden], [type=file], [type=radio]), select, textarea';
// The service worker would answer for a script from its own store, past the hold.
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' };

const paths = process.argv.slice(2).filter((argument) => argument.startsWith('/'));
const forms = paths.length ? paths : process.argv.includes('--switched') ? SWITCHED : process.argv.includes('--journeys') ? [] : FORMS;
const engines = (process.env.CONSUMER_TEST_ENGINES ?? 'chromium').split(',');
let checks = 0;
const check = (name, ok, detail = '') => { checks += 1; assert.ok(ok, `${name}${detail && `: ${detail}`}`); };

/** Opens a page with its islands' own modules held back. Resolves to what lets them through, or null if this build has no such page. */
async function held(page, url) {
  const served = await page.request.get(url);
  const html = await served.text();
  // With its launch switch off, a page is built as a redirect to the 404 page.
  if (served.status() === 404 || /http-equiv="refresh"[^>]*\/404\.html/u.test(html)) return null;
  const modules = new Set([...html.matchAll(/component-url="([^"?]+)/gu)].map(([, path]) => path));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route((address) => modules.has(address.pathname), async (route) => { await gate; await route.continue().catch(() => {}); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return async (entered) => {
    check(`${url}: its script is still on the way`, await entered.evaluateAll((fields) => fields.length > 0 && fields.every((field) => {
      const island = field.closest('astro-island');
      island.dataset.entered = '';
      return island.hasAttribute('ssr');
    })));
    release();
    for (const island of await page.locator('[data-entered]').elementHandles()) {
      await island.evaluate((node) => node.firstElementChild.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForFunction((node) => !node.hasAttribute('ssr'), island);
    }
    // The first renders after hydration are where an entry used to go.
    await page.evaluate(() => new Promise((done) => { setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(done)), 150); }));
  };
}

/** A made-up entry for any field, and with `again` a different one. */
const enter = (node, again) => {
  const set = (value) => { node.value = value; node.dispatchEvent(new Event('input', { bubbles: true })); node.dispatchEvent(new Event('change', { bubbles: true })); return node.value; };
  if (node.type === 'checkbox') { node.click(); return String(node.checked); }
  if (node.options) return set([...node.options].filter((option) => !option.disabled && !option.selected).at(-1).value);
  if (node.type === 'date') return set(node.min > '1990-01-01' ? (again ? '2027-03-05' : '2027-03-04') : (again ? '1990-01-02' : '1990-01-01'));
  if (node.type === 'time') return set(again ? '09:45' : '08:30');
  return set(again ? 'Coyoa' : 'Coyo');
};

/** Fills in every field the server drew, lets the script come, then edits one field at a time and reads the others. */
async function form(page, url) {
  const release = await held(page, url);
  // Only a page behind a launch switch may be missing from a build.
  if (!release) { assert.ok(forms === SWITCHED, `${url}: is not in this build`); return false; }
  const typed = await page.evaluate(([fields, body]) => {
    const enter = new Function(`return ${body}`)();
    const entries = {};
    for (const field of document.querySelectorAll(fields)) {
      if (!field.closest('astro-island[ssr]') || field.disabled || field.readOnly || !field.getClientRects().length || field.options?.length === 1) continue;
      field.id ||= `early-${Object.keys(entries).length}`;
      entries[field.id] = enter(field);
    }
    return entries;
  }, [FIELDS, enter.toString()]);
  check(`${url}: has a form to fill in`, Object.keys(typed).length > 0);
  const first = page.locator(`[id="${Object.keys(typed)[0]}"]`);
  // A form may take a field away itself, as a place to cast for goes with an unknown birth time.
  const lost = () => page.evaluate((entries) => Object.entries(entries).flatMap(([id, entry]) => {
    const field = document.getElementById(id);
    const now = field?.type === 'checkbox' ? String(field.checked) : field?.value;
    return field && now !== entry ? [`${id} was "${entry}" and is "${now}"`] : [];
  }), typed);
  const locked = () => first.evaluate((field) => [...field.form?.elements ?? []].filter((control) => control.disabled).map((control) => control.id || control.type).join(', '));

  await release(page.locator(Object.keys(typed).map((id) => `[id="${id}"]`).join()));
  const wiped = await lost();
  check(`${url}: keeps what was entered early`, wiped.length === 0, wiped.join(', '));
  // A field can still show an entry its form never heard of. What the entry unlocks, the button or the next field, then
  // stays locked until a second entry, which empties the other fields.
  const before = await locked();
  const editable = [];
  for (const id of Object.keys(typed)) if (await page.locator(`[id="${id}"]:enabled`).count()) editable.push(id);
  for (const id of new Set([editable[0], editable.at(-1)])) {
    typed[id] = await page.locator(`[id="${id}"]`).evaluate(enter, true);
    await page.waitForTimeout(60);
    const emptied = await lost();
    check(`${url}: knows every entry once ${id} is edited`, emptied.length === 0, emptied.join(', '));
    if (id === editable[0]) check(`${url}: did not wait for a second entry to unlock anything`, await locked() === before, `locked before it: ${before}; after it: ${await locked()}`);
  }
  return true;
}

async function choosePlace(page, id) {
  await page.locator(`#${id}-opt-0`).waitFor({ state: 'visible' });
  await page.locator(`#${id}-opt-0`).click();
}

async function someoneElse(page, baseURL) {
  const url = `${baseURL}/birth-chart/someone-else/`;
  const [name, date, time, place, houses] = ['#other-chart-name', '#other-birth-date', '#other-birth-time', '#other-birth-place', '#other-house-system'].map((id) => page.locator(id));
  const unknown = page.getByRole('checkbox', { name: "I don't know it", exact: true });
  const permission = page.locator('.other-chart__permission input');
  const open = page.locator('[data-entry-mode="details"] button[type="submit"]');

  // Everything filled in early, and nothing about the person anywhere but in the form.
  const sent = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  let release = await held(page, url);
  await name.fill('Madeup Friend');
  await date.fill('1990-01-01');
  await time.fill('08:30');
  await place.fill('Coyo');
  await houses.selectOption('placidus');
  await permission.check();
  await release(name);
  check('Someone else: keeps the name', await name.inputValue() === 'Madeup Friend', await name.inputValue());
  check('Someone else: keeps the birth date', await date.inputValue() === '1990-01-01', await date.inputValue());
  check('Someone else: keeps the birth time', await time.inputValue() === '08:30', await time.inputValue());
  check('Someone else: keeps the typed place', await place.inputValue() === 'Coyo', await place.inputValue());
  check('Someone else: keeps the house system', await houses.inputValue() === 'placidus', await houses.inputValue());
  check('Someone else: keeps the permission tick', await permission.isChecked());
  check('Someone else: the place still has to be chosen', await open.isDisabled());
  const left = await page.evaluate(() => location.href + document.cookie + JSON.stringify({ ...localStorage, ...sessionStorage }));
  check('Someone else: the entries stay in the form', ![left, ...sent].some((text) => /Madeup|1990-01-01|08:30/u.test(decodeURIComponent(text))));
  await choosePlace(page, 'other-birth-place');
  check('Someone else: the button comes on once all is filled in', await open.isEnabled());
  await open.click();
  await page.locator('.calc__result').waitFor();
  check('Someone else: their chart opens', new URL(page.url()).pathname === '/birth-chart/');

  // An unknown time, and no permission given.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  release = await held(page, url);
  await date.fill('1910-05-05');
  await unknown.check();
  await place.fill('Coyo');
  await release(date);
  check('Someone else: keeps the unknown time', await unknown.isChecked() && await time.isDisabled());
  check('Someone else: an unknown time is not asked for', !await time.evaluate((node) => node.required));
  check('Someone else: permission is never ticked for the visitor', !await permission.isChecked());
  await choosePlace(page, 'other-birth-place');
  check('Someone else: the button waits for permission', await open.isDisabled());
  const calendar = page.locator('input[name="other-birth-date-calendar"]');
  await calendar.first().waitFor();
  check('Someone else: a date before 1924 still offers the calendar', await calendar.count() === 2);
  await date.fill('1990-01-01');
  await permission.check();
  await open.click();
  await page.locator('.calc__result').waitFor();

  // A child under 13 is refused as before.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  release = await held(page, url);
  await date.fill(`${new Date().getUTCFullYear() - 5}-01-01`);
  await unknown.check();
  await place.fill('Coyo');
  await permission.check();
  await release(date);
  await choosePlace(page, 'other-birth-place');
  await open.click();
  await page.locator('#other-birth-date-error').waitFor();
  check('Someone else: an early date under 13 is refused', /13/u.test(await page.locator('#other-birth-date-error').textContent()));
  check('Someone else: and no chart opens', new URL(page.url()).pathname === '/birth-chart/someone-else/');
}

/** Both people entered early, and compared. */
async function compatibility(page, baseURL) {
  const release = await held(page, `${baseURL}/compatibility/`);
  const people = [['syn-a', 'Madeup One', '1990-01-01', '08:30'], ['syn-b', 'Madeup Two', '1991-02-03', '21:15']];
  for (const [id, name, date, time] of people) {
    await page.locator(`#${id}-name`).fill(name);
    await page.locator(`#${id}-date`).fill(date);
    await page.locator(`#${id}-time`).fill(time);
    await page.locator(`#${id}-place`).fill('Coyo');
  }
  await page.locator('#syn-relationship').selectOption('friends');
  await release(page.locator('#syn-a-date'));
  for (const [id, ...entries] of people) {
    const kept = await Promise.all(['name', 'date', 'time'].map((field) => page.locator(`#${id}-${field}`).inputValue()));
    check(`Compatibility: keeps ${entries[0]}`, kept.join() === entries.join(), kept.join());
  }
  check('Compatibility: keeps how they know each other', await page.locator('#syn-relationship').inputValue() === 'friends');
  // The second person's place was typed last, and leaving it would close its list.
  await choosePlace(page, 'syn-b-place');
  await choosePlace(page, 'syn-a-place');
  await page.locator('.calc__submit').click();
  await page.locator('.calc__result').waitFor();
}

/** One field, and a button that is always on: only its answer shows that the form took the date. */
async function babyZodiac(page, baseURL) {
  const release = await held(page, `${baseURL}/baby-zodiac/`);
  const due = page.locator('.calc__form input[type="date"]');
  await due.fill('2027-03-04');
  await release(due);
  await page.locator('.calc__form button[type="submit"]').click();
  await page.locator('.baby-block').first().waitFor();
}

/**
 * The Russian chart page puts back whatever a visitor entered before its form was ready. Nobody has here, so a chart
 * without a birth time opens, whichever way it comes: the box that says so is ticked by the chart, not by a visitor.
 */
async function chartWithoutTime(page, baseURL) {
  const [date, lat, lon, tz, name] = ['1990-01-01', 19.35, -99.16, 'America/Mexico_City', 'Coyoacan'];
  const opens = async (way) => {
    await page.locator('.calc__result').waitFor();
    check(`Russian chart, ${way}: the birth time stays unknown`, await page.locator('.calc__form .field__time-switch').isChecked());
  };
  const link = Buffer.from(JSON.stringify({ d: date, z: tz, la: lat, lo: lon, p: name })).toString('base64url');
  await page.goto(`${baseURL}/ru/birth-chart/#c=1.${link}`);
  await opens('from a link');

  await page.goto(`${baseURL}/ru/moon-sign/`);
  await page.waitForFunction(() => !document.querySelector('#birth-date').closest('astro-island[ssr]'));
  await page.locator('#birth-date').fill(date);
  await page.locator('.field__time-switch').check();
  await page.locator('#place').fill('Coyo');
  await choosePlace(page, 'place');
  await page.locator('.calc__submit').click();
  await page.locator('[data-birth-chart-handoff]').click();
  await page.waitForURL((url) => url.pathname === '/ru/birth-chart/');
  await opens('from the Moon sign page');

  const id = '11111111-2222-4333-8444-555555555555';
  await page.evaluate((profile) => localStorage.setItem('zodiacs.profile.v1', profile), JSON.stringify({
    version: 1,
    charts: [{
      id, name: 'Madeup', relationship: 'self', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
      birth: { date, time: null, timeKnown: false, place: { name, admin1: '', country: 'MX', lat, lon, tz } },
      summary: { engineVersion: 'test', utcISO: `${date}T18:00:00Z`, houseSystem: 'whole', bodies: [{ body: 'Sun', lon: 280.6, retrograde: false }], flags: [], angles: null },
    }],
    settings: { houseSystem: 'whole' },
  }));
  await page.goto('about:blank');
  await page.goto(`${baseURL}/ru/birth-chart/#profileChartId=${id}`);
  await opens('from a saved chart');
}

await withPreview({ port: 8785 }, async (baseURL) => {
  for (const engine of engines) {
    assert.ok(['chromium', 'webkit'].includes(engine), `Unsupported engine ${engine}`);
    const browser = engine === 'webkit' ? await webkit.launch({ headless: true })
      : await chromium.launch({ executablePath: await findChromium(), headless: true, args: STABLE_CHROMIUM_ARGS });
    const failed = [];
    const journey = async (name, task) => {
      const context = await browser.newContext(PHONE);
      const page = await context.newPage();
      page.setDefaultTimeout(20_000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      try {
        if (await task(page) === false) return;
        check('no browser exceptions', errors.length === 0, errors.join('; '));
        console.log(`PASS ${engine}: ${name}`);
      } catch (error) {
        failed.push(name);
        console.error(`FAIL ${engine}: ${name}: ${error.message}`);
      } finally { await context.close(); }
    };
    try {
      if (!paths.length && forms !== SWITCHED) {
        await journey('someone else', (page) => someoneElse(page, baseURL));
        await journey('compatibility, both people', (page) => compatibility(page, baseURL));
        await journey('baby zodiac, its answer', (page) => babyZodiac(page, baseURL));
        await journey('Russian chart without a birth time', (page) => chartWithoutTime(page, baseURL));
      }
      const queue = [...forms];
      await Promise.all(Array.from({ length: 3 }, async () => {
        while (queue.length) { const path = queue.shift(); await journey(path, (page) => form(page, baseURL + path)); }
      }));
    } finally { await browser.close(); }
    assert.deepEqual(failed, [], `${engine}: forms that lose an early entry`);
  }
});
console.log(`${checks} early entry checks passed.`);

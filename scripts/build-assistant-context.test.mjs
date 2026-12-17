import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ASSISTANT_CONTEXT } from '../api/_assistant/context.ts';
import { LAUNCH_FLAGS } from '../src/lib/launch-flags.ts';
import {
  BANNED_CONSUMER_VOCABULARY,
  LAUNCH_FLAGGED_ROUTES,
  MAX_CONTEXT_BYTES,
  MIN_CONTEXT_BYTES,
  TOOL_ROUTES,
  buildAssistantContext,
  extractCanonicalLabels,
  learnTopics,
  generateAssistantContext,
} from './build-assistant-context.mjs';

let temporaryDirectory;

// The committed module is the output with every launch switch unset. Each
// page in LAUNCH_FLAGGED_ROUTES joins the inventory, as one static page and
// one line, only while its own switch is exactly '1', so the expectations
// below follow whichever switches an env has on, for any number of pages.
const FLAGS_OFF = Object.freeze({});
const switchedRoutes = (env) => Object.entries(LAUNCH_FLAGGED_ROUTES)
  .filter(([, flag]) => env[flag] === '1')
  .map(([route]) => route);
const allSwitches = (value) => Object.fromEntries(LAUNCH_FLAGS.map((flag) => [flag, value]));
// Every switch off, every switch on, each switch alone and each switch off
// with the rest on: the states a merge of the flagged pages can be built in.
const SWITCH_STATES = [
  ['unset', FLAGS_OFF],
  ['all on', allSwitches('1')],
  ...LAUNCH_FLAGS.map((only) => [`only ${only} on`, { ...allSwitches('0'), [only]: '1' }]),
  ...LAUNCH_FLAGS.map((except) => [`all on but ${except}`, { ...allSwitches('1'), [except]: '0' }]),
];

afterEach(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { force: true, recursive: true });
    temporaryDirectory = undefined;
  }
});

describe('assistant site context', () => {
  it.each([
    ['unset', FLAGS_OFF],
    ['all on', allSwitches('1')],
  ])('contains every tool route and the complete live route families (launch switches %s)', async (_mode, env) => {
    const pagesOn = switchedRoutes(env).length;
    const { context, counts } = await generateAssistantContext({ env });

    expect(TOOL_ROUTES).toEqual([
      '/ask/',
      '/sky-calendar/',
      '/astrologer-kit/',
      '/your-sky-wrapped/',
      '/chart-of-the-day/',
      '/big-three/',
      '/chart-twins/',
      '/compatibility/invite/',
      '/group-charts/',
      '/birth-chart/',
      '/birthday/',
      '/compatibility/',
      '/eclipses/',
      '/full-moon-calendar/',
      '/lunar-return/',
      '/mercury-retrograde/',
      '/moon-phase/',
      '/moon-sign/',
      '/numerology/',
      '/profile/',
      '/retrogrades/',
      '/rising-sign/',
      '/saturn-return/',
      '/solar-return/',
      '/transits/',
      '/void-of-course-moon/',
      '/widgets/',
    ]);
    for (const route of TOOL_ROUTES) expect(context).toContain(`- ${route} —`);

    expect(counts).toEqual({
      birthdays: 366,
      // /race/ joined the listing in R2.1 and the Trophy Hall joined in
      // R2.3; Packet C removes the two wing-only routes from Guide context;
      // /developers/ (the sky data API documentation) joined the static pages.
      // Lunar return adds one English tool and one consumer route.
      // The numerology calculator adds one English tool and one static page;
      // its twelve Life Path pages come from a dynamic route and are not counted.
      // The void-of-course Moon calendar adds one more English tool and static page.
      // Developer support and runnable examples add two static pages.
      // The chart-difference tool at /developers/compare/ adds one more.
      // The local MCP adapter's page at /developers/mcp/ adds one more again.
      // The engine's own product page at /developers/engine/ adds one more.
      // The conformance suite's results page at /developers/conformance/ adds one more.
      // The compute API, AI integrations and sky benchmark each add a page.
      // The occasion cards (/occasions/, milestones) add two; the baby shower card was hidden on 2026-11-12.
      // Hidden on 2026-11-12: /baby-zodiac/ (one tool, one static/consumer route) and /occasions/baby-shower/ (one static/consumer route).
      // The conventions registry at /developers/conventions/ adds one more.
      // The assistant showcase at /apps/ adds one evergreen page.
      // Its four per-assistant pages (/apps/claude/, /apps/chatgpt/, /apps/cursor/, /apps/claude-code/) add four more.
      // The developer demo at /developers/demo/ adds one more.
      // The time atlas at /developers/time-atlas/ adds one more.
      // The good day finder at /good-days/ adds one static page, only while
      // PUBLIC_GOOD_DAYS_ENABLED is '1'.
      // The Year Ahead Score at /year-score/ stays out while PUBLIC_YEAR_SCORE_ENABLED is off.
      // So does the birthday report at /birthday-report/ while PUBLIC_BIRTHDAY_REPORT_ENABLED is off.
      // Each page in LAUNCH_FLAGGED_ROUTES adds one static page, only while
      // its switch is '1'.
      // The Fortune 500 CEO sign study at /studies/fortune-500-ceo-signs/ adds one more.
      // The support page at /support/ adds one more, and one static page.
      // The iPhone app privacy policy adds one static page.
      // The 2027 almanac at /2027-yearbook/ adds one more, and one static page.
      // The 2027 horoscope hub at /horoscopes/2027/ adds one more, and one static page.
      consumerRoutes: 724 + pagesOn,
      glossary: 145,
      guides: 12,
      learn: 159,
      pairs: 78,
      staticPages: 85 + pagesOn,
      tools: 27,
    });
    expect(context).toContain('- /app/privacy/: How Simastry handles');
    expect(context).toContain('- /horoscopes/2027/ \u2014');
    for (const route of Object.keys(LAUNCH_FLAGGED_ROUTES)) {
      expect(context.includes(`- ${route} \u2014`)).toBe(switchedRoutes(env).includes(route));
    }
    expect(context).toContain('- /birthday/february-29/ — Pisces birthday guide.');
    expect(context).toContain('- /compatibility/aries-pisces/ — Aries and Pisces in love and the long run.');
    expect(context).toContain('- /learn/placements/sun-in-aries/ — What Sun in Aries means in a birth chart.');
    expect(context).toContain('- /rising-sign/pisces/ — What Pisces rising means.');
    expect(context).not.toContain('ASTROFOLIO, TERMINAL, AND REGISTRY');
    expect(context).not.toMatch(/\/(?:astrofolio|disclosure|fomo|registry|sdk|terminal|thesis)\//u);
    expect(context).not.toContain('/bio/');
    expect(context).not.toMatch(/\b(?:Astrofolio|Registry|Terminal)\b/u);
    expect(context).not.toContain('Zodiac Terminal');
  });

  it('keeps privacy, calculation, time-zone, unknown-time, and horoscope-date boundaries explicit', async () => {
    const { context } = await generateAssistantContext();

    expect(context).toContain('Chart calculation does not send birth fields to a chart API.');
    expect(context).toContain('optional account sync, which starts when a person signs in, uploads their saved charts');
    expect(context).not.toContain('only the charts a person chooses');
    expect(context).toContain('The public Guide sends chat messages to Anthropic');
    expect(context).toContain('placements-only chart summary only after the person explicitly chooses “Attach my chart”');
    expect(context).not.toContain('Birth details stay on the device.');

    expect(context).toContain('IANA/ICU history supplied by the visitor’s browser or device runtime');
    expect(context).toContain('historical coverage and tzdb version depend on that host');
    expect(context).toContain('uses 12:00 local civil time as a reference');
    expect(context).toContain('omits the rising sign, angles, and houses');
    // The Moon's sign only where the birth date's own limits settle it, never noon's degree.
    expect(context).toContain('Because the Moon can change sign during that local date, when the birth date’s start '
      + 'and end can be confirmed the birth chart and Moon sign calculators name the Moon’s sign, without a degree, if '
      + 'the Moon held it for the whole birth date, show both signs if the Moon changed sign that day, and otherwise '
      + 'mark the Moon’s sign as unverified.');
    expect(context).not.toContain('marks the Moon’s sign as unverified, because');

    expect(context).toContain('PAGE INVENTORY — DAILY AND MONTHLY HOROSCOPES');
    expect(context).toContain('Treat “today” as an exact UTC-date claim');
    expect(context).toContain('- /horoscopes/aries/ — Aries daily horoscope.');
    expect(context).toMatch(/- \/horoscopes\/aries\/monthly\/ — Aries this month,/u);
    expect(context).not.toContain('PAGE INVENTORY — MONTHLY HOROSCOPES');
  });

  it('stays inside the cache-size band without localized routes or consumer-banned vocabulary', async () => {
    const { context } = await generateAssistantContext();
    const bytes = Buffer.byteLength(context);

    expect(bytes).toBeGreaterThanOrEqual(MIN_CONTEXT_BYTES);
    expect(bytes).toBeLessThanOrEqual(MAX_CONTEXT_BYTES);
    expect(context).not.toMatch(/(?:^|\s)\/es\//m);
    expect(context).not.toMatch(/(?:^|\s)\/pt\//m);
    expect(context).not.toMatch(/(?:^|\s)\/ru\//m);
    for (const word of BANNED_CONSUMER_VOCABULARY) {
      expect(context).not.toMatch(new RegExp(`\\b${word}(?:s)?\\b`, 'i'));
    }
  });

  it('extracts the learn-hub topics and the canonical strategy labels from their sources', () => {
    const topics = learnTopics([
      { route: '/learn/planets/', title: 'The planets', description: 'Ten planets, ten jobs.' },
    ]);
    expect(topics).toEqual([{
      route: '/learn/planets/',
      title: 'The planets',
      description: 'Ten planets, ten jobs.',
    }]);
    expect(learnTopics().map((topic) => topic.route)).toContain('/learn/glossary/');
    expect(() => learnTopics([{ route: '/learn/planets/', title: '', description: 'x' }])).toThrow(/Incomplete learn topic/);

    const labels = extractCanonicalLabels(`
## 4. Voice & microcopy
Canonical labels: "Get your free birth chart" · "Save this chart" · "Saved charts" ·
"Find your moon sign" · "Find your rising sign" · "Read your sign" · "Registry" ·
"Registro" · "the Twelve" · "View the record" · "Nothing saved yet"

## 5. Next
    `);
    expect(labels).toContain('Get your free birth chart');
    expect(labels).toContain('the Twelve');
  });

  it('names no calendar month, so a new month never changes it', () => {
    // The first edition of each month is published by Site Publish, which takes
    // only data files. If this guide named the month, the 1st would need a new
    // copy of it and that edition could not land.
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    for (const month of months) {
      expect(ASSISTANT_CONTEXT).not.toMatch(new RegExp(`\\b${month} \\d{4}\\b`));
    }
    expect(ASSISTANT_CONTEXT).toContain('this month, grounded in the month');
  });

  it('is byte-identical across two builds and matches the committed module', async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), 'zodiacs-assistant-context-'));
    const output = join(temporaryDirectory, 'context.ts');

    const first = await buildAssistantContext({ output, env: FLAGS_OFF });
    const firstBytes = await readFile(output);
    const second = await buildAssistantContext({ output, env: FLAGS_OFF });
    const secondBytes = await readFile(output);

    expect(second.context).toBe(first.context);
    expect(second.source).toBe(first.source);
    expect(secondBytes.equals(firstBytes)).toBe(true);
    expect(ASSISTANT_CONTEXT).toBe(first.context);
  });

  it('names a known launch switch for every flagged page', () => {
    expect(Object.keys(LAUNCH_FLAGGED_ROUTES).length).toBeGreaterThan(0);
    for (const [route, flag] of Object.entries(LAUNCH_FLAGGED_ROUTES)) {
      expect(route).toMatch(/^\/[a-z0-9/-]+\/$/u);
      expect(LAUNCH_FLAGS).toContain(flag);
    }
  });

  it('leaves the retrogrades-in-your-chart Guide line out of the deployed context, and the feature doc says how it joins', async () => {
    // The site assistant serves the committed module (api/assistant.ts), which the build does not regenerate, so
    // switching PUBLIC_RETROGRADES_FOR_YOU_ENABLED on adds no Guide line by itself; the doc names the step that does.
    expect(LAUNCH_FLAGGED_ROUTES['/retrogrades/for-you/']).toBe('PUBLIC_RETROGRADES_FOR_YOU_ENABLED');
    expect(ASSISTANT_CONTEXT).not.toContain('/retrogrades/for-you/');
    const on = await generateAssistantContext({ env: { PUBLIC_RETROGRADES_FOR_YOU_ENABLED: '1' } });
    expect(on.context.split('\n').filter((line) => line.startsWith('- /retrogrades/for-you/'))).toHaveLength(1);
    const doc = (await readFile(new URL('../docs/platform/zodiacs-ai/PERSONAL_TOOLS.md', import.meta.url), 'utf8')).replace(/\s+/gu, ' ');
    for (const step of ['api/_assistant/context.ts', 'LAUNCH_FLAGGED_ROUTES', "'/retrogrades/for-you/'", 'npm run data:assistant-context', 'Merge it only after the flag is on in production']) {
      expect(doc, step).toContain(step);
    }
  });

  it('leaves the astrocartography Guide line out of the deployed context, and the feature doc says how it joins', async () => {
    // The site assistant serves the committed module (api/assistant.ts), which the build does not regenerate, so
    // switching PUBLIC_ASTROCARTOGRAPHY_ENABLED on adds no Guide line by itself; the doc names the step that does.
    expect(LAUNCH_FLAGGED_ROUTES['/astrocartography/']).toBe('PUBLIC_ASTROCARTOGRAPHY_ENABLED');
    expect(ASSISTANT_CONTEXT).not.toContain('/astrocartography/');
    const on = await generateAssistantContext({ env: { PUBLIC_ASTROCARTOGRAPHY_ENABLED: '1' } });
    expect(on.context.split('\n').filter((line) => line.startsWith('- /astrocartography/'))).toHaveLength(1);
    const doc = (await readFile(new URL('../docs/platform/zodiacs-ai/PERSONAL_TOOLS.md', import.meta.url), 'utf8')).replace(/\s+/gu, ' ');
    for (const step of ['api/_assistant/context.ts', 'LAUNCH_FLAGGED_ROUTES', "'/astrocartography/'", 'npm run data:assistant-context', 'Merge it only after the flag is on in production']) {
      expect(doc, step).toContain(step);
    }
  });

  it('commits the switches-unset output, and a switch that is not exactly 1 adds nothing', async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), 'zodiacs-assistant-context-'));
    const off = await buildAssistantContext({ output: join(temporaryDirectory, 'off.ts'), env: FLAGS_OFF });
    expect(ASSISTANT_CONTEXT).toBe(off.context);
    for (const route of Object.keys(LAUNCH_FLAGGED_ROUTES)) expect(off.context).not.toContain(route);

    for (const value of ['', '0', 'true', ' 1']) {
      const notOn = await generateAssistantContext({ env: allSwitches(value) });
      expect(notOn.context).toBe(off.context);
    }
  });

  it.each(SWITCH_STATES)('with launch switches %s, adds exactly one line for each flagged page that is on', async (_state, env) => {
    const off = await generateAssistantContext({ env: FLAGS_OFF });
    const { context, counts } = await generateAssistantContext({ env });
    const on = switchedRoutes(env);
    const offLines = off.context.split('\n');
    const added = context.split('\n').filter((line) => !offLines.includes(line));

    expect(added).toHaveLength(on.length);
    for (const route of on) expect(added.filter((line) => line.startsWith(`- ${route} \u2014`))).toHaveLength(1);
    expect(context.split('\n').filter((line) => !added.includes(line))).toEqual(offLines);
    expect(counts.staticPages).toBe(off.counts.staticPages + on.length);
    expect(counts.consumerRoutes).toBe(off.counts.consumerRoutes + on.length);
  });
});

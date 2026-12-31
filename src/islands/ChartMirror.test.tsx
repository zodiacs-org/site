import { readFileSync } from 'node:fs';
import { h } from 'preact';
import render from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { computeChart } from '../lib/engine/full';
import { moonPhaseNameFromAngle } from '../lib/engine/lite';
import { signBySlug, signForLongitude } from '../lib/signs';
import type { Chart } from '../lib/engine/types';
import ChartMirror, { chartMirror, mirrorCue } from './ChartMirror';
import { personalSkyPoint } from './PersonalSkyEmblem';

const island = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');
const mirrorSource = readFileSync(new URL('./ChartMirror.tsx', import.meta.url), 'utf8');
const page = readFileSync(new URL('../pages/birth-chart/index.astro', import.meta.url), 'utf8');

const place = { latitude: 40.71, longitude: -74.01, houseSystem: 'whole' as const };
const known = computeChart({ utc: new Date('1990-05-15T08:30:00Z'), ...place, timeKnown: true });
const noon = computeChart({ utc: new Date('1990-05-15T16:00:00Z'), ...place, timeKnown: false });
const lonOf = (chart: Chart, body: string) => chart.bodies.find((b) => b.body === body)!.lon;
// ChartCalculator adds the Moon signs the birth date's limits allow to a chart without a time.
const noTimeOneMoon: Chart = { ...noon, moonSignCandidates: [signForLongitude(lonOf(noon, 'Moon')).slug] };
const noTimeTwoMoons: Chart = { ...noon, moonSignCandidates: ['capricorn', 'aquarius'] };
const text = (chart: Chart, subject: 'self' | 'other' = 'self') =>
  render(h(ChartMirror, { chart, subject })).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('ChartMirror copy', () => {
  it('names the big three and the phase at birth of a timed chart, from the chart itself', () => {
    const mirror = chartMirror(known, 'self')!;
    const sun = signForLongitude(lonOf(known, 'Sun')).name;
    const moon = signForLongitude(lonOf(known, 'Moon')).name;
    const rising = signForLongitude(known.angles!.asc).name;
    expect(mirror.title).toBe(`${sun} Sun\u00a0· ${moon} Moon\u00a0· ${rising} rising`);
    const phase = moonPhaseNameFromAngle(((lonOf(known, 'Moon') - lonOf(known, 'Sun')) % 360 + 360) % 360).toLowerCase();
    expect(mirror.sub).toBe(`Born under a ${phase.endsWith('moon') ? phase : `${phase} moon`}. Start with the big three below, then tap any planet on the wheel.`);
    expect(mirror.kicker).toBe('Your sky at birth');
    expect(mirror.emblem).toMatchObject({
      sunLon: lonOf(known, 'Sun'), moonLon: lonOf(known, 'Moon'), ascLon: known.angles!.asc,
      sunHue: signForLongitude(lonOf(known, 'Sun')).hue,
      moonHue: signForLongitude(lonOf(known, 'Moon')).hue,
      risingHue: signForLongitude(known.angles!.asc).hue,
    });
  });

  it('without a birth time names no rising sign and no phase, and draws neither', () => {
    const mirror = chartMirror(noTimeOneMoon, 'self')!;
    expect(mirror.title).toBe(`${signForLongitude(lonOf(noon, 'Sun')).name} Sun\u00a0· ${signForLongitude(lonOf(noon, 'Moon')).name} Moon`);
    expect(mirror.title).not.toMatch(/rising/i);
    expect(mirror.sub).toBe('Start with the signs below, then tap any planet on the wheel.');
    // The Moon's sign is settled, its degree is not: no Moon mark either.
    expect(mirror.emblem).toMatchObject({ moonLon: null, ascLon: null, moonHue: null, risingHue: null });
    const out = render(h(ChartMirror, { chart: noTimeOneMoon, subject: 'self' }));
    expect(out).not.toContain('data-mark="rising"');
    expect(out).not.toContain('data-mark="moon"');
    // Turned from 0° Aries, as the no-time wheel is.
    const [x, y] = personalSkyPoint(lonOf(noon, 'Sun'), 46, 0);
    expect(out).toContain(`<circle cx="${x}" cy="${y}" r="6"`);
  });

  it.each([[29.99, 'Aries'], [30.01, 'Taurus']] as const)(
    'uses the birth time to settle the Sun at %s degrees', (lon, sign) => {
      const bodies = noon.bodies.map(body => body.body === 'Sun' ? { ...body, lon } : body);
      const untimed = { ...noTimeOneMoon, bodies };
      const result = chartMirror(untimed, 'self')!;
      expect(result.title).toBe(`${signForLongitude(lonOf(noon, 'Moon')).name} Moon`);
      expect(result.emblem.sunHue).toBeNull();
      expect(result.sub).toContain('Start with the signs below');
      expect(render(h(ChartMirror, { chart: untimed, subject: 'self' }))).not.toContain('data-mark="sun"');
      const timed = chartMirror({ ...known, bodies }, 'self')!;
      expect(timed.title).toContain(`${sign} Sun`);
      expect(timed.emblem.sunHue).toBe(signForLongitude(lon).hue);

      const neither = chartMirror({ ...noTimeTwoMoons, bodies }, 'other')!;
      expect(neither.title).toBe('Birth time needed to settle the signs');
      expect(neither.sub).toBe('Tap any planet on the wheel below.');
    },
  );

  it('leaves out a Moon with two possible signs', () => {
    expect(chartMirror(noTimeTwoMoons, 'self')!.title).toBe(`${signForLongitude(lonOf(noon, 'Sun')).name} Sun`);
    expect(text(noTimeTwoMoons)).not.toMatch(new RegExp(`${signBySlug('capricorn').name}|${signBySlug('aquarius').name}`));
  });

  it('never draws a rising sign for a chart without a birth time, even one that carries angles', () => {
    const odd: Chart = { ...known, input: { ...known.input, timeKnown: false } };
    const mirror = chartMirror(odd, 'self')!;
    expect(mirror.emblem.ascLon).toBeNull();
    expect(mirror.title).not.toMatch(/rising/);
    expect(mirror.sub).not.toMatch(/Born under/);
  });

  it("speaks of someone else's chart in the third person", () => {
    expect(chartMirror(known, 'other')!.kicker).toBe('Their sky at birth');
    for (const kind of ['sun', 'moon', 'rising'] as const) {
      expect(mirrorCue(kind, 'other')).not.toMatch(/\byou(r)?\b/i);
      expect(mirrorCue(kind, 'self')).toMatch(/\byou\b/i);
    }
    expect(text(known, 'other')).not.toMatch(/\byour?\b/i);
  });

  it('prints no date, time, degree or place, no dashes and no market words', () => {
    for (const chart of [known, noTimeOneMoon, noTimeTwoMoons]) {
      for (const subject of ['self', 'other'] as const) {
        const words = text(chart, subject);
        expect(words).not.toMatch(/\d/);
        expect(words).not.toMatch(/[\u2013\u2014]/);
        expect(words).not.toMatch(/token|crypto|market|price|buy|wallet/i);
      }
    }
    for (const subject of ['self', 'other'] as const) {
      for (const kind of ['sun', 'moon', 'rising'] as const) expect(mirrorCue(kind, subject)).not.toMatch(/[\u2013\u2014\d]/);
    }
  });
});

describe('ChartMirror on the page', () => {
  it('sets the kicker as the site kicker, never a mono-caps eyebrow', () => {
    expect(render(h(ChartMirror, { chart: known, subject: 'self' }))).toContain('<p class="kicker bc-mirror-kicker">Your sky at birth</p>');
    const rule = page.slice(page.indexOf('.bc-mirror-kicker {'), page.indexOf('}', page.indexOf('.bc-mirror-kicker {')));
    expect(rule).not.toMatch(/font-mono|uppercase|letter-spacing/);
  });

  it('gives the emblem a fixed box at every width', () => {
    expect(page).toMatch(/\.bc-mirror-emblem \{ flex: none; width: 88px; height: 88px; \}/);
    expect(page).toMatch(/\.bc-mirror-emblem \{ width: 64px; height: 64px; \}/);
    expect(page).toMatch(/\.bc-mirror-emblem > svg \{ display: block; width: 100%; height: 100%; \}/);
  });

  it('keeps the emblem out of the first load and shows the line only with the result it belongs to', () => {
    // Static, it would count against the /birth-chart/ first-load budget.
    expect(island).not.toMatch(/from '\.\/ChartMirror'|from '\.\/PersonalSkyEmblem'/);
    expect(island).toContain("createModuleLoader(() => import('./ChartMirror'))");
    expect(mirrorSource).toContain("from './PersonalSkyEmblem'");
    // English full charts only, waited for before the result is shown, and optional.
    expect(island).toContain("const mirrorReady = mode === 'full' && showsEnglishInterpretation\n        ? loadChartMirror().catch(() => null)");
    expect(island.indexOf('await mirrorReady')).toBeGreaterThan(-1);
    expect(island.indexOf('await mirrorReady')).toBeLessThan(island.indexOf('setChart(result)'));
    // The mobile reader already hides the duplicate emblem. It must not
    // construct it off screen, but all layouts without the reader keep it.
    const sheet = readFileSync(new URL('./chart-reveal-sheet.ts', import.meta.url), 'utf8');
    expect(sheet).toContain('.calc__result:has(.chart-reveal) > .bc-mirror-head { display: none; }');
    expect(island).toContain("{(!phoneWidth || !readerOffered) && mode === 'full' && locale === 'en' && mirror && <mirror.default chart={chart} subject={resultSubject} />}");
    // It reads the chart as the result's other lines do.
    expect(island).toContain("const resultSubject = subjectMode === 'other' || personName ? 'other' : 'self';");
    expect(island).toContain('<ResultOpening locale={locale} kind={resultSubject} />');
  });
});

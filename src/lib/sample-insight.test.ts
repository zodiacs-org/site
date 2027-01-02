import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAMPLE_PLACEMENTS } from './sample-chart';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const home = read('../pages/index.astro');
const measure = read('../home/HeroMeasure.astro');
const firstPaint = read('../home/home-first-paint.css');
const birthChart = read('../pages/birth-chart/index.astro');
const LINE = 'Feelings tend to arrive fast and honestly.';

describe('a line from the sample chart on the first screen', () => {
  it('quotes the sample chart\'s own Moon card, and names its sign', () => {
    const moon = SAMPLE_PLACEMENTS.find((placement) => placement.body === 'Moon')!;
    expect(moon.sign.name).toBe('Aries');
    // The Moon card further down /birth-chart/ says the same words.
    expect(birthChart).toContain(`<p>${LINE} A useful question for an Aries Moon in the fourth house`);
    for (const page of [home, birthChart]) expect(page).not.toMatch(/Sample chart[^<]*[\u2013\u2014]/u);
  });

  it('stands on the home hero between the words and the doors, held in place by the unseen copy', () => {
    expect(home).toContain(`example={{ label: 'Sample chart · Aries Moon', line: '${LINE}' }}`);
    expect(home).toContain(`<p class="hero__example" style={\`--sign:\${SIGNS[0].hue}\`}><span class="hero__example-k">Sample chart · Aries Moon</span><span class="hero__example-line">${LINE}</span></p>`);
    const words = home.slice(home.indexOf('<div class="hero__content">'));
    expect(words.indexOf('class="hero__sub"')).toBeLessThan(words.indexOf('class="hero__example"'));
    expect(words.indexOf('class="hero__example"')).toBeLessThan(words.indexOf('class="hero__ctas"'));
    // The unseen copy carries it in the same place, in the same boxes.
    expect(measure).toContain('<span class={`${block}__example`}><span class={`${block}__example-k`} data-label={example.label}></span><span class={`${block}__example-line`} data-label={example.line}></span></span>');
    expect(measure.indexOf('__sub`}')).toBeLessThan(measure.indexOf('__example`}'));
    expect(measure.indexOf('__example`}')).toBeLessThan(measure.indexOf('__ctas`}'));
    // Only the hero's own preloaded optional faces, so it is laid out once.
    expect(firstPaint).toMatch(/\.hero__example-k \{[^}]*font-family: 'Instrument Sans Hero'/su);
    expect(firstPaint).toMatch(/\.hero__example-line \{[^}]*font-family: 'EB Garamond Home'/su);
    expect(firstPaint).toMatch(/\.hero__example-k \{[^}]*display: block/su);
    expect(firstPaint).toMatch(/\.hero__example-line \{[^}]*display: block/su);
    // A visitor with a saved chart has their own, and the prepaint hides the sample before the first paint.
    expect(firstPaint).toContain(':root[data-home-returning="chart"] .hero__example { display: none; }');
  });

  it('stands above the form on /birth-chart/ until a chart of the reader\'s own is shown', () => {
    const main = birthChart.slice(birthChart.indexOf('<div class="bc-main" id="bc-form">'));
    expect(main.indexOf('class="bc-example"')).toBeGreaterThan(0);
    expect(main.indexOf('class="bc-example"')).toBeLessThan(main.indexOf('<ChartCalculator '));
    expect(main).toContain(`<span class="bc-example__k">Sample chart · {moon.sign.name} Moon</span><span class="bc-example__line">${LINE}</span>`);
    // Optional faces only: a late font keeps its local face rather than moving the form.
    expect(birthChart).toMatch(/\.bc-example__k \{[^}]*font-family: 'Instrument Sans Phase1'/u);
    expect(birthChart).toMatch(/\.bc-example__line \{[^}]*font-family: 'EB Garamond Phase1'/u);
    const tokens = read('../styles/tokens.css');
    for (const family of ['Instrument Sans Phase1', 'EB Garamond Phase1']) {
      expect(tokens).toMatch(new RegExp(`font-family: '${family}';[^}]*font-display: optional;`, 'u'));
    }
    // The reader's own chart and a shared chart take its place in the same frame.
    expect(birthChart).toContain('.bc-grid[data-chart-result] .bc-example,\n  html[data-chart-share-receiver] .bc-example { display: none; }');
    // While a chart opens it steps aside with the form.
    expect(read('../styles/chart-opening.css')).toContain('html[data-chart-opening] :is(.bc-main, .bc-aside, .bc-hero ~ *, .zfooter) { display: none; }');
  });
});

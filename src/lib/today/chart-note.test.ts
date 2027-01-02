import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Today's Moon ring draws the reader's own chart round its rim, with one line
 * to say so. That line shows for a saved chart and for a chart read on this
 * visit alone (data-visit-chart), which is never saved, so it names neither.
 */
const moon = readFileSync(new URL('../../components/TodayMoon.astro', import.meta.url), 'utf8');
const today = readFileSync(new URL('../../pages/today/index.astro', import.meta.url), 'utf8');

describe('the line under Today’s Moon ring', () => {
  it('says the outer symbols are the reader’s chart, saved or not', () => {
    expect(moon).toContain('<p class="moon-days__chart-note">Outer symbols mark your chart.</p>');
    const note = /<p class="moon-days__chart-note">([^<]*)<\/p>/u.exec(moon)![1];
    expect(note).not.toMatch(/saved/iu);
    expect(note).not.toMatch(/[\u2013\u2014]/u);
  });

  it('shows for a chart read on this visit as well as a saved one', () => {
    expect(moon).toContain(':global(:root[data-today-saved-chart]) .moon-days__chart-note { display: block; }');
    const sync = today.slice(today.indexOf('var syncPrivateProfileHint = function () {'));
    expect(sync).toMatch(/if \(document\.documentElement\.hasAttribute\('data-visit-chart'\)\) \{\s*document\.documentElement\.setAttribute\('data-today-saved-chart', ''\);/u);
  });
});

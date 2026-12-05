import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPersonalSkyWeather } from '../../lib/today/sky-weather';
import { datedEditionText } from '../../lib/edition-freshness';
import type { TodayNatalPoint } from '../../lib/today/contacts';
import { TodayWeather } from './TodayWeather';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const NATAL: TodayNatalPoint[] = [{ body: 'Sun', lon: 100 }, { body: 'Moon', lon: 245 }];
const DATES = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];

function outlook(peakIndex: number) {
  return buildPersonalSkyWeather(NATAL, DATES.map((date, index) => ({
    date,
    bodies: index === peakIndex ? [{ body: 'Venus', lon: 100 }] : index === 1 ? [{ body: 'Mars', lon: 102 }] : [],
  })));
}

const markup = (peakIndex = 2) => render(h(TodayWeather, { weather: outlook(peakIndex) }));
/** What the edition guard can see: everything outside the current-only spans. */
const datedView = (html: string) => html.replace(/<span data-edition-current-only[^>]*>[^<]*<\/span>/gu, '');

describe('five-day outlook', () => {
  it('is a tab list with one selected day in the tab order and a labelled panel', () => {
    const html = markup();
    expect(html).toContain('role="tablist" aria-label="Five days for your chart"');
    expect(html.match(/role="tab"/gu)).toHaveLength(5);
    expect(html.match(/aria-selected="true"/gu)).toHaveLength(1);
    expect(html.match(/aria-selected="false"/gu)).toHaveLength(4);
    expect(html.match(/tabindex="0"/gu)).toHaveLength(2); // the selected day and the panel
    expect(html.match(/tabindex="-1"/gu)).toHaveLength(4);
    expect(html.match(/aria-controls="today-weather-panel"/gu)).toHaveLength(5);
    expect(html).toContain('role="tabpanel" id="today-weather-panel" aria-labelledby="today-weather-tab-0"');
    expect(html).toContain('<p class="sr-only" role="status"></p>');
    for (const date of DATES) expect(html).toContain(`data-weather-day="${date}"`);
  });

  it('names the reminder by its date and keeps the visible words in that name', () => {
    const html = markup();
    expect(html).toContain('aria-label="Remind me on Thursday, December 3"');
    expect(html).toMatch(/<span>Remind me<\/span><\/button>/u);
    expect(html).toContain('type="button"');
  });

  it('says Today only while the edition is current, and nothing the edition guard would rewrite', () => {
    const html = markup(0);
    expect(html).toContain('<span data-edition-current-only="true">Today</span><span data-edition-dated-only="true">Thu</span>');
    expect(html).toContain('Peak <span data-edition-current-only="true">today</span><span data-edition-dated-only="true">on Thursday</span>');
    const outside = datedView(html);
    const text = outside.replace(/<[^>]+>/gu, ' ');
    expect(text).not.toMatch(/\btoday\b/iu);
    expect(datedEditionText(text, '2026-12-03')).toBe(text);
    for (const [, value] of outside.matchAll(/(?:aria-label|title)="([^"]*)"/gu)) {
      expect(datedEditionText(value, '2026-12-03')).toBe(value);
    }
  });

  it('shows the window, the peak and the selected day', () => {
    const html = markup(2);
    expect(html).toContain('Dec 3 to Dec 7');
    expect(html).toContain('Peak on Saturday');
    expect(html).toContain('A quiet day for your chart');
    expect(html).toContain('No major contact within 3° of exact');
    expect(render(h(TodayWeather, { weather: buildPersonalSkyWeather(NATAL, DATES.map((date) => ({ date, bodies: [] }))) })))
      .toContain('All quiet');
  });

  it('opens the selected day with its plain reading and a closed native disclosure for the noon contact', () => {
    const html = markup(0);
    const receipt = 'Venus conjunction natal Sun · 0.0° from exact';
    const details = html.match(/<details class="today-weather__details">[\s\S]*?<\/details>/u)?.[0];
    expect(details).toContain('<summary>See the calculation</summary>');
    expect(details).toContain(receipt);
    const visible = html.replace(details!, '');
    expect(visible).toContain('Venus sits on your sense of self');
    expect(visible).not.toContain(receipt);
  });

  it('keeps no motion, no long dashes and no request in the strip', () => {
    const source = read('./TodayWeather.tsx');
    for (const forbidden of [['data', 'enter'].join('-'), 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'localStorage', 'animation', 'transition']) {
      expect(source, forbidden).not.toContain(forbidden);
    }
    expect(markup()).not.toMatch(/[\u2013\u2014]/u);
    expect(source).toContain('URL.revokeObjectURL(href)');
    expect(source).toContain("type: 'text/calendar;charset=utf-8'");
  });
});

describe('five-day outlook geometry', () => {
  const page = read('../../pages/today/index.astro');
  const brief = read('./TodayBrief.tsx');
  const rule = (selector: string, css = page) => css.match(new RegExp(`\\n  ${selector.replace(/[.[\]()]/gu, '\\$&')} \\{([^}]*)\\}`, 'u'))?.[1] ?? '';

  it('loads the strip only with the saved-chart comparison, from positions the page carries', () => {
    expect(brief).toContain("hasWeatherWindow ? import('./TodayWeather').catch(() => null) : null");
    expect(page).toContain('upcomingDays={upcomingDays}');
    expect(page).toContain('weatherSamples={weatherSamples}');
    expect(brief).not.toMatch(/from '\.\/TodayWeather'/u);
    expect(brief.replace(/^import type .*;$/gmu, '')).not.toMatch(/from '\.\.\/\.\.\/lib\/today\/sky-weather(?:-samples)?'/u);
  });

  it('paints the same closed height before and after the comparison resolves', () => {
    expect(brief).toContain('const weatherPlaceholder = <div class="today-weather today-weather--placeholder" aria-hidden="true" />;');
    expect(brief.match(/\{hasWeatherWindow && weatherPlaceholder\}/gu)).toHaveLength(1);
    expect(brief).toContain(': weatherPlaceholder)}');
    const box = rule('.today-weather');
    expect(box).toContain('grid-template-rows: 2.75rem 4.125rem minmax(5.75rem, auto);');
    expect(box).not.toMatch(/\b(?:min-|max-)?(?:block-size|height)\s*:/u);
    expect(page).toContain('.today-weather--placeholder { visibility: hidden; }');
    expect(page).toMatch(/@media \(max-width: 640px\) \{\s*\.today-weather \{ grid-template-rows: 2\.75rem 4\.125rem minmax\(7\.125rem, auto\); \}\s*\.today-weather__panel \{ grid-template-rows: 1\.125rem 2\.75rem auto; \}/u);
    expect(rule('.today-weather__panel')).toContain('grid-template-rows: 1.125rem 1.375rem auto;');
    // Three rows in flow (head, days, panel); the status line is visually hidden and out of flow.
    const component = read('./TodayWeather.tsx');
    expect(component.match(/^ {6}<(?:div|p) class="[^"]*"/gmu)).toEqual([
      '      <div class="today-weather__head"',
      '      <div class="today-weather__days"',
      '      <div class="today-weather__panel"',
      '      <p class="sr-only"',
    ]);
  });

  it('gives every day and the reminder a 44px target and a visible focus ring', () => {
    expect(rule('.today-weather__ics::after')).toContain('inset: -0.25rem 0;');
    expect(rule('.today-weather__ics')).toContain('min-block-size: 2.25rem;');
    expect(page).toMatch(/@media \(max-width: 359px\) \{[^}]*\}[^}]*\}\s*\.today-weather__days \{ gap: 0\.1875rem; \}/u);
    expect(page).toMatch(/\.today-weather :is\(\.today-weather__ics, \.today-weather__day, \.today-weather__panel\):focus-visible \{\s*outline: 2px solid var\(--ink-0\);/u);
    expect(page).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\.today-weather__ics \{ transition: none; \}[\s\S]*?:active \{ transform: none; \}/u);
  });
});

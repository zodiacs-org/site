import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileChartHandoffFragment, stashChartHandoff, stashDateHandoff } from './chart-handoff';
import { PROFILE_ACCESS_WAIT_MS } from './account-v2/profile-access-request';
import { CHART_CHECK_WAIT_MS, CHART_OPENING_LIMIT_MS, chartIsOpening, endChartOpening, markChartOpening } from './chart-opening';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const birth = { date: '1990-06-15', time: '14:30', timeKnown: true, lat: 0, lon: 0, tz: 'UTC', place: 'Synthetic place', houseSystem: 'whole' as const };

describe('the place of a chart on its way', () => {
  const marks = new Set<string>();
  const kept = new Map<string, string>();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    vi.stubGlobal('document', { documentElement: {
      setAttribute: (name: string) => { marks.add(name); }, removeAttribute: (name: string) => { marks.delete(name); },
      hasAttribute: (name: string) => marks.has(name),
    } });
    vi.stubGlobal('sessionStorage', {
      get length() { return kept.size; }, key: (index: number) => [...kept.keys()][index] ?? null,
      getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); },
      removeItem: (key: string) => { kept.delete(key); },
    });
  });
  afterEach(() => { marks.clear(); kept.clear(); vi.unstubAllGlobals(); vi.useRealTimers(); });

  /** What the page does before its form is parsed, with the words the page is given. */
  const opens = (fragment: string | null) => {
    marks.clear();
    vi.stubGlobal('window', { location: { hash: fragment ? `#${fragment}` : '' } });
    new Function(`(${markChartOpening.toString()})(${CHART_OPENING_LIMIT_MS});`)();
    return marks.has('data-chart-opening');
  };

  // The links come from the functions that write them, so a new form of either has to be met here too.
  it.each([
    ['a saved chart', () => profileChartHandoffFragment(id), true],
    ['a saved chart to practise with', () => profileChartHandoffFragment(id, { practice: true }), true],
    ['a chart from another tool', () => stashChartHandoff(birth), true],
    ['someone else’s chart from another tool', () => stashChartHandoff(birth, { subjectMode: 'other', mine: { kind: 'saved', id }, mineProfileOrigin: true }), true],
    ['a date with no place, which needs the form', () => stashDateHandoff('1990-06-15', '14:30'), false],
    ['a key already used', () => `h=${'0'.repeat(32)}`, false],
    ['the plain page', () => null, false],
    ['a saved chart whose id is not one', () => 'profileChartId=nothing', false],
    ['an old shared link, which has its own layout', () => 'c=abc', false],
    ['the reader’s own details, to edit', () => 'edit-details', false],
  ])('is held for %s: %#', (_label, fragment, held) => { expect(opens(fragment())).toBe(held); });

  it('is not held in a tab whose storage cannot be read', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new DOMException('Denied', 'SecurityError'); } });
    expect(opens(`h=${'0'.repeat(32)}`)).toBe(false);
  });

  it('is given up by the calculator, or after the limit when the calculator never starts', () => {
    expect(opens(profileChartHandoffFragment(id))).toBe(true);
    expect(chartIsOpening()).toBe(true);
    endChartOpening(); expect(marks.size).toBe(0); expect(chartIsOpening()).toBe(false);
    expect(opens(profileChartHandoffFragment(id))).toBe(true);
    vi.advanceTimersByTime(CHART_OPENING_LIMIT_MS - 1); expect(marks.size).toBe(1);
    vi.advanceTimersByTime(1); expect(marks.size).toBe(0);
    // A check that outlasts a save's own wait is still waited for, and its answer comes before the
    // limit also where the calculator needs ten seconds to start.
    expect(CHART_CHECK_WAIT_MS).toBeGreaterThan(PROFILE_ACCESS_WAIT_MS);
    expect(CHART_OPENING_LIMIT_MS - CHART_CHECK_WAIT_MS).toBeGreaterThanOrEqual(10_000);
  });

  it.each(['../pages/birth-chart/index.astro', '../components/localized/LocalizedBirthChart.astro'])('comes before the form in %s', (path) => {
    const page = read(path), hero = page.slice(page.indexOf('<div class="kwrap bc-grid">'));
    expect(hero.match(/<ChartOpening /g)).toHaveLength(1);
    expect(hero.indexOf('<ChartOpening ')).toBeGreaterThan(hero.indexOf('class="bc-lede"'));
    expect(hero.indexOf('<ChartOpening ')).toBeLessThan(hero.indexOf('<div class="bc-main"'));
  });

  it('takes a whole screen, with the form, the sample and everything below them out of the page', () => {
    const shown = new Map<string, Record<string, string>>();
    postcss.parse(read('../styles/chart-opening.css')).walkRules((rule) => {
      if (rule.parent?.type === 'atrule') return;
      const style: Record<string, string> = {};
      rule.walkDecls((declaration) => { style[declaration.prop] = declaration.value; });
      shown.set(rule.selector, { ...shown.get(rule.selector), ...style });
    });
    expect(shown.get('.chart-opening')).toEqual({ display: 'none' });
    expect(shown.get('html[data-chart-opening] .chart-opening')).toMatchObject({ display: 'block', 'min-height': '100svh' });
    expect(shown.get('html[data-chart-opening] :is(.bc-main, .bc-aside, .bc-hero ~ *, .zfooter)')).toEqual({ display: 'none' });
    expect(read('../components/ChartOpening.astro')).toContain("import openingCss from '../styles/chart-opening.css?raw';");
  });
});

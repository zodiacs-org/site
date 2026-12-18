import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FUNNEL_EVENTS } from './events';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const squeeze = (text: string) => text.replace(/\s+/gu, ' ');

function sources(directory: string): string[] {
  return readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('._') && /\.(?:astro|tsx?|mjs|js)$/u.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split('\\').join('/'));
}

describe('the pages that count', () => {
  it('send each word from its own page, through countFunnel, and from nowhere else', () => {
    const calls = new Map<string, string[]>();
    for (const path of sources('src').filter((file) => !/\.test\.|\.spec\./u.test(file) && !file.startsWith('src/lib/funnel/'))) {
      const source = read(path);
      const words = [...source.matchAll(/countFunnel\('([a-z_0-9]+)'\)/gu)].map((match) => match[1]);
      if (words.length) calls.set(path, words);
      expect(source, path).not.toMatch(/funnel\/counter['"]/u);
      expect(source, path).not.toContain('/api/funnel/count');
    }
    expect(Object.fromEntries(calls)).toEqual({
      'src/islands/ChartCalculator.tsx': ['chart_started', 'chart_completed', 'chart_saved_local'],
      'src/islands/ProfileDashboard.tsx': ['profile_opened_with_save'],
      'src/islands/today/TodayBrief.tsx': ['return_today_d2_d7'],
    });
    expect([...calls.values()].flat().sort()).toEqual([...FUNNEL_EVENTS].sort());
  });

  it('count the birth chart only as the English full calculator, and only results the form calculated', () => {
    const calculator = read('src/islands/ChartCalculator.tsx');
    expect(calculator).toContain("const countsFunnel = mode === 'full' && locale === 'en';");
    expect(calculator).toContain('onInput={countChartStart}');
    expect(calculator).toContain('onSubmitCapture={countChartStart}');
    expect(calculator).toContain("if (countsFunnel && chart && !fromLink) countFunnel('chart_completed');");
    expect(calculator).toContain("if (countsFunnel && saved === 'saved') countFunnel('chart_saved_local');");
    // Only the English birth chart page mounts the full calculator in English.
    const mounts = sources('src').filter((file) => file.endsWith('.astro'))
      .flatMap((file) => [...read(file).matchAll(/<ChartCalculator\b[^>]*>/gu)].map((match) => [file, match[0]] as const))
      .filter(([, tag]) => /mode="full"/u.test(tag) && !/locale=/u.test(tag));
    expect(mounts.map(([file]) => file)).toEqual(['src/pages/birth-chart/index.astro']);
    const dashboard = read('src/islands/ProfileDashboard.tsx');
    expect(dashboard).toContain('const hasSavedChart = ready && charts.length > 0;');
    expect(dashboard).toContain("if (hasSavedChart && locale === 'en') countFunnel('profile_opened_with_save');");
  });

  it('load the counter only through a switch that the build folds away', () => {
    const trigger = read('src/lib/funnel/count.ts');
    expect(trigger).toContain("if (import.meta.env.PUBLIC_FUNNEL_COUNTERS_ENABLED !== '1') return;");
    expect(trigger).toContain("void import('./counter')");
    expect(trigger).not.toMatch(/^import (?!type )/mu);
  });
});

describe('the privacy page', () => {
  const page = read('src/pages/privacy/index.astro');
  const start = page.indexOf('{funnelCountsEnabled && (');
  const block = squeeze(page.slice(start, page.indexOf(')}', start)));

  it('describes the five counts, what a request carries and what this browser keeps, only while the switch is on', () => {
    expect(page).toContain("const funnelCountsEnabled = (import.meta.env.PUBLIC_FUNNEL_COUNTERS_ENABLED ?? process.env.PUBLIC_FUNNEL_COUNTERS_ENABLED) === '1';");
    expect(start).toBeGreaterThan(page.indexOf('<h2>Hosting, logs, and analytics</h2>'));
    expect(start).toBeLessThan(page.indexOf('<h2>Cookies</h2>'));
    for (const word of FUNNEL_EVENTS) expect(block).toContain(word);
    for (const phrase of [
      'one word and nothing else',
      'two to seven days after this browser first saved a chart there',
      "adds one to that word's total for the day, in UTC, and keeps only the totals",
      'The request carries no cookie, referring page, birth detail, sign, name, email address or chart, and no identifier for you, this browser or the visit.',
      'Our code neither reads nor stores your IP address or browser details for it',
      "it appears in our host's routine logs",
      'use a first-party counter',
      'The counter sets no cookies.',
      'this browser keeps the UTC day, the steps it tried to send that day, the day it first saved a chart and whether it tried to send the return',
      'If a request fails, the browser does not retry it, even for the one-time return.',
      'That record is never sent.',
    ]) expect(block).toContain(phrase);
    expect(block).not.toMatch(/[–—]/u);
    expect(block).not.toMatch(/\b(?:token|crypto|wallet|market)\b/iu);
  });

  // The page took 7 December 2026 for this paragraph, 8 December 2026 for a later sentence on the 2027 almanac,
  // 10 December for the signs this browser remembers and 16 December for codes during a sales pause.
  it('is dated 16 December 2026, in its schema and in the sitemap', () => {
    expect(page).toContain("const updated = '16 December 2026';");
    expect(page).toContain("const modifiedAt = '2026-12-16T00:00:00.000Z';");
    const sitemap = read('src/pages/sitemap.xml.ts');
    const evergreen = sitemap.slice(0, sitemap.indexOf('function getLastmod('));
    expect(evergreen).toContain("['/privacy/', '2026-12-07'] as const,");
    expect(evergreen).toContain("['/privacy/', '2026-12-08'] as const,");
    expect(evergreen.lastIndexOf("['/privacy/', '")).toBe(evergreen.indexOf("['/privacy/', '2026-12-16'] as const,"));
  });
});

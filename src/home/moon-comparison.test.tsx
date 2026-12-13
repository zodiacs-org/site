import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import { bodyLongitude } from '../lib/engine/full';
import { distance, moonChange, readPair } from './moon-comparison';
import { MoonChangeView } from '../islands/MoonComparison';

describe('two noon readings', () => {
  const pair = { date: '2026-12-13', from: bodyLongitude('Moon', new Date('2026-12-12T12:00Z')), to: bodyLongitude('Moon', new Date('2026-12-13T12:00Z')) };
  it('compares real public positions, with an optional fixed point', () => {
    expect(readPair(JSON.stringify(pair))).toEqual(pair);
    const result = moonChange(pair, 298.37);
    expect(result.headline).toBe('The Moon moved into Aquarius');
    expect(result.delta).toBeCloseTo(11.81, 1);
    expect(result.marker).toBeGreaterThan(0);
    expect(result.marker).toBeLessThan(.1);
    expect(moonChange(pair, 200).marker).toBeNull();
    expect(distance(359, 1)).toBe(2);
  });
  it('uses the edition at year boundaries and handles a same-sign day', () => {
    const p = { date: '2027-01-01', from: 359, to: 11 };
    expect(moonChange(p, 0).labels).toEqual(['31 Dec 2026', '1 Jan 2027']);
    expect(moonChange(p, 0).delta).toBe(12);
    expect(moonChange({ ...p, from: 1 }, null).headline).toContain('10.0° through Aries');
  });
  it('never assumes a previous visit or attributes an uncertain Sun', () => {
    const markup = render(<MoonChangeView pair={pair} sun={null} />);
    expect(markup).toContain('12 Dec 2026');
    expect(markup).toContain('13 Dec 2026');
    expect(markup).not.toMatch(/your Sun|birth Sun|yesterday|last visit|today/i);
    expect(markup).toContain('Noon UTC');
  });
  it('keeps the comparison stylesheet on the English Home page', () => {
    const entry = readFileSync(new URL('./HomeReturningPrepaint.astro', import.meta.url), 'utf8');
    const island = readFileSync(new URL('../islands/MoonComparison.tsx', import.meta.url), 'utf8');
    expect(entry).toContain('MoonComparison.css?inline');
    expect(entry).toContain('<style is:inline set:html={comparisonCss}>');
    expect(island).not.toContain('MoonComparison.css');
  });
  it('drops bad or missing inputs', () => {
    for (const raw of [null, '{', '{}', ...[{date:'2026-02-30'}, {from: -1}, {to: pair.from}, {to: '4'}].map(v => JSON.stringify({...pair,...v}))])
      expect(readPair(raw)).toBeNull();
  });
});

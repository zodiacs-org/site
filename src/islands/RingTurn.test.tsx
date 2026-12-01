import { readFileSync } from 'node:fs';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { tiltedRingCircles } from '../lib/brand-lockup.mjs';
import RingTurn, { ringFront } from './RingTurn';

const restingCircles = (markup: string) => markup.match(/<circle [^>]*?\/?>(?:<\/circle>)?/g)?.join('') ?? '';
const normal = (circles: string) => circles.replace(/\s*\/?>(?:<\/circle>)?/g, '/>');

describe('the Sun card\'s ring at rest', () => {
  it('is the lockup\'s ring turned to the settled Sun sign, decorative and sized up front', () => {
    const front = ringFront([{ body: 'Sun', lon: 135 }], true);
    const markup = render(h(RingTurn, { front, width: 42 }));
    expect(front).toBe('leo');
    expect(normal(restingCircles(markup))).toBe(tiltedRingCircles('leo'));
    expect(markup).toContain('data-ring-front="leo"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('width="42"');
    expect(markup).toContain('height="24"');
  });

  it('keeps the brand\'s ring when the chart does not settle the Sun sign', () => {
    // No birth time, the Sun half a degree from Virgo.
    const front = ringFront([{ body: 'Sun', lon: 149.5 }], false);
    const markup = render(h(RingTurn, { front, width: 42 }));
    expect(front).toBeNull();
    expect(normal(restingCircles(markup))).toBe(tiltedRingCircles(null));
    expect(markup).toContain('data-ring-front="brand"');
  });

  it('shows a sign and nothing about the birth', () => {
    const markup = render(h(RingTurn, { front: 'capricorn', width: 42 }));
    expect(markup).not.toMatch(/\d{4}-\d{2}-\d{2}|aria-label|<title|<text/);
  });

  it('is on the full chart\'s Sun card only, with the settled sign', () => {
    const source = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');
    expect(source).toContain("RingTurn.ringFront(chart.bodies, chart.input.timeKnown)");
    expect(source).toMatch(/kind === 'sun' && mode === 'full' && RingTurn && \(\s*<RingTurn\.default key=\{resultCount\} front=\{ringSign\}/);
    expect(source.match(/<RingTurn\.default/g)).toHaveLength(1);
  });
});

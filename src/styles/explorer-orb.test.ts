import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The orb beside an aspect's name in the chart inspector (Inspector.tsx): a quieter label that still reads at 4.5:1. */

const explorer = readFileSync(new URL('./explorer.css', import.meta.url), 'utf8');
const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
const token = (name: string): number[] => {
  const value = new RegExp(`${name}:\\s*([^;]+);`, 'u').exec(tokens)![1].trim();
  return value.startsWith('var(') ? token(/var\((--[\w-]+)\)/u.exec(value)![1]) : hex(value);
};
const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (rgb: number[]) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const over = (under: number[], tint: number[], share: number) => under.map((value, i) => value * (1 - share) + tint[i] * share);

describe('the orb beside an aspect in the chart inspector', () => {
  it('reads at 4.5:1 or more on its chip, at rest and under the pointer, on either end of the panel', () => {
    const colour = /\.insp__orb \{ color: var\((--[\w-]+)\); \}/u.exec(explorer)![1];
    expect(colour).toBe('--muted');
    const rest = Number(/\.insp__chip \{[^}]*background: color-mix\(in oklab, var\(--sign, var\(--accent\)\) (\d+)%, transparent\);/u.exec(explorer)![1]) / 100;
    const hover = Number(/\.insp__chip:hover \{[^}]*background: color-mix\(in oklab, var\(--sign, var\(--accent\)\) (\d+)%, transparent\);/u.exec(explorer)![1]) / 100;
    expect([rest, hover]).toEqual([0.08, 0.15]);
    // The panel runs from --void-2 to --void-1 (.insp); an aspect's chip is tinted with --accent.
    for (const panel of ['--void-2', '--void-1']) {
      for (const share of [rest, hover]) {
        expect(ratio(token(colour), over(token(panel), token('--accent'), share)), `${panel} ${share}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

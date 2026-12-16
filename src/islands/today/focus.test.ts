import { describe, expect, it } from 'vitest';
import { focusFor, editionArt } from './focus';

describe('mobile daily reading', () => {
  const reading = { natal: 'Midheaven', transiting: 'Jupiter', type: 'trine' } as const;
  it('explains the planet, angle and part of the chart independently', () => {
    const easy = focusFor(reading);
    expect(easy.why).toContain('Jupiter');
    expect(easy.why).toContain('Midheaven');
    expect(easy).not.toEqual(focusFor({ ...reading, type: 'square' }));
    expect(easy).not.toEqual(focusFor({ ...reading, natal: 'Mercury' }));
    expect(easy).not.toEqual(focusFor({ ...reading, transiting: 'Saturn' }));
    expect(easy).not.toEqual(focusFor({ ...reading, type: 'sextile' }));
  });
  it('states the threshold only on quiet dates', () => {
    expect(focusFor().why).toContain('3°');
    expect(focusFor({ ...reading, natal: 'unknown' }).why).not.toContain('3°');
  });
  it('avoids claiming exact timing from a noon snapshot', () => {
    expect(JSON.stringify(focusFor(reading))).not.toContain('exact');
  });
  it('uses different public artwork for each swipe, independent of the chart', () => {
    const art = [0, 1, 2].map((i) => editionArt('2026-12-16', i));
    expect(new Set(art).size).toBe(3);
    for (const url of art) expect(url).toMatch(/^\/assets\/art\/[a-z-]+-1200\.webp$/);
  });
});

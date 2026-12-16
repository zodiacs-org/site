import { describe, expect, it } from 'vitest';
import { focusFor, editionArt, reflections } from './focus';

describe('mobile reflection cards', () => {
  it('changes the prompt when the contact changes', () => {
    const easy = focusFor({ natal: 'Midheaven', type: 'trine' });
    expect(easy).not.toEqual(focusFor({ natal: 'Midheaven', type: 'square' }));
    expect(easy).not.toEqual(focusFor({ natal: 'Mercury', type: 'trine' }));
  });
  it('has a quiet fallback, with no inferred placement', () => {
    expect(focusFor()).toEqual(focusFor({ natal: 'unknown', type: 'sextile' }));
  });
  it('combines repeated advice and keeps each reason in the deck', () => {
    const first = { natal: 'Moon', type: 'square' } as const;
    const second = { natal: 'Moon', type: 'opposition' } as const;
    const cards = reflections([first, { natal: 'Sun', type: 'trine' }, second]);
    expect(cards).toHaveLength(2);
    expect(cards[0].reasons).toEqual([first, second]);
    expect(reflections([])).toEqual([{ focus: focusFor(), reasons: [] }]);
  });
  it('uses different public artwork for each swipe, independent of the chart', () => {
    const art = [0, 1, 2].map(i => editionArt('2026-12-16', i));
    expect(new Set(art).size).toBe(3);
    for (const url of art) expect(url).toMatch(/^\/assets\/art\/[a-z-]+-1200\.webp$/);
  });
});

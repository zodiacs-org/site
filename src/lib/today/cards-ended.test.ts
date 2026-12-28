import { describe, expect, it } from 'vitest';
import { bootTodayCards } from './cards.mjs';

// The exact chart's line under the row (ZOD-470) shows once the ending card
// has been in view, at the same moment the day counts as read. A stand-in
// page: the cards' data, the cards with one row and its ending card, and an
// IntersectionObserver whose callback the test calls itself.
function page() {
  const attributes = new Map<string, string>();
  const stored = new Map<string, string>();
  const callbacks: Array<(entries: Array<{ isIntersecting: boolean; intersectionRatio: number }>) => void> = [];
  const row = {};
  const end = { parentElement: row };
  const wrap = {
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    hasAttribute: (name: string) => attributes.has(name),
    addEventListener: () => {},
    closest: () => null,
    querySelectorAll: (selector: string) => (selector === '.today-cards__end' ? [end] : []),
  };
  const doc = {
    documentElement: { getAttribute: () => null },
    getElementById: (id: string) => (id === 'today-cards-data'
      ? { textContent: JSON.stringify({ newMoons: [], fullMoons: [], events: [] }) }
      : null),
    querySelector: (selector: string) => (selector === '[data-today-cards]' ? wrap : null),
  };
  class Observer {
    constructor(callback: (typeof callbacks)[number], options: { root: unknown }) {
      expect(options.root).toBe(row);
      callbacks.push(callback);
    }
    observe(target: unknown) {
      expect(target).toBe(end);
    }
  }
  const win = {
    IntersectionObserver: Observer,
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
    matchMedia: () => ({ matches: false }),
  };
  bootTodayCards(doc as unknown as Document, win as unknown as Window & typeof globalThis);
  return { wrap, stored, see: (entry: { isIntersecting: boolean; intersectionRatio: number }) => callbacks.forEach((callback) => callback([entry])) };
}

describe('the line that offers the exact chart', () => {
  it('stays hidden while the reading is open, and the day is not yet read', () => {
    const { wrap, stored } = page();
    expect(wrap.hasAttribute('data-today-cards-ended')).toBe(false);
    expect(stored.size).toBe(0);
  });

  it('stays hidden while only the ending card\'s edge shows beside the third card', () => {
    const { wrap, see } = page();
    see({ isIntersecting: true, intersectionRatio: 0.2 });
    see({ isIntersecting: false, intersectionRatio: 0 });
    expect(wrap.hasAttribute('data-today-cards-ended')).toBe(false);
  });

  it('shows once the ending card is in view, as the day counts as read', () => {
    const { wrap, stored, see } = page();
    see({ isIntersecting: true, intersectionRatio: 0.6 });
    expect(wrap.hasAttribute('data-today-cards-ended')).toBe(true);
    expect([...stored.keys()]).toEqual(['zodiacs.today.v1']);
  });
});

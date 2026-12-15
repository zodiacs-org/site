import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SIGNS } from '../lib/signs';

const css = readFileSync(new URL('./today-sign-trace.css', import.meta.url), 'utf8');
it('gives each active sign one decorative mask and no additional fetch', () => {
  for (const { slug } of SIGNS) {
    expect(css).toContain('.today-sign-reading[data-today-sun-sign="' + slug + '"]');
    expect(css).toContain('.today-cards__row[data-sign="' + slug + '"]');
  }
  const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map(m => m[1]);
  expect(new Set(urls).size).toBe(12);
  expect(urls.every(url => url.startsWith('data:image/svg+xml,'))).toBe(true);
});
it('keeps the overlay in the picture, away from Send and all gestures', () => {
  expect(css).toContain('.today-sign-reading__icon::after');
  expect(css).toContain('.today-cards__who::after');
  expect(css).not.toMatch(/(today-sign-reading--compact|today-cards__end)\)?::after/);
  expect(css).toContain('pointer-events: none');
  expect(css).toContain(':first-child:not(.today-cards__end)');
  expect(css).not.toMatch(/infinite|transition:|touch-action|font-family|clip-path/);
  expect(css.split('prefers-reduced-motion: no-preference')[0]).not.toContain('animation:');
});

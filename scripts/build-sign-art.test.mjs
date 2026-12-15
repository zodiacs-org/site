import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const script = readFileSync(new URL('./build-vespro-panels.mjs', import.meta.url), 'utf8');
const size = (file) => statSync(new URL(`../public/assets/${file}`, import.meta.url)).size;

describe('the sign paintings', () => {
  // The 720px painting is the first picture a phone paints on a sign's guide
  // and horoscope pages. Above about 33 KB it costs those pages a further
  // round trip on the connection the Lighthouse gate measures.
  it('keeps each phone-size painting under the ceiling its generator holds it to', () => {
    const ceiling = Number(script.match(/const PHONE_PAINTING_MAX_BYTES = ([\d_]+);/)?.[1].replaceAll('_', ''));
    expect(ceiling).toBeGreaterThan(20_000);
    expect(ceiling).toBeLessThanOrEqual(33_000);
    for (const sign of SIGNS) expect(size(`sign-art/${sign}-720.webp`), sign).toBeLessThanOrEqual(ceiling);
  });

  it('publishes every picture the generator names', () => {
    for (const sign of SIGNS) {
      for (const file of [`sign-art/${sign}-1200.webp`, `sign-card/${sign}-720.webp`, `sign-card/${sign}-dial-900.webp`, `sign-card/${sign}-figure-720.webp`]) {
        expect(size(file), file).toBeGreaterThan(5_000);
      }
    }
  });
});

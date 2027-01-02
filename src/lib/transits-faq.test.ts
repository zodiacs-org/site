import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bodyLongitude } from './engine/full';

/*
 * The /transits/ questions say how far an untimed chart's Moon can sit from
 * where it really was: it is computed for midday, and a birth can fall up to
 * twelve hours either side of it. The Moon covers more than six degrees in
 * half a day whenever it moves fast, so the answer names the fastest case.
 */
const page = readFileSync(new URL('../pages/transits/index.astro', import.meta.url), 'utf8');

const arc = (from: number, to: number) => ((to - from) % 360 + 540) % 360 - 180;

describe('the /transits/ answer about an untimed Moon', () => {
  it('names the Moon’s fastest half day, about seven and a half degrees', () => {
    let most = 0;
    let least = Infinity;
    // Every 6 hours through 2026 and 2027: the Moon's motion over the twelve hours after each instant.
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1); t += 6 * 3600_000) {
      const half = Math.abs(arc(bodyLongitude('Moon', new Date(t)), bodyLongitude('Moon', new Date(t + 12 * 3600_000))));
      most = Math.max(most, half);
      least = Math.min(least, half);
    }
    expect(least).toBeGreaterThan(5.5);
    expect(most).toBeGreaterThan(7.25);
    expect(most).toBeLessThan(7.75);
    expect(page).toContain('without a time it is computed for midday and can sit up to about seven and a half degrees off, so Moon transits near the edge of the orb are uncertain.');
    expect(page).not.toContain('six degrees');
  });
});

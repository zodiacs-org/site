import { render } from 'preact-render-to-string';
import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { computeBodies } from '../engine/full';
import StillWheel from './StillWheel';
import Wheel from './Wheel';
import { spreadApart } from './spread';

const PLANETS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const skyOn = (day: number) => computeBodies(new Date(Date.UTC(2026, 11, 1 + day, 12)))
  .filter(({ body }) => PLANETS.has(body)).map(({ body, lon }) => ({ body, lon }));
const between = (a: number, b: number) => ((b - a) % 360 + 540) % 360 - 180;

describe('the planets of a still wheel', () => {
  it('keeps every two apart on any day, in the order they stand, near their true places', () => {
    for (let day = 0; day < 365 * 6; day += 3) {
      const sky = skyOn(day);
      const at = spreadApart(sky, 13);
      const drawn = sky.map(({ body }) => at.get(body)!).sort((a, b) => a - b);
      drawn.forEach((place, index) => {
        const gap = ((drawn[(index + 1) % drawn.length] - place) % 360 + 360) % 360;
        expect(gap, `day ${day}`).toBeGreaterThan(12.99);
      });
      const order = (of: (body: string) => number) => {
        const names = sky.map(({ body }) => body).sort((a, b) => of(a) - of(b));
        const sun = names.indexOf('Sun');
        return [...names.slice(sun), ...names.slice(0, sun)].join(' ');
      };
      expect(order((body) => at.get(body)!)).toBe(order((body) => sky.find((entry) => entry.body === body)!.lon));
      for (const { body, lon } of sky) expect(Math.abs(between(lon, at.get(body)!)), `${body}, day ${day}`).toBeLessThan(40);
    }
  });

  it('leaves alone what already has room', () => {
    const sky = [{ body: 'Sun', lon: 359 }, { body: 'Moon', lon: 20 }, { body: 'Mars', lon: 180 }];
    for (const { body, lon } of sky) expect(between(lon, spreadApart(sky, 13).get(body)!)).toBeCloseTo(0, 9);
    // Two at one spot over the start of the zodiac move half the room each way.
    const pair = spreadApart([{ body: 'Venus', lon: 0 }, { body: 'Mercury', lon: 0 }, { body: 'Sun', lon: 90 }], 13);
    expect([pair.get('Venus'), pair.get('Mercury')].sort((a, b) => a! - b!)).toEqual([6.5, 353.5]);
  });

  it('draws a line back to the true place of every planet it moved', () => {
    const sky = [{ body: 'Sun', lon: 269.6 }, { body: 'Mercury', lon: 263.3 }, { body: 'Moon', lon: 53.5 }];
    const lines = [...render(h(StillWheel, { bodies: sky })).matchAll(/data-body-leader="([^"]+)"/gu)].map(([, body]) => body);
    expect(lines).toEqual(['Sun', 'Mercury']);
  });

  it('is the shared wheel to the last mark where no planet has to move', () => {
    const drawing = {
      bodies: [{ body: 'Sun', lon: 5 }, { body: 'Moon', lon: 65.4 }, { body: 'Mars', lon: 185.25, retrograde: true }, { body: 'Pluto', lon: 304.9 }],
      aspects: [{ a: 'Sun', b: 'Mars', type: 'opposition' }, { a: 'Sun', b: 'Moon', type: 'sextile' }, { a: 'Mars', b: 'Moon', type: 'trine' }],
      ariaLabel: 'The sky',
    };
    expect(render(h(StillWheel, drawing))).toBe(render(h(Wheel, drawing)));
  });
});

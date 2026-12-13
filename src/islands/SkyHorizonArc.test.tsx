import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sky from '../data/sky.json';
import SkyHorizonArc, { meanLunarPhase, skyHorizonLitPath } from './SkyHorizonArc';

const source = readFileSync(new URL('./SkyHorizonArc.tsx', import.meta.url), 'utf8');
const welcome = readFileSync(new URL('./WelcomeBack.tsx', import.meta.url), 'utf8');
const homeCss = readFileSync(new URL('../home/home-first-paint.css', import.meta.url), 'utf8');

describe('SkyHorizonArc', () => {
  it('closes the lit part of the Moon for waxing and waning phases', () => {
    expect(skyHorizonLitPath(0.65, true, 110, 12, 6.5)).toBe('M110 5.5A6.5 6.5 0 0 1 110 18.5A1.95 6.5 0 0 1 110 5.5Z');
    expect(skyHorizonLitPath(0.25, false, 110, 12, 6.5)).toBe('M110 5.5A6.5 6.5 0 0 0 110 18.5A3.25 6.5 0 0 1 110 5.5Z');
    // Crescent: the terminator bows toward the lit limb; gibbous: away from it.
    expect(skyHorizonLitPath(0.25, true, 110, 12, 6.5)).toContain('A3.25 6.5 0 0 0 110 5.5Z');
    expect(skyHorizonLitPath(0.75, false, 110, 12, 6.5)).toContain('A3.25 6.5 0 0 0 110 5.5Z');
    // Half lit: a straight terminator. Full: both halves of the disc.
    expect(skyHorizonLitPath(0.5, true, 110, 12, 6.5)).toContain('A0.00 6.5');
    expect(skyHorizonLitPath(1, true, 110, 12, 6.5)).toBe('M110 5.5A6.5 6.5 0 0 1 110 18.5A6.50 6.5 0 0 1 110 5.5Z');
  });

  it('draws the mean phase within a few percent of the published new and full Moons', () => {
    const lunations = sky.moons.filter((moon) => moon.at >= '2026-01-01' && moon.at < '2028-01-01');
    expect(lunations.length).toBeGreaterThan(40);
    for (const moon of lunations) {
      const { illumination } = meanLunarPhase(Date.parse(moon.at));
      if (moon.type === 'new') expect(illumination, moon.at).toBeLessThan(0.03);
      else expect(illumination, moon.at).toBeGreaterThan(0.97);
    }
    // A week after a new Moon it is waxing; a week after a full Moon, waning.
    const newMoon = Date.parse(lunations.find((moon) => moon.type === 'new')!.at);
    const fullMoon = Date.parse(lunations.find((moon) => moon.type === 'full')!.at);
    expect(meanLunarPhase(newMoon + 7 * 86_400_000).waxing).toBe(true);
    expect(meanLunarPhase(fullMoon + 7 * 86_400_000).waxing).toBe(false);
    // Before the epoch too.
    const before = meanLunarPhase(Date.UTC(1990, 0, 1));
    expect(before.illumination).toBeGreaterThanOrEqual(0);
    expect(before.illumination).toBeLessThanOrEqual(1);
  });

  it('server-renders the empty sky: every line, no colors, no phase', () => {
    const markup = render(h(SkyHorizonArc, { moon: null }));
    expect(markup).toMatch(/^<svg class="sky-horizon" viewBox="0 0 220 56" width="220" height="56" aria-hidden="true" focusable="false" data-sky-horizon-arc="true">/u);
    expect(markup).toContain('d="M14 44A160 160 0 0 1 206 44"');
    expect(markup).not.toMatch(/fill="#(?!060709|151925)/u);
    expect(markup.match(/<path /gu)).toHaveLength(4);
  });

  it('fills the same marks with the chart hues and tonight\'s Moon, adding no box', () => {
    const empty = render(h(SkyHorizonArc, { moon: null }));
    const filled = render(h(SkyHorizonArc, {
      sunHue: '#E0B080', moonHue: '#B6D4E4', risingHue: '#C9B6E4', moon: { illumination: 0.4, waxing: true },
    }));
    for (const hue of ['#E0B080', '#B6D4E4', '#C9B6E4']) expect(filled).toContain(`fill="${hue}"`);
    expect(filled).toContain('A6.5 6.5 0 0 1 110 18.5');
    const box = (markup: string) => markup.match(/^<svg[^>]*>/u)![0];
    expect(box(filled)).toBe(box(empty));
    // A new Moon stays dark rather than drawing a sliver.
    expect(render(h(SkyHorizonArc, { moon: { illumination: 0.001, waxing: true } }))).not.toContain('A6.5 6.5 0 0 1 110 18.5');
    expect(render(h(SkyHorizonArc, { moon: { illumination: Number.NaN, waxing: true } }))).not.toContain('NaN');
  });

  it('stays still, hidden from assistive technology and free of ids that could collide', () => {
    for (const forbidden of ['@keyframes', 'animation', 'transition', '<style', 'useEffect', 'useState', 'data-enter', 'infinite', 'filter', 'id=']) {
      expect(source, forbidden).not.toContain(forbidden);
    }
    expect(source).toContain('aria-hidden="true" focusable="false"');
  });

  it('holds its fixed box on the home greeting before and after hydration', () => {
    expect(welcome).toMatch(/<div class="wb__horizon" aria-hidden="true">\s*<SkyHorizonArc/u);
    expect(welcome).toContain('moon={chart ? meanLunarPhase(Date.now()) : null}');
    expect(welcome).not.toContain('activeCount');
    expect(homeCss).toContain('.wb-greeting .wb__horizon { height: 56px; margin-top: 14px; overflow: hidden; }');
    expect(homeCss).toContain('.wb-greeting .wb__horizon svg { display: block; max-width: 100%; height: 56px; }');
  });
});

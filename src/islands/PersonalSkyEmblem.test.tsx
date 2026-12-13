import { readFileSync } from 'node:fs';
import { h } from 'preact';
import render from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { computeChart } from '../lib/engine/full';
import Wheel from '../lib/wheel/Wheel';
import PersonalSkyEmblem, { moonPhasePath, personalSkyPoint, type PersonalSkyEmblemProps } from './PersonalSkyEmblem';

const source = readFileSync(new URL('./PersonalSkyEmblem.tsx', import.meta.url), 'utf8');
const chart = computeChart({
  utc: new Date('1990-05-15T08:30:00Z'), latitude: 40.71, longitude: -74.01, houseSystem: 'whole', timeKnown: true,
});
const lonOf = (body: string) => chart.bodies.find((b) => b.body === body)!.lon;
const asc = chart.angles!.asc;
const known: PersonalSkyEmblemProps = {
  sunLon: lonOf('Sun'), moonLon: lonOf('Moon'), ascLon: asc,
  sunHue: '#C9DFC2', moonHue: '#B7BFE2', risingHue: '#E8B4B8',
};
const unknown: PersonalSkyEmblemProps = { ...known, moonLon: null, ascLon: null, moonHue: null, risingHue: null };
const svg = (props: PersonalSkyEmblemProps) => render(h(PersonalSkyEmblem, props));
/** Screen angle (y down) of a point around a centre, in degrees 0-360. */
const angle = ([x, y]: [number, number], c: number) => ((Math.atan2(y - c, x - c) * 180) / Math.PI + 360) % 360;
const gap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

describe('PersonalSkyEmblem geometry', () => {
  it('puts the anchor at 9 o-clock and runs longitude counter-clockwise, 0° Aries by default', () => {
    expect(personalSkyPoint(0, 46)).toEqual([14, 60]);
    expect(personalSkyPoint(90, 46)).toEqual([60, 106]);
    expect(personalSkyPoint(180, 46)).toEqual([106, 60]);
    expect(personalSkyPoint(270, 46)).toEqual([60, 14]);
    expect(personalSkyPoint(147.3, 22, 147.3)).toEqual([38, 60]);
    expect(personalSkyPoint(237.3, 22, 147.3)).toEqual([60, 82]);
  });

  it('draws the Sun and Moon where the chart wheel draws them, turned to the same Ascendant', () => {
    for (const body of ['Sun', 'Moon', 'Mars']) {
      const position = chart.bodies.find((b) => b.body === body)!;
      // The wheel's tick at the body's exact longitude (its glyph may be fanned out of a crowd).
      const wheel = render(h(Wheel, { bodies: [position], asc, size: 420 }));
      const tick = wheel.match(/class="wheel__body"[^>]*>\s*<line x1="([-\d.]+)" y1="([-\d.]+)"/);
      expect(tick, body).not.toBeNull();
      const onWheel = angle([Number(tick![1]), Number(tick![2])], 210);
      const onEmblem = angle(personalSkyPoint(position.lon, 46, asc), 60);
      expect(gap(onWheel, onEmblem), body).toBeLessThan(0.05);
    }
  });

  it('marks the rising sign at 9 o-clock, where the wheel puts the Ascendant, and the sign boundaries on the bezel', () => {
    const out = svg(known);
    expect(out).toContain('data-mark="rising" d="M43 60l-5 3l-5 -3l5 -3z"');
    // 0° Aries sits asc degrees clockwise of 9 o-clock.
    const [x, y] = personalSkyPoint(0, 57, asc);
    expect(out).toContain(`M${x} ${y}L`);
  });

  it('lights the Moon by its real elongation, with the bright limb toward the Sun', () => {
    expect(moonPhasePath(3.6, 0)).toBe('M0 -3.6a3.6 3.6 0 0 1 0 7.2a3.6 3.6 0 0 0 0 -7.2z');
    expect(moonPhasePath(3.6, 180)).toBe('M0 -3.6a3.6 3.6 0 0 1 0 7.2a3.6 3.6 0 0 1 0 -7.2z');
    expect(moonPhasePath(3.6, 90)).toBe('M0 -3.6a3.6 3.6 0 0 1 0 7.2a0 3.6 0 0 0 0 -7.2z');
    // Waxing crescent (terminator bulges toward the limb) and waning gibbous (away from it).
    expect(moonPhasePath(3.6, 45)).toBe(`M0 -3.6a3.6 3.6 0 0 1 0 7.2a${Math.round(3.6 * Math.cos(Math.PI / 4) * 100) / 100} 3.6 0 0 0 0 -7.2z`);
    expect(moonPhasePath(3.6, 241.1)).toContain('0 0 1 0 -7.2z');
    const out = svg(known);
    const moon = personalSkyPoint(known.moonLon!, 34, asc);
    const sun = personalSkyPoint(known.sunLon, 46, asc);
    const turn = Math.round((Math.atan2(sun[1] - moon[1], sun[0] - moon[0]) * 180 / Math.PI) * 100) / 100;
    expect(out).toContain(`data-mark="moon" transform="translate(${moon[0]} ${moon[1]}) rotate(${turn})"`);
    expect(out).toContain(`d="${moonPhasePath(4.6, known.moonLon! - known.sunLon)}"`);
  });
});

describe('PersonalSkyEmblem honesty', () => {
  it('without a birth time draws no rising mark and no horizon, and turns from 0° Aries as the wheel does', () => {
    const out = svg(unknown);
    expect(out).not.toContain('data-mark="rising"');
    expect(out).not.toContain('data-mark="moon"');
    expect(out).toMatch(/<circle cx="60" cy="60" r="22" stroke="var\(--hair-2\)" stroke-dasharray="2 3" data-ring="rising"/);
    expect(out).toMatch(/<circle cx="60" cy="60" r="34" stroke="var\(--hair-2\)" stroke-dasharray="2 3" data-ring="moon"/);
    // No straight line through the centre: nothing stands in for the horizon.
    expect(out).not.toMatch(/<line|h44|M38 60/);
    const sun = personalSkyPoint(unknown.sunLon, 46, 0);
    expect(out).toContain(`<circle cx="${sun[0]}" cy="${sun[1]}" r="6"`);
  });

  it('keeps the Moon ring dashed and unmarked when only its degree is unsettled', () => {
    const out = svg({ ...known, moonLon: null, moonHue: null });
    expect(out).not.toContain('data-mark="moon"');
    expect(out).toContain('data-mark="rising"');
    expect(out).toMatch(/r="34" stroke="var\(--hair-2\)" stroke-dasharray="2 3"/);
  });

  it('draws solid rings and every mark when the chart settles them', () => {
    const out = svg(known);
    for (const mark of ['sun', 'moon', 'rising']) expect(out).toContain(`data-mark="${mark}"`);
    expect(out).not.toContain('stroke-dasharray');
  });
});

describe('PersonalSkyEmblem craft', () => {
  it('is decorative: hidden from assistive technology, with no words, so no birth detail can be read from it', () => {
    for (const out of [svg(known), svg(unknown)]) {
      expect(out).toMatch(/^<svg [^>]*aria-hidden="true" focusable="false"/);
      expect(out).not.toMatch(/role=|aria-label|<title|<text|<desc/);
      expect(out.replace(/<[^>]*>/g, '')).toBe('');
    }
  });

  it('has no ids, defs, filters or gradients, so any number can share a page', () => {
    const out = svg(known);
    expect(out).not.toMatch(/\sid=|<defs|url\(#|<filter|Gradient|<mask|<clipPath/);
  });

  it('never moves: no entrance, no timers, no styles of its own', () => {
    expect(source).not.toMatch(/data-enter|dataset\.enter|animation|@keyframes|transition|setTimeout|requestAnimationFrame|useEffect|useState|<style/);
    expect(svg(known)).not.toMatch(/<style|animation|class=/);
  });

  it('draws in the dark palette: sign hues for the marks, the site tokens for everything else', () => {
    const out = svg(known);
    const paints = [...out.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1]);
    const allowed = new Set(['none', known.sunHue, known.moonHue, known.risingHue]);
    for (const paint of paints) expect(allowed.has(paint) || /^var\(--[a-z0-9-]+\)$/.test(paint), paint).toBe(true);
  });

  it('scales from its viewBox, at the size it is given', () => {
    expect(svg(known)).toMatch(/^<svg width="88" height="88" viewBox="0 0 120 120"/);
    expect(render(h(PersonalSkyEmblem, { ...known, size: 64 }))).toMatch(/^<svg width="64" height="64"/);
  });
});

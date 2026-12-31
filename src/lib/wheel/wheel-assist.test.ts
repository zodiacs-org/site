import { readFile } from 'node:fs/promises';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeChart } from '../engine/full';
import { buildSceneModel } from '../scene/build';
import { emphasisFor } from '../scene/emphasis';
import type { EntityRef } from '../scene/types';
import Wheel from './Wheel';
import {
  TOUCH_CHORD_PX,
  applyAspectPartners,
  applyMidpointHouseNumerals,
  wheelTouchModel,
  attachWheelTouch,
  midpointHouseNumeralLon,
  norm360,
  resolveWheelTouch,
  wheelPoint,
  wheelPolar as wheelPolarOf,
  wheelRadii,
  type WheelTouchModel,
} from './wheel-assist';

const SIZE = 420;
const chart = computeChart({
  utc: new Date('1907-07-06T15:06:36.000Z'),
  latitude: 19.35,
  longitude: -99.16,
  houseSystem: 'whole',
  timeKnown: true,
  flags: ['lmt'],
});
const scene = buildSceneModel(chart);
const bodies = chart.bodies.filter((body) => body.body !== 'South Node');
const aspects = chart.aspects.filter((aspect) => aspect.orb < 6);

function interactiveMarkup(selection: EntityRef | null) {
  return render(h(Wheel, {
    bodies,
    asc: chart.angles?.asc ?? null,
    mc: chart.angles?.mc ?? null,
    cusps: chart.houses?.cusps ?? null,
    aspects,
    size: SIZE,
    interactive: {
      scene,
      selection,
      emphasis: emphasisFor(scene, selection),
      onSelect: () => {},
      label: 'Interactive chart',
    },
  }));
}

const model: WheelTouchModel = {
  size: SIZE,
  anchor: scene.anchor.lon,
  bodies: scene.bodies.map((body) => ({ body: body.body, lon: body.lon, drawLon: body.drawLon })),
  houses: scene.houses,
  aspects: aspects.map((aspect) => ({ a: aspect.a, b: aspect.b, type: aspect.type })),
};

describe('wheel-assist stays out of the pinned wheels', () => {
  it('is imported by neither Wheel.tsx nor Chart Studio', async () => {
    const [wheel, studio] = await Promise.all([
      readFile(new URL('./Wheel.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../../ai-tools/studio/app.tsx', import.meta.url), 'utf8'),
    ]);
    expect(wheel).not.toContain('wheel-assist');
    expect(studio).not.toContain('wheel-assist');
    // Wheel's static default is still cusp + 15 for its house numbers.
    expect(wheel).toContain('ix?.scene.houses ? ix.scene.houses[i].midLon : lon + 15;');
  });

  it('mirrors the geometry the real Wheel draws', () => {
    const markup = interactiveMarkup(null);
    const { rBodies } = wheelRadii(SIZE);
    for (const body of scene.bodies) {
      const match = markup.match(new RegExp(`data-body-marker="${body.body}" cx="([^"]+)" cy="([^"]+)" r="([^"]+)"`));
      expect(match, body.body).not.toBeNull();
      const drawn = { x: Number(match![1]), y: Number(match![2]) };
      const ours = wheelPoint(model, body.drawLon, rBodies);
      expect(Math.abs(drawn.x - ours.x)).toBeLessThan(1e-9);
      expect(Math.abs(drawn.y - ours.y)).toBeLessThan(1e-9);
      expect(Number(match![3])).toBeCloseTo(wheelRadii(SIZE).marker, 9);
    }
  });
});

describe('aspect partners', () => {
  type FakeStyle = Record<string, string>;
  const makeGroup = (body: string) => {
    const attributes = new Map<string, string>([['data-entity', `body:${body}`]]);
    const marker = { style: {} as FakeStyle };
    return {
      body,
      marker,
      style: {} as FakeStyle,
      getAttribute: (name: string) => attributes.get(name) ?? null,
      hasAttribute: (name: string) => attributes.has(name),
      toggleAttribute: (name: string, on: boolean) => { if (on) attributes.set(name, ''); else attributes.delete(name); return on; },
      querySelector: () => marker,
    };
  };

  it('marks exactly the two bodies of a selected aspect, paint only', () => {
    const groups = scene.bodies.map((body) => makeGroup(body.body));
    const svg = { querySelectorAll: () => groups };
    const aspect = scene.aspects[0];
    const selection: EntityRef = { kind: 'aspect', a: aspect.a, b: aspect.b, type: aspect.type };
    expect(applyAspectPartners(svg as unknown as ParentNode, selection)).toEqual(
      scene.bodies.map((b) => b.body).filter((b) => b === aspect.a || b === aspect.b),
    );
    for (const group of groups) {
      const partner = group.body === aspect.a || group.body === aspect.b;
      expect(group.hasAttribute('data-partner')).toBe(partner);
      expect(group.style.opacity).toBe(partner ? '1' : '');
      expect(group.marker.style.stroke).toBe(partner ? 'var(--text, #EEF1F7)' : '');
      expect(group.marker.style.strokeWidth).toBe(partner ? '1.5px' : '');
      // Nothing that places a mark is touched.
      expect(Object.keys(group.style).every((key) => key === 'opacity' || key === 'transition')).toBe(true);
    }
    expect(groups.filter((group) => group.hasAttribute('data-partner'))).toHaveLength(2);

    // Keyboard or reduced motion: at once.
    applyAspectPartners(svg as unknown as ParentNode, selection, { instant: true });
    expect(groups.find((group) => group.body === aspect.a)!.style.transition).toBe('none');

    // Another selection clears every mark.
    expect(applyAspectPartners(svg as unknown as ParentNode, { kind: 'body', body: aspect.a })).toEqual([]);
    expect(groups.some((group) => group.hasAttribute('data-partner') || group.style.opacity || group.marker.style.stroke)).toBe(false);
  });

  it('leaves the unrelated bodies at the emphasis floor Wheel already draws', () => {
    const aspect = scene.aspects[0];
    const markup = interactiveMarkup({ kind: 'aspect', a: aspect.a, b: aspect.b, type: aspect.type });
    const unrelated = scene.bodies.find((body) => body.body !== aspect.a && body.body !== aspect.b)!;
    expect(markup).toMatch(new RegExp(`opacity="0.35" data-entity="body:${unrelated.body}"`));
  });
});

describe('touch resolution', () => {
  it('takes a body within its marker circle first', () => {
    const { rBodies, marker } = wheelRadii(SIZE);
    for (const body of scene.bodies) {
      const centre = wheelPoint(model, body.drawLon, rBodies);
      expect(resolveWheelTouch(model, centre)).toEqual({ kind: 'body', body: body.body });
      expect(resolveWheelTouch(model, { x: centre.x + marker * 0.9, y: centre.y })?.kind).not.toBe('sign');
    }
  });

  it('selects every house from its own wedge centre', () => {
    const { rAspects, rSignsIn, rBodies, marker } = wheelRadii(SIZE);
    let checked = 0;
    for (const house of scene.houses!) {
      for (const r of [rAspects + 6, rAspects + SIZE * 0.03, (rBodies + rSignsIn) / 2 + marker / 2, rSignsIn - 4]) {
        const point = wheelPoint(model, house.midLon, r);
        const nearMarker = scene.bodies.some((body) => {
          const c = wheelPoint(model, body.drawLon, rBodies);
          return Math.hypot(point.x - c.x, point.y - c.y) <= marker;
        });
        if (nearMarker) continue;
        expect(resolveWheelTouch(model, point)).toEqual({ kind: 'house', house: house.index });
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(36);
  });

  it('takes a chord within 6 screen pixels, scaled to the wheel', () => {
    const { rAspects } = wheelRadii(SIZE);
    const aspect = model.aspects[0];
    const a = model.bodies.find((body) => body.body === aspect.a)!;
    const b = model.bodies.find((body) => body.body === aspect.b)!;
    const p1 = wheelPoint(model, a.lon, rAspects);
    const p2 = wheelPoint(model, b.lon, rAspects);
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const hit = resolveWheelTouch(model, mid);
    expect(hit?.kind).toBe('aspect');
    // Off the chord by 5px on a wheel drawn at 1 unit per pixel: still a hit.
    const length = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const normal = { x: -(p2.y - p1.y) / length, y: (p2.x - p1.x) / length };
    const near = { x: mid.x + normal.x * 5, y: mid.y + normal.y * 5 };
    expect(resolveWheelTouch(model, near)?.kind).toBe('aspect');
    // 7px off on the same wheel, away from the other chords: left to the DOM.
    const off = { x: mid.x + normal.x * 7, y: mid.y + normal.y * 7 };
    const otherChordNear = model.aspects.slice(1).some((other) => {
      const oa = wheelPoint(model, model.bodies.find((body) => body.body === other.a)!.lon, rAspects);
      const ob = wheelPoint(model, model.bodies.find((body) => body.body === other.b)!.lon, rAspects);
      const len = Math.hypot(ob.x - oa.x, ob.y - oa.y) ** 2;
      const t = Math.max(0, Math.min(1, ((off.x - oa.x) * (ob.x - oa.x) + (off.y - oa.y) * (ob.y - oa.y)) / len));
      return Math.hypot(off.x - (oa.x + t * (ob.x - oa.x)), off.y - (oa.y + t * (ob.y - oa.y))) <= TOUCH_CHORD_PX;
    });
    if (!otherChordNear) expect(resolveWheelTouch(model, off)).toBeNull();
    // A wheel drawn at half size spans two units per pixel, so 10 units off is still within 6px.
    expect(resolveWheelTouch(model, { x: mid.x + normal.x * 10, y: mid.y + normal.y * 10 }, 2)?.kind).toBe('aspect');
    expect(TOUCH_CHORD_PX).toBe(6);
  });

  it('leaves the sign ring and the space outside the wheel to the DOM', () => {
    const { rSigns, rSignsIn } = wheelRadii(SIZE);
    expect(resolveWheelTouch(model, wheelPoint(model, 15, (rSigns + rSignsIn) / 2))).toBeNull();
    expect(resolveWheelTouch(model, { x: -20, y: -20 })).toBeNull();
  });
});

describe('touch wiring', () => {
  afterEach(() => vi.unstubAllGlobals());

  function fakeSvg() {
    const listeners = new Map<string, (event: any) => void>();
    const svg = {
      addEventListener: (type: string, fn: (event: any) => void) => listeners.set(type, fn),
      removeEventListener: (type: string) => listeners.delete(type),
      // One wheel unit per screen pixel, wheel origin at the screen origin.
      getScreenCTM: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }),
      contains: (node: unknown) => node === svg || node === inner,
    };
    const inner = {};
    return { svg, inner, listeners };
  }

  it('resolves a short still touch, swallows its click, and leaves the mouse alone', () => {
    let clock = 1000;
    const windowListeners = new Map<string, (event: any) => void>();
    vi.stubGlobal('window', {
      addEventListener: (type: string, fn: (event: any) => void) => windowListeners.set(type, fn),
      removeEventListener: (type: string) => windowListeners.delete(type),
    });
    const { svg, inner, listeners } = fakeSvg();
    const selected: EntityRef[] = [];
    const detach = attachWheelTouch(svg as unknown as SVGSVGElement, { model: () => model, onSelect: (ref) => selected.push(ref), now: () => clock });
    const body = scene.bodies[0];
    const at = wheelPoint(model, body.drawLon, wheelRadii(SIZE).rBodies);
    const pointer = (type: string, extra: Record<string, unknown> = {}) => {
      const event = { pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: at.x, clientY: at.y, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...extra };
      listeners.get(type)!(event);
      return event;
    };

    pointer('pointerdown');
    clock += 120;
    const up = pointer('pointerup', { clientX: at.x + 3 });
    expect(selected).toEqual([{ kind: 'body', body: body.body }]);
    expect(up.prevented && up.stopped).toBe(true);
    const click = { target: inner, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    windowListeners.get('click')!(click);
    expect(click.prevented && click.stopped).toBe(true);

    // Moved 8px or more: a scroll, not a tap.
    pointer('pointerdown');
    pointer('pointerup', { clientX: at.x + 8 });
    // Held 500ms or more.
    pointer('pointerdown');
    clock += 500;
    pointer('pointerup');
    // A mouse keeps Wheel's own click path.
    pointer('pointerdown', { pointerType: 'mouse' });
    const mouseUp = pointer('pointerup', { pointerType: 'mouse' });
    expect(mouseUp.prevented).toBe(false);
    expect(selected).toHaveLength(1);

    // Later clicks pass.
    clock += 1000;
    const later = { target: inner, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
    windowListeners.get('click')!(later);
    expect(later.prevented).toBe(false);

    detach();
    expect(listeners.size).toBe(0);
    expect(windowListeners.size).toBe(0);
  });
});

describe('house numbers at the middle of unequal wedges', () => {
  it('puts every Placidus number inside its own wedge where cusp + 15 does not', () => {
    const placidus = computeChart({
      utc: new Date('1990-06-21T08:00:00.000Z'),
      latitude: 64.14,
      longitude: -21.94,
      houseSystem: 'placidus',
      timeKnown: true,
      flags: [],
    });
    const cusps = placidus.houses!.cusps;
    let legacyOutside = 0;
    for (let i = 0; i < 12; i += 1) {
      const span = norm360(cusps[(i + 1) % 12] - cusps[i]);
      const mid = midpointHouseNumeralLon(cusps, i);
      expect(norm360(mid - cusps[i])).toBeCloseTo(span / 2, 9);
      expect(norm360(mid - cusps[i])).toBeLessThan(span);
      if (norm360(cusps[i] + 15 - cusps[i]) >= span) legacyOutside += 1;
    }
    expect(legacyOutside).toBeGreaterThan(0);
  });

  it('matches the scene model the interactive wheel already uses', () => {
    const cusps = chart.houses!.cusps;
    for (const house of scene.houses!) {
      expect(norm360(midpointHouseNumeralLon(cusps, house.index - 1) - house.midLon)).toBeCloseTo(0, 6);
    }
  });
});

describe('house numbers moved on a drawn static wheel', () => {
  const placidus = computeChart({
    utc: new Date('1990-06-21T08:00:00.000Z'),
    latitude: 64.14,
    longitude: -21.94,
    houseSystem: 'placidus',
    timeKnown: true,
    flags: [],
  });
  const cusps = placidus.houses!.cusps;
  const asc = placidus.angles!.asc;
  const markup = render(h(Wheel, { bodies: placidus.bodies, asc, mc: placidus.angles!.mc, cusps, aspects: [] }));

  /** The drawn <text> elements, as a tiny stand-in for the DOM. */
  function drawnTexts() {
    return [...markup.matchAll(/<text ([^>]*)>([^<]*)<\/text>/gu)].map(([, attributes, content]) => {
      const values = new Map([...attributes.matchAll(/([\w-]+)="([^"]*)"/gu)].map(([, name, value]) => [name, value]));
      return {
        textContent: content,
        getAttribute: (name: string) => values.get(name) ?? null,
        setAttribute: (name: string, value: string) => { values.set(name, value); },
      };
    });
  }

  it('moves exactly the twelve numbers, each into its own wedge, and nothing else', () => {
    const texts = drawnTexts();
    const before = texts.map((text) => [text.getAttribute('x'), text.getAttribute('y')]);
    const frame = { size: 420, anchor: asc };
    expect(applyMidpointHouseNumerals({ querySelectorAll: () => texts } as unknown as ParentNode, frame, cusps)).toBe(12);
    let moved = 0;
    texts.forEach((text, i) => {
      const house = Number(text.textContent);
      if (text.getAttribute('x') !== before[i][0]) moved += 1;
      if (!Number.isInteger(house) || house < 1 || house > 12 || text.getAttribute('x') === before[i][0]) return;
      const { lon } = wheelPolarOf(frame, Number(text.getAttribute('x')), Number(text.getAttribute('y')));
      const span = norm360(cusps[house % 12] - cusps[house - 1]);
      expect(norm360(lon - cusps[house - 1]), `house ${house}`).toBeLessThan(span);
      expect(norm360(lon - cusps[house - 1]), `house ${house}`).toBeCloseTo(span / 2, 6);
    });
    expect(moved).toBeGreaterThan(0);
    // ASC, MC and any other label keep their places.
    texts.forEach((text, i) => {
      if (!/^\d+$/u.test(text.textContent)) expect([text.getAttribute('x'), text.getAttribute('y')]).toEqual(before[i]);
    });
  });

  it('leaves a wheel without houses alone', () => {
    const texts = drawnTexts();
    expect(applyMidpointHouseNumerals({ querySelectorAll: () => texts } as unknown as ParentNode, { size: 420, anchor: asc }, null)).toBe(0);
  });

  it('builds the touch model from the scene the interactive wheel draws, with houses only when they are shown', () => {
    const built = wheelTouchModel(scene, aspects, { housesShown: true });
    expect(built).toEqual(model);
    expect(wheelTouchModel(scene, aspects, { housesShown: false }).houses).toBeNull();
  });
});


/**
 * Opt-in help for the interactive chart wheel, kept OUT of Wheel.tsx.
 *
 * Chart Studio (src/ai-tools/studio/app.tsx) bundles Wheel.tsx from source
 * into the published panel integrations/generated/chart-studio.mjs, so any
 * change to Wheel.tsx, even a default-off prop, changes that panel's bytes and
 * `npm run ai:check` fails. Nothing here is imported by Wheel.tsx or by Chart
 * Studio: the island that draws an interactive wheel opts in by calling these
 * after it renders, and the static, share-card and Studio wheels stay byte for
 * byte as they are.
 *
 *  - applyAspectPartners: with an aspect selected, both bodies it joins carry
 *    `data-partner` and a 1.5px outline in the text colour at full opacity;
 *    the rest keep the emphasis floor Wheel already gives them. Paint only:
 *    no mark moves.
 *  - attachWheelTouch: a short, still touch on the wheel resolves by geometry
 *    (body marker, then house wedge, then aspect chord) before the DOM's own
 *    target can misroute it. Mouse and pen keep Wheel's click path.
 *  - midpointHouseNumeralLon: where a house number belongs when the wedges
 *    are unequal (Placidus), for the transit ring once Wheel can take it.
 *
 * The geometry mirrors Wheel.tsx's constants; wheel-assist.test.ts renders
 * the real Wheel and holds these to it.
 */
import type { EntityRef } from '../scene/types';

export const norm360 = (degrees: number): number => ((degrees % 360) + 360) % 360;

/** The house number's longitude at the middle of its own wedge, however wide. */
export function midpointHouseNumeralLon(cusps: readonly number[], index: number): number {
  const lon = cusps[index];
  return lon + norm360(cusps[(index + 1) % cusps.length] - lon) / 2;
}

export interface WheelFrame {
  size: number;
  /** Rotation anchor longitude (the Ascendant, or 0 for an Aries-left wheel). */
  anchor: number;
}

/** Wheel.tsx's radii for a wheel of this size. */
export function wheelRadii(size: number) {
  return {
    cx: size / 2,
    cy: size / 2,
    rSigns: size * 0.475,
    rSignsIn: size * 0.395,
    rBodies: size * 0.31,
    rAspects: size * 0.235,
    /** The body marker circle's radius. */
    marker: size * 0.033,
  };
}

/** Ecliptic longitude to a point in the wheel's own units (Wheel.tsx `pt`). */
export function wheelPoint(frame: WheelFrame, lon: number, r: number): { x: number; y: number } {
  const { cx, cy } = wheelRadii(frame.size);
  const phi = ((180 + (lon - frame.anchor)) * Math.PI) / 180;
  return { x: cx + r * Math.cos(phi), y: cy - r * Math.sin(phi) };
}

/** A point in the wheel's own units back to its radius and ecliptic longitude. */
export function wheelPolar(frame: WheelFrame, x: number, y: number): { r: number; lon: number } {
  const { cx, cy } = wheelRadii(frame.size);
  const dx = x - cx;
  const dy = y - cy;
  const phi = (Math.atan2(-dy, dx) * 180) / Math.PI;
  return { r: Math.hypot(dx, dy), lon: norm360(frame.anchor + phi - 180) };
}

/* ---------- Aspect partners ---------- */

/** The two bodies an aspect joins, or null for any other selection. */
export function aspectPartners(selection: EntityRef | null | undefined): [string, string] | null {
  return selection?.kind === 'aspect' ? [selection.a, selection.b] : null;
}

type Styled = Element & { style: CSSStyleDeclaration };

const PARTNER_STYLE = {
  opacity: '1',
  stroke: 'var(--text, #EEF1F7)',
  strokeWidth: '1.5px',
  strokeOpacity: '1',
};

/**
 * Marks the selected aspect's two bodies on a rendered interactive wheel, and
 * clears any earlier marks. Call after every render that can change the
 * selection. `instant` (reduced motion, or a keyboard selection) shows the
 * change at once instead of through the wheel's opacity transition.
 */
export function applyAspectPartners(
  svg: ParentNode,
  selection: EntityRef | null | undefined,
  options: { instant?: boolean } = {},
): string[] {
  const partners = aspectPartners(selection);
  const marked: string[] = [];
  for (const group of Array.from(svg.querySelectorAll<Element>('g[data-entity^="body:"]')) as Styled[]) {
    const body = group.getAttribute('data-entity')!.slice('body:'.length);
    const marker = group.querySelector<Element>('[data-body-marker]') as Styled | null;
    const partner = Boolean(partners?.includes(body));
    group.toggleAttribute('data-partner', partner);
    group.style.opacity = partner ? PARTNER_STYLE.opacity : '';
    group.style.transition = partner && options.instant ? 'none' : '';
    if (marker) {
      marker.style.stroke = partner ? PARTNER_STYLE.stroke : '';
      marker.style.strokeWidth = partner ? PARTNER_STYLE.strokeWidth : '';
      marker.style.strokeOpacity = partner ? PARTNER_STYLE.strokeOpacity : '';
    }
    if (partner) marked.push(body);
  }
  return marked;
}

/* ---------- Touch ---------- */

export interface WheelTouchModel extends WheelFrame {
  /** Each body's true longitude (chords, ticks) and drawn marker longitude. */
  bodies: ReadonlyArray<{ body: string; lon: number; drawLon: number }>;
  /** Null when the birth time is unknown. */
  houses: ReadonlyArray<{ index: number; cuspLon: number; spanDeg: number }> | null;
  aspects: ReadonlyArray<{ a: string; b: string; type: string }>;
}

/** Below these a touch is a tap; anything longer or further is a scroll or a drag. */
export const TOUCH_TAP_MAX_MOVE_PX = 8;
export const TOUCH_TAP_MAX_MS = 500;
/** How close to a chord a tap may land, in screen pixels. */
export const TOUCH_CHORD_PX = 6;

function distanceToSegment(px: number, py: number, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / length)) : 0;
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

/**
 * What a tap at this point of the wheel (in the wheel's own units) is for:
 * (a) a body marker within its circle, else (b) inside the house band, the
 * house whose wedge holds that longitude, else (c) an aspect chord within
 * 6 screen pixels, else null, leaving the tap to the DOM.
 */
export function resolveWheelTouch(
  model: WheelTouchModel,
  point: { x: number; y: number },
  unitsPerPx = 1,
): EntityRef | null {
  const { rAspects, rSignsIn, rBodies, marker } = wheelRadii(model.size);
  let nearest: { body: string; distance: number } | null = null;
  for (const body of model.bodies) {
    const centre = wheelPoint(model, body.drawLon, rBodies);
    const distance = Math.hypot(point.x - centre.x, point.y - centre.y);
    if (distance <= marker && (!nearest || distance < nearest.distance)) nearest = { body: body.body, distance };
  }
  if (nearest) return { kind: 'body', body: nearest.body } as EntityRef;

  const { r, lon } = wheelPolar(model, point.x, point.y);
  if (model.houses && r > rAspects + 2 && r < rSignsIn) {
    const house = model.houses.find((h) => norm360(lon - h.cuspLon) < h.spanDeg);
    if (house) return { kind: 'house', house: house.index } as EntityRef;
  }

  if (r <= rAspects + TOUCH_CHORD_PX * unitsPerPx) {
    let best: { ref: EntityRef; distance: number } | null = null;
    for (const aspect of model.aspects) {
      const a = model.bodies.find((body) => body.body === aspect.a);
      const b = model.bodies.find((body) => body.body === aspect.b);
      if (!a || !b) continue;
      const distance = distanceToSegment(point.x, point.y, wheelPoint(model, a.lon, rAspects), wheelPoint(model, b.lon, rAspects));
      if (distance <= TOUCH_CHORD_PX * unitsPerPx && (!best || distance < best.distance)) {
        best = { ref: { kind: 'aspect', a: aspect.a, b: aspect.b, type: aspect.type } as EntityRef, distance };
      }
    }
    if (best) return best.ref;
  }
  return null;
}

/** Screen point to wheel units, and how many wheel units one screen pixel spans. */
export function screenToWheel(svg: SVGSVGElement, clientX: number, clientY: number): { x: number; y: number; unitsPerPx: number } | null {
  const matrix = svg.getScreenCTM?.();
  if (!matrix) return null;
  const inverse = matrix.inverse();
  const x = inverse.a * clientX + inverse.c * clientY + inverse.e;
  const y = inverse.b * clientX + inverse.d * clientY + inverse.f;
  const scale = Math.hypot(matrix.a, matrix.b) || 1;
  return { x, y, unitsPerPx: 1 / scale };
}

export interface WheelTouchOptions {
  /** The wheel as drawn now (read at each tap, so it follows re-renders). */
  model: () => WheelTouchModel | null;
  /** Receives the resolved entity; the caller toggles as Wheel's click does. */
  onSelect: (ref: EntityRef) => void;
  /** For tests: the clock. */
  now?: () => number;
}

/** How long after a resolved touch the browser's own click is swallowed. */
const CLICK_SWALLOW_MS = 700;

/**
 * Resolves short, still touches on an interactive wheel by geometry. Only a
 * touch that resolves is consumed (preventDefault and stopPropagation, and the
 * click that follows it); anything else reaches Wheel's own handlers. Returns
 * a function that detaches it.
 */
export function attachWheelTouch(svg: SVGSVGElement, options: WheelTouchOptions): () => void {
  const now = options.now ?? (() => performance.now());
  let down: { id: number; x: number; y: number; at: number } | null = null;
  let swallowUntil = 0;

  const onDown = (event: PointerEvent) => {
    down = event.pointerType === 'touch' && event.isPrimary !== false
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: now() }
      : null;
  };
  const onCancel = () => { down = null; };
  const onUp = (event: PointerEvent) => {
    const start = down;
    down = null;
    if (!start || event.pointerType !== 'touch' || event.pointerId !== start.id) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) >= TOUCH_TAP_MAX_MOVE_PX) return;
    if (now() - start.at >= TOUCH_TAP_MAX_MS) return;
    const model = options.model();
    const point = model ? screenToWheel(svg, event.clientX, event.clientY) : null;
    if (!model || !point) return;
    const hit = resolveWheelTouch(model, point, point.unitsPerPx);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    swallowUntil = now() + CLICK_SWALLOW_MS;
    options.onSelect(hit);
  };
  // The click a resolved touch would still produce must not select again.
  const onClick = (event: Event) => {
    if (now() > swallowUntil) return;
    const target = event.target as Node | null;
    if (!target || !svg.contains(target)) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopPropagation();
  };

  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('pointerup', onUp);
  svg.addEventListener('pointercancel', onCancel);
  window.addEventListener('click', onClick, true);
  return () => {
    svg.removeEventListener('pointerdown', onDown);
    svg.removeEventListener('pointerup', onUp);
    svg.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('click', onClick, true);
  };
}

/* ---------- House numbers in unequal wedges ---------- */

/**
 * Moves a rendered static wheel's house numbers to the middle of their own
 * wedges (midpointHouseNumeralLon), for an island that opts in after render,
 * such as the transit ring on Placidus houses. Wheel.tsx keeps cusp + 15 in
 * its own markup, so the share cards and Chart Studio are untouched. Finds
 * each number by its text and the radius Wheel.tsx draws it at, so nothing
 * else on the wheel can be moved. Returns how many numbers it placed.
 */
export function applyMidpointHouseNumerals(svg: ParentNode, frame: WheelFrame, cusps: readonly number[] | null | undefined): number {
  if (!cusps || cusps.length !== 12) return 0;
  const { rAspects, rBodies } = wheelRadii(frame.size);
  const radius = (rAspects + rBodies) / 2 - frame.size * 0.02;
  let placed = 0;
  for (const text of Array.from(svg.querySelectorAll<Element>('text'))) {
    const house = Number(text.textContent);
    if (!Number.isInteger(house) || house < 1 || house > 12) continue;
    const x = Number(text.getAttribute('x'));
    const y = Number(text.getAttribute('y'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const at = wheelPolar(frame, x, y);
    if (Math.abs(at.r - radius) > 0.5) continue;
    const point = wheelPoint(frame, midpointHouseNumeralLon(cusps, house - 1), radius);
    text.setAttribute('x', String(point.x));
    text.setAttribute('y', String(point.y));
    placed += 1;
  }
  return placed;
}

/** The touch model for an interactive wheel drawn from a scene, as Wheel.tsx draws it. */
export function wheelTouchModel(
  scene: { anchor: { lon: number }; bodies: ReadonlyArray<{ body: string; lon: number; drawLon: number }>; houses: ReadonlyArray<{ index: number; cuspLon: number; spanDeg: number }> | null },
  aspects: ReadonlyArray<{ a: string; b: string; type: string }>,
  options: { size?: number; housesShown: boolean },
): WheelTouchModel {
  return {
    size: options.size ?? 420,
    anchor: scene.anchor.lon,
    bodies: scene.bodies.map((body) => ({ body: body.body, lon: body.lon, drawLon: body.drawLon })),
    houses: options.housesShown ? scene.houses : null,
    aspects: aspects.map((aspect) => ({ a: aspect.a, b: aspect.b, type: aspect.type })),
  };
}

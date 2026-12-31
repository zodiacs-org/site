/**
 * Which overlay is on top: one record for the whole page.
 *
 * Search (`/assets/search-ui.js`), Guide (`/assets/assistant-drawer.js`) and
 * the Astrofolio app (`/assets/app.js`) are separate bundles, so a stack kept
 * in module scope would exist once per bundle and each would lock and unlock
 * the page on its own. The record therefore lives on the page itself, on
 * `globalThis.__zodiacsOverlays`, in a versioned shape. Every bundle that
 * carries this module reads and writes that one object; `src/app.jsx`, which
 * cannot import TypeScript, joins it through a plain-JS copy of `pushLayer` and
 * `popLayer` (its "overlay-shim" block), held to this protocol by
 * `overlay-stack.test.ts`.
 *
 * - Scroll lock is counted: the first modal layer saves
 *   `documentElement.style.overflow` once and the last one to close restores it
 *   once. No layer writes `overflow` itself.
 * - One Escape listener, in the capture phase, bound by the first bundle to
 *   arrive. It closes only the top layer and stops the key there.
 * - A native `<dialog>` that is open (the chart reader) owns the top layer,
 *   inertness and Escape already. It never joins the stack; while one is open
 *   the stack leaves Escape to it.
 * - `html[data-overlay="<top id>"]` names the top layer while any is open, so
 *   CSS can hide what must not sit above it (the Guide launcher).
 * - Closing the top layer returns focus to its opener without scrolling, then
 *   brings the opener into view on the next frame if it is off screen (after a
 *   rotation, for one).
 * - `pagehide` closes everything, so a page restored from the back/forward
 *   cache starts with no layer open.
 */

export type OverlayId = 'search' | 'guide' | 'tour' | 'menu' | 'reader' | 'share';

export interface OverlayLayer {
  id: OverlayId;
  /** True: locks page scroll while open. */
  modal: boolean;
  /** Closes this layer only (or a part of it, such as an open menu inside it). */
  onEscape: () => void;
  /** Where focus returns when this layer closes from the top. */
  opener?: HTMLElement | null;
  /** Elements that stay interactive behind a modal layer (the tour's wheel). */
  keep?: Element[];
  /** Hides the layer without moving focus; called when the page is hidden. */
  onReset?: () => void;
}

export interface OverlayState {
  v: 1;
  layers: OverlayLayer[];
  savedOverflow: string | null;
  escapeBound: boolean;
}

export interface PopOptions {
  /**
   * Where focus goes: the layer's own opener by default, another element, or
   * `false` to leave focus where it is (one layer handing over to another).
   */
  focus?: HTMLElement | null | false;
}

const KEY = '__zodiacsOverlays';
export const OVERLAY_ATTRIBUTE = 'data-overlay';

type OverlayGlobal = typeof globalThis & { [KEY]?: OverlayState };

/** The page's one overlay record, created on first use. */
export function overlayState(): OverlayState {
  const scope = globalThis as OverlayGlobal;
  let state = scope[KEY];
  if (!state || state.v !== 1 || !Array.isArray(state.layers)) {
    state = { v: 1, layers: [], savedOverflow: null, escapeBound: false };
    scope[KEY] = state;
  }
  return state;
}

function root(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.documentElement;
}

function syncAttribute(state: OverlayState): void {
  const html = root();
  if (!html) return;
  const top = state.layers[state.layers.length - 1];
  if (top) html.setAttribute(OVERLAY_ATTRIBUTE, top.id);
  else html.removeAttribute(OVERLAY_ATTRIBUTE);
}

/** An open native dialog (the chart reader) is on top of anything we stack. */
export function nativeDialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('dialog[open]'));
}

const NATIVE_LAYER: OverlayLayer = Object.freeze({ id: 'reader', modal: true, onEscape: () => {} }) as OverlayLayer;

/**
 * The layer on top: an open native dialog first (it is detected, never
 * pushed), else the last pushed layer, else null.
 */
export function topLayer(): OverlayLayer | null {
  if (nativeDialogOpen()) return NATIVE_LAYER;
  const { layers } = overlayState();
  return layers[layers.length - 1] ?? null;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.isComposing) return;
  // The reader's own `cancel` flow (back to the whole chart, then close) stays its own.
  if (nativeDialogOpen()) return;
  const { layers } = overlayState();
  const top = layers[layers.length - 1];
  if (!top) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  top.onEscape();
}

/** Closes every layer without moving focus, and unlocks the page. */
export function resetOverlays(): void {
  const state = overlayState();
  const open = state.layers.slice().reverse();
  state.layers = [];
  for (const layer of open) {
    try { layer.onReset?.(); } catch { /* one layer cannot keep the others open */ }
  }
  const html = root();
  if (html && state.savedOverflow !== null) html.style.overflow = state.savedOverflow;
  state.savedOverflow = null;
  syncAttribute(state);
}

function bindOnce(state: OverlayState): void {
  if (state.escapeBound || typeof document === 'undefined') return;
  state.escapeBound = true;
  document.addEventListener('keydown', onKeydown, true);
  if (typeof window !== 'undefined') window.addEventListener('pagehide', resetOverlays);
}

/**
 * Puts a layer on top. Pushing an id that is already open moves it to the top
 * and keeps the page's saved scroll state.
 */
export function pushLayer(layer: OverlayLayer): void {
  const state = overlayState();
  const hadModal = state.layers.some((open) => open.modal);
  state.layers = state.layers.filter((open) => open.id !== layer.id);
  const html = root();
  if (layer.modal && !hadModal && html) state.savedOverflow = html.style.overflow;
  state.layers.push(layer);
  if (layer.modal && html) html.style.overflow = 'hidden';
  syncAttribute(state);
  bindOnce(state);
}

function offScreen(element: HTMLElement): boolean {
  if (typeof window === 'undefined' || !element.getBoundingClientRect) return false;
  const rect = element.getBoundingClientRect();
  const height = window.visualViewport?.height ?? window.innerHeight;
  return rect.bottom < 0 || rect.top > height;
}

function returnFocus(target: HTMLElement): void {
  if (!target.isConnected) return;
  try { target.focus({ preventScroll: true }); } catch { return; }
  const settle = () => { if (target.isConnected && offScreen(target)) target.scrollIntoView?.({ block: 'nearest' }); };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(settle);
  else settle();
}

/**
 * Takes a layer off the stack. Returns false when it was not open. Focus goes
 * back only when the layer was on top, so closing a layer underneath never
 * pulls focus out of the one above it.
 */
export function popLayer(id: OverlayId, options: PopOptions = {}): boolean {
  const state = overlayState();
  const index = state.layers.findIndex((open) => open.id === id);
  if (index < 0) return false;
  const [layer] = state.layers.splice(index, 1);
  const wasTop = index === state.layers.length;
  if (layer.modal && !state.layers.some((open) => open.modal)) {
    const html = root();
    if (html) html.style.overflow = state.savedOverflow ?? '';
    state.savedOverflow = null;
  }
  syncAttribute(state);
  const target = options.focus === undefined ? layer.opener : options.focus;
  if (wasTop && target) returnFocus(target);
  return true;
}

/** True while the layer with this id is open. */
export function isLayerOpen(id: OverlayId): boolean {
  return overlayState().layers.some((open) => open.id === id);
}

/**
 * Dismisses any other open modal layers without moving focus, so a newly
 * opened modal never sits logically above a visually higher modal.
 */
export function dismissModalLayers(exceptId?: OverlayId): void {
  const state = overlayState();
  const others = state.layers.filter((layer) => layer.modal && layer.id !== exceptId).reverse();
  for (const layer of others) {
    try { (layer.onReset ?? layer.onEscape)(); } catch { /* ignore */ }
    popLayer(layer.id, { focus: false });
  }
}

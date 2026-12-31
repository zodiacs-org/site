/**
 * The overlay protocol in plain JavaScript, for bundles that cannot import
 * TypeScript (the Astrofolio app, src/app.jsx, compiled by Babel to a classic
 * script). It is the same push and pop as src/lib/overlay-stack.ts on the same
 * page record, without the Escape listener or focus return, which stay with
 * the module. overlay-stack.test.ts runs it against the module, and once
 * src/app.jsx carries a copy between its own overlay-shim markers, holds that
 * copy to this file line for line.
 */
// overlay-shim:start
function overlayRecord() {
  let state = globalThis.__zodiacsOverlays;
  if (!state || state.v !== 1 || !Array.isArray(state.layers)) {
    state = { v: 1, layers: [], savedOverflow: null, escapeBound: false };
    globalThis.__zodiacsOverlays = state;
  }
  return state;
}
function overlaySync(state) {
  const top = state.layers[state.layers.length - 1];
  if (top) document.documentElement.setAttribute('data-overlay', top.id);
  else document.documentElement.removeAttribute('data-overlay');
}
function pushOverlay(layer) {
  const state = overlayRecord();
  const hadModal = state.layers.some((open) => open.modal);
  state.layers = state.layers.filter((open) => open.id !== layer.id);
  if (layer.modal && !hadModal) state.savedOverflow = document.documentElement.style.overflow;
  state.layers.push(layer);
  if (layer.modal) document.documentElement.style.overflow = 'hidden';
  overlaySync(state);
}
function popOverlay(id) {
  const state = overlayRecord();
  const index = state.layers.findIndex((open) => open.id === id);
  if (index < 0) return false;
  const layer = state.layers.splice(index, 1)[0];
  if (layer.modal && !state.layers.some((open) => open.modal)) {
    document.documentElement.style.overflow = state.savedOverflow ?? '';
    state.savedOverflow = null;
  }
  overlaySync(state);
  return true;
}
// overlay-shim:end

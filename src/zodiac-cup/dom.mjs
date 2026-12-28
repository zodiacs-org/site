export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const smooth = (t) => t * t * (3 - 2 * t);

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;

/** True when nothing should move: the visitor's system asks for it, or they pressed Pause motion. */
export const calm = () => reduced.matches || paused;

const watchers = new Set();
let still = calm();
const tell = () => {
  if (still === calm()) return;
  still = calm();
  watchers.forEach((watch) => watch(still));
};
reduced.addEventListener?.('change', tell);
export const setPaused = (value) => {
  paused = value;
  tell();
};

/** Calls `watch(calm)` whenever the answer above changes. Returns the way to stop. */
export const onCalm = (watch) => {
  watchers.add(watch);
  return () => watchers.delete(watch);
};

/** Films are not fetched for someone who asked to save data. */
export const sparing = () => navigator.connection?.saveData === true;

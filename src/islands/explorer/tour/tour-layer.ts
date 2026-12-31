/**
 * The tour as the page's top layer (src/lib/overlay-stack.ts).
 *
 * On a phone the tour is a modal sheet over its own wheel: the page behind it
 * holds still (the stack's counted scroll lock), and everything outside the
 * explorer (navigation, footer, the rest of the result) is `inert`, so a
 * swipe outside the sheet moves nothing and Tab never reaches a link behind
 * it. The explorer itself stays live: "Tap anything along the way; the tour
 * waits." On a wide screen the tour is a panel beside the wheel, so it joins
 * the stack without the lock. Either way Escape ends it from any focus, even
 * after a tap on the wheel, because the stack's one listener owns the key.
 */
import { popLayer, pushLayer } from '../../../lib/overlay-stack';

export const TOUR_PHONE_QUERY = '(max-width: 959.5px)';
/** A second press of Back or Next sooner than this is the same press. */
export const TOUR_BUTTON_GUARD_MS = 260;

export type TourSource = 'init' | 'button' | 'key' | 'dot' | 'swipe';

/**
 * Lets one press of Back or Next through per TOUR_BUTTON_GUARD_MS, so a
 * double tap turns one page. A key on the button, the dots and the swipe are
 * deliberate and never held back.
 */
export function createButtonGuard(now: () => number = () => performance.now(), wait = TOUR_BUTTON_GUARD_MS) {
  let last = Number.NEGATIVE_INFINITY;
  return (source: TourSource): boolean => {
    if (source !== 'button') return true;
    const at = now();
    if (at - last < wait) return false;
    last = at;
    return true;
  };
}

/** What stays live behind the sheet besides the explorer: announcements and other dialogs. */
const STAYS_LIVE = 'dialog, [role="dialog"], [aria-modal="true"], [aria-live], [role="status"], [role="alert"]';
const NEVER_INERT = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META', 'NOSCRIPT']);

/**
 * Makes everything in `root` inert except `keep` and what STAYS_LIVE, down
 * the shortest paths: a branch holding nothing to keep is made inert whole;
 * one holding something is entered. Returns the undo, which touches only the
 * elements it made inert.
 */
export function inertOutside(root: Element, keep: Element): () => void {
  const live = [keep, ...Array.from(root.querySelectorAll(STAYS_LIVE))];
  const made: Element[] = [];
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      if (NEVER_INERT.has(child.tagName)) continue;
      if (live.includes(child)) continue;
      if (live.some((item) => child.contains(item))) { walk(child); continue; }
      if ((child as HTMLElement).inert) continue;
      (child as HTMLElement).inert = true;
      made.push(child);
    }
  };
  walk(root);
  return () => { for (const element of made) (element as HTMLElement).inert = false; };
}

export interface TourLayerOptions {
  /** The sheet; its explorer (`.xplr`) stays live. */
  card: HTMLElement;
  /** Ends the tour (or steps back to it from a selection) on Escape. */
  onEscape: () => void;
  /** Where focus belongs once the tour has gone; the tour itself returns it. */
  opener?: HTMLElement | null;
  phone?: boolean;
}

/** Puts the tour on the stack, and on a phone holds the page and makes it inert. Returns the undo. */
export function openTourLayer({ card, onEscape, opener = null, phone }: TourLayerOptions): () => void {
  const modal = phone ?? Boolean(globalThis.matchMedia?.(TOUR_PHONE_QUERY).matches);
  pushLayer({ id: 'tour', modal, onEscape, opener });
  const explorer = card.closest('.xplr') ?? card;
  const restore = modal && typeof document !== 'undefined' ? inertOutside(document.body, explorer) : () => {};
  return () => {
    restore();
    // The tour hands focus back itself (returnFocus), so the stack does not.
    popLayer('tour', { focus: false });
  };
}

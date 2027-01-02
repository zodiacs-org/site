/**
 * Lightweight, privacy-neutral Guide shell. This entry mounts only the
 * avatar-only launcher; the conversation drawer is fetched after a
 * deliberate user action.
 */
import './guide-bootstrap.css';
import {
  GUIDE_OPEN_PENDING_KEY,
  GUIDE_OPEN_PROMPT_KEY,
  GUIDE_PRIVATE_SESSION_KEY,
} from './guide-loader.mjs';

export type AssistantLocale = 'en' | 'es' | 'pt' | 'fr' | 'it';

interface ShellCopy {
  open: string;
}

interface DrawerModule {
  openAssistant(locale?: string, from?: HTMLElement | null): Promise<void>;
}

const COPY: Record<AssistantLocale, ShellCopy> = {
  en: {
    open: 'Open Guide',
  },
  es: {
    open: 'Abrir Guide',
  },
  pt: {
    open: 'Abrir Guide',
  },
  fr: {
    open: 'Ouvrir Guide',
  },
  it: {
    open: 'Apri Guide',
  },
};

const STYLESHEET_HREF = '/assets/assistant-ui.css?v=icon-guide-5';
const DRAWER_MODULE_HREF = '/assets/assistant-drawer.js?v=icon-guide-5';
const GUIDE_AVATAR_SRC = '/assets/guide-avatar.webp';

let stylesheetPromise: Promise<void> | null = null;
let drawerModulePromise: Promise<DrawerModule> | null = null;
let launcher: HTMLButtonElement | null = null;
let locale: AssistantLocale = 'en';
let openersWired = false;
let portraitPromise: Promise<HTMLImageElement> | null = null;
let footerGuideObserver: IntersectionObserver | null = null;
let footerGuideVisible = false;
let protectedActionsWired = false;

/** What a tap on the page is meant for: the launcher must not sit over one. */
const PROTECTED_ACTION = 'a, button, input, select, textarea, label, summary, [role=button], [role=link], [tabindex]:not([tabindex="-1"])';
/**
 * The daily horoscopes page, known by its dial (HoroscopeDial.astro). On a
 * phone the launcher stands 12px above the tab bar, in the column the dial
 * keeps its own lines out of (100vw - 112px); the copy after the twelve signs
 * (the reading confidence line, the email note, the links paragraph, the
 * method note) runs the full width, so there the launcher also steps aside
 * over words, not only over links and controls.
 */
const CLEAR_COPY_PAGE = '[data-horo-dial]';
/** Attributes that show or hide part of a page where it stands. */
const REVEAL_ATTRIBUTES = ['class', 'hidden', 'open', 'inert'];
/** The wing pages' phone menu while it is open (scripts/wing-nav.mjs). */
const WING_MENU_OPEN = '.wnav-menu.is-open';
/** How far in from the launcher's rim its samples sit (matches the circle's ~13px inner reach while covering the wide pill). */
const AVOID_INSET_PX = 9;
/** The most room between two samples, so no control this wide or wider slips between them. */
const SAMPLE_GAP_PX = 24;
/** How far inside the launcher's rim a line of words must reach to be covered: a line's box runs a few pixels past its letters. */
const COPY_INSET_PX = 4;
/** The scroll fallback where `scrollend` is missing. */
const SCROLL_SETTLE_MS = 120;

function safeSessionGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

/**
 * A tab that already loaded remote analytics gets a clean document before the
 * private drawer mounts. The reload is consumed by the tiny inline loader,
 * which reopens Guide after Base has skipped the provider for this tab.
 */
function beginPrivateTransition(from?: HTMLElement | null): boolean {
  if (!document.documentElement.hasAttribute('data-guide-analytics-boundary')) return false;
  if (safeSessionGet(GUIDE_PRIVATE_SESSION_KEY) === '1') return false;
  try {
    sessionStorage.setItem(GUIDE_PRIVATE_SESSION_KEY, '1');
    sessionStorage.setItem(GUIDE_OPEN_PENDING_KEY, '1');
    const prompt = from?.dataset?.assistantPrompt;
    if (prompt) sessionStorage.setItem(GUIDE_OPEN_PROMPT_KEY, prompt);
    location.reload();
  } catch {
    location.assign('/ask/#guide');
  }
  return true;
}

function normalizeLocale(value?: string): AssistantLocale {
  const candidate = (value ?? document.documentElement.lang).trim().toLowerCase();
  for (const released of ['en', 'es', 'pt', 'fr', 'it'] as const) {
    if (candidate === released || candidate.startsWith(`${released}-`)) return released;
  }
  return 'en';
}

function ensureStylesheet(): Promise<void> {
  if (stylesheetPromise) return stylesheetPromise;
  const existing = document.querySelector<HTMLLinkElement>(`link[href="${STYLESHEET_HREF}"]`);
  const link = existing ?? document.createElement('link');
  if (!existing) {
    link.rel = 'stylesheet';
    link.href = STYLESHEET_HREF;
    link.dataset.assistantStyles = 'shell';
    link.setAttribute('fetchpriority', 'low');
  }
  stylesheetPromise = new Promise((resolve) => {
    if (link.sheet) return resolve();
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
  });
  if (!existing) document.head.append(link);
  return stylesheetPromise;
}

function loadPortrait(): Promise<HTMLImageElement> {
  if (portraitPromise) return portraitPromise;
  portraitPromise = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'low';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Guide portrait unavailable'));
    image.src = GUIDE_AVATAR_SRC;
  });
  return portraitPromise;
}

function paintPortrait(canvas: HTMLCanvasElement, size: number): void {
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(size * scale);
  canvas.height = Math.round(size * scale);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(scale, scale);
  context.fillStyle = '#050506';
  context.beginPath();
  context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  context.fill();
  const metal = context.createRadialGradient(size * 0.43, size * 0.38, 0, size / 2, size / 2, size * 0.27);
  metal.addColorStop(0, '#ffffff');
  metal.addColorStop(1, '#bfc3c9');
  context.fillStyle = metal;
  context.beginPath();
  context.arc(size / 2, size / 2, size * 0.26, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#111214';
  context.lineWidth = Math.max(1.5, size * 0.055);
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(size * 0.39, size * 0.66);
  context.lineTo(size * 0.61, size * 0.34);
  context.moveTo(size * 0.39, size * 0.66);
  context.lineTo(size * 0.53, size * 0.52);
  context.stroke();

  // Canvas is deliberately not an LCP image candidate. Once the small local
  // asset arrives, paint the exact user-supplied portrait into the same fixed
  // geometry without creating a model-visible or remotely fetched surface.
  void loadPortrait().then((image) => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, size, size);
    context.save();
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(image, 0, 0, size, size);
    context.restore();
    canvas.dataset.guidePortrait = 'ready';
  }).catch(() => {});
}

function createPortrait(className: string, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = `zguide-shell-portrait ${className}`;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('role', 'presentation');
  paintPortrait(canvas, size);
  return canvas;
}

function currentCopy(): ShellCopy {
  return COPY[locale];
}

async function loadDrawer(): Promise<DrawerModule> {
  drawerModulePromise ??= import(DRAWER_MODULE_HREF) as Promise<DrawerModule>;
  try {
    return await drawerModulePromise;
  } catch (error) {
    drawerModulePromise = null;
    throw error;
  }
}

/** Backward-compatible public facade for legacy Guide openers. */
export async function openAssistant(
  requestedLocale?: string,
  from?: HTMLElement | null,
): Promise<void> {
  if (beginPrivateTransition(from)) return;
  await bootstrapGuide(requestedLocale);
  const restoreTarget = from?.isConnected ? from : launcher;
  const drawer = await loadDrawer();
  await drawer.openAssistant(requestedLocale ?? locale, restoreTarget);
}

function buildLauncher(): void {
  const existing = document.querySelector<HTMLButtonElement>('[data-guide-launcher]');
  if (existing) {
    launcher = existing;
    return;
  }
  launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'zguide-launcher';
  launcher.dataset.guideLauncher = '';
  launcher.setAttribute('aria-label', currentCopy().open);
  // A quiet visible name beside the portrait, so a first-time reader sees
  // that the round face is a helper they can ask.
  const name = document.createElement('span');
  name.className = 'zguide-launcher__label';
  name.setAttribute('aria-hidden', 'true');
  name.textContent = 'Guide';
  launcher.append(createPortrait('zguide-launcher__avatar', 32), name);
  launcher.addEventListener('click', () => void openAssistant(undefined, launcher));
  document.body.append(launcher);
}

function syncLauncherWithFooterGuide(): void {
  if (!launcher || footerGuideObserver) return;
  const footerGuide = document.querySelector<HTMLElement>('[data-footer-guide]');
  if (!footerGuide || typeof IntersectionObserver === 'undefined') return;
  const footerRegion = footerGuide.closest<HTMLElement>('.zfooter') ?? footerGuide;

  const updateLauncher = (): void => {
    if (!launcher) return;
    const keepForFocus = document.activeElement === launcher;
    launcher.toggleAttribute('data-footer-guide-visible', footerGuideVisible && !keepForFocus);
  };

  footerGuideObserver = new IntersectionObserver(([entry]) => {
    footerGuideVisible = Boolean(entry?.isIntersecting);
    updateLauncher();
  }, { threshold: 0 });
  footerGuideObserver.observe(footerRegion);
  launcher.addEventListener('focus', updateLauncher);
  launcher.addEventListener('blur', updateLauncher);
}

/**
 * Where to look beneath a launcher of this size, centred at cx, cy: a grid
 * over its whole box, three rows and at least three columns, no two samples
 * more than SAMPLE_GAP_PX apart (so the wide "Guide" pill is read to both of
 * its ends), each drawn into the launcher's own rounded shape 4px inside its
 * rim. A point of the grid outside that shape moves straight towards the
 * middle of the nearer round end: the round launcher's corners become its
 * four diagonal rim points, so a neighbour link that only enters the empty
 * corner of the bounding box never hides it.
 */
export function launcherSamples(cx: number, cy: number, width: number, height: number): Array<[number, number]> {
  const left = cx - width / 2;
  const top = cy - height / 2;
  const reach = Math.min(width, height) / 2 - AVOID_INSET_PX;
  // The line the rounded shape is drawn around: a point for a circle, the middle of a pill.
  const end = (Math.max(width, height) - Math.min(width, height)) / 2;
  const [ax, ay, bx, by] = width >= height ? [cx - end, cy, cx + end, cy] : [cx, cy - end, cx, cy + end];
  const inside = (x: number, y: number): [number, number] => {
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    const [px, py] = [ax + (bx - ax) * t, ay + (by - ay) * t];
    const away = Math.hypot(x - px, y - py);
    return away <= reach ? [x, y] : [px + ((x - px) * reach) / away, py + ((y - py) * reach) / away];
  };
  const steps = (size: number) => Math.max(3, Math.ceil((size - 2 * AVOID_INSET_PX) / SAMPLE_GAP_PX) + 1);
  const [columns, rows] = [steps(width), steps(height)];
  const samples: Array<[number, number]> = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      samples.push(inside(
        left + AVOID_INSET_PX + ((width - 2 * AVOID_INSET_PX) * column) / (columns - 1),
        top + AVOID_INSET_PX + ((height - 2 * AVOID_INSET_PX) * row) / (rows - 1),
      ));
    }
  }
  return samples;
}

/** True when a line of the element's own words comes `under` the launcher: not its padding, nor the blank end of a short line. */
function wordsUnder(element: Element, range: Range, under: (line: DOMRect) => boolean): boolean {
  for (const node of element.childNodes) {
    if (node.nodeType !== 3 || !node.nodeValue?.trim()) continue;
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) if (under(line)) return true;
  }
  return false;
}

/**
 * True when the launcher rests over something on the page that takes a tap,
 * or, with `copy` (CLEAR_COPY_PAGE), over the page's words. Each sample
 * (launcherSamples) reads the topmost element beneath the launcher; the
 * launcher itself is skipped. Words count by their lines: a line reaching
 * more than COPY_INSET_PX inside the launcher's rim is covered, so a word
 * under its edge counts too, which no sample reaches.
 */
export function launcherCoversAction(
  target: HTMLElement,
  at: Pick<Document, 'elementsFromPoint'> & Partial<Pick<Document, 'createRange'>> = document,
  copy = false,
): boolean {
  if (typeof at.elementsFromPoint !== 'function') return false;
  const rect = target.getBoundingClientRect();
  if (rect.width <= AVOID_INSET_PX * 2 || rect.height <= AVOID_INSET_PX * 2) return false;
  // Measure against the launcher's unscaled box so scale(0.88) while hidden
  // cannot clear an edge sample and oscillate back into view.
  const width = Math.max(rect.width, target.offsetWidth || 0);
  const height = Math.max(rect.height, target.offsetHeight || 0);
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const samples = launcherSamples(cx, cy, width, height);
  const range = copy ? at.createRange?.() : undefined;
  // The launcher's rounded shape: everything within its radius of the line
  // between the centres of its round ends (a point for the circle).
  const end = Math.abs(width - height) / 2;
  const [ex, ey] = width >= height ? [end, 0] : [0, end];
  const reach = Math.min(width, height) / 2 - COPY_INSET_PX;
  const under = (line: DOMRect): boolean => Math.hypot(
    Math.max(cx - ex - line.right, line.left - cx - ex, 0),
    Math.max(cy - ey - line.bottom, line.top - cy - ey, 0),
  ) < reach;
  const read = new Set<Element>();
  return samples.some(([x, y]) => {
    const beneath = at.elementsFromPoint(x, y).find((element) => element !== target && !target.contains(element));
    if (!beneath) return false;
    if (beneath.closest(PROTECTED_ACTION)) return true;
    if (!range || read.has(beneath)) return false;
    read.add(beneath);
    return wordsUnder(beneath, range, under);
  });
}

/**
 * The step-aside's watch on what changes after first paint without a scroll,
 * a resize or a click: an island that hydrates late (the profile's "Send my
 * card" row), or a state the root reveals once storage has been read
 * (data-pf-wait). `check` runs once a burst of such changes has been quiet for
 * SCROLL_SETTLE_MS: one check a burst, never one a frame. Nothing is watched
 * while the launcher is not drawn (a page rule hides it; the ResizeObserver
 * sees it come back), and only the root while the site menu or an overlay
 * owns the screen, so that their closing still brings a check.
 */
function watchLatePageChanges(target: HTMLElement, check: () => void): void {
  if (typeof MutationObserver === 'undefined') return;
  const root = document.documentElement;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let drawn = true;
  let watching = -1;
  const observer = new MutationObserver((records) => {
    if (records.some(({ type, target: node, addedNodes, removedNodes }) => !target.contains(node)
      && (type === 'attributes' || [...addedNodes, ...removedNodes].some(({ nodeType }) => nodeType === 1)))) {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; check(); }, SCROLL_SETTLE_MS);
    }
    watch();
  });
  function watch(): void {
    const next = !drawn ? 0 : root.classList.contains('nav-menu-open') || root.hasAttribute('data-overlay') ? 1 : 2;
    if (next === watching) return;
    watching = next;
    observer.disconnect();
    if (next) observer.observe(root, { attributes: true });
    if (next === 2) observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: REVEAL_ATTRIBUTES });
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(([entry]) => {
      const now = Boolean(entry && entry.contentRect.width > 0);
      if (now === drawn) return;
      drawn = now;
      watch();
      if (drawn) check();
    }).observe(target);
  }
  watch();
}

/**
 * Beside syncLauncherWithFooterGuide: once a scroll stops, after a resize or
 * click-driven layout change, and once late changes to the page settle
 * (watchLatePageChanges), the launcher steps aside (`data-guide-avoid`) while
 * it covers a link or control, or a word on CLEAR_COPY_PAGE, and comes back
 * when it does not. A few hit tests per stop, never per frame. A focused
 * launcher stays, so keyboard users never lose it.
 */
function syncLauncherWithProtectedActions(): void {
  if (!launcher || protectedActionsWired) return;
  protectedActionsWired = true;
  let settleTimer: ReturnType<typeof setTimeout> | null = null;
  const updateLauncher = (): void => {
    if (settleTimer !== null) { clearTimeout(settleTimer); settleTimer = null; }
    if (!launcher) return;
    // When the site menu, the wing pages' phone menu or an overlay owns the
    // screen, CSS hides the launcher already; do not sample controls inside
    // it and leave data-guide-avoid stuck after Escape closes it.
    const root = document.documentElement;
    if (root.classList.contains('nav-menu-open') || root.hasAttribute('data-overlay') || root.querySelector(WING_MENU_OPEN)) return;
    const keepForFocus = document.activeElement === launcher;
    const copy = Boolean(document.querySelector(CLEAR_COPY_PAGE));
    launcher.toggleAttribute('data-guide-avoid', !keepForFocus && launcherCoversAction(launcher, document, copy));
  };
  const settle = (): void => {
    if (settleTimer !== null) clearTimeout(settleTimer);
    settleTimer = setTimeout(updateLauncher, SCROLL_SETTLE_MS);
  };
  // A browser with scrollend has the handler property (null until set). Keep
  // the settled scroll fallback wired too so instant programmatic scrolls
  // that omit scrollend still update cleanly without per-frame work.
  const scrollEnds = typeof (window as { onscrollend?: unknown }).onscrollend !== 'undefined';
  if (scrollEnds) window.addEventListener('scrollend', updateLauncher, { passive: true });
  window.addEventListener('scroll', settle, { passive: true });
  window.addEventListener('resize', settle, { passive: true });
  document.addEventListener('click', settle, { passive: true });
  launcher.addEventListener('focus', updateLauncher);
  launcher.addEventListener('blur', updateLauncher);
  watchLatePageChanges(launcher, updateLauncher);
  updateLauncher();
}

function wireOpeners(): void {
  if (openersWired) return;
  openersWired = true;
  document.querySelectorAll<HTMLElement>('[data-assistant-open]').forEach((button) => {
    button.dataset.guideWired = 'shell';
  });
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element
      ? event.target.closest<HTMLElement>('[data-assistant-open]')
      : null;
    if (!target || target === launcher) return;
    if (target instanceof HTMLAnchorElement
      && (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    void openAssistant(target.dataset.assistantLocale, target);
  });
}

/** Mount the icon-only launcher. Guide opens only after deliberate user action. */
export async function bootstrapGuide(requestedLocale?: string): Promise<void> {
  locale = normalizeLocale(requestedLocale);
  await ensureStylesheet();
  buildLauncher();
  launcher?.setAttribute('aria-label', currentCopy().open);
  syncLauncherWithFooterGuide();
  syncLauncherWithProtectedActions();
  wireOpeners();
}

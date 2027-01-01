import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OVERLAY_ATTRIBUTE,
  dismissModalLayers,
  isLayerOpen,
  overlayState,
  popLayer,
  pushLayer,
  resetOverlays,
  topLayer,
} from './overlay-stack';

type Listener = { fn: (event: any) => void; capture: boolean };

class FakeElement {
  style: Record<string, string> = { overflow: '' };
  attributes = new Map<string, string>();
  isConnected = true;
  rect = { top: 100, bottom: 144 };
  focusCalls: unknown[] = [];
  scrollCalls: unknown[] = [];
  constructor(readonly name: string, private readonly doc: FakeDocument | null = null) {}
  setAttribute(name: string, value: string) { this.attributes.set(name, String(value)); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  removeAttribute(name: string) { this.attributes.delete(name); }
  hasAttribute(name: string) { return this.attributes.has(name); }
  focus(options?: unknown) { this.focusCalls.push(options); if (this.doc) this.doc.activeElement = this; }
  getBoundingClientRect() { return this.rect; }
  scrollIntoView(options?: unknown) { this.scrollCalls.push(options); }
}

class FakeDocument {
  documentElement = new FakeElement('html');
  activeElement: FakeElement | null = null;
  openDialog: FakeElement | null = null;
  listeners = new Map<string, Listener[]>();
  addEventListener(type: string, fn: (event: any) => void, capture?: boolean | AddEventListenerOptions) {
    const list = this.listeners.get(type) ?? [];
    list.push({ fn, capture: capture === true || (typeof capture === 'object' && Boolean(capture?.capture)) });
    this.listeners.set(type, list);
  }
  querySelector(selector: string) { return selector === 'dialog[open]' ? this.openDialog : null; }
  /** Capture listeners first, then bubbling ones; stopImmediatePropagation ends it. */
  key(key: string) {
    const event = {
      key,
      isComposing: false,
      defaultPrevented: false,
      stopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
      stopPropagation() { this.stopped = true; },
    };
    const list = this.listeners.get('keydown') ?? [];
    for (const listener of [...list.filter((l) => l.capture), ...list.filter((l) => !l.capture)]) {
      listener.fn(event);
      if (event.stopped) break;
    }
    return event;
  }
}

let doc: FakeDocument;
let windowListeners: Map<string, Array<() => void>>;

beforeEach(() => {
  delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
  doc = new FakeDocument();
  windowListeners = new Map();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    innerHeight: 800,
    addEventListener(type: string, fn: () => void) {
      windowListeners.set(type, [...(windowListeners.get(type) ?? []), fn]);
    },
  });
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => { callback(); return 1; });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
});

const html = () => doc.documentElement;

describe('overlay stack', () => {
  it('keeps one versioned record on the page for every bundle', () => {
    pushLayer({ id: 'search', modal: true, onEscape: () => {} });
    const shared = (globalThis as { __zodiacsOverlays?: { v: number; layers: unknown[] } }).__zodiacsOverlays;
    expect(shared?.v).toBe(1);
    expect(shared?.layers).toHaveLength(1);
    expect(overlayState()).toBe(shared);
  });

  it('counts the scroll lock: Search, then Guide, then Escape twice restores the page once', () => {
    html().style.overflow = 'auto';
    const searchOpener = new FakeElement('search-button', doc);
    const guideOpener = new FakeElement('ask-button', doc);
    pushLayer({ id: 'search', modal: true, opener: searchOpener as unknown as HTMLElement, onEscape: () => popLayer('search') });
    expect(html().style.overflow).toBe('hidden');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('search');

    pushLayer({ id: 'guide', modal: true, opener: guideOpener as unknown as HTMLElement, onEscape: () => popLayer('guide') });
    expect(overlayState().savedOverflow).toBe('auto');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('guide');

    const first = doc.key('Escape');
    expect(first.defaultPrevented).toBe(true);
    expect(isLayerOpen('guide')).toBe(false);
    expect(isLayerOpen('search')).toBe(true);
    expect(html().style.overflow).toBe('hidden');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('search');
    expect(doc.activeElement).toBe(guideOpener);

    doc.key('Escape');
    expect(isLayerOpen('search')).toBe(false);
    expect(html().style.overflow).toBe('auto');
    expect(html().hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
    expect(overlayState().savedOverflow).toBeNull();
    expect(doc.activeElement).toBe(searchOpener);

    // Nothing open: Escape passes through untouched.
    expect(doc.key('Escape').defaultPrevented).toBe(false);
  });

  it('hands Search over to Guide without stacking two modals or moving focus twice', () => {
    const opener = new FakeElement('search-button', doc);
    pushLayer({ id: 'search', modal: true, opener: opener as unknown as HTMLElement, onEscape: () => popLayer('search') });
    popLayer('search', { focus: false });
    expect(opener.focusCalls).toHaveLength(0);
    expect(html().style.overflow).toBe('');
    pushLayer({ id: 'guide', modal: true, onEscape: () => popLayer('guide') });
    expect(overlayState().layers.map((layer) => layer.id)).toEqual(['guide']);
    expect(overlayState().savedOverflow).toBe('');
    doc.key('Escape');
    expect(overlayState().layers).toHaveLength(0);
    expect(html().style.overflow).toBe('');
  });

  it('binds a single capture listener that stops Escape before older bubbling handlers', () => {
    let older = 0;
    doc.addEventListener('keydown', () => { older += 1; });
    pushLayer({ id: 'search', modal: true, onEscape: () => popLayer('search') });
    pushLayer({ id: 'guide', modal: true, onEscape: () => popLayer('guide') });
    popLayer('guide');
    pushLayer({ id: 'guide', modal: true, onEscape: () => popLayer('guide') });
    expect((doc.listeners.get('keydown') ?? []).filter((listener) => listener.capture)).toHaveLength(1);
    doc.key('Escape');
    expect(older).toBe(0);
  });

  it('leaves Escape to an open native dialog (the chart reader) and never stacks it', () => {
    let closed = 0;
    pushLayer({ id: 'search', modal: true, onEscape: () => { closed += 1; popLayer('search'); } });
    doc.openDialog = new FakeElement('dialog');
    expect(topLayer()?.id).toBe('reader');
    const event = doc.key('Escape');
    expect(event.defaultPrevented).toBe(false);
    expect(event.stopped).toBe(false);
    expect(closed).toBe(0);
    expect(overlayState().layers.map((layer) => layer.id)).toEqual(['search']);
    doc.openDialog = null;
    expect(topLayer()?.id).toBe('search');
    doc.key('Escape');
    expect(closed).toBe(1);
  });

  it('returns focus without scrolling, then brings an off-screen opener into view', () => {
    const opener = new FakeElement('button', doc);
    opener.rect = { top: 1400, bottom: 1444 };
    pushLayer({ id: 'guide', modal: true, opener: opener as unknown as HTMLElement, onEscape: () => popLayer('guide') });
    doc.key('Escape');
    expect(opener.focusCalls).toEqual([{ preventScroll: true }]);
    expect(opener.scrollCalls).toEqual([{ block: 'nearest' }]);

    const visible = new FakeElement('button', doc);
    pushLayer({ id: 'guide', modal: true, opener: visible as unknown as HTMLElement, onEscape: () => popLayer('guide') });
    doc.key('Escape');
    expect(visible.focusCalls).toEqual([{ preventScroll: true }]);
    expect(visible.scrollCalls).toHaveLength(0);
  });

  it('does not pull focus when a layer underneath closes', () => {
    const below = new FakeElement('menu-button', doc);
    pushLayer({ id: 'menu', modal: false, opener: below as unknown as HTMLElement, onEscape: () => popLayer('menu') });
    pushLayer({ id: 'search', modal: true, onEscape: () => popLayer('search') });
    popLayer('menu');
    expect(below.focusCalls).toHaveLength(0);
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('search');
  });

  it('marks a non-modal layer without locking scroll', () => {
    pushLayer({ id: 'menu', modal: false, onEscape: () => popLayer('menu') });
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('menu');
    expect(html().style.overflow).toBe('');
    expect(overlayState().savedOverflow).toBeNull();
  });

  it('re-pushing an open modal keeps the saved page state', () => {
    html().style.overflow = 'scroll';
    pushLayer({ id: 'search', modal: true, onEscape: () => {} });
    pushLayer({ id: 'search', modal: true, onEscape: () => {} });
    expect(overlayState().layers).toHaveLength(1);
    popLayer('search');
    expect(html().style.overflow).toBe('scroll');
  });

  it('dismisses other open modal layers without moving focus when switching modals', () => {
    const guideOpener = new FakeElement('button', doc);
    let guideHidden = 0;
    html().style.overflow = 'auto';
    pushLayer({
      id: 'guide',
      modal: true,
      opener: guideOpener as unknown as HTMLElement,
      onEscape: () => popLayer('guide'),
      onReset: () => { guideHidden += 1; },
    });
    pushLayer({ id: 'menu', modal: false, onEscape: () => popLayer('menu') });

    dismissModalLayers('search');
    expect(guideHidden).toBe(1);
    expect(guideOpener.focusCalls).toHaveLength(0);
    expect(isLayerOpen('guide')).toBe(false);
    expect(isLayerOpen('menu')).toBe(true);

    pushLayer({ id: 'search', modal: true, onEscape: () => popLayer('search') });
    expect(topLayer()?.id).toBe('search');
    expect(html().style.overflow).toBe('hidden');
    doc.key('Escape');
    expect(isLayerOpen('search')).toBe(false);
    expect(html().style.overflow).toBe('auto');
  });

  it('closes everything on pagehide so a cached page starts with no layer open', () => {
    let hidden = 0;
    html().style.overflow = 'clip';
    pushLayer({ id: 'search', modal: true, onEscape: () => {}, onReset: () => { hidden += 1; } });
    pushLayer({ id: 'menu', modal: false, onEscape: () => {} });
    for (const listener of windowListeners.get('pagehide') ?? []) listener();
    expect(hidden).toBe(1);
    expect(overlayState().layers).toHaveLength(0);
    expect(html().style.overflow).toBe('clip');
    expect(html().hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
    resetOverlays();
    expect(html().style.overflow).toBe('clip');
  });
});

describe('overlay protocol parity with the plain-JS shim for the Astrofolio app', () => {
  const markers = (source: string) => {
    const start = source.indexOf('// overlay-shim:start');
    const end = source.indexOf('// overlay-shim:end');
    return start >= 0 && end > start ? source.slice(start, end) : null;
  };
  const lines = (block: string) => block.split('\n').map((line) => line.trim()).filter(Boolean);

  async function appShim() {
    const shim = markers(await readFile(new URL('./overlay-stack-shim.js', import.meta.url), 'utf8'));
    expect(shim).not.toBeNull();
    // Plain JavaScript, no JSX and no imports: it runs as written in the UMD bundle.
    expect(shim).not.toMatch(/<[A-Za-z]|\bimport\b|\bexport\b/);
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    return new Function(`${shim}\nreturn { pushOverlay, popOverlay };`)() as {
      pushOverlay: (layer: unknown) => void;
      popOverlay: (id: string) => boolean;
    };
  }

  it('is the copy src/app.jsx carries, line for line', async () => {
    const [shim, app] = await Promise.all([
      readFile(new URL('./overlay-stack-shim.js', import.meta.url), 'utf8'),
      readFile(new URL('../app.jsx', import.meta.url), 'utf8'),
    ]);
    const inApp = markers(app);
    expect(inApp).not.toBeNull();
    expect(lines(inApp!)).toEqual(lines(markers(shim)!));
  });

  it('runs from the generated public/assets/app.js as it does from the source', async () => {
    const built = await readFile(new URL('../../public/assets/app.js', import.meta.url), 'utf8');
    for (const name of ['overlayRecord', 'overlaySync', 'pushOverlay', 'popOverlay']) {
      expect(built).toContain(`function ${name}(`);
    }
    expect(built).toContain('__zodiacsOverlays');
  });

  it('shares one record and one counted scroll lock with the module', async () => {
    const app = await appShim();
    html().style.overflow = 'auto';
    let menuClosed = 0;
    app.pushOverlay({ id: 'menu', modal: true, onEscape: () => { menuClosed += 1; app.popOverlay('menu'); } });
    expect(html().style.overflow).toBe('hidden');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('menu');
    expect(overlayState().savedOverflow).toBe('auto');

    pushLayer({ id: 'search', modal: true, onEscape: () => popLayer('search') });
    expect(overlayState().layers.map((layer) => layer.id)).toEqual(['menu', 'search']);
    expect(overlayState().savedOverflow).toBe('auto');

    doc.key('Escape');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('menu');
    expect(html().style.overflow).toBe('hidden');

    // The module's single listener closes the app's layer through its own onEscape.
    doc.key('Escape');
    expect(menuClosed).toBe(1);
    expect(overlayState().layers).toHaveLength(0);
    expect(html().style.overflow).toBe('auto');
    expect(html().hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
  });

  it('either side can open first and the other close last', async () => {
    const app = await appShim();
    pushLayer({ id: 'search', modal: true, onEscape: () => {} });
    app.pushOverlay({ id: 'menu', modal: false, onEscape: () => {} });
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('menu');
    expect(app.popOverlay('search')).toBe(true);
    expect(html().style.overflow).toBe('');
    expect(html().getAttribute(OVERLAY_ATTRIBUTE)).toBe('menu');
    expect(popLayer('menu')).toBe(true);
    expect(app.popOverlay('menu')).toBe(false);
    expect(html().hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
  });

  it('recovers the same way from a record of an unknown version', async () => {
    const app = await appShim();
    (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays = { v: 0 };
    app.pushOverlay({ id: 'menu', modal: false, onEscape: () => {} });
    expect(overlayState().v).toBe(1);
    expect(overlayState().layers.map((layer) => layer.id)).toEqual(['menu']);
  });
});

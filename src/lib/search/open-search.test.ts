import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PENDING_NOTICE_MS, SEARCH_COPY, SEARCH_STARTERS, cycleFocus, offerGuide, resultsFor, sameResults, searchStatus } from './open-search';

describe('search status by index state', () => {
  it('never says nothing matches, and offers no Guide hand-off, while the index is on its way', () => {
    for (const state of ['idle', 'pending'] as const) {
      const quiet = searchStatus(state, 'saturn return', 0, false);
      expect(quiet).toEqual({ text: '', hidden: true, retry: false, offerGuide: false });
      const due = searchStatus(state, 'what is my rising sign?', 0, true);
      expect(due).toEqual({ text: SEARCH_COPY.pending, hidden: false, retry: false, offerGuide: false });
      expect(due.text).not.toContain('Nothing matches');
    }
    expect(SEARCH_COPY.pending).toBe('Getting search ready.');
    expect(PENDING_NOTICE_MS).toBe(2000);
  });

  it('keeps the hint for a short query in every state but error', () => {
    for (const state of ['idle', 'pending', 'ready'] as const) {
      expect(searchStatus(state, 'a', 0, true).text).toBe(SEARCH_COPY.hint);
    }
  });

  it('points an empty box at six starting places, with or without the index', () => {
    expect(SEARCH_STARTERS.map((entry) => entry.title)).toEqual([
      'Birth chart', 'Today’s sky', 'Compatibility', 'Mercury retrograde', 'Moon sign', 'Rising sign',
    ]);
    for (const state of ['idle', 'pending', 'ready', 'error'] as const) {
      expect(resultsFor('', null, state)).toEqual(SEARCH_STARTERS);
      expect(resultsFor(' a', null, state)).toHaveLength(6);
    }
    expect(resultsFor('saturn', null, 'pending')).toEqual([]);
    expect(SEARCH_COPY.hint.match(/type to search/giu)).toHaveLength(1);
  });

  it('offers Try again on error, whatever was typed', () => {
    const failed = searchStatus('error', 'aries', 0, false);
    expect(failed.text).toBe(SEARCH_COPY.unavailable);
    expect(failed.retry).toBe(true);
    expect(failed.hidden).toBe(false);
    expect(SEARCH_COPY.retry).toBe('Try again');
  });

  it('ranks as before once ready', () => {
    expect(searchStatus('ready', 'zzzz', 0, false)).toEqual({
      text: 'Nothing matches “zzzz”.', hidden: false, retry: false, offerGuide: true,
    });
    expect(searchStatus('ready', 'aries', 3, false)).toMatchObject({ text: '3 results', hidden: true, offerGuide: false });
    expect(searchStatus('ready', 'what is a rising sign?', 4, false).offerGuide).toBe(offerGuide('what is a rising sign?', 4));
  });

  it('uses no em or en dash in the new words', () => {
    for (const text of Object.values(SEARCH_COPY)) expect(text).not.toMatch(/[\u2013\u2014]/u);
  });
});

describe('the chosen row in the search list', () => {
  const tokens = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');
  const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
  const token = (name: string): number[] => {
    const value = new RegExp(`${name}:\\s*([^;]+);`, 'u').exec(tokens)![1].trim();
    return value.startsWith('var(') ? token(/var\((--[\w-]+)\)/u.exec(value)![1]) : hex(value);
  };
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (rgb: number[]) => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };

  it('keeps its description and its kind at 4.5:1 or more on the chosen tint', async () => {
    const source = await readFile(new URL('./open-search.ts', import.meta.url), 'utf8');
    const fixes = source.slice(source.indexOf('const SEARCH_FIX_CSS'), source.indexOf('function addStyles('));
    const base = readFileSync(new URL('../../styles/base.css', import.meta.url), 'utf8');
    // The tint every page gets: the text colour at 10% over the panel (--void-1).
    const share = Number(/\.zsearch__opt\.is-active\{[^}]*background:color-mix\(in oklab,var\(--text,#EEF1F7\) (\d+)%,transparent\)/u.exec(fixes)![1]) / 100;
    expect(share).toBe(0.1);
    expect(base).toMatch(/\.zsearch__panel \{[^}]*background: var\(--void-1\);/u);
    const tint = token('--void-1').map((value, i) => value * (1 - share) + token('--text')[i] * share);
    // The faint ink of a row at rest would fall short there.
    expect(ratio(token('--faint'), tint)).toBeLessThan(4.5);
    expect(fixes).toContain('.zsearch__opt.is-active .zsearch__desc,.zsearch__opt.is-active .zsearch__kind{color:var(--muted,#8E96AB)}');
    expect(base).toContain('.zsearch__opt.is-active .zsearch__desc,\n.zsearch__opt.is-active .zsearch__kind { color: var(--muted); }');
    expect(hex('#8E96AB')).toEqual(token('--muted'));
    expect(ratio(token('--muted'), tint)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('search lists drawn again', () => {
  it('counts two lists the same only when they show the same places in the same order', () => {
    const [a, b] = SEARCH_STARTERS;
    expect(sameResults(SEARCH_STARTERS, [...SEARCH_STARTERS])).toBe(true);
    expect(sameResults([a, b], [b, a])).toBe(false);
    expect(sameResults([a], [a, b])).toBe(false);
    expect(sameResults([], [])).toBe(true);
  });
});

describe('search Tab cycle', () => {
  it('moves forward and back through the shown controls, wrapping at both ends', () => {
    const order = ['input', 'ask', 'close'];
    expect(cycleFocus(order, 'input', false)).toBe('ask');
    expect(cycleFocus(order, 'ask', false)).toBe('close');
    expect(cycleFocus(order, 'close', false)).toBe('input');
    expect(cycleFocus(order, 'input', true)).toBe('close');
    expect(cycleFocus(order, 'close', true)).toBe('ask');
    expect(cycleFocus(['input', 'close'], 'input', false)).toBe('close');
    expect(cycleFocus(['input', 'close'], 'input', true)).toBe('close');
    expect(cycleFocus(['input', 'close'], 'elsewhere', false)).toBe('input');
    expect(cycleFocus(['input', 'close'], null, true)).toBe('close');
    expect(cycleFocus([], 'input', false)).toBeUndefined();
  });
});

describe('search source contract', () => {
  it('leaves the scroll lock and Escape to the overlay stack, and keeps its bundle address', async () => {
    const [source, siteNav] = await Promise.all([
      readFile(new URL('./open-search.ts', import.meta.url), 'utf8'),
      readFile(new URL('../../components/SiteNav.astro', import.meta.url), 'utf8').catch(() => ''),
    ]);
    expect(source).not.toContain('style.overflow');
    expect(source).not.toMatch(/addEventListener\('keydown'[^\n]*true\)/u);
    expect(source).toContain("import { dismissModalLayers, nativeDialogOpen, popLayer, pushLayer } from '../overlay-stack';");
    expect(source).toContain("if (nativeDialogOpen()) return;");
    expect(source).toContain("dismissModalLayers('search');");
    expect(source).toContain("id: 'search',");
    expect(source).toContain("popLayer('search'");
    // Ask Guide leaves the stack first, without moving focus, so only one modal is open.
    const ask = source.slice(source.indexOf('function askGuide('), source.indexOf('const track ='));
    expect(ask.indexOf('close(false);')).toBeGreaterThan(-1);
    expect(ask.indexOf('close(false);')).toBeLessThan(ask.indexOf('opener.click();'));
    if (siteNav) expect(siteNav).toContain("import('/assets/search-ui.js?v=search-ranking-2')");
  });

  it('fits a 320px screen and marks the chosen result with more than colour', async () => {
    const source = await readFile(new URL('./open-search.ts', import.meta.url), 'utf8');
    const fixes = source.slice(source.indexOf('const SEARCH_FIX_CSS'), source.indexOf('function addStyles('));
    expect(fixes).toContain('.zsearch__head svg{flex:0 0 15px}');
    expect(fixes).toContain('.zsearch__input{min-inline-size:0;flex:1 1 auto}');
    expect(fixes).toContain('.zsearch__status{overflow-wrap:anywhere}');
    expect(fixes).toMatch(/\.zsearch__x\{[^}]*inline-size:44px;block-size:44px/u);
    expect(fixes).toContain('.zsearch__opt.is-active{box-shadow:inset 3px 0 0 var(--text,#EEF1F7);background:color-mix(in oklab,var(--text,#EEF1F7) 10%,transparent)}');
  });
});

/* ---------- The real dialog on a small fake page ---------- */

type Handler = (event: any) => void;

class Node {
  children: Node[] = [];
  parentNode: Node | null = null;
  attributes = new Map<string, string>();
  listeners = new Map<string, Handler[]>();
  hidden = false;
  className = '';
  id = '';
  value = '';
  type = '';
  placeholder = '';
  autocomplete = '';
  spellcheck = true;
  href = '';
  src = '';
  alt = '';
  width = 0;
  height = 0;
  innerHTML = '';
  private text = '';
  constructor(readonly tagName: string, readonly doc: FakeDocument) {}
  get textContent() { return this.text + this.children.map((child) => child.textContent).join(''); }
  set textContent(value: string) { this.text = value; this.children = []; }
  get isConnected() { let node: Node | null = this; while (node) { if (node === this.doc.body) return true; node = node.parentNode; } return false; }
  get classList() {
    return {
      toggle: (name: string, on: boolean) => {
        const names = new Set(this.className.split(/\s+/).filter(Boolean));
        if (on) names.add(name); else names.delete(name);
        this.className = [...names].join(' ');
      },
    };
  }
  setAttribute(name: string, value: string) { this.attributes.set(name, String(value)); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  removeAttribute(name: string) { this.attributes.delete(name); }
  hasAttribute(name: string) { return this.attributes.has(name); }
  append(...nodes: Node[]) { for (const node of nodes) this.appendChild(node); }
  appendChild(node: Node) { node.parentNode = this; this.children.push(node); return node; }
  addEventListener(type: string, fn: Handler) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  dispatch(type: string, init: Record<string, unknown> = {}) {
    const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {}, ...init };
    let node: Node | null = this;
    while (node) { for (const fn of node.listeners.get(type) ?? []) fn(event); node = node.parentNode; }
    return event;
  }
  click() { this.dispatch('click'); }
  focus() { this.doc.activeElement = this; }
  scrollIntoView() {}
  getBoundingClientRect() { return { top: 10, bottom: 40 }; }
  find(className: string): Node | undefined {
    if (this.className.split(/\s+/).includes(className)) return this;
    for (const child of this.children) { const hit = child.find(className); if (hit) return hit; }
    return undefined;
  }
}

class FakeDocument {
  body: Node;
  head: Node;
  documentElement: Node;
  activeElement: Node | null = null;
  keyListeners: Array<{ fn: Handler; capture: boolean }> = [];
  constructor() {
    this.body = new Node('BODY', this);
    this.head = new Node('HEAD', this);
    this.documentElement = new Node('HTML', this);
    (this.documentElement as unknown as { style: Record<string, string> }).style = { overflow: '' };
  }
  createElement(tag: string) { return new Node(tag.toUpperCase(), this); }
  querySelector(selector: string) {
    if (selector === 'style[data-zsearch-styles]') return this.head.children.find((node) => node.hasAttribute('data-zsearch-styles')) ?? null;
    if (selector === 'script[data-guide-loader], [data-guide-launcher]') return this.guide;
    return null;
  }
  guide: Node | null = null;
  addEventListener(type: string, fn: Handler, capture?: boolean) { if (type === 'keydown') this.keyListeners.push({ fn, capture: Boolean(capture) }); }
  key(key: string) {
    const event = { key, isComposing: false, defaultPrevented: false, stopped: false, preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    for (const listener of this.keyListeners) { listener.fn(event); if (event.stopped) break; }
    return event;
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const INDEX = [
  { kind: 'tool', path: '/saturn-return/', title: 'Saturn return', description: 'When yours hits.', keywords: ['saturn', 'return'] },
  { kind: 'sign', path: '/aries/', title: 'Aries', description: 'The ram.', keywords: ['aries'] },
];

describe('search dialog on the page', () => {
  let doc: FakeDocument;
  let fetches: Array<ReturnType<typeof deferred<{ ok: boolean; status: number; json: () => Promise<unknown> }>>>;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
    doc = new FakeDocument();
    fetches = [];
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
      addEventListener() {},
      innerHeight: 800,
      location: { href: '' },
    });
    vi.stubGlobal('getComputedStyle', () => ({ position: 'static' }));
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => { callback(); return 1; });
    vi.stubGlobal('fetch', () => {
      const next = deferred<{ ok: boolean; status: number; json: () => Promise<unknown> }>();
      fetches.push(next);
      return next.promise;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
  });

  const ok = () => ({ ok: true, status: 200, json: async () => INDEX });
  const flush = async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve(); };

  it('holds a quiet status while pending, says it is getting ready after the wait, then ranks the typed query', async () => {
    const { openSearch } = await import('./open-search');
    const opener = doc.createElement('button');
    doc.body.appendChild(opener);
    const opening = openSearch(opener as unknown as HTMLElement);
    const root = doc.body.find('zsearch')!;
    const input = doc.body.find('zsearch__input')!;
    const status = doc.body.find('zsearch__status')!;
    const ask = doc.body.find('zsearch__ask')!;
    expect(root.hidden).toBe(false);
    expect((doc.documentElement as unknown as { style: { overflow: string } }).style.overflow).toBe('hidden');
    expect(doc.documentElement.getAttribute('data-overlay')).toBe('search');
    expect(doc.head.children[0]?.getAttribute('data-zsearch-styles')).toBe('full');

    input.value = 'saturn retu';
    input.dispatch('input');
    expect(status.hidden).toBe(true);
    expect(status.textContent).toBe('');
    expect(ask.hidden).toBe(true);

    vi.advanceTimersByTime(PENDING_NOTICE_MS - 1);
    expect(status.hidden).toBe(true);
    vi.advanceTimersByTime(1);
    expect(status.hidden).toBe(false);
    expect(status.textContent).toBe('Getting search ready.');
    expect(status.textContent).not.toContain('Nothing matches');

    fetches[0].resolve(ok());
    await opening;
    expect(input.value).toBe('saturn retu');
    expect(doc.body.find('zsearch__opt')?.textContent).toContain('Saturn return');
    expect(status.hidden).toBe(true);
  });

  it('keeps the chosen starter while the index arrives, and starts each open at the top', async () => {
    const { openSearch } = await import('./open-search');
    const opening = openSearch(null);
    const input = doc.body.find('zsearch__input')!;
    const list = doc.body.find('zsearch__list')! as Node & { scrollTop: number };
    const chosen = () => list.children.findIndex((li) => li.getAttribute('aria-selected') === 'true');
    const first = list.children[0];
    expect(list.children).toHaveLength(SEARCH_STARTERS.length);
    expect(chosen()).toBe(0);

    for (let i = 0; i < 3; i += 1) input.dispatch('keydown', { key: 'ArrowDown' });
    expect(chosen()).toBe(3);
    list.scrollTop = 90;

    // The quiet wait ends: the status line may change, the list does not.
    vi.advanceTimersByTime(PENDING_NOTICE_MS);
    expect(chosen()).toBe(3);
    expect(input.getAttribute('aria-activedescendant')).toBe('zsearch-opt-3');
    expect(list.children[0]).toBe(first);
    expect(list.scrollTop).toBe(90);

    // The index arrives with the box still empty: the same starters stay put.
    fetches[0].resolve(ok());
    await opening;
    expect(chosen()).toBe(3);
    expect(input.getAttribute('aria-activedescendant')).toBe('zsearch-opt-3');
    expect(list.children[0]).toBe(first);
    expect(list.scrollTop).toBe(90);
    input.dispatch('keydown', { key: 'Enter' });
    expect((window as unknown as { location: { href: string } }).location.href).toBe(SEARCH_STARTERS[3].path);

    // A new list starts at its top with its first option chosen.
    input.value = 'aries';
    input.dispatch('input');
    expect(list.children[0].textContent).toContain('Aries');
    expect(chosen()).toBe(0);
    expect(list.scrollTop).toBe(0);

    // Back to the starters, choose one, scroll, close, and open again.
    input.value = '';
    input.dispatch('input');
    input.dispatch('keydown', { key: 'ArrowDown' });
    input.dispatch('keydown', { key: 'ArrowDown' });
    expect(chosen()).toBe(2);
    list.scrollTop = 60;
    doc.key('Escape');
    expect(doc.body.find('zsearch')!.hidden).toBe(true);
    await openSearch(null);
    expect(list.children).toHaveLength(SEARCH_STARTERS.length);
    expect(chosen()).toBe(0);
    expect(input.getAttribute('aria-activedescendant')).toBe('zsearch-opt-0');
    expect(list.scrollTop).toBe(0);
  });

  it('keeps the query on error and re-ranks it after Try again', async () => {
    const { openSearch } = await import('./open-search');
    const opening = openSearch(null);
    const input = doc.body.find('zsearch__input')!;
    const status = doc.body.find('zsearch__status')!;
    const retry = doc.body.find('zsearch__retry')!;
    input.value = 'aries';
    input.dispatch('input');
    fetches[0].resolve({ ok: false, status: 503, json: async () => [] });
    await opening;
    expect(status.textContent).toBe(SEARCH_COPY.unavailable);
    expect(retry.hidden).toBe(false);
    expect(input.value).toBe('aries');

    retry.click();
    expect(doc.activeElement).toBe(input);
    await flush();
    expect(fetches).toHaveLength(2);
    fetches[1].resolve(ok());
    await flush();
    expect(retry.hidden).toBe(true);
    expect(input.value).toBe('aries');
    expect(doc.body.find('zsearch__opt')?.textContent).toContain('Aries');
  });

  it('cycles Tab through the field, Ask Guide when shown, and close', async () => {
    const { openSearch } = await import('./open-search');
    const opening = openSearch(null);
    fetches[0].resolve(ok());
    await opening;
    const panel = doc.body.find('zsearch__panel')!;
    const input = doc.body.find('zsearch__input')!;
    const close = doc.body.find('zsearch__x')!;
    const ask = doc.body.find('zsearch__ask')!;
    input.focus();
    panel.dispatch('keydown', { key: 'Tab', shiftKey: false });
    expect(doc.activeElement).toBe(close);
    panel.dispatch('keydown', { key: 'Tab', shiftKey: false });
    expect(doc.activeElement).toBe(input);

    input.value = 'nothing like this';
    input.dispatch('input');
    expect(ask.hidden).toBe(false);
    panel.dispatch('keydown', { key: 'Tab', shiftKey: false });
    expect(doc.activeElement).toBe(ask);
    panel.dispatch('keydown', { key: 'Tab', shiftKey: true });
    expect(doc.activeElement).toBe(input);
    panel.dispatch('keydown', { key: 'Tab', shiftKey: true });
    expect(doc.activeElement).toBe(close);
  });

  it('closes on Escape through the stack and restores the page once', async () => {
    const { openSearch } = await import('./open-search');
    const html = doc.documentElement as unknown as Node & { style: { overflow: string } };
    html.style.overflow = 'auto';
    const opener = doc.createElement('button');
    doc.body.appendChild(opener);
    const opening = openSearch(opener as unknown as HTMLElement);
    fetches[0].resolve(ok());
    await opening;
    expect(html.style.overflow).toBe('hidden');
    doc.key('Escape');
    expect(doc.body.find('zsearch')!.hidden).toBe(true);
    expect(html.style.overflow).toBe('auto');
    expect(html.hasAttribute('data-overlay')).toBe(false);
    expect(doc.activeElement).toBe(opener);
  });

  it('leaves the stack before handing a question to Guide', async () => {
    const { openSearch } = await import('./open-search');
    const { overlayState, pushLayer, popLayer } = await import('../overlay-stack');
    const html = doc.documentElement as unknown as Node & { style: { overflow: string } };
    const opener = doc.createElement('button');
    doc.body.appendChild(opener);
    doc.guide = doc.createElement('button');
    let layersAtGuideOpen: string[] = [];
    doc.body.addEventListener('click', (event) => {
      if (!(event.target as Node).hasAttribute('data-assistant-open')) return;
      layersAtGuideOpen = overlayState().layers.map((layer) => layer.id);
      pushLayer({ id: 'guide', modal: true, onEscape: () => popLayer('guide') });
    });
    const opening = openSearch(opener as unknown as HTMLElement);
    fetches[0].resolve(ok());
    await opening;
    const input = doc.body.find('zsearch__input')!;
    input.value = 'what does my moon sign mean?';
    input.dispatch('input');
    doc.body.find('zsearch__ask')!.click();
    expect(layersAtGuideOpen).toEqual([]);
    expect(overlayState().layers.map((layer) => layer.id)).toEqual(['guide']);
    expect(doc.activeElement).not.toBe(opener);
    doc.key('Escape');
    expect(overlayState().layers).toHaveLength(0);
    expect(html.style.overflow).toBe('');
  });
});

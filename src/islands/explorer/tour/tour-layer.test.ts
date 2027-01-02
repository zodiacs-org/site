import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OVERLAY_ATTRIBUTE, overlayState, popLayer, pushLayer, resetOverlays } from '../../../lib/overlay-stack';
import { TOUR_BUTTON_GUARD_MS, bindTourLayer, createButtonGuard, inertOutside, openTourLayer } from './tour-layer';

/* A small stand-in for the page: enough tree for inert, keys and the root's style. */
class Node {
  children: Node[] = [];
  parent: Node | null = null;
  inert = false;
  attributes = new Map<string, string>();
  className: string;
  constructor(public tagName: string, className = '', attributes: Record<string, string> = {}) {
    this.className = className;
    for (const [name, value] of Object.entries(attributes)) this.attributes.set(name, value);
  }
  add(...nodes: Node[]) { for (const node of nodes) { node.parent = this; this.children.push(node); } return this; }
  contains(other: Node | null): boolean { for (let at = other; at; at = at.parent) if (at === this) return true; return false; }
  matches(selector: string): boolean {
    return selector.split(',').map((part) => part.trim()).some((part) => {
      if (part.startsWith('.')) return this.className.split(' ').includes(part.slice(1));
      const attribute = /^\[([\w-]+)(?:="([^"]*)")?\]$/u.exec(part);
      if (attribute) return this.attributes.has(attribute[1]) && (attribute[2] === undefined || this.attributes.get(attribute[1]) === attribute[2]);
      return this.tagName.toLowerCase() === part;
    });
  }
  querySelectorAll(selector: string): Node[] {
    const found: Node[] = [];
    const walk = (node: Node) => { for (const child of node.children) { if (child.matches(selector)) found.push(child); walk(child); } };
    walk(this);
    return found;
  }
  closest(selector: string): Node | null { for (let at: Node | null = this; at; at = at.parent) if (at.matches(selector)) return at; return null; }
}

function page() {
  const body = new Node('BODY');
  const nav = new Node('NAV');
  const script = new Node('SCRIPT');
  const main = new Node('MAIN');
  const result = new Node('DIV', 'calc__result');
  const form = new Node('FORM');
  const live = new Node('P', 'sr-only', { 'aria-live': 'polite' });
  const explorer = new Node('DIV', 'xplr');
  const wheelbox = new Node('DIV', 'xplr__wheelbox');
  const aside = new Node('DIV', 'xplr__aside');
  const card = new Node('DIV', 'tour', { 'data-tour-card': '' });
  const footer = new Node('FOOTER');
  const search = new Node('DIV', 'zsearch', { role: 'dialog' });
  const already = new Node('DIV');
  already.inert = true;
  body.add(nav, script, main.add(form, result.add(live, explorer.add(wheelbox, aside.add(card)))), footer, search, already);
  return { body, nav, script, main, result, form, live, explorer, wheelbox, card, footer, search, already };
}

describe('only the explorer stays live behind the tour on a phone', () => {
  it('makes every branch without the explorer inert, and enters the ones that hold it', () => {
    const p = page();
    const undo = inertOutside(p.body as unknown as Element, p.explorer as unknown as Element);
    expect([p.nav, p.footer, p.form].map((node) => node.inert)).toEqual([true, true, true]);
    // On the way to the explorer nothing is inert, and nothing inside it.
    expect([p.main, p.result, p.explorer, p.wheelbox, p.card].map((node) => node.inert)).toEqual([false, false, false, false, false]);
    // Announcements and other dialogs stay live; scripts are left alone.
    expect([p.live.inert, p.search.inert, p.script.inert]).toEqual([false, false, false]);
    undo();
    expect([p.nav, p.footer, p.form].map((node) => node.inert)).toEqual([false, false, false]);
    // What was inert before stays inert.
    expect(p.already.inert).toBe(true);
  });
});

describe('the tour on the overlay stack', () => {
  let listeners: Map<string, ((event: unknown) => void)[]>;
  let root: { style: Record<string, string>; attributes: Map<string, string>; setAttribute(n: string, v: string): void; removeAttribute(n: string): void; getAttribute(n: string): string | null; hasAttribute(n: string): boolean };
  let p: ReturnType<typeof page>;

  beforeEach(() => {
    listeners = new Map();
    p = page();
    root = {
      style: { overflow: '' },
      attributes: new Map(),
      setAttribute(name, value) { this.attributes.set(name, value); },
      removeAttribute(name) { this.attributes.delete(name); },
      getAttribute(name) { return this.attributes.get(name) ?? null; },
      hasAttribute(name) { return this.attributes.has(name); },
    };
    delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
    vi.stubGlobal('document', {
      documentElement: root,
      body: p.body,
      querySelector: () => null,
      addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    });
    vi.stubGlobal('window', { addEventListener: () => {} });
  });
  afterEach(() => {
    resetOverlays();
    vi.unstubAllGlobals();
    delete (globalThis as { __zodiacsOverlays?: unknown }).__zodiacsOverlays;
  });

  const escape = () => {
    const event = { key: 'Escape', isComposing: false, stopped: false, preventDefault() {}, stopImmediatePropagation() { this.stopped = true; } };
    for (const listener of listeners.get('keydown') ?? []) listener(event);
    return event;
  };

  it('on a phone holds the page, names itself the top layer and makes the rest inert, then undoes all of it', () => {
    let ended = 0;
    const close = openTourLayer({ card: p.card as unknown as HTMLElement, phone: true, onEscape: () => { ended += 1; } });
    expect(root.style.overflow).toBe('hidden');
    expect(root.getAttribute(OVERLAY_ATTRIBUTE)).toBe('tour');
    expect(overlayState().layers.map((layer) => [layer.id, layer.modal])).toEqual([['tour', true]]);
    expect(p.nav.inert && p.footer.inert && p.form.inert).toBe(true);
    expect(p.wheelbox.inert || p.card.inert).toBe(false);
    // Escape from anywhere (the wheel, say) reaches the tour and stops there.
    const event = escape();
    expect(ended).toBe(1);
    expect(event.stopped).toBe(true);
    close();
    expect(root.style.overflow).toBe('');
    expect(root.hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
    expect(overlayState().layers).toHaveLength(0);
    expect(p.nav.inert || p.footer.inert || p.form.inert).toBe(false);
  });

  it('on a wide screen takes Escape without holding the page or making anything inert', () => {
    let ended = 0;
    const close = openTourLayer({ card: p.card as unknown as HTMLElement, phone: false, onEscape: () => { ended += 1; } });
    expect(root.style.overflow).toBe('');
    expect(p.nav.inert).toBe(false);
    escape();
    expect(ended).toBe(1);
    close();
    expect(overlayState().layers).toHaveLength(0);
  });

  it('restores inertness and closes the tour when the overlay stack resets on pagehide', () => {
    let resets = 0;
    const close = openTourLayer({
      card: p.card as unknown as HTMLElement,
      phone: true,
      onEscape: () => {},
      onReset: () => { resets += 1; },
    });
    expect(root.style.overflow).toBe('hidden');
    expect(p.nav.inert && p.footer.inert && p.form.inert).toBe(true);
    resetOverlays();
    expect(resets).toBe(1);
    expect(root.style.overflow).toBe('');
    expect(root.hasAttribute(OVERLAY_ATTRIBUTE)).toBe(false);
    expect(p.nav.inert || p.footer.inert || p.form.inert).toBe(false);
    // Unmounting after a reset is a safe no-op.
    close();
    expect(p.nav.inert || p.footer.inert || p.form.inert).toBe(false);
  });

  it('replaces modal lock and inertness when the phone breakpoint changes', () => {
    let matches = true;
    const changeListeners = new Set<(event: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return matches; },
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => changeListeners.add(listener),
      removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => changeListeners.delete(listener),
    }));
    const close = bindTourLayer({ card: p.card as unknown as HTMLElement, onEscape: () => {} });
    expect(root.style.overflow).toBe('hidden');
    expect(p.nav.inert && p.footer.inert && p.form.inert).toBe(true);
    expect(overlayState().layers.map((layer) => [layer.id, layer.modal])).toEqual([['tour', true]]);

    // Rotate from phone portrait to wide landscape.
    matches = false;
    for (const listener of changeListeners) listener({ matches: false });
    expect(root.style.overflow).toBe('');
    expect(p.nav.inert || p.footer.inert || p.form.inert).toBe(false);
    expect(overlayState().layers.map((layer) => [layer.id, layer.modal])).toEqual([['tour', false]]);

    // Rotate back to phone width while Search sits above the tour: stack order stays intact.
    pushLayer({ id: 'search', modal: true, onEscape: () => {} });
    matches = true;
    for (const listener of changeListeners) listener({ matches: true });
    expect(root.style.overflow).toBe('hidden');
    expect(p.nav.inert && p.footer.inert && p.form.inert).toBe(true);
    expect(overlayState().layers.map((layer) => [layer.id, layer.modal])).toEqual([['tour', true], ['search', true]]);
    popLayer('search', { focus: false });
    expect(root.style.overflow).toBe('hidden');

    close();
    expect(changeListeners.size).toBe(0);
    expect(root.style.overflow).toBe('');
    expect(p.nav.inert || p.footer.inert || p.form.inert).toBe(false);
  });

  it('leaves focus to the tour, which hands it back itself', () => {
    const source = readFileSync(new URL('./tour-layer.ts', import.meta.url), 'utf8');
    expect(source).toContain("popLayer('tour', { focus: false });");
  });
});

describe('O2: one page per press of Back or Next', () => {
  it('holds a second tap within 260ms and lets keys, dots and swipes through', () => {
    let now = 1000;
    const allow = createButtonGuard(() => now);
    expect(TOUR_BUTTON_GUARD_MS).toBe(260);
    expect(allow('button')).toBe(true);
    now += 120;
    expect(allow('button')).toBe(false);
    expect(allow('key')).toBe(true);
    expect(allow('dot')).toBe(true);
    expect(allow('swipe')).toBe(true);
    expect(allow('init')).toBe(true);
    now += 139;
    expect(allow('button')).toBe(false);
    now = 1000 + TOUR_BUTTON_GUARD_MS;
    expect(allow('button')).toBe(true);
  });
});

describe('ChartTour wiring', () => {
  const source = readFileSync(new URL('./ChartTour.tsx', import.meta.url), 'utf8');

  it('checks the guard before anything else in go()', () => {
    const go = source.slice(source.indexOf('function go('));
    expect(go.indexOf('if (!buttonGuard(source)) return;')).toBeGreaterThan(0);
    expect(go.indexOf('if (!buttonGuard(source)) return;')).toBeLessThan(go.indexOf('cancelTween();'));
  });

  it('focuses each new chapter\'s heading without scrolling, whatever turned the page', () => {
    expect(source).toContain('requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));');
    expect(source).not.toMatch(/if \(source === 'init' \|\| source === 'dot'/u);
  });

  it('joins the stack on open, ends or steps back on Escape, and scrolls the wheel up once on a phone', () => {
    expect(source).toContain('const close = bindTourLayer({');
    expect(source).toContain('onEscape: () => escapeRef.current(),');
    expect(source).toContain('onReset: () => resetRef.current(),');
    expect(source).toMatch(/escapeRef\.current = \(\) => \{\s*if \(selection\) \{ onSelect\(null\); return; \}\s*exitTour\(\);/u);
    expect(source).toContain("if (phone) wheelbox?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });");
  });

  it('ends on three calm steps whose links carry nothing about the chart', () => {
    const finale = source.slice(source.indexOf('const finale = ('), source.indexOf('return (\n    <TourCard'));
    expect(finale).toContain("href={localizePath(locale, '/today/')}");
    expect(finale).toContain("href={localizePath(locale, '/compatibility/')}");
    expect(finale).toContain('onClick={onSave}');
    expect(finale).toContain("{saved\n        ? <p class=\"tour__step-saved\" role=\"status\"");
    // No query, no fragment, no birth detail anywhere in the addresses.
    for (const [, href] of finale.matchAll(/href=\{([^}]*)\}/gu)) expect(href).not.toMatch(/[?#]|utc|birth|lat|lon|date|time/iu);
    expect(finale.match(/class="btn [^"]*tour__step"/gu)).toHaveLength(3);
  });

  it('says the steps in plain words in every tour language, with no dashes, urgency or counts', async () => {
    const { tourText } = await import('./copy');
    for (const locale of ['en', 'es', 'pt', 'fr', 'it', 'ru'] as const) {
      for (const key of ['finaleLabel', 'finaleSave', 'finaleSaved', 'finaleToday', 'finaleCompare'] as const) {
        const text = tourText(locale, key);
        expect(text, `${locale} ${key}`).toBeTruthy();
        expect(text, `${locale} ${key}`).not.toMatch(/[\u2013\u2014!\d]|now|today only|hurry|limited/iu);
      }
    }
    expect(['finaleSave', 'finaleToday', 'finaleCompare'].map((key) => tourText('en', key as 'finaleSave'))).toEqual([
      'Save on this device', "See today's sky", 'Compare with a friend',
    ]);
  });

  it('names the sky its link opens: today, on the Today page', () => {
    const finale = source.slice(source.indexOf('const finale = ('), source.indexOf('return (\n    <TourCard'));
    expect(finale).toContain("href={localizePath(locale, '/today/')} data-tour-finale-today>{tourText(locale, 'finaleToday')}</a>");
    expect(source).not.toContain('finaleTomorrow');
  });

  it('keeps the receipt at the end of the first chapter, after its paragraphs', () => {
    const card = readFileSync(new URL('./TourCard.tsx', import.meta.url), 'utf8');
    expect(card).toMatch(/\{paragraphs\.map\([^\n]*\)\}\s*\{feature\}/u);
    // A beginner meets the person first: the receipt waits for the deeper levels.
    expect(source).toMatch(/case 'receipt': \{\s*(?:\/\/[^\n]*\n\s*)*if \(beginner\) break;\s*feature = \(\s*<p class="mono tour__receipt">/u);
  });
});

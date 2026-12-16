import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { describe, expect, it } from 'vitest';
import { availableLocalesForPath, englishOnlyCue, localizePath, type PageLocale } from '../lib/i18n';
import { CATALOG_LOCALES, SECTION_LOCALES } from '../lib/i18n/core';
import { MOBILE_DOCK_COPY, mobileDockTabs, type MobileDockTab } from '../lib/mobile-dock';
import { NAV_TOOLS } from '../lib/nav-tools';
import { SIGNS } from '../lib/signs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const stripComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//gu, '');
const nav = read('./SiteNav.astro');
const css = stripComments(nav.split('<style>')[1].split('</style>')[0]);
const frontmatter = nav.slice(nav.indexOf('---') + 3, nav.indexOf('---', nav.indexOf('---') + 3));
const processedScript = nav.match(/<script>([\s\S]*?)<\/script>/u)![1];
const inlineScripts = [...nav.matchAll(/<script is:inline>([\s\S]*?)<\/script>/gu)].map((match) => match[1]);
const dockScript = inlineScripts.find((script) => script.includes("'[data-mobile-dock]'"))!;
const PAGE_LOCALES: PageLocale[] = [...CATALOG_LOCALES, ...SECTION_LOCALES];

// ── CSS helpers (comments already stripped) ─────────────────────────────

interface MediaBlock { prelude: string; body: string; start: number; end: number }

/** Every top-level @media block: its prelude, its body and where it sits. */
function mediaBlocks(source: string): MediaBlock[] {
  const blocks: MediaBlock[] = [];
  let at = source.indexOf('@media');
  while (at !== -1) {
    const open = source.indexOf('{', at);
    let depth = 1;
    let end = open + 1;
    while (depth > 0) {
      if (source[end] === '{') depth += 1;
      if (source[end] === '}') depth -= 1;
      end += 1;
    }
    blocks.push({ prelude: source.slice(at + '@media'.length, open).trim(), body: source.slice(open + 1, end - 1), start: at, end });
    at = source.indexOf('@media', end);
  }
  return blocks;
}

/** Top-level rules only: every @media block is cut out. */
function topLevel(source: string): string {
  return mediaBlocks(source).reduceRight((out, { start, end }) => out.slice(0, start) + out.slice(end), source);
}

function ruleBody(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  const body = source.match(new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`, 'u'))?.[1];
  if (body === undefined) throw new Error(`Missing rule: ${selector}`);
  return body;
}

function declarations(source: string, selector: string): Record<string, string> {
  const body = ruleBody(source, selector);
  return Object.fromEntries([...body.matchAll(/([\w-]+)\s*:\s*([^;]+);/gu)].map(([, prop, value]) => [prop, value.trim()]));
}

/** A shorthand value split at its top-level spaces (calc() and max() stay whole). */
function splitValue(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (/\s/u.test(char) && depth === 0) {
      if (current) parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/** Selector specificity as [ids, classes/attributes/pseudo-classes, types]. */
function specificity(selector: string): [number, number, number] {
  const flat = selector.replace(/:global\((.*)\)/u, '$1').replace(/:not\(([^()]*(?:\([^()]*\))?)\)/gu, ' $1');
  const score: [number, number, number] = [0, 0, 0];
  for (const token of flat.match(/#[\w-]+|\.[\w-]+|\[[^\]]+\]|::?[\w-]+(?:\([^)]*\))?|(?<![\w-])[a-z][\w-]*/giu) ?? []) {
    if (token.startsWith('#')) score[0] += 1;
    else if (token.startsWith('::')) score[2] += 1;
    else if (/^[.[:]/u.test(token)) score[1] += 1;
    else score[2] += 1;
  }
  return score;
}
const outranks = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const px = (value: string) => Number.parseFloat(value.match(/(-?[\d.]+)px/u)![1]);
const dockTiers = mediaBlocks(css).filter(({ body }) => /\.mobile-dock \{ display: grid; \}/u.test(body));

// ── Fake DOM for the inline dock helper ─────────────────────────────────

interface FakeNode {
  hidden: boolean;
  open?: boolean;
  tag: string;
  classes: Set<string>;
  ariaModal?: string;
  position?: string;
  rendered?: boolean;
  [key: string]: unknown;
}

interface NodeInit {
  hidden?: boolean;
  open?: boolean;
  tag?: string;
  classes?: string[];
  ariaModal?: string;
  position?: string;
  rendered?: boolean;
  [key: string]: unknown;
}

function node(init: NodeInit = {}): FakeNode {
  const classes = new Set(init.classes ?? []);
  const self: FakeNode = {
    hidden: false,
    tag: 'DIV',
    rendered: true,
    position: 'static',
    ...init,
    classes,
    classList: {
      contains: (name: string) => classes.has(name),
      toggle: (name: string, force: boolean) => {
        if (force) classes.add(name); else classes.delete(name);
        return force;
      },
    },
    getClientRects: () => ({ length: self.rendered ? 1 : 0 }),
    matches: (selector: string) => selector.split(',').some((part) => (
      part === 'dialog' ? self.tag === 'DIALOG' : part === '[aria-modal="true"]' ? self.ariaModal === 'true' : false
    )),
  };
  return self;
}

interface DockClick {
  target: unknown;
  button: number;
  detail: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
  preventDefault(): void;
}

/** A tab in the bar: the anchor (URL parts resolved from its href) and the icon and word inside it. */
function dockTab(current: 'page' | 'true' | undefined, href = '/today/') {
  const url = new URL(href, 'https://zodiacs.org');
  const anchor = {
    pathname: url.pathname,
    search: url.search,
    closest: (selector: string) => (selector === 'a[aria-current="page"]' && current === 'page' ? anchor : null),
  };
  const face = { closest: (selector: string) => anchor.closest(selector) };
  return { anchor, face };
}

interface DockHarnessOptions {
  readyState?: string;
  /** The primary pointer is a finger: (pointer: coarse). */
  coarse?: boolean;
  reducedMotion?: boolean;
  /** The browser has window.visualViewport. */
  visualViewport?: boolean;
}

function dockHarness({ readyState = 'complete', coarse = true, reducedMotion = false, visualViewport = true }: DockHarnessOptions = {}) {
  const writes: boolean[] = [];
  let hiddenValue = false;
  const dock = node();
  Object.defineProperty(dock, 'hidden', {
    get: () => hiddenValue,
    set: (value: boolean) => { writes.push(value); hiddenValue = value; },
  });
  // The attributes the keyboard tuck writes, every write recorded, and the bar's own listeners.
  const attributes = new Map<string, string>();
  const attributeWrites: string[] = [];
  const dockListeners = new Map<string, ((event: DockClick) => void)[]>();
  Object.assign(dock, {
    hasAttribute: (name: string) => attributes.has(name),
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attributeWrites.push(`${name}=${value}`); attributes.set(name, String(value)); },
    removeAttribute: (name: string) => { attributeWrites.push(`-${name}`); attributes.delete(name); },
    toggleAttribute: (name: string, force: boolean) => {
      // As in the DOM, a toggle that changes nothing writes nothing.
      if (force !== attributes.has(name)) {
        attributeWrites.push(force ? name : `-${name}`);
        if (force) attributes.set(name, ''); else attributes.delete(name);
      }
      return force;
    },
    addEventListener: (type: string, fn: (event: DockClick) => void) => {
      dockListeners.set(type, [...(dockListeners.get(type) ?? []), fn]);
    },
  });
  const menu = node({ hidden: true });
  const details = node({ tag: 'DETAILS', open: true });
  const searchListeners: (() => void)[] = [];
  const search = node({ addEventListener: (_type: string, fn: () => void) => searchListeners.push(fn) });
  const tools = node({
    hidden: true,
    querySelector: (selector: string) => (selector === '[data-tools-search]' ? search : null),
    querySelectorAll: (selector: string) => (selector === 'details[open]' ? [details].filter((el) => el.open) : []),
  });
  const glyph = node();
  const profile = node();
  const clicks: string[] = [];
  const toolsToggle = node({ expanded: 'true', click: () => clicks.push('tools-toggle') });
  const searchOpener = node({ click: () => clicks.push('search-open') });
  const overlays: FakeNode[] = [];
  const domReady: (() => void)[] = [];
  const frames: (() => void)[] = [];
  const observers: { callback: () => void; target: unknown; options: Record<string, unknown> }[] = [];
  const body = node();
  const matchesCover = (el: FakeNode) => el.classes.has('insp--card') || el.role === 'dialog'
    || el.ariaModal === 'true' || (el.tag === 'DIALOG' && el.open === true);

  const documentListeners = new Map<string, (() => void)[]>();
  const document = {
    readyState,
    body,
    activeElement: body as FakeNode,
    addEventListener: (type: string, fn: () => void) => {
      if (type === 'DOMContentLoaded') domReady.push(fn);
      else documentListeners.set(type, [...(documentListeners.get(type) ?? []), fn]);
    },
    querySelector: (selector: string) => ({
      '[data-mobile-dock]': dock,
      '[data-mobile-menu]': menu,
      '[data-tools-menu]': tools,
      '[data-profile-glyph]': glyph,
      '[data-dock-profile]': profile,
      '[data-search-open]': searchOpener,
      '[data-tools-toggle][aria-expanded="true"]': toolsToggle.expanded === 'true' ? toolsToggle : null,
    } as Record<string, unknown>)[selector] ?? null,
    querySelectorAll: (selector: string) => {
      expect(selector).toBe('.insp--card,[role="dialog"],[aria-modal="true"],dialog[open]');
      return overlays.filter(matchesCover);
    },
  };
  class MutationObserver {
    constructor(private callback: () => void) {}
    observe(target: unknown, options: Record<string, unknown>) { observers.push({ callback: this.callback, target, options }); }
  }
  // `viewport` takes the window's own events; `visual` is window.visualViewport.
  const viewport = new EventTarget();
  const sheetMedia = new EventTarget();
  const pointer = { matches: coarse };
  const motion = { matches: reducedMotion };
  const visual = Object.assign(new EventTarget(), { height: 800, scale: 1 });
  const scrolls: unknown[] = [];
  const media: Record<string, unknown> = {
    '(max-width: 959.5px)': sheetMedia,
    '(pointer: coarse)': pointer,
    '(prefers-reduced-motion: reduce)': motion,
  };
  const window = {
    MutationObserver,
    addEventListener: viewport.addEventListener.bind(viewport),
    matchMedia: (query: string) => {
      if (!(query in media)) throw new Error(`Unexpected media query: ${query}`);
      return media[query];
    },
    visualViewport: visualViewport ? visual : undefined,
    innerWidth: 390,
    innerHeight: 800,
    scrollY: 0,
    location: { pathname: '/today/', search: '', hash: '' },
    scrollTo: (options: unknown) => { scrolls.push(options); },
  };
  runInNewContext(dockScript, {
    window,
    document,
    MutationObserver,
    requestAnimationFrame: (fn: () => void) => frames.push(fn),
    getComputedStyle: (el: FakeNode) => ({ position: el.position }),
  });
  const mutate = () => { for (const observer of observers) observer.callback(); };
  const flush = () => { while (frames.length) frames.shift()!(); };
  const settle = () => { mutate(); flush(); };
  const fireDocument = (type: string) => { for (const fn of documentListeners.get(type) ?? []) fn(); };
  const focus = (el: FakeNode) => { document.activeElement = el; fireDocument('focusin'); flush(); };
  const blur = () => { document.activeElement = body; fireDocument('focusout'); flush(); };
  /** The visual viewport loses `inset` px to a keyboard (0 closes it), zoom aside. */
  const keyboard = (inset: number, scale = 1) => {
    visual.scale = scale;
    visual.height = (window.innerHeight - inset) / scale;
    visual.dispatchEvent(new Event('resize'));
    flush();
  };
  const click = (target: unknown, init: Partial<DockClick> = {}): DockClick => {
    const event: DockClick = {
      target, button: 0, detail: 1, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...init,
    };
    for (const fn of dockListeners.get('click') ?? []) fn(event);
    return event;
  };
  const tucked = () => attributes.has('inert');
  return {
    viewport, visual, sheetMedia, pointer, motion, window, document, dock, menu, tools, details, glyph, profile, overlays, observers, frames, domReady,
    writes, attributes, attributeWrites, dockListeners, documentListeners, scrolls, clicks, toolsToggle, search: searchListeners,
    settle, mutate, flush, fireDocument, focus, blur, keyboard, click, tucked,
  };
}

// ── Fake DOM for the processed nav module (keyboard grid) ───────────────

class El {
  attrs = new Map<string, string>();
  listeners = new Map<string, ((event: FakeEvent) => void)[]>();
  classes = new Set<string>();
  hidden = false;
  tabIndex = 0;
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  parentElement: El | null = null;
  queries = new Map<string, El[]>();
  constructor(private doc: { activeElement: El | null }, public name = 'el') {}
  get classList() {
    const classes = this.classes;
    return {
      add: (...names: string[]) => names.forEach((name) => classes.add(name)),
      remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
      toggle: (name: string, force?: boolean) => ((force ?? !classes.has(name)) ? classes.add(name) : classes.delete(name)),
      contains: (name: string) => classes.has(name),
    };
  }
  setAttribute(name: string, value: string) { this.attrs.set(name, String(value)); }
  getAttribute(name: string) { return this.attrs.get(name) ?? null; }
  hasAttribute(name: string) { return this.attrs.has(name); }
  addEventListener(type: string, fn: (event: FakeEvent) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  fire(type: string, init: Partial<FakeEvent> = {}): FakeEvent {
    const event: FakeEvent = {
      type,
      target: this,
      relatedTarget: null,
      defaultPrevented: false,
      propagationStopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
      ...init,
    };
    for (const fn of this.listeners.get(type) ?? []) fn(event);
    return event;
  }
  querySelectorAll(selector: string) { return this.queries.get(selector) ?? []; }
  querySelector(selector: string) { return this.queries.get(selector)?.[0] ?? null; }
  contains(other: El | null) {
    for (let current = other; current; current = current.parentElement) if (current === this) return true;
    return false;
  }
  closest() { return null; }
  focus() { this.doc.activeElement = this; this.fire('focus'); }
  getBoundingClientRect() { return { top: 0, bottom: 0 }; }
}
interface FakeEvent {
  type: string;
  key?: string;
  shiftKey?: boolean;
  target: El;
  relatedTarget: El | null;
  defaultPrevented: boolean;
  propagationStopped: boolean;
  preventDefault(): void;
  stopPropagation(): void;
}

function navHarness({ width = 1280, localized = false, legacyMedia = false } = {}) {
  const doc = { activeElement: null as El | null };
  const make = (name: string, parent: El | null = null) => {
    const el = new El(doc, name);
    el.parentElement = parent;
    return el;
  };
  const wrap = make('nav-wrap');
  const bar = make('nav', wrap);
  if (localized) bar.classes.add('nav--localized');
  const toolsToggle = make('tools-toggle', bar);
  const signsToggle = make('signs-toggle', bar);
  const toolsMenu = make('tools-menu', wrap);
  const signsMenu = make('signs-menu', wrap);
  const toolItems = Array.from({ length: 6 }, (_, i) => make(`tool-${i}`, toolsMenu));
  const signItems = Array.from({ length: 12 }, (_, i) => make(`sign-${i}`, signsMenu));
  const moreDrawer = make('more-drawer', toolsMenu);
  const moreLink = make('more-link', moreDrawer);
  const summary = make('more-summary', moreDrawer);
  toolsMenu.queries.set('[data-menu-item]', toolItems);
  signsMenu.queries.set('[data-menu-item]', signItems);
  toolsMenu.hidden = true;
  signsMenu.hidden = true;
  const burger = make('burger', bar);
  const mobileMenu = make('mobile-menu');
  const mobileLink = make('mobile-link', mobileMenu);
  mobileMenu.queries.set('a[href], button:not([disabled])', [mobileLink]);
  mobileMenu.hidden = true;
  const root = make('html');
  const pageLink = make('page-link', root);
  for (const toggle of [toolsToggle, signsToggle, burger]) toggle.setAttribute('aria-expanded', 'false');
  const glyph = make('glyph', bar);
  const documentListeners = new Map<string, ((event: FakeEvent) => void)[]>();
  const document = {
    get activeElement() { return doc.activeElement; },
    documentElement: root,
    querySelector: (selector: string) => ({
      '[data-nav]': bar,
      '[data-tools-toggle]': toolsToggle,
      '[data-tools-menu]': toolsMenu,
      '[data-signs-toggle]': signsToggle,
      '[data-signs-menu]': signsMenu,
      '[data-menu-toggle]': burger,
      '[data-mobile-menu]': mobileMenu,
      '[data-profile-glyph]': glyph,
    } as Record<string, El>)[selector] ?? null,
    addEventListener: (type: string, fn: (event: FakeEvent) => void) => {
      documentListeners.set(type, [...(documentListeners.get(type) ?? []), fn]);
    },
  };
  const mediaChanges: ((width: number) => void)[] = [];
  const frames: (() => void)[] = [];
  const window = {
    setTimeout: () => 0,
    clearTimeout: () => undefined,
    addEventListener: () => undefined,
    matchMedia(query: string) {
      const [, bound, value] = /^\((min|max)-width: ([\d.]+)px\)$/u.exec(query)!;
      const matches = (width: number) => bound === 'min' ? width >= Number(value) : width <= Number(value);
      const target = new EventTarget();
      const media = {
        matches: matches(width),
        addEventListener: legacyMedia ? undefined : target.addEventListener.bind(target),
        addListener: (listener: EventListener) => target.addEventListener('change', listener),
      };
      mediaChanges.push((nextWidth) => {
        if (media.matches === matches(nextWidth)) return;
        media.matches = matches(nextWidth);
        target.dispatchEvent(Object.assign(new Event('change'), { matches: media.matches }));
      });
      return media;
    },
  };
  const { code } = transformSync(processedScript, { loader: 'ts' });
  runInNewContext(code, { document, window, requestAnimationFrame: (fn: () => void) => frames.push(fn), innerHeight: 800 });
  const resize = (nextWidth: number) => { for (const update of mediaChanges) update(nextWidth); };
  const flushFrames = () => { while (frames.length) frames.shift()!(); };
  const key = (panel: El, target: El, keyName: string) => {
    const event = panel.fire('keydown', { key: keyName, target });
    if (!event.propagationStopped) for (const fn of documentListeners.get('keydown') ?? []) fn(event);
    return event;
  };
  return { doc, root, burger, mobileMenu, mobileLink, pageLink, toolsToggle, signsToggle, toolsMenu, signsMenu, toolItems, signItems, moreLink, summary, key, resize, flushFrames };
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('SiteNav Tools menu: three groups of two doors (ZOD-425)', () => {
  it('groups six flagship doors by intent and folds the rest into More', () => {
    expect(nav).toContain("['/birth-chart/', '/rising-sign/']");
    expect(nav).toContain("['/compatibility/', '/moon-sign/']");
    expect(nav).toContain("['/transits/', '/moon-phase/']");
    expect(nav).toContain('<details class="tools-menu__more-drawer" data-tools-more>');
    expect(nav).toContain('data-tools-search');
    expect(nav).toContain('class="tools-menu__all"');
    expect(nav).not.toContain('font-size: 9px;');
    // Every flagship door exists for every language, Russian included, so
    // each group keeps exactly two doors and the arrow-key columns hold.
    const flagship = ['/birth-chart/', '/rising-sign/', '/compatibility/', '/moon-sign/', '/transits/', '/moon-phase/'];
    for (const href of flagship) expect(NAV_TOOLS.some((tool) => tool.href === href), href).toBe(true);
    expect(flagship).not.toContain('/birthday/');
  });

  it('names each group once for assistive technology', () => {
    expect(nav).toContain('<div class="tools-menu__group" role="group" aria-label={group.label}>');
    expect(nav).toContain('<span class="tools-menu__group-label" aria-hidden="true">{group.label}</span>');
  });

  it('names the second group in English as the other languages do', () => {
    expect(frontmatter).toContain("en: 'Relationships & emotions', es: 'Vínculos y emociones', pt: 'Vínculos e emoções', fr: 'Liens et émotions', it: 'Legami ed emozioni', ru: 'Отношения и эмоции',");
    expect(nav).not.toContain('Heart & people');
  });

  it('marks exactly the grid doors for arrow keys, in Tools and in Signs', () => {
    expect(nav.match(/data-menu-item(?=[\s>])/gu)).toHaveLength(2);
    expect(nav).toContain('class="tools-menu__item"\n              data-menu-item');
    expect(nav).toContain('<a class="signs-menu__item" data-menu-item');
    expect(processedScript).toContain("querySelectorAll<HTMLAnchorElement>('[data-menu-item]')");
    expect(processedScript).toContain('dropdown(toolsBtn, toolsMenu, 2, 1)');
    expect(processedScript).toContain('dropdown(signsBtn, signsMenu, 1, 3)');
  });

  it('moves down a Tools group with ArrowDown and across groups with ArrowRight', () => {
    const { doc, toolsToggle, toolsMenu, toolItems, key } = navHarness();
    toolsToggle.fire('keydown', { key: 'ArrowDown' });
    expect(toolsToggle.getAttribute('aria-expanded')).toBe('true');
    expect(doc.activeElement).toBe(toolItems[0]);
    key(toolsMenu, toolItems[0], 'ArrowRight');
    expect(doc.activeElement).toBe(toolItems[2]);
    key(toolsMenu, toolItems[2], 'ArrowDown');
    expect(doc.activeElement).toBe(toolItems[3]);
    key(toolsMenu, toolItems[3], 'ArrowUp');
    expect(doc.activeElement).toBe(toolItems[2]);
    key(toolsMenu, toolItems[2], 'ArrowLeft');
    expect(doc.activeElement).toBe(toolItems[0]);
    key(toolsMenu, toolItems[0], 'ArrowLeft');
    expect(doc.activeElement).toBe(toolItems[4]);
    key(toolsMenu, toolItems[4], 'End');
    expect(doc.activeElement).toBe(toolItems[5]);
    key(toolsMenu, toolItems[5], 'Home');
    expect(doc.activeElement).toBe(toolItems[0]);
    // Roving tabindex: only the active door is in the Tab order.
    expect(toolItems.map((item) => item.tabIndex)).toEqual([0, -1, -1, -1, -1, -1]);
  });

  it('keeps the Signs grid in rows of three', () => {
    const { doc, signsToggle, signsMenu, signItems, key } = navHarness();
    signsToggle.fire('keydown', { key: 'ArrowDown' });
    key(signsMenu, signItems[0], 'ArrowDown');
    expect(doc.activeElement).toBe(signItems[3]);
    key(signsMenu, signItems[3], 'ArrowRight');
    expect(doc.activeElement).toBe(signItems[4]);
    key(signsMenu, signItems[0], 'ArrowUp');
    expect(doc.activeElement).toBe(signItems[9]);
  });

  it('leaves arrow keys alone outside the grid and closes on Escape from anywhere in the menu', () => {
    const { doc, toolsToggle, toolsMenu, moreLink, summary, key } = navHarness();
    toolsToggle.fire('keydown', { key: 'ArrowDown' });
    doc.activeElement = moreLink;
    const arrow = key(toolsMenu, moreLink, 'ArrowDown');
    expect(arrow.defaultPrevented).toBe(false);
    expect(doc.activeElement).toBe(moreLink);
    doc.activeElement = summary;
    const escape = key(toolsMenu, summary, 'Escape');
    expect(escape.defaultPrevented).toBe(true);
    expect(toolsToggle.getAttribute('aria-expanded')).toBe('false');
    expect(doc.activeElement).toBe(toolsToggle);
  });
});

describe.each([
  { layout: 'English', localized: false, breakpoint: 920 },
  { layout: 'localized', localized: true, breakpoint: 1040 },
])('SiteNav $layout menu at $breakpoint px', ({ localized, breakpoint }) => {
  it('releases the mobile scroll lock and hands focus to Tools as the desktop row appears', () => {
    const h = navHarness({ width: 800, localized });
    h.burger.fire('click');
    h.resize(breakpoint - 0.25);
    expect(h.mobileMenu.hidden).toBe(false);
    expect(h.doc.activeElement).toBe(h.mobileLink);
    expect(h.root.classes.has('nav-menu-open')).toBe(true);
    expect(declarations(css, ':global(html.nav-menu-open)').overflow).toBe('hidden');

    h.resize(breakpoint);
    expect(h.mobileMenu.hidden).toBe(true);
    expect(h.mobileMenu.classes.has('is-open')).toBe(false);
    expect(h.burger.getAttribute('aria-expanded')).toBe('false');
    expect(h.root.classes.has('nav-menu-open')).toBe(false);
    expect(h.root.style.overflow).not.toBe('hidden');
    expect(h.doc.activeElement).toBe(h.toolsToggle);

    h.resize(800);
    expect(h.mobileMenu.hidden).toBe(true);
    h.burger.fire('click');
    expect(h.doc.activeElement).toBe(h.mobileLink);
    h.key(h.mobileMenu, h.mobileLink, 'Escape');
    expect(h.doc.activeElement).toBe(h.burger);
  });

  it.each(['Tools / More', 'Signs'])('closes %s immediately and moves focus to the burger on narrowing', (name) => {
    const h = navHarness({ width: 1200, localized });
    const [toggle, panel, link] = name === 'Signs'
      ? [h.signsToggle, h.signsMenu, h.signItems[0]]
      : [h.toolsToggle, h.toolsMenu, h.moreLink];
    toggle.fire('click');
    link.focus();
    h.flushFrames();
    h.resize(breakpoint);
    expect(panel.hidden).toBe(false);
    expect(panel.classes.has('is-open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(h.doc.activeElement).toBe(link);

    h.resize(breakpoint - 0.25);
    h.flushFrames();
    expect(panel.hidden).toBe(true);
    expect(panel.classes.has('is-open')).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(h.mobileMenu.hidden).toBe(true);
    expect(h.doc.activeElement).toBe(h.burger);

    h.resize(breakpoint);
    expect(panel.hidden).toBe(true);
    toggle.fire('click');
    h.flushFrames();
    expect(panel.hidden).toBe(false);
    expect(panel.classes.has('is-open')).toBe(true);
  });

  it('preserves focus outside either menu and an independent scroll lock with legacy media listeners', () => {
    const h = navHarness({ width: breakpoint - 1, localized, legacyMedia: true });
    h.root.style.overflow = 'hidden';
    h.burger.fire('click');
    h.pageLink.focus();
    h.resize(breakpoint);
    expect(h.mobileMenu.hidden).toBe(true);
    expect(h.root.classes.has('nav-menu-open')).toBe(false);
    expect(h.root.style.overflow).toBe('hidden');
    expect(h.doc.activeElement).toBe(h.pageLink);

    h.toolsToggle.fire('click');
    h.resize(breakpoint - 1);
    // Narrowing before the opening animation frame must also keep the panel closed.
    h.flushFrames();
    expect(h.toolsMenu.hidden).toBe(true);
    expect(h.toolsMenu.classes.has('is-open')).toBe(false);
    expect(h.root.style.overflow).toBe('hidden');
    expect(h.doc.activeElement).toBe(h.pageLink);
  });
});

describe('SiteNav phone tab bar: geometry and clearance (ZOD-425)', () => {
  const dock = declarations(topLevel(css), '.mobile-dock');
  const tab = declarations(topLevel(css), '.mobile-dock__item');

  it('is a fixed four-tab bar, hidden until a compact layout shows it', () => {
    expect(nav).toContain('<nav class="mobile-dock" aria-label={MOBILE_DOCK_COPY[locale].nav} data-mobile-dock>');
    expect(dock.display).toBe('none');
    expect(dock.position).toBe('fixed');
    expect(dock.bottom).toBe('0');
    expect(dock['grid-template-columns']).toBe('repeat(4, minmax(0, 1fr))');
    expect(dock['font-family']).toBe('var(--font-nav-sans)');
    expect(declarations(css, '.mobile-dock[hidden]').display).toBe('none !important');
  });

  it('shows exactly where the desktop link row is hidden: under 920px, and under 1040px for localized pages', () => {
    expect(dockTiers.map(({ prelude }) => prelude)).toEqual(['(max-width: 919.5px)', '(min-width: 920px) and (max-width: 1039.5px)']);
    expect(dockTiers[1].body).toContain(':global(html:not(:lang(en))) .mobile-dock { display: grid; }');
    expect(css).toContain('@media (min-width: 920px) {\n    .nav:not(.nav--localized) {');
    expect(css).toContain('@media (min-width: 1040px) {\n    .nav--localized {');
  });

  it('derives every clearance from one height token that adds up to the bar', () => {
    // 1px hairline + 5px + a 46px tab + 6px, plus the safe area in the bottom padding.
    const [top, , bottom] = splitValue(dock.padding);
    const parts = px(dock['border-top']) + px(top) + px(tab['min-height']) + px(bottom);
    expect(dock.height).toBe('var(--mobile-dock-space)');
    expect(bottom).toBe('calc(6px + env(safe-area-inset-bottom, 0px))');
    for (const { prelude, body } of dockTiers) {
      const root = prelude.includes('min-width') ? ':global(html:not(:lang(en)))' : ':global(html[lang])';
      const token = declarations(body, root)['--mobile-dock-space'];
      expect(token, prelude).toBe('calc(58px + env(safe-area-inset-bottom, 0px))');
      expect(px(token), prelude).toBe(parts);
    }
  });

  it('keeps scroll padding at or above the bar plus the safe area, and the page end at or above that', () => {
    for (const { prelude, body } of dockTiers) {
      const localized = prelude.includes('min-width');
      const root = declarations(body, localized ? ':global(html:not(:lang(en)))' : ':global(html[lang])');
      const page = declarations(body, localized ? ':global(html:not(:lang(en)) body)' : ':global(html[lang] body)');
      const lift = (value: string) => Number(value.match(/^calc\(var\(--mobile-dock-space\) \+ (\d+)px\)$/u)?.[1]);
      // scrollIntoView, focus and Playwright's scroll all stop this far above the viewport edge.
      expect(lift(root['scroll-padding-bottom']), prelude).toBeGreaterThanOrEqual(0);
      // A page scrolled to its very end can still lift its last control over the bar.
      expect(lift(page['padding-bottom']), prelude).toBeGreaterThanOrEqual(lift(root['scroll-padding-bottom']));
    }
  });

  it('outranks base.css and the late-loaded Guide stylesheet', () => {
    const guide = ['../lib/assistant/guide-bootstrap.css', '../lib/assistant/assistant.css'].flatMap((path) => (
      [...stripComments(read(path)).matchAll(/([^{}]+)\{([^{}]*)\}/gu)]
        .filter(([, , body]) => /(?:^|;)\s*bottom\s*:/u.test(body))
        .flatMap(([, selectors]) => selectors.split(',').map((selector) => selector.trim()))
        .filter((selector) => selector.includes('.zguide-launcher'))
    ));
    expect(guide.length).toBeGreaterThan(0);
    for (const { prelude, body } of dockTiers) {
      const launcher = prelude.includes('min-width') ? ':global(html:not(:lang(en)) .zguide-launcher)' : ':global(html[lang] .zguide-launcher)';
      expect(declarations(body, launcher).bottom).toBe('calc(var(--mobile-dock-space) + 12px)');
      for (const selector of guide) expect(outranks(specificity(launcher), specificity(selector)), selector).toBeGreaterThan(0);
      const page = prelude.includes('min-width') ? ':global(html:not(:lang(en)) body)' : ':global(html[lang] body)';
      expect(outranks(specificity(page), specificity('body')), 'html, body { padding: 0 } in base.css').toBeGreaterThan(0);
    }
  });

  it('lifts the other bottom-anchored surfaces onto the bar', () => {
    expect(read('../styles/push.css')).toContain('bottom: calc(12px + var(--mobile-dock-space, env(safe-area-inset-bottom, 0px)));');
    expect(read('../styles/pair-page.css')).toContain('inset: auto 12px calc(12px + var(--mobile-dock-space, 0px));');
    expect(read('../styles/good-days.css')).toContain('bottom: calc(88px + var(--mobile-dock-space, 0px));');
    expect(read('../styles/good-days.css')).toContain('bottom: calc(24px + var(--mobile-dock-space, 0px));');
  });

  it('sits below the menu, the bar and every overlay, but above <main>', () => {
    const tokens = read('../styles/tokens.css');
    const z = (name: string) => Number(tokens.match(new RegExp(`--z-${name}:\\s*(\\d+);`, 'u'))![1]);
    const resolve = (value: string) => Number(value.replace(/var\(--z-(\w+)\)/gu, (_, name) => String(z(name)))
      .replace(/^calc\((\d+) - (\d+)\)$/u, (_, a, b) => String(Number(a) - Number(b))));
    const dockZ = resolve(dock['z-index']);
    expect(dockZ).toBeLessThan(resolve(declarations(topLevel(css), '.mobile-menu')['z-index']));
    expect(dockZ).toBeLessThan(resolve(declarations(topLevel(css), '.nav-wrap')['z-index']));
    expect(dockZ).toBeLessThan(z('overlay'));
    // <main> is a stacking context at --z-base, so a sheet inside it can never
    // rise above the bar whatever its own z-index: the bar has to stand down.
    expect(read('../layouts/Base.astro')).toContain('main { position: relative; z-index: var(--z-base);');
    expect(dockZ).toBeGreaterThan(z('base'));
  });

  it('gives every tab a finger-sized target, a press response and a reduced-motion fallback', () => {
    const face = declarations(topLevel(css), '.mobile-dock__face');
    expect(px(tab['min-height'])).toBeGreaterThanOrEqual(44);
    expect(tab['-webkit-tap-highlight-color']).toBe('transparent');
    expect(tab['touch-action']).toBe('manipulation');
    // The icon and word take the press together; the tab itself never moves,
    // so the current-tab line on the bar's top edge stays put.
    expect(nav).toContain('<span class="mobile-dock__face">\n        <svg class="mobile-dock__icon"');
    expect(nav).toContain('<span class="mobile-dock__label">{tab.label}</span>\n      </span>\n    </a>');
    expect(tab.transform).toBeUndefined();
    expect(css).not.toMatch(/\.mobile-dock__item:active\s*\{/u);
    expect(face.transition).toMatch(/^transform \d+ms cubic-bezier\([^)]*\), opacity \d+ms cubic-bezier\([^)]*\)$/u);
    expect(declarations(topLevel(css), '.mobile-dock__item:active .mobile-dock__face')).toEqual({ transform: 'scale(0.94)', opacity: '0.72' });
    // Reduced motion keeps the dim and drops the scale (and the bar's keyboard tuck slides no more).
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.tools-menu__more-toggle svg,\s*\.mobile-dock,\s*\.mobile-dock__face \{ transition: none; \}\s*\.mobile-dock__item:active \.mobile-dock__face \{ transform: none; \}/u);
    expect(css).toMatch(/@media \(pointer: coarse\) \{[^}]*\.tools-menu__all \{ min-height: 44px; \}/u);
    // Landscape phones keep the tabs clear of the notch.
    expect(dock.padding).toContain('max(8px, env(safe-area-inset-left, 0px))');
  });

  it('keeps the word under each tab to one line that fits a 320px bar', () => {
    // At 320px a tab holds 71px of its 11px word. Measured in Chrome with the
    // site's fonts, the widest word, French "Aujourd’hui", takes 60.6px, so
    // eleven letters is the budget (two to three characters in Chinese).
    expect(declarations(topLevel(css), '.mobile-dock__label')).toMatchObject({ 'font-size': '11px', 'white-space': 'nowrap', 'text-overflow': 'ellipsis' });
    for (const locale of PAGE_LOCALES) {
      for (const { key, label } of mobileDockTabs(locale, '/')) {
        expect([...label].length, `${locale} ${key}: ${label}`).toBeLessThanOrEqual(/\p{Script=Han}/u.test(label) ? 3 : 11);
      }
    }
  });

  it('treats a tab as a control: a long press selects nothing, and only a mouse gets hover', () => {
    expect(tab['-webkit-user-select']).toBe('none');
    expect(tab['user-select']).toBe('none');
    expect(tab['-webkit-touch-callout']).toBe('none');
    // A touch screen keeps a tapped control "hovered"; the More drawer's toggle
    // is the one Tools control still on screen after a tap.
    for (const selector of ['.mobile-dock__item:hover', '.tools-menu__more-toggle:hover']) {
      const owners = mediaBlocks(css).filter(({ body }) => body.includes(`${selector} {`));
      expect(owners.map(({ prelude }) => prelude), selector).toEqual(['(hover: hover) and (pointer: fine)']);
      expect(topLevel(css), selector).not.toContain(`${selector} {`);
    }
  });

  it('marks the current tab by aria-current, page or section', () => {
    expect(css).toContain('.mobile-dock__item[aria-current] { color: var(--ink-0); }');
    expect(css).toContain('.mobile-dock__item[aria-current]::before {');
    // The saved-chart tint has the same weight, so it comes first: the current
    // profile tab still shows brightest.
    const tint = css.indexOf('.mobile-dock__item.has-saves { color: var(--accent); }');
    expect(tint).toBeGreaterThan(-1);
    expect(tint).toBeLessThan(css.indexOf('.mobile-dock__item[aria-current] { color: var(--ink-0); }'));
  });

  it('never prints', () => {
    const print = mediaBlocks(css).find(({ prelude }) => prelude === 'print');
    expect(print?.body).toContain('.mobile-dock { display: none !important; }');
  });
});

describe('SiteNav phone tab bar: standing down for covering surfaces', () => {
  it('stands down while the full-screen menu is open', () => {
    const harness = dockHarness();
    expect(harness.dock.hidden).toBe(false);
    harness.menu.hidden = false;
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
    harness.menu.hidden = true;
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
  });

  it('stands down for the tour and inspector sheet only while it is a fixed bottom sheet', () => {
    const harness = dockHarness();
    const sheet = node({ classes: ['insp', 'insp--card', 'tour'], position: 'fixed' });
    harness.overlays.push(sheet);
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
    // From 960px the card is a sticky side panel: nothing to cover.
    sheet.position = 'sticky';
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
    sheet.position = 'fixed';
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
    harness.overlays.length = 0;
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
    // The tour and the inspector both wear .insp--card on phones.
    expect(read('../islands/explorer/tour/TourCard.tsx')).toContain('class={`insp insp--card insp--${detent} tour tour--${variant}`}');
    expect(read('../islands/explorer/Inspector.tsx')).toContain('class={`insp insp--card insp--${detent}');
  });

  it('updates an already-open inspector on viewport changes without a DOM mutation', () => {
    const h = dockHarness();
    const inspector = node({ classes: ['insp--card'], position: 'sticky' });
    h.overlays.push(inspector);
    h.settle();
    expect(h.dock.hidden).toBe(false);
    for (const [target, type] of [[h.sheetMedia, 'change'], [h.viewport, 'resize'], [h.viewport, 'orientationchange']] as const) {
      inspector.position = 'fixed';
      target.dispatchEvent(new Event(type));
      h.flush();
      expect(h.dock.hidden, type).toBe(true);
      inspector.position = 'sticky';
      target.dispatchEvent(new Event(type));
      h.flush();
      expect(h.dock.hidden, type).toBe(false);
    }
    expect(read('../styles/explorer.css')).toMatch(/@media \(max-width: 959\.5px\)\s*\{[^@]*?\.insp--card\s*\{\s*position: fixed;/u);
  });

  it('makes the entire expanded Tools menu scroll within a short viewport', () => {
    const panel = declarations(css, '.tools-menu');
    const heightLimit = (unit: string) => `max-height: calc(100${unit} - 88px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));`;
    expect(ruleBody(css, '.tools-menu').replace(/\s+/gu, ' ')).toContain(`${heightLimit('vh')} ${heightLimit('dvh')}`);
    expect(panel['overflow-y']).toBe('auto');
    expect(panel['box-sizing']).toBe('border-box');
  });

  it('stands down for an open modal panel or dialog, and returns when it closes', () => {
    const harness = dockHarness();
    const search = node({ ariaModal: 'true' });
    harness.overlays.push(search);
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
    search.rendered = false; // .zsearch[hidden] takes the panel out of layout
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
    const dialog = node({ tag: 'DIALOG', open: true });
    harness.overlays.push(dialog);
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
    dialog.open = false;
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
    // A non-modal role="dialog" counts only while it is pinned to the screen.
    const popover = node({ role: 'dialog', position: 'absolute' });
    harness.overlays.push(popover);
    harness.settle();
    expect(harness.dock.hidden).toBe(false);
    popover.position = 'fixed';
    harness.settle();
    expect(harness.dock.hidden).toBe(true);
  });

  it('watches the whole page once it has parsed, and reads it at most once a frame', () => {
    const waiting = dockHarness({ readyState: 'loading' });
    expect(waiting.observers).toHaveLength(0);
    expect(waiting.domReady).toHaveLength(1);
    waiting.domReady[0]();
    expect(waiting.observers).toHaveLength(1);

    const harness = dockHarness();
    const [{ target, options }] = harness.observers;
    expect(target).toBeTruthy();
    expect(options).toEqual({
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'hidden', 'open', 'aria-modal'],
    });
    harness.mutate();
    harness.mutate();
    harness.mutate();
    expect(harness.frames).toHaveLength(1);
  });

  it('writes the hidden state only when it changes, so its own mutation ends the loop', () => {
    const harness = dockHarness();
    harness.overlays.push(node({ ariaModal: 'true' }));
    for (let frame = 0; frame < 5; frame += 1) harness.settle();
    expect(harness.writes).toEqual([true]);
  });

  it('closes the More drawer with the Tools menu, tints the profile tab and hands search over', () => {
    const harness = dockHarness();
    harness.tools.hidden = false;
    harness.details.open = true;
    harness.settle();
    expect(harness.details.open).toBe(true);
    harness.tools.hidden = true;
    harness.settle();
    expect(harness.details.open).toBe(false);
    harness.glyph.classes.add('has-saves');
    harness.settle();
    expect(harness.profile.classes.has('has-saves')).toBe(true);
    harness.glyph.classes.delete('has-saves');
    harness.settle();
    expect(harness.profile.classes.has('has-saves')).toBe(false);
    expect(harness.search).toHaveLength(1);
    harness.search[0]();
    expect(harness.clicks).toEqual(['tools-toggle', 'search-open']);
  });
});

describe('SiteNav phone tab bar: the open page’s tab goes back to the top (ZOD-425)', () => {
  it('scrolls back to the top smoothly instead of loading the page again', () => {
    const h = dockHarness();
    h.window.scrollY = 1400;
    const event = h.click(dockTab('page').face);
    expect(event.defaultPrevented).toBe(true);
    expect(h.scrolls).toEqual([{ top: 0, behavior: 'smooth' }]);
  });

  it('jumps straight to the top under reduced motion', () => {
    const h = dockHarness({ reducedMotion: true });
    h.window.scrollY = 1400;
    expect(h.click(dockTab('page').anchor).defaultPrevented).toBe(true);
    // 'auto' follows the root's scroll-behavior, which base.css stills for reduced motion.
    expect(h.scrolls).toEqual([{ top: 0, behavior: 'auto' }]);
    expect(read('../styles/base.css')).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*html \{ scroll-behavior: auto; \}/u);
  });

  it('already at the top, only stops the reload', () => {
    // -24: iOS rubber-banding past the top.
    for (const y of [0, -24]) {
      const h = dockHarness();
      h.window.scrollY = y;
      expect(h.click(dockTab('page').anchor).defaultPrevented, String(y)).toBe(true);
      expect(h.scrolls, String(y)).toEqual([]);
    }
  });

  it('treats Enter as a tap: a focused link turns it into the same click', () => {
    const h = dockHarness();
    h.window.scrollY = 600;
    expect(h.click(dockTab('page').anchor, { detail: 0 }).defaultPrevented).toBe(true);
    expect(h.scrolls).toEqual([{ top: 0, behavior: 'smooth' }]);
    // Click is the one activation path, for touch, mouse and keyboard alike.
    expect([...h.dockListeners.keys()]).toEqual(['click']);
  });

  it.each([
    ['Command', { metaKey: true }],
    ['Control', { ctrlKey: true }],
    ['Shift', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['a middle-button press', { button: 1 }],
  ] as const)('leaves %s to the browser', (_label, init) => {
    const h = dockHarness();
    h.window.scrollY = 900;
    expect(h.click(dockTab('page').anchor, init).defaultPrevented).toBe(false);
    expect(h.scrolls).toEqual([]);
  });

  it('lets every other tab navigate, the section tab included', () => {
    const h = dockHarness();
    h.window.scrollY = 900;
    h.window.location = { pathname: '/horoscopes/leo/', search: '', hash: '' };
    for (const tab of [dockTab('true', '/horoscopes/'), dockTab(undefined, '/birth-chart/')]) {
      expect(h.click(tab.face).defaultPrevented).toBe(false);
    }
    // A press on the bar between two tabs belongs to neither.
    expect(h.click({ closest: () => null }).defaultPrevented).toBe(false);
    expect(h.scrolls).toEqual([]);
  });

  it('stays out of a click another handler has already taken', () => {
    const h = dockHarness();
    h.window.scrollY = 900;
    h.click(dockTab('page').anchor, { defaultPrevented: true });
    expect(h.scrolls).toEqual([]);
  });

  it('matches this page however its address is written, and still loads another query', () => {
    const cases: [pathname: string, search: string, hash: string, stays: boolean][] = [
      ['/today/', '', '', true],
      ['/today', '', '', true],
      ['/today/index.html', '', '', true],
      ['/today/', '', '#later', true],
      // The birth chart keeps its selection in ?sel=, so that address is another state.
      ['/today/', '?sel=sun', '', false],
      ['/es/today/', '', '', false],
    ];
    for (const [pathname, search, hash, stays] of cases) {
      const h = dockHarness();
      h.window.scrollY = 300;
      h.window.location = { pathname, search, hash };
      const label = `${pathname}${search}${hash}`;
      expect(h.click(dockTab('page', '/today/').anchor).defaultPrevented, label).toBe(stays);
      expect(h.scrolls, label).toHaveLength(stays ? 1 : 0);
    }
  });

  it('listens from the start, before the page has finished parsing', () => {
    const waiting = dockHarness({ readyState: 'loading' });
    expect([...waiting.dockListeners.keys()]).toEqual(['click']);
  });
});

describe('SiteNav phone tab bar: tucked away while a keyboard is up (ZOD-425)', () => {
  const field = (init: NodeInit = {}) => node({ tag: 'INPUT', type: 'text', ...init });

  it('tucks away, inert and hidden from assistive technology, once a keyboard takes the viewport', () => {
    const h = dockHarness();
    h.focus(field());
    // Focus alone opens no keyboard (a hardware keyboard never does).
    expect(h.tucked()).toBe(false);
    h.keyboard(320);
    expect(h.tucked()).toBe(true);
    expect(h.attributes.get('aria-hidden')).toBe('true');
    // The covering-surface stand-down is untouched: the bar stays laid out and the CSS tucks it.
    expect(h.dock.hidden).toBe(false);
    expect(h.writes).toEqual([]);
  });

  it('comes back as soon as the keyboard closes, with the field still focused', () => {
    const h = dockHarness();
    h.focus(field());
    h.keyboard(320);
    // Android's back button closes the keyboard and leaves the field focused.
    h.keyboard(0);
    expect(h.tucked()).toBe(false);
    expect(h.attributes.has('aria-hidden')).toBe(false);
  });

  it('comes back as soon as the field loses focus, before the keyboard has gone', () => {
    const h = dockHarness();
    h.focus(field());
    h.keyboard(320);
    h.blur();
    expect(h.tucked()).toBe(false);
    expect(h.attributes.has('aria-hidden')).toBe(false);
  });

  it('stays tucked while focus steps from one field to the next', () => {
    const h = dockHarness();
    h.focus(field());
    h.keyboard(320);
    const before = [...h.attributeWrites];
    // iOS's arrows and Android's Next leave one field and enter the next in one task.
    h.document.activeElement = h.document.body;
    h.fireDocument('focusout');
    h.document.activeElement = field({ type: 'search' });
    h.fireDocument('focusin');
    expect(h.frames).toHaveLength(1);
    h.flush();
    expect(h.tucked()).toBe(true);
    expect(h.attributeWrites).toEqual(before);
  });

  it.each([
    ['text', { type: 'text' }],
    ['search', { type: 'search' }],
    ['email', { type: 'email' }],
    ['url', { type: 'url' }],
    ['tel', { type: 'tel' }],
    ['password', { type: 'password' }],
    ['number', { type: 'number' }],
    ['textarea', { tag: 'TEXTAREA', type: 'textarea' }],
    ['contenteditable', { tag: 'DIV', isContentEditable: true }],
  ] as const)('tucks for a %s field', (_label, init) => {
    const h = dockHarness();
    h.focus(node(init));
    h.keyboard(300);
    expect(h.tucked()).toBe(true);
  });

  it.each([
    ['a button', { tag: 'BUTTON', type: 'submit' }],
    ['a link', { tag: 'A' }],
    ['a checkbox', { type: 'checkbox' }],
    ['a radio button', { type: 'radio' }],
    ['a range slider', { type: 'range' }],
    ['a date picker', { type: 'date' }],
    ['a time picker', { type: 'time' }],
    ['a select', { tag: 'SELECT', type: 'select-one' }],
    ['a read-only field', { type: 'text', readOnly: true }],
    ['a field that asks for no keyboard', { type: 'text', inputMode: 'none' }],
    ['the page itself', null],
  ] as const)('never tucks for %s, whatever the viewport does', (_label, init) => {
    const h = dockHarness();
    if (init) h.focus(node({ tag: 'INPUT', ...init }));
    h.keyboard(300);
    expect(h.tucked()).toBe(false);
    expect(h.attributeWrites).toEqual([]);
  });

  it('ignores pinch zoom, the address bar and a hardware keyboard’s shortcut bar', () => {
    const h = dockHarness();
    h.focus(field());
    // Zoomed in 2x, the visual viewport is half as tall in CSS pixels.
    h.keyboard(0, 2);
    expect(h.tucked()).toBe(false);
    h.keyboard(149);
    expect(h.tucked()).toBe(false);
    h.keyboard(150);
    expect(h.tucked()).toBe(true);
    // Zoomed onto the field with the keyboard up.
    h.keyboard(320, 1.25);
    expect(h.tucked()).toBe(true);
  });

  it('measures browsers that shrink the window for the keyboard from the tallest window at this width', () => {
    const h = dockHarness();
    h.focus(field());
    h.window.innerHeight = 480;
    h.keyboard(0);
    expect(h.tucked()).toBe(true);
    h.window.innerHeight = 800;
    h.keyboard(0);
    expect(h.tucked()).toBe(false);
    // Turning the phone starts a new measure: a short landscape window is no keyboard.
    h.window.innerWidth = 844;
    h.window.innerHeight = 390;
    h.keyboard(0);
    expect(h.tucked()).toBe(false);
    h.window.innerHeight = 200;
    h.keyboard(0);
    expect(h.tucked()).toBe(true);
  });

  it('never tucks on a desktop window made shorter by hand, or zoomed with a trackpad', () => {
    const h = dockHarness({ coarse: false });
    h.focus(field());
    h.window.innerHeight = 420;
    h.keyboard(0);
    expect(h.tucked()).toBe(false);
    h.window.innerHeight = 800;
    h.keyboard(0, 2);
    expect(h.tucked()).toBe(false);
  });

  it('leaves the bar alone in a browser without a visual viewport', () => {
    const h = dockHarness({ visualViewport: false });
    h.focus(field());
    h.window.innerHeight = 400;
    h.viewport.dispatchEvent(new Event('resize'));
    h.flush();
    expect(h.tucked()).toBe(false);
  });

  it('works alongside the stand-down for a covering surface and for the full-screen menu', () => {
    const h = dockHarness();
    const search = node({ ariaModal: 'true' });
    h.overlays.push(search);
    h.settle();
    h.focus(field());
    h.keyboard(320);
    expect([h.dock.hidden, h.tucked()]).toEqual([true, true]);
    // Search closes and focus goes back to its button as the keyboard goes down.
    search.rendered = false;
    h.mutate();
    h.blur();
    h.keyboard(0);
    expect([h.dock.hidden, h.tucked()]).toEqual([false, false]);
    // Neither undoes the other.
    h.focus(field());
    h.keyboard(320);
    h.menu.hidden = false;
    h.settle();
    expect([h.dock.hidden, h.tucked()]).toEqual([true, true]);
    h.keyboard(0);
    expect([h.dock.hidden, h.tucked()]).toEqual([true, false]);
    h.menu.hidden = true;
    h.settle();
    expect([h.dock.hidden, h.tucked()]).toEqual([false, false]);
  });

  it('keeps the inspector’s width switch and the keyboard apart', () => {
    const h = dockHarness();
    const inspector = node({ classes: ['insp--card'], position: 'fixed' });
    h.overlays.push(inspector);
    h.settle();
    h.focus(field());
    h.keyboard(320);
    expect([h.dock.hidden, h.tucked()]).toEqual([true, true]);
    // From 960px the inspector is a sticky side panel: only the keyboard keeps the bar away.
    inspector.position = 'sticky';
    h.sheetMedia.dispatchEvent(new Event('change'));
    h.flush();
    expect([h.dock.hidden, h.tucked()]).toEqual([false, true]);
    h.blur();
    expect([h.dock.hidden, h.tucked()]).toEqual([false, false]);
  });

  it('writes its attributes only on a change, and none the observer watches', () => {
    const h = dockHarness();
    h.focus(field());
    for (let i = 0; i < 3; i += 1) h.keyboard(320);
    h.settle();
    expect(h.attributeWrites).toEqual(['inert', 'aria-hidden=true']);
    h.blur();
    h.settle();
    expect(h.attributeWrites).toEqual(['inert', 'aria-hidden=true', '-inert', '-aria-hidden']);
    const watched = h.observers[0].options.attributeFilter as string[];
    expect(watched).not.toContain('inert');
    expect(watched).not.toContain('aria-hidden');
  });

  it('listens for focus, the visual viewport and a page back from the back-forward cache, a frame at a time', () => {
    const h = dockHarness();
    expect([...h.documentListeners.keys()].sort()).toEqual(['focusin', 'focusout']);
    for (const [target, type] of [[h.visual, 'resize'], [h.viewport, 'pageshow']] as const) {
      target.dispatchEvent(new Event(type));
      target.dispatchEvent(new Event(type));
      expect(h.frames, type).toHaveLength(1);
      h.flush();
    }
    // A page left with the keyboard up comes back with none.
    h.focus(field());
    h.keyboard(320);
    h.document.activeElement = h.document.body;
    h.visual.height = 800;
    h.viewport.dispatchEvent(new Event('pageshow'));
    h.flush();
    expect(h.tucked()).toBe(false);

    const waiting = dockHarness({ readyState: 'loading' });
    expect(waiting.documentListeners.size).toBe(0);
    waiting.domReady[0]();
    expect([...waiting.documentListeners.keys()].sort()).toEqual(['focusin', 'focusout']);
  });

  it('slides with the top bar’s own motion, opacity and transform only, and stills for reduced motion', () => {
    const topBar = mediaBlocks(css).map(({ body }) => body).find((body) => body.includes(':global(html[lang]) .nav-wrap {'))!;
    const motion = declarations(topLevel(css), '.mobile-dock').transition;
    expect(motion).toBe('transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease');
    expect(motion).toBe(declarations(topBar, ':global(html[lang]) .nav-wrap').transition);
    const still = mediaBlocks(css).filter(({ prelude }) => prelude === '(prefers-reduced-motion: reduce)').map(({ body }) => body).join('\n');
    expect(still).toMatch(/\.mobile-dock,\s*\.mobile-dock__face \{ transition: none; \}/u);
  });

  it('takes no taps while tucked and moves nothing in the page', () => {
    // Paint only, on a fixed bar: no display, size or inset change, and the body keeps its padding.
    expect(declarations(topLevel(css), '.mobile-dock[inert]')).toEqual({
      transform: 'translateY(100%)', opacity: '0', 'pointer-events': 'none',
    });
    expect(declarations(topLevel(css), '.mobile-dock').position).toBe('fixed');
    expect(css.match(/\[inert\]/gu)).toHaveLength(1);
    for (const { body } of dockTiers) expect(body).not.toContain('inert');
  });
});

describe('SiteNav phone tab bar: destinations and current tab', () => {
  const current = (tabs: MobileDockTab[]) => Object.fromEntries(tabs.filter((tab) => tab.current).map((tab) => [tab.key, tab.current]));

  it('renders the personal English bar and localized tabs from mobileDockTabs, with the profile tab as an account entry', () => {
    expect(frontmatter).toContain('const dockTabs = mobileDockTabs(locale, path);');
    expect(nav).toContain('data-dock-profile={tab.key === \'profile\' ? \'\' : undefined}');
    expect(nav).toContain('data-account-entry={tab.key === \'profile\' ? \'\' : undefined}');
    expect(nav).toContain('aria-current={tab.current}');
    expect(nav).toContain('aria-label={tab.ariaLabel}');
    for (const locale of PAGE_LOCALES) {
      expect(mobileDockTabs(locale, '/').map((tab) => tab.key)).toEqual(locale === 'en' ? ['today', 'chart', 'signs'] : ['today', 'chart', 'signs', 'profile']);
    }
  });

  it('matches the English page or section a tab stands for', () => {
    expect(current(mobileDockTabs('en', '/today/'))).toEqual({ today: 'page' });
    expect(current(mobileDockTabs('en', '/birth-chart/'))).toEqual({ chart: 'page' });
    expect(current(mobileDockTabs('en', '/birth-chart/someone-else/'))).toEqual({ chart: 'true' });
    expect(current(mobileDockTabs('en', '/horoscopes/'))).toEqual({ signs: 'page' });
    expect(mobileDockTabs('en', '/')[2]).toMatchObject({ label: 'Horoscopes', href: '/horoscopes/' });
    expect(current(mobileDockTabs('en', '/horoscopes/leo/'))).toEqual({ signs: 'true' });
    expect(current(mobileDockTabs('en', '/profile/'))).toEqual({});
    expect(nav).toContain('data-profile-glyph data-account-entry');
    for (const sign of SIGNS) expect(current(mobileDockTabs('en', `/${sign.slug}/`)), sign.slug).toEqual({});
    for (const path of ['/', '/compatibility/', '/compatibility/aries-and-leo/', '/learn/', '/astrofolio/', '/todayx/']) {
      expect(current(mobileDockTabs('en', path)), path).toEqual({});
    }
  });

  it('matches localized pages, and Home exactly where a language has no daily reading', () => {
    expect(current(mobileDockTabs('es', '/es/today/'))).toEqual({ today: 'page' });
    expect(current(mobileDockTabs('es', '/es/aries/'))).toEqual({ signs: 'true' });
    expect(current(mobileDockTabs('fr', '/fr/horoscopes/'))).toEqual({ signs: 'page' });
    expect(current(mobileDockTabs('it', '/it/birth-chart/'))).toEqual({ chart: 'page' });
    expect(current(mobileDockTabs('pt', '/pt/profile/'))).toEqual({ profile: 'page' });
    expect(current(mobileDockTabs('ru', '/ru/'))).toEqual({ today: 'page' });
    expect(current(mobileDockTabs('ru', '/ru/birth-chart/'))).toEqual({ chart: 'page' });
    expect(current(mobileDockTabs('ru', '/ru/aries/'))).toEqual({ signs: 'true' });
    expect(current(mobileDockTabs('ru', '/ru/transits/'))).toEqual({});
    // An English page is never current from a localized nav.
    expect(current(mobileDockTabs('es', '/today/'))).toEqual({});
  });

  it('leads to the localized route, or to English with hreflang and the assistive cue', () => {
    const daily = availableLocalesForPath('/today/') ?? [];
    for (const locale of PAGE_LOCALES) {
      const cue = englishOnlyCue(locale);
      const tabs = mobileDockTabs(locale, '/');
      expect(tabs[0].route, locale).toBe(daily.includes(locale) ? '/today/' : '/');
      if (!daily.includes(locale)) expect(tabs[0].label, locale).toBe(MOBILE_DOCK_COPY[locale].home);
      for (const tab of tabs) {
        expect(tab.href, `${locale} ${tab.key}`).toBe(localizePath(locale, tab.route));
        // No query or fragment: a tab never carries anything about the visitor.
        expect(tab.href, `${locale} ${tab.key}`).toMatch(/^\/[a-z0-9/-]*$/u);
        expect(tab.label.trim(), `${locale} ${tab.key}`).not.toBe('');
        const englishOnly = Boolean(cue) && tab.href === tab.route;
        expect(tab.hreflang, `${locale} ${tab.key}`).toBe(englishOnly ? 'en' : undefined);
        if (englishOnly) {
          // Label in name: the accessible name starts with the visible word.
          expect(tab.ariaLabel?.startsWith(tab.label), `${locale} ${tab.key}`).toBe(true);
          expect(tab.ariaLabel, `${locale} ${tab.key}`).toContain(cue!.aria);
        } else {
          expect(tab.ariaLabel, `${locale} ${tab.key}`).toBeUndefined();
        }
      }
    }
    // Russian has sign guides but no horoscope hub yet; Chinese pages lead to English throughout.
    expect(mobileDockTabs('ru', '/ru/').find((tab) => tab.key === 'signs')).toMatchObject({ href: '/horoscopes/', hreflang: 'en' });
    expect(mobileDockTabs('zh-hans', '/zh-hans/').every((tab) => tab.hreflang === 'en' && tab.ariaLabel?.includes('。'))).toBe(true);
    expect(mobileDockTabs('es', '/es/').every((tab) => tab.href.startsWith('/es/') && !tab.hreflang)).toBe(true);
  });

  it('names the profile tab with the word phone apps use in each language', () => {
    const profile = (locale: PageLocale) => mobileDockTabs(locale, '/').find((tab) => tab.key === 'profile')!.label;
    expect(Object.fromEntries(PAGE_LOCALES.filter(locale => locale !== 'en').map((locale) => [locale, profile(locale)]))).toEqual({
      es: 'Perfil', pt: 'Perfil', fr: 'Profil', it: 'Profilo', ru: 'Профиль', 'zh-hans': '我的', 'zh-hant': '我的',
    });
  });

  it('keeps the tabs on consumer destinations', () => {
    for (const locale of PAGE_LOCALES) {
      expect(mobileDockTabs(locale, '/').map((tab) => tab.route).slice(1)).toEqual(locale === 'en' ? ['/birth-chart/', '/horoscopes/'] : ['/birth-chart/', '/horoscopes/', '/profile/']);
    }
  });
});

describe('SiteNav budgets and standing contracts', () => {
  it('keeps the processed nav module under Astro’s 4,096-byte inline limit', () => {
    // Astro inlines a processed script when its built chunk is under
    // build.assetsInlineLimit (4096) and has no imports. Vite's esbuild
    // minifier produces the same bytes as this transform.
    const { code } = transformSync(processedScript, { loader: 'ts', minify: true, format: 'esm', target: 'es2022' });
    expect(Buffer.byteLength(code)).toBeLessThan(4096);
    expect(processedScript).not.toMatch(/^\s*import\b|\bimport\s*\(/mu);
  });

  it('keeps the dock helper a small classic script with no imports', () => {
    // It holds the stand-down, the keyboard tuck and the tap back to the top.
    const { code } = transformSync(dockScript, { loader: 'js', minify: true });
    expect(Buffer.byteLength(code)).toBeLessThan(2800);
    expect(dockScript).not.toMatch(/\bimport\b|\bexport\b/u);
  });

  it('uses no :has() selector in CSS or script', () => {
    expect(css).not.toContain(':has(');
    for (const script of [processedScript, ...inlineScripts]) expect(script).not.toContain(':has(');
  });

  it('hides the Guide launcher only while the mobile menu is open', () => {
    expect(declarations(css, ':global(html.nav-menu-open .zguide-launcher)')).toEqual({
      visibility: 'hidden', 'pointer-events': 'none',
    });
    const { root, burger, mobileMenu } = navHarness();
    for (const open of [true, false]) {
      burger.fire('click');
      expect(mobileMenu.hidden).toBe(!open);
      expect(root.classes.has('nav-menu-open')).toBe(open);
    }
  });

  it('keeps ASTROFOLIO in the top bar and only nav font tokens', () => {
    expect(nav).toContain('const showCollection = true;');
    expect(nav).not.toMatch(/var\(--font-(?:serif|sans|mono)\)/u);
  });

  it('writes the new copy without em or en dashes', () => {
    const copy = [
      ...Object.values(MOBILE_DOCK_COPY).flatMap((labels) => Object.values(labels)),
      frontmatter.slice(frontmatter.indexOf('const primaryToolGroups'), frontmatter.indexOf('const dockTabs')),
    ];
    const dashes = new RegExp(`[${String.fromCodePoint(0x2013, 0x2014)}]`, 'u');
    for (const text of copy) expect(text).not.toMatch(dashes);
  });
});

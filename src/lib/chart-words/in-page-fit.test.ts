import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGNS } from '../signs';
import { CHART_WORDS_CSS } from './css';
import { COMPACT_BELOW, HOUSE_WORD_FLOOR, SIGN_WORD_FLOOR, houseWordShown, pagedFit, wordBoost } from './reader';

/* ---------- the reader's own sums ---------- */

describe('the whole chart on a page, at its first paint', () => {
  it('waits, unseen, while its square has no width yet', () => {
    expect(pagedFit(0, 0)).toBeNull();
    expect(pagedFit(Number.NaN, 350)).toBeNull();
    expect(CHART_WORDS_CSS).toContain('.cw.is-in-page[data-unfitted] .cw-dial { visibility:hidden; }');
  });

  it('is drawn at the square over 544 from the first measure, never at the dial\'s own scale', () => {
    const fit = pagedFit(350, 350)!;
    expect(fit.s0.toFixed(4)).toBe('0.6434');
    expect(fit.y0).toBe(175);
    expect(pagedFit(240, 240)!.s0).toBeCloseTo(240 / 544, 6);
    // A square that is not square takes its smaller side.
    expect(pagedFit(400, 300)!.s0).toBeCloseTo(300 / 544, 6);
  });

  it('leaves the house words to the cards below 340px and keeps every sign word at 12px or more', () => {
    for (const box of [240, 300, 330, 339]) expect(pagedFit(box, box)!.compact, String(box)).toBe(true);
    for (const box of [340, 350, 418, 520]) expect(pagedFit(box, box)!.compact, String(box)).toBe(false);
    expect(COMPACT_BELOW).toBe(340);
    for (const box of [200, 240, 280, 320, 340, 350, 418, 520]) {
      const { s0, boost } = pagedFit(box, box)!;
      expect(25 * s0 * boost, String(box)).toBeGreaterThanOrEqual(SIGN_WORD_FLOOR - 1e-9);
      expect(boost).toBeGreaterThanOrEqual(1);
    }
    // A wheel big enough already is never enlarged.
    expect(wordBoost(350 / 544)).toBe(1);
    expect(wordBoost(240 / 544)).toBeCloseTo(12 / (25 * (240 / 544)), 9);
    expect(CHART_WORDS_CSS).toContain('.cw.is-in-page .cw-plain:not(.cw-place) text { font-size:calc(var(--size) * var(--cw-word-boost,1)); }');
    expect(CHART_WORDS_CSS).toMatch(/\.cw\.is-in-page\[data-compact\] \.cw-place[^{]*\{ visibility:hidden; \}/u);
  });

  it('shows a house word only at 10.5px or more', () => {
    const s0 = 350 / 544;
    expect(houseWordShown(22.5, s0)).toBe(true);
    expect(houseWordShown(14, s0)).toBe(false);
    expect(houseWordShown(HOUSE_WORD_FLOOR / s0, s0)).toBe(true);
    // Every house word on a wheel big enough to show them is at the floor or above at the full size.
    expect(22.5 * (COMPACT_BELOW / 544)).toBeGreaterThanOrEqual(HOUSE_WORD_FLOOR);
    expect(CHART_WORDS_CSS).toContain('.cw.is-in-page .cw-place[data-small]');
  });
});

/* ---------- contrast of the quieter words ---------- */

function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const hex = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
function ratio(a: number[], b: number[]): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe('the words for signs and houses with nothing in them', async () => {
  const { readFile } = await import('node:fs/promises');
  const tokens = await readFile(new URL('../../styles/tokens.css', import.meta.url), 'utf8');
  const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`, 'u').exec(tokens)![1];
  const VOID = hex(token('--void-0'));
  const INK = token('--ink-0');
  const quiet = Number(/\.cw-word\.is-empty \{ --o:([\d.]+); \}/u.exec(CHART_WORDS_CSS)![1]);

  it('are quieter than the words with a planet in them', () => {
    expect(quiet).toBeGreaterThan(0);
    expect(quiet).toBeLessThan(1);
  });

  it('read at 4.5:1 or more on the void in each of the twelve sign hues and in --ink-0', () => {
    const hues = [...SIGNS.map((sign) => [sign.name, sign.hue] as const), ['--ink-0', INK] as const];
    expect(hues).toHaveLength(13);
    for (const [name, value] of hues) {
      // The sign hues in signs.ts are the tokens' own.
      if (name !== '--ink-0') expect(value.toUpperCase(), name).toBe(token(`--sign-${name.toLowerCase()}`).toUpperCase());
      const painted = hex(value).map((channel, i) => quiet * channel + (1 - quiet) * VOID[i]);
      expect(ratio(painted, VOID), name).toBeGreaterThanOrEqual(4.5);
      expect(ratio(hex(value), VOID), name).toBeGreaterThan(ratio(painted, VOID));
    }
  });
});

/* ---------- the reading card at large text ---------- */

describe('the reader at 200% text', () => {
  it('scrolls a long answer inside the card and keeps both answer buttons in reach', () => {
    expect(CHART_WORDS_CSS).toContain('.cw-picture { position:relative; flex:1; min-height:52px;');
    expect(CHART_WORDS_CSS).toContain('.cw-text { position:relative; flex:0 1 auto; min-height:0; display:flex; flex-direction:column;');
    expect(CHART_WORDS_CSS).toMatch(/\.cw \.cw-say \{ min-height:0; overflow-y:auto; overscroll-behavior:contain;/u);
    expect(CHART_WORDS_CSS).toMatch(/\.cw-fit \{ position:relative; flex:none;/u);
  });

  it('puts Close and Whole chart in one cell beside the segment, each on one line', () => {
    expect(CHART_WORDS_CSS).toMatch(/\.cw-top \{[^}]*display:grid; grid-template-columns:minmax\(0,1fr\) auto;/u);
    expect(CHART_WORDS_CSS).toMatch(/\.cw \.cw-out \{ position:relative;[^}]*grid-area:1 \/ 1;/u);
    expect(CHART_WORDS_CSS).toMatch(/\.cw-seg \{ position:relative; grid-area:1 \/ 2;/u);
    expect(CHART_WORDS_CSS).toContain('.cw-out span { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }');
  });

  it('names the planet under its plain question in mono, beside it where there is room', () => {
    expect(CHART_WORDS_CSS).toContain('.cw-what .cw-planet { display:block; margin-top:-6px; font:500 12px/16px var(--font-mono);');
    expect(CHART_WORDS_CSS).toMatch(/@container \(width > 360px\) \{\s*\.cw-what \.cw-planet \{ display:inline;/u);
  });
});

/* ---------- the sheet: first fit, and the way back after a turn ---------- */

type Listener = (event: { preventDefault(): void }) => void;
class FakeElement {
  tagName: string;
  children: FakeElement[] = [];
  parentElement: FakeElement | null = null;
  attributes = new Map<string, string>();
  dataset: Record<string, string> = {};
  className = '';
  id = '';
  textContent = '';
  open = false;
  clientWidth = 0;
  rect = { top: 0, bottom: 40 };
  focused = 0;
  scrolled: unknown[] = [];
  listeners = new Map<string, Listener[]>();
  isConnected = true;
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  append(...nodes: FakeElement[]) { for (const node of nodes) { node.parentElement?.children.splice(node.parentElement.children.indexOf(node), 1); node.parentElement = this; this.children.push(node); } }
  remove() { this.parentElement?.children.splice(this.parentElement.children.indexOf(this), 1); this.parentElement = null; }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  hasAttribute(name: string) { return this.attributes.has(name); }
  removeAttribute(name: string) { this.attributes.delete(name); }
  addEventListener(type: string, listener: Listener) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]); }
  dispatch(type: string) { for (const listener of this.listeners.get(type) ?? []) listener({ preventDefault() {} }); }
  contains(other: unknown) { return other === this; }
  closest() { return null; }
  querySelector() { return null; }
  getClientRects() { return [1]; }
  getBoundingClientRect() { return this.rect; }
  focus() { this.focused += 1; (globalThis as { document?: { activeElement: unknown } }).document!.activeElement = this; }
  scrollIntoView(options: unknown) { this.scrolled.push(options); }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch('close'); }
  animate() {}
}

const observers: { callback: (entries: unknown[]) => void; targets: Set<unknown> }[] = [];
const resized = vi.fn();
const inPage = vi.fn();
let readerHost: { onEnter: (n: number, from: unknown) => void; onClose: () => void } | null = null;

vi.mock('./model', () => ({ chartWordsModel: () => ({ symbols: [], missing: [] }) }));
vi.mock('./reader', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  mountReader: (stage: FakeElement, _model: unknown, host: typeof readerHost) => {
    readerHost = host;
    return {
      inPage: (diameter: number) => { inPage(diameter); if (diameter > 0) stage.removeAttribute('data-unfitted'); else stage.setAttribute('data-unfitted', ''); },
      resized: () => { resized(); const width = stage.parentElement?.clientWidth ?? 0; if (width > 0) stage.removeAttribute('data-unfitted'); else stage.setAttribute('data-unfitted', ''); },
      enter: (_n: unknown, show: () => void) => show(),
      opened: () => {},
      back: () => false,
      destroy: () => {},
    };
  },
  symbolPicker: () => new FakeElement('select'),
}));

describe('the sheet that holds the reader', () => {
  let frames: (() => void)[] = [];
  let body: FakeElement;

  beforeEach(() => {
    frames = [];
    observers.length = 0;
    resized.mockClear();
    inPage.mockClear();
    body = new FakeElement('body');
    const head = new FakeElement('head');
    const document = {
      activeElement: body as unknown,
      body,
      head,
      createElement: (tag: string) => new FakeElement(tag),
      getElementById: () => null,
    };
    vi.stubGlobal('document', document);
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => { frames.push(callback); return frames.length; });
    vi.stubGlobal('ResizeObserver', class {
      record: { callback: (entries: unknown[]) => void; targets: Set<unknown> };
      constructor(callback: (entries: unknown[]) => void) { this.record = { callback, targets: new Set() }; observers.push(this.record); }
      observe(target: unknown) { this.record.targets.add(target); }
      unobserve(target: unknown) { this.record.targets.delete(target); }
      disconnect() { this.record.targets.clear(); }
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  const tick = (place: FakeElement, inlineSize: number) => {
    place.clientWidth = inlineSize;
    for (const { callback, targets } of observers) if (targets.has(place)) callback([{ target: place, contentBoxSize: [{ inlineSize }] }]);
  };

  async function mounted() {
    const { createChartWords } = await import('./sheet');
    const words = createChartWords({ chart: {} as never, subject: 'self', young: false, onProgress: () => {} });
    const dialog = body.children.find((child) => child.tagName === 'DIALOG')!;
    const stage = dialog.children[0] ?? null;
    return { words, dialog, stage };
  }

  it('fits a wheel attached before its place had a width in the same tick the width arrives', async () => {
    const { words } = await mounted();
    const place = new FakeElement('div');
    words.page(place as never);
    expect(inPage).toHaveBeenLastCalledWith(0);
    const stage = place.children[0];
    expect(stage.hasAttribute('data-unfitted')).toBe(true);
    tick(place, 350);
    // At once, not a frame later.
    expect(resized).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
    expect(stage.hasAttribute('data-unfitted')).toBe(false);
  });

  it('fits a wheel whose place already has its width with no observer tick at all', async () => {
    const { words } = await mounted();
    const place = new FakeElement('div');
    place.clientWidth = 350;
    words.page(place as never);
    expect(inPage).toHaveBeenLastCalledWith(350);
    expect(place.children[0].hasAttribute('data-unfitted')).toBe(false);
  });

  it('keeps the one-frame wait for an ordinary change of width', async () => {
    const { words } = await mounted();
    const place = new FakeElement('div');
    place.clientWidth = 350;
    words.page(place as never);
    tick(place, 330);
    expect(resized).not.toHaveBeenCalled();
    expect(frames).toHaveLength(1);
    frames.shift()!();
    expect(resized).toHaveBeenCalledTimes(1);
    // Hidden and shown again: the empty width is fitted a frame later, the first real one at once.
    tick(place, 0);
    frames.shift()!();
    tick(place, 350);
    expect(resized).toHaveBeenCalledTimes(3);
    expect(frames).toHaveLength(0);
  });

  it('brings the way in back into view after the reader closes, if a turn left it off screen', async () => {
    const { words, dialog } = await mounted();
    const place = new FakeElement('div');
    place.clientWidth = 350;
    words.page(place as never);
    const opener = new FakeElement('button');
    opener.rect = { top: 1200, bottom: 1244 };
    readerHost!.onEnter(0, opener);
    expect(dialog.open).toBe(true);
    (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement = body;
    dialog.close();
    expect(opener.focused).toBe(1);
    expect(opener.scrolled).toEqual([{ block: 'nearest' }]);

    const visible = new FakeElement('button');
    visible.rect = { top: 300, bottom: 344 };
    readerHost!.onEnter(0, visible);
    (globalThis as unknown as { document: { activeElement: unknown } }).document.activeElement = body;
    dialog.close();
    expect(visible.focused).toBe(1);
    expect(visible.scrolled).toEqual([]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SIGNS } from '../signs';
import { CHART_WORDS_CSS } from './css';
import { COMPACT_BELOW, HOUSE_WORD_FLOOR, SIGN_WORD_FLOOR, houseWordShown, pagedFit, tapReach, wordBoost } from './reader';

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

/* ---------- a tap on the wheel ---------- */

describe('a tap on the wheel', () => {
  const readerSource = async () => (await import('node:fs/promises')).readFile(new URL('./reader.ts', import.meta.url), 'utf8');

  it('opens a symbol only from within a fingertip or so of it, never from an empty slice across the wheel', () => {
    // A phone's wheel on the page, 350px across: about 49px, so a planet 74px away is out of reach.
    const phone = tapReach(true, false, pagedFit(350, 350)!.s0);
    expect(phone).toBeCloseTo(270 * (350 / 544) * 0.28, 6);
    expect(phone).toBeLessThan(74);
    // A small wheel still answers a whole fingertip, and a large one the same share of itself.
    expect(tapReach(true, false, pagedFit(240, 240)!.s0)).toBe(44);
    expect(tapReach(true, false, pagedFit(520, 520)!.s0)).toBeCloseTo(270 * (520 / 544) * 0.28, 6);
    // Always a finite reach, and well inside the wheel's own radius: a tap never reaches across it.
    expect(tapReach(true, false, 0)).toBe(44);
    for (const box of [200, 240, 350, 418, 520, 900]) {
      const reach = tapReach(true, false, box / 544);
      expect(Number.isFinite(reach), String(box)).toBe(true);
      expect(reach, String(box)).toBeGreaterThanOrEqual(44);
      expect(reach, String(box)).toBeLessThan(270 * (box / 544) * 0.5);
    }
    // The reader's own sheet keeps its reach.
    expect(tapReach(false, false, 0.7)).toBe(34);
    expect(tapReach(false, true, 1.2)).toBe(40);
  });

  it('measures every tap against that reach', async () => {
    const source = await readerSource();
    expect(source).toContain('let distance = tapReach(paged, Boolean(wide), size.s0);');
    expect(source).not.toMatch(/Infinity/u);
  });
});

/* ---------- the top bar on a phone ---------- */

describe('the reader\'s top bar on a phone', () => {
  const rules = (width: number) => {
    const at = CHART_WORDS_CSS.indexOf(`@container (width < ${width}px) {`);
    expect(at, String(width)).toBeGreaterThan(-1);
    return CHART_WORDS_CSS.slice(at, CHART_WORDS_CSS.indexOf('\n}', at));
  };

  it('keeps the segment\'s two names and the way back to the whole chart, word for word', async () => {
    const source = await (await import('node:fs/promises')).readFile(new URL('./reader.ts', import.meta.url), 'utf8');
    expect(source).toContain('<span>Whole chart</span>');
    expect(source).toContain('data-to="simple" aria-pressed="false">Plain words</button>');
    expect(source).toContain('data-to="advanced" aria-pressed="true">Astrology terms</button>');
  });

  it('draws the bar in from 430px down, so "Whole chart" fits beside the segment uncut from 320px to 430px', () => {
    // Measured in Chrome with the site's Instrument Sans: cut at 375px and below before, whole at every width after.
    expect(rules(431)).toContain('.cw .cw-seg button { padding:0 9px; font-size:12.5px; }');
    expect(rules(431)).toContain('.cw-top { right:10px; column-gap:6px; }');
    expect(rules(361)).toContain('.cw .cw-seg button { padding:0 7px; font-size:12px; }');
    expect(rules(361)).toContain('.cw .cw-out { gap:5px; padding-right:6px; font-size:14px; }');
    expect(rules(341)).toContain('.cw .cw-out { left:-4px; padding:0 4px; font-size:13.5px; }');
    // No word in the bar is set under 12px.
    for (const width of [431, 361, 341]) {
      for (const [, size] of rules(width).matchAll(/font-size:([\d.]+)px/gu)) expect(Number(size), String(width)).toBeGreaterThanOrEqual(12);
    }
    // The old single step is gone, and the ellipsis stays only as a last resort at larger text sizes.
    expect(CHART_WORDS_CSS).not.toContain('@container (width < 350px)');
    expect(CHART_WORDS_CSS).toContain('.cw-out span { min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }');
  });
});

/* ---------- a small card ---------- */

describe('a turned card on a small screen', () => {
  const small = CHART_WORDS_CSS.slice(CHART_WORDS_CSS.indexOf('@media (max-width:380px), (max-height:620px) {'));
  const px = (pattern: RegExp) => Number(pattern.exec(CHART_WORDS_CSS)![1]);

  it('starts the reading below a heading of two lines', () => {
    expect(small.length).toBeLessThan(CHART_WORDS_CSS.length);
    const picture = Number(/\.cw \.cw-picture \{ min-height:(\d+)px; \}/u.exec(small)![1]);
    const overlap = -px(/\.cw-text \{[^}]*margin-top:(-?\d+)px;/u);
    const top = px(/\.cw \.cw-term \{[^}]*top:(\d+)px;/u);
    const [, size, leading] = /\.cw \.cw-term \{[^}]*font:500 (\d+)px\/([\d.]+)/u.exec(CHART_WORDS_CSS)!.map(Number);
    // The text rises over the picture by `overlap`; it still starts below two lines of the heading, with room between.
    expect(picture - overlap).toBeGreaterThanOrEqual(top + 2 * size * leading + 4);
  });

  it('keeps the answer back to "Not really" above the buttons, shortening the reading first', () => {
    expect(small).toContain('.cw .cw-say { flex-shrink:20; }');
    expect(small).toContain('.cw .cw-reply { flex:0 1 auto; min-height:0; overflow-y:auto; margin-top:6px; font-size:14px; line-height:1.3; }');
    // Only a reply with words in it takes a line.
    expect(CHART_WORDS_CSS).toContain('.cw .cw-reply:empty, .cw[data-test=on] .cw-reply { display:none; }');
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
let readerHost: { onEnter: (n: number, from: unknown) => void; onClose: () => void; recap?: { preview(): void } } | null = null;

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
      refresh: () => {},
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

  it('closes the reader before the recap opens the card, so two dialogs are never open at once', async () => {
    const { createChartWords } = await import('./sheet');
    let openWhenAsked: boolean | null = null;
    const words = createChartWords({
      chart: {} as never, subject: 'self', young: false, onProgress: () => {},
      recap: {
        saved: () => false, save: () => {}, today: () => {},
        preview: () => { openWhenAsked = dialog.open; },
        words: { save: 'Save on this device', today: 'See Today →', preview: 'Preview my card' },
      },
    });
    const dialog = body.children.find((child) => child.tagName === 'DIALOG')!;
    const place = new FakeElement('div');
    place.clientWidth = 350;
    words.page(place as never);
    readerHost!.onEnter(0, new FakeElement('button'));
    expect(dialog.open).toBe(true);
    readerHost!.recap!.preview();
    expect(openWhenAsked).toBe(false);
    expect(dialog.open).toBe(false);
  });
});

import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The launcher's step-aside on a phone, 390 by 844, with hand-made stand-ins
 * for the page: boxes are [left, top, right, bottom] as the probes of the
 * live pages measured them.
 */
type Box = [left: number, top: number, right: number, bottom: number];

/** The "Guide" pill, 12px above the tab bar. */
const PILL: Box = [283, 730, 378, 774];
/** The round launcher the horoscopes page draws in the same place. */
const ROUND: Box = [334, 730, 378, 774];
/** The profile's "Send my card" once the page has settled. */
const SEND_MY_CARD: Box = [200, 741, 354, 789];
/** The reading confidence paragraph after the twelve signs, scrolled to the tab bar. */
const CONFIDENCE_LINES: Box[] = [[207, 706, 338, 724], [20, 728, 355, 746], [20, 751, 353, 769], [20, 773, 359, 791], [20, 796, 217, 814]];

const rect = ([left, top, right, bottom]: Box) => ({ left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top });
const inside = ([left, top, right, bottom]: Box, x: number, y: number) => x >= left && x <= right && y >= top && y <= bottom;

interface FakeNode { nodeType: number; nodeValue?: string; lines?: Box[]; closest?: (selector: string) => unknown }

const words = (...lines: Box[]): FakeNode => ({ nodeType: 3, nodeValue: 'words', lines });
function element(childNodes: FakeNode[] = [], action = false): FakeNode & { childNodes: FakeNode[] } {
  const node = { nodeType: 1, childNodes, closest: (): unknown => (action ? node : null) };
  return node;
}
/** Range over one text node at a time: its client rects are its lines. */
function range() {
  let node: FakeNode | null = null;
  return {
    selectNodeContents(next: FakeNode) { node = next; },
    getClientRects: () => (node?.lines ?? []).map(rect),
  };
}

class FakeMutationObserver {
  static last: FakeMutationObserver;
  observed: Array<{ node: unknown; options: MutationObserverInit }> = [];
  constructor(private readonly callback: (records: unknown[]) => void) { FakeMutationObserver.last = this; }
  observe(node: unknown, options: MutationObserverInit) { this.observed.push({ node, options }); }
  disconnect() { this.observed = []; }
  deliver(...records: Array<Record<string, unknown>>) {
    this.callback(records.map((record) => ({ addedNodes: [], removedNodes: [], ...record })));
  }
}

class FakeResizeObserver {
  static last: FakeResizeObserver;
  target: unknown = null;
  constructor(private readonly callback: (entries: unknown[]) => void) { FakeResizeObserver.last = this; }
  observe(target: unknown) { this.target = target; }
  disconnect() {}
  report(width: number) { this.callback([{ target: this.target, contentRect: { width } }]); }
}

function launcherAt(box: Box) {
  const flags = new Set<string>();
  const portrait = element();
  const launcher = {
    nodeType: 1,
    flags,
    portrait,
    checks: 0,
    offsetWidth: box[2] - box[0],
    offsetHeight: box[3] - box[1],
    getBoundingClientRect: () => rect(box),
    contains: (node: unknown): boolean => node === launcher || node === portrait,
    setAttribute() {},
    addEventListener() {},
    hasAttribute: (name: string) => flags.has(name),
    toggleAttribute(name: string, force: boolean) {
      launcher.checks += 1;
      if (force) flags.add(name); else flags.delete(name);
      return force;
    },
  };
  return launcher;
}

/** A page with nothing under the launcher until `beneath` says otherwise. */
function phonePage(box: Box, { horoscopes = false } = {}) {
  const rootFlags = new Set<string>();
  const rootClasses = new Set<string>();
  const root = {
    nodeType: 1,
    lang: 'en',
    classList: { contains: (name: string) => rootClasses.has(name) },
    hasAttribute: (name: string) => rootFlags.has(name),
    querySelector: () => null,
  };
  const body = element();
  const launcher = launcherAt(box);
  const page = {
    root, rootFlags, rootClasses, body, launcher,
    beneath: (_x: number, _y: number): unknown => body,
    document: {
      documentElement: root,
      body,
      activeElement: body as unknown,
      querySelector(selector: string): unknown {
        if (selector.startsWith('link[href=')) return { sheet: {} };
        if (selector === '[data-guide-launcher]') return launcher;
        if (selector === '[data-horo-dial]') return horoscopes ? element() : null;
        return null;
      },
      querySelectorAll: () => [],
      addEventListener() {},
      elementsFromPoint: (x: number, y: number): unknown[] => [launcher, page.beneath(x, y), body],
      createRange: range,
    },
  };
  return page;
}

/** Mounts the shell on the page, a fresh module each time, with the clock under the test's hand. */
async function bootstrap(page: ReturnType<typeof phonePage>): Promise<void> {
  vi.useRealTimers();
  vi.stubGlobal('document', page.document);
  vi.stubGlobal('window', { addEventListener() {} });
  vi.stubGlobal('MutationObserver', FakeMutationObserver);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.resetModules();
  const { bootstrapGuide } = await import('./guide-bootstrap');
  vi.useFakeTimers();
  await bootstrapGuide('en');
}

const WATCH_ALL = [
  { node: 'root', options: { attributes: true } },
  { node: 'body', options: { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'inert'] } },
];
const watched = (page: ReturnType<typeof phonePage>) => FakeMutationObserver.last.observed
  .map(({ node, options }) => ({ node: node === page.root ? 'root' : node === page.body ? 'body' : node, options }));

describe('Guide launcher after first paint', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('steps aside once the profile\'s "Send my card" row settles under it, one check a burst', async () => {
    const page = phonePage(PILL);
    await bootstrap(page);
    // Mounted while the profile is still held back: nothing beneath it yet.
    expect(page.launcher.flags.has('data-guide-avoid')).toBe(false);
    const mounted = page.launcher.checks;

    // The island settles over three frames: the row, the root letting the
    // page show (data-pf-wait), the wheel. No scroll, resize or click.
    const actions = element();
    const sendMyCard = element([words([213, 757, 300, 773])], true);
    page.beneath = (x, y) => (inside(SEND_MY_CARD, x, y) ? sendMyCard : page.body);
    const observer = FakeMutationObserver.last;
    observer.deliver({ type: 'childList', target: actions, addedNodes: [sendMyCard] });
    vi.advanceTimersByTime(16);
    observer.deliver({ type: 'attributes', target: page.root, attributeName: 'data-pf-wait' });
    vi.advanceTimersByTime(16);
    observer.deliver({ type: 'childList', target: element(), addedNodes: [element()], removedNodes: [element()] });
    vi.advanceTimersByTime(119);
    expect(page.launcher.checks).toBe(mounted);
    vi.advanceTimersByTime(1);
    expect(page.launcher.checks).toBe(mounted + 1);
    expect(page.launcher.flags.has('data-guide-avoid')).toBe(true);

    // Nothing runs again until the page changes again: no polling.
    vi.advanceTimersByTime(10_000);
    expect(page.launcher.checks).toBe(mounted + 1);
  });

  it('leaves out its own changes and changes of text alone', async () => {
    const page = phonePage(PILL);
    await bootstrap(page);
    const before = page.launcher.checks;
    const observer = FakeMutationObserver.last;
    observer.deliver(
      { type: 'attributes', target: page.launcher, attributeName: 'class' },
      { type: 'attributes', target: page.launcher.portrait, attributeName: 'class' },
      // A clock or a count rewriting its words.
      { type: 'childList', target: element(), addedNodes: [words()], removedNodes: [words()] },
    );
    vi.advanceTimersByTime(1_000);
    expect(page.launcher.checks).toBe(before);
  });

  it('stays where it is while it holds focus', async () => {
    const page = phonePage(PILL);
    await bootstrap(page);
    page.document.activeElement = page.launcher;
    const sendMyCard = element([], true);
    page.beneath = (x, y) => (inside(SEND_MY_CARD, x, y) ? sendMyCard : page.body);
    FakeMutationObserver.last.deliver({ type: 'childList', target: element(), addedNodes: [sendMyCard] });
    vi.advanceTimersByTime(120);
    expect(page.launcher.flags.has('data-guide-avoid')).toBe(false);
  });

  it('watches only the root while a menu or an overlay owns the screen, and nothing while it is not drawn', async () => {
    const page = phonePage(PILL);
    await bootstrap(page);
    const observer = FakeMutationObserver.last;
    expect(watched(page)).toEqual(WATCH_ALL);
    const sendMyCard = element([], true);

    for (const open of [() => page.rootFlags.add('data-overlay'), () => page.rootClasses.add('nav-menu-open')]) {
      open();
      observer.deliver({ type: 'attributes', target: page.root, attributeName: 'data-overlay' });
      expect(watched(page)).toEqual([WATCH_ALL[0]]);
      // The check that follows leaves the hidden launcher alone.
      const before = page.launcher.checks;
      vi.advanceTimersByTime(120);
      expect(page.launcher.checks).toBe(before);
      // Closing it brings the whole watch and a check back.
      page.rootFlags.clear();
      page.rootClasses.clear();
      page.beneath = (x, y) => (inside(SEND_MY_CARD, x, y) ? sendMyCard : page.body);
      observer.deliver({ type: 'attributes', target: page.root, attributeName: 'class' });
      expect(watched(page)).toEqual(WATCH_ALL);
      vi.advanceTimersByTime(120);
      expect(page.launcher.checks).toBe(before + 1);
      expect(page.launcher.flags.has('data-guide-avoid')).toBe(true);
      page.beneath = () => page.body;
    }

    // A page rule takes the launcher out (display: none): nothing is watched.
    const size = FakeResizeObserver.last;
    expect(size.target).toBe(page.launcher);
    const before = page.launcher.checks;
    size.report(95);
    expect(page.launcher.checks).toBe(before);
    size.report(0);
    expect(watched(page)).toEqual([]);
    // Drawn again, it watches again and checks at once.
    size.report(95);
    expect(watched(page)).toEqual(WATCH_ALL);
    expect(page.launcher.checks).toBe(before + 1);
    expect(page.launcher.flags.has('data-guide-avoid')).toBe(false);
  });

  it('on the horoscopes page steps aside over the copy above the tab bar, and only there', async () => {
    const strong = element([words([20, 706, 207, 724])]);
    const confidence = element([strong, words(...CONFIDENCE_LINES)]);
    const overConfidence = (x: number, y: number) => inside([20, 706, 370, 814], x, y);

    const horoscopes = phonePage(ROUND, { horoscopes: true });
    horoscopes.beneath = (x, y) => (overConfidence(x, y) ? confidence : horoscopes.body);
    await bootstrap(horoscopes);
    expect(horoscopes.launcher.flags.has('data-guide-avoid')).toBe(true);

    // Elsewhere words alone never move it: only links and controls do.
    vi.unstubAllGlobals();
    const other = phonePage(ROUND);
    other.beneath = (x, y) => (overConfidence(x, y) ? confidence : other.body);
    await bootstrap(other);
    expect(other.launcher.flags.has('data-guide-avoid')).toBe(false);
  });
});

describe('Guide launcher over words', () => {
  it('reads the lines of words beneath it, not the boxes they stand in', async () => {
    const { launcherCoversAction } = await import('./guide-bootstrap');
    const launcher = launcherAt(ROUND) as unknown as HTMLElement;
    const page = (beneath: (x: number, y: number) => unknown) => ({
      elementsFromPoint: (x: number, y: number) => [launcher, beneath(x, y)],
      createRange: range,
    }) as unknown as Document;

    const confidence = element([element([words([20, 706, 207, 724])]), words(...CONFIDENCE_LINES)]);
    expect(launcherCoversAction(launcher, page(() => confidence), true)).toBe(true);
    expect(launcherCoversAction(launcher, page(() => confidence), false)).toBe(false);

    // A line whose last word runs under the rim, which no sample reaches (the
    // hyphen of "check-" on the live page, 8.7px inside the circle)...
    const underRim = element([words([39, 749, 342.5, 765])]);
    expect(launcherCoversAction(launcher, page(() => underRim), true)).toBe(true);
    // ...but not one whose box only meets the rim: its letters stop short of it.
    const atRim = element([words([207, 751, 337.7, 769])]);
    expect(launcherCoversAction(launcher, page(() => atRim), true)).toBe(false);
    // The wide pill reads the same way along its whole length.
    const pill = launcherAt(PILL) as unknown as HTMLElement;
    const pillPage = (beneath: unknown) => ({ elementsFromPoint: () => [pill, beneath], createRange: range }) as unknown as Document;
    expect(launcherCoversAction(pill, pillPage(element([words([20, 740, 290, 758])])), true)).toBe(true);
    expect(launcherCoversAction(pill, pillPage(element([words([20, 740, 284, 758])])), true)).toBe(false);

    // A paragraph whose box runs the full width but whose lines end short of the launcher.
    const short = element([words([20, 706, 300, 724], [20, 728, 180, 746], [20, 751, 140, 769])]);
    expect(launcherCoversAction(launcher, page(() => short), true)).toBe(false);

    // The first screen: the reason under the chosen sign keeps to the column
    // the dial leaves clear (100vw - 112px), so the launcher stays beside it.
    const why = element([words([93, 743, 297, 761], [76, 764, 314, 782])]);
    const sign = element([words()]);
    expect(launcherCoversAction(launcher, page((x) => (x <= 334 ? why : sign)), true)).toBe(false);
    // Blank text between elements is not a word.
    const blank = element([{ nodeType: 3, nodeValue: '\n  ', lines: [ROUND] }]);
    expect(launcherCoversAction(launcher, page(() => blank), true)).toBe(false);
  });

  it('keys the copy rule to the horoscopes dial', async () => {
    const [shell, dial] = await Promise.all([
      readFile(new URL('./guide-bootstrap.ts', import.meta.url), 'utf8'),
      readFile(new URL('../../components/HoroscopeDial.astro', import.meta.url), 'utf8'),
    ]);
    expect(shell).toContain("const CLEAR_COPY_PAGE = '[data-horo-dial]';");
    expect(shell).toContain('launcherCoversAction(launcher, document, copy)');
    expect(shell).toContain('watchLatePageChanges(launcher, updateLauncher);');
    expect(dial).toMatch(/<div class="horo-dial"[^>]*\sdata-horo-dial[\s>]/u);
  });
});

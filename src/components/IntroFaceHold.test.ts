import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const [BEFORE, AFTER] = [...read('src/components/IntroFaceHold.astro').matchAll(/<script is:inline>([\s\S]*?)<\/script>/gu)].map((match) => match[1]);
const PAGES = ['src/pages/birth-chart/index.astro', 'src/components/localized/LocalizedBirthChart.astro'];

interface Face { family: string; display: string; loaded: boolean }

/**
 * A stand-in for the intro box and the font set, enough for the two scripts:
 * each element is as tall as the lines its face gives it.
 */
function intro(faces: Face[], heights: { web: number; local: number }) {
  const named = (face: string, family: string) => face.endsWith(` 1em "${family.replace(/^"|"$/gu, '')}"`);
  const frames: Array<() => void> = [];
  const loading: Array<() => void> = [];
  const attributes = new Set<string>();
  const element = (family: string, weight: string) => {
    const node = {
      textContent: 'Your Sun, Moon and rising sign',
      style: { fontFamily: '' },
      computed: { fontFamily: family, fontStyle: 'normal', fontWeight: weight },
      getBoundingClientRect: () => {
        const web = !node.style.fontFamily && faces.some((face) => face.loaded && family.startsWith(`"${face.family}"`));
        return { height: web ? heights.web : heights.local };
      },
    };
    return node;
  };
  const nodes = [
    element('"EB Garamond", "EB Garamond Fallback", Georgia, serif', '500'),
    element('"Instrument Sans", "Instrument Sans Fallback", system-ui, sans-serif', '400'),
  ];
  const head = {
    setAttribute: (name: string) => { attributes.add(name); },
    hasAttribute: (name: string) => attributes.has(name),
    querySelectorAll: () => nodes,
  };
  const fonts = {
    forEach: (visit: (face: Face) => void) => faces.forEach(visit),
    check: (face: string) => faces.filter((candidate) => named(face, candidate.family)).every((candidate) => candidate.loaded),
    load: (face: string) => new Promise((resolve) => {
      loading.push(() => {
        for (const candidate of faces) if (named(face, candidate.family)) candidate.loaded = true;
        resolve([]);
      });
    }),
  };
  const requestAnimationFrame = (callback: () => void) => { frames.push(callback); };
  const window = {
    requestAnimationFrame,
    document: { fonts, currentScript: { parentElement: head } },
    getComputedStyle: (node: (typeof nodes)[number]) => node.computed,
  };
  const run = (script: string) => runInNewContext(script, { ...window, window });
  return {
    nodes,
    before: () => run(BEFORE),
    after: () => run(AFTER),
    paint: () => frames.splice(0).forEach((frame) => frame()),
    arrive: async () => {
      loading.splice(0).forEach((done) => done());
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    faces: () => nodes.map((node) => node.style.fontFamily),
  };
}

const webFaces = (): Face[] => [
  { family: 'EB Garamond', display: 'swap', loaded: false },
  { family: 'Instrument Sans', display: 'swap', loaded: false },
];
/** Each element's own stack without its web face, as the script sets it. */
const LOCAL = [' "EB Garamond Fallback", Georgia, serif', ' "Instrument Sans Fallback", system-ui, sans-serif'];

describe('the birth chart intro while its web faces load', () => {
  it('shows the local faces the browser would show while the web faces load', () => {
    const page = intro(webFaces(), { web: 31, local: 62 });
    page.before();
    page.after();
    expect(page.faces()).toEqual(LOCAL);
  });

  it('takes the web faces when they arrive before anything is painted, whatever their height', async () => {
    const page = intro(webFaces(), { web: 31, local: 62 });
    page.before();
    page.after();
    await page.arrive();
    expect(page.faces()).toEqual(['', '']);
  });

  it('takes the web faces after the first paint when the intro keeps its height', async () => {
    const page = intro(webFaces(), { web: 62, local: 62 });
    page.before();
    page.after();
    page.paint();
    await page.arrive();
    expect(page.faces()).toEqual(['', '']);
  });

  it('keeps the local faces after the first paint when the web faces would change its height', async () => {
    const page = intro(webFaces(), { web: 31, local: 62 });
    page.before();
    page.after();
    page.paint();
    await page.arrive();
    expect(page.faces()).toEqual(LOCAL);
  });

  it('leaves alone a face that is already loaded, a local face and a face that does not swap', () => {
    const loaded = intro(webFaces().map((face) => ({ ...face, loaded: true })), { web: 31, local: 62 });
    loaded.before();
    loaded.after();
    expect(loaded.faces()).toEqual(['', '']);
    const others = intro([
      { family: 'EB Garamond', display: 'optional', loaded: false },
      { family: 'Instrument Sans', display: 'auto', loaded: false },
    ], { web: 31, local: 62 });
    others.before();
    others.after();
    expect(others.faces()).toEqual(['', '']);
  });

  it('is placed around the intro on the English page and the translated ones', () => {
    for (const path of PAGES) {
      const source = read(path);
      const head = source.slice(source.indexOf('<div class="bc-head">'), source.indexOf('<ChartOpening '));
      expect(head, path).toMatch(/^<div class="bc-head">\s*<IntroFaceHold part="before" \/>\s*<nav class="bc-crumbs"/u);
      expect(head, path).toMatch(/<p class="bc-lede">[^<]*<\/p>\s*<IntroFaceHold part="after" \/>\s*<\/div>\s*$/u);
    }
  });

  it('measures the lede in em where its face can swap, as ch follows the face on screen', () => {
    const english = read('src/pages/birth-chart/index.astro');
    const translated = read('src/components/localized/LocalizedBirthChart.css');
    const ledeRules = (css: string) => [...css.matchAll(/(^|\n)\s*([^{}\n]*)\{([^}]*)\}/gu)]
      .filter((match) => /(^|,\s*)\.bc-lede\s*$/u.test(match[2].trim()))
      .map((match) => match[3]);
    for (const rules of [ledeRules(english), ledeRules(translated)]) {
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) expect(rule).not.toMatch(/max-width:\s*[\d.]+ch\b/u);
    }
    expect(translated).toContain(':root[data-local-typography] .bc-lede { max-width: 64ch; }');
  });
});

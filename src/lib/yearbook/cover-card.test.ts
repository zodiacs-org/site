import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import eclipsesData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import ingressesData from '../../data/ingresses.json';
import AlmanacEmblemPrint, { horizonLean as coverLean } from '../../components/yearbook/AlmanacEmblemPrint';
import { refineIngressWindows, refineRetrogradeWindows } from '../nasa-instants';
import { generalSky, type IngressWindowRecord, type SkyRetrograde } from '../year-sky/general';
import type { EclipseRecord } from '../upcoming';
import { TILTED_RING_DOTS, tiltedRingDots } from '../brand-lockup.mjs';
import { STORY_H, STORY_MONO, STORY_SERIF, STORY_SAFE } from '../story-card';
import { eclipseMarks, retrogradeLoops } from './sky-marks';
import { PLATE, horizonLean, plateEclipses, plateLoops, platePaces, plateRays, plateSkyMarks, rayLength } from './emblem';
import { COVER_LINES, COVER_STRIP, UNSHOWN_RAY_ALPHA, YEARBOOK_COVER_FILENAME, yearbookCoverCardModel } from './cover-card';
import { yearbookCoverBasis, type YearbookCover } from './share';

const ECLIPSES = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
const RETROGRADES = skyData.retrogrades as SkyRetrograde[];
/** The 2027 sky everyone shares, as the cover card's preview image reads it from the committed tables. */
const MARKS = plateSkyMarks(ECLIPSES, RETROGRADES);
const YEAR: YearbookCover = { sun: 'leo', moon: 'scorpio', rising: 'libra', score: 6.6, paces: [7, 8, 6, 5, 6, 7, 8, 9, 7, 3, 6, 7], confidence: 70 };
const JANUARY: YearbookCover = { sun: 'capricorn', moon: null, rising: null, score: 4.2, paces: [7], confidence: 55 };
/** Three of the longest names must still fit in one row. */
const LONG: YearbookCover = { sun: 'sagittarius', moon: 'sagittarius', rising: 'sagittarius', score: 10, paces: Array(12).fill(10), confidence: 70 };
/** What a reader typed, saved or wrote on the printed cover: none of it may reach the card. */
const SECRETS = { name: 'Test Person', dedication: 'For Sam', birthDate: '1998-03-20', birthTime: '06:00', birthplace: 'London', zone: 'Europe/London', latitude: 51.5, longitude: -0.12, giftCode: 'Z27G-ABCD-EFGH-JKMN-PQRS' };
const FORBIDDEN = ['Test Person', 'For Sam', '1998', '03-20', '06:00', 'London', 'Europe', '51.5', '-0.12', 'Z27G'];
/** The same, less the numbers, which a plate coordinate in the model could hold by chance. */
const FORBIDDEN_WORDS = ['Test Person', 'For Sam', '1998-03-20', '06:00', 'London', 'Europe', 'Z27G'];
const DASHES = /[‒–—―]/u;

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Every attribute of every `<tag class="name" …>` in rendered markup, in order. */
function tags(markup: string, name: string): Record<string, string>[] {
  return [...markup.matchAll(new RegExp(`<[a-z]+ class="${name}"([^>]*)>`, 'gu'))]
    .map((match) => Object.fromEntries([...match[1].matchAll(/([\w:-]+)(?:="([^"]*)")?/gu)].map(([, key, value]) => [key, value ?? ''])));
}

describe('the cover card’s plate', () => {
  it('is the cover’s own plate: every ray, eclipse, loop and the horizon’s lean where AlmanacEmblemPrint draws them', () => {
    for (const [paces, year] of [[YEAR.paces, 6.6], [platePaces(JANUARY.paces), 4.2], [Array(12).fill(null), null], [[10, 0, 5, 2.4, 9.9, 7, 3, 1, 8, 6, 4, 10], 9.4]] as const) {
      const markup = render(h(AlmanacEmblemPrint, { paces, year, marks: MARKS, size: 168 }));
      const rays = tags(markup, 'yb-emblem__month');
      expect(rays).toHaveLength(12);
      plateRays(paces).forEach((ray, index) => {
        for (const key of ['x1', 'y1', 'x2', 'y2'] as const) expect(rays[index][key], `${index} ${key}`).toBe(ray[key].toFixed(2));
        expect(rays[index].style).toContain(`--ray:var(--sign-${ray.sign})`);
        expect('data-shown' in rays[index], `${index} shown`).toBe(ray.shown);
      });
      expect(markup).toContain(`--lean:${horizonLean(year).toFixed(2)}deg`);
      expect(horizonLean(year)).toBe(coverLean(year));
      const solar = tags(markup, 'yb-emblem__solar');
      const lunar = tags(markup, 'yb-emblem__lunar');
      const eclipses = plateEclipses(MARKS);
      expect(solar.map(({ cx, cy, r }) => [cx, cy, r])).toEqual(eclipses.filter((e) => e.type === 'solar').map((e) => [e.cx.toFixed(2), e.cy.toFixed(2), String(PLATE.solar)]));
      expect(lunar.map(({ cx, cy, r }) => [cx, cy, r])).toEqual(eclipses.filter((e) => e.type === 'lunar').map((e) => [e.cx.toFixed(2), e.cy.toFixed(2), String(PLATE.lunar)]));
      expect(tags(markup, 'yb-emblem__loop').map(({ d }) => d)).toEqual(plateLoops(MARKS).map((loop) => `M${loop.x1.toFixed(2)} ${loop.y1.toFixed(2)}A${PLATE.loop} ${PLATE.loop} 0 0 1 ${loop.x2.toFixed(2)} ${loop.y2.toFixed(2)}`));
    }
  });

  it('marks the year’s five eclipses and Mercury’s three retrogrades, where the page puts them, to within minutes', () => {
    expect(MARKS.eclipses.map((eclipse) => eclipse.type)).toEqual(['solar', 'lunar', 'lunar', 'solar', 'lunar']);
    expect(MARKS.loops).toHaveLength(3);
    // The page moves each station to NASA's instant; the plate cannot show the difference.
    const ingresses = refineIngressWindows((ingressesData as { windows: IngressWindowRecord[] }).windows);
    const page = generalSky({ eclipses: ECLIPSES, retrogrades: refineRetrogradeWindows(RETROGRADES), ingresses }, 'en', 2027);
    const island = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(page.retrogrades) };
    expect(MARKS.eclipses).toEqual(island.eclipses.map(({ position, type, sign }) => ({ position, type, sign })));
    island.loops.forEach((loop, index) => {
      expect(MARKS.loops[index].start).toBeCloseTo(loop.start, 3);
      expect(MARKS.loops[index].end).toBeCloseTo(loop.end, 3);
    });
  });

  it('grows a ray 1.3 for each point of pace from 5, and draws a month the link does not hold faint', () => {
    expect([0, 5, 10, 12, -1].map((pace) => rayLength(pace))).toEqual([5, 11.5, 18, 18, 5]);
    expect(rayLength(null)).toBe(6);
    expect(rayLength(null, true)).toBe(7);
    expect(platePaces([7])).toEqual([7, ...Array(11).fill(null)]);
    expect(platePaces(YEAR.paces)).toEqual(YEAR.paces);
    expect(UNSHOWN_RAY_ALPHA).toBe(0.35);
    expect([-10, 0, 5, 6.6, 10, 20].map(horizonLean)).toEqual([-8, -8, 0, expect.closeTo(2.56, 10), 8, 8]);
  });
});

describe('the cover card’s model', () => {
  it('draws the whole year: every ray at its pace, the cadence as one line, and the reader’s signs and score', () => {
    const model = yearbookCoverCardModel(YEAR, MARKS);
    expect(model).toMatchObject({
      kicker: 'The 2027 almanac',
      title: 'My 2027',
      signs: [{ label: 'Sun', slug: 'leo' }, { label: 'Moon', slug: 'scorpio' }, { label: 'Rising', slug: 'libra' }],
      scoreLabel: 'Year score',
      score: '6.6',
      outOf: 'of 10',
      tier: 'A supportive year',
      basis: 'Slow planets across 2027 · Reading confidence 70%',
      filename: 'zodiacs-2027-almanac-cover.png',
      front: 'leo',
    });
    expect(model.lean).toBeCloseTo(2.56, 10);
    expect(model.rays.every((ray) => ray.shown)).toBe(true);
    model.rays.forEach((ray, index) => expect(Math.hypot(ray.x2 - ray.x1, ray.y2 - ray.y1)).toBeCloseTo(rayLength(YEAR.paces[index]), 6));
    expect(model.eclipses).toHaveLength(5);
    expect(model.loops).toHaveLength(3);
    // The strip: pace 10 at its top, 0 at its foot, one spline through the twelve months.
    expect(model.strip.months.map((month) => month.y)).toEqual(YEAR.paces.map((pace) => COVER_STRIP.bottom - (pace / 10) * (COVER_STRIP.bottom - COVER_STRIP.top)));
    expect(model.strip.months.map((month) => month.initial).join('')).toBe('JFMAMJJASOND');
    expect(model.strip.path).toMatch(/^M[\d.]+ [\d.]+( C[\d. ]+){11}$/u);
    expect(model.strip.eclipses.map((eclipse) => eclipse.type)).toEqual(['solar', 'lunar', 'lunar', 'solar', 'lunar']);
    for (const mark of [...model.strip.eclipses.map((eclipse) => eclipse.x), ...model.strip.loops.flatMap((loop) => [loop.x1, loop.x2])]) {
      expect(mark).toBeGreaterThanOrEqual(COVER_STRIP.left);
      expect(mark).toBeLessThanOrEqual(COVER_STRIP.left + COVER_STRIP.width);
    }
  });

  it('draws the January edition: January’s ray and level alone, the other months faint with the dates everyone shares', () => {
    const model = yearbookCoverCardModel(JANUARY, MARKS);
    expect(model.rays.map((ray) => ray.shown)).toEqual([true, ...Array(11).fill(false)]);
    expect(model.signs).toEqual([{ label: 'Sun', slug: 'capricorn' }]);
    expect(model.tier).toBe('A balanced year');
    expect(model.basis).toBe('Slow planets across 2027 · Reading confidence 55%');
    const january = COVER_STRIP.bottom - 0.7 * (COVER_STRIP.bottom - COVER_STRIP.top);
    expect(model.strip.months.map((month) => month.pace)).toEqual([7, ...Array(11).fill(null)]);
    expect(model.strip.path).toBe(`M${COVER_STRIP.left + 8} ${january}L${COVER_STRIP.left + COVER_STRIP.width / 12 - 8} ${january}`);
    // The shared sky is the same for everyone, so every edition shows it.
    expect(model.strip.eclipses).toHaveLength(5);
    expect(model.strip.loops).toHaveLength(3);
  });

  it('keeps the brand’s own ring and leaves the signs out when the chart does not settle the Sun', () => {
    const model = yearbookCoverCardModel({ sun: null, moon: 'scorpio', rising: 'libra', score: 5, paces: [5], confidence: 55 }, null);
    expect(model.front).toBeNull();
    expect(model.signs).toEqual([]);
    expect(model.eclipses).toEqual([]);
    expect(model.strip.loops).toEqual([]);
  });

  it('reads only the signs, the score, the paces and the reading’s confidence: never a name, the cover line or a birth detail', () => {
    for (const cover of [YEAR, JANUARY]) {
      const model = yearbookCoverCardModel({ ...cover, ...SECRETS } as YearbookCover, MARKS);
      const text = JSON.stringify(model);
      for (const word of FORBIDDEN_WORDS) expect(text, word).not.toContain(word);
      expect(text).not.toMatch(/"(?:name|dedication|birth\w*|zone|latitude|longitude|giftCode)"/u);
      expect(text).not.toMatch(DASHES);
      expect(model.filename).toBe(YEARBOOK_COVER_FILENAME);
    }
    // The file name is the same for everyone.
    expect(YEARBOOK_COVER_FILENAME).toMatch(/^zodiacs-2027-almanac-cover\.png$/u);
  });

  it('is drawn from a module the island loads only when the reader asks for the card', () => {
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    expect(island).not.toMatch(/^import[^;]*cover-card/mu);
    expect(island).toContain("const loadCoverCard = createModuleLoader(() => import('../lib/yearbook/cover-card'));");
    for (const file of ['src/lib/yearbook/cover-card.ts', 'src/lib/yearbook/cover-layout.ts', 'src/lib/yearbook/share.ts', 'src/lib/yearbook/emblem.ts']) {
      const source = readFileSync(resolve(file), 'utf8');
      expect(source, file).not.toMatch(DASHES);
      expect(source, file).not.toMatch(/\$\d|checkout|stripe|copy-checkout|CHECKOUT_WORDS/iu);
      // Nothing that could hold a birth detail is read: no storage, profile or form.
      expect(source, file).not.toMatch(/localStorage|sessionStorage|read-store|useProfile|birth\.date/u);
    }
  });
});

/** A separate drawing surface for every allocation, including the grain and the masked wash. */
function recordingCanvas(mode: 'ink' | 'width' | 'no canvas' | 'no pattern' = 'ink') {
  const painted: { text: string; font: string; fill: unknown; x: number; y: number; align: string; tracking: string }[] = [];
  const arcs: { x: number; y: number; r: number; fill: unknown }[] = [];
  const images: { src: string; bounds: number[] }[] = [];
  const strokes: { width: number; path?: string }[] = [];
  const curves: number[][] = [];
  const paths: string[] = [];
  const pixels: Uint8ClampedArray[] = [];
  const gradients: { coords: number[]; stops: [number, string][] }[] = [];
  const operations: string[] = [];
  const surfaces: { width: number; height: number }[] = [];
  const gradient = (...coords: number[]) => {
    const stops: [number, string][] = [];
    gradients.push({ coords, stops });
    return { addColorStop: (at: number, ink: string) => stops.push([at, ink]) };
  };
  class RecordedPath {
    d: string;
    constructor(source: string | RecordedPath) {
      this.d = typeof source === 'string' ? source : source.d;
      if (typeof source === 'string') paths.push(source);
    }
    lineTo() {}
    closePath() {}
  }
  const createElement = () => {
    const state = {
      font: '', fillStyle: '' as unknown, strokeStyle: '', globalAlpha: 1, lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
      textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px', globalCompositeOperation: 'source-over',
      dx: 0, dy: 0, sx: 1, sy: 1,
    };
    const saved: (typeof state)[] = [];
    const canvas = { width: 0, height: 0, toBlob: (done: (blob: Blob) => void) => done(new Blob(['png'], { type: 'image/png' })) };
    const main = surfaces.length === 0;
    surfaces.push(canvas);
    const context = Object.assign(state, {
      canvas, createLinearGradient: gradient, createRadialGradient: gradient,
      createPattern: () => mode === 'no pattern' ? null : 'grain',
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: (image: ImageData) => pixels.push(image.data),
      save: () => saved.push({ ...state }),
      restore: () => Object.assign(state, saved.pop()),
      translate: (x: number, y: number) => { state.dx += x * state.sx; state.dy += y * state.sy; },
      scale: (x: number, y: number) => { state.sx *= x; state.sy *= y; },
      fillText: (text: string, x: number, y: number) => {
        operations.push('text');
        painted.push({ text, x: x * state.sx + state.dx, y: y * state.sy + state.dy, font: state.font, fill: state.fillStyle, align: state.textAlign, tracking: state.letterSpacing });
      },
      measureText: (text: string) => {
        const size = Number(/([\d.]+)px/u.exec(state.font)?.[1]);
        const width = text.length * size * (state.font.includes(STORY_MONO) ? 0.6 : 0.45);
        if (mode === 'width' || size !== 124) return { width };
        // Asymmetric side bearings, including a reversal for the four-character score.
        const delta = text === '10.0' ? -4 : 3;
        return { width, actualBoundingBoxLeft: width / 2 - 6 + delta, actualBoundingBoxRight: width / 2 - 6 - delta };
      },
      beginPath() {}, moveTo() {}, lineTo() {}, setLineDash() {}, ellipse() {}, fill() {},
      arc: (x: number, y: number, r: number) => arcs.push({ x: x * state.sx + state.dx, y: y * state.sy + state.dy, r: r * state.sx, fill: typeof state.fillStyle === 'string' ? state.fillStyle : 'gradient' }),
      quadraticCurveTo: (...coords: number[]) => curves.push(coords),
      fillRect: () => operations.push(state.fillStyle === 'grain' ? 'grain' : state.globalCompositeOperation),
      stroke: (path?: RecordedPath) => {
        operations.push('stroke');
        strokes.push({ width: state.lineWidth, path: path?.d });
      },
      drawImage: ({ src }: HTMLImageElement, ...bounds: number[]) => { if (src) images.push({ src, bounds }); },
    });
    return Object.assign(canvas, { getContext: () => main || mode !== 'no canvas' ? context : null });
  };
  const requests: string[] = [];
  class Image {
    private url = '';
    set src(value: string) { this.url = value; requests.push(value); }
    get src() { return this.url; }
    async decode() {}
  }
  const load = vi.fn(async (_font: string) => []);
  vi.stubGlobal('Image', Image);
  vi.stubGlobal('Path2D', RecordedPath);
  vi.stubGlobal('document', { createElement, fonts: { ready: Promise.resolve(), load } });
  return { surfaces, painted, arcs, paths, images, requests, gradients, strokes, curves, pixels, operations, load };
}

describe('drawing the cover card', () => {
  // The icon cache lives for one page. Each test starts a new page.
  beforeEach(() => { vi.resetModules(); });

  async function draw(cover: YearbookCover, mode?: Parameters<typeof recordingCanvas>[0]) {
    const recorded = recordingCanvas(mode);
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { prepareYearbookCoverCard } = await import('./cover-card');
    const card = await prepareYearbookCoverCard(cover, MARKS);
    expect(fetch).not.toHaveBeenCalled();
    return { card, ...recorded };
  }

  it('paints only the selected discs from the complete set, with every placement on one row', async () => {
    const { card, surfaces, painted, paths, images, requests, load } = await draw(YEAR);
    expect(card.filename).toBe('zodiacs-2027-almanac-cover.png');
    expect(card.blob.type).toBe('image/png');
    expect(surfaces.map(({ width, height }) => [width, height])).toEqual([[1080, 1920], [256, 256], [900, 112]]);
    expect(requests).toHaveLength(12);
    expect(new Set(requests).size).toBe(12);
    expect(images.map(({ src }) => src)).toEqual(['leo', 'scorpio', 'libra'].map((s) => `/assets/zodiac-icons/128/${s}.webp`));
    expect(load).toHaveBeenCalledWith(expect.stringContaining('500 28px "Instrument Sans"'));
    const texts = painted.map((entry) => entry.text);
    for (const text of ['The 2027 almanac', 'My 2027', 'Sun', 'Moon', 'Rising', 'Year score', '6.6', 'of 10', 'A supportive year', 'Eclipses', 'Mercury retrograde']) expect(texts).toContain(text);
    expect(painted.find(({ text }) => text === 'My 2027')).toMatchObject({ font: `400 134px ${STORY_SERIF}`, y: 434, tracking: '-3px' });
    expect(texts.join(' ')).not.toMatch(/Your 2027|zodiacs\.org|yearbook\//iu);
    expect(texts.slice(-3)).toEqual(['ZODIACS', '·', 'ORG']);
    expect(paths).toEqual([yearbookCoverCardModel(YEAR, MARKS).strip.path]);
    const long = await draw(LONG);
    expect(long.requests).toEqual([]);
    expect(long.images).toHaveLength(3);
    for (const { bounds: [x, y, width, height] } of long.images) {
      expect([y, width, height]).toEqual([COVER_LINES.signs - 32, 64, 64]);
      expect(y).toBeGreaterThan(COVER_LINES.title + 60);
      expect(x).toBeGreaterThan(60);
    }
    expect(long.painted.filter(({ text }) => text === 'Sagittarius').map(({ y }) => y)).toEqual([566, 566, 566]);
  });

  it('keeps the numeral ink centred, with equal 24px gaps, including without ink metrics', async () => {
    for (const score of [0, 2.1, 4.5, 6.6, 9.9, 10]) {
      for (const mode of ['ink', 'width'] as const) {
        const { painted } = await draw({ ...YEAR, score }, mode);
        const number = painted.find((entry) => entry.text === score.toFixed(1))!;
        const half = number.text.length * 124 * 0.45 / 2 - (mode === 'ink' ? 6 : 0);
        const shift = mode === 'width' ? 0 : score === 10 ? -4 : 3;
        expect(number).toMatchObject({ x: 540 + shift, y: 1222, tracking: '-3px', align: 'center', font: `400 124px ${STORY_SERIF}` });
        expect(painted.find((entry) => entry.text === 'Year score')).toMatchObject({ x: 540 - half - 24, align: 'right', y: 1222 });
        expect(painted.find((entry) => entry.text === 'of 10')).toMatchObject({ x: 540 + half + 24, align: 'left', y: 1222 });
        expect(painted.find((entry) => entry.y === 1306)).toMatchObject({ x: 540, font: `italic 400 80px ${STORY_SERIF}` });
      }
    }
  });

  it('draws the Sun ring last and leaves the brand ring and a lower heading without a settled Sun', async () => {
    const ringFills = (arcs: { fill: unknown }[]) => arcs.slice(-TILTED_RING_DOTS.length).map((arc) => arc.fill);
    expect(ringFills((await draw(YEAR)).arcs)).toEqual(tiltedRingDots('leo').map((dot) => dot.fill));
    const none = await draw({ ...JANUARY, sun: null });
    expect(ringFills(none.arcs)).toEqual(TILTED_RING_DOTS.map((dot) => dot.fill));
    expect(none.images).toEqual([]);
    expect(none.painted.slice(0, 2).map(({ y }) => y)).toEqual([330, 478]);
    expect(none.gradients[3].stops[0][1]).toBe('rgba(182, 212, 228, 0.3)');
  });

  it('keeps all geometry, text and grain deterministic even with private fields on the input', async () => {
    const clean = await draw(YEAR);
    const extra = await draw({ ...YEAR, ...SECRETS });
    for (const key of ['painted', 'images', 'arcs', 'paths', 'curves', 'gradients', 'strokes'] as const) expect(extra[key]).toEqual(clean[key]);
    expect(Buffer.from(clean.pixels[0]).equals(Buffer.from(extra.pixels[0]))).toBe(true);
    expect(clean.pixels[0].length).toBe(256 * 256 * 4);
    expect(clean.curves).toHaveLength(7 * 4);
    expect(clean.operations.indexOf('grain')).toBeLessThan(clean.operations.indexOf('stroke'));
    expect(clean.operations.indexOf('grain')).toBeLessThan(clean.operations.indexOf('text'));
    expect(clean.strokes.filter(({ width }) => width === 0.7 || width === 0.4)).toHaveLength(144);
    const stars = clean.arcs.filter(({ fill }) => String(fill).startsWith('rgba(255, 250, 240,'));
    expect(stars).toHaveLength(620);
    for (const { x, y, fill } of stars) {
      const alpha = Number(String(fill).split(', ').at(-1)!.slice(0, -1));
      if (x > 90 && x < 990 && ((y > 250 && y < 575) || (y > 1135 && y < 1665))) expect(alpha).toBeLessThanOrEqual(0.1);
      if (x > 290 && x < 790 && y > 1755 && y < 1840) expect(alpha).toBeLessThanOrEqual(0.1);
      if (Math.hypot(x - 540, y - 856) < 250) expect(alpha).toBeLessThanOrEqual(0.34);
    }
    const all = extra.painted.map(({ text }) => text).join(' | ');
    for (const word of FORBIDDEN) expect(all).not.toContain(word);
    expect(all).not.toMatch(DASHES);
    expect(all).not.toMatch(/\$|checkout|unlock|preview|full almanac/iu);
  });

  it('keeps linework and type when a secondary context or pattern is unavailable', async () => {
    const clean = await draw(YEAR);
    for (const mode of ['no canvas', 'no pattern'] as const) {
      const result = await draw(YEAR, mode);
      expect(result.operations).not.toContain('grain');
      expect(result.strokes).toEqual(clean.strokes);
      expect(result.painted).toEqual(clean.painted);
    }
  });

  it('fades the season wash to nothing at pace five and draws only the January level for an old link', async () => {
    for (const cover of [LONG, YEAR, JANUARY]) {
      const { gradients, operations, strokes, arcs } = await draw(cover);
      expect(strokes.filter(({ path }) => path).map(({ width }) => width)).toEqual([9, 3.5]);
      expect(arcs.filter(({ r, fill }) => r === 14 && fill === '#0B1122')).toHaveLength(cover.paces.length);
      if (cover === JANUARY) {
        expect(operations).not.toContain('destination-in');
        expect(arcs.filter(({ r, y }) => r === 7 && y === 1464)).toHaveLength(11);
      } else {
        expect(operations).toContain('destination-in');
        expect(gradients.at(-2)?.stops).toHaveLength(12);
        expect(gradients.at(-1)).toEqual({
          coords: [0, 1408, 0, 1520],
          stops: [[0, 'rgba(255, 248, 239, 0.28)'], [0.5, 'rgba(255, 248, 239, 0)'], [1, 'rgba(255, 248, 239, 0.28)']],
        });
      }
    }
  });

  it('keeps the basis and single confidence line below the months and inside the story safe area', async () => {
    for (const cover of [YEAR, JANUARY, LONG, { ...JANUARY, sun: null }]) {
      const { painted } = await draw(cover);
      const labels = painted.filter(({ text }) => text.includes('Reading confidence'));
      expect(labels).toHaveLength(1);
      expect(labels[0]).toMatchObject({ text: yearbookCoverBasis(cover.confidence), y: 1646, font: `400 26px ${STORY_MONO}`, fill: '#AEBAD2' });
      const initials = painted.filter(({ text }) => /^[JFMASOND]$/u.test(text));
      expect(initials.map(({ text }) => text).join('')).toBe('JFMAMJJASOND');
      expect(initials.every(({ font, y }) => y === 1592 && font.startsWith('500 28px "Instrument Sans"'))).toBe(true);
      expect(labels[0].y - COVER_LINES.tier).toBe(340);
      expect(labels[0].y).toBeLessThanOrEqual(STORY_SAFE.bottom);
      expect(painted[0].y - 38 * 0.75).toBeGreaterThanOrEqual(STORY_SAFE.top);
      expect(COVER_LINES.lockup).toBe(1796);
      expect(painted.at(-1)!.y).toBeCloseTo(COVER_LINES.lockup + 41 * 10 / 11 * 0.65 / 2);
      expect(COVER_LINES.lockup - labels[0].y).toBeGreaterThanOrEqual(140);
      expect(COVER_LINES.lockup + 32).toBeLessThanOrEqual(STORY_H - 90);
    }
  });
});

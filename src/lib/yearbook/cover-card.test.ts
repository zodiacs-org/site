import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { afterEach, describe, expect, it, vi } from 'vitest';
import eclipsesData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import ingressesData from '../../data/ingresses.json';
import AlmanacEmblemPrint, { horizonLean as coverLean } from '../../components/yearbook/AlmanacEmblemPrint';
import { refineIngressWindows, refineRetrogradeWindows } from '../nasa-instants';
import { generalSky, type IngressWindowRecord, type SkyRetrograde } from '../year-sky/general';
import type { EclipseRecord } from '../upcoming';
import { TILTED_RING_DOTS, tiltedRingDots } from '../brand-lockup.mjs';
import { STORY_INK_2, STORY_LOCKUP, STORY_MONO, STORY_SAFE } from '../story-card';
import { eclipseMarks, retrogradeLoops } from './sky-marks';
import { PLATE, horizonLean, plateEclipses, plateLoops, platePaces, plateRays, plateSkyMarks, rayLength } from './emblem';
import { COVER_LINES, COVER_STRIP, UNSHOWN_RAY_ALPHA, YEARBOOK_COVER_FILENAME, prepareYearbookCoverCard, yearbookCoverCardModel } from './cover-card';
import { yearbookCoverBasis, type YearbookCover } from './share';

const ECLIPSES = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
const RETROGRADES = skyData.retrogrades as SkyRetrograde[];
/** The 2027 sky everyone shares, as the cover card's preview image reads it from the committed tables. */
const MARKS = plateSkyMarks(ECLIPSES, RETROGRADES);
const YEAR: YearbookCover = { sun: 'leo', moon: 'scorpio', rising: 'libra', score: 6.6, paces: [7, 8, 6, 5, 6, 7, 8, 9, 7, 3, 6, 7], confidence: 70 };
const JANUARY: YearbookCover = { sun: 'capricorn', moon: null, rising: null, score: 4.2, paces: [7], confidence: 55 };
/** The longest signs line, which takes two lines on the card. */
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
      title: 'Your 2027',
      signs: ['Sun in Leo', 'Moon in Scorpio', 'Libra rising'],
      scoreLabel: 'Year score',
      score: '6.6',
      outOf: 'of 10',
      tier: 'A supportive year',
      basis: 'Slow planets across 2027 · Reading confidence 70%',
      address: 'zodiacs.org/2027-yearbook/',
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
    expect(model.signs).toEqual(['Sun in Capricorn']);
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
    for (const file of ['src/lib/yearbook/cover-card.ts', 'src/lib/yearbook/share.ts', 'src/lib/yearbook/emblem.ts']) {
      const source = readFileSync(resolve(file), 'utf8');
      expect(source, file).not.toMatch(DASHES);
      expect(source, file).not.toMatch(/\$\d|checkout|stripe|copy-checkout|CHECKOUT_WORDS/iu);
      // Nothing that could hold a birth detail is read: no storage, profile or form.
      expect(source, file).not.toMatch(/localStorage|sessionStorage|read-store|useProfile|birth\.date/u);
    }
  });
});

/** A 2D context that records what is painted, and a canvas that hands it out. */
function recordingCanvas() {
  const painted: { text: string; font: string; fill: unknown; y: number }[] = [];
  const arcs: { fill: unknown; r: number }[] = [];
  const paths: string[] = [];
  const state: Record<string, unknown> = {
    font: '', fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
    textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px',
  };
  // The vertical offset of translate() calls, so a painted line's y is where it lands on the card.
  let dy = 0;
  const saved: number[] = [];
  const context = new Proxy(state, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key === 'fillText') return (text: string, _x: number, y: number) => painted.push({ text, font: String(target.font), fill: target.fillStyle, y: y + dy });
      if (key === 'save') return () => { saved.push(dy); };
      if (key === 'restore') return () => { dy = saved.pop() ?? 0; };
      if (key === 'translate') return (_x: number, y: number) => { dy += y; };
      // Every face measures as a monospace one would: 0.6 of the size a letter.
      if (key === 'measureText') return (text: string) => ({ width: [...text].length * Number(/(\d+)px/u.exec(String(target.font))?.[1] ?? 10) * 0.6 });
      if (key === 'arc') return (_x: number, _y: number, r: number) => arcs.push({ fill: target.fillStyle, r });
      return () => undefined;
    },
    set(target, key: string, value) {
      target[key] = value;
      return true;
    },
  });
  const canvas = { width: 0, height: 0, getContext: () => context, toBlob: (done: (blob: Blob) => void) => done(new Blob(['png'], { type: 'image/png' })) };
  class RecordedPath {
    constructor(d: string) { paths.push(d); }
  }
  return { canvas, painted, arcs, paths, RecordedPath };
}

describe('drawing the cover card', () => {
  async function draw(cover: YearbookCover) {
    const recorded = recordingCanvas();
    const fetch = vi.fn(() => { throw new Error('The cover card fetches nothing.'); });
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('Path2D', recorded.RecordedPath);
    vi.stubGlobal('document', { createElement: () => recorded.canvas, fonts: { ready: Promise.resolve(), load: async () => [] } });
    const card = await prepareYearbookCoverCard(cover, MARKS);
    expect(fetch).not.toHaveBeenCalled();
    return { card, ...recorded };
  }

  it('paints the reader’s cover at 1080 × 1920: the kicker, the title, the signs in mono, the score, its tier and the address', async () => {
    const { card, canvas, painted, paths } = await draw(YEAR);
    expect(card.filename).toBe('zodiacs-2027-almanac-cover.png');
    expect(card.blob.type).toBe('image/png');
    expect([canvas.width, canvas.height]).toEqual([1080, 1920]);
    const texts = painted.map((entry) => entry.text);
    for (const text of ['The 2027 almanac', 'Your 2027', 'Year score', '6.6', 'of 10', 'A supportive year', 'zodiacs.org/2027-yearbook/']) expect(texts, text).toContain(text);
    // The signs line in mono, broken only between its parts.
    const signs = painted.filter((entry) => entry.font.includes(STORY_MONO) && entry.text.includes(' in '));
    expect(signs.map((entry) => entry.text).join(' · ')).toBe('Sun in Leo · Moon in Scorpio · Libra rising');
    expect(texts.filter((text) => /^[JFMASOND]$/u.test(text)).join('')).toBe('JFMAMJJASOND');
    // The lockup's capitals, and one line through the twelve months.
    expect(texts.join(' ')).toMatch(/ZODIACS[\s\S]*ORG/u);
    expect(paths).toHaveLength(1);
    expect(paths[0]).toBe(yearbookCoverCardModel(YEAR, MARKS).strip.path);
  });

  it('turns the lockup’s ring to the reader’s Sun sign, and keeps the brand’s own without one', async () => {
    const ringFills = (arcs: { fill: unknown }[]) => arcs.slice(-TILTED_RING_DOTS.length).map((arc) => arc.fill);
    expect(ringFills((await draw(YEAR)).arcs)).toEqual(tiltedRingDots('leo').map((dot) => dot.fill));
    expect(ringFills((await draw({ ...JANUARY, sun: null })).arcs)).toEqual(TILTED_RING_DOTS.map((dot) => dot.fill));
  });

  it('paints no name, cover line or birth detail, whatever reaches it', async () => {
    for (const cover of [YEAR, JANUARY]) {
      const { painted } = await draw({ ...cover, ...SECRETS } as YearbookCover);
      const all = painted.map((entry) => entry.text).join(' | ');
      for (const word of FORBIDDEN) expect(all, word).not.toContain(word);
      expect(all).not.toMatch(DASHES);
      expect(all).not.toMatch(/\$|checkout|unlock|preview|full almanac/iu);
    }
  });

  it('breaks a long signs line between its parts, never inside one', async () => {
    const { painted } = await draw(LONG);
    const lines = painted.filter((entry) => entry.font.includes(STORY_MONO) && entry.text.includes('Sagittarius')).map((entry) => entry.text);
    expect(lines).toEqual(['Sun in Sagittarius · Moon in Sagittarius', 'Sagittarius rising']);
  });

  it('prints the reading’s confidence once, in the basis at the foot under the cadence, apart from the score and the tier, on one signs line or two', async () => {
    const at = (painted: { text: string; y: number }[], text: string) => {
      const found = painted.filter((entry) => entry.text === text);
      expect(found, text).toHaveLength(1);
      return found[0].y;
    };
    const feet: number[][] = [];
    for (const cover of [YEAR, JANUARY, LONG]) {
      const { painted } = await draw(cover);
      const model = yearbookCoverCardModel(cover, MARKS);
      const basis = yearbookCoverBasis(cover.confidence);
      expect(model.basis).toBe(basis);
      expect(basis).toBe(`Slow planets across 2027 · Reading confidence ${cover.confidence}%`);
      // Once, in the basis, in the strip's mono and muted ink: never beside the score or the tier.
      const labels = painted.filter((entry) => entry.text.includes('Reading confidence'));
      expect(labels.map((entry) => entry.text)).toEqual([basis]);
      expect(labels[0].font).toBe(`400 22px ${STORY_MONO}`);
      expect(labels[0].fill).toBe(STORY_INK_2);
      const score = at(painted, model.score);
      const tier = at(painted, model.tier);
      const initials = [...new Set(painted.filter((entry) => /^[JFMASOND]$/u.test(entry.text)).map((entry) => entry.y))];
      expect(initials).toHaveLength(1);
      const line = at(painted, basis);
      const address = at(painted, model.address);
      // From the top: the score, the tier, the strip and its initials, the basis, the address and the lockup, each clear of the next.
      expect(tier - score).toBeGreaterThanOrEqual(60);
      expect(initials[0] - tier).toBeGreaterThanOrEqual(200);
      expect(line - initials[0]).toBeGreaterThanOrEqual(40);
      expect(address - line).toBeGreaterThanOrEqual(60);
      expect(STORY_LOCKUP.centerY - address).toBeGreaterThanOrEqual(40);
      // A second signs line makes its room above the signs: the kicker stays in the safe area, and nothing under the signs moves.
      expect(at(painted, model.kicker) - 44 * 0.75).toBeGreaterThanOrEqual(STORY_SAFE.top);
      expect(address).toBeLessThanOrEqual(STORY_SAFE.bottom);
      feet.push([score, tier, initials[0], line, address]);
    }
    expect(feet[0]).toEqual([COVER_LINES.score, COVER_LINES.tier, COVER_LINES.initials, COVER_LINES.basis, COVER_LINES.address]);
    expect(feet[2]).toEqual(feet[0]);
  });
});

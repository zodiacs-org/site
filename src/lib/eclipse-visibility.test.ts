import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MAP_H, MAP_W, STORY_MARK_TOP, SWEEP_STEPS, captionWhere, cellRunsPath, centralPathData, continents, eclipseVisibility,
  faintFlags, landDotsPath, layerShapes, namesRegion, regionPhrase, seenByNoOne, storyTimes, sweepFlags, visibleFlags,
  type RegionWords,
} from './eclipse-visibility';
import { isInvisiblePenumbral } from './nasa-lunar-eclipses';
import land from '../data/astrocartography-land.json';
import eclipseData from '../data/eclipses.json';

const WORDS: RegionWords = {
  all: 'all of', most: 'most of', parts: 'parts of', and: 'and',
  continents: Object.fromEntries(continents.map((c) => [c, c])) as RegionWords['continents'],
};
const byId = (id: string) => eclipseVisibility.find((e) => e.id === id)!;
// The page's table words for a penumbral eclipse no one will see (src/pages/eclipses/index.astro).
const INVISIBLE = 'penumbral, so slight that no eye or camera will see it';
const LABELS = { visibleFrom: 'Visible from', invisible: INVISIBLE, words: WORDS };

/** The land cells a clip path made of whole-cell bands holds, by testing each cell's centre. */
function cellsInside(d: string): boolean[] {
  const bands = [...d.matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+z/g)].map((m) => m.slice(1).map(Number));
  const step = (land.cellDegrees / 360) * MAP_W;
  return (land.cells as [number, number][]).map(([row, col]) => {
    const x = col * step + step / 2;
    const y = MAP_H - (row * step + step / 2);
    return bands.some(([bx, by, w, h]) => x > bx && x < bx + w && y > by && y < by + h);
  });
}

describe('eclipse visibility map', () => {
  it('has one entry per eclipse the page lists, each with the anchor its table row carries', () => {
    expect(eclipseVisibility.map((e) => e.id)).toEqual(
      eclipseData.eclipses.map((e) => `eclipse-${e.peak.slice(0, 10)}-${e.type}`),
    );
  });

  it('draws one dot per land cell, inside the map', () => {
    const d = landDotsPath();
    expect(d.match(/h0/g)).toHaveLength(land.cells.length);
    let x = 0, y = 0;
    for (const m of d.matchAll(/([Mm])(-?[\d.]+) (-?[\d.]+)h0/g)) {
      x = m[1] === 'M' ? Number(m[2]) : x + Number(m[2]);
      y = m[1] === 'M' ? Number(m[3]) : y + Number(m[3]);
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(MAP_W);
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(MAP_H);
    }
  });

  it('clips exactly the visible dots, and the sweep steps split them without overlap', () => {
    for (const e of eclipseVisibility) {
      const flags = visibleFlags(e);
      expect(cellsInside(cellRunsPath(flags)), e.id).toEqual(flags);
      const steps = sweepFlags(e);
      expect(steps).toHaveLength(SWEEP_STEPS);
      flags.forEach((on, i) => expect(steps.filter((s) => s[i]).length, `${e.id} cell ${i}`).toBe(on ? 1 : 0));
    }
  });

  it('draws a central path only for total and annular solar eclipses, inside the map', () => {
    for (const e of eclipseVisibility) {
      const paths = centralPathData(e);
      expect(paths.length > 0, e.id).toBe(e.type === 'solar' && e.kind !== 'partial');
      for (const d of paths) {
        for (const m of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
          expect(Number(m[1])).toBeGreaterThanOrEqual(0); expect(Number(m[1])).toBeLessThanOrEqual(MAP_W);
          expect(Number(m[2])).toBeGreaterThanOrEqual(0); expect(Number(m[2])).toBeLessThanOrEqual(MAP_H);
        }
      }
    }
  });

  it('names the continents from the counts that pass the floor, never more than the data holds', () => {
    expect(regionPhrase(byId('eclipse-2026-08-12-solar'), WORDS)).toBe('most of Europe, parts of Africa and North America');
    expect(regionPhrase(byId('eclipse-2026-03-03-lunar'), WORDS)).toBe('all of Oceania, most of North America and Asia, parts of South America');
    // Only the two small partial eclipses at the tip of South America cover a tenth of the Sun nowhere on land.
    const fallback = eclipseVisibility.filter((e) => !e.regions.some(([name, , total, named]) => namesRegion([name, named, total])));
    expect(fallback.map((e) => e.id)).toEqual(['eclipse-2029-07-11-solar', 'eclipse-2029-12-05-solar']);
    for (const e of eclipseVisibility) {
      const phrase = regionPhrase(e, WORDS);
      expect(phrase.length, e.id).toBeGreaterThan(0);
      const onFloor = !fallback.includes(e);
      for (const [name, visible, total, named] of e.regions) {
        expect(named, `${e.id} ${name}`).toBeLessThanOrEqual(visible);
        if (visible === 0) expect(phrase, e.id).not.toContain(name);
        const count = onFloor ? named : visible;
        // Every continent that passes is named, and no other.
        expect(phrase.includes(name), `${e.id} ${name}`).toBe(namesRegion([name, count, total]));
        const all = phrase.startsWith('all of ') ? phrase.split(/, (?:most|parts) of /)[0] : '';
        expect(all.includes(name), `${e.id} ${name}`).toBe(count === total && total > 0);
      }
    }
  });

  it('counts a solar cell for the sentence only where a tenth of the Sun is covered', () => {
    // 12 June 2029: NASA gives the Arctic, Scandinavia, Alaska, northern Asia and northern Canada. Most of Europe
    // sees a bite of one or two per cent at most (Moscow, Kyiv), so Europe is "parts of", not "most of".
    const jun2029 = byId('eclipse-2029-06-12-solar');
    const europe = jun2029.regions.find(([name]) => name === 'Europe')!;
    expect(europe[1] * 2).toBeGreaterThanOrEqual(europe[2]);
    expect(europe[3] * 2).toBeLessThan(europe[2]);
    expect(regionPhrase(jun2029, WORDS)).toBe('parts of Europe and North America');
    // 17 February 2026: the Moon covers under 4 per cent of the Sun at the tip of South America.
    expect(regionPhrase(byId('eclipse-2026-02-17-solar'), WORDS)).toBe('parts of Africa');
  });

  it("counts a penumbral eclipse for the sentence only where the Moon is up at maximum", () => {
    // 17 August 2027: NASA's decade table gives the Pacific and the Americas. West Africa sees only the opening of
    // the penumbral phase, with the Moon set by maximum, so Africa is not named; its cells are drawn dimmer.
    const aug2027 = byId('eclipse-2027-08-17-lunar');
    const africa = aug2027.regions.find(([name]) => name === 'Africa')!;
    expect(africa[1]).toBeGreaterThan(0);
    expect(namesRegion([africa[0], africa[3], africa[2]])).toBe(false);
    expect(regionPhrase(aug2027, WORDS)).not.toContain('Africa');
    expect(regionPhrase(aug2027, WORDS)).toBe('all of North America and South America, parts of Oceania');
    // 20 February 2027 and 9 December 2030: NASA gives the Americas, Europe, Africa and Asia; all four are named.
    expect(regionPhrase(byId('eclipse-2027-02-20-lunar'), WORDS))
      .toBe('all of Europe and Africa, most of South America and Asia, parts of North America');
    expect(regionPhrase(byId('eclipse-2030-12-09-lunar'), WORDS))
      .toBe('all of Europe and Africa, most of Asia and South America, parts of North America');
  });

  it("counts a partial or total lunar cell for the sentence only where the Moon is up for a quarter of the phase", () => {
    // 3 March 2026: every North American cell sees the Moon at some sample, not every one for a quarter of it.
    const mar2026 = byId('eclipse-2026-03-03-lunar');
    const na = mar2026.regions.find(([name]) => name === 'North America')!;
    expect(na[1]).toBe(na[2]);
    expect(na[3]).toBeLessThan(na[2]);
    expect(regionPhrase(mar2026, WORDS)).not.toContain('all of North America');
  });

  it('draws the faint dots as a subset of the lit ones, and exactly those the floor leaves out', () => {
    for (const e of eclipseVisibility) {
      const visible = visibleFlags(e);
      const faint = faintFlags(e);
      faint.forEach((on, i) => { if (on) expect(visible[i], `${e.id} cell ${i}`).toBe(true); });
      const lit = visible.filter(Boolean).length - faint.filter(Boolean).length;
      expect(lit, e.id).toBeGreaterThanOrEqual(e.regions.reduce((n, r) => n + r[3], 0));
      const veil = layerShapes(e, false).veil;
      if (veil !== null) expect(cellsInside(veil), e.id).toEqual(seenByNoOne(e) ? [] : faint);
    }
  });

  it('lights nothing and says no "Visible from" for any eclipse the table calls invisible', () => {
    const tableInvisible = new Set(
      eclipseData.eclipses.filter((e) => e.type === 'lunar' && isInvisiblePenumbral(e.peak, e.kind)).map((e) => `eclipse-${e.peak.slice(0, 10)}-${e.type}`),
    );
    expect([...tableInvisible]).toEqual(['eclipse-2027-07-18-lunar']);
    const source = readFileSync(new URL('../pages/eclipses/index.astro', import.meta.url), 'utf8');
    expect(source).toContain(`const INVISIBLE_PENUMBRAL_DETAIL = '${INVISIBLE}';`);
    expect(source).toMatch(/isInvisiblePenumbral\(e\.peak, e\.kind\)\s*\? INVISIBLE_PENUMBRAL_DETAIL/);
    expect(source).toContain('invisible: INVISIBLE_PENUMBRAL_DETAIL,');
    for (const e of eclipseVisibility) {
      const invisible = tableInvisible.has(e.id);
      expect(seenByNoOne(e), e.id).toBe(invisible);
      const where = captionWhere(e, LABELS);
      for (const story of [false, true]) {
        const shapes = layerShapes(e, story);
        expect(shapes.lit, e.id).toBe(!invisible);
        if (invisible) {
          expect(shapes, e.id).toEqual({ lit: false, clip: null, steps: null, veil: null, paths: [], point: null });
        } else {
          expect(story ? shapes.steps : shapes.clip, e.id).not.toBeNull();
        }
      }
      if (invisible) {
        expect(where, e.id).toBe('Penumbral, so slight that no eye or camera will see it.');
        expect(where).not.toMatch(/visible/i);
      } else {
        expect(where, e.id).toBe(`Visible from ${regionPhrase(e, WORDS)}.`);
      }
    }
    // The component draws only what layerShapes gives, and the key only for a lit eclipse.
    const map = readFileSync(new URL('../components/sky/EclipseVisibilityMap.astro', import.meta.url), 'utf8');
    expect(map).toContain('layerShapes(data, isDefault)');
    expect(map).toContain('{item.lit && (');
    // The dimmer dots' key entry appears only where the map draws a veil.
    expect(map).toContain('faintLabel: veil !== null ? labels.faint : null');
    expect(map).toContain('{item.faintLabel && (');
    expect(map).not.toMatch(/centralPathData|sweepFlags|visibleFlags|regionPhrase/);
  });

  it('names a continent only for a handful of cells and a share of its land, never for a stray cell', () => {
    // The annular eclipse of 6 February 2027 reaches one Oceania cell (Pitcairn, at sunrise) and four in Europe.
    const feb2027 = byId('eclipse-2027-02-06-solar');
    expect(feb2027.regions.find(([name]) => name === 'Oceania')?.[1]).toBe(1);
    expect(feb2027.regions.find(([name]) => name === 'Europe')?.[1]).toBe(4);
    expect(regionPhrase(feb2027, WORDS)).toBe('most of South America, parts of Africa');
    // Europe (Iceland and Spain) stays named for the total eclipse of 12 August 2026; two Asia cells do not.
    expect(regionPhrase(byId('eclipse-2026-08-12-solar'), WORDS)).toContain('most of Europe');
    // Five cells and one per cent: the tip of South America on 5 December 2029, not five in Africa (0.9%).
    expect(regionPhrase(byId('eclipse-2029-12-05-solar'), WORDS)).toBe('parts of South America');
    expect(namesRegion(['Asia', 4, 10])).toBe(false);
    expect(namesRegion(['Asia', 5, 500])).toBe(true);
    expect(namesRegion(['Asia', 5, 501])).toBe(false);
    // When no continent passes, the one with the largest share is named, so the sentence is never empty.
    const stray = { ...feb2027, regions: [['Europe', 2, 356, 0], ['Oceania', 1, 91, 0], ['Asia', 0, 863, 0]] as [string, number, number, number][] };
    expect(regionPhrase(stray, WORDS)).toBe('parts of Oceania');
    // When no continent passes on the floor's counts, the rule runs on every cell that sees the eclipse.
    const shallow = { ...feb2027, regions: [['Europe', 9, 356, 2], ['Oceania', 1, 91, 1], ['Asia', 0, 863, 0]] as [string, number, number, number][] };
    expect(regionPhrase(shallow, WORDS)).toBe('parts of Europe');
  });

  it('plays the single pass inside the runtime, every delay from the data, ending by 2.2 s', () => {
    for (const e of eclipseVisibility) {
      const t = storyTimes(e);
      expect(t.steps).toHaveLength(SWEEP_STEPS);
      for (let k = 1; k < t.steps.length; k += 1) expect(t.steps[k]).toBeGreaterThan(t.steps[k - 1]);
      const ends = [t.steps[SWEEP_STEPS - 1] + 500];
      if (t.path) { expect(t.path.t).toBeGreaterThanOrEqual(0); ends.push(t.path.t + t.path.d); }
      if (t.mark !== null) ends.push(t.mark + 400);
      // 2.2 s, as the component's header says: the greatest-eclipse ring at 1.8 s and its 400 ms fade; the 2.5 s
      // every story ends by (docs/MOTION.md) leaves room.
      expect(Math.max(...ends), e.id).toBeLessThanOrEqual(2200);
      expect(t.path !== null, e.id).toBe(e.type === 'solar' && e.kind !== 'partial');
    }
  });

  it('puts the story mark on the southernmost row of land dots, below the middle', () => {
    const southRow = Math.min(...(land.cells as [number, number][]).map(([row]) => row));
    const step = (land.cellDegrees / 360) * MAP_W;
    expect(STORY_MARK_TOP).toBeCloseTo(((MAP_H - (southRow * step + step / 2)) / MAP_H) * 100, 1);
    expect(STORY_MARK_TOP).toBeGreaterThan(75);
    const source = readFileSync(new URL('../components/sky/EclipseVisibilityMap.astro', import.meta.url), 'utf8');
    expect(source).toContain('.ev-go { position: absolute; left: 0; top: ${STORY_MARK_TOP}%;');
  });

  it('keeps the story CSS to opacity and stroke-dashoffset, under the entrance switch', () => {
    const source = readFileSync(new URL('../components/sky/EclipseVisibilityMap.astro', import.meta.url), 'utf8');
    const start = source.indexOf('@media screen and (prefers-reduced-motion: no-preference)');
    const motion = source.slice(start, source.indexOf('`;', start));
    for (const line of motion.split('\n').filter((l) => l.includes('{') && l.includes('}'))) {
      expect(line).toMatch(/^\s*html\[data-entrance='on'\] \.ev-go/);
      for (const prop of line.slice(line.indexOf('{') + 1, line.lastIndexOf('}')).split(';').map((p) => p.split(':')[0].trim()).filter(Boolean)) {
        expect(['opacity', 'stroke-dasharray', 'stroke-dashoffset', 'transition']).toContain(prop);
      }
      if (line.includes('transition')) expect(line).toContain(':not(.is-done)');
    }
  });
});

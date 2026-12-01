import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sky from '../data/sky.json';
import nasa from '../data/nasa-event-instants.json';
import { bodyLongitude } from './engine/full';
import { formatLongitude } from './signs';
import { formatShortDate } from './i18n/dates';
import {
  LINE_MS, NARROW, RETROGRADE_LOOP, WIDE, farthestNorth, loopLabelIsClear, loopPlot, retrogradeDays, selfCrossings, spanDates, turningPoints,
  type LoopWords,
} from './retrograde-loop';

const DAY = 86_400_000;
const view = RETROGRADE_LOOP;
const raw = sky.retrogrades as { planet: string; from: string; to: string | null; preShadowStart: string | null; postShadowEnd: string | null }[];
const row = raw.find((r) => r.planet === view.planet && Date.parse(r.from) === view.rx)!;
const day = (t: number) => new Date(t).toISOString().slice(0, 10);

const words: LoopWords = {
  stationRx: 'Stations retrograde',
  stationDirect: 'Stations direct',
  rxDate: formatShortDate('en', new Date(view.rx)),
  rxDegree: formatLongitude(bodyLongitude('Mars', new Date(view.rx))),
  directDate: formatShortDate('en', new Date(view.direct)),
  directDegree: formatLongitude(bodyLongitude('Mars', new Date(view.direct))),
  ...spanDates(view),
};

describe('the retrograde loop data', () => {
  it('is sky.json’s Mars retrograde of 2027, drawn over its shadow', () => {
    expect(view.planet).toBe('Mars');
    expect(row).toBeDefined();
    expect(view.direct).toBe(Date.parse(row.to!));
    expect(view.from).toBe(Date.parse(row.preShadowStart!));
    expect(view.to).toBe(Date.parse(row.postShadowEnd!));
    expect(view.samples[0].t).toBe(view.from);
    expect(view.samples.at(-1)!.t).toBe(view.to);
  });

  it('is sampled at least daily, in order, with no jumps', () => {
    for (let i = 1; i < view.samples.length; i += 1) {
      const dt = view.samples[i].t - view.samples[i - 1].t;
      expect(dt).toBeGreaterThan(0);
      expect(dt).toBeLessThanOrEqual(DAY);
      expect(Math.abs(view.samples[i].lon - view.samples[i - 1].lon)).toBeLessThan(1);
      expect(Math.abs(view.samples[i].lat - view.samples[i - 1].lat)).toBeLessThan(0.1);
    }
  });

  it('turns exactly at the published stations, on the days the hub prints', () => {
    const turns = turningPoints(view.samples);
    expect(turns.map((s) => s.t)).toEqual([view.rx, view.direct]);
    expect(turns.map((s) => day(s.t))).toEqual(['2027-01-10', '2027-04-01']);
    // The hub's table prints sky.json's instants as short UTC dates.
    expect(formatShortDate('en', new Date(row.from))).toBe('Jan 10, 2027');
    expect(formatShortDate('en', new Date(row.to!))).toBe('Apr 1, 2027');
    // The first is the highest longitude on the path between the shadow's ends, the second the lowest.
    const inner = view.samples.filter((s) => s.t > view.from && s.t < view.to);
    expect(Math.max(...inner.map((s) => s.lon))).toBe(turns[0].lon);
    expect(Math.min(...inner.map((s) => s.lon))).toBe(turns[1].lon);
  });

  it('turns inside the station days on the plain midnight samples too', () => {
    const midnights = view.samples.filter((s) => s.t % DAY === 0);
    const turns = turningPoints(midnights);
    expect(turns).toHaveLength(2);
    // A midnight extremum is the station day's own midnight or the next one.
    turns.forEach((s, i) => {
      const station = [view.rx, view.direct][i];
      const startOfDay = Math.floor(station / DAY) * DAY;
      expect([startOfDay, startOfDay + DAY]).toContain(s.t);
    });
  });

  it('agrees with NASA’s station instants to the day', () => {
    for (const [type, t] of [['retrograde', view.rx], ['direct', view.direct]] as const) {
      const station = nasa.stations.find((s) => s.body === 'Mars' && s.type === type && Math.abs(Date.parse(s.nasa) - t) < 2 * DAY)!;
      expect(station, type).toBeDefined();
      expect(day(Date.parse(station.nasa))).toBe(day(t));
    }
  });

  it('prints the table’s station degrees', () => {
    expect(formatLongitude(view.samples.find((s) => s.t === view.rx)!.lon)).toBe(words.rxDegree);
    expect(formatLongitude(view.samples.find((s) => s.t === view.direct)!.lon)).toBe(words.directDegree);
    expect(words.rxDegree).toBe('10°25′ Virgo');
    expect(words.directDegree).toBe('20°55′ Leo');
  });

  it('is a loop: it crosses itself once, and is farthest north while retrograde', () => {
    const crossings = selfCrossings(view.samples);
    expect(crossings).toHaveLength(1);
    const [a, b] = crossings[0];
    expect(a).toBeLessThan(view.rx);
    expect(b).toBeGreaterThan(view.direct);
    const north = farthestNorth(view);
    expect(north.t).toBeGreaterThan(view.rx);
    expect(north.t).toBeLessThan(view.direct);
    expect(north.lat.toFixed(1)).toBe('4.5');
    expect(retrogradeDays(view)).toBe(81);
    expect(spanDates(view)).toEqual({ fromDate: 'Nov 5, 2026', toDate: 'Jun 8, 2027' });
  });

  it('is the page’s source, and its generator checks for drift in CI', () => {
    const page = readFileSync(new URL('../pages/retrogrades/index.astro', import.meta.url), 'utf8');
    expect(page).toContain('<RetrogradeLoopPlate');
    expect(page).toContain('RETROGRADE_LOOP');
    const ci = readFileSync(new URL('../../.github/workflows/site-check.yml', import.meta.url), 'utf8');
    expect(ci).toContain('node scripts/build-retrograde-loop.mjs --check');
  });
});

describe('loopPlot', () => {
  for (const layout of [WIDE, NARROW]) {
    it(`keeps every piece inside the figure, at one speed in time (${layout.w} wide)`, () => {
      const plot = loopPlot(view, layout, words);
      for (const c of plot.chunks) {
        for (const p of c.points) {
          expect(p.x).toBeGreaterThanOrEqual(layout.x0);
          expect(p.x).toBeLessThanOrEqual(layout.x1);
          expect(p.y).toBeGreaterThanOrEqual(plot.plotTop);
          expect(p.y).toBeLessThanOrEqual(plot.plotBottom);
        }
        expect(c.to - c.from).toBeLessThanOrEqual(3 * DAY);
        expect(Math.abs(c.delay - ((c.from - view.from) / (view.to - view.from)) * LINE_MS)).toBeLessThanOrEqual(0.5);
        // Retrograde strokes run right to left, direct strokes left to right.
        for (let i = 1; i < c.points.length; i += 1) {
          if (c.retro) expect(c.points[i].x).toBeLessThanOrEqual(c.points[i - 1].x);
          else expect(c.points[i].x).toBeGreaterThanOrEqual(c.points[i - 1].x);
        }
      }
      // One continuous line, from the shadow's start to its end, bright exactly station to station.
      for (let i = 1; i < plot.chunks.length; i += 1) {
        expect(plot.chunks[i].from).toBe(plot.chunks[i - 1].to);
        expect(plot.chunks[i].points[0]).toEqual(plot.chunks[i - 1].points.at(-1));
      }
      expect(plot.chunks[0].from).toBe(view.from);
      expect(plot.chunks.at(-1)!.to).toBe(view.to);
      const retro = plot.chunks.filter((c) => c.retro);
      expect(retro[0].from).toBe(view.rx);
      expect(retro.at(-1)!.to).toBe(view.direct);
      // The story ends by 2.5 s: the line, then the closing beat's guides (120 ms after, 400 ms long).
      expect(plot.chunks.at(-1)!.delay + plot.chunks.at(-1)!.dur).toBeLessThanOrEqual(LINE_MS + 1);
      expect(LINE_MS + 120 + 400).toBeLessThanOrEqual(2500);
      // Each station arrives when the line reaches it.
      for (const s of plot.stations) {
        const reach = plot.chunks.find((c) => c.to === s.t)!;
        expect(s.delay).toBe(reach.delay + reach.dur);
      }
      // Labels inside the figure, clear of the line and of each other.
      for (const item of [...plot.stations, ...plot.ends]) {
        const b = item.label.box;
        expect(loopLabelIsClear(plot, b), `${layout.w} ${item.kind}`).toBe(true);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(layout.w);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.y + b.h).toBeLessThanOrEqual(plot.plotBottom);
      }
      expect(plot.stations.map((s) => s.label.lines.map((l) => l.text))).toEqual([
        ['Stations retrograde', 'Jan 10, 2027', '10°25′ Virgo'],
        ['Stations direct', 'Apr 1, 2027', '20°55′ Leo'],
      ]);
      expect(plot.signs.map((s) => s.slug)).toEqual(['leo', 'virgo']);
      expect(plot.h).toBeGreaterThan(plot.axisY);
    });
  }

  it('renders every label at 10px or more where each drawing shows', () => {
    // The figure's width at a viewport: the narrow container (40px of gutter) less the plate's padding, which is
    // 16px a side up to 600px (with the plate 4px wider each side) and 4vw (at least 24px) above it.
    const figure = (vw: number) => (vw <= 600 ? vw - 40 + 8 - 32 : vw - 40 - 2 * Math.max(24, vw * 0.04));
    const smallest = (L: typeof WIDE) => Math.min(L.font, L.axisFont);
    expect(smallest(NARROW) * (figure(360) / NARROW.w)).toBeGreaterThanOrEqual(10);
    expect(smallest(WIDE) * (figure(641) / WIDE.w)).toBeGreaterThanOrEqual(10);
    const plate = readFileSync(new URL('../components/sky/RetrogradeLoopPlate.astro', import.meta.url), 'utf8');
    expect(plate).toMatch(/@media \(max-width: 640px\) \{\n  \.rl-svg--wide \{ display: none; \}\n  \.rl-svg--narrow \{ display: block; \}/);
  });
});

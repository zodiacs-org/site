/**
 * The guided tour's first reading takes its house and aspect sentences from
 * the chart's readings (young-readings.ts), and tells them when the birth date
 * is under 18, so the first reading names no career, romance or attraction.
 */
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { beforeAll, describe, expect, it } from 'vitest';
import { computeChart } from '../../../lib/engine/full';
import type { Chart } from '../../../lib/engine/types';
import { prepareLocalTime, resolveLocalToUtc } from '../../../lib/time/localToUtc';
import { buildSceneModel } from '../../../lib/scene/build';
import { deriveFirstReading, flattenStops } from '../../../lib/scene/chapters';
import { aspectLine, houseLine } from '../young-readings';
import ChartTour, { type ChartTourProps } from './ChartTour';

const LONDON = { zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
let chart: Chart;

beforeAll(async () => {
  // Noon in London in June: the Sun is in the tenth house.
  await prepareLocalTime('1990-06-15', LONDON.zone);
  chart = computeChart({
    utc: resolveLocalToUtc('1990-06-15', '12:00', LONDON.zone, { longitude: LONDON.longitude }).utc,
    timeKnown: true, houseSystem: 'whole', latitude: LONDON.latitude, longitude: LONDON.longitude,
  });
});

const text = (markup: string) => markup.replace(/<[^>]*>/gu, ' ').replace(/&#39;|&rsquo;/gu, '’').replace(/\s+/gu, ' ').trim();

function firstReading(chapter: string, young: boolean) {
  const chapters = deriveFirstReading(buildSceneModel(chart));
  const step = flattenStops(chapters).findIndex((stop) => chapters[stop.chapter].id === chapter);
  expect(step, chapter).toBeGreaterThanOrEqual(0);
  const asked: unknown[][] = [];
  const props: ChartTourProps = {
    scene: buildSceneModel(chart), chart, locale: 'en', variant: 'quick', initialStep: step, selection: null, young,
    loadEngine: () => import('../../../lib/engine/full'), buildScene: buildSceneModel, renderInspector: () => null,
    topAspects: (aspects) => aspects,
    readAspect: (...args) => { asked.push(['aspect', ...args]); return aspectLine(...args); },
    readHouse: (...args) => { asked.push(['house', ...args]); return houseLine(...args); },
    onSelect: () => {}, onAnnounce: () => {}, onVisual: () => {}, onEnsure: () => {}, onTrack: () => {},
    onSave: () => {}, shareLabel: 'Share', shareStatusLabel: 'Share', shareDisabled: true,
    onShare: () => {}, onExit: () => {}, returnFocus: () => {},
  };
  return { shown: text(render(h(ChartTour, props))), asked };
}

describe('the first reading under 18', () => {
  it('reads the Sun’s tenth house as school, never a career', () => {
    expect(buildSceneModel(chart).bodies.find((row) => row.body === 'Sun')!.house).toBe(10);
    const adult = firstReading('first-sun', false);
    expect(adult.asked).toContainEqual(['house', 'Sun', 10, false]);
    expect(adult.shown).toContain('tenth house: career, reputation, and the public record.');
    const young = firstReading('first-sun', true);
    expect(young.asked).toContainEqual(['house', 'Sun', 10, true]);
    expect(young.shown).toContain('Your Sun centers itself in the tenth house: school, goals, and what you want to be known for.');
    expect(young.shown).not.toMatch(/career|reputation/u);
  });

  it('tells the aspect reading the birth date is under 18', () => {
    const young = firstReading('first-aspect', true);
    const aspect = young.asked.find((call) => call[0] === 'aspect');
    expect(aspect).toBeDefined();
    expect(aspect!.at(-1)).toBe(true);
    expect(young.shown).toContain(aspectLine(aspect![1] as string, aspect![2] as string, aspect![3] as string, true));
    expect(firstReading('first-aspect', false).asked.find((call) => call[0] === 'aspect')!.at(-1)).toBe(false);
  });
});

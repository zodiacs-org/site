import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveChart, loadProfile } from './store';
import { profileChartRunInput } from './profile-chart-handoff';
import { pairDisambiguatedLabels, type SavedPair } from './pairs';
import { getSavedSelfSummary } from './today-reading';
import type { SavedChart } from './schema';

function makeChart(overrides: Partial<SavedChart> = {}): SavedChart {
  return {
    id: overrides.id ?? '11111111-1111-4111-8111-111111111111',
    name: overrides.name ?? 'Cancer Sun · 1990-07-06',
    relationship: overrides.relationship ?? 'self',
    createdAt: overrides.createdAt ?? '2026-09-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-09-01T00:00:00.000Z',
    birth: overrides.birth ?? {
      date: '1990-07-06',
      time: '08:30',
      timeKnown: true,
      place: {
        name: 'New York',
        admin1: 'NY',
        country: 'US',
        lat: 40.71,
        lon: -74.0,
        tz: 'America/New_York',
      },
    },
    summary: overrides.summary ?? {
      engineVersion: '2.0.0',
      utcISO: '1990-07-06T12:30:00.000Z',
      houseSystem: 'whole',
      bodies: [{ body: 'Sun', lon: 104.2, retrograde: false }],
      angles: { asc: 144.3, mc: 52.1 },
      flags: [],
      calendarChecked: true,
    },
  };
}

describe('Branch B profile continuity and disambiguation', () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn(),
    });
    vi.stubGlobal('CustomEvent', class {
      constructor(public type: string, public init?: unknown) {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('updates a saved self chart in place when replaceChartId is passed, adding zero comparison people', () => {
    const initial = makeChart();
    expect(saveChart(initial)).toBe('saved');

    const corrected = makeChart({
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Cancer Sun · 1990-07-06',
      birth: { ...initial.birth, time: '14:15' },
      summary: { ...initial.summary, utcISO: '1990-07-06T18:15:00.000Z', angles: { asc: 200.5, mc: 110.2 } },
    });
    expect(saveChart(corrected, { replaceChartId: initial.id, replaceAutoName: true })).toBe('updated');

    const profile = loadProfile();
    expect(profile.charts).toHaveLength(1);
    expect(profile.charts[0].id).toBe(initial.id);
    expect(profile.charts[0].relationship).toBe('self');
    expect(profile.charts[0].birth.time).toBe('14:15');
    expect(profile.charts[0].createdAt).toBe(initial.createdAt);
  });

  it('never demotes or overwrites the self chart when skipSelfMatch is set for identical birth details', () => {
    const selfChart = makeChart({ id: '11111111-1111-4111-8111-111111111111', relationship: 'self', name: 'My chart' });
    expect(saveChart(selfChart)).toBe('saved');

    const twinOther = makeChart({ id: '33333333-3333-4333-8333-333333333333', relationship: 'other', name: 'River' });
    expect(saveChart(twinOther, { explicitName: 'River', skipSelfMatch: true })).toBe('saved');

    const profile = loadProfile();
    expect(profile.charts).toHaveLength(2);
    expect(profile.charts.find((c) => c.id === selfChart.id)?.relationship).toBe('self');
    expect(profile.charts.find((c) => c.id === twinOther.id)?.relationship).toBe('other');
    expect(profile.charts.find((c) => c.id === twinOther.id)?.name).toBe('River');
  });

  it('preserves writtenJulianDate when reopening a saved pre-1924 Old Style chart', () => {
    const julian = makeChart({
      birth: {
        date: '1907-07-06',
        time: '08:30',
        timeKnown: true,
        writtenJulianDate: '1907-06-23',
        place: {
          name: 'Saint Petersburg',
          admin1: '',
          country: 'RU',
          lat: 59.93,
          lon: 30.33,
          tz: 'Europe/Moscow',
        },
      },
    });
    const run = profileChartRunInput([julian], julian.id);
    expect(run?.writtenJulianDate).toBe('1907-06-23');
    expect(run?.date).toBe('1907-07-06');
  });

  it('disambiguates duplicate same-label saved comparisons while leaving unique pairs concise', () => {
    const baseInput = {
      date: '1990-10-28',
      time: '01:30',
      timeKnown: true,
      lat: 40.71,
      lon: -74.0,
      tz: 'America/New_York',
      houseSystem: 'whole' as const,
    };
    const pairs: SavedPair[] = [
      {
        id: 'p-1',
        createdAt: '2026-12-31T00:00:00Z',
        a: { kind: 'input', label: 'Alex', input: { ...baseInput, fold: 'earlier' } },
        b: { kind: 'input', label: 'Sam', input: { ...baseInput, date: '1991-03-04' } },
      },
      {
        id: 'p-2',
        createdAt: '2026-12-31T00:01:00Z',
        a: { kind: 'input', label: 'Alex', input: { ...baseInput, fold: 'later' } },
        b: { kind: 'input', label: 'Sam', input: { ...baseInput, date: '1991-03-04' } },
      },
      {
        id: 'p-3',
        createdAt: '2026-12-31T00:02:00Z',
        a: { kind: 'input', label: 'Frida', input: baseInput },
        b: { kind: 'input', label: 'Diego', input: baseInput },
      },
    ];
    const labels = pairDisambiguatedLabels(pairs, []);
    expect(labels.get('p-3')).toEqual({ display: 'Frida × Diego', detail: null });
    expect(labels.get('p-1')?.display).not.toBe(labels.get('p-2')?.display);
    expect(labels.get('p-1')?.display).toContain('earlier');
    expect(labels.get('p-2')?.display).toContain('later');
  });

  it('returns getSavedSelfSummary only for explicit self charts', () => {
    const other = makeChart({ relationship: 'other' });
    expect(getSavedSelfSummary(other)).toBeNull();
    expect(getSavedSelfSummary(null)).toBeNull();
  });
});

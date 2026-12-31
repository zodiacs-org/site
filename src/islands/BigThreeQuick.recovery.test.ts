import { SHARING_COPY } from '../lib/sharing/copy';
import type { VNode } from 'preact';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { City } from '../lib/geo/search';
import type { Chart } from '../lib/engine/types';
import type { PreparedChartCard } from '../lib/share-card';

const harness = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{ dependencies: unknown[]; cleanup?: () => void }>,
  effectCursor: 0,
  writes: vi.fn(),
  loadEngine: vi.fn(),
  computeChart: vi.fn(),
  loadCard: vi.fn(),
  prepare: vi.fn(),
  save: vi.fn(),
  track: vi.fn(),
  loadProfileChartRunInput: vi.fn(),
  loadProfileChart: vi.fn(),
  profileAccessAllowed: vi.fn(() => true),
}));

vi.mock('../lib/geo/search', () => ({ preloadIndex: vi.fn().mockResolvedValue({}) }));
vi.mock('../lib/hooks/useEngine', () => ({ useEngine: () => harness.loadEngine }));
vi.mock('../lib/share-card', () => ({ prepareBigThreeCard: harness.prepare, savePreparedChartCard: harness.save }));
vi.mock('../lib/profile/profile-chart-handoff', async (original) => ({
  ...(await original<typeof import('../lib/profile/profile-chart-handoff')>()),
  loadProfileChartRunInput: harness.loadProfileChartRunInput,
  loadProfileChart: harness.loadProfileChart,
}));
vi.mock('../lib/account-v2/profile-access-reader', () => ({
  profileAccessAllowed: harness.profileAccessAllowed,
}));
vi.mock('../lib/module-load', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/module-load')>();
  return { ...original, loadModule: (load: () => Promise<unknown>) => original.loadModule(() => harness.loadCard(load)) };
});
vi.mock('preact/hooks', () => ({
  useState: (initial: unknown) => {
    const slot = harness.cursor++;
    if (!(slot in harness.slots)) harness.slots[slot] = initial;
    return [harness.slots[slot], (value: unknown) => {
      harness.writes(slot, value);
      harness.slots[slot] = typeof value === 'function' ? value(harness.slots[slot]) : value;
    }];
  },
  useRef: (initial: unknown) => {
    const slot = harness.cursor++;
    if (!(slot in harness.slots)) harness.slots[slot] = { current: initial };
    return harness.slots[slot];
  },
  useEffect: (effect: () => void | (() => void), dependencies: unknown[]) => {
    const index = harness.effectCursor++;
    const prior = harness.effects[index];
    if (prior && dependencies.every((value, i) => Object.is(value, prior.dependencies[i]))) return;
    prior?.cleanup?.();
    const cleanup = effect();
    harness.effects[index] = { dependencies, cleanup: typeof cleanup === 'function' ? cleanup : undefined };
  },
}));

import BigThreeQuick from './BigThreeQuick';
import { BirthFields } from './BirthFields';
import CalculationReload, { calculationLoadMessage } from './CalculationReload';
import { ModuleLoadError } from '../lib/module-load';

const paris: City = { name: 'Paris', admin1: '', country: 'France', lat: 48.86, lon: 2.35, tz: 'Europe/Paris', pop: 2000000 };
const chart = {
  input: { utc: new Date('1989-12-12T12:00:00Z'), timeKnown: true },
  bodies: [{ body: 'Sun', lon: 261 }, { body: 'Moon', lon: 42 }],
  angles: { asc: 120, mc: 30 },
  engineVersion: 'test',
} as Chart;
const prepared: PreparedChartCard = { blob: new Blob(['card']), filename: 'big-three.png' };

function render() {
  harness.cursor = 0;
  harness.effectCursor = 0;
  return BigThreeQuick({ copy: SHARING_COPY.en });
}
function nodes(value: unknown): VNode<Record<string, any>>[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== 'object' || !('props' in value)) return [];
  const node = value as VNode<Record<string, any>>;
  return [node, ...nodes(node.props.children)];
}
function text(value: unknown): string {
  if (Array.isArray(value)) return value.map(text).join('');
  if (value && typeof value === 'object' && 'props' in value) return text((value as VNode).props.children);
  return typeof value === 'string' ? value : '';
}
const find = (attribute: string) => nodes(render()).find((node) => attribute in node.props)!;
const alerts = () => nodes(render()).filter((node) => node.props.role === 'alert').map(text).join(' ');
function fill(date = '1989-12-20') {
  const fields = nodes(render()).find((node) => node.type === BirthFields)!;
  fields.props.onDateChange(date);
  fields.props.onTimeChange('11:30');
  fields.props.onCityChange(paris);
}
function submit(): Promise<void> {
  return nodes(render()).find((node) => node.type === 'form')!.props.onSubmit({ preventDefault: vi.fn() });
}
async function settle() {
  await vi.dynamicImportSettled();
  await Promise.resolve();
  await Promise.resolve();
}
const unmount = () => harness.effects.forEach((effect) => effect.cleanup?.());
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  harness.slots = [];
  harness.cursor = 0;
  harness.effects = [];
  harness.effectCursor = 0;
  harness.writes.mockClear();
  harness.loadEngine.mockReset().mockResolvedValue({ computeChart: harness.computeChart });
  harness.computeChart.mockReset().mockReturnValue(chart);
  harness.loadCard.mockReset().mockImplementation((load: () => Promise<unknown>) => load());
  harness.prepare.mockReset().mockResolvedValue(prepared);
  harness.save.mockReset().mockResolvedValue('shared');
  harness.track.mockReset();
  harness.loadProfileChartRunInput.mockReset();
  harness.loadProfileChart.mockReset().mockReturnValue(null);
  harness.profileAccessAllowed.mockReset().mockReturnValue(true);
  vi.stubGlobal('location', { hash: '', pathname: '/big-three/', search: '' });
  vi.stubGlobal('history', { replaceState: vi.fn() });
  vi.stubGlobal('window', {
    zodiacsAnalytics: { track: harness.track },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    location: { assign: vi.fn() },
  });
  // The full-chart link is offered only where a session handoff can be stashed.
  const session = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    get length() { return session.size; },
    key: (index: number) => [...session.keys()][index] ?? null,
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => { session.set(key, String(value)); },
    removeItem: (key: string) => { session.delete(key); },
    clear: () => session.clear(),
  });
  vi.stubGlobal('requestAnimationFrame', vi.fn());
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
});
afterEach(() => { unmount(); vi.unstubAllGlobals(); });

describe('Big Three optional card recovery', () => {
  it('makes the valid result available and ends computing while its card is still preparing', async () => {
    const pending = deferred<PreparedChartCard>();
    harness.prepare.mockReturnValueOnce(pending.promise);
    fill();
    await submit();
    await settle();
    expect(find('data-big-three-result')).toBeDefined();
    // A plain link: the chart is stashed only when the link is followed, and no birth detail is in it.
    expect(find('data-big-three-full').props.href).toBe('/birth-chart/');
    expect(find('data-big-three-submit').props.disabled).toBe(false);
    expect(find('data-big-three-share').props.disabled).toBe(true);
    expect(text(find('data-big-three-share'))).toContain('Preparing your card');
    pending.resolve(prepared);
    await settle();
    expect(find('data-big-three-share').props.disabled).toBe(false);
  });

  it('preserves placements and handoff after renderer failure and retries the same chart without recomputing', async () => {
    harness.prepare.mockRejectedValueOnce(new RangeError('canvas failed'));
    fill();
    await submit();
    const href = find('data-big-three-full').props.href;
    await settle();
    expect(find('data-big-three-result')).toBeDefined();
    expect(find('data-big-three-full').props.href).toBe(href);
    expect(alerts()).toContain('The card could not be prepared or saved');
    expect(alerts()).not.toContain('date or time');
    const retry = find('data-big-three-share');
    expect(retry.props.disabled).toBe(false);
    expect(text(retry)).toContain('Try again');
    retry.props.onClick();
    await settle();
    expect(harness.computeChart).toHaveBeenCalledOnce();
    expect(harness.prepare).toHaveBeenCalledTimes(2);
    expect(harness.prepare.mock.calls[1]).toEqual(harness.prepare.mock.calls[0]);
    expect(find('data-big-three-full').props.href).toBe(href);
    expect(alerts()).toBe('');
    expect(find('data-big-three-share').props.disabled).toBe(false);
  });

  it('clears results and rejects the old share action as soon as the form changes', async () => {
    fill(); await submit(); await settle();
    const share = find('data-big-three-share');
    fill('1990-01-01');
    expect(find('data-big-three-result')).toBeUndefined();
    share.props.onClick(); await settle();
    expect(harness.save).not.toHaveBeenCalled();
    expect(harness.computeChart).toHaveBeenCalledOnce();
  });

  it('wraps missing card code as a module failure, keeps the chart, and offers retry plus explicit reload', async () => {
    harness.loadCard.mockRejectedValueOnce(new TypeError('chunk unavailable'));
    fill();
    await submit();
    await settle();
    expect(find('data-big-three-result')).toBeDefined();
    expect(alerts()).toContain(calculationLoadMessage('en'));
    const recovery = nodes(render()).find((node) => node.type === CalculationReload && node.props.error)!;
    expect(CalculationReload({ error: recovery.props.error, locale: recovery.props.locale })).not.toBeNull();
    expect(harness.prepare).not.toHaveBeenCalled();
    find('data-big-three-share').props.onClick();
    await settle();
    expect(harness.computeChart).toHaveBeenCalledOnce();
    expect(harness.prepare).toHaveBeenCalledOnce();
    expect(alerts()).toBe('');
  });

  it.each(['reject', 'throw'])('allows another share without rendering or computing again after a %s', async (failure) => {
    if (failure === 'reject') harness.save.mockRejectedValueOnce(new Error('download blocked'));
    else harness.save.mockImplementationOnce(() => { throw new Error('save failed'); });
    fill();
    await submit();
    await settle();
    find('data-big-three-share').props.onClick();
    // The prepared save is called within the click, before any await.
    expect(harness.save).toHaveBeenCalledOnce();
    await settle();
    expect(find('data-big-three-result')).toBeDefined();
    expect(alerts()).toContain('could not be prepared or saved');
    const retry = find('data-big-three-share');
    expect(retry.props.disabled).toBe(false);
    retry.props.onClick();
    expect(harness.save).toHaveBeenCalledTimes(2);
    await settle();
    expect(harness.prepare).toHaveBeenCalledOnce();
    expect(harness.computeChart).toHaveBeenCalledOnce();
    expect(alerts()).toBe('');
    expect(text(find('data-big-three-share'))).toContain('Shared');
  });

  it('keeps a cancelled share available without showing an error', async () => {
    harness.save.mockResolvedValueOnce('cancelled');
    fill();
    await submit();
    await settle();
    find('data-big-three-share').props.onClick();
    await settle();
    expect(alerts()).toBe('');
    expect(find('data-big-three-share').props.disabled).toBe(false);
    expect(text(find('data-big-three-share'))).toContain('Share your big three');
  });

  it.each(['new chart', 'unmount'])('does not start card rendering after a late import following %s', async (boundary) => {
    const pending = deferred<unknown>();
    harness.loadCard.mockReturnValueOnce(pending.promise);
    fill();
    await submit();
    if (boundary === 'new chart') { fill('1990-01-01'); await submit(); await settle(); }
    else unmount();
    const writes = harness.writes.mock.calls.length;
    const renders = harness.prepare.mock.calls.length;
    pending.resolve({ prepareBigThreeCard: harness.prepare });
    await settle();
    expect(harness.writes).toHaveBeenCalledTimes(writes);
    expect(harness.prepare).toHaveBeenCalledTimes(renders);
  });

  it.each([
    ['new chart', 'resolve'], ['new chart', 'reject'], ['unmount', 'resolve'], ['unmount', 'reject'],
  ])('ignores late card-render %s / %s', async (boundary, outcome) => {
    const pending = deferred<PreparedChartCard>();
    harness.prepare.mockReturnValueOnce(pending.promise);
    fill();
    await submit();
    await settle();
    if (boundary === 'new chart') { fill('1990-01-01'); await submit(); await settle(); }
    else unmount();
    const writes = harness.writes.mock.calls.length;
    if (outcome === 'resolve') pending.resolve(prepared);
    else pending.reject(new Error('late render failure'));
    await settle();
    expect(harness.writes).toHaveBeenCalledTimes(writes);
  });

  it.each([
    ['new chart', 'resolve'], ['new chart', 'reject'], ['unmount', 'resolve'], ['unmount', 'reject'],
  ])('ignores late share completion %s / %s', async (boundary, outcome) => {
    const pending = deferred<string>();
    harness.save.mockReturnValueOnce(pending.promise);
    fill();
    await submit();
    await settle();
    find('data-big-three-share').props.onClick();
    expect(find('data-big-three-share').props.disabled).toBe(true);
    if (boundary === 'new chart') { fill('1990-01-01'); await submit(); await settle(); }
    else unmount();
    const writes = harness.writes.mock.calls.length;
    if (outcome === 'resolve') pending.resolve('shared');
    else pending.reject(new Error('late save failure'));
    await settle();
    expect(harness.writes).toHaveBeenCalledTimes(writes);
    expect(harness.track).not.toHaveBeenCalledWith('share_card_downloaded', expect.anything());
  });

  it('rejects an old share handler after another chart becomes current', async () => {
    fill();
    await submit();
    await settle();
    const oldShare = find('data-big-three-share').props.onClick;
    fill('1990-01-01');
    await submit();
    await settle();
    oldShare();
    expect(harness.save).not.toHaveBeenCalled();
  });

  it('retains calculation failure recovery without attempting an optional card', async () => {
    harness.loadEngine.mockRejectedValueOnce(new ModuleLoadError('engine missing'));
    fill();
    await submit();
    await settle();
    expect(find('data-big-three-result')).toBeUndefined();
    expect(alerts()).toContain(calculationLoadMessage('en'));
    expect(harness.loadCard).not.toHaveBeenCalled();
    expect(find('data-big-three-submit').props.disabled).toBe(false);
  });
});

const PROFILE_CHART_ID = '11111111-1111-4111-8111-111111111111';

describe('Big Three visit handoff', () => {
  function visitPage() {
    vi.stubGlobal('location', { hash: '#from-chart', pathname: '/big-three/', search: '' });
    Object.assign(window, {
      zodiacsVisitLoad: vi.fn().mockResolvedValue(undefined),
      zodiacsVisit: { read: () => ({ chart: {
        id: 'visit', relationship: 'self', name: '',
        birth: { date: '1989-12-20', timeKnown: true, time: '11:30', place: paris },
        summary: { houseSystem: 'whole', flags: [] },
      } }) },
    });
    render();
  }

  it('uses only this visit, removes the source marker, and leaves no saved or session copy', async () => {
    visitPage();
    await settle();
    expect(history.replaceState).toHaveBeenCalledWith(null, '', '/big-three/');
    expect(harness.loadProfileChartRunInput).not.toHaveBeenCalled();
    expect(harness.loadProfileChart).not.toHaveBeenCalled();
    expect(find('data-big-three-result')).toBeDefined();
    const event = { defaultPrevented: false, button: 0, preventDefault: vi.fn() };
    const link = find('data-big-three-full');
    expect(link.props.href).toBe('/birth-chart/');
    link.props.onClick(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
  });

  it('keeps user edits made before the handoff resolves', async () => {
    visitPage();
    fill('1995-01-01');
    await settle();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    expect(fields.props.date).toBe('1995-01-01');
    expect(harness.computeChart).not.toHaveBeenCalled();
  });

  it('does not read the visit without access', async () => {
    harness.profileAccessAllowed.mockReturnValue(false);
    visitPage();
    await settle();
    expect(window.zodiacsVisitLoad).not.toHaveBeenCalled();
    expect(harness.computeChart).not.toHaveBeenCalled();
  });

  it('explains an expired visit instead of choosing a saved person', async () => {
    vi.stubGlobal('location', { hash: '#from-chart', pathname: '/big-three/', search: '' });
    render();
    await settle();
    expect(alerts()).toContain('This visit has ended');
    expect(harness.loadProfileChart).not.toHaveBeenCalled();
    expect(harness.computeChart).not.toHaveBeenCalled();
  });
});

describe('Big Three saved-chart provenance', () => {
  async function openSavedChart() {
    harness.loadProfileChartRunInput.mockReturnValue({
      date: '1989-12-20',
      time: '11:30',
      timeKnown: true,
      city: paris,
      houseSystem: 'whole',
    });
    vi.stubGlobal('location', { hash: `#profileChartId=${PROFILE_CHART_ID}`, pathname: '/big-three/', search: '' });
    render();
    await settle();
  }

  it('opens the full chart by the saved chart\'s opaque id, not a session handoff', async () => {
    await openSavedChart();
    expect(find('data-big-three-result')).toBeDefined();
    const link = find('data-big-three-full');
    expect(link.props.href).toBe('/birth-chart/');
    const event = { defaultPrevented: false, button: 0, preventDefault: vi.fn() };
    link.props.onClick(event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(window.location.assign).toHaveBeenCalledWith(`/birth-chart/#profileChartId=${PROFILE_CHART_ID}`);
    expect(sessionStorage.length).toBe(0);
  });

  it('does not reopen the saved chart after the first successful load', async () => {
    await openSavedChart();
    expect(harness.computeChart).toHaveBeenCalledOnce();
    const added = (window.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .filter((call) => call[0] === 'zodiacs:profile-access')
      .map((call) => call[1]);
    const removed = (window.removeEventListener as ReturnType<typeof vi.fn>).mock.calls
      .filter((call) => call[0] === 'zodiacs:profile-access')
      .map((call) => call[1]);
    // The load listener is retired; the access-generation hook stays subscribed.
    expect(removed.length).toBeGreaterThan(0);
    for (const listener of added) {
      if (removed.includes(listener)) listener();
    }
    await settle();
    expect(harness.computeChart).toHaveBeenCalledOnce();
  });

  it('retries a profile handoff invalidated during its import', () => {
    const source = readFileSync(new URL('./BigThreeQuick.tsx', import.meta.url), 'utf8');
    const open = source.indexOf("if (!visit && !new URLSearchParams(hash.slice(1)).has('profileChartId')) return;");
    const end = source.indexOf('function edit', open);
    const branch = source.slice(open, end);
    expect(branch).toContain('queueMicrotask(open)');
    expect(branch).toContain('accessGeneration !== profileAccessGeneration.current');
  });

  it('keeps profile provenance after a field edit so a revoke still clears inherited details', async () => {
    await openSavedChart();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    fields.props.onDateChange('1990-01-01');
    const hookListener = (window.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .filter((call) => call[0] === 'zodiacs:profile-access')
      .map((call) => call[1])
      .find((listener) => !(window.removeEventListener as ReturnType<typeof vi.fn>).mock.calls
        .some((call) => call[0] === 'zodiacs:profile-access' && call[1] === listener));
    expect(hookListener).toBeTypeOf('function');
    harness.profileAccessAllowed.mockReturnValue(false);
    hookListener();
    const after = nodes(render()).find((node) => node.type === BirthFields)!;
    expect(after.props.date).toBe('');
    expect(after.props.time).toBe('');
    expect(after.props.city).toBeNull();
  });

  it('does not apply a pending saved chart after the form has been edited', async () => {
    harness.loadProfileChartRunInput.mockReturnValue({
      date: '1989-12-20',
      time: '11:30',
      timeKnown: true,
      city: paris,
      houseSystem: 'whole',
    });
    vi.stubGlobal('location', { hash: `#profileChartId=${PROFILE_CHART_ID}`, pathname: '/big-three/', search: '' });
    render();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    fields.props.onDateChange('1990-01-01');
    await settle();
    expect(harness.computeChart).not.toHaveBeenCalled();
    const after = nodes(render()).find((node) => node.type === BirthFields)!;
    expect(after.props.date).toBe('1990-01-01');
    expect(after.props.time).toBe('');
  });

  it('prefills a saved chart that has no birthplace and says so', async () => {
    harness.loadProfileChartRunInput.mockReturnValue(null);
    harness.loadProfileChart.mockReturnValue({
      id: PROFILE_CHART_ID,
      name: 'Saved',
      relationship: 'self',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
      birth: { date: '1989-12-20', time: '11:30', timeKnown: true, place: null },
      summary: { engineVersion: 'test', utcISO: '1989-12-20T11:30:00Z', houseSystem: 'whole', bodies: [], angles: null, flags: [] },
    });
    vi.stubGlobal('location', { hash: `#profileChartId=${PROFILE_CHART_ID}`, pathname: '/big-three/', search: '' });
    render();
    await settle();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    expect(fields.props.date).toBe('1989-12-20');
    expect(fields.props.time).toBe('11:30');
    expect(fields.props.city).toBeNull();
    expect(alerts()).toContain('This saved chart has no birthplace');
    expect(find('data-big-three-result')).toBeUndefined();
  });

  it('hands an edited saved chart to the full chart with profile origin, then a revoke still has a flag to honour', async () => {
    await openSavedChart();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    fields.props.onDateChange('1990-01-01');
    await submit();
    await settle();
    const event = { defaultPrevented: false, button: 0, preventDefault: vi.fn() };
    find('data-big-three-full').props.onClick(event);
    expect(event.preventDefault).toHaveBeenCalled();
    const href = String((window.location.assign as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0] ?? '');
    expect(href).toMatch(/^\/birth-chart\/#h=[0-9a-f]{32}$/);
    expect(href).not.toContain('profileChartId');
    const key = href.slice(href.indexOf('h=') + 2);
    const stored = JSON.parse(sessionStorage.getItem(`zodiacs.handoff.${key}`)!);
    expect(stored.p).toBe(true);
    expect(stored.k).toBe('chart');
  });

  it('does not reopen a saved chart after a revoke during its import', async () => {
    harness.loadProfileChartRunInput.mockReturnValue({
      date: '1989-12-20',
      time: '11:30',
      timeKnown: true,
      city: paris,
      houseSystem: 'whole',
    });
    vi.stubGlobal('location', { hash: `#profileChartId=${PROFILE_CHART_ID}`, pathname: '/big-three/', search: '' });
    render();
    const hookListener = (window.addEventListener as ReturnType<typeof vi.fn>).mock.calls
      .filter((call) => call[0] === 'zodiacs:profile-access')
      .map((call) => call[1])
      .find((listener) => !(window.removeEventListener as ReturnType<typeof vi.fn>).mock.calls
        .some((call) => call[0] === 'zodiacs:profile-access' && call[1] === listener));
    expect(hookListener).toBeTypeOf('function');
    harness.profileAccessAllowed.mockReturnValue(false);
    hookListener();
    harness.profileAccessAllowed.mockReturnValue(true);
    hookListener();
    await settle();
    expect(harness.computeChart).not.toHaveBeenCalled();
    const fields = nodes(render()).find((node) => node.type === BirthFields)!;
    expect(fields.props.date).toBe('');
  });
});


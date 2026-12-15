import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedChart } from './schema';

const origin = 'https://zodiacs.org';
const personal: SavedChart = {
  id: 'visit', name: '', relationship: 'self',
  createdAt: '2026-10-03T00:01:00.000Z', updatedAt: '2026-10-03T00:01:00.000Z',
  birth: {
    date: '1990-01-01', time: null, timeKnown: false,
    place: { name: 'London', admin1: '', country: 'GB', lat: 51.5, lon: 0, tz: 'Europe/London' },
  },
  summary: {
    engineVersion: 'test', utcISO: '1990-01-01T12:00:00Z', houseSystem: 'whole',
    bodies: [{ body: 'Sun', lon: 280, retrograde: false }], flags: [], angles: null,
  },
};

function storage() {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    values,
  };
}

let tab: ReturnType<typeof storage>;
let device: ReturnType<typeof storage>;
let allowed = true;
let sync = false;
class Link {
  target = '';
  constructor(public href: string, public dock = true) {}
  closest(selector: string) { return selector === 'a[href]' || this.dock ? this : null; }
  hasAttribute() { return false; }
}

async function page(path: string) {
  vi.resetModules();
  const root = {
    hasAttribute: (key: string) => key === 'data-account-sync-v2' && sync,
    toggleAttribute: vi.fn(),
  };
  vi.stubGlobal('document', { documentElement: root });
  vi.stubGlobal('window', Object.assign(new EventTarget(), { zodiacsProfileAccess: { canRead: () => allowed } }));
  vi.stubGlobal('location', new URL(path, origin));
  vi.stubGlobal('Element', Link);
  const api = await import('./visit-navigation.js');
  api.installVisitNavigation();
  return api;
}

function click(path: string, options: { modifier?: boolean; dock?: boolean; target?: string } = {}) {
  const element = new Link(new URL(path, origin).href, options.dock);
  element.target = options.target ?? '';
  const event = new Event('click');
  Object.defineProperties(event, {
    target: { value: element }, metaKey: { value: options.modifier },
  });
  window.dispatchEvent(event);
  expect(element.href).toBe(new URL(path, origin).href);
}
function leave() { window.dispatchEvent(new Event('pagehide')); }

beforeEach(() => {
  allowed = true;
  sync = false;
  tab = storage();
  device = storage();
  vi.stubGlobal('sessionStorage', tab);
  vi.stubGlobal('localStorage', device);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('one reading through same-tab navigation', () => {
  it('keeps the result in memory until departure, consumes it once and restores the untimed chart', async () => {
    const first = await page('/birth-chart/');
    first.rememberVisit({ chart: personal });
    click('/today/');
    expect(tab.length).toBe(0);
    leave();
    const today = await page('/today/');
    expect(today.visitReading()?.chart).toEqual(personal);
    expect(tab.length).toBe(0);
    expect(today.resumeChart()).toBe(false);
    click('/birth-chart/');
    leave();
    const back = await page('/birth-chart/');
    expect(back.resumeChart()).toBe(true);
    expect(back.visitReading()?.chart.birth.time).toBeNull();
    expect(tab.length).toBe(0);
    expect(device.length).toBe(0);
    const reload = await page('/birth-chart/');
    expect(reload.visitReading()).toBeNull();
    expect(reload.resumeChart()).toBe(false);
  });

  it('asks only the dock to resume a saved self chart, never saves birth information', async () => {
    await page('/today/');
    click('/birth-chart/');
    leave();
    expect(JSON.stringify([...tab.values])).not.toContain(personal.birth.date);
    const chart = await page('/birth-chart/');
    expect(chart.resumeChart()).toBe(true);
    expect(chart.visitReading()).toBeNull();
    click('/birth-chart/', { dock: false });
    leave();
    expect((await page('/birth-chart/')).resumeChart()).toBe(false);
  });

  it('never adopts a friend, a named import, or an untimed rising angle', async () => {
    const api = await page('/birth-chart/');
    for (const invalid of [
      { ...personal, relationship: 'other' as const },
      { ...personal, name: 'A shared name' },
      { ...personal, summary: { ...personal.summary, angles: { asc: 30, mc: 50 } } },
    ]) {
      api.rememberVisit({ chart: invalid });
      expect(api.visitReading()).toBeNull();
    }
  });

  it('does not transfer on external, modified, new-tab, special handoff or download routes', async () => {
    const api = await page('/birth-chart/');
    api.rememberVisit({ chart: personal });
    for (const path of ['https://example.org/today/', '/birth-chart/#h=abc', '/assets/image.png', '/registry/', '/api/']) {
      click(path); leave(); expect(tab.length).toBe(0);
    }
    click('/today/', { modifier: true }); leave();
    click('/today/', { target: '_blank' }); leave();
    expect(tab.length).toBe(0);
  });

  it('forgets the active visit when cleared or when the profile lease is lost, even if restored', async () => {
    sync = true;
    const api = await page('/birth-chart/');
    api.rememberVisit({ chart: personal });
    api.forgetVisit();
    expect(api.visitReading()).toBeNull();
    api.rememberVisit({ chart: personal });
    allowed = false;
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    allowed = true;
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(api.visitReading()).toBeNull();
    click('/today/'); leave();
    expect([...tab.values.entries()]).toEqual([['zodiacs.reading-cleared', '1']]);
  });

  it('passes a reading on when the reader leaves before the profile opens, and shows it only once admitted', async () => {
    sync = true;
    const first = await page('/birth-chart/');
    first.rememberVisit({ chart: personal });
    click('/today/'); leave();
    // Today is left again before its account guard has answered.
    allowed = false;
    const today = await page('/today/');
    expect(today.visitReading()).toBeNull();
    click('/birth-chart/'); leave();
    const pending = await page('/birth-chart/');
    expect(pending.resumeChart()).toBe(true);
    expect(pending.visitReading()).toBeNull();
    allowed = true;
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(pending.visitReading()?.chart).toEqual(personal);
    // Another owner arriving first drops it instead.
    click('/today/'); leave();
    allowed = false;
    await page('/today/');
    device.setItem('zodiacs.account-sync-v2.local-owner.v1', '{}');
    click('/profile/'); leave();
    expect([...tab.values.keys()].filter(key => key.startsWith('zodiacs.visit-chart.'))).toEqual([]);
  });

  it('offers the calculator one guarded view and keeps only the latest early result', async () => {
    const { loadVisit, rememberVisit, forgetVisit, resumeChart } = await import('./visit-chart');
    await page('/birth-chart/');
    const view = window.zodiacsVisit!;
    expect(Object.isFrozen(view)).toBe(true);
    const later = { chart: { ...personal, birth: { ...personal.birth, date: '1991-01-01' } } };
    // The module arrives after two results: the second wins.
    let arrive = () => {};
    const loaded = new Promise<void>((resolve) => { arrive = () => { window.zodiacsVisit = view; resolve(); }; });
    window.zodiacsVisit = undefined;
    window.zodiacsVisitLoad = () => loaded;
    rememberVisit({ chart: personal });
    rememberVisit(later);
    arrive(); await loadVisit(); await Promise.resolve();
    expect(view.read()?.chart.birth.date).toBe('1991-01-01');
    expect(resumeChart()).toBe(false);
    // A result cleared while the module loads is never brought back.
    view.clear();
    let again = () => {};
    const reloaded = new Promise<void>((resolve) => { again = () => { window.zodiacsVisit = view; resolve(); }; });
    window.zodiacsVisit = undefined;
    window.zodiacsVisitLoad = () => reloaded;
    rememberVisit({ chart: personal });
    forgetVisit();
    again(); await loadVisit(); await Promise.resolve();
    expect(view.read()).toBeNull();
  });

  it.each(['different page', 'expired', 'wrong owner', 'malformed'])('discards a %s transfer', async reason => {
    vi.useFakeTimers();
    const api = await page('/birth-chart/');
    api.rememberVisit({ chart: personal });
    click('/today/'); leave();
    if (reason === 'expired') vi.advanceTimersByTime(31000);
    if (reason === 'wrong owner') device.setItem('zodiacs.account-sync-v2.local-owner.v1', '{}');
    if (reason === 'malformed') tab.setItem(tab.key(0)!, '{');
    const dest = await page(reason === 'different page' ? '/profile/' : '/today/');
    expect(dest.visitReading()).toBeNull();
    expect(tab.length).toBe(0);
  });

  it('lets navigation continue without a transfer when storage is blocked', async () => {
    const api = await page('/birth-chart/');
    api.rememberVisit({ chart: personal });
    vi.stubGlobal('sessionStorage', { setItem() { throw new Error('blocked'); } });
    click('/today/'); leave();
    expect((await page('/today/')).visitReading()).toBeNull();
    expect(device.length).toBe(0);
  });
});

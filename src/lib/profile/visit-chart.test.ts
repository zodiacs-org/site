import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Visit } from './visit-chart';
import { visitComparisonInput } from './visit-comparison';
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

async function page(path: string, key?: string, type = 'navigate') {
  vi.resetModules();
  const root = {
    hasAttribute: (key: string) => key === 'data-account-sync-v2' && sync,
    toggleAttribute: vi.fn(),
  };
  vi.stubGlobal('document', { documentElement: root });
  const navigation = key ? Object.assign(new EventTarget(), { currentEntry: { key } }) : undefined;
  vi.stubGlobal('window', Object.assign(new EventTarget(), {
    zodiacsProfileAccess: { canRead: () => allowed }, navigation,
    performance: { getEntriesByType: () => [{ type }] },
  }));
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
/** Readings waiting in the tab. Its only other entry is the random marker of the current one. */
const envelopes = () => [...tab.values.keys()].filter(key => key.startsWith('zodiacs.visit-chart.'));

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
    expect(envelopes()).toEqual([]);
    leave();
    const today = await page('/today/');
    expect(today.visitReading()?.chart).toEqual(personal);
    expect(envelopes()).toEqual([]);
    expect(today.resumeChart()).toBe(false);
    click('/birth-chart/');
    leave();
    const back = await page('/birth-chart/');
    expect(back.resumeChart()).toBe(true);
    expect(back.visitReading()?.chart.birth.time).toBeNull();
    expect(envelopes()).toEqual([]);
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

  const savedId = '4c63712a-6639-4395-b8b0-6866ed54757b';
  async function showChart(saved = false) {
    const chart = await page('/birth-chart/', 'result');
    if (!saved) chart.rememberVisit({ chart: personal });
    const hash = saved ? '#profileChartId=' + savedId : '#from-chart';
    Object.assign(document, { querySelector: (selector: string) =>
      selector === '[data-chart-card-link]' ? { hash } : selector === '[data-saved-today]' ? saved : true });
  }
  it.each(['clear', 'revoke', 'owner'])('keeps the selected hour in a single guarded comparison until %s', async reason => {
    sync = true;
    await showChart();
    const edited: Visit = {
      chart: {
        ...personal,
        birth: {
          date: '1990-10-28', time: '01:30', timeKnown: true,
          place: { name: 'New York', admin1: 'NY', country: 'US', lat: 40.71, lon: -74, tz: 'America/New_York' },
        },
        summary: { ...personal.summary, utcISO: '1990-10-28T06:30:00.000Z', flags: ['dst-fold'] },
      },
      fold: 'later',
    };
    window.zodiacsVisit!.remember(edited);
    click('/birth-chart/someone-else/#from-chart');
    expect(envelopes()).toHaveLength(0);
    leave();
    expect(envelopes()).toHaveLength(1);
    const other = await page('/birth-chart/someone-else/#from-chart', 'linked');
    expect(envelopes()).toHaveLength(0);
    const received = other.visitReading();
    expect(received).toEqual(edited);
    expect(visitComparisonInput(received!)).toMatchObject({ fold: 'later', time: '01:30', tz: 'America/New_York' });
    expect(visitComparisonInput({ chart: edited.chart })).toBeNull();
    expect(visitComparisonInput({ chart: personal })).toMatchObject({ timeKnown: false, time: null });
    if (reason === 'clear') window.zodiacsVisit!.clear();
    if (reason === 'revoke') allowed = false;
    if (reason === 'owner') device.setItem('zodiacs.account-sync-v2.local-owner.v1', 'other');
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(other.visitReading()).toBeNull();
    allowed = true;
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(other.visitReading()).toBeNull();
  });

  async function linkedPage(saved = false) {
    await showChart(saved);
    click('/today/'); leave();
    if (saved) expect(JSON.stringify([...tab.values])).not.toContain(personal.birth.date);
    return page('/today/', 'linked');
  }
  function goBack(key = 'result', path = '/birth-chart/') {
    const event = new Event('navigate');
    Object.assign(event, { navigationType: 'traverse', destination: { key, url: origin + path } });
    (window as unknown as { navigation: EventTarget }).navigation.dispatchEvent(event);
    leave();
  }

  it.each([true, false])('resumes only the original discarded result (saved %s)', async saved => {
    await linkedPage(saved);
    goBack();
    const back = await page('/birth-chart/', 'result', 'back_forward');
    expect(back.resumeChart()).toBe(true);
    expect(back.resumeChart(savedId)).toBe(saved);
    expect(back.resumeChart(null)).toBe(!saved);
    expect(back.resumeChart('different')).toBe(false);
    expect(back.visitReading()?.chart).toEqual(saved ? undefined : personal);
    expect(envelopes()).toEqual([]);
    expect((await page('/birth-chart/', 'result', 'reload')).resumeChart()).toBe(false);
  });

  it.each(['before pageshow', 'after pageshow', 'before notification'])(
    'drops a cached return arriving %s before sending the next visit', async timing => {
      await showChart();
      const result = { window, document, location };
      click('/big-three/#from-chart'); leave();
      const card = await page('/big-three/', 'card');
      expect(card.visitReading()?.chart).toEqual(personal);
      goBack();
      const [key] = envelopes();
      const value = tab.getItem(key!)!;
      expect(JSON.parse(value).returning.key).toBe('result');
      if (timing !== 'before pageshow') tab.removeItem(key!);

      // The restored document can run pageshow before the departing
      // page writes its one-use return. Reuse the original listeners.
      for (const [name, current] of Object.entries(result)) vi.stubGlobal(name, current);
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
      if (timing !== 'before pageshow') tab.setItem(key!, value);
      if (timing === 'after pageshow') {
        window.dispatchEvent(Object.assign(new Event('storage'), { storageArea: tab, key, newValue: value }));
      }
      if (timing !== 'before notification') expect(envelopes()).toEqual([]);
      click('/profile/'); leave();
      expect(envelopes()).toHaveLength(1);
      expect((await page('/profile/', 'profile')).visitReading()?.chart).toEqual(personal);
      expect(envelopes()).toEqual([]);
      expect(device.values.size).toBe(0);
    },
  );

  const other = '/birth-chart/someone-else/';
  const handoff = 'a'.repeat(32);
  function toOther(hash: string, path = origin + other) {
    const stop = new AbortController();
    const event = new Event('navigate');
    Object.assign(event, { navigationType: 'push', destination: { url: path + hash }, signal: stop.signal });
    (window as unknown as { navigation: EventTarget }).navigation.dispatchEvent(event);
    return stop;
  }

  it.each(['visit', 'newly saved', 'reopened'])('returns to the %s chart after reading for someone else', async kind => {
    const saved = kind !== 'visit';
    await showChart(saved);
    if (kind === 'reopened') toOther('#mineId=' + savedId + '&mineSource=profile');
    else {
      tab.setItem('zodiacs.handoff.' + handoff, 'stash');
      toOther('#h=' + handoff);
    }
    leave();
    if (saved) expect(JSON.stringify([...tab.values])).not.toContain(personal.birth.date);
    const next = await page(other, 'other');
    expect(next.resumeChart()).toBe(false);
    goBack();
    const back = await page('/birth-chart/', 'result', 'back_forward');
    expect(back.resumeChart(saved ? savedId : null)).toBe(true);
    expect(back.visitReading()?.chart).toEqual(saved ? undefined : personal);
    expect(envelopes()).toEqual([]);
  });

  it.each(['other id', 'external', 'extra field', 'unknown key', 'cancelled'])(
    'does not remember a return for a different or interrupted link (%s)', async kind => {
      await showChart(true);
      const fragment = '#mineId=' + savedId + '&mineSource=profile';
      if (kind === 'other id') toOther(fragment.replace(savedId, 'b'.repeat(36)));
      if (kind === 'external') toOther(fragment, 'https://example.org' + other);
      if (kind === 'extra field') toOther(fragment + '&x=1');
      if (kind === 'unknown key') toOther('#h=' + handoff);
      if (kind === 'cancelled') toOther(fragment).abort();
      leave();
      expect(envelopes()).toEqual([]);
    });

  it('keeps a saved chart through both Profile shortcuts and a second discarded page', async () => {
    await showChart(true);
    click('/profile/'); leave();
    await page('/profile/', 'profile');
    for (const path of ['/big-three/', '/birth-chart/']) {
      click(path + '#profileChartId=' + savedId); leave();
      expect(JSON.stringify([...tab.values])).not.toContain(personal.birth.date);
      await page(path, 'detail');
      goBack('profile', '/profile/');
      const profile = await page('/profile/', 'profile', 'back_forward');
      expect(profile.resumeChart()).toBe(false);
    }
    goBack();
    const back = await page('/birth-chart/', 'result', 'back_forward');
    expect(back.resumeChart(savedId)).toBe(true);
    expect(back.resumeChart('another')).toBe(false);
    expect(envelopes()).toEqual([]);
  });

  it.each(['wrong chart', 'different entry', 'reload', 'access lost'])(
    'drops the Profile return after %s', async kind => {
      sync = true;
      await showChart(true);
      click('/profile/'); leave();
      await page('/profile/', 'profile');
      click('/big-three/#profileChartId=' + (kind === 'wrong chart' ? 'd'.repeat(36) : savedId)); leave();
      await page('/big-three/', 'card');
      if (kind === 'access lost') allowed = false;
      goBack('profile', '/profile/');
      allowed = true;
      await page('/profile/', kind === 'different entry' ? 'replacement' : 'profile',
        kind === 'reload' ? 'reload' : 'back_forward');
      goBack();
      expect((await page('/birth-chart/', 'result', 'back_forward')).resumeChart()).toBe(false);
    });

  it.each(['other destination', 'other entry', 'reload', 'owner change', 'cleared', 'replaced'])(
    'never restores the old chart after %s', async reason => {
      const linked = await linkedPage();
      if (reason === 'cleared') linked.forgetVisit();
      if (reason === 'replaced') linked.rememberVisit({ chart: personal });
      goBack(reason === 'other destination' ? 'blank' : 'result');
      if (reason === 'owner change') device.setItem('zodiacs.account-sync-v2.local-owner.v1', '{}');
      const back = await page('/birth-chart/', reason === 'other entry' ? 'new' : 'result',
        reason === 'reload' ? 'reload' : 'back_forward');
      expect(back.resumeChart()).toBe(false);
      expect(back.visitReading()).toBeNull();
      expect(envelopes()).toEqual([]);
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
    for (const path of ['https://example.org/today/', '/birth-chart/#h=abc', '/assets/image.png', '/registry/', '/api/', '/thesis/', '/archive/']) {
      click(path); leave(); expect(envelopes()).toEqual([]);
    }
    click('/today/', { modifier: true }); leave();
    click('/today/', { target: '_blank' }); leave();
    expect(envelopes()).toEqual([]);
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
    expect([...tab.values.entries()]).toEqual([['zodiacs.visit-current.v1', '']]);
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
    expect(envelopes()).toEqual([]);
  });

  it('gives an envelope no extra time while nobody has been allowed to see it', async () => {
    vi.useFakeTimers();
    sync = true;
    const first = await page('/birth-chart/');
    first.rememberVisit({ chart: personal });
    click('/today/'); leave();
    allowed = false;
    for (const path of ['/today/', '/profile/']) {
      await page(path);
      vi.advanceTimersByTime(16000);
      click(path === '/today/' ? '/profile/' : '/transits/'); leave();
    }
    allowed = true;
    expect((await page('/transits/')).visitReading()).toBeNull();
  });

  it('lets a page woken by the Back button keep only the reading the tab still holds', async () => {
    const woken = () => { const event = new Event('pageshow'); Object.defineProperty(event, 'persisted', { value: true }); return event; };
    // The same module instance stays alive in the back/forward cache.
    const kept = await page('/today/');
    kept.rememberVisit({ chart: personal });
    const keptWindow = window;
    keptWindow.dispatchEvent(woken());
    expect(kept.visitReading()?.chart).toEqual(personal);

    const later = await page('/birth-chart/');
    const corrected = { chart: { ...personal, birth: { ...personal.birth, date: '1991-01-01' } } };
    later.rememberVisit(corrected);
    const laterWindow = window;
    vi.stubGlobal('window', keptWindow);
    keptWindow.dispatchEvent(woken());
    expect(kept.visitReading()).toBeNull();
    // Dropping the old one leaves the newer one current.
    vi.stubGlobal('window', laterWindow);
    laterWindow.dispatchEvent(woken());
    expect(later.visitReading()).toEqual(corrected);

    // Cleared, then calculated again elsewhere: the cleared one stays gone.
    later.forgetVisit();
    const again = await page('/birth-chart/');
    again.rememberVisit({ chart: personal });
    vi.stubGlobal('window', laterWindow);
    laterWindow.dispatchEvent(woken());
    expect(later.visitReading()).toBeNull();
  });

  it('reloads a woken result page once its reading was cleared, and rejects a replaced envelope', async () => {
    const result = await page('/birth-chart/');
    result.rememberVisit({ chart: personal });
    const resultWindow = window;
    const reload = vi.fn();
    vi.stubGlobal('location', Object.assign(Object.create(null), { pathname: '/birth-chart/', origin, reload }));
    tab.setItem('zodiacs.visit-current.v1', '');
    const event = new Event('pageshow'); Object.defineProperty(event, 'persisted', { value: true });
    resultWindow.dispatchEvent(event);
    expect(result.visitReading()).toBeNull();
    expect(reload).toHaveBeenCalledOnce();

    const first = await page('/birth-chart/');
    first.rememberVisit({ chart: personal });
    click('/today/'); leave();
    tab.setItem('zodiacs.visit-current.v1', 'a-newer-reading');
    expect((await page('/today/')).visitReading()).toBeNull();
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
    if (reason === 'malformed') tab.setItem(envelopes()[0]!, '{');
    const dest = await page(reason === 'different page' ? '/profile/' : '/today/');
    expect(dest.visitReading()).toBeNull();
    expect(envelopes()).toEqual([]);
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

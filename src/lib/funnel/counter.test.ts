import { afterEach, describe, expect, it, vi } from 'vitest';
import { countFunnel } from './count';
import {
  FUNNEL_EVENT_PAGES,
  FUNNEL_MEMORY_KEY,
  RETURN_FIRST_DAY,
  RETURN_LAST_DAY,
  countFunnelEvent,
  daysBetween,
  funnelRequest,
  readFunnelMemory,
  type FunnelCounterDeps,
} from './counter';
import { FUNNEL_COUNT_PATH, FUNNEL_EVENTS, type FunnelEvent } from './events';

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
  };
}

type FetchMock = ReturnType<typeof okFetch>;
function okFetch() {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }));
}

function deps(event: FunnelEvent, now: string, storage = memoryStorage(), fetcher: FetchMock = okFetch()): FunnelCounterDeps {
  return { storage, fetcher, path: FUNNEL_EVENT_PAGES[event], now: new Date(now) };
}

const stored = (storage: ReturnType<typeof memoryStorage>) => JSON.parse(storage.values.get(FUNNEL_MEMORY_KEY) ?? 'null');
const settle = () => new Promise((resolve) => setTimeout(resolve, 25));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the funnel counter in the browser', () => {
  it('sends nothing and loads nothing while PUBLIC_FUNNEL_COUNTERS_ENABLED is off', async () => {
    for (const value of [undefined, '', '0', 'true', 'on', ' 1']) {
      if (value === undefined) vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', undefined as unknown as string);
      else vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', value);
      const storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-01', sent: [], firstSave: '2026-12-01', returned: false }) });
      const fetcher = vi.fn();
      vi.stubGlobal('localStorage', storage);
      vi.stubGlobal('fetch', fetcher);
      for (const event of FUNNEL_EVENTS) {
        vi.stubGlobal('location', { pathname: FUNNEL_EVENT_PAGES[event] });
        countFunnel(event);
      }
      await settle();
      expect(fetcher, `switch ${String(value)}`).not.toHaveBeenCalled();
      expect(storage.getItem, `switch ${String(value)}`).not.toHaveBeenCalled();
      expect(storage.setItem, `switch ${String(value)}`).not.toHaveBeenCalled();
    }
  });

  it('sends exactly {"event": word} with no cookie, referrer or query once the switch is on', async () => {
    vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', '1');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-06T09:00:00Z') });
    // Saved on 4 December, so Today on the 6th is the second day: every word may go.
    const storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    const fetcher = okFetch();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('fetch', fetcher);
    for (const event of FUNNEL_EVENTS) {
      vi.stubGlobal('location', { pathname: FUNNEL_EVENT_PAGES[event] });
      countFunnel(event);
      await vi.waitFor(() => expect(fetcher.mock.calls.length).toBe(FUNNEL_EVENTS.indexOf(event) + 1));
    }
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(FUNNEL_EVENTS.map(() => FUNNEL_COUNT_PATH));
    for (const [index, [, init]] of fetcher.mock.calls.entries()) {
      expect(init).toEqual({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: FUNNEL_EVENTS[index] }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        redirect: 'error',
        keepalive: true,
      });
      expect(Object.keys(JSON.parse(String((init as RequestInit).body)))).toEqual(['event']);
    }
    expect(FUNNEL_COUNT_PATH).toBe('/api/funnel/count');
    expect(new URL(FUNNEL_COUNT_PATH, 'https://zodiacs.org').search).toBe('');
  });

  it('sends each word at most once a UTC day, so a refresh never counts twice', () => {
    const storage = memoryStorage();
    const fetcher = okFetch();
    const at = (now: string) => deps('chart_started', now, storage, fetcher);
    expect(countFunnelEvent('chart_started', at('2026-12-04T08:00:00Z'))).toBe(true);
    expect(countFunnelEvent('chart_started', at('2026-12-04T08:00:05Z'))).toBe(false);
    expect(countFunnelEvent('chart_started', at('2026-12-04T23:59:59Z'))).toBe(false);
    expect(countFunnelEvent('chart_completed', { ...at('2026-12-04T23:59:59Z') })).toBe(true);
    // The next UTC day starts again, at midnight UTC whatever the visitor's clock says.
    expect(countFunnelEvent('chart_started', at('2026-12-05T00:00:00Z'))).toBe(true);
    expect(countFunnelEvent('chart_started', at('2026-12-05T18:00:00Z'))).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(stored(storage)).toEqual({ version: 1, day: '2026-12-05', sent: ['chart_started'], firstSave: null, returned: false });
  });

  it('sends each word only from its own page', () => {
    const fetcher = okFetch();
    const elsewhere: [FunnelEvent, string][] = [
      ['chart_started', '/es/birth-chart/'],
      ['chart_started', '/moon-sign/'],
      ['chart_completed', '/rising-sign/'],
      ['chart_saved_local', '/compatibility/'],
      ['chart_saved_local', '/birth-chart/someone-else/'],
      ['profile_opened_with_save', '/es/profile/'],
      ['return_today_d2_d7', '/es/today/'],
      ['return_today_d2_d7', '/today'],
      ['chart_started', ''],
    ];
    for (const [event, path] of elsewhere) {
      const storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-01', sent: [], firstSave: '2026-12-01', returned: false }) });
      expect(countFunnelEvent(event, { ...deps(event, '2026-12-04T10:00:00Z', storage, fetcher), path }), `${event} on ${path}`).toBe(false);
      expect(storage.setItem).not.toHaveBeenCalled();
    }
    expect(fetcher).not.toHaveBeenCalled();
    expect(FUNNEL_EVENT_PAGES).toEqual({
      chart_started: '/birth-chart/',
      chart_completed: '/birth-chart/',
      chart_saved_local: '/birth-chart/',
      profile_opened_with_save: '/profile/',
      return_today_d2_d7: '/today/',
    });
    expect(countFunnelEvent('chart_viewed' as FunnelEvent, { ...deps('chart_started', '2026-12-04T10:00:00Z'), path: '/birth-chart/' })).toBe(false);
  });

  it('counts the return to Today once, on the 2nd to the 7th UTC day after the first save', () => {
    expect([RETURN_FIRST_DAY, RETURN_LAST_DAY]).toEqual([2, 7]);
    const visit = (storage: ReturnType<typeof memoryStorage>, fetcher: FetchMock, event: FunnelEvent, now: string) => (
      countFunnelEvent(event, deps(event, now, storage, fetcher))
    );

    // Day 0 is the UTC day of the first save, even a second before midnight.
    let storage = memoryStorage();
    let fetcher = okFetch();
    expect(visit(storage, fetcher, 'chart_saved_local', '2026-12-04T23:59:59Z')).toBe(true);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-04T23:59:59Z')).toBe(false);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-05T12:00:00Z')).toBe(false);
    expect(visit(storage, fetcher, 'chart_saved_local', '2026-12-05T12:00:00Z')).toBe(true);
    expect(stored(storage).firstSave).toBe('2026-12-04');
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T00:00:00Z')).toBe(true);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T07:00:00Z')).toBe(false);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-07T07:00:00Z')).toBe(false);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-11T07:00:00Z')).toBe(false);
    expect(fetcher.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)).event))
      .toEqual(['chart_saved_local', 'chart_saved_local', 'return_today_d2_d7']);
    expect(stored(storage)).toMatchObject({ firstSave: '2026-12-04', returned: true });

    // The last day of the window counts; the day after it does not, and never will.
    storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    fetcher = okFetch();
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-11T23:59:59Z')).toBe(true);
    storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-12T00:00:00Z')).toBe(false);
    expect(visit(storage, fetcher, 'return_today_d2_d7', '2027-01-04T00:00:00Z')).toBe(false);

    // No save on this browser, a save day still to come (a clock set back), or a damaged day: no return.
    for (const firstSave of [null, '2026-12-20', '2026-02-30', 'yesterday', 7]) {
      storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-01', sent: [], firstSave, returned: false }) });
      expect(visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T12:00:00Z'), String(firstSave)).toBe(false);
    }
    expect(visit(memoryStorage(), fetcher, 'return_today_d2_d7', '2026-12-06T12:00:00Z')).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(daysBetween('2026-12-04', '2026-12-06')).toBe(2);
    expect(daysBetween('2026-12-31', '2027-01-07')).toBe(7);
    expect(daysBetween('2026-12-06', '2026-12-04')).toBe(-2);
    expect(daysBetween('2026-13-01', '2026-12-04')).toBeNull();
  });

  it('keeps only the day, the words sent that day, the first save day and the return flag, and never sends them', () => {
    const storage = memoryStorage();
    const fetcher = okFetch();
    countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:00:00Z', storage, fetcher));
    countFunnelEvent('chart_saved_local', deps('chart_saved_local', '2026-12-04T10:01:00Z', storage, fetcher));
    expect([...storage.values.keys()]).toEqual([FUNNEL_MEMORY_KEY]);
    expect(stored(storage)).toEqual({ version: 1, day: '2026-12-04', sent: ['chart_started', 'chart_saved_local'], firstSave: '2026-12-04', returned: false });
    for (const [, init] of fetcher.mock.calls) {
      const body = String((init as RequestInit).body);
      expect(body).not.toContain('2026-12-04');
      expect(body).not.toContain('firstSave');
    }
  });

  it('writes nothing on a visit that counts nothing', () => {
    const storage = memoryStorage();
    const fetcher = vi.fn();
    expect(countFunnelEvent('return_today_d2_d7', deps('return_today_d2_d7', '2026-12-04T10:00:00Z', storage, fetcher as never))).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends nothing where storage cannot be read or written', () => {
    const fetcher = vi.fn();
    const refusing = {
      getItem: vi.fn(() => { throw new DOMException('denied', 'SecurityError'); }),
      setItem: vi.fn(),
    };
    expect(countFunnelEvent('chart_started', { ...deps('chart_started', '2026-12-04T10:00:00Z'), storage: refusing, fetcher: fetcher as never })).toBe(false);
    const full = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(() => { throw new DOMException('full', 'QuotaExceededError'); }),
    };
    expect(countFunnelEvent('chart_started', { ...deps('chart_started', '2026-12-04T10:00:00Z'), storage: full, fetcher: fetcher as never })).toBe(false);
    expect(countFunnelEvent('chart_started', { ...deps('chart_started', '2026-12-04T10:00:00Z'), storage: null, fetcher: fetcher as never })).toBe(false);
    expect(countFunnelEvent('chart_started', { ...deps('chart_started', '2026-12-04T10:00:00Z'), fetcher: null })).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
    expect(readFunnelMemory(refusing, '2026-12-04')).toBeNull();
  });

  it('drops a failed, refused or offline request without throwing or retrying', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const storage = memoryStorage();
      const offline = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
      expect(countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:00:00Z', storage, offline as never))).toBe(true);
      expect(countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:05:00Z', storage, offline as never))).toBe(false);
      const throwing = vi.fn(() => { throw new TypeError('blocked'); });
      expect(() => countFunnelEvent('chart_completed', deps('chart_completed', '2026-12-04T10:00:00Z', storage, throwing as never))).not.toThrow();
      const refused = vi.fn(async () => new Response('{"error":"busy"}', { status: 429 }));
      expect(countFunnelEvent('chart_saved_local', deps('chart_saved_local', '2026-12-04T10:00:00Z', storage, refused as never))).toBe(true);
      await settle();
      expect(offline).toHaveBeenCalledTimes(1);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
    vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', '1');
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect(() => countFunnel('chart_started')).not.toThrow();
    await settle();
  });

  it('reads a damaged or older record as a fresh day and keeps a real first save day', () => {
    for (const raw of ['{', '[]', '"chart_started"', 'null', JSON.stringify({ version: 2, day: '2026-12-04', sent: ['chart_started'], firstSave: '2026-12-01' })]) {
      const memory = readFunnelMemory({ getItem: () => raw }, '2026-12-04');
      expect(memory, raw).toMatchObject({ version: 1, day: '2026-12-04', sent: [] });
    }
    expect(readFunnelMemory({ getItem: () => JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_started', 'birth_date', 7], firstSave: '2026-12-01', returned: true }) }, '2026-12-04'))
      .toEqual({ version: 1, day: '2026-12-04', sent: ['chart_started'], firstSave: '2026-12-01', returned: true });
    expect(readFunnelMemory({ getItem: () => JSON.stringify({ version: 1, day: '2026-12-03', sent: ['chart_started'], firstSave: null, returned: true }) }, '2026-12-04'))
      .toEqual({ version: 1, day: '2026-12-04', sent: [], firstSave: null, returned: false });
  });

  it('builds the same request for every visitor', () => {
    for (const event of FUNNEL_EVENTS) {
      expect(funnelRequest(event)).toEqual(funnelRequest(event));
      expect(funnelRequest(event).body).toBe(`{"event":"${event}"}`);
      expect(funnelRequest(event)).not.toHaveProperty('mode');
      expect(Buffer.byteLength(String(funnelRequest(event).body))).toBeLessThanOrEqual(36);
    }
  });
});

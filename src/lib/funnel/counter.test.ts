import { afterEach, describe, expect, it, vi } from 'vitest';
import { countFunnel } from './count';
import { CLAIM_TIMEOUT_MS, FUNNEL_MEMORY_KEY, type UpdateFunnelRecord } from './claim-store';
import {
  FUNNEL_EVENT_PAGES,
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
    removeItem: vi.fn((key: string) => { values.delete(key); }),
  };
}

// Queue readwrite transactions on one object store. A request success comes before
// transaction completion, and an aborted put never publishes the tentative value.
function claimDatabase(legacy = memoryStorage(), exists = true) {
  const committed = new Map<string, string>();
  const transactions: (() => void)[] = [];
  let paused = false;
  let failCommit = false;
  let scheduled = false;
  function schedule() {
    if (paused || scheduled || !transactions.length) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      transactions.shift()!();
      schedule();
    });
  }
  const db = {
    close() {},
    transaction(scope: string, mode: string) {
      expect([scope, mode]).toEqual(['claims', 'readwrite']);
      const read = { result: undefined as string | undefined, onsuccess() {} };
      let key = '';
      let pending: string | undefined;
      let aborted = false;
      const tx = {
        oncomplete() {},
        onabort() {},
        abort() { aborted = true; },
        objectStore(name: string) {
          expect(name).toBe(scope);
          return {
            get(id: string) { key = id; return read; },
            put(value: string, id: string) { expect(id).toBe(key); pending = value; },
          };
        },
      };
      transactions.push(() => {
        read.result = committed.get(key);
        read.onsuccess();
        if (aborted || failCommit) {
          failCommit = false;
          return tx.onabort();
        }
        if (pending !== undefined) committed.set(key, pending);
        tx.oncomplete();
      });
      schedule();
      return tx;
    },
  };
  const open = vi.fn(() => {
    let aborted = false;
    let initial: string | undefined;
    const request = {
      result: {
        ...db,
        createObjectStore: () => ({ put(value: string) { initial = value; } }),
      },
      transaction: { abort() { aborted = true; } },
      onupgradeneeded() {}, onsuccess() {}, onerror() {},
    };
    queueMicrotask(() => {
      if (!exists) {
        request.onupgradeneeded();
        if (aborted) return request.onerror();
        exists = true;
        if (initial !== undefined) committed.set('daily', initial);
      }
      request.onsuccess();
    });
    return request;
  });
  vi.stubGlobal('localStorage', legacy);
  vi.stubGlobal('indexedDB', { open });
  return {
    committed, open, transactions,
    abortNextCommit() { failCommit = true; },
    pause() { paused = true; },
    resume() { paused = false; schedule(); },
  };
}

// Here the test delivers each native callback itself, including callbacks from
// an open request that remains queued after the caller has given up.
function pendingDatabase() {
  const read = { result: undefined, onsuccess() {} };
  const store = { get: () => read, put: vi.fn() };
  const tx = { abort: vi.fn(), objectStore: () => store, oncomplete() {}, onabort() {} };
  const db = { createObjectStore: vi.fn(() => store), transaction: vi.fn(() => tx), close: vi.fn(), onversionchange() {} };
  const request = { result: db, transaction: tx, onupgradeneeded() {}, onsuccess() {}, onblocked() {}, onerror() {} };
  vi.stubGlobal('indexedDB', { open: () => request });
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('location', { pathname: '/birth-chart/' });
  const fetcher = okFetch();
  vi.stubGlobal('fetch', fetcher);
  return { db, tx, store, read, request, fetcher };
}

type FetchMock = ReturnType<typeof okFetch>;
function okFetch() {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }));
}

function deps(event: FunnelEvent, now: string, storage = memoryStorage(), fetcher: FetchMock = okFetch()): FunnelCounterDeps {
  const update: UpdateFunnelRecord = async (edit) => {
    const next = edit(storage.getItem(FUNNEL_MEMORY_KEY), null);
    if (next === null) return false;
    storage.setItem(FUNNEL_MEMORY_KEY, next);
    return true;
  };
  return { update, fetcher, path: FUNNEL_EVENT_PAGES[event], now: () => new Date(now) };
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
      const db = claimDatabase(storage);
      vi.stubGlobal('fetch', fetcher);
      for (const event of FUNNEL_EVENTS) {
        vi.stubGlobal('location', { pathname: FUNNEL_EVENT_PAGES[event] });
        countFunnel(event);
      }
      await settle();
      expect(fetcher, `switch ${String(value)}`).not.toHaveBeenCalled();
      expect(storage.getItem, `switch ${String(value)}`).not.toHaveBeenCalled();
      expect(db.open, `switch ${String(value)}`).not.toHaveBeenCalled();
      expect(storage.setItem, `switch ${String(value)}`).not.toHaveBeenCalled();
    }
  });

  it('sends exactly {"event": word} with no cookie, referrer or query once the switch is on', async () => {
    vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', '1');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-06T09:00:00Z') });
    // Saved on 4 December, so Today on the 6th is the second day: every word may go.
    const storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    const fetcher = okFetch();
    claimDatabase(storage, false);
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
        headers: { 'Content-Type': 'application/json; version=2' },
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

  it('keeps simultaneous claims from two tabs atomic without acquiring a Web Lock', async () => {
    const db = claimDatabase();
    db.pause();
    const fetcher = okFetch();
    // Hold tab A inside its transaction. Tab B submits the same word and a
    // different word before A commits. Both tabs share the origin's stores.
    const request = vi.fn();
    vi.stubGlobal('navigator', { locks: { request } });
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    vi.resetModules();
    const tabB = await import('./counter');
    const first = countFunnelEvent('chart_started');
    await vi.waitFor(() => expect(db.transactions).toHaveLength(1));
    const duplicate = tabB.countFunnelEvent('chart_started');
    const other = tabB.countFunnelEvent('chart_completed');
    await vi.waitFor(() => expect(db.transactions).toHaveLength(3));
    expect(request).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
    db.resume();
    expect(await Promise.all([first, duplicate, other])).toEqual([true, false, true]);
    expect(fetcher.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).event))
      .toEqual(['chart_started', 'chart_completed']);
    expect(JSON.parse(db.committed.get('daily')!).sent).toEqual(['chart_started', 'chart_completed']);
  });

  it.each(['blocked', 'timeout'] as const)('abandons a %s open, even if it later upgrades and succeeds', async (reason) => {
    vi.useFakeTimers();
    const { db, tx, store, request, fetcher } = pendingDatabase();
    const result = countFunnelEvent('chart_started');
    if (reason === 'blocked') request.onblocked();
    else vi.advanceTimersByTime(CLAIM_TIMEOUT_MS);
    expect(await result).toBe(false);
    request.onupgradeneeded();
    request.onsuccess();
    expect(tx.abort).toHaveBeenCalled();
    expect(db.createObjectStore).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
    expect(db.close).toHaveBeenCalled();
    expect(store.put).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(['waiting for read', 'waiting for commit', 'upgrading', 'versionchange'] as const)(
    'aborts a pending transaction and drops late callbacks (%s)', async (phase) => {
      vi.useFakeTimers();
      const { db, tx, store, read, request, fetcher } = pendingDatabase();
      const result = countFunnelEvent('chart_started');
      if (phase === 'upgrading') request.onupgradeneeded();
      else request.onsuccess();
      if (phase === 'waiting for commit') read.onsuccess();
      const puts = phase === 'waiting for commit' || phase === 'upgrading' ? 1 : 0;
      expect(store.put).toHaveBeenCalledTimes(puts);
      if (phase === 'versionchange') db.onversionchange();
      else vi.advanceTimersByTime(CLAIM_TIMEOUT_MS);
      expect(await result).toBe(false);
      expect(tx.abort).toHaveBeenCalled();
      expect(db.close).toHaveBeenCalled();
      if (phase === 'upgrading') request.onsuccess();
      else { read.onsuccess(); tx.oncomplete(); }
      expect(store.put).toHaveBeenCalledTimes(puts);
      expect(fetcher).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('checks the deadline even when the queued read runs before the timeout callback', async () => {
    vi.useFakeTimers();
    const { request, read, store, fetcher } = pendingDatabase();
    const result = countFunnelEvent('chart_started');
    request.onsuccess();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + CLAIM_TIMEOUT_MS);
    try {
      read.onsuccess();
      expect(await result).toBe(false);
      expect(store.put).not.toHaveBeenCalled();
      expect(fetcher).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
    }
  });

  it.each(['open denied', 'open failed', 'legacy storage denied'] as const)('fails closed when browser storage fails (%s)', async (failure) => {
    const { request, read, store, fetcher } = pendingDatabase();
    const deny = () => { throw new DOMException('denied', 'SecurityError'); };
    if (failure === 'open denied') vi.stubGlobal('indexedDB', { open: deny });
    if (failure === 'legacy storage denied') vi.stubGlobal('localStorage', { getItem: deny });
    const result = countFunnelEvent('chart_started');
    if (failure === 'open failed') request.onerror();
    if (failure === 'legacy storage denied') { request.onsuccess(); read.onsuccess(); }
    expect(await result).toBe(false);
    expect(store.put).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(['before the claim', 'after the put'] as const)('sends only the new submission when UTC midnight passes %s', async (when) => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-04T23:59:59Z') });
    const { request, read, tx, store, fetcher } = pendingDatabase();
    const delayed = countFunnelEvent('chart_started');
    request.onsuccess();
    if (when === 'after the put') read.onsuccess();
    vi.setSystemTime(new Date('2026-12-05T00:00:00Z'));
    if (when === 'before the claim') read.onsuccess();
    tx.oncomplete();
    expect(await delayed).toBe(false);
    expect(store.put).toHaveBeenCalledTimes(when === 'before the claim' ? 0 : 1);

    const db = claimDatabase();
    if (store.put.mock.calls.length) db.committed.set('daily', store.put.mock.calls[0][0]);
    expect(await countFunnelEvent('chart_started')).toBe(true);
    expect(await countFunnelEvent('chart_started')).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]?.body).toBe('{"event":"chart_started"}');
    expect(JSON.parse(db.committed.get('daily')!).day).toBe('2026-12-05');
  });

  it('retains the event day while the page loads the counter module', async () => {
    vi.stubEnv('PUBLIC_FUNNEL_COUNTERS_ENABLED', '1');
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-04T23:59:59Z') });
    const db = claimDatabase();
    const fetcher = okFetch();
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    countFunnel('chart_started');
    vi.setSystemTime(new Date('2026-12-05T00:00:00Z'));
    await vi.dynamicImportSettled();
    expect(db.committed.size).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
    countFunnel('chart_started');
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  });

  it('drops a dispatch that resumes after the claim deadline', async () => {
    vi.useFakeTimers();
    const { request, read, tx, fetcher } = pendingDatabase();
    const result = countFunnelEvent('chart_started');
    request.onsuccess();
    read.onsuccess();
    tx.oncomplete();
    vi.advanceTimersByTime(CLAIM_TIMEOUT_MS);
    expect(await result).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends only after a committed claim, even when a write aborts after its put', async () => {
    const db = claimDatabase();
    const fetcher = okFetch();
    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    vi.stubGlobal('fetch', fetcher);
    db.abortNextCommit();
    expect(await countFunnelEvent('chart_started')).toBe(false);
    expect(db.committed.size).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
    expect(await countFunnelEvent('chart_started')).toBe(true);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('consumes a failed D2 return without retrying on D3', async () => {
    const storage = memoryStorage();
    const offline = vi.fn(async () => { throw new TypeError('offline'); });
    await countFunnelEvent('chart_saved_local', deps('chart_saved_local', '2026-12-01', storage));
    expect(await countFunnelEvent('return_today_d2_d7', deps('return_today_d2_d7', '2026-12-03', storage, offline))).toBe(true);
    expect(await countFunnelEvent('return_today_d2_d7', deps('return_today_d2_d7', '2026-12-04', storage, offline))).toBe(false);
    expect(offline).toHaveBeenCalledTimes(1);
  });

  it('sends each word at most once a UTC day, so a refresh never counts twice', async () => {
    const storage = memoryStorage();
    const fetcher = okFetch();
    const at = (now: string) => deps('chart_started', now, storage, fetcher);
    expect(await countFunnelEvent('chart_started', at('2026-12-04T08:00:00Z'))).toBe(true);
    expect(await countFunnelEvent('chart_started', at('2026-12-04T08:00:05Z'))).toBe(false);
    expect(await countFunnelEvent('chart_started', at('2026-12-04T23:59:59Z'))).toBe(false);
    expect(await countFunnelEvent('chart_completed', { ...at('2026-12-04T23:59:59Z') })).toBe(true);
    // The next UTC day starts again, at midnight UTC whatever the visitor's clock says.
    expect(await countFunnelEvent('chart_started', at('2026-12-05T00:00:00Z'))).toBe(true);
    expect(await countFunnelEvent('chart_started', at('2026-12-04T23:59:59Z'))).toBe(false);
    expect(await countFunnelEvent('chart_started', at('2026-12-05T18:00:00Z'))).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(stored(storage)).toEqual({ version: 1, day: '2026-12-05', sent: ['chart_started'], firstSave: null, returned: false });
  });

  it('sends each word only from its own page', async () => {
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
      expect(await countFunnelEvent(event, { ...deps(event, '2026-12-04T10:00:00Z', storage, fetcher), path }), `${event} on ${path}`).toBe(false);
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
    expect(await countFunnelEvent('chart_viewed' as FunnelEvent, { ...deps('chart_started', '2026-12-04T10:00:00Z'), path: '/birth-chart/' })).toBe(false);
  });

  it('counts the return to Today once, on the 2nd to the 7th UTC day after the first save', async () => {
    expect([RETURN_FIRST_DAY, RETURN_LAST_DAY]).toEqual([2, 7]);
    const visit = (storage: ReturnType<typeof memoryStorage>, fetcher: FetchMock, event: FunnelEvent, now: string) => (
      countFunnelEvent(event, deps(event, now, storage, fetcher))
    );

    // Day 0 is the UTC day of the first save, even a second before midnight.
    let storage = memoryStorage();
    let fetcher = okFetch();
    expect(await visit(storage, fetcher, 'chart_saved_local', '2026-12-04T23:59:59Z')).toBe(true);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-04T23:59:59Z')).toBe(false);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-05T12:00:00Z')).toBe(false);
    expect(await visit(storage, fetcher, 'chart_saved_local', '2026-12-05T12:00:00Z')).toBe(true);
    expect(stored(storage).firstSave).toBe('2026-12-04');
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T00:00:00Z')).toBe(true);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T07:00:00Z')).toBe(false);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-07T07:00:00Z')).toBe(false);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-11T07:00:00Z')).toBe(false);
    expect(fetcher.mock.calls.map(([, init]) => JSON.parse(String((init as RequestInit).body)).event))
      .toEqual(['chart_saved_local', 'chart_saved_local', 'return_today_d2_d7']);
    expect(stored(storage)).toMatchObject({ firstSave: '2026-12-04', returned: true });

    // The last day of the window counts; the day after it does not, and never will.
    storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    fetcher = okFetch();
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-11T23:59:59Z')).toBe(true);
    storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_saved_local'], firstSave: '2026-12-04', returned: false }) });
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-12T00:00:00Z')).toBe(false);
    expect(await visit(storage, fetcher, 'return_today_d2_d7', '2027-01-04T00:00:00Z')).toBe(false);

    // No save on this browser, a save day still to come (a clock set back), or a damaged day: no return.
    for (const firstSave of [null, '2026-12-20', '2026-02-30', 'yesterday', 7]) {
      storage = memoryStorage({ [FUNNEL_MEMORY_KEY]: JSON.stringify({ version: 1, day: '2026-12-01', sent: [], firstSave, returned: false }) });
      expect(await visit(storage, fetcher, 'return_today_d2_d7', '2026-12-06T12:00:00Z'), String(firstSave)).toBe(false);
    }
    expect(await visit(memoryStorage(), fetcher, 'return_today_d2_d7', '2026-12-06T12:00:00Z')).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(daysBetween('2026-12-04', '2026-12-06')).toBe(2);
    expect(daysBetween('2026-12-31', '2027-01-07')).toBe(7);
    expect(daysBetween('2026-12-06', '2026-12-04')).toBe(-2);
    expect(daysBetween('2026-13-01', '2026-12-04')).toBeNull();
  });

  it('keeps only the day, the words sent that day, the first save day and the return flag, and never sends them', async () => {
    const storage = memoryStorage();
    const fetcher = okFetch();
    await countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:00:00Z', storage, fetcher));
    await countFunnelEvent('chart_saved_local', deps('chart_saved_local', '2026-12-04T10:01:00Z', storage, fetcher));
    expect([...storage.values.keys()]).toEqual([FUNNEL_MEMORY_KEY]);
    expect(stored(storage)).toEqual({ version: 1, day: '2026-12-04', sent: ['chart_started', 'chart_saved_local'], firstSave: '2026-12-04', returned: false });
    for (const [, init] of fetcher.mock.calls) {
      const body = String((init as RequestInit).body);
      expect(body).not.toContain('2026-12-04');
      expect(body).not.toContain('firstSave');
    }
  });

  it('leaves storage untouched on a first visit to Today and preserves legacy claims when migrating', async () => {
    const legacy = memoryStorage();
    const db = claimDatabase(legacy, false);
    vi.stubGlobal('fetch', okFetch());
    vi.stubGlobal('location', { pathname: '/today/' });
    expect(await countFunnelEvent('return_today_d2_d7')).toBe(false);
    expect(db.committed.size).toBe(0);
    expect(legacy.removeItem).not.toHaveBeenCalled();

    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    const day = new Date().toISOString().slice(0, 10);
    legacy.setItem(FUNNEL_MEMORY_KEY, JSON.stringify({ version: 1, day, sent: ['chart_started'], firstSave: day, returned: true }));
    expect(await countFunnelEvent('chart_started')).toBe(false);
    expect(legacy.removeItem).not.toHaveBeenCalled();
    expect(await countFunnelEvent('chart_completed')).toBe(true);
    expect(JSON.parse(db.committed.get('daily')!)).toEqual({ version: 1, day, sent: ['chart_started', 'chart_completed'], firstSave: day, returned: true });
    // An older tab still sees its original claim after the new tab commits.
    expect(stored(legacy).sent).toEqual(['chart_started']);
    expect(legacy.removeItem).not.toHaveBeenCalled();
  });

  it('honors legacy markers alongside a database that another tab already created', async () => {
    const day = '2026-12-04';
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(day) });
    const legacy = memoryStorage();
    const db = claimDatabase(legacy);
    const fetcher = okFetch();
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('location', { pathname: '/birth-chart/' });
    expect(await countFunnelEvent('chart_completed')).toBe(true);
    // The localStorage-only tab claims an event after the IDB tab initialized.
    const oldRecord = JSON.stringify({ version: 1, day, sent: ['chart_started'], firstSave: '2026-12-01', returned: true });
    legacy.setItem(FUNNEL_MEMORY_KEY, oldRecord);
    expect(await countFunnelEvent('chart_started')).toBe(false);
    expect(await countFunnelEvent('chart_saved_local')).toBe(true);
    expect(legacy.getItem(FUNNEL_MEMORY_KEY)).toBe(oldRecord);
    expect(JSON.parse(db.committed.get('daily')!)).toEqual({
      version: 1, day, sent: ['chart_started', 'chart_completed', 'chart_saved_local'], firstSave: '2026-12-01', returned: true,
    });
    vi.stubGlobal('location', { pathname: '/today/' });
    expect(await countFunnelEvent('return_today_d2_d7')).toBe(false);
    expect(fetcher.mock.calls.map(([, init]) => init?.body)).toEqual(['{"event":"chart_completed"}', '{"event":"chart_saved_local"}']);
  });

  it('writes nothing on a visit that counts nothing', async () => {
    const storage = memoryStorage();
    const fetcher = vi.fn();
    expect(await countFunnelEvent('return_today_d2_d7', deps('return_today_d2_d7', '2026-12-04T10:00:00Z', storage, fetcher as never))).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('sends nothing where storage cannot be read or written', async () => {
    const fetcher = vi.fn();
    const input = deps('chart_started', '2026-12-04T10:00:00Z', memoryStorage(), fetcher as never);
    const update = async () => { throw new DOMException('denied', 'SecurityError'); };
    expect(await countFunnelEvent('chart_started', { ...input, update })).toBe(false);
    expect(await countFunnelEvent('chart_started', { ...input, update: async () => false })).toBe(false);
    expect(await countFunnelEvent('chart_started', { ...input, fetcher: null })).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('drops a failed, refused or offline request without throwing or retrying', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      const storage = memoryStorage();
      const offline = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
      expect(await countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:00:00Z', storage, offline as never))).toBe(true);
      expect(await countFunnelEvent('chart_started', deps('chart_started', '2026-12-04T10:05:00Z', storage, offline as never))).toBe(false);
      const throwing = vi.fn(() => { throw new TypeError('blocked'); });
      expect(await countFunnelEvent('chart_completed', deps('chart_completed', '2026-12-04T10:00:00Z', storage, throwing as never))).toBe(false);
      const refused = vi.fn(async () => new Response('{"error":"busy"}', { status: 429 }));
      expect(await countFunnelEvent('chart_saved_local', deps('chart_saved_local', '2026-12-04T10:00:00Z', storage, refused as never))).toBe(true);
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
      const memory = readFunnelMemory(raw, '2026-12-04');
      expect(memory, raw).toMatchObject({ version: 1, day: '2026-12-04', sent: [] });
    }
    expect(readFunnelMemory(JSON.stringify({ version: 1, day: '2026-12-04', sent: ['chart_started', 'birth_date', 7], firstSave: '2026-12-01', returned: true }), '2026-12-04'))
      .toEqual({ version: 1, day: '2026-12-04', sent: ['chart_started'], firstSave: '2026-12-01', returned: true });
    expect(readFunnelMemory(JSON.stringify({ version: 1, day: '2026-12-03', sent: ['chart_started'], firstSave: null, returned: true }), '2026-12-04'))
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

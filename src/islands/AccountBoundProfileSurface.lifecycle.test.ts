import { readFileSync } from 'node:fs';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { parseFragment } from 'parse5';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthChangeEvent } from '@supabase/supabase-js';
import { ACCOUNT_V2_PROFILE_ACCESS_KEY } from '../lib/account-v2/profile-access';
import { ACCOUNT_BOUNDARY_PROFILE_KEYS } from '../lib/account-v2/profile-boundary';
import {
  ACCOUNT_V2_LOCAL_OWNER_KEY,
  ACCOUNT_V2_RETAINED_OWNER_KEY,
} from '../lib/account-v2/storage-identity';

/**
 * The /profile/ account gate (ZOD-422) against a model of Supabase's
 * GoTrueClient, the exact pre-hydration reader Base.astro inlines and, where
 * a test starts it, the real profile access bootstrap. The model keeps the
 * auth-js 2.x behaviour the gate depends on:
 *
 * - INITIAL_SESSION goes to each new subscriber alone once the client has
 *   initialized, carrying the stored session, or null when reading it fails;
 * - recovering a stored session during initialization, and again each time
 *   the tab is shown, tells every subscriber registered by then SIGNED_IN,
 *   and later changes (a token refresh, a sign-out) reach every subscriber;
 * - getSession() reads the same storage and rejects when the read fails.
 *
 * Every account id is synthetic.
 */
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

type FakeSession = { user: { id: string } } | null;
type AuthListener = (session: FakeSession, event?: AuthChangeEvent) => void;

const hooks = vi.hoisted(() => ({
  states: [] as unknown[],
  stateIndex: 0,
  runMountEffect: false,
  cleanups: [] as Array<() => void>,
  instance: 0,
  mounted: false,
  /** Every value given to the gate's access state, and whether its island was still mounted. */
  commits: [] as Array<{ access: unknown; live: boolean }>,
}));

vi.mock('preact/hooks', () => ({
  useState: <T,>(initial: T) => {
    const states = hooks.states;
    const instance = hooks.instance;
    const index = hooks.stateIndex++;
    if (index === states.length) states.push(initial);
    const set = (next: T) => {
      states[index] = next;
      if (index === 0) hooks.commits.push({ access: next, live: hooks.mounted && hooks.instance === instance });
    };
    return [states[index] as T, set] as const;
  },
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
    // Only the mount effect (the auth gate) runs; the others follow `access`.
    if (hooks.runMountEffect && Array.isArray(deps) && deps.length === 0) {
      hooks.runMountEffect = false;
      const cleanup = effect();
      if (typeof cleanup === 'function') hooks.cleanups.push(cleanup);
    }
  },
}));

vi.mock('./ProfileDashboard', () => ({ default: () => h('section', { id: 'dashboard' }) }));
vi.mock('./ProfileManager', () => ({ default: () => h('section', { id: 'manager' }) }));
vi.mock('../lib/profile/saved-record-flags', () => ({
  savedRecordsEnabled: () => false,
  savedRecordsRetainedOnDevice: async () => false,
}));

const auth = vi.hoisted(() => {
  const model = {
    configured: true,
    /** The sync module throws when the gate first calls it. */
    moduleFails: false,
    /** The Supabase session the browser's storage holds. */
    stored: null as FakeSession,
    /** Session reads fail, as when an expired token cannot be refreshed offline. */
    readFails: false,
    /** Reading storage itself throws: no replay is sent and getSession() rejects. */
    storageThrows: false,
    initialized: false,
    initWaiters: [] as Array<() => void>,
    /** When set, replays read storage at once but are delivered only after it resolves. */
    replayGate: null as Promise<void> | null,
    /** When set, the next getSession() settles through this instead. */
    pendingRead: null as Promise<FakeSession> | null,
    listeners: new Map<number, AuthListener>(),
    nextId: 1,
    listenerErrors: [] as unknown[],
    reset() {
      model.configured = true;
      model.moduleFails = false;
      model.stored = null;
      model.readFails = false;
      model.storageThrows = false;
      model.initialized = false;
      model.initWaiters = [];
      model.replayGate = null;
      model.pendingRead = null;
      model.listeners = new Map();
      model.nextId = 1;
      model.listenerErrors = [];
    },
    ready(): Promise<void> {
      return model.initialized
        ? Promise.resolve()
        : new Promise<void>((resolve) => { model.initWaiters.push(resolve); });
    },
    /** `_initialize()`: a recovered session is announced to the subscribers registered so far. */
    initialize() {
      if (model.stored) model.notify('SIGNED_IN', model.stored);
      model.initialized = true;
      for (const resolve of model.initWaiters.splice(0)) resolve();
    },
    /** `_onVisibilityChanged()`: each time the tab is shown, a stored session is recovered as SIGNED_IN. */
    showTab() {
      if (model.stored) model.notify('SIGNED_IN', model.stored);
    },
    /** `onAuthStateChange()`: registers, then replays INITIAL_SESSION to this subscriber alone. */
    subscribe(listener: AuthListener): () => void {
      const id = model.nextId;
      model.nextId += 1;
      model.listeners.set(id, listener);
      void (async () => {
        await model.ready();
        await Promise.resolve();
        if (model.storageThrows) return;
        const replayed = model.readFails ? null : model.stored;
        if (model.replayGate) await model.replayGate;
        const current = model.listeners.get(id);
        if (!current) return;
        try {
          current(replayed, 'INITIAL_SESSION');
        } catch (error) {
          // auth-js replays null to a subscriber that threw on the session.
          model.listenerErrors.push(error);
          model.listeners.get(id)?.(null, 'INITIAL_SESSION');
        }
      })();
      return () => { model.listeners.delete(id); };
    },
    async getSession(): Promise<FakeSession> {
      await model.ready();
      const pending = model.pendingRead;
      if (pending) {
        model.pendingRead = null;
        return pending;
      }
      await Promise.resolve();
      if (model.storageThrows || model.readFails) throw new Error('session read failed');
      return model.stored;
    },
    /** `_notifyAllSubscribers()`, in this tab or from another tab's broadcast. */
    notify(event: AuthChangeEvent, session: FakeSession) {
      for (const listener of [...model.listeners.values()]) {
        try {
          listener(session, event);
        } catch (error) {
          model.listenerErrors.push(error);
        }
      }
    },
  };
  return model;
});

// Every behaviour is read from the model when called, so each test sets it afresh.
vi.mock('../lib/profile/sync', () => ({
  isSupabaseConfigured: () => {
    if (auth.moduleFails) throw new Error('sync module failed');
    return auth.configured;
  },
  getSyncSession: () => auth.getSession(),
  onSyncAuthChange: (listener: AuthListener) => auth.subscribe(listener),
}));

class MemoryStorage {
  readonly values = new Map<string, string>();
  get length() { return this.values.size; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

let local: MemoryStorage;
let session: MemoryStorage;
let stopBootstrap: (() => void) | null;
/** Shared (read lease) lock requests this tab made, and how many it holds now. */
const locks = { shared: 0, held: 0 };

/** Runs the exact pre-hydration reader from Base.astro against these stores. */
function installBaseReader(win: object) {
  const base = readFileSync(new URL('../layouts/Base.astro', import.meta.url), 'utf8');
  const start = base.indexOf('profileRetainedOwnerKey: ACCOUNT_V2_RETAINED_OWNER_KEY,');
  const open = base.indexOf('}}>', start) + 3;
  const body = base.slice(open, base.indexOf('</script>', open));
  expect(body).toContain('window.zodiacsProfileAccess = Object.freeze');
  new Function('window', 'localStorage', 'sessionStorage', 'profileAccessKey', 'profileOwnerKey', 'profileRetainedOwnerKey', body)(
    win, local, session, ACCOUNT_V2_PROFILE_ACCESS_KEY, ACCOUNT_V2_LOCAL_OWNER_KEY, ACCOUNT_V2_RETAINED_OWNER_KEY,
  );
}

const reader = () => (window as unknown as {
  zodiacsProfileAccess: { canRead(): boolean; activateLease(): void; revokeLease(): void };
}).zodiacsProfileAccess;
const sessionOf = (accountId: string): FakeSession => ({ user: { id: accountId } });
const grantInSession = () => JSON.parse(session.getItem(ACCOUNT_V2_PROFILE_ACCESS_KEY) ?? 'null');
const access = () => hooks.states[0];
const accessHistory = () => hooks.commits.map((commit) => commit.access);
const staleCommits = () => hooks.commits.filter((commit) => !commit.live);

function saveCharts() {
  local.setItem(ACCOUNT_BOUNDARY_PROFILE_KEYS[0], JSON.stringify({ version: 1, charts: [{ id: 'c1' }] }));
}
function ownBy(accountId: string) {
  local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId }));
}
function retainFor(accountId: string) {
  local.setItem(ACCOUNT_V2_RETAINED_OWNER_KEY, JSON.stringify({ version: 1, accountId }));
}

/** Grants this tab as the bootstrap does, for gate tests that leave the bootstrap out. */
function grant(mode: 'unowned' | 'account' | 'retained', accountId?: string) {
  session.setItem(ACCOUNT_V2_PROFILE_ACCESS_KEY, JSON.stringify(
    mode === 'unowned' ? { version: 1, mode } : { version: 1, mode, accountId },
  ));
  reader().activateLease();
  window.dispatchEvent(new Event('zodiacs:profile-access'));
}

/** Revokes this tab's grant as the bootstrap does when it evaluates afresh. */
function revokeGrant() {
  reader().revokeLease();
  session.removeItem(ACCOUNT_V2_PROFILE_ACCESS_KEY);
  window.dispatchEvent(new Event('zodiacs:profile-access'));
}

/**
 * Opens a form on the shown profile and watches it from now on. The form and
 * its draft are lost when the gate stops showing the surface, which unmounts
 * it, or when a revocation reaches the surface's islands, which scrub what
 * they show (useProfileAccessGeneration, useProfile).
 */
function openForm() {
  expect(access()).toBe('visible');
  const from = hooks.commits.length;
  const sharedFrom = locks.shared;
  const heard: boolean[] = [];
  const onAccess = () => { heard.push(reader().canRead()); };
  window.addEventListener('zodiacs:profile-access', onAccess);
  const commits = () => hooks.commits.slice(from).map((commit) => commit.access);
  return {
    commits,
    /** Whether this tab could read at each access announcement since the form opened. */
    announcements: () => [...heard],
    /** Read leases this tab asked for since the form opened. */
    leaseRequests: () => locks.shared - sharedFrom,
    intact: () => access() === 'visible'
      && commits().every((value) => value === 'visible')
      && heard.every(Boolean),
  };
}

function holdNextRead() {
  let resolve!: (value: FakeSession) => void;
  let reject!: (error: unknown) => void;
  auth.pendingRead = new Promise<FakeSession>((settle, fail) => { resolve = settle; reject = fail; });
  // A rejection the gate never reads must not surface as unhandled.
  auth.pendingRead.catch(() => {});
  return { resolve, reject };
}

function holdReplays() {
  let release!: () => void;
  auth.replayGate = new Promise<void>((open) => { release = open; });
  return { release };
}

async function settle(rounds = 8) {
  for (let index = 0; index < rounds; index += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

type SurfaceModule = typeof import('./AccountBoundProfileSurface');
type BootstrapModule = typeof import('../lib/account-v2/profile-access-bootstrap');
let surfaceModule: SurfaceModule;
let bootstrapModule: BootstrapModule;

// Loaded once: neither module keeps state between tests beyond the running
// bootstrap, which every test stops.
beforeAll(async () => {
  surfaceModule = await import('./AccountBoundProfileSurface');
  bootstrapModule = await import('../lib/account-v2/profile-access-bootstrap');
}, 60_000);

function startBootstrap() {
  stopBootstrap = bootstrapModule.startProfileAccessBootstrap();
}

/** Mounts the island synchronously: its mount effect runs before this returns. */
function render(Surface: SurfaceModule['default']) {
  hooks.instance += 1;
  hooks.states = [];
  hooks.stateIndex = 0;
  hooks.runMountEffect = true;
  hooks.mounted = true;
  Surface({});
}

/** Render the mounted gate's current state without resubscribing either listener. */
function profileDOM() {
  hooks.stateIndex = 0;
  return parseFragment(renderToString(h(surfaceModule.default, { locale: 'en' }))).childNodes;
}

function unmount() {
  hooks.mounted = false;
  while (hooks.cleanups.length > 0) hooks.cleanups.pop()?.();
}

async function mountSurface() {
  render(surfaceModule.default);
  await settle();
}

beforeEach(() => {
  hooks.states = [];
  hooks.cleanups = [];
  hooks.mounted = false;
  hooks.commits = [];
  auth.reset();
  stopBootstrap = null;
  local = new MemoryStorage();
  session = new MemoryStorage();
  const attributes = new Set(['data-account-sync-v2']);
  const win = Object.assign(new EventTarget(), { localStorage: local, sessionStorage: session });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', {
    documentElement: {
      hasAttribute: (name: string) => attributes.has(name),
      toggleAttribute: (name: string, force?: boolean) => {
        const next = force ?? !attributes.has(name);
        if (next) attributes.add(name);
        else attributes.delete(name);
        return next;
      },
    },
  });
  locks.shared = 0;
  locks.held = 0;
  vi.stubGlobal('navigator', {
    locks: {
      request: async (_name: string, options: { mode?: string }, callback: () => unknown) => {
        if (options?.mode !== 'shared') return callback();
        locks.shared += 1;
        locks.held += 1;
        try {
          return await callback();
        } finally {
          locks.held -= 1;
        }
      },
    },
  });
  installBaseReader(win);
});

afterEach(async () => {
  unmount();
  stopBootstrap?.();
  stopBootstrap = null;
  // Let work the test set in motion finish against this test's stubs.
  await settle();
  vi.unstubAllGlobals();
});

describe('ZOD-422: the gate decides on its own INITIAL_SESSION after the bootstrap has granted', () => {
  it('shows a signed-out visitor’s saved charts', async () => {
    saveCharts();
    startBootstrap();
    auth.initialize();
    await settle();
    // The bootstrap heard its own replay and granted before the gate subscribed.
    expect(grantInSession()).toEqual({ version: 1, mode: 'unowned' });
    expect(reader().canRead()).toBe(true);

    await mountSurface();
    expect(access()).toBe('visible');
    expect(staleCommits()).toEqual([]);
  });

  it('shows the charts of the signed-in account that owns this browser', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    expect(grantInSession()).toEqual({ version: 1, mode: 'account', accountId: A });

    await mountSurface();
    expect(access()).toBe('visible');
  });

  it('decides with the bootstrap when both subscribe while the client is still initializing', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    await mountSurface();
    expect(auth.listeners.size).toBe(2);
    expect(access()).toBe('checking');

    // Both hear the recovered session as SIGNED_IN, then their own replays.
    auth.initialize();
    expect(access()).toBe('withheld');
    await settle();
    expect(access()).toBe('visible');
  });

  it('never shows charts another account owns', async () => {
    saveCharts();
    ownBy(B);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    await mountSurface();
    expect(reader().canRead()).toBe(false);
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });

  it('never shows guest charts to a signed-in account before the hand-off', async () => {
    saveCharts();
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    await mountSurface();
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });
});

describe('auth transitions with the real bootstrap', () => {
  it('withholds through a quick sign-in and sign-out, and shows the guest charts again only after the new grant', async () => {
    saveCharts();
    startBootstrap();
    auth.initialize();
    await settle();
    await mountSurface();
    expect(access()).toBe('visible');

    hooks.commits = [];
    auth.stored = sessionOf(A);
    auth.notify('SIGNED_IN', auth.stored);
    expect(access()).toBe('withheld');
    auth.stored = null;
    const signedOutAt = hooks.commits.length;
    auth.notify('SIGNED_OUT', null);
    expect(access()).toBe('withheld');
    await settle();

    expect(access()).toBe('visible');
    expect(grantInSession()).toEqual({ version: 1, mode: 'unowned' });
    expect(accessHistory().slice(0, signedOutAt)).not.toContain('visible');
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
  });

  it('keeps the account’s charts shown through a token refresh, which the bootstrap keeps the lease for', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    await mountSurface();
    expect(access()).toBe('visible');

    hooks.commits = [];
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(access()).toBe('visible');
    await settle();
    expect(access()).toBe('visible');
    expect(accessHistory()).not.toContain('withheld');
  });

  it('withholds an account’s charts for good when another tab switches to a different account', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    await mountSurface();
    expect(access()).toBe('visible');

    hooks.commits = [];
    auth.stored = sessionOf(B);
    auth.notify('SIGNED_IN', auth.stored);
    expect(access()).toBe('withheld');
    await settle();
    expect(reader().canRead()).toBe(false);
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });

  it('keeps an account’s charts withheld when another tab signed out before its broadcast arrived', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    expect(grantInSession()).toEqual({ version: 1, mode: 'account', accountId: A });

    // The other tab cleared the shared session; this tab has not heard yet.
    auth.stored = null;
    await mountSurface();
    expect(reader().canRead()).toBe(true);
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');

    auth.notify('SIGNED_OUT', null);
    await settle();
    expect(reader().canRead()).toBe(false);
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });

  it('shows charts their owner kept on this device once the bootstrap hears that other tab’s sign-out', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();

    // The other tab signed out keeping this device's charts: it marked them
    // kept and cleared the shared session before its broadcast arrived here.
    retainFor(A);
    auth.stored = null;
    await mountSurface();
    expect(access()).toBe('withheld');

    auth.notify('SIGNED_OUT', null);
    await settle();
    expect(grantInSession()).toEqual({ version: 1, mode: 'retained', accountId: A });
    expect(access()).toBe('visible');
  });

  it('shows the charts after a remount, which hears its own replay', async () => {
    saveCharts();
    startBootstrap();
    auth.initialize();
    await settle();
    const Surface = surfaceModule.default;
    render(Surface);
    await settle();
    expect(access()).toBe('visible');

    unmount();
    expect(auth.listeners.size).toBe(1);
    render(Surface);
    await settle();
    expect(access()).toBe('visible');
    expect(auth.listeners.size).toBe(2);
    expect(staleCommits()).toEqual([]);
  });
});

describe('the same signed-in account again keeps its profile mounted, and nothing else does', () => {
  /** The signed-in owner's charts, shown by the gate over the real bootstrap. */
  async function showOwnersCharts({ gateFirst = false } = {}) {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    if (gateFirst) {
      // Subscribed first, the gate hears every later event before the bootstrap.
      auth.initialize();
      await mountSurface();
      startBootstrap();
    } else {
      startBootstrap();
      auth.initialize();
      await settle();
      await mountSurface();
    }
    await settle();
    expect(access()).toBe('visible');
    expect(locks.held).toBe(1);
  }

  const unreadableSession = () => ({
    user: new Proxy({}, { get() { throw new Error('user not available'); } }),
  }) as unknown as FakeSession;

  it('keeps it mounted through a token refresh, with a form open, on the same lease', async () => {
    await showOwnersCharts();
    const form = openForm();
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(form.intact()).toBe(true);
    await settle();
    expect(form.intact()).toBe(true);
    expect(form.announcements()).toEqual([]);
    expect(form.leaseRequests()).toBe(0);
    expect(locks.held).toBe(1);
    expect(reader().canRead()).toBe(true);
    expect(grantInSession()).toEqual({ version: 1, mode: 'account', accountId: A });
  });

  it('keeps it mounted through the session auth-js recovers each time the tab is shown again', async () => {
    await showOwnersCharts();
    const form = openForm();
    for (let round = 0; round < 3; round += 1) {
      auth.showTab();
      expect(form.intact()).toBe(true);
      auth.notify('TOKEN_REFRESHED', sessionOf(A));
      expect(form.intact()).toBe(true);
      await settle();
    }
    expect(form.intact()).toBe(true);
    expect(form.announcements()).toEqual([]);
    expect(form.leaseRequests()).toBe(0);
    expect(locks.held).toBe(1);
  });

  it('keeps it mounted when the gate hears the event before the bootstrap', async () => {
    await showOwnersCharts({ gateFirst: true });
    const form = openForm();
    auth.showTab();
    expect(form.intact()).toBe(true);
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(form.intact()).toBe(true);
    await settle();
    expect(form.intact()).toBe(true);
    expect(form.announcements()).toEqual([]);
    expect(form.leaseRequests()).toBe(0);
  });

  it('shows the charts at once when the event reaches a gate still waiting on its replay and read', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    startBootstrap();
    auth.initialize();
    await settle();
    expect(reader().canRead()).toBe(true);

    const replay = holdReplays();
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('checking');

    // The bootstrap keeps its lease and announces nothing, so this event is
    // the only word the gate gets; withholding on it would wait for good.
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(access()).toBe('visible');
    replay.release();
    read.resolve(sessionOf(A));
    await settle();
    expect(access()).toBe('visible');
    expect(accessHistory()).toEqual(['visible']);
  });

  it.each([
    ['the bootstrap hears it first', false],
    ['the gate hears it first', true],
  ])('withholds at once and for good when the tab is shown again signed in as another account (%s)', async (_order, gateFirst) => {
    await showOwnersCharts({ gateFirst });
    const form = openForm();
    // Another tab signed in as B; this tab recovers that session when shown.
    auth.stored = sessionOf(B);
    auth.showTab();
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(grantInSession()).toBeNull();
    await settle();
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(form.intact()).toBe(false);
    expect(form.commits()).not.toContain('visible');
    expect(locks.held).toBe(0);
  });

  it.each([
    ['a sign-out here or in another tab', 'SIGNED_OUT'],
    ['a token refresh that carries no session', 'TOKEN_REFRESHED'],
  ] as const)('withholds at once and for good on %s', async (_name, event) => {
    await showOwnersCharts();
    const form = openForm();
    auth.stored = null;
    auth.notify(event, null);
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(form.announcements()[0]).toBe(false);
    await settle();
    expect(access()).toBe('withheld');
    expect(form.commits()).not.toContain('visible');
    expect(locks.held).toBe(0);
  });

  it.each([
    ['bootstrap first', false],
    ['gate first', true],
  ] as const)('keeps the settled grant and profile DOM empty after SIGNED_OUT carries the old session (%s)', async (_order, gateFirst) => {
    await showOwnersCharts({ gateFirst });
    expect(profileDOM()).toHaveLength(2);
    const form = openForm();
    auth.stored = null;
    auth.notify('SIGNED_OUT', sessionOf(A));
    expect(access()).toBe('withheld');
    expect(form.announcements()[0]).toBe(false);
    await bootstrapModule.profileAccessDecision();
    await settle();
    expect(grantInSession()).toBeNull();
    expect(reader().canRead()).toBe(false);
    expect(locks.held).toBe(0);
    expect(form.commits()).not.toContain('visible');
    expect(profileDOM()).toHaveLength(0);
  });

  it('withholds at once on an event whose session user cannot be read, and stays locked until one can be', async () => {
    await showOwnersCharts();
    const form = openForm();
    auth.notify('TOKEN_REFRESHED', unreadableSession());
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(grantInSession()).toBeNull();
    expect(form.announcements()).toEqual([false]);

    // Nothing decides for an account nobody can read: not a reevaluation,
    // not an access announcement.
    window.dispatchEvent(new Event('zodiacs:profile-access-reevaluate'));
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    await settle();
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(form.commits()).not.toContain('visible');

    // A readable event for the owner decides again.
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    await settle();
    expect(access()).toBe('visible');
    expect(grantInSession()).toEqual({ version: 1, mode: 'account', accountId: A });
  });

  it('withholds at once and for good on an event whose account id is malformed', async () => {
    await showOwnersCharts();
    const form = openForm();
    auth.notify('TOKEN_REFRESHED', { user: { id: 'not-an-account' } });
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    await settle();
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    expect(form.commits()).not.toContain('visible');
  });

  it('evaluates afresh after another tab’s owner transition revoked the lease, then shows the charts again', async () => {
    await showOwnersCharts();
    window.dispatchEvent(new Event('zodiacs:profile-lease-revoke'));
    expect(access()).toBe('withheld');
    expect(reader().canRead()).toBe(false);
    const requested = locks.shared;
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(access()).toBe('withheld');
    await settle();
    expect(access()).toBe('visible');
    expect(locks.shared).toBe(requested + 1);
  });

  it('evaluates afresh, withholding first, when a record keeping the charts after sign-out has appeared', async () => {
    await showOwnersCharts();
    const form = openForm();
    retainFor(A);
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(access()).toBe('withheld');
    expect(form.announcements()[0]).toBe(false);
    await settle();
    // Signed in, the record is cleared and the owner's charts are shown again.
    expect(local.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY)).toBeNull();
    expect(access()).toBe('visible');
  });
});

describe('session snapshots, replays and failed reads', () => {
  it.each(['replay first', 'read first'] as const)(
    'shows the owner after a successful session read and a null initial replay (%s)',
    async (order) => {
      saveCharts();
      ownBy(A);
      grant('account', A);
      auth.initialize();
      const replay = holdReplays();
      const read = holdNextRead();
      await mountSurface();
      expect(access()).toBe('checking');

      if (order === 'replay first') {
        replay.release();
        await settle();
        expect(profileDOM()).toHaveLength(0);
        read.resolve(sessionOf(A));
      } else {
        read.resolve(sessionOf(A));
        await settle();
        expect(profileDOM()).toHaveLength(2);
        replay.release();
      }
      await settle();
      expect(profileDOM()).toHaveLength(2);
      if (order === 'read first') expect(accessHistory()).not.toContain('withheld');
    },
  );

  it('ignores the old account in a late initial replay and session read after sign-out', async () => {
    ownBy(A);
    saveCharts();
    auth.stored = sessionOf(A);
    auth.initialize();
    const replay = holdReplays();
    const read = holdNextRead();
    startBootstrap();
    await settle();
    await mountSurface();
    auth.stored = null;
    auth.notify('SIGNED_OUT', sessionOf(A));
    replay.release();
    read.resolve(sessionOf(A));
    await settle();
    expect(grantInSession()).toBeNull();
    expect(reader().canRead()).toBe(false);
    expect(accessHistory()).not.toContain('visible');
    expect(profileDOM()).toHaveLength(0);
  });

  it('the signed-out gate rejects an old account grant on a later access announcement', async () => {
    ownBy(A);
    auth.stored = sessionOf(A);
    auth.initialize();
    grant('account', A);
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('visible');
    auth.notify('SIGNED_OUT', sessionOf(A));
    read.resolve(sessionOf(A));
    await settle();
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(profileDOM()).toHaveLength(0);
  });

  it.each(['missing', 'unreadable'])('withholds when the second signed-out grant read is %s', async (failure) => {
    grant('unowned');
    auth.initialize();
    await mountSurface();
    expect(access()).toBe('visible');

    const getItem = session.getItem.bind(session);
    let reads = 0;
    vi.spyOn(session, 'getItem').mockImplementation((key) => {
      if (key === ACCOUNT_V2_PROFILE_ACCESS_KEY && ++reads === 2) {
        if (failure === 'unreadable') throw new Error('storage unavailable');
        return null;
      }
      return getItem(key);
    });
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(reads).toBe(2);
    expect(access()).toBe('withheld');
    expect(profileDOM()).toHaveLength(0);
  });

  it('decides on the replay while the session read is still pending', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('visible');

    read.resolve(null);
    await settle();
    expect(access()).toBe('visible');
  });

  it('decides on the session read when the replay comes later, and the replay agrees', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    const replay = holdReplays();
    await mountSurface();
    expect(access()).toBe('visible');

    replay.release();
    await settle();
    expect(access()).toBe('visible');
    expect(accessHistory()).not.toContain('withheld');
  });

  it('shows the charts when the bootstrap grants after the replay found the tab locked', async () => {
    saveCharts();
    auth.initialize();
    await mountSurface();
    expect(access()).toBe('withheld');

    grant('unowned');
    expect(access()).toBe('visible');
  });

  it('never lets a failed session read withhold what the replay already decided', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('visible');

    read.reject(new Error('session read failed'));
    await settle();
    expect(access()).toBe('visible');
  });

  it('never lets a failed session read withhold what the bootstrap granted after a transition', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    grant('account', A);
    auth.initialize();
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('visible');

    // The bootstrap evaluates this transition afresh: it revokes, then grants.
    revokeGrant();
    auth.notify('TOKEN_REFRESHED', sessionOf(A));
    expect(access()).toBe('withheld');
    grant('account', A);
    expect(access()).toBe('visible');

    read.reject(new Error('session read failed'));
    await settle();
    expect(access()).toBe('visible');
  });

  it('stays withheld when the session cannot be read at all, until an auth event names the account', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    auth.storageThrows = true;
    await mountSurface();
    expect(access()).toBe('withheld');

    // A grant announced while this gate knows no session decides nothing.
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(access()).toBe('withheld');

    auth.storageThrows = false;
    auth.notify('SIGNED_OUT', null);
    expect(access()).toBe('withheld');
    grant('unowned');
    expect(access()).toBe('visible');
  });

  it('treats a null replay after a failed read as signed out, which never shows an account’s charts', async () => {
    saveCharts();
    ownBy(A);
    auth.stored = sessionOf(A);
    auth.readFails = true;
    // The bootstrap granted this account before its token lapsed offline.
    grant('account', A);
    auth.initialize();
    await mountSurface();
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });

  it('shows guest charts on a null replay after a failed read, as signed out', async () => {
    saveCharts();
    auth.stored = sessionOf(A);
    auth.readFails = true;
    grant('unowned');
    auth.initialize();
    await mountSurface();
    expect(access()).toBe('visible');
  });

  it('ignores a replay that read the session before a transition', async () => {
    saveCharts();
    ownBy(A);
    auth.initialize();
    const replay = holdReplays();
    const read = holdNextRead();
    await mountSurface();
    expect(access()).toBe('checking');

    // The replay read "signed out"; the visitor signs in before it arrives.
    auth.stored = sessionOf(A);
    auth.notify('SIGNED_IN', auth.stored);
    expect(access()).toBe('withheld');
    grant('account', A);
    expect(access()).toBe('visible');

    replay.release();
    await settle();
    expect(access()).toBe('visible');
    read.resolve(null);
    await settle();
    expect(access()).toBe('visible');
  });

  it('ignores profile-access events until it knows the session', async () => {
    saveCharts();
    ownBy(A);
    grant('account', A);
    auth.stored = sessionOf(B);
    auth.initialize();
    const replay = holdReplays();
    const read = holdNextRead();
    await mountSurface();

    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(access()).toBe('checking');

    replay.release();
    await settle();
    expect(access()).toBe('withheld');
    read.resolve(sessionOf(B));
    await settle();
    expect(access()).toBe('withheld');
    expect(accessHistory()).not.toContain('visible');
  });

  it('withholds at once on a transition whose session user cannot be read, and stays withheld', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    await mountSurface();
    expect(access()).toBe('visible');

    const unreadable = { user: new Proxy({}, { get() { throw new Error('user not available'); } }) };
    auth.notify('SIGNED_IN', unreadable as unknown as FakeSession);
    expect(auth.listenerErrors).toHaveLength(1);
    expect(access()).toBe('withheld');
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(access()).toBe('withheld');
  });
});

describe('mount lifecycle', () => {
  it('subscribes to nothing when unmounted before the sync module loads', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    const Surface = surfaceModule.default;
    render(Surface);
    unmount();
    await settle();
    expect(auth.listeners.size).toBe(0);
    expect(staleCommits()).toEqual([]);
  });

  it('removes its listeners on unmount and commits nothing afterwards', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    const replay = holdReplays();
    const read = holdNextRead();
    await mountSurface();
    const [listener] = auth.listeners.values();
    expect(auth.listeners.size).toBe(1);

    unmount();
    expect(auth.listeners.size).toBe(0);
    replay.release();
    read.resolve(null);
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    // A notification already under way when the gate unsubscribed still calls it.
    listener(sessionOf(A), 'SIGNED_IN');
    listener(null, 'INITIAL_SESSION');
    await settle();
    expect(hooks.commits).toEqual([]);
  });

  it('shows strictly unowned saves on a live device-only lease without subscribing', async () => {
    saveCharts();
    auth.configured = false;
    await mountSurface();
    expect(access()).toBe('withheld');
    startBootstrap();
    await bootstrapModule.profileAccessDecision();
    expect(grantInSession()).toEqual({ version: 1, mode: 'unowned' });
    expect(locks.held).toBe(1);
    expect(reader().canRead()).toBe(true);
    expect(profileDOM()).toHaveLength(2);
    expect(auth.listeners.size).toBe(0);

    // While a replacement lease is being acquired, the browser ceases to
    // be strictly unowned. Its first owner read is no longer enough.
    window.dispatchEvent(new Event('zodiacs:profile-access-reevaluate'));
    retainFor(A);
    await bootstrapModule.profileAccessDecision();
    expect(grantInSession()).toBeNull();
    expect(reader().canRead()).toBe(false);
    expect(profileDOM()).toHaveLength(0);
  });

  it.each([
    ['owned', () => ownBy(A)],
    ['explicitly retained', () => { ownBy(A); retainFor(A); }],
    ['orphaned retention', () => retainFor(A)],
    ['malformed owner', () => local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, '{')],
    ['unreadable ownership', () => {
      const getItem = local.getItem.bind(local);
      vi.spyOn(local, 'getItem').mockImplementation((key) => {
        if (key === ACCOUNT_V2_LOCAL_OWNER_KEY) throw new Error('storage unavailable');
        return getItem(key);
      });
    }],
  ] as const)('withholds %s storage without Supabase, including on reevaluation', async (_state, arrange) => {
    auth.configured = false;
    saveCharts();
    arrange();
    startBootstrap();
    await bootstrapModule.profileAccessDecision();
    await mountSurface();
    window.dispatchEvent(new Event('zodiacs:profile-access-reevaluate'));
    await bootstrapModule.profileAccessDecision();
    expect(grantInSession()).toBeNull();
    expect(locks.held).toBe(0);
    expect(reader().canRead()).toBe(false);
    expect(accessHistory()).not.toContain('visible');
    expect(profileDOM()).toHaveLength(0);
    expect(auth.listeners.size).toBe(0);
  });

  it('rejects even a readable retained grant when the gate has no auth provider', async () => {
    auth.configured = false;
    ownBy(A);
    retainFor(A);
    grant('retained', A);
    expect(reader().canRead()).toBe(true);
    await mountSurface();
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(access()).toBe('withheld');
  });

  it('withholds when the sync module fails', async () => {
    saveCharts();
    grant('unowned');
    auth.initialize();
    auth.moduleFails = true;
    await mountSurface();
    expect(auth.listeners.size).toBe(0);
    expect(access()).toBe('withheld');
    window.dispatchEvent(new Event('zodiacs:profile-access'));
    expect(access()).toBe('withheld');
  });
});

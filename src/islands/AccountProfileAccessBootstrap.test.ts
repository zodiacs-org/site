import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_V2_LOCAL_OWNER_KEY, ACCOUNT_V2_RETAINED_OWNER_KEY } from '../lib/account-v2/storage-identity';

/**
 * Drives the real bootstrap effect synchronously: `useEffect` runs at once,
 * the sync module and record discovery are mocked, storage is in memory and
 * Web Locks are an immediate fake. Every account id is synthetic.
 */
const A = '11111111-1111-4111-8111-111111111111';

let effectCleanup: (() => void) | null = null;
vi.mock('preact/hooks', () => ({
  useEffect: (effect: () => void | (() => void)) => { effectCleanup = effect() ?? null; },
}));

type TestSession = { user: { id: string } } | null;
type AuthListener = (session: TestSession, event?: string) => void;
const sync = {
  configured: true,
  session: null as TestSession | Promise<TestSession>,
  listeners: [] as AuthListener[],
};
vi.mock('../lib/profile/sync', () => ({
  isSupabaseConfigured: () => sync.configured,
  getSyncSession: async () => sync.session,
  onSyncAuthChange: (listener: AuthListener) => {
    sync.listeners.push(listener);
    return () => { sync.listeners.splice(sync.listeners.indexOf(listener), 1); };
  },
}));

type DiscoveryStatus = 'empty' | 'guest-records' | 'pending' | 'unavailable' | 'unsupported';
const discovery = { status: 'empty' as DiscoveryStatus, calls: 0, sequence: [] as DiscoveryStatus[] };
vi.mock('../lib/profile/saved-record-access', () => ({
  discoverSavedRecordBoundary: async () => {
    discovery.calls += 1;
    const status = discovery.sequence.shift() ?? discovery.status;
    return { status, guestRecords: status === 'guest-records' ? 2 : 0 };
  },
}));
const flags = { enabled: true, retained: false };
vi.mock('../lib/profile/saved-record-flags', () => ({
  savedRecordsEnabled: () => flags.enabled,
  savedRecordsRetainedOnDevice: async () => flags.retained,
}));

class MemoryStorage {
  readonly values = new Map<string, string>();
  get length() { return this.values.size; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

async function settle(rounds = 8) {
  for (let index = 0; index < rounds; index += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

let local: MemoryStorage;
let session: MemoryStorage;
let lease: { active: boolean };
/** Shared (read lease) lock requests, and how many are held now. */
const locks = { shared: 0, held: 0 };

beforeEach(() => {
  vi.resetModules();
  local = new MemoryStorage();
  session = new MemoryStorage();
  lease = { active: false };
  sync.session = null; sync.listeners = []; sync.configured = true;
  discovery.status = 'empty'; discovery.calls = 0;
  flags.enabled = true;
  flags.retained = false;
  effectCleanup = null;
  const target = new EventTarget();
  vi.stubGlobal('window', Object.assign(target, {
    localStorage: local,
    sessionStorage: session,
    zodiacsProfileAccess: {
      activateLease: () => { lease.active = true; },
      revokeLease: () => { lease.active = false; },
      canRead: () => lease.active,
    },
  }));
  locks.shared = 0;
  locks.held = 0;
  vi.stubGlobal('navigator', { locks: { request: async (_name: string, options: { mode?: string }, callback: () => unknown) => {
    if (options?.mode !== 'shared') return callback();
    locks.shared += 1;
    locks.held += 1;
    try { return await callback(); } finally { locks.held -= 1; }
  } } });
  vi.stubGlobal('crypto', { randomUUID: () => '99999999-9999-4999-8999-999999999999' });
});
afterEach(() => { effectCleanup?.(); vi.unstubAllGlobals(); });

async function mount() {
  const { default: Bootstrap } = await import('./AccountProfileAccessBootstrap');
  Bootstrap();
  await settle();
}

function holdSessionRead() {
  let finish!: (value: TestSession) => void;
  sync.session = new Promise<TestSession>((resolve) => { finish = resolve; });
  return finish;
}

describe('bootstrap auto-bind discovers guest calculation records first', () => {
  it('binds an empty browser to the signed-in account exactly as before when no records exist', async () => {
    sync.session = { user: { id: A } };
    await mount();
    expect(JSON.parse(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY) ?? 'null')).toEqual({ version: 1, accountId: A });
    expect(JSON.parse(session.getItem('zodiacs.account-sync-v2.profile-access.v1') ?? 'null')).toEqual({ version: 1, mode: 'account', accountId: A });
    expect(lease.active).toBe(true);
    // Discovered once before the lock and once again under it.
    expect(discovery.calls).toBe(2);
  });

  it('never binds while guest records exist: the browser stays locked for the hand-off decision', async () => {
    sync.session = { user: { id: A } };
    discovery.status = 'guest-records';
    await mount();
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(session.getItem('zodiacs.account-sync-v2.profile-access.v1')).toBeNull();
    expect(lease.active).toBe(false);
  });

  it.each(['pending', 'unavailable'] as const)('stays locked instead of binding when record storage is %s', async (status) => {
    sync.session = { user: { id: A } };
    discovery.status = status;
    await mount();
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(lease.active).toBe(false);
  });

  it('refuses to bind when a guest save lands between the first discovery and the recheck under the lock', async () => {
    sync.session = { user: { id: A } };
    discovery.sequence = ['empty', 'guest-records'];
    await mount();
    expect(discovery.calls).toBe(2);
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(lease.active).toBe(false);
  });

  it('binds exactly as before when record storage is unsupported, because this client cannot have kept records there', async () => {
    sync.session = { user: { id: A } };
    discovery.status = 'unsupported';
    await mount();
    expect(discovery.calls).toBeGreaterThanOrEqual(1);
    expect(JSON.parse(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY) ?? 'null')).toEqual({ version: 1, accountId: A });
    expect(lease.active).toBe(true);
  });

  it('skips discovery entirely and keeps today’s behaviour when the record feature is off', async () => {
    sync.session = { user: { id: A } };
    flags.enabled = false;
    await mount();
    expect(discovery.calls).toBe(0);
    expect(JSON.parse(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY) ?? 'null')).toEqual({ version: 1, accountId: A });
  });

  it('refuses to bind over records kept while the feature was on, after the flag goes off again', async () => {
    // A rollback must not let sign-in silently claim a browser that still holds
    // records and record a clear decision the visitor never made.
    sync.session = { user: { id: A } };
    flags.enabled = false;
    flags.retained = true;
    await mount();
    expect(discovery.calls).toBe(0);
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(lease.active).toBe(false);
  });

  it('grants the account-free lease signed out without touching record storage', async () => {
    await mount();
    expect(discovery.calls).toBe(0);
    expect(JSON.parse(session.getItem('zodiacs.account-sync-v2.profile-access.v1') ?? 'null')).toEqual({ version: 1, mode: 'unowned' });
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
  });

  it('drops a discovery that resolves after a newer auth event', async () => {
    await mount();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const api = await import('../lib/profile/saved-record-access');
    (api as { discoverSavedRecordBoundary: unknown }).discoverSavedRecordBoundary = async () => { await gate; return { status: 'empty', guestRecords: 0 }; };
    for (const listener of sync.listeners) listener({ user: { id: A } });
    await settle(2);
    // A sign-out arrives while the first evaluation awaits discovery.
    for (const listener of sync.listeners) listener(null);
    await settle(2);
    release();
    await settle();
    expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    expect(JSON.parse(session.getItem('zodiacs.account-sync-v2.profile-access.v1') ?? 'null')).toEqual({ version: 1, mode: 'unowned' });
  });
});

describe('bootstrap access announcements', () => {
  const B = '22222222-2222-4222-8222-222222222222';
  let events = 0;
  const count = () => { events += 1; };
  beforeEach(() => {
    events = 0;
    window.addEventListener('zodiacs:profile-access', count);
  });

  it('announces only the grant when a locked tab starts, never the opening revoke', async () => {
    await mount();
    expect(lease.active).toBe(true);
    expect(events).toBe(1);
  });

  it('announces nothing when a locked tab is reevaluated and stays locked', async () => {
    local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: B }));
    await mount();
    expect(lease.active).toBe(false);
    window.dispatchEvent(new Event('zodiacs:profile-access-reevaluate'));
    await settle();
    expect(events).toBe(0);
  });

  it('announces a revoke of access that was held, and an account change on a locked tab', async () => {
    await mount();
    events = 0;
    window.dispatchEvent(new Event('zodiacs:profile-lease-revoke'));
    expect(lease.active).toBe(false);
    expect(events).toBe(1);
    // Locked now; a different account signing in is still an account change.
    local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: B }));
    events = 0;
    for (const listener of sync.listeners) listener({ user: { id: A } });
    expect(events).toBe(1);
    await settle();
    expect(lease.active).toBe(false);
  });
});

describe('bootstrap keeps a signed-in account’s lease through that account’s own later auth events', () => {
  const B = '22222222-2222-4222-8222-222222222222';
  const GRANT_KEY = 'zodiacs.account-sync-v2.profile-access.v1';
  /** Whether this tab could read at each access announcement. */
  let heard: boolean[] = [];
  const listen = () => { heard.push(lease.active); };
  beforeEach(() => {
    heard = [];
    window.addEventListener('zodiacs:profile-access', listen);
  });
  const emit = (next: unknown, event: string) => {
    for (const listener of [...sync.listeners]) listener(next as { user: { id: string } } | null, event);
  };
  const grantOf = () => JSON.parse(session.getItem(GRANT_KEY) ?? 'null');

  /** An empty browser the signed-in account A is bound to and granted. */
  async function mountSignedIn() {
    sync.session = { user: { id: A } };
    await mount();
    expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
    expect(locks.held).toBe(1);
    heard = [];
  }

  it.each(['replay first', 'read first'] as const)(
    'grants the owner after a successful session read and a null initial replay (%s)',
    async (order) => {
      local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: A }));
      const finishRead = holdSessionRead();
      await mount();

      if (order === 'replay first') {
        emit(null, 'INITIAL_SESSION');
        await settle();
        expect(grantOf()).toBeNull();
        finishRead({ user: { id: A } });
      } else {
        finishRead({ user: { id: A } });
        await settle();
        expect(lease.active).toBe(true);
        emit(null, 'INITIAL_SESSION');
      }
      await settle();
      expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
      expect(locks.held).toBe(1);
      expect(locks.shared).toBe(1);
      if (order === 'read first') expect(heard).toEqual([true]);
    },
  );

  it('ignores a stale read after a real transition keeps the lease granted by the replay', async () => {
    const finishRead = holdSessionRead();
    await mount();
    emit({ user: { id: A } }, 'INITIAL_SESSION');
    await settle();
    expect(lease.active).toBe(true);
    heard = [];

    emit({ user: { id: A } }, 'SIGNED_IN');
    finishRead(null);
    await settle();
    expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
    expect(locks.held).toBe(1);
    expect(heard).toEqual([]);
  });

  it.each(['TOKEN_REFRESHED', 'SIGNED_IN', 'USER_UPDATED', 'INITIAL_SESSION'])(
    'keeps the lease on %s for the same account, announcing nothing',
    async (event) => {
      await mountSignedIn();
      const requested = locks.shared;
      emit({ user: { id: A } }, event);
      emit({ user: { id: A } }, event);
      await settle();
      expect(heard).toEqual([]);
      expect(lease.active).toBe(true);
      expect(locks.shared).toBe(requested);
      expect(locks.held).toBe(1);
      expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
    },
  );

  it.each([
    ['another account', { user: { id: B } }, 'SIGNED_IN'],
    ['a sign-out', null, 'SIGNED_OUT'],
    ['a null session', null, 'TOKEN_REFRESHED'],
    ['a sign-out that still carries the session', { user: { id: A } }, 'SIGNED_OUT'],
    ['a malformed account id', { user: { id: 'not-an-account' } }, 'TOKEN_REFRESHED'],
  ])('revokes at once on %s', async (_name, next, event) => {
    await mountSignedIn();
    emit(next, event);
    expect(lease.active).toBe(false);
    expect(session.getItem(GRANT_KEY)).toBeNull();
    expect(heard[0]).toBe(false);
  });

  it('stays locked for good once another account signs in here', async () => {
    await mountSignedIn();
    emit({ user: { id: B } }, 'SIGNED_IN');
    await settle();
    expect(lease.active).toBe(false);
    expect(locks.held).toBe(0);
    expect(heard).toEqual([false]);
    emit({ user: { id: B } }, 'TOKEN_REFRESHED');
    await settle();
    expect(lease.active).toBe(false);
    expect(heard.every((readable) => !readable)).toBe(true);
  });

  it.each([
    ['its grant names another account', () => session.setItem(GRANT_KEY, JSON.stringify({ version: 1, mode: 'account', accountId: B }))],
    ['its grant is gone', () => session.removeItem(GRANT_KEY)],
    ['its grant is the account-free one', () => session.setItem(GRANT_KEY, JSON.stringify({ version: 1, mode: 'unowned' }))],
    ['another account owns the browser', () => local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: B }))],
    ['a record keeps the charts after sign-out', () => local.setItem(ACCOUNT_V2_RETAINED_OWNER_KEY, JSON.stringify({ version: 1, accountId: A }))],
    ['the reader no longer allows reading', () => { lease.active = false; }],
  ])('evaluates afresh, revoking first, when %s', async (_name, change) => {
    await mountSignedIn();
    change();
    emit({ user: { id: A } }, 'TOKEN_REFRESHED');
    expect(lease.active).toBe(false);
    expect(heard[0]).toBe(false);
    await settle();
  });

  it('evaluates afresh after another tab’s owner transition revoked the lease, and grants again', async () => {
    await mountSignedIn();
    window.dispatchEvent(new Event('zodiacs:profile-lease-revoke'));
    expect(lease.active).toBe(false);
    heard = [];
    const requested = locks.shared;
    emit({ user: { id: A } }, 'TOKEN_REFRESHED');
    await settle();
    expect(lease.active).toBe(true);
    expect(locks.shared).toBe(requested + 1);
    expect(heard).toEqual([true]);
  });

  it('never keeps access it holds no lease for, whatever storage says', async () => {
    await mountSignedIn();
    // Another tab's owner transition revoked the lease, and something else
    // then wrote the grant back and switched the reader on.
    window.dispatchEvent(new Event('zodiacs:profile-lease-revoke'));
    await settle();
    expect(locks.held).toBe(0);
    session.setItem(GRANT_KEY, JSON.stringify({ version: 1, mode: 'account', accountId: A }));
    lease.active = true;
    heard = [];
    const requested = locks.shared;
    emit({ user: { id: A } }, 'TOKEN_REFRESHED');
    expect(heard[0]).toBe(false);
    await settle();
    expect(locks.shared).toBe(requested + 1);
    expect(locks.held).toBe(1);
    expect(lease.active).toBe(true);
  });

  it('never keeps a grant held signed out: the owner who kept the charts signs in and is evaluated afresh', async () => {
    local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: A }));
    local.setItem(ACCOUNT_V2_RETAINED_OWNER_KEY, JSON.stringify({ version: 1, accountId: A }));
    await mount();
    expect(grantOf()).toEqual({ version: 1, mode: 'retained', accountId: A });
    heard = [];
    emit({ user: { id: A } }, 'SIGNED_IN');
    expect(heard[0]).toBe(false);
    await settle();
    expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
    expect(local.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY)).toBeNull();
  });

  it('re-evaluates a signed-out tab on every auth event, as before', async () => {
    await mount();
    expect(grantOf()).toEqual({ version: 1, mode: 'unowned' });
    heard = [];
    emit(null, 'SIGNED_OUT');
    expect(heard).toEqual([false]);
    await settle();
    expect(heard).toEqual([false, true]);
  });

  it('withdraws at once on a session whose account cannot be read, and decides nothing until one can be', async () => {
    await mountSignedIn();
    const bootstrap = await import('../lib/account-v2/profile-access-bootstrap');
    const unreadable = { user: new Proxy({}, { get() { throw new Error('user not available'); } }) };
    expect(() => emit(unreadable, 'TOKEN_REFRESHED')).not.toThrow();
    expect(lease.active).toBe(false);
    expect(session.getItem(GRANT_KEY)).toBeNull();
    expect(heard).toEqual([false]);
    // The withdrawal is the decision: a waiting save hears it at once.
    expect(bootstrap.profileAccessSettled()).toBe(true);
    await expect(bootstrap.profileAccessDecision()).resolves.toBeUndefined();
    // A reevaluation has no account to decide for.
    window.dispatchEvent(new Event('zodiacs:profile-access-reevaluate'));
    await settle();
    expect(lease.active).toBe(false);
    expect(heard).toEqual([false]);
    // A readable event decides again.
    emit({ user: { id: A } }, 'TOKEN_REFRESHED');
    await settle();
    expect(lease.active).toBe(true);
    expect(grantOf()).toEqual({ version: 1, mode: 'account', accountId: A });
  });
});

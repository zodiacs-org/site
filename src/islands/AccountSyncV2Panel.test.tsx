import { h, type VNode } from 'preact';
import render from 'preact-render-to-string';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import AccountSyncV2Panel, {
  accountDeletionCompletionMessage,
  displayAccountV2Error,
  finishLocalSignOut,
  planSavedRecordErasure,
  RECORDS_BLOCKED_MESSAGE,
  reconcileBootstrapConsentMetadata,
  reconcilePulledConsent,
  runPlannedSavedRecordErasure,
  SIGN_OUT_STOPPED_MESSAGE,
  SIGN_OUT_UNCONFIRMED_MESSAGE,
  type SavedRecordAccessLoad,
} from './AccountSyncV2Panel';
import AccountChartEmails from './AccountChartEmails';
import { AccountV2ClientError } from '../lib/account-v2/client';
import type { AccountSyncMetadataV1 } from '../lib/account-v2/types';
import { ACCOUNT_V2_PROFILE_ACCESS_KEY } from '../lib/account-v2/profile-access';
import { startProfileAccessBootstrap } from '../lib/account-v2/profile-access-bootstrap';
import { PROFILE_ACCESS_HEAD_SCRIPT } from '../lib/account-v2/profile-access-page';
import { ACCOUNT_V2_PROFILE_REVOKE_EVENT } from '../lib/account-v2/profile-lease';
import {
  ACCOUNT_V2_LOCAL_OWNER_KEY,
  ACCOUNT_V2_RETAINED_OWNER_KEY,
} from '../lib/account-v2/storage-identity';

/**
 * Hooks run through this harness only while `panel.active` is set, for the
 * auth lifecycle tests at the end of this file; every other test renders
 * with Preact's own hooks. State lives in slots in call order, and every
 * state write is recorded with its slot.
 */
const panel = vi.hoisted(() => ({
  active: false,
  slots: [] as unknown[],
  cursor: 0,
  effects: [] as Array<{ deps?: readonly unknown[]; cleanup?: () => void } | undefined>,
  effectCursor: 0,
  pending: [] as Array<() => void>,
  writes: [] as Array<{ slot: number; value: unknown }>,
}));

/** The account API and the daily chart email check, answered by each test. */
const network = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  consent: vi.fn(),
  daily: vi.fn(),
}));

type AuthListener = (session: unknown, event?: string) => void;

/**
 * A model of auth-js 2.x as the panel and the profile access bootstrap see
 * it (AccountBoundProfileSurface.lifecycle.test.ts has the same model):
 * INITIAL_SESSION goes to each new subscriber alone once the client has
 * initialized, carrying the stored session, or null when reading it fails;
 * initialization and each return to the tab tell every subscriber registered
 * by then SIGNED_IN with a stored session; later changes reach every
 * subscriber, synchronously and in the order they subscribed. A test waits
 * for a subscription with `nextSubscription()`.
 */
const auth = vi.hoisted(() => {
  const model = {
    configured: true,
    stored: null as unknown,
    readFails: false,
    initialized: false,
    initWaiters: [] as Array<() => void>,
    replayGate: null as Promise<void> | null,
    pendingRead: null as Promise<unknown> | null,
    listeners: new Map<number, AuthListener>(),
    nextId: 1,
    listenerErrors: [] as unknown[],
    subscriptionWaiters: [] as Array<() => void>,
    /** The sign-out request fails, as offline: auth-js keeps the stored session. */
    signOutFails: false,
    /** The stored session cannot be removed from the browser either. */
    forgetFails: false,
    reset() {
      model.configured = true;
      model.stored = null;
      model.readFails = false;
      model.initialized = false;
      model.initWaiters = [];
      model.replayGate = null;
      model.pendingRead = null;
      model.listeners = new Map();
      model.nextId = 1;
      model.listenerErrors = [];
      model.subscriptionWaiters = [];
      model.signOutFails = false;
      model.forgetFails = false;
    },
    /** Resolves when the next listener subscribes. */
    nextSubscription(): Promise<void> {
      return new Promise<void>((resolve) => { model.subscriptionWaiters.push(resolve); });
    },
    ready(): Promise<void> {
      return model.initialized
        ? Promise.resolve()
        : new Promise<void>((resolve) => { model.initWaiters.push(resolve); });
    },
    initialize() {
      if (model.stored) model.notify('SIGNED_IN', model.stored);
      model.initialized = true;
      for (const resolve of model.initWaiters.splice(0)) resolve();
    },
    showTab() {
      if (model.stored) model.notify('SIGNED_IN', model.stored);
    },
    subscribe(listener: AuthListener): () => void {
      const id = model.nextId;
      model.nextId += 1;
      model.listeners.set(id, listener);
      for (const resolve of model.subscriptionWaiters.splice(0)) resolve();
      void (async () => {
        await model.ready();
        await Promise.resolve();
        const replayed = model.readFails ? null : model.stored;
        if (model.replayGate) await model.replayGate;
        model.listeners.get(id)?.(replayed, 'INITIAL_SESSION');
      })();
      return () => { model.listeners.delete(id); };
    },
    async getSession(): Promise<unknown> {
      await model.ready();
      const pending = model.pendingRead;
      if (pending) {
        model.pendingRead = null;
        return pending;
      }
      await Promise.resolve();
      if (model.readFails) throw new Error('session read failed');
      return model.stored;
    },
    notify(event: string, session: unknown) {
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

vi.mock('preact/hooks', async (importOriginal) => {
  const real = await importOriginal<typeof import('preact/hooks')>();
  const sameDeps = (left?: readonly unknown[], right?: readonly unknown[]) => Boolean(left && right
    && left.length === right.length
    && left.every((value, index) => Object.is(value, right[index])));
  return {
    ...real,
    useState: (initial: unknown) => {
      if (!panel.active) return real.useState(initial);
      const slots = panel.slots;
      const writes = panel.writes;
      const slot = panel.cursor++;
      if (!(slot in slots)) slots[slot] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
      return [slots[slot], (value: unknown) => {
        slots[slot] = typeof value === 'function' ? (value as (prior: unknown) => unknown)(slots[slot]) : value;
        writes.push({ slot, value: slots[slot] });
      }];
    },
    useRef: (initial: unknown) => {
      if (!panel.active) return real.useRef(initial);
      const slot = panel.cursor++;
      if (!(slot in panel.slots)) panel.slots[slot] = { current: initial };
      return panel.slots[slot];
    },
    useMemo: (factory: () => unknown, deps?: readonly unknown[]) => {
      if (!panel.active) return real.useMemo(factory, deps);
      const slot = panel.cursor++;
      const prior = panel.slots[slot] as { deps?: readonly unknown[]; value: unknown } | undefined;
      if (prior && sameDeps(prior.deps, deps)) return prior.value;
      const value = factory();
      panel.slots[slot] = { deps, value };
      return value;
    },
    useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
      if (!panel.active) return real.useEffect(effect, deps);
      const index = panel.effectCursor++;
      const prior = panel.effects[index];
      if (prior && sameDeps(prior.deps, deps)) return;
      panel.pending.push(() => {
        prior?.cleanup?.();
        const cleanup = effect();
        panel.effects[index] = { deps, cleanup: typeof cleanup === 'function' ? cleanup : undefined };
      });
    },
  };
});

vi.mock('../lib/hooks/useProfile', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/hooks/useProfile')>();
  const { EMPTY_PROFILE } = await import('../lib/profile/schema');
  return {
    ...real,
    useProfile: () => (panel.active ? { profile: EMPTY_PROFILE, ready: true } : real.useProfile()),
  };
});

// Every behaviour is read from the model when called, so each test sets it afresh.
vi.mock('../lib/profile/sync', () => ({
  isSupabaseConfigured: () => auth.configured,
  getSyncSession: () => auth.getSession(),
  onSyncAuthChange: (listener: AuthListener) => auth.subscribe(listener),
  sendMagicLink: async () => ({ ok: true }),
  signOutOfSyncLocal: async () => {
    if (auth.signOutFails) throw new Error('Failed to fetch');
    auth.stored = null;
    auth.notify('SIGNED_OUT', null);
  },
  // Removes the stored session without the library, so nobody is told.
  forgetLocalSyncSession: () => {
    if (auth.forgetFails) return false;
    auth.stored = null;
    return true;
  },
}));

vi.mock('../lib/account-v2/client', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/account-v2/client')>();
  return {
    ...real,
    bootstrapAccountV2: (...args: Parameters<typeof real.bootstrapAccountV2>) => (
      panel.active ? network.bootstrap(...args) : real.bootstrapAccountV2(...args)
    ),
    recordChartSyncConsent: (...args: Parameters<typeof real.recordChartSyncConsent>) => (
      panel.active ? network.consent(...args) : real.recordChartSyncConsent(...args)
    ),
  };
});

vi.mock('../lib/profile/daily-email-client', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/profile/daily-email-client')>();
  return {
    ...real,
    getDailyChartPreference: (...args: Parameters<typeof real.getDailyChartPreference>) => (
      panel.active ? network.daily(...args) : real.getDailyChartPreference(...args)
    ),
  };
});

describe('AccountSyncV2Panel server-safe shell', () => {
  it('renders nothing unless the server-computed flag is exactly enabled', () => {
    expect(render(h(AccountSyncV2Panel, { enabled: false }))).toBe('');
  });

  it('states the account-free, private, self-chart-only promise before hydration', () => {
    const markup = render(h(AccountSyncV2Panel, { enabled: true }));
    expect(markup).toContain('Optional Zodiacs account');
    expect(markup).toContain('Charts work without an account');
    expect(markup).toContain('one self chart');
    expect(markup).toContain('Nothing becomes public');
    expect(markup.toLowerCase()).not.toContain('astrofolio');
  });

  it('explains that an unknown result keeps a reconciliation-safe retry identity', () => {
    const message = displayAccountV2Error(
      new AccountV2ClientError('network_unavailable', 0),
      true,
    );
    expect(message).toContain('may have completed');
    expect(message).toContain('saved request identity');
    expect(message).toContain('only when nothing changed');
  });

  it('removes phantom cloud selection after a lost withdrawal response', () => {
    const metadata: AccountSyncMetadataV1 = {
      version: 1,
      accountId: '11111111-1111-4111-8111-111111111111',
      deviceId: '22222222-2222-4222-8222-222222222222',
      serverCursor: '4',
      pendingConsentOperation: {
        version: 1,
        operation: 'consent',
        decision: 'withdraw',
        mutationId: '33333333-3333-4333-8333-333333333333',
        semanticFingerprint: 'a'.repeat(64),
      },
      charts: [{
        chartId: '44444444-4444-4444-8444-444444444444',
        selectedForSync: true,
        serverRevision: 2,
        pendingOperation: {
          version: 1,
          operation: 'delete_chart',
          mutationId: '55555555-5555-4555-8555-555555555555',
          chartId: '44444444-4444-4444-8444-444444444444',
          baseRevision: 2,
          semanticFingerprint: 'b'.repeat(64),
        },
      }],
    };

    const reconciled = reconcileBootstrapConsentMetadata(metadata, 'withdrawn');
    expect(reconciled?.pendingConsentOperation).toBeNull();
    expect(reconciled?.charts[0]).toMatchObject({
      selectedForSync: false,
      pendingOperation: null,
    });
  });

  it('reconciles consent changed on another device before advancing the pull cursor', () => {
    const metadata: AccountSyncMetadataV1 = {
      version: 1,
      accountId: '11111111-1111-4111-8111-111111111111',
      deviceId: '22222222-2222-4222-8222-222222222222',
      serverCursor: '4',
      pendingConsentOperation: null,
      charts: [{
        chartId: '44444444-4444-4444-8444-444444444444',
        selectedForSync: true,
        serverRevision: 2,
        pendingOperation: null,
      }],
    };

    const withdrawn = reconcilePulledConsent(metadata, 'withdraw');
    expect(withdrawn?.consent).toBe('withdrawn');
    expect(withdrawn?.metadata.charts[0]).toMatchObject({
      selectedForSync: false,
      pendingOperation: null,
    });
    expect(reconcilePulledConsent(withdrawn!.metadata, 'grant')?.consent)
      .toBe('granted');
  });

  it('keeps cloud reconciliation available while local consent is off', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    expect(source).toContain('setAccount({ ...account, ...refreshed });');
    expect(source).toContain('disabled={busy}>Check cloud</button>');
  });

  it('keeps an age-ineligible chart local and clears the pending retry', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    expect(source).toContain("result.outcome === 'ineligible_age'");
    expect(source).toContain('pendingOperation: null');
    expect(source).toContain('is for adults aged 18 or older');
  });

  it('revalidates profile access and ownership immediately before an upload', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    const upload = source.slice(
      source.indexOf('async function onPutChart('),
      source.indexOf('async function onDeleteSyncedChart('),
    );
    const send = upload.indexOf('await putSelfChart(session.access_token, wire)');
    expect(upload).toContain('const accessGeneration = profileAccessGeneration.current;');
    const checks = [...upload.matchAll(/assertActiveProfileBoundaryCurrent\(/gu)]
      .map((match) => match.index);
    expect(checks.length).toBeGreaterThanOrEqual(3);
    expect(send).toBeGreaterThan(checks[1]);
    expect(send).toBeLessThan(checks[2]);
  });

  it('does not recreate account metadata after an access-only device clear', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    const helper = source.slice(
      source.indexOf('function activeProfileBoundaryCurrent('),
      source.indexOf('function beginAuthTransition('),
    );
    expect(source).toContain('return generation === profileAccessGeneration.current;');
    expect(helper).toContain('!profileAccessGenerationCurrent(generation)');
    expect(helper).toContain('!profileAccessAllowed()');
    expect(helper).toContain('const owner = readLocalAccountOwner(storage);');
    expect(helper).toContain("owner.status === 'ready' && owner.accountId === accountId");

    for (const action of ['onConsent', 'onPutChart', 'onDeleteCloud']) {
      const start = source.indexOf(`async function ${action}(`);
      const next = source.indexOf('\n  async function ', start + 1);
      const body = source.slice(start, next === -1 ? undefined : next);
      expect(body, action).toContain('const accessGeneration = profileAccessGeneration.current;');
      expect(body.match(/assertActiveProfileBoundaryCurrent\(/gu)?.length, action)
        .toBeGreaterThanOrEqual(2);
    }
  });

  it('does not overclaim Daily Sun cleanup after a recovered deletion response', () => {
    expect(accountDeletionCompletionMessage(false, {
      dailySunRevoked: false,
      dailySunReconciliationRequired: true,
    })).toContain('cleanup could not be confirmed');
    expect(accountDeletionCompletionMessage(true, {
      dailySunRevoked: true,
      dailySunReconciliationRequired: false,
    })).toContain('subscription for this email was deleted');
  });

  it('retries a completed receipt and retains its recovery proof while provider cleanup is pending', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    expect(source).toContain("!completed || deletionReceipt?.dailySunReconciliationRequired");
    expect(source).toContain("status.outcome === 'prepared' || status.dailySunReconciliationRequired");
    expect(source).toContain('preserveRecovery || clearConfirmedAccountDeletionRequest');
  });

  it('gates the records hand-off only for an empty-looking browser and authorizes deletion erasure by its own transition', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    const initialize = source.slice(source.indexOf('const recordsAccess = await loadSavedRecordAccess();'), source.indexOf('const waitForProfileAccess'));
    expect(initialize).toContain("const emptyLookingBrowser = nextBoundary.status === 'ready' && nextBoundary.localOwnerAccountId === null;");
    // A records module that cannot load is as opaque as unavailable storage.
    expect(initialize).toContain(": { status: 'unavailable', guestRecords: 0 };");
    expect(initialize).toContain("if (emptyLookingBrowser && (records.status === 'pending' || records.status === 'unavailable')) {");
    expect(initialize).not.toContain("records.status === 'unsupported'");
    expect(initialize).not.toContain('sign-in stays locked here');
    const deletion = source.slice(source.indexOf('async function completeConfirmedDeletionOnDevice('), source.indexOf('\n  async function ', source.indexOf('async function completeConfirmedDeletionOnDevice(') + 1));
    const epoch = deletion.indexOf('const epoch = authEpoch.current;');
    const plan = deletion.indexOf('await planSavedRecordErasure(');
    expect(epoch).toBeGreaterThan(-1);
    expect(epoch).toBeLessThan(plan);
    expect(deletion).toContain("if (plan.status === 'blocked' || authEpoch.current !== epoch) return false;");
    expect(deletion).toContain('() => authEpoch.current === epoch');
  });

  it('keeps export, withdrawal, and permanent deletion reachable when sync bootstrap is unavailable', async () => {
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    expect(source).toContain('Account privacy controls remain available');
    expect(source).toContain('onClick={() => void onPrivacyWithdraw()}');
    expect(source).toContain("onClick={() => setView('deleting')}");
    expect(source.match(/Download account export/gu)?.length).toBeGreaterThanOrEqual(4);
    expect(source.match(/Permanently delete/gu)?.length).toBeGreaterThanOrEqual(3);
    expect(source).toContain("result.outcome === 'not_bootstrapped'");
    expect(source).toContain("result.outcome === 'device_limit_reached'");
    expect(source).toContain('persistAccountPrivacyWithdrawal');
  });
});

describe('records erasure plan for sign-out, boundary clear and confirmed deletion', () => {
  afterEach(() => {
    vi.doUnmock('../lib/profile/saved-record-access');
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('skips only when the feature is not built in; an enabled module that cannot load blocks the action', async () => {
    expect(await planSavedRecordErasure('device', async () => ({ status: 'disabled' }))).toEqual({ status: 'none' });
    expect(await planSavedRecordErasure('device', async () => ({ status: 'unavailable' })))
      .toEqual({ status: 'blocked', message: RECORDS_BLOCKED_MESSAGE });
    expect(await runPlannedSavedRecordErasure({ status: 'none' }, () => true)).toBe('skipped');
    // A blocked plan never reaches a transition; if one did, it would still refuse.
    expect(await runPlannedSavedRecordErasure({ status: 'blocked', message: RECORDS_BLOCKED_MESSAGE }, () => true)).toBe('failed');
  });

  it('keeps cleanup working after a rollback: flag off with records still on the device', async () => {
    // The build flag gates writing and the record surfaces, never cleanup. A
    // device that kept records while the feature was on must still have them
    // removed by a destructive account action after the flag goes off again.
    vi.stubEnv('PUBLIC_SAVED_RECORDS_ENABLED', '');
    const present = vi.fn(async () => [{ name: 'zodiacs-saved-natal-v1' }]);
    vi.stubGlobal('indexedDB', { databases: present });
    const retainedDeps = { enabled: true, rights: 'read-only' } as never;
    const api = {
      retainedSavedRecordDeps: vi.fn(() => retainedDeps),
      prepareSavedRecordErasure: vi.fn(async () => ({
        status: 'ready' as const,
        ticket: { target: '*', expected: 1, expectedDevice: 1, guestRecords: 0 },
      })),
      eraseSavedRecords: vi.fn(async () => ({ ok: true as const, value: 'erased' as const })),
      confirmSavedRecordsAbsent: vi.fn(),
    };
    vi.doMock('../lib/profile/saved-record-access', () => api);
    vi.resetModules();
    const panel = await import('./AccountSyncV2Panel');

    const plan = await panel.planSavedRecordErasure('device');
    expect(present).toHaveBeenCalled();
    expect(plan.status).toBe('ready');
    expect(api.prepareSavedRecordErasure).toHaveBeenCalledWith('device', retainedDeps);
    expect(await panel.runPlannedSavedRecordErasure(plan, () => true)).toBe('erased');
    expect(api.eraseSavedRecords).toHaveBeenCalledWith(expect.anything(), expect.any(Function), retainedDeps);

    // A device that never had the feature on keeps exactly today's behaviour:
    // nothing is imported and the plan skips.
    present.mockResolvedValueOnce([{ name: 'some-other-database' }]);
    expect(await panel.planSavedRecordErasure('device')).toEqual({ status: 'none' });
  });

  it('uses the real loader: flag off is disabled, flag on with a failed import is unavailable', async () => {
    vi.stubEnv('PUBLIC_SAVED_RECORDS_ENABLED', '');
    vi.stubGlobal('indexedDB', { databases: async () => [] });
    vi.doMock('../lib/profile/saved-record-access', () => { throw new Error('chunk load failed'); });
    vi.resetModules();
    const off = await import('./AccountSyncV2Panel');
    expect(await off.planSavedRecordErasure('device')).toEqual({ status: 'none' });
    vi.stubEnv('PUBLIC_SAVED_RECORDS_ENABLED', '1');
    vi.resetModules();
    const on = await import('./AccountSyncV2Panel');
    expect(await on.planSavedRecordErasure('device')).toEqual({ status: 'blocked', message: on.RECORDS_BLOCKED_MESSAGE });
    expect(await on.planSavedRecordErasure({ accountId: '11111111-1111-4111-8111-111111111111' }))
      .toEqual({ status: 'blocked', message: on.RECORDS_BLOCKED_MESSAGE });
  });

  it('carries an observed absence into the transition and refuses when it no longer holds', async () => {
    const api = {
      prepareSavedRecordErasure: vi.fn(async () => ({ status: 'absent' as const })),
      confirmSavedRecordsAbsent: vi.fn(async () => ({ ok: false as const, code: 'stale' as const, mayHaveCommitted: false })),
      eraseSavedRecords: vi.fn(),
    };
    const load = async (): Promise<SavedRecordAccessLoad> => ({ status: 'ready', api: api as never });
    const plan = await planSavedRecordErasure('device', load);
    expect(plan).toMatchObject({ status: 'absent', target: 'device' });
    const authorized = () => true;
    expect(await runPlannedSavedRecordErasure(plan, authorized)).toBe('failed');
    expect(api.confirmSavedRecordsAbsent).toHaveBeenCalledWith('device', authorized, undefined);
    api.confirmSavedRecordsAbsent.mockResolvedValueOnce({ ok: true, value: 'absent' } as never);
    expect(await runPlannedSavedRecordErasure(plan, authorized)).toBe('skipped');
    expect(api.eraseSavedRecords).not.toHaveBeenCalled();
    // Every destructive handler stops on a failed records outcome before touching legacy stores.
    const source = await readFile(new URL('./AccountSyncV2Panel.tsx', import.meta.url), 'utf8');
    for (const handler of ['onBoundaryDecision', 'onSignOut', 'completeConfirmedDeletionOnDevice']) {
      const start = source.indexOf(`async function ${handler}(`);
      const next = source.indexOf('\n  async function ', start + 1);
      const body = source.slice(start, next === -1 ? undefined : next);
      expect(body, handler).toContain('runPlannedSavedRecordErasure(plan, () => authEpoch.current === epoch)');
      expect(body, handler).toMatch(/=== 'failed'\) return/u);
      expect(body, handler).toContain("plan.status === 'blocked'");
    }
  });
});

describe('the last step of sign-out', () => {
  function steps(signOut: 'confirmed' | 'failed', forgets = true) {
    const calls: string[] = [];
    return {
      calls,
      steps: {
        signOut: async () => {
          calls.push('sign out');
          if (signOut === 'failed') throw new Error('Failed to fetch');
        },
        forgetSession: () => {
          calls.push('forget');
          return forgets;
        },
        lockProfile: async () => {
          calls.push('lock');
        },
      },
    };
  }

  it('reloads into a cleared browser once the server confirms, and shows a kept one signed out in place', async () => {
    const cleared = steps('confirmed');
    await expect(finishLocalSignOut(true, cleared.steps)).resolves.toBe('reload');
    expect(cleared.calls).toEqual(['sign out']);
    const kept = steps('confirmed');
    await expect(finishLocalSignOut(false, kept.steps)).resolves.toBe('signed-out');
    expect(kept.calls).toEqual(['sign out']);
  });

  it.each([true, false])('never reloads when the server did not confirm (clear all: %s)', async (removeFromDevice) => {
    const forgotten = steps('failed');
    await expect(finishLocalSignOut(removeFromDevice, forgotten.steps)).resolves.toBe('unconfirmed');
    expect(forgotten.calls).toEqual(['sign out', 'forget']);

    // Still signed in: a kept profile is locked to its owner again.
    const stuck = steps('failed', false);
    await expect(finishLocalSignOut(removeFromDevice, stuck.steps)).resolves.toBe('stopped');
    expect(stuck.calls).toEqual(removeFromDevice ? ['sign out', 'forget'] : ['sign out', 'forget', 'lock']);
  });

  it('says plainly whether this browser is signed out', () => {
    expect(SIGN_OUT_UNCONFIRMED_MESSAGE).toContain('This browser is signed out');
    expect(SIGN_OUT_STOPPED_MESSAGE).toContain('this browser is still signed in');
    for (const message of [SIGN_OUT_UNCONFIRMED_MESSAGE, SIGN_OUT_STOPPED_MESSAGE]) {
      expect(message).not.toMatch(/[\u2013\u2014]/u);
    }
  });
});

describe('AccountSyncV2Panel auth lifecycle (ZOD-422)', () => {
  // Synthetic accounts, tokens and addresses only.
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';
  const READY = { outcome: 'ready', chart_sync_consent: 'pending', chart_emails_consent: 'pending' };
  const UNAVAILABLE = 'Account sign-in is unavailable. Your charts remain on this device.';

  class MemoryStorage {
    readonly values = new Map<string, string>();
    get length() { return this.values.size; }
    getItem(key: string) { return this.values.get(key) ?? null; }
    key(index: number) { return [...this.values.keys()][index] ?? null; }
    removeItem(key: string) { this.values.delete(key); }
    setItem(key: string, value: string) { this.values.set(key, value); }
  }

  type PanelNode = VNode<Record<string, any>>;

  let local: MemoryStorage;
  let tabSession: MemoryStorage;
  let attributes: Set<string>;
  let stopBootstrap: (() => void) | null = null;
  let viewSlot = -1;

  const sessionOf = (accountId: string, token: string, email = 'person@example.test') => (
    { access_token: token, user: { id: accountId, email } } as unknown as Session
  );
  const ownBy = (accountId: string) => {
    local.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId }));
  };
  const retainFor = (accountId: string) => {
    local.setItem(ACCOUNT_V2_RETAINED_OWNER_KEY, JSON.stringify({ version: 1, accountId }));
  };
  const grantInTab = () => JSON.parse(tabSession.getItem(ACCOUNT_V2_PROFILE_ACCESS_KEY) ?? 'null');

  /** The panel's state, by its useState order (checked when it mounts). */
  const state = {
    view: () => panel.slots[viewSlot] as string,
    session: () => panel.slots[viewSlot + 1] as Session | null,
    account: () => panel.slots[viewSlot + 3] as { consent: string } | null,
    boundary: () => panel.slots[viewSlot + 4],
    message: () => panel.slots[viewSlot + 6] as string,
    busy: () => panel.slots[viewSlot + 7] as boolean,
    attested: () => panel.slots[viewSlot + 8],
    withdrawArmed: () => panel.slots[viewSlot + 9],
    deleteText: () => panel.slots[viewSlot + 10],
    clearDeviceOnDelete: () => panel.slots[viewSlot + 11],
  };
  /** Every view the panel was given, in order: a loading view after it settled is a flash. */
  const views = () => panel.writes.filter((write) => write.slot === viewSlot).map((write) => write.value);

  function nodes(value: unknown): PanelNode[] {
    if (Array.isArray(value)) return value.flatMap(nodes);
    if (!value || typeof value !== 'object' || !('props' in value)) return [];
    const node = value as PanelNode;
    return [node, ...nodes(node.props.children)];
  }

  /** Renders the mounted panel again (its mount effect is not run twice) and returns its tree. */
  function renderPanel(): PanelNode[] {
    panel.cursor = 0;
    panel.effectCursor = 0;
    const tree = AccountSyncV2Panel({ enabled: true });
    for (const run of panel.pending.splice(0)) run();
    return nodes(tree);
  }

  /**
   * Lets work already under way in this process run to its end: before each
   * turn of the event loop, Node runs every microtask queued, however busy
   * the machine is. It never stands in for a dynamic import, which can wait
   * on vitest's main process; wait for what the import leads to instead.
   */
  async function settle(rounds = 30) {
    for (let index = 0; index < rounds; index += 1) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  /**
   * Waits until `count` listeners are subscribed, then lets the session read
   * (and, once auth-js has initialized, the replay) that follows each one
   * run. The bootstrap and the panel each subscribe only when their dynamic
   * import of the sync module resolves, however long that takes.
   */
  async function subscribed(count: number) {
    while (auth.listeners.size < count) await auth.nextSubscription();
    expect(auth.listeners.size).toBe(count);
    await settle();
  }

  async function mountPanel() {
    const subscribers = auth.listeners.size;
    renderPanel();
    viewSlot = panel.slots.indexOf('loading');
    expect(panel.slots.slice(viewSlot, viewSlot + 14)).toEqual([
      'loading', null, null, null, null, '', '', false, null, false, '', true, [], null,
    ]);
    await subscribed(subscribers + 1);
  }

  function startBootstrap() {
    stopBootstrap = startProfileAccessBootstrap();
  }

  /** Runs the exact pre-hydration reader from Base.astro against these stores. */
  function installBaseReader(win: object) {
    new Function('window', 'localStorage', 'sessionStorage', PROFILE_ACCESS_HEAD_SCRIPT)(win, local, tabSession);
  }

  /**
   * The panel shows account A's synced view: A owns this browser's profile,
   * and the bootstrap and the panel both subscribed before auth-js finished
   * initializing, in the order given.
   */
  async function readyFor(order: 'bootstrap first' | 'panel first' = 'bootstrap first') {
    ownBy(A);
    auth.stored = sessionOf(A, 'token-a-1');
    if (order === 'bootstrap first') {
      startBootstrap();
      await subscribed(1);
      await mountPanel();
    } else {
      await mountPanel();
      startBootstrap();
      await subscribed(2);
    }
    expect(auth.listeners.size).toBe(2);
    auth.initialize();
    await settle();
    expect(state.view()).toBe('ready');
    expect(grantInTab()).toEqual({ version: 1, mode: 'account', accountId: A });
    // SIGNED_IN at initialization, the replay and the read start the panel once.
    expect(network.bootstrap.mock.calls.map(([token]) => token)).toEqual(['token-a-1']);
    expect(views()).toEqual(['loading', 'ready']);
  }

  function holdNextRead() {
    let resolve!: (value: unknown) => void;
    let reject!: (error: unknown) => void;
    auth.pendingRead = new Promise((settleRead, failRead) => { resolve = settleRead; reject = failRead; });
    // A rejection the panel never reads must not surface as unhandled.
    auth.pendingRead.catch(() => {});
    return { resolve, reject };
  }

  function holdReplays() {
    let release!: () => void;
    auth.replayGate = new Promise<void>((open) => { release = open; });
    return { release };
  }

  // The records tests above end with vi.doUnmock and vi.resetModules. Vitest
  // applies a doUnmock inside the next import(), after a round trip to its
  // main process, and a reset module loads again on its next import. Pay for
  // both here rather than inside a scenario: the bootstrap and the panel
  // import the sync module, and the panel imports the records module when
  // saved records are on. A worker waits up to 60 s for the main process.
  beforeAll(async () => {
    await import('../lib/profile/sync');
    await import('../lib/profile/saved-record-access');
  }, 60_000);

  beforeEach(() => {
    panel.active = true;
    panel.slots = [];
    panel.cursor = 0;
    panel.effects = [];
    panel.effectCursor = 0;
    panel.pending = [];
    panel.writes = [];
    auth.reset();
    network.bootstrap.mockReset().mockResolvedValue(READY);
    network.consent.mockReset();
    network.daily.mockReset();
    local = new MemoryStorage();
    tabSession = new MemoryStorage();
    attributes = new Set(['data-account-sync-v2']);
    const win = Object.assign(new EventTarget(), { localStorage: local, sessionStorage: tabSession });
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
    vi.stubGlobal('navigator', {
      locks: {
        request: async (_name: string, _options: unknown, callback: () => unknown) => callback(),
      },
    });
    installBaseReader(win);
  });

  afterEach(async () => {
    // Unmount: the panel's own cleanups, then the tab's bootstrap.
    for (const effect of panel.effects) effect?.cleanup?.();
    stopBootstrap?.();
    stopBootstrap = null;
    await settle();
    panel.active = false;
    vi.unstubAllGlobals();
    expect(auth.listenerErrors).toEqual([]);
  });

  describe('the same account again keeps the panel as it is', () => {
    it.each(['bootstrap first', 'panel first'] as const)(
      'on a return to the tab, a token refresh and a profile update (%s)',
      async (order) => {
        await readyFor(order);
        const settled = views().length;
        const grant = tabSession.getItem(ACCOUNT_V2_PROFILE_ACCESS_KEY);

        auth.showTab();
        await settle();
        auth.stored = sessionOf(A, 'token-a-2');
        auth.notify('TOKEN_REFRESHED', auth.stored);
        await settle();
        auth.showTab();
        await settle();
        auth.notify('USER_UPDATED', sessionOf(A, 'token-a-2', 'renamed@example.test'));
        await settle();

        // No loading view, no second account bootstrap, the same lease.
        expect(views().slice(settled)).toEqual([]);
        expect(state.view()).toBe('ready');
        expect(network.bootstrap).toHaveBeenCalledTimes(1);
        expect(tabSession.getItem(ACCOUNT_V2_PROFILE_ACCESS_KEY)).toBe(grant);
        // Later requests use the refreshed session.
        const tree = renderPanel();
        expect(tree.find((node) => node.type === AccountChartEmails)?.props.accessToken).toBe('token-a-2');
        expect(tree.find((node) => node.props.class === 'pf-account-v2__email')?.props.children)
          .toBe('renamed@example.test');
      },
    );

    it('finishes an action already under way across a token refresh', async () => {
      await readyFor();
      let answer!: (value: unknown) => void;
      network.consent.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
      const turnOn = renderPanel().find((node) => (
        node.type === 'button' && node.props.children === 'Turn on private chart sync'
      ));
      turnOn!.props.onClick();
      // The request's fingerprint is digested off the main thread.
      await vi.waitFor(() => expect(network.consent).toHaveBeenCalledTimes(1), { timeout: 15_000, interval: 10 });
      expect(state.busy()).toBe(true);

      auth.stored = sessionOf(A, 'token-a-2');
      auth.notify('TOKEN_REFRESHED', auth.stored);
      await settle();
      expect(state.busy()).toBe(true);
      answer({ outcome: 'granted' });
      await vi.waitFor(() => expect(state.busy()).toBe(false), { timeout: 15_000, interval: 10 });

      expect(state.account()?.consent).toBe('granted');
      expect(state.message()).toBe('Private chart sync is on. Nothing uploads until you choose and confirm one self chart below.');
      expect(views()).toEqual(['loading', 'ready']);
      expect(network.bootstrap).toHaveBeenCalledTimes(1);
    }, 30_000);

    it('keeps a settled hand-off view until profile access changes', async () => {
      // B signs in on a browser whose profile A owns: the panel offers the hand-off.
      ownBy(A);
      auth.stored = sessionOf(B, 'token-b-1');
      startBootstrap();
      await subscribed(1);
      await mountPanel();
      auth.initialize();
      await settle();
      expect(state.view()).toBe('boundary');
      expect(network.bootstrap).not.toHaveBeenCalled();
      const settled = views().length;

      auth.showTab();
      auth.stored = sessionOf(B, 'token-b-2');
      auth.notify('TOKEN_REFRESHED', auth.stored);
      await settle();
      expect(views().slice(settled)).toEqual([]);
      expect(state.session()?.access_token).toBe('token-b-2');

      // Another tab's owner transition revokes this tab's lease; the next
      // event for the same account looks at the browser again.
      window.dispatchEvent(new Event(ACCOUNT_V2_PROFILE_REVOKE_EVENT));
      auth.showTab();
      await settle();
      expect(views().slice(settled)).toEqual(['loading', 'boundary']);
    });
  });

  describe('a change the bootstrap makes in its own listener is seen', () => {
    it('starts again when the same account’s event makes the bootstrap evaluate afresh, whatever the listener order', async () => {
      await readyFor('panel first');
      const settled = views().length;
      // The bootstrap keeps no lease while a kept-charts record stands: on the
      // next event it revokes, relocks the profile to the account and grants
      // again. The panel heard the event first, while the grant still stood.
      retainFor(A);
      auth.showTab();
      await settle();

      expect(views().slice(settled)).toEqual(['loading', 'ready']);
      expect(network.bootstrap).toHaveBeenCalledTimes(2);
      expect(local.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY)).toBeNull();
      expect(grantInTab()).toEqual({ version: 1, mode: 'account', accountId: A });
    });

    it('starts again on the next event after a start that decided nothing', async () => {
      ownBy(A);
      auth.stored = sessionOf(A, 'token-a-1');
      startBootstrap();
      auth.initialize();
      await subscribed(1);
      let answer!: (value: unknown) => void;
      network.bootstrap.mockImplementationOnce(() => new Promise((resolve) => { answer = resolve; }));
      await mountPanel();
      await settle();
      expect(network.bootstrap).toHaveBeenCalledTimes(1);

      // Profile access is announced again while the account bootstrap is in
      // flight, so that start stops without deciding.
      window.dispatchEvent(new Event('zodiacs:profile-access'));
      answer(READY);
      await settle();
      expect(state.view()).toBe('loading');

      auth.showTab();
      await settle();
      expect(state.view()).toBe('ready');
      expect(network.bootstrap).toHaveBeenCalledTimes(2);
    });
  });

  describe('another account, a sign-out, no session or an unreadable one drops the account at once', () => {
    it('starts another account afresh, with nothing chosen for the first one', async () => {
      await readyFor();
      renderPanel().find((node) => node.props.id === 'account-delete-confirmation')!
        .props.onInput({ target: { value: 'DELETE' } });
      expect(state.deleteText()).toBe('DELETE');

      auth.stored = sessionOf(B, 'token-b-1');
      auth.notify('SIGNED_IN', auth.stored);
      // At once, before anything settles.
      expect(state.view()).toBe('loading');
      expect(state.session()?.user.id).toBe(B);
      expect(state.account()).toBeNull();
      expect(state.deleteText()).toBe('');
      expect(state.clearDeviceOnDelete()).toBe(true);

      await settle();
      // B does not own this browser's profile: the hand-off, never A's synced view.
      expect(state.view()).toBe('boundary');
      expect(state.account()).toBeNull();
      expect(grantInTab()).toBeNull();
      expect(network.bootstrap.mock.calls.map(([token]) => token)).toEqual(['token-a-1']);
    });

    it.each([
      ['SIGNED_OUT', null],
      ['SIGNED_OUT carrying a session', 'session'],
      ['TOKEN_REFRESHED without a session', null],
    ] as const)('tears down on %s', async (label, carried) => {
      await readyFor();
      const event = label.startsWith('SIGNED_OUT') ? 'SIGNED_OUT' : 'TOKEN_REFRESHED';
      auth.stored = null;
      auth.notify(event, carried === 'session' ? sessionOf(A, 'token-a-1') : null);

      expect(state.view()).toBe('signed-out');
      expect(state.session()).toBeNull();
      expect(state.account()).toBeNull();
      expect(state.busy()).toBe(false);
      await settle();
      expect(state.view()).toBe('signed-out');
      expect(grantInTab()).toBeNull();
      expect(renderPanel().some((node) => node.type === AccountChartEmails)).toBe(false);
      expect(network.bootstrap).toHaveBeenCalledTimes(1);
    });

    it('holds no account while the session cannot be read, then starts again with one that can', async () => {
      await readyFor();
      const unreadable = {
        access_token: 'token-a-2',
        get user(): never { throw new Error('user not available'); },
      };
      auth.notify('SIGNED_IN', unreadable);

      expect(state.view()).toBe('error');
      expect(state.session()).toBeNull();
      expect(state.account()).toBeNull();
      expect(state.message()).toBe(UNAVAILABLE);
      await settle();
      expect(grantInTab()).toBeNull();
      expect(renderPanel().some((node) => node.type === AccountChartEmails)).toBe(false);

      auth.showTab();
      await settle();
      expect(state.view()).toBe('ready');
      expect(network.bootstrap).toHaveBeenCalledTimes(2);
    });
  });

  describe('the session snapshot as the panel mounts', () => {
    async function grantedBeforeThePanelMounts() {
      ownBy(A);
      auth.stored = sessionOf(A, 'token-a-1');
      startBootstrap();
      auth.initialize();
      await subscribed(1);
      expect(grantInTab()).toEqual({ version: 1, mode: 'account', accountId: A });
    }

    it('starts once when the replay and the read name the same account', async () => {
      await grantedBeforeThePanelMounts();
      await mountPanel();
      await settle();
      expect(state.view()).toBe('ready');
      expect(views()).toEqual(['loading', 'ready']);
      expect(network.bootstrap).toHaveBeenCalledTimes(1);
    });

    it.each(['replay first', 'read first'] as const)(
      'lets a successful read decide over a replay that could not read the session (%s)',
      async (order) => {
        await grantedBeforeThePanelMounts();
        auth.readFails = true;
        const read = holdNextRead();
        const replays = order === 'read first' ? holdReplays() : null;
        await mountPanel();
        auth.readFails = false;

        if (order === 'replay first') {
          expect(state.view()).toBe('signed-out');
          read.resolve(sessionOf(A, 'token-a-1'));
        } else {
          read.resolve(sessionOf(A, 'token-a-1'));
          await settle();
          expect(state.view()).toBe('ready');
          replays!.release();
        }
        await settle();
        expect(state.view()).toBe('ready');
        expect(network.bootstrap).toHaveBeenCalledTimes(1);
      },
    );

    it('keeps what a replay decided when the read then fails', async () => {
      await grantedBeforeThePanelMounts();
      const read = holdNextRead();
      await mountPanel();
      expect(state.view()).toBe('ready');
      read.reject(new Error('session read failed'));
      await settle();
      expect(state.view()).toBe('ready');
      expect(state.message()).toBe('');
      expect(network.bootstrap).toHaveBeenCalledTimes(1);
    });
  });

  describe('chart emails keep their check through a token refresh', () => {
    type ChartEmailsProps = Parameters<typeof AccountChartEmails>[0];
    const props: ChartEmailsProps = {
      accessToken: 'token-a-1',
      email: null,
      syncedChartId: null,
      consent: 'pending',
      disabled: false,
      onConsentChange: () => {},
    };
    const preference = {
      enabled: false,
      pending: false,
      paused: false,
      requiresConfirmation: false,
      chartId: null,
      timezone: null,
      confirmedAt: null,
      maskedEmail: null,
    };

    function renderChartEmails(next: ChartEmailsProps) {
      panel.cursor = 0;
      panel.effectCursor = 0;
      AccountChartEmails(next);
      for (const run of panel.pending.splice(0)) run();
    }

    it('reloads nothing already checked, and retries a check that failed', async () => {
      attributes.add('data-daily-email-lifecycle');
      network.daily.mockResolvedValue(preference);
      renderChartEmails(props);
      await settle();
      expect(network.daily.mock.calls.map(([token]) => token)).toEqual(['token-a-1']);
      renderChartEmails({ ...props, accessToken: 'token-a-2' });
      await settle();
      expect(network.daily).toHaveBeenCalledTimes(1);

      // A fresh mount whose check fails tries again with the next token.
      panel.slots = [];
      panel.effects = [];
      network.daily.mockReset().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(preference);
      renderChartEmails(props);
      await settle();
      renderChartEmails({ ...props, accessToken: 'token-a-2' });
      await settle();
      expect(network.daily.mock.calls.map(([token]) => token)).toEqual(['token-a-1', 'token-a-2']);
    });
  });

  describe('signing out when the server does not confirm', () => {
    function cacheStorage(names: string[]) {
      const open = new Set(names);
      return {
        open,
        keys: vi.fn(async () => [...open]),
        delete: vi.fn(async (name: string) => open.delete(name)),
      };
    }

    /** Account A's synced view, with the page's reload and the browser's Cache Storage watched. */
    async function readyToSignOut() {
      const reload = vi.fn();
      Object.assign(window, { location: { reload } });
      const storage = cacheStorage(['zodiacs-shell-build1', 'zodiacs-data-build1', 'other-app']);
      vi.stubGlobal('caches', storage);
      await readyFor();
      return { reload, storage };
    }

    function press(label: string) {
      const button = renderPanel().find((node) => node.type === 'button' && node.props.children === label);
      expect(button).toBeDefined();
      button!.props.onClick();
    }

    it('clears all Zodiacs data, removes the stored session itself and says so, without a reload', async () => {
      const { reload, storage } = await readyToSignOut();
      auth.signOutFails = true;
      press('Sign out · clear all Zodiacs data');
      await vi.waitFor(() => expect(state.view()).toBe('signed-out'), { timeout: 15_000, interval: 10 });

      expect(reload).not.toHaveBeenCalled();
      expect(auth.stored).toBeNull();
      expect(state.message()).toBe(SIGN_OUT_UNCONFIRMED_MESSAGE);
      expect(state.busy()).toBe(false);
      expect([...storage.open]).toEqual(['other-app']);
      expect(local.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)).toBeNull();
    }, 30_000);

    it('stays signed in, and says so, when the stored session cannot be removed either', async () => {
      const { reload } = await readyToSignOut();
      auth.signOutFails = true;
      auth.forgetFails = true;
      press('Sign out · clear all Zodiacs data');
      await vi.waitFor(() => expect(state.message()).toBe(SIGN_OUT_STOPPED_MESSAGE), { timeout: 15_000, interval: 10 });

      expect(reload).not.toHaveBeenCalled();
      expect(auth.stored).not.toBeNull();
      expect(state.busy()).toBe(false);
      expect(state.view()).toBe('ready');
    }, 30_000);

    it('keeps this device as chosen and signs it out in place, without a reload', async () => {
      const { reload, storage } = await readyToSignOut();
      auth.signOutFails = true;
      press('Sign out · keep this device');
      await vi.waitFor(() => expect(state.view()).toBe('signed-out'), { timeout: 15_000, interval: 10 });

      expect(reload).not.toHaveBeenCalled();
      expect(auth.stored).toBeNull();
      expect(state.message()).toBe(SIGN_OUT_UNCONFIRMED_MESSAGE);
      expect(JSON.parse(local.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY) ?? 'null')).toMatchObject({ accountId: A });
      expect(storage.delete).not.toHaveBeenCalled();
    }, 30_000);

    it('reloads into the cleared browser once the server confirms', async () => {
      const { reload, storage } = await readyToSignOut();
      press('Sign out · clear all Zodiacs data');
      await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1), { timeout: 15_000, interval: 10 });

      expect(auth.stored).toBeNull();
      expect([...storage.open]).toEqual(['other-app']);
    }, 30_000);
  });
});

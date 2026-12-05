import { describe, expect, it } from 'vitest';
import { ACCOUNT_V2_LOCAL_OWNER_KEY, type AccountV2Storage } from '../lib/account-v2/local-state';
import type { ProfileAccessGrant } from '../lib/account-v2/profile-access';
import { ACCOUNT_BOUNDARY_PROFILE_KEYS } from '../lib/account-v2/profile-boundary';
import { accountBoundProfileAccess, heldGrantAccount } from './AccountBoundProfileSurface';

const ACCOUNT_A = '11111111-1111-4111-8111-111111111111';
const ACCOUNT_B = '22222222-2222-4222-8222-222222222222';

class MemoryStorage implements AccountV2Storage {
  readonly values = new Map<string, string>();
  get length() { return this.values.size; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

describe('account-bound profile rendering', () => {
  it('keeps local charts usable without an account', () => {
    const storage = new MemoryStorage();
    storage.setItem(ACCOUNT_BOUNDARY_PROFILE_KEYS[0], JSON.stringify({ version: 1, charts: [{}] }));
    expect(accountBoundProfileAccess(storage, null, true, 'unowned')).toBe('visible');
  });

  it('shows a profile only to its matching signed-in owner', () => {
    const storage = new MemoryStorage();
    storage.setItem(ACCOUNT_BOUNDARY_PROFILE_KEYS[0], JSON.stringify({ version: 1, charts: [{}] }));
    storage.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: ACCOUNT_A }));
    expect(accountBoundProfileAccess(storage, ACCOUNT_A)).toBe('visible');
    expect(accountBoundProfileAccess(storage, ACCOUNT_B)).toBe('withheld');
  });

  it('shows a profile signed out only on a grant the bootstrap gives signed out', () => {
    const storage = new MemoryStorage();
    storage.setItem(ACCOUNT_BOUNDARY_PROFILE_KEYS[0], JSON.stringify({ version: 1, charts: [{}] }));
    storage.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: ACCOUNT_A }));
    expect(accountBoundProfileAccess(storage, null, true, 'unowned')).toBe('visible');
    expect(accountBoundProfileAccess(storage, null, true, 'retained')).toBe('visible');
    // The bootstrap still holds a signed-in session this gate no longer sees.
    expect(accountBoundProfileAccess(storage, null, true, 'account')).toBe('withheld');
    expect(accountBoundProfileAccess(storage, null, true, null)).toBe('withheld');
    expect(accountBoundProfileAccess(storage, null, false, 'unowned')).toBe('withheld');
    // Signed in, the local owner decides whatever the grant says.
    expect(accountBoundProfileAccess(storage, ACCOUNT_A, true, 'account')).toBe('visible');
    expect(accountBoundProfileAccess(storage, ACCOUNT_B, true, 'account')).toBe('withheld');
    expect(accountBoundProfileAccess(storage, ACCOUNT_A, false, 'account')).toBe('withheld');
  });

  it('fails closed on malformed owner state', () => {
    const storage = new MemoryStorage();
    storage.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, '{bad');
    expect(accountBoundProfileAccess(storage, ACCOUNT_A)).toBe('withheld');
  });
});

describe('the account whose own grant an auth event finds held', () => {
  const grantA: ProfileAccessGrant = { version: 1, mode: 'account', accountId: ACCOUNT_A };
  const sessionA = { user: { id: ACCOUNT_A } };

  function ownedBy(accountId: string | null) {
    const storage = new MemoryStorage();
    storage.setItem(ACCOUNT_BOUNDARY_PROFILE_KEYS[0], JSON.stringify({ version: 1, charts: [{}] }));
    if (accountId) storage.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId }));
    return storage;
  }

  it('names the session’s account when this tab holds that account’s own grant over a browser it owns', () => {
    const storage = ownedBy(ACCOUNT_A);
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', true, grantA)).toBe(ACCOUNT_A);
    expect(heldGrantAccount(storage, sessionA, 'SIGNED_IN', true, grantA)).toBe(ACCOUNT_A);
    expect(heldGrantAccount(storage, sessionA, 'USER_UPDATED', true, grantA)).toBe(ACCOUNT_A);
  });

  it('names nobody for another account, a sign-out or a session it cannot read', () => {
    const storage = ownedBy(ACCOUNT_A);
    expect(heldGrantAccount(storage, { user: { id: ACCOUNT_B } }, 'SIGNED_IN', true, grantA)).toBeNull();
    expect(heldGrantAccount(storage, null, 'TOKEN_REFRESHED', true, grantA)).toBeNull();
    expect(heldGrantAccount(storage, null, 'SIGNED_OUT', true, grantA)).toBeNull();
    // A sign-out never keeps anything, whatever session it carries.
    expect(heldGrantAccount(storage, sessionA, 'SIGNED_OUT', true, grantA)).toBeNull();
    expect(heldGrantAccount(storage, { user: null }, 'SIGNED_IN', true, grantA)).toBeNull();
    expect(heldGrantAccount(storage, { user: { id: 42 } }, 'SIGNED_IN', true, grantA)).toBeNull();
    const unreadable = { user: new Proxy({}, { get() { throw new Error('user not available'); } }) };
    expect(heldGrantAccount(storage, unreadable, 'TOKEN_REFRESHED', true, grantA)).toBeNull();
  });

  it('names nobody unless access is allowed on that account’s own grant', () => {
    const storage = ownedBy(ACCOUNT_A);
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', false, grantA)).toBeNull();
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', true, null)).toBeNull();
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', true, { version: 1, mode: 'unowned' })).toBeNull();
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', true,
      { version: 1, mode: 'retained', accountId: ACCOUNT_A })).toBeNull();
    expect(heldGrantAccount(storage, sessionA, 'TOKEN_REFRESHED', true,
      { version: 1, mode: 'account', accountId: ACCOUNT_B })).toBeNull();
  });

  it('names nobody when the browser is not that account’s own', () => {
    const grantB: ProfileAccessGrant = { version: 1, mode: 'account', accountId: ACCOUNT_B };
    expect(heldGrantAccount(ownedBy(ACCOUNT_A), { user: { id: ACCOUNT_B } }, 'SIGNED_IN', true, grantB)).toBeNull();
    expect(heldGrantAccount(ownedBy(null), sessionA, 'SIGNED_IN', true, grantA)).toBeNull();
    const malformed = new MemoryStorage();
    malformed.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, '{bad');
    expect(heldGrantAccount(malformed, sessionA, 'SIGNED_IN', true, grantA)).toBeNull();
    const empty = new MemoryStorage();
    expect(heldGrantAccount(empty, sessionA, 'SIGNED_IN', true, grantA)).toBeNull();
  });
});

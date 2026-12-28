import { afterEach, describe, expect, it, vi } from 'vitest';
import { MY_SIGN_EVENT, MY_SIGN_KEY, forgetSiteSign, isSignSlug, readMySign, readSiteSign, rememberMySign } from './my-sign';
import { PROFILE_SUN_SIGN_KEY } from './profile/sun-sign-reader.mjs';

function stubStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
  });
  const events: unknown[] = [];
  vi.stubGlobal('window', { dispatchEvent: (event: { detail: unknown }) => { events.push(event.detail); return true; } });
  vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init: { detail: unknown }) {} get detail() { return this.init.detail; } });
  return { store, events };
}

afterEach(() => vi.unstubAllGlobals());

describe('remember my sign', () => {
  it('keeps only a sign slug in this browser, never a birth date, time or place', () => {
    const { store, events } = stubStorage();
    expect(rememberMySign('leo')).toBe(true);
    expect([...store.entries()]).toEqual([[MY_SIGN_KEY, 'leo']]);
    expect(readMySign()).toBe('leo');
    expect(events).toEqual(['leo']);
    expect(rememberMySign(null)).toBe(true);
    expect(store.size).toBe(0);
    expect(readMySign()).toBeNull();
    expect(MY_SIGN_EVENT).toBe('zodiacs:my-sign');
  });

  it('accepts only the twelve sign slugs', () => {
    stubStorage();
    localStorage.setItem(MY_SIGN_KEY, '1990-04-17');
    expect(readMySign()).toBeNull();
    expect(isSignSlug('virgo')).toBe(true);
    expect(isSignSlug('ophiuchus')).toBe(false);
  });

  it('reports blocked storage instead of throwing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    });
    expect(readMySign()).toBeNull();
    expect(rememberMySign('leo')).toBe(false);
    expect(readSiteSign()).toBeNull();
    expect(forgetSiteSign('leo')).toBe(false);
  });

  it('uses a Today choice without copying it to the device sign or Guide', () => {
    const { store } = stubStorage();
    store.set(PROFILE_SUN_SIGN_KEY, 'leo');
    expect(readSiteSign()).toBe('leo');
    expect(readMySign()).toBeNull();
    expect([...store]).toEqual([[PROFILE_SUN_SIGN_KEY, 'leo']]);
    expect(forgetSiteSign('leo')).toBe(true);
    expect(store.size).toBe(0);
  });

  it.each(['leo', 'virgo'])('forgets a matching Today choice and leaves a different one alone: %s', (today) => {
    const { store } = stubStorage();
    store.set(PROFILE_SUN_SIGN_KEY, today);
    store.set('zodiacs:last-sign-guide:v1', 'taurus');
    rememberMySign('leo');
    expect(store.get(PROFILE_SUN_SIGN_KEY)).toBe(today);
    expect(readSiteSign()).toBe('leo');
    expect(forgetSiteSign('leo')).toBe(true);
    expect(store.has(MY_SIGN_KEY)).toBe(false);
    expect(readSiteSign()).toBe(today === 'leo' ? null : 'virgo');
    expect(store.get('zodiacs:last-sign-guide:v1')).toBe('taurus');
  });

  it('rejects stale Forget, malformed slugs and access to the profile sign while locked', () => {
    const { store } = stubStorage();
    store.set(MY_SIGN_KEY, 'Leo');
    store.set(PROFILE_SUN_SIGN_KEY, 'ophiuchus');
    expect(readSiteSign()).toBeNull();
    store.set(PROFILE_SUN_SIGN_KEY, 'leo');
    vi.stubGlobal('document', { documentElement: { hasAttribute: () => true } });
    const reads = vi.spyOn(localStorage, 'getItem');
    expect(readSiteSign()).toBeNull();
    expect(forgetSiteSign('leo')).toBe(false);
    expect(reads).not.toHaveBeenCalledWith(PROFILE_SUN_SIGN_KEY);
    expect(store.get(PROFILE_SUN_SIGN_KEY)).toBe('leo');
    rememberMySign('virgo');
    expect(forgetSiteSign('leo')).toBe(false);
    expect(readMySign()).toBe('virgo');
  });
});

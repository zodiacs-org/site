import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { ACCOUNT_BOUNDARY_PROFILE_KEYS } from '../lib/account-v2/profile-boundary';
import { ACCOUNT_V2_LOCAL_OWNER_KEY, ACCOUNT_V2_RETAINED_OWNER_KEY } from '../lib/account-v2/storage-identity';

const source = readFileSync(new URL('../components/profile/ProfilePrepaint.astro', import.meta.url), 'utf8');
const start = source.indexOf('<script is:inline>', source.indexOf('{home && ('));
const script = source.slice(start + '<script is:inline>'.length, source.indexOf('</script>', start));

const PROFILE = 'zodiacs.profile.v1';
const SIGN = 'zodiacs:today-sun-sign:v1';
const mine = JSON.stringify({ version: 1, charts: [{ relationship: 'self', birth: { timeKnown: true }, summary: { angles: {}, houseSystem: 'whole' } }] });

/** Runs the head script as a page load does; `account` is a build with account sync v2, locked at first. */
function load({ account = true, local = {}, session = {}, search = '', reload = false }: {
  account?: boolean; local?: Record<string, string>; session?: Record<string, string>; search?: string; reload?: boolean;
} = {}) {
  const attributes = new Map<string, string>(account ? [['data-account-sync-v2', '']] : []);
  const events = new EventTarget();
  const timers: { run: () => void; ms: number }[] = [];
  const getItem = vi.fn((key: string) => local[key] ?? null);
  const pictures: string[] = [];
  let allowed = false;
  const store = (values: Record<string, string>) => ({ length: Object.keys(values).length, key: (i: number) => Object.keys(values)[i] ?? null });
  const sessionGet = vi.fn();
  runInNewContext(script, {
    document: { documentElement: {
      hasAttribute: (name: string) => attributes.has(name),
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name),
    } },
    window: {
      location: { search },
      performance: { getEntriesByType: () => [] },
      zodiacsProfileAccess: { canRead: () => allowed },
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    },
    performance: { getEntriesByType: () => [{ type: reload ? 'reload' : 'navigate' }] },
    localStorage: { ...store(local), getItem },
    sessionStorage: { ...store(session), getItem: sessionGet },
    setTimeout: (run: () => void, ms: number) => timers.push({ run, ms }),
    Image: class { set src(value: string) { pictures.push(value); } },
    URLSearchParams,
  });
  const marks = () => Object.fromEntries([...attributes].filter(([name]) => name.startsWith('data-pf-')));
  return {
    marks, getItem, sessionGet, timers, pictures,
    decide: (grant: boolean) => { allowed = grant; events.dispatchEvent(new Event('zodiacs:profile-access')); },
  };
}

describe('the Me page before its first paint', () => {
  it('holds a page back while the account gate keeps the profile locked, reading key names only', () => {
    const kept: Record<string, string>[] = [
      { [PROFILE]: mine }, { [SIGN]: 'leo' }, { [PROFILE]: mine, [SIGN]: 'leo' },
      // Everything the account gate decides about, and whose it is.
      ...[...ACCOUNT_BOUNDARY_PROFILE_KEYS, ACCOUNT_V2_LOCAL_OWNER_KEY, ACCOUNT_V2_RETAINED_OWNER_KEY].map((key) => ({ [key]: '{}' })),
    ];
    for (const local of kept) {
      const page = load({ local });
      // Never "nobody yet" for a browser that keeps something: that would be wrong a moment later.
      expect(page.marks()).toEqual({ 'data-pf-wait': '' });
      expect(page.getItem).not.toHaveBeenCalled();
      expect(page.pictures).toEqual([]);
    }
  });

  it('marks the state as soon as access is granted, still held for the island to show', () => {
    const chart = load({ local: { [PROFILE]: mine, [SIGN]: 'virgo' } });
    chart.decide(false);
    expect(chart.getItem).not.toHaveBeenCalled();
    chart.decide(true);
    expect(chart.marks()).toEqual({
      'data-pf-wait': '', 'data-pf-me': 'chart', 'data-pf-lead': 'house', 'data-pf-kept': '', 'data-pf-saved': '', 'data-pf-sign': '',
    });
    expect(chart.pictures).toHaveLength(12);
    const reads = chart.getItem.mock.calls.length;
    chart.decide(true);
    expect(chart.getItem).toHaveBeenCalledTimes(reads);

    const sun = load({ local: { [SIGN]: 'leo' } });
    sun.decide(true);
    expect(sun.marks()).toEqual({ 'data-pf-wait': '', 'data-pf-me': 'sun', 'data-pf-sun': 'leo', 'data-pf-sign': '' });
  });

  it('opens at once for a browser that keeps nothing, on the sign a link names if there is one', () => {
    expect(load().marks()).toEqual({ 'data-pf-me': 'none' });
    expect(load({ local: { 'other.key': '1' } }).marks()).toEqual({ 'data-pf-me': 'none' });
    expect(load({ search: '?sun=leo' }).marks()).toEqual({ 'data-pf-me': 'sun', 'data-pf-sun': 'leo', 'data-pf-sign': '' });
    expect(load({ search: '?sun=dragon' }).marks()).toEqual({ 'data-pf-me': 'none' });
  });

  it('knows a chart just made is on its way from the name of its key, and never opens it', () => {
    const session = { 'zodiacs.visit-chart.v1.x': 'private' };
    const page = load({ session, local: { [SIGN]: 'leo' } });
    expect(page.marks()).toEqual({ 'data-pf-visit': '', 'data-pf-wait': '' });
    page.decide(true);
    // The sign is kept although the chart leads: the closing block must not say nothing is.
    expect(page.marks()).toEqual({ 'data-pf-visit': '', 'data-pf-wait': '', 'data-pf-me': 'chart', 'data-pf-sign': '' });
    expect(page.sessionGet).not.toHaveBeenCalled();
    expect(load({ session, reload: true }).marks()).toEqual({ 'data-pf-me': 'none' });
  });

  it('says a slow decision is slow, and shows the rest of the page if none ever comes', () => {
    const page = load({ local: { [PROFILE]: mine } });
    const [slow, end] = page.timers;
    slow.run();
    expect(page.marks()).toEqual({ 'data-pf-wait': 'slow' });
    end.run();
    // Never "nobody yet" for a browser that keeps something, however long it takes.
    expect(page.marks()).toEqual({ 'data-pf-wait': 'late' });
    // Longer than a save waits for the same decision (PROFILE_ACCESS_WAIT_MS) and the page's own gate after it.
    expect(end.ms).toBeGreaterThan(16_000);
  });

  it('marks the state before the first paint without account sync, as before', () => {
    expect(load({ account: false, local: { [SIGN]: 'leo' } }).marks())
      .toEqual({ 'data-pf-me': 'sun', 'data-pf-sun': 'leo', 'data-pf-sign': '' });
    expect(load({ account: false, local: { [PROFILE]: '{broken' } }).marks()).toEqual({ 'data-pf-me': 'none' });
  });

  it('names a kept sign in the closing block whichever state the head is in', () => {
    const css = readFileSync(new URL('../styles/profile-home-states.css', import.meta.url), 'utf8');
    expect(css).toContain(":root[data-pf-me]:not([data-pf-kept]):not([data-pf-sign]) .pf-page--home .pf-safety__line--empty { display: block; }");
    expect(css).toContain(":root[data-pf-me][data-pf-sign]:not([data-pf-kept]) .pf-page--home .pf-safety__line--sign { display: block; }");
  });
});

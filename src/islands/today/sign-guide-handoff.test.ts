import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAST_SIGN_GUIDE_STORAGE_KEY, TODAY_SUN_SIGN_STORAGE_KEY, readOpeningSign } from './SunSignFallback';
import { PROFILE_SUN_SIGN_KEY } from '../../lib/profile/sun-sign-reader.mjs';
import { profileAccessAllowed } from '../../lib/account-v2/profile-access-reader';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const todaySource = read('../../pages/today/index.astro');
const start = todaySource.indexOf('    /* Private return-state hint.');
const headScript = todaySource.slice(start, todaySource.indexOf('</script>', start));

/** What the guard answers: account sync off (no guard on the page), or on
 *  with the guard allowing or refusing the saved profile. */
type Access = 'sync-off' | 'allowed' | 'refused';

/** What the page's head script names on <html> before first paint, and the
 *  keys it read on the way. */
function prePaint(values: Record<string, string>, access: Access): { sign: string | null; read: string[] } {
  const attributes = new Map<string, string>();
  const read: string[] = [];
  if (access !== 'sync-off') attributes.set('data-account-sync-v2', '');
  const window = Object.assign(new EventTarget(), access === 'sync-off'
    ? {}
    : { zodiacsProfileAccess: { canRead: () => access === 'allowed' } });
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name),
      hasAttribute: (name: string) => attributes.has(name),
    },
    addEventListener() {},
  };
  new Function('localStorage', 'document', 'window', 'livingChartEnabled', headScript)(
    { getItem: (key: string) => { read.push(key); return values[key] ?? null; } }, document, window, false,
  );
  return { sign: attributes.get('data-today-sun-sign') ?? null, read };
}

/** What the island opens on, and the keys it read on the way. */
function island(values: Record<string, string>, access: Access): { sign: string | null; read: string[] } {
  const read: string[] = [];
  const sign = readOpeningSign(
    { getItem: (key) => { read.push(key); return values[key] ?? null; } },
    profileAccessAllowed(
      access === 'sync-off' ? null : { canRead: () => access === 'allowed' },
      access !== 'sync-off',
    ),
  );
  return { sign, read };
}

const PROFILE_KEY = 'zodiacs.profile.v1';
const SAVED_PROFILE = { [PROFILE_KEY]: '{"version":1,"charts":[]}', [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' };

const CASES: Array<[string, Record<string, string>, string | null]> = [
  ['nothing remembered', {}, null],
  ['a guide read, no sign chosen', { [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }, 'virgo'],
  ['a chosen sign outranks the guide', { [TODAY_SUN_SIGN_STORAGE_KEY]: 'leo', [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }, 'leo'],
  ['a saved profile silences the guide', SAVED_PROFILE, null],
  ['a value that is not a sign is ignored', { [LAST_SIGN_GUIDE_STORAGE_KEY]: 'ophiuchus' }, null],
];

describe('sign guide hand-off', () => {
  it('finds the head script', () => {
    expect(start).toBeGreaterThan(0);
  });

  it.each(CASES)('%s: the island and the first paint agree', (_name, values, expected) => {
    expect(island(values, 'sync-off').sign).toBe(expected);
    expect(prePaint(values, 'sync-off').sign).toBe(expected);
    // With account sync on and the guard allowing the read, nothing differs.
    expect(island(values, 'allowed').sign).toBe(expected);
    expect(prePaint(values, 'allowed').sign).toBe(expected);
  });

  it('never looks for the saved profile while the access guard refuses it, in either half', () => {
    const first = prePaint(SAVED_PROFILE, 'refused');
    const later = island(SAVED_PROFILE, 'refused');
    // The hint stands until the saved chart can be read, and both halves say so.
    expect(first.sign).toBe('virgo');
    expect(later.sign).toBe('virgo');
    expect(first.read).not.toContain(PROFILE_KEY);
    expect(later.read).not.toContain(PROFILE_KEY);
    // The same storage with the guard allowing it: both read the profile and the hint gives way.
    expect(prePaint(SAVED_PROFILE, 'allowed')).toMatchObject({ sign: null });
    expect(prePaint(SAVED_PROFILE, 'allowed').read).toContain(PROFILE_KEY);
    expect(island(SAVED_PROFILE, 'allowed').read).toContain(PROFILE_KEY);
  });

  it('asks the guard itself when the island reads this browser', () => {
    const source = read('./SunSignFallback.tsx');
    expect(source).toContain('profileReadable: boolean = profileAccessAllowed()');
    expect(source).toContain('if (profileReadable && storage.getItem(PROFILE_STORAGE_KEY)) return null;');
  });

  it('keeps the hint apart from the chosen sign, which is also the profile\'s Sun sign', () => {
    expect(LAST_SIGN_GUIDE_STORAGE_KEY).not.toBe(TODAY_SUN_SIGN_STORAGE_KEY);
    expect(TODAY_SUN_SIGN_STORAGE_KEY).toBe(PROFILE_SUN_SIGN_KEY);
    // "Clear this browser" removes every key that starts with `zodiacs:`.
    expect(LAST_SIGN_GUIDE_STORAGE_KEY.startsWith('zodiacs:')).toBe(true);
  });

  it('is written by the English sign guide and read as a chosen sign nowhere', () => {
    const hint = read('../../components/SignGuideHint.astro');
    expect(hint).toContain(`localStorage.setItem('${LAST_SIGN_GUIDE_STORAGE_KEY}', sign)`);
    expect(read('../../pages/[sign]/index.astro')).toContain('<SignGuideHint sign={sign.slug} />');
    expect(read('../../pages/horoscopes/index.astro')).not.toContain(LAST_SIGN_GUIDE_STORAGE_KEY);
    expect(read('../../lib/profile/sun-sign-reader.mjs')).not.toContain(LAST_SIGN_GUIDE_STORAGE_KEY);
  });
});

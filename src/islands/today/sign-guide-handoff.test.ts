import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAST_SIGN_GUIDE_STORAGE_KEY, TODAY_SUN_SIGN_STORAGE_KEY, readOpeningSign } from './SunSignFallback';
import { PROFILE_SUN_SIGN_KEY } from '../../lib/profile/sun-sign-reader.mjs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const todaySource = read('../../pages/today/index.astro');
const start = todaySource.indexOf('    /* Private return-state hint.');
const headScript = todaySource.slice(start, todaySource.indexOf('</script>', start));

/** What the page's head script names on <html> before first paint. */
function prePaintSign(values: Record<string, string>): string | null {
  const attributes = new Map<string, string>();
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => attributes.set(name, value),
      removeAttribute: (name: string) => attributes.delete(name),
      hasAttribute: (name: string) => attributes.has(name),
    },
    addEventListener() {},
  };
  new Function('localStorage', 'document', 'window', 'livingChartEnabled', headScript)(
    { getItem: (key: string) => values[key] ?? null }, document, new EventTarget(), false,
  );
  return attributes.get('data-today-sun-sign') ?? null;
}

const CASES: Array<[string, Record<string, string>, string | null]> = [
  ['nothing remembered', {}, null],
  ['a guide read, no sign chosen', { [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }, 'virgo'],
  ['a chosen sign outranks the guide', { [TODAY_SUN_SIGN_STORAGE_KEY]: 'leo', [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }, 'leo'],
  ['a saved profile silences the guide', { 'zodiacs.profile.v1': '{"version":1,"charts":[]}', [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }, null],
  ['a value that is not a sign is ignored', { [LAST_SIGN_GUIDE_STORAGE_KEY]: 'ophiuchus' }, null],
];

describe('sign guide hand-off', () => {
  it('finds the head script', () => {
    expect(start).toBeGreaterThan(0);
  });

  it.each(CASES)('%s: the island and the first paint agree', (_name, values, expected) => {
    expect(readOpeningSign({ getItem: (key) => values[key] ?? null })).toBe(expected);
    expect(prePaintSign(values)).toBe(expected);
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

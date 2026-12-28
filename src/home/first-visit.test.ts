import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  CHOSEN_SIGN_KEYS,
  FIRST_VISIT_SCRIPT,
  FIRST_VISIT_SIGN_HREF,
  HOME_KNOWN_ATTRIBUTE,
  VISIT_CHART_KEY_PREFIX,
} from './first-visit.mjs';
import { MY_SIGN_KEY } from '../lib/my-sign';
import { TODAY_SIGN_LINK } from '../server/horoscope-landing';

const root = resolve(__dirname, '../..');

/** Runs the head script against a fake page and storage; returns the root's attributes. */
function run({
  attributes = [] as string[],
  storage = {} as Record<string, string>,
  session = [] as string[],
  refuseStorage = false,
} = {}) {
  const present = new Set(attributes);
  const reads: string[] = [];
  const window = new EventTarget();
  runInNewContext(FIRST_VISIT_SCRIPT, {
    window,
    document: {
      documentElement: {
        hasAttribute: (name: string) => present.has(name),
        setAttribute: (name: string) => { present.add(name); },
        removeAttribute: (name: string) => { present.delete(name); },
      },
    },
    localStorage: {
      getItem(key: string) {
        if (refuseStorage) throw new Error('SecurityError');
        reads.push(key);
        return Object.hasOwn(storage, key) ? storage[key] : null;
      },
      setItem() { throw new Error('the first visit script must never store anything'); },
      removeItem() { throw new Error('the first visit script must never remove anything'); },
    },
    // Key names only: reading, writing or removing a value has no method here.
    sessionStorage: { length: session.length, key: (index: number) => session[index] ?? null },
  });
  const restore = () => {
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    return present.has(HOME_KNOWN_ATTRIBUTE);
  };
  return { known: present.has(HOME_KNOWN_ATTRIBUTE), reads, restore };
}

describe('first visit gives before it asks (ZOD-470)', () => {
  it('treats a device with nothing saved as a first visit', () => {
    expect(run().known).toBe(false);
  });

  it('keeps a saved chart on the returning hero', () => {
    expect(run({ attributes: ['data-home-returning'] }).known).toBe(true);
  });

  it('keeps a saved profile whose values are still locked on the returning hero', () => {
    expect(run({ attributes: ['data-home-access-pending'] }).known).toBe(true);
  });

  it.each(CHOSEN_SIGN_KEYS)('keeps a sign chosen before (%s) on the returning hero', (key) => {
    expect(run({ storage: { [key]: 'leo' } }).known).toBe(true);
  });

  it('knows a chart calculated in this visit by its key name alone', () => {
    expect(run({ session: ['another-key', `${VISIT_CHART_KEY_PREFIX}guest`] }).known).toBe(true);
    expect(run({ session: ['another-key', 'zodiacs.visit-current.v1'] }).known).toBe(false);
    // The handoff itself writes under the same name.
    expect(readFileSync(resolve(root, 'src/lib/profile/visit-navigation.js'), 'utf8')).toContain(`'${VISIT_CHART_KEY_PREFIX}`);
  });

  it('reads the same keys as Remember my sign and Today', () => {
    expect(CHOSEN_SIGN_KEYS).toContain(MY_SIGN_KEY);
    const today = readFileSync(resolve(root, 'src/pages/today/index.astro'), 'utf8');
    for (const key of CHOSEN_SIGN_KEYS.filter((entry) => entry !== MY_SIGN_KEY)) {
      expect(today).toContain(`localStorage.setItem('${key}'`);
    }
  });

  it('ignores anything that is not a sign, and the guide hint', () => {
    expect(run({ storage: { 'zodiacs.my-sign.v1': 'not-a-sign' } }).known).toBe(false);
    expect(run({ storage: { 'zodiacs:today-sun-sign:v1': 'LEO' } }).known).toBe(false);
    expect(run({ storage: { 'zodiacs:last-sign-guide:v1': 'leo' } }).known).toBe(false);
  });

  it('shows the first visit when storage is refused', () => {
    expect(run({ refuseStorage: true }).known).toBe(false);
  });

  it('checks again on a cached return after Make or Forget', () => {
    const storage: Record<string, string> = {};
    const home = run({ storage });
    expect(home.known).toBe(false);
    storage[MY_SIGN_KEY] = 'leo';
    expect(home.restore()).toBe(true);
    delete storage[MY_SIGN_KEY];
    expect(home.restore()).toBe(false);
  });

  it('reads nothing once the greeting has already said the visitor is known', () => {
    expect(run({ attributes: ['data-home-returning'] }).reads).toEqual([]);
  });

  it('opens Today on the sign through the landing page hand-off, at its cards', () => {
    expect(FIRST_VISIT_SIGN_HREF('leo')).toBe(`${TODAY_SIGN_LINK}leo#signs`);
    // The address carries a sign and nothing else: never a birth detail.
    expect(FIRST_VISIT_SIGN_HREF('leo')).toMatch(/^\/today\/\?sun=[a-z]+#signs$/u);
  });

  it('runs in the head after the greeting hint and before the hero', () => {
    const page = readFileSync(resolve(root, 'src/pages/index.astro'), 'utf8');
    const greeting = page.indexOf('<HomeReturningPrepaint slot="head" />');
    const firstVisit = page.indexOf('<script slot="head" is:inline set:html={FIRST_VISIT_SCRIPT} />');
    const hero = page.indexOf('<section class="hero container">');
    expect(greeting).toBeGreaterThan(0);
    expect(firstVisit).toBeGreaterThan(greeting);
    expect(hero).toBeGreaterThan(firstVisit);
  });
});

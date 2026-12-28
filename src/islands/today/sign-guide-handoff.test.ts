import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LAST_SIGN_GUIDE_STORAGE_KEY, TODAY_SUN_SIGN_STORAGE_KEY, readOpeningSign } from './SunSignFallback';
import { PROFILE_SUN_SIGN_KEY } from '../../lib/profile/sun-sign-reader.mjs';
import { profileAccessAllowed } from '../../lib/account-v2/profile-access-reader';
import {
  clearAllZodiacsDataFromDevice,
  completeDeletedAccountLocalData,
} from '../../lib/account-v2/profile-boundary';
import { ACCOUNT_V2_LOCAL_OWNER_KEY } from '../../lib/account-v2/local-state';
import type { AccountV2Storage } from '../../lib/account-v2/storage-identity';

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
  ['a site sign on its own', { 'zodiacs.my-sign.v1': 'leo' }, 'leo'],
  ['a site sign before an earlier Today choice', { 'zodiacs.my-sign.v1': 'leo', [TODAY_SUN_SIGN_STORAGE_KEY]: 'virgo' }, 'leo'],
  ['an invalid site sign falls back to Today', { 'zodiacs.my-sign.v1': 'LEO', [TODAY_SUN_SIGN_STORAGE_KEY]: 'virgo' }, 'virgo'],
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

  it('takes a sign from a shared card\'s page (?sun=) as the picked sign, then out of the address', () => {
    const run = (href: string, values: Record<string, string> = {}) => {
      const attributes = new Map<string, string>();
      const stored = new Map(Object.entries(values));
      const replaced: string[] = [];
      const window = Object.assign(new EventTarget(), {
        location: { href },
        history: { state: null, replaceState: (_state: unknown, _title: string, url: string) => { replaced.push(url); } },
      });
      const document = {
        documentElement: {
          setAttribute: (name: string, value: string) => attributes.set(name, value),
          removeAttribute: (name: string) => attributes.delete(name),
          hasAttribute: (name: string) => attributes.has(name),
        },
        addEventListener() {},
      };
      new Function('localStorage', 'document', 'window', 'livingChartEnabled', headScript)(
        { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
        document, window, false,
      );
      return { sign: attributes.get('data-today-sun-sign') ?? null, chosen: stored.get(TODAY_SUN_SIGN_STORAGE_KEY) ?? null, replaced };
    };
    // A tap on Aries under "And yours?": Aries is the picked sign, in place of the one before.
    expect(run('https://zodiacs.org/today/?sun=aries', { [TODAY_SUN_SIGN_STORAGE_KEY]: 'leo' }))
      .toEqual({ sign: 'aries', chosen: 'aries', replaced: ['/today/'] });
    // Anything else is dropped from the address and changes nothing.
    expect(run('https://zodiacs.org/today/?sun=ophiuchus&x=1#a', { [TODAY_SUN_SIGN_STORAGE_KEY]: 'leo' }))
      .toEqual({ sign: 'leo', chosen: 'leo', replaced: ['/today/?x=1#a'] });
    // No sign in the address: the page opens as it did.
    expect(run('https://zodiacs.org/today/', { [LAST_SIGN_GUIDE_STORAGE_KEY]: 'virgo' }))
      .toEqual({ sign: 'virgo', chosen: null, replaced: [] });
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

  it('is named on the privacy page while both signs stay in local storage', () => {
    // The owner-approved sentence of 2026-12-10 and its translation on each translated page, which says "clear this
    // browser" the way that page's "Your choices" list does. Only the English Today page and the English sign guides
    // write either key (the file list below holds that), so each translation names the English pages.
    const SENTENCES: Record<string, string> = {
      privacy: 'The sign you pick on Today and the sign of the last guide you read are remembered in this browser only, and are removed when you clear this browser.',
      'es/privacy': 'El signo que eliges en la versión en inglés de la página «Hoy» y el signo de la última guía que leíste en inglés se guardan solo en este navegador, y se eliminan cuando borras los datos de este navegador.',
      'fr/privacy': 'Le signe que tu choisis sur la version en anglais de la page «\u202fAujourd’hui\u202f» et le signe du dernier guide que tu as lu en anglais sont mémorisés uniquement dans ce navigateur, et ils sont supprimés quand tu effaces ce navigateur.',
      'it/privacy': 'Il segno che scegli nella versione in inglese della pagina «Oggi» e il segno dell’ultima guida che hai letto in inglese sono memorizzati solo in questo browser, e vengono eliminati quando cancelli i dati di questo browser.',
      'pt/privacy': 'O signo que você escolhe na versão em inglês da página “Hoje” e o signo do último guia que você leu em inglês ficam guardados apenas neste navegador e são removidos quando você limpa este navegador.',
      'ru/privacy': 'Знак, который вы выбираете на английской странице «Сегодня», и знак, английский гид по которому вы прочитали последним, запоминаются только в этом браузере и удаляются, когда вы очищаете этот браузер.',
    };
    for (const [page, sentence] of Object.entries(SENTENCES)) {
      expect(read(`../../pages/${page}/index.astro`).replace(/[ \n]+/gu, ' '), page).toContain(sentence);
    }

    // What makes it true. Each sign is written to local storage, never to a cookie: Today's picker (and the
    // profile's Sun sign, the same key) and the English sign guide.
    expect(read('./SunSignFallback.tsx')).toContain('window.localStorage.setItem(TODAY_SUN_SIGN_STORAGE_KEY, slug);');
    expect(read('../../lib/profile/store.ts')).toContain('localStorage.setItem(PROFILE_SUN_SIGN_KEY, sign);');
    expect(read('../../components/SignGuideHint.astro')).toContain(`localStorage.setItem('${LAST_SIGN_GUIDE_STORAGE_KEY}', sign)`);
    for (const path of ['./SunSignFallback.tsx', '../../lib/profile/store.ts', '../../components/SignGuideHint.astro']) {
      expect(read(path), path).not.toContain('document.cookie');
    }
    // No module that sends anything to a server or an account reads either key.
    for (const path of [
      '../../lib/profile/sync.ts',
      '../../lib/profile/saved-pages-cloud.ts',
      '../../lib/account-v2/client.ts',
      '../../lib/account-v2/chart-wire.ts',
      '../../lib/analytics.ts',
    ]) {
      const source = read(path);
      for (const name of [TODAY_SUN_SIGN_STORAGE_KEY, LAST_SIGN_GUIDE_STORAGE_KEY, 'PROFILE_SUN_SIGN_KEY', 'loadProfileSunSign']) {
        expect(source, `${path} reads ${name}`).not.toContain(name);
      }
    }

    // Every way the page calls clearing this browser removes both. "Sign out · clear all Zodiacs data" removes
    // every Zodiacs key.
    const storage = rememberedSigns();
    const session: AccountV2Storage = { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
    expect(clearAllZodiacsDataFromDevice(storage, session).ok).toBe(true);
    expect(storage.getItem(TODAY_SUN_SIGN_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(LAST_SIGN_GUIDE_STORAGE_KEY)).toBeNull();

    // "Export or delete an account from the profile page; choose separately whether to clear this browser":
    // deleting the account that owns this browser with "Also remove this account's charts from this browser"
    // removes both, and keeping its charts keeps both.
    for (const removeFromDevice of [true, false]) {
      const owned = rememberedSigns();
      owned.setItem(ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId: ACCOUNT }));
      expect(completeDeletedAccountLocalData(owned, ACCOUNT, removeFromDevice).ok).toBe(true);
      expect(owned.getItem(TODAY_SUN_SIGN_STORAGE_KEY)).toBe(removeFromDevice ? null : 'leo');
      expect(owned.getItem(LAST_SIGN_GUIDE_STORAGE_KEY)).toBe(removeFromDevice ? null : 'virgo');
    }
  });

  it('names every file that reads or writes either sign, so a new one gets looked at', () => {
    // What each one does with the signs. Not all of them keep the sign in this browser: the Race and the
    // profile hook are why the claims ledger (priv.sign-memory) does not say the sign never reaches analytics
    // or an address. A file that starts naming either key, or its helpers, fails here until it is added with
    // what it does, and the Privacy page and the ledger are checked against it.
    const KNOWN: Record<string, string> = {
      'src/app.jsx': 'Astrofolio opens on the profile Sun sign and loads that sign\'s art',
      'src/components/HoroscopeDial.astro': 'the Signs tab\'s dial reads the Today key again when the browser brings back a page it had kept, and turns to that sign; it stores and sends nothing',
      'src/components/SignGuideHint.astro': 'the English sign guide writes the guide key',
      'src/home/first-visit.mjs': 'the homepage head script reads the Today key (and the remembered sign) only to tell a first visit from a known one; it stores and sends nothing, and the guide key is not read',
      'src/islands/ProfileSunSignCapture.tsx': 'takes ?sun= from the guide\'s profile link, stores it, takes it out of the address',
      'src/islands/RaceBoard.tsx': 'preselects the Race team; "Meet {sign}" sends race_to_astrofolio with the sign',
      'src/islands/today/SunSignFallback.tsx': 'Today\'s picker writes the Today key and reads both',
      'src/lib/account-v2/profile-access-page.ts': 'the profile access loader treats the Today key as a profile marker',
      'src/lib/account-v2/profile-boundary.ts': 'account deletion with browser removal removes both',
      'src/lib/my-sign.ts': 'reading controls fall back to a permitted Today sign and Forget removes only a matching choice',
      'src/lib/profile/store.ts': 'the profile reads and writes its Sun sign (the Today key)',
      'src/lib/profile/sun-sign-reader.mjs': 'defines the Today key and its reader',
      'src/pages/horoscopes/index.astro': 'the Signs tab opens its dial on the sign and marks its link; with any sign it loads all twelve paintings',
      'src/pages/index.astro': 'the existing sign link and grid use Today when permitted and no explicit sign is present',
      'src/pages/today/index.astro': 'the head script reads both, loads the sign\'s card picture on phones, and takes ?sun= from a shared card\'s page as the picked sign, then out of the address',
    };
    const NAMES = /today-sun-sign:v1|last-sign-guide:v1|TODAY_SUN_SIGN_STORAGE_KEY|LAST_SIGN_GUIDE_STORAGE_KEY|PROFILE_SUN_SIGN_KEY|loadProfileSunSign|setProfileSunSign|readProfileSunSign|readOpeningSign|sun-sign-reader/u;
    const root = fileURLToPath(new URL('../../../', import.meta.url));
    const found = ['src', 'api'].flatMap((top) => (readdirSync(`${root}${top}`, { recursive: true }) as string[])
      .map((path) => `${top}/${path.split('\\').join('/')}`))
      .filter((path) => /\.(astro|cjs|js|jsx|mjs|mts|ts|tsx)$/u.test(path) && !/\.(test|spec)\./u.test(path))
      .filter((path) => NAMES.test(readFileSync(`${root}${path}`, 'utf8')))
      .sort();
    expect(found).toEqual(Object.keys(KNOWN).sort());

    // The components that store a sign are rendered by English pages only, which is why the translated privacy
    // pages name the English Today page and the English guides. A translated page that starts rendering one fails here.
    const STORING = /import\s+\w+\s+from\s+'[^']*\/(SignGuideHint\.astro|SunSignFallback|TodayBrief|ProfileSunSignCapture|RaceBoard)'/u;
    const renderers = (readdirSync(`${root}src`, { recursive: true }) as string[])
      .map((path) => `src/${path.split('\\').join('/')}`)
      .filter((path) => /\.(astro|jsx|tsx)$/u.test(path) && !/\.(test|spec)\./u.test(path))
      .filter((path) => STORING.test(readFileSync(`${root}${path}`, 'utf8')))
      .sort();
    expect(renderers).toEqual([
      'src/islands/today/TodayBrief.tsx',
      'src/pages/[sign]/index.astro',
      'src/pages/profile/index.astro',
      'src/pages/race/index.astro',
      'src/pages/today/index.astro',
    ]);
  });
});

const ACCOUNT = '11111111-1111-4111-8111-111111111111';

/** This browser's storage with both signs remembered. */
function rememberedSigns(): AccountV2Storage {
  const values = new Map<string, string>();
  const storage: AccountV2Storage = {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
  storage.setItem(TODAY_SUN_SIGN_STORAGE_KEY, 'leo');
  storage.setItem(LAST_SIGN_GUIDE_STORAGE_KEY, 'virgo');
  return storage;
}

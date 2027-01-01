// Shallow-render the shipped app and read what it hands to the rail, the
// sign's stage, the Cup, the buying steps and the table. Mount effects run once so the actual midnight timers and
// access subscription can refresh the view while selections and the opening
// sign retain their state.
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { expect, onTestFinished, vi } from 'vitest';
import { configureAstrofolioProfileAccess } from '../../scripts/configure-astrofolio-profile-access';
import { PROFILE_ACCESS_DEV_ENTRY } from '../../src/lib/account-v2/profile-access-loader.mjs';
import { ACCOUNT_PROFILE_ACCESS_REEVALUATE_EVENT, ACCOUNT_V2_PROFILE_ACCESS_KEY } from '../../src/lib/account-v2/profile-access';
import { ACCOUNT_V2_LOCAL_OWNER_KEY } from '../../src/lib/account-v2/storage-identity';
import { ACCOUNT_V2_PROFILE_REVOKE_EVENT } from '../../src/lib/account-v2/profile-lease';
import { PROFILE_SUN_SIGN_KEY } from '../../src/lib/profile/sun-sign-reader.mjs';
import React from 'react';

function findElement(tree, predicate) {
  if (!React.isValidElement(tree)) return null;
  if (predicate(tree)) return tree;
  for (const child of React.Children.toArray(tree.props.children)) {
    const match = findElement(child, predicate);
    if (match) return match;
  }
  return null;
}

function mountPage(bundle, window, document, fetch) {
  const state = [];
  const effects = [];
  const cleanup = [];
  let slot, root, cup, rail, stage, followers;
  let mounted = false;

  function render() {
    slot = 0;
    const tree = root();
    const component = (name) => findElement(tree, (el) => el.type.name === name);
    cup = component('CampaignCup');
    rail = component('SignRail');
    stage = component('SignStage');
    followers = [rail, stage, cup, ...['SignStars', 'CampaignApp', 'TwelveTable', 'AstrofolioFacts'].map(component)];
  }

  // One part of the page drawn on its own, with state nothing else shares.
  function draw(el, props) {
    slot = state.length;
    return el.type({ ...el.props, ...props });
  }

  vm.runInNewContext(bundle, {
    window, document, Date, URL, URLSearchParams, AbortController, setTimeout, clearTimeout,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage, fetch,
    ReactDOM: { createRoot: () => ({ render(el) { root = el.type; } }) },
    React: {
      ...React,
      useState(initial) {
        const index = slot++;
        if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
        const set = (next) => { state[index] = typeof next === 'function' ? next(state[index]) : next; };
        return [state[index], set];
      },
      useMemo: (fn) => fn(), useCallback: (fn) => fn,
      useRef(current) {
        const index = slot++;
        return state[index] ??= { current };
      },
      useLayoutEffect() {},
      useEffect(fn) { if (!mounted) effects.push(fn); },
      useSyncExternalStore(subscribe, snapshot) {
        if (!mounted) effects.push(() => subscribe(render));
        return snapshot();
      },
    },
  });
  render();
  mounted = true;
  for (const effect of effects) {
    const release = effect();
    if (release) cleanup.push(release);
  }

  return {
    render,
    // The one sign the whole page is on: every part of it agrees.
    active() {
      const signs = followers.map((part) => part.props.sign.asset.sign);
      expect(new Set(signs).size).toBe(1);
      return signs[0];
    },
    chosen: () => cup.props.chosen,
    // The one market read behind every price on the page.
    market() {
      render();
      expect(stage.props.batch).toBe(cup.props.batch);
      return cup.props.batch;
    },
    // The page's next market read, two minutes on.
    async refreshMarket() {
      await vi.advanceTimersByTimeAsync(121_000);
      for (const effect of effects) if (String(effect).includes('load(show)')) effect();
      await vi.waitFor(() => expect(this.market().refreshing).toBe(false), { timeout: 10_000 });
      return this.market();
    },
    // The price above the sign's button, for a given market read.
    stagePrice(batch) {
      render();
      const { sign } = stage.props;
      const price = findElement(draw(stage, { batch }), (el) => el.type.name === 'VitrinePrice');
      const words = (node) => (React.isValidElement(node)
        ? React.Children.toArray(node.props.children).flatMap(words)
        : [String(node)]);
      return words(draw(price, { sign, batch }));
    },
    selectCup(sign) {
      cup.props.onPick(sign);
      render();
    },
    selectRail(sign) {
      findElement(draw(rail), (el) => el.props['data-rail-sign'] === sign).props.onClick();
      render();
    },
    unmount() { for (const release of cleanup) release(); },
  };
}

function storage(entries) {
  const data = new Map(entries);
  return {
    get length() { return data.size; },
    key: (index) => [...data.keys()][index] ?? null,
    getItem: vi.fn((key) => data.get(key) ?? null),
    setItem: vi.fn((key, value) => data.set(key, value)),
    removeItem: vi.fn((key) => data.delete(key)),
  };
}

// Load the scripts named by the static HTML and hold the synthetic auth session
// until the test releases it. The real bootstrap acquires and revokes the grant.
export async function openAstrofolio({ search = '', fetch = () => new Promise(() => {}) } = {}) {
  vi.resetModules();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-21T23:59:59Z'));
  const raw = await readFile(new URL('../../public/astrofolio/index.html', import.meta.url), 'utf8');
  const html = configureAstrofolioProfileAccess(raw, { PUBLIC_ACCOUNT_SYNC_V2_ENABLED: '1' }, true);
  const accountId = '11111111-1111-4111-8111-111111111111';
  const local = storage([
    [PROFILE_SUN_SIGN_KEY, 'scorpio'],
    [ACCOUNT_V2_LOCAL_OWNER_KEY, JSON.stringify({ version: 1, accountId })],
  ]);
  const session = storage([[ACCOUNT_V2_PROFILE_ACCESS_KEY, JSON.stringify({ version: 1, mode: 'account', accountId })]]);
  const win = Object.assign(new EventTarget(), {
    location: new URL('/astrofolio/' + search, 'https://example.test'),
    history: { replaceState(_state, _title, href) { win.location = new URL(href, win.location); } },
    localStorage: local, sessionStorage: session, setTimeout, clearTimeout,
    performance, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  });
  const doc = Object.assign(new EventTarget(), {
    documentElement: {
      hasAttribute: (name) => html.match(/<html [^>]+>/u)[0].includes(' ' + name),
      classList: { contains: () => false },
    },
    getElementById: () => null,
    querySelector: () => null,
  });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { locks: { request: async (_name, _options, callback) => callback() } });
  let page;
  onTestFinished(() => {
    page?.unmount();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const bootstrap = await import('../../src/lib/account-v2/profile-access-bootstrap');
  let verify;
  const auth = new Promise((resolve) => { verify = resolve; });
  bootstrap.setProfileSyncImporterForTests(async () => ({
    isSupabaseConfigured: () => true,
    onSyncAuthChange: () => () => {},
    getSyncSession: () => auth,
  }));
  const loadChunk = vi.fn(() => import('../../src/lib/account-v2/profile-access-autostart'));
  const head = html.split('<!-- astrofolio-profile-access:start -->')[1].split('<!-- astrofolio-profile-access:end -->')[0];
  for (const [, script] of head.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gu)) {
    new Function('window', 'document', 'localStorage', 'sessionStorage', 'loadChunk',
      script.replace('import(url)', 'loadChunk(url)'))(win, doc, local, session, loadChunk);
  }
  expect(doc.documentElement.hasAttribute('data-account-sync-v2')).toBe(true);
  expect(loadChunk.mock.calls).toEqual([[PROFILE_ACCESS_DEV_ENTRY]]);
  const entry = await loadChunk.mock.results[0].value;
  const asset = html.match(/<script defer src="(\/assets\/app\.js)\?[^"]+"><\/script>/u)[1];
  page = mountPage(await readFile(new URL('../../public' + asset, import.meta.url), 'utf8'), win, doc, fetch);
  return {
    page, local, session, search: () => win.location.search,
    canRead: () => win.zodiacsProfileAccess.canRead(),
    async grant() {
      verify({ user: { id: accountId } });
      await entry.profileAccessDecision();
    },
    revoke() { win.dispatchEvent(new Event(ACCOUNT_V2_PROFILE_REVOKE_EVENT)); },
    async recheck() {
      win.dispatchEvent(new Event(ACCOUNT_PROFILE_ACCESS_REEVALUATE_EVENT));
      await entry.profileAccessDecision();
    },
  };
}

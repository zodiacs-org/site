import { describe, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { runInNewContext } from 'node:vm';
import { buildServiceWorker, serviceWorkerAssets } from './build-service-worker.mjs';
import { effectiveHeaders } from './lib/vercel-source-pattern.mjs';

const ROOT = resolve(import.meta.dirname, '..');

async function builtWorker(pushEnabled = true) {
  const outputDirectory = await mkdtemp(resolve(tmpdir(), 'zodiacs-sw-'));
  try {
    await buildServiceWorker({ outputDirectory, pushEnabled });
    return await readFile(resolve(outputDirectory, 'sw.js'), 'utf8');
  } finally {
    await rm(outputDirectory, { recursive: true, force: true });
  }
}

function runWorker(source) {
  const handlers = new Map();
  const showNotification = vi.fn(async (_title, _options) => {});
  const openWindow = vi.fn(async () => {});
  const networkFetch = vi.fn(async () => ({
    ok: true,
    status: 200,
    headers: new Headers(),
    clone: () => ({ ok: true, status: 200 }),
  }));
  const caches = {
    open: vi.fn(async () => ({
      add: vi.fn(), put: vi.fn(), match: vi.fn(), keys: vi.fn(async () => []),
    })),
    keys: vi.fn(async () => []),
    delete: vi.fn(async () => true),
  };
  const self = {
    addEventListener: (name, handler) => handlers.set(name, handler),
    location: { origin: 'https://zodiacs.org' },
    registration: { showNotification },
    clients: {
      claim: vi.fn(async () => {}),
      matchAll: vi.fn(async () => []),
      openWindow,
    },
    skipWaiting: vi.fn(async () => {}),
  };
  // A worker resolves a relative Request against its own origin.
  class Request {
    constructor(url, init = {}) {
      this.url = new URL(url, self.location.origin).href;
      this.cache = init.cache;
    }
  }
  runInNewContext(source, { self, URL, Promise, Request, fetch: networkFetch, caches, setTimeout, clearTimeout });
  return { caches, handlers, networkFetch, openWindow, self, showNotification };
}

/** A network answer carrying the given Cache-Control header, or none. */
function answer(cacheControl) {
  return {
    ok: true,
    status: 200,
    headers: new Headers(cacheControl ? { 'Cache-Control': cacheControl } : {}),
    clone: () => ({ ok: true, status: 200 }),
  };
}

/** Dispatches one GET through the worker's fetch handler and returns its answer. */
function request(worker, url, mode = 'navigate') {
  let completion;
  worker.handlers.get('fetch')({
    request: { method: 'GET', mode, url },
    respondWith: (promise) => { completion = Promise.resolve(promise); },
  });
  return completion;
}

async function dispatchPush(handler, payload, { malformedJson = false, missingData = false } = {}) {
  let completion;
  handler({
    data: missingData ? undefined : {
      json: () => {
        if (malformedJson) throw new SyntaxError('bad push JSON');
        return payload;
      },
    },
    waitUntil: (promise) => { completion = Promise.resolve(promise); },
  });
  await completion;
}

describe('offline service worker posture', () => {
  it('never stale-serves Registry authority JSON', async () => {
    const source = await readFile(resolve(ROOT, 'public/sw.js'), 'utf8');
    expect(source).toContain("url.pathname === '/registry/zodiacs.registry.json'");
    expect(source).toMatch(/if \(registryAuthority\(url\) \|\| registryVolatileSurface\(url\) \|\| neverCached\(url\)\) \{\s*event\.respondWith\(fetch\(request\)\)/);
  });

  it('never caches the developer preview, which says it stores nothing', async () => {
    // `noServiceWorker` stops that PAGE registering a worker. It cannot
    // stop an already-active worker at scope `/` from controlling it, and
    // the navigate branch then put the page's own HTML in Cache Storage.
    // Measured in Chromium before this: visit `/`, wait for activation,
    // open the preview, and `caches` held
    // `/developers/precision-preview/`.
    const worker = runWorker(await builtWorker(false));
    const handler = worker.handlers.get('fetch');
    const paths = [
      '/developers/precision-preview', '/developers/precision-preview/',
      '/developers/precision-preview/index.html',
      '/precision-preview/app.mjs', '/precision-preview/worker.mjs',
    ];
    for (const path of paths) {
      let completion;
      handler({
        request: { method: 'GET', mode: path.endsWith('.mjs') ? 'cors' : 'navigate', url: `https://zodiacs.org${path}` },
        respondWith: (promise) => { completion = Promise.resolve(promise); },
      });
      await completion;
    }
    expect(worker.networkFetch).toHaveBeenCalledTimes(paths.length);
    expect(worker.caches.open).not.toHaveBeenCalled();
    // And offline is an honest failure, not a stale copy of the page.
    worker.networkFetch.mockRejectedValueOnce(new TypeError('offline'));
    let offline;
    handler({
      request: { method: 'GET', mode: 'navigate', url: 'https://zodiacs.org/developers/precision-preview/' },
      respondWith: (promise) => { offline = Promise.resolve(promise); },
    });
    await expect(offline).rejects.toThrow('offline');
    expect(worker.caches.open).not.toHaveBeenCalled();
  });

  it('never caches a page that opts out of the worker, with or without a query string', async () => {
    // Every page that sets `noServiceWorker`, read from the source, so a new
    // one cannot be left out. The sign-in callback is the live case: an
    // active worker kept `/auth/callback/?code=...` in Cache Storage under
    // its full address, one-time code included, though the page opts out.
    const pagesDirectory = resolve(ROOT, 'src/pages');
    const routes = [];
    for (const file of await readdir(pagesDirectory, { recursive: true })) {
      if (!file.endsWith('.astro')) continue;
      if (!/\bnoServiceWorker(?:=\{true\})?(?=[\s/>])/u.test(await readFile(resolve(pagesDirectory, file), 'utf8'))) continue;
      expect(file, 'an opted-out page with a dynamic route needs its own case').not.toMatch(/\[/u);
      routes.push(`/${file.replace(/\\/gu, '/').replace(/(?:^|\/)index\.astro$/u, '').replace(/\.astro$/u, '')}/`.replace(/\/+/gu, '/'));
    }
    expect(routes.sort()).toEqual(['/auth/callback/', '/developers/precision-preview/']);

    const worker = runWorker(await builtWorker(false));
    const urls = routes.flatMap((route) => [
      `https://zodiacs.org${route}`,
      `https://zodiacs.org${route.slice(0, -1)}`,
      `https://zodiacs.org${route}index.html`,
      `https://zodiacs.org${route}?next=%2Fprofile%2F&code=synthetic-one-time-code`,
      `https://zodiacs.org${route}?error=access_denied&error_description=User+cancelled`,
    ]);
    for (const url of urls) await request(worker, url);
    expect(worker.networkFetch).toHaveBeenCalledTimes(urls.length);
    expect(worker.caches.open).not.toHaveBeenCalled();

    // Offline is an honest failure, not a stale copy of the callback.
    worker.networkFetch.mockRejectedValueOnce(new TypeError('offline'));
    await expect(request(worker, 'https://zodiacs.org/auth/callback/?code=synthetic')).rejects.toThrow('offline');
    expect(worker.caches.open).not.toHaveBeenCalled();
  });

  it('never caches an address carrying a sign-in code or session, wherever it lands', async () => {
    const worker = runWorker(await builtWorker(false));
    const signIn = [
      'https://zodiacs.org/?code=synthetic-one-time-code',
      'https://zodiacs.org/profile/?code=synthetic-one-time-code&next=%2Ftoday%2F',
      'https://zodiacs.org/profile/#access_token=synthetic.access&expires_in=3600&refresh_token=synthetic&token_type=bearer&type=magiclink',
      'https://zodiacs.org/profile/#expires_in=3600&refresh_token=synthetic',
    ];
    for (const url of signIn) await request(worker, url);
    expect(worker.networkFetch).toHaveBeenCalledTimes(signIn.length);
    expect(worker.caches.open).not.toHaveBeenCalled();

    // Other parameters and fragments are not sign-in secrets: those pages keep their offline copy.
    const cache = { put: vi.fn(async () => {}), match: vi.fn(async () => undefined), keys: vi.fn(async () => []) };
    worker.caches.open.mockImplementation(async () => cache);
    const ordinary = [
      'https://zodiacs.org/profile/',
      'https://zodiacs.org/developers/?codes=1&mode=code',
      'https://zodiacs.org/retrogrades/#retrograde-saturn-2026-07-26',
      'https://zodiacs.org/profile/#error=access_denied&error_code=otp_expired',
    ];
    for (const url of ordinary) await request(worker, url);
    expect(cache.put).toHaveBeenCalledTimes(ordinary.length);
  });

  it('serves the sign-in callback no-store, so no cache keeps its one-time code', async () => {
    const config = JSON.parse(await readFile(resolve(ROOT, 'vercel.json'), 'utf8'));
    for (const path of ['/auth/callback/', '/auth/callback/index.html']) {
      expect(effectiveHeaders(config, path).get('cache-control'), path).toBe('private, no-store');
    }
  });

  it('never writes a no-store response to Cache Storage, on any branch', async () => {
    const worker = runWorker(await builtWorker(false));
    const cache = { put: vi.fn(async () => {}), match: vi.fn(async () => undefined), keys: vi.fn(async () => []) };
    worker.caches.open.mockImplementation(async () => cache);
    // Invitation pages and email confirmation links are served no-store with
    // their token in the address; the rest cover the wing's network-first
    // branch, data and a cache-first asset.
    const kept = [
      ['https://zodiacs.org/c/synthetic-invite/', 'navigate'],
      ['https://zodiacs.org/api/email/confirm?token=synthetic', 'navigate'],
      ['https://zodiacs.org/thesis/', 'navigate'],
      ['https://zodiacs.org/data/chart-twins.json', 'cors'],
      ['https://zodiacs.org/_astro/page.abc123.js', 'script'],
    ];
    for (const [url, mode] of kept) {
      for (const value of ['no-store', 'private, no-store', 'NO-STORE, max-age=0']) {
        worker.networkFetch.mockResolvedValueOnce(answer(value));
        const response = await request(worker, url, mode);
        expect(response.ok, `${url} ${value}`).toBe(true);
      }
    }
    expect(worker.networkFetch).toHaveBeenCalledTimes(kept.length * 3);
    expect(cache.put).not.toHaveBeenCalled();

    // An answer without no-store is still kept as the offline copy, on each branch.
    const stored = [
      ['https://zodiacs.org/today/', 'navigate'],
      ['https://zodiacs.org/thesis/', 'navigate'],
      ['https://zodiacs.org/data/chart-twins.json', 'cors'],
      ['https://zodiacs.org/_astro/page.abc123.js', 'script'],
    ];
    for (const [url, mode] of stored) {
      worker.networkFetch.mockResolvedValueOnce(answer('public, max-age=0, must-revalidate'));
      await request(worker, url, mode);
    }
    expect(cache.put).toHaveBeenCalledTimes(stored.length);
  });

  it('precaches the shell without keeping a URL the server marks no-store', async () => {
    const worker = runWorker(await builtWorker(false));
    const cache = { put: vi.fn(async () => {}), match: vi.fn(), keys: vi.fn(async () => []) };
    worker.caches.open.mockImplementation(async () => cache);
    worker.networkFetch.mockImplementation(async ({ url }) => answer(
      new URL(url).pathname === '/profile/' ? 'private, no-store' : 'public, max-age=0, must-revalidate',
    ));
    let installed;
    worker.handlers.get('install')({ waitUntil: (promise) => { installed = promise; } });
    await installed;
    const fetched = worker.networkFetch.mock.calls.map(([entry]) => new URL(entry.url).pathname);
    const precached = cache.put.mock.calls.map(([entry]) => new URL(entry.url).pathname);
    expect(fetched).toContain('/profile/');
    expect(worker.networkFetch.mock.calls.every(([entry]) => entry.cache === 'reload')).toBe(true);
    expect(precached).toEqual(fetched.filter((path) => path !== '/profile/'));
    expect(worker.self.skipWaiting).toHaveBeenCalledOnce();
  });

  it('never caches or stale-serves Registry authority or any build-time Terminal flag surface', async () => {
    const worker = runWorker(await builtWorker(false));
    const handler = worker.handlers.get('fetch');
    const volatilePaths = [
      '/registry', '/registry/', '/registry/index.html',
      '/registry/exchange', '/registry/exchange/', '/registry/exchange/index.html',
      '/astrofolio', '/astrofolio/', '/astrofolio/index.html',
      '/astrofolio/how-to-buy', '/astrofolio/how-to-buy/', '/astrofolio/how-to-buy/index.html',
      '/astrofolio/how-to-buy/leo/', '/astrofolio/how-to-buy/leo/index.html',
      '/terminal', '/terminal/', '/terminal/index.html',
      '/terminal/markets', '/terminal/markets/', '/terminal/markets/index.html',
    ];
    for (const path of volatilePaths) {
      let completion;
      const request = { method: 'GET', mode: 'navigate', url: `https://zodiacs.org${path}` };
      handler({ request, respondWith: (promise) => { completion = Promise.resolve(promise); } });
      await completion;
    }
    expect(worker.networkFetch).toHaveBeenCalledTimes(volatilePaths.length);
    expect(worker.caches.open).not.toHaveBeenCalled();

    for (const path of ['/astrofolio/', '/astrofolio/how-to-buy/', '/terminal/', '/terminal/markets/']) {
      worker.networkFetch.mockRejectedValueOnce(new TypeError('offline'));
      let offline;
      handler({
        request: { method: 'GET', mode: 'navigate', url: `https://zodiacs.org${path}` },
        respondWith: (promise) => { offline = Promise.resolve(promise); },
      });
      await expect(offline, path).rejects.toThrow('offline');
    }
    expect(worker.caches.open).not.toHaveBeenCalled();
  });

  it('keeps non-authoritative Terminal pages network-first with an offline fallback', async () => {
    const worker = runWorker(await builtWorker(false));
    const handler = worker.handlers.get('fetch');
    let completion;
    handler({
      request: {
        method: 'GET',
        mode: 'navigate',
        url: 'https://zodiacs.org/terminal/research/',
      },
      respondWith: (promise) => { completion = Promise.resolve(promise); },
    });
    await completion;
    expect(worker.networkFetch).toHaveBeenCalledOnce();
    expect(worker.caches.open).toHaveBeenCalledOnce();
  });

  it('serves cache-first only the data the cache version covers, and other data network-first', async () => {
    // The version digests the city shards; the chart-twins directory and the publication records are outside it.
    const outputDirectory = await mkdtemp(resolve(tmpdir(), 'zodiacs-sw-data-'));
    try {
      await mkdir(resolve(outputDirectory, 'data/cities'), { recursive: true });
      for (const path of ['data/cities/index.json', 'data/chart-twins.json', 'data/daily-publication.json']) {
        await writeFile(resolve(outputDirectory, path), '{}');
      }
      const assets = await serviceWorkerAssets(outputDirectory);
      expect(assets).toContain('/data/cities/index.json');
      expect(assets).not.toContain('/data/chart-twins.json');
      expect(assets).not.toContain('/data/daily-publication.json');
    } finally {
      await rm(outputDirectory, { recursive: true, force: true });
    }
    const worker = runWorker(await builtWorker(false));
    const handler = worker.handlers.get('fetch');
    const stale = { ok: true, status: 200, stale: true };
    const cache = { put: vi.fn(async () => {}), match: vi.fn(async () => stale), keys: vi.fn(async () => []) };
    worker.caches.open.mockImplementation(async () => cache);
    const fetchFrom = async (path) => {
      let completion;
      handler({
        request: { method: 'GET', mode: 'cors', url: `https://zodiacs.org${path}` },
        respondWith: (promise) => { completion = Promise.resolve(promise); },
      });
      return completion;
    };
    // A city shard's cached copy stands until the version changes.
    expect(await fetchFrom('/data/cities/index.json')).toBe(stale);
    expect(worker.networkFetch).not.toHaveBeenCalled();
    // The rest come from the network, and the copy kept is answered only offline.
    for (const path of ['/data/chart-twins.json', '/data/daily-publication.json']) {
      worker.networkFetch.mockClear();
      cache.put.mockClear();
      const answer = await fetchFrom(path);
      expect(worker.networkFetch).toHaveBeenCalledOnce();
      expect(answer).not.toBe(stale);
      expect(cache.put).toHaveBeenCalledOnce();
      worker.networkFetch.mockRejectedValueOnce(new TypeError('offline'));
      expect(await fetchFrom(path)).toBe(stale);
    }
  });

  it('ships with push disabled and versioned shell/data caches', async () => {
    const source = await readFile(resolve(ROOT, 'public/sw.js'), 'utf8');
    expect(source).toContain('const PUSH_ENABLED = false');
    expect(source).toContain('zodiacs-shell-${CACHE_VERSION}');
    expect(source).toContain('zodiacs-data-${CACHE_VERSION}');
  });

  it('builds an event-only worker without manufactured notification defaults', async () => {
    const built = await builtWorker(false);
    expect(built).toContain('const PUSH_ENABLED = false');
    expect(built).toContain("tag: 'zodiacs-sky-alert'");
    expect(built).not.toContain('PUSH_DEFAULTS');
    expect(built).not.toContain('zodiacs-daily-note');
    expect(built).not.toContain('Your daily sky note is ready.');
  });

  it('shows only bounded, nonempty event payloads with a safe relative event path', async () => {
    const worker = runWorker(await builtWorker(true));
    const handler = worker.handlers.get('push');

    await dispatchPush(handler, {
      title: '  Full moon tonight  ',
      body: '  The Buck Moon — the Moon stands opposite the Sun in Aquarius. Exact at 14:35 UTC. Where it lands for you:  ',
      url: '/full-moon/2026-07-29/',
    });

    expect(worker.showNotification).toHaveBeenCalledTimes(1);
    const [title, options] = worker.showNotification.mock.calls[0];
    expect(title).toBe('Full moon tonight');
    expect(options.body).toBe('The Buck Moon — the Moon stands opposite the Sun in Aquarius. Exact at 14:35 UTC. Where it lands for you:');
    expect(options.tag).toBe('zodiacs-sky-alert');
    expect(options.data.url).toBe('/full-moon/2026-07-29/');

    const invalidPayloads = [
      undefined,
      { title: '', body: 'Body', url: '/events/example/' },
      { title: 'Title', body: ' ', url: '/events/example/' },
      { title: 'T'.repeat(33), body: 'Body', url: '/events/example/' },
      { title: 'Title', body: 'B'.repeat(141), url: '/events/example/' },
      { title: 'Title', body: 'Body', url: '//example.com/events/example/' },
      { title: 'Title', body: 'Body', url: '/events\\example/' },
      { title: 'Title', body: 'Body', url: '/events/example/\u0000' },
      { title: 'Title', body: 'Body', url: '/events/example/?next=/today/' },
      { title: 'Title', body: 'Body', url: '/today/' },
    ];
    for (const payload of invalidPayloads) await dispatchPush(handler, payload);
    await dispatchPush(handler, undefined, { malformedJson: true });
    await dispatchPush(handler, undefined, { missingData: true });

    expect(worker.showNotification).toHaveBeenCalledTimes(1);
  });

  it('accepts every destination in the committed events publication', async () => {
    const publication = JSON.parse(await readFile(resolve(ROOT, 'src/data/events-publication.json'), 'utf8'));
    const worker = runWorker(await builtWorker(true));
    const handler = worker.handlers.get('push');

    for (const event of publication.timeline) {
      await dispatchPush(handler, {
        title: 'Sky alert',
        body: 'A verified event is happening today.',
        url: event.path,
      });
    }

    expect(worker.showNotification).toHaveBeenCalledTimes(publication.timeline.length);
    expect(worker.showNotification.mock.calls.map(([, options]) => options.data.url))
      .toEqual(publication.timeline.map((event) => event.path));
  });

  it('shows a Moon journal reminder that opens the journal', async () => {
    const worker = runWorker(await builtWorker(true));
    const handler = worker.handlers.get('push');

    await dispatchPush(handler, {
      title: 'New Moon in Scorpio today',
      body: 'Exact at 07:02 UTC. Your journal question is waiting.',
      url: '/moon-journal/',
    });
    await dispatchPush(handler, { title: 'Title', body: 'Body', url: '/moon-journal/entries?id=1' });

    expect(worker.showNotification).toHaveBeenCalledTimes(1);
    const [title, options] = worker.showNotification.mock.calls[0];
    expect(title).toBe('New Moon in Scorpio today');
    expect(options.data.url).toBe('/moon-journal/');
  });

  it('opens validated event destinations and fails closed on invalid click data', async () => {
    const worker = runWorker(await builtWorker(true));
    const handler = worker.handlers.get('notificationclick');
    const navigate = vi.fn(async () => {});
    const focus = vi.fn(async () => {});
    worker.self.clients.matchAll.mockResolvedValue([{
      url: 'https://zodiacs.org/today/',
      navigate,
      focus,
    }]);

    const invalidClose = vi.fn();
    let invalidCompletion;
    handler({
      notification: { close: invalidClose, data: { url: '/today/' } },
      waitUntil: (promise) => { invalidCompletion = Promise.resolve(promise); },
    });
    await invalidCompletion;
    expect(invalidClose).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    expect(worker.openWindow).not.toHaveBeenCalled();

    const validClose = vi.fn();
    let validCompletion;
    handler({
      notification: {
        close: validClose,
        data: { url: '/retrogrades/#retrograde-saturn-2026-07-26' },
      },
      waitUntil: (promise) => { validCompletion = Promise.resolve(promise); },
    });
    await validCompletion;
    expect(validClose).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('https://zodiacs.org/retrogrades/#retrograde-saturn-2026-07-26');
    expect(focus).toHaveBeenCalledOnce();
    expect(worker.openWindow).not.toHaveBeenCalled();
  });
});

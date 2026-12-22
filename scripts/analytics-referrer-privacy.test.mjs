import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const transformMarker = 'transformRequest: function (payload) {';

async function walkHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) paths.push(...await walkHtml(path));
    else if (entry.isFile() && entry.name.endsWith('.html')) paths.push(path);
  }
  return paths;
}

function transformBodies(source) {
  const bodies = [];
  let cursor = 0;
  while ((cursor = source.indexOf(transformMarker, cursor)) !== -1) {
    const open = source.indexOf('{', cursor);
    let depth = 1;
    let end = open + 1;
    while (depth > 0 && end < source.length) {
      if (source[end] === '{') depth += 1;
      else if (source[end] === '}') depth -= 1;
      end += 1;
    }
    if (depth !== 0) throw new Error('unterminated Plausible transformRequest');
    bodies.push(source.slice(open + 1, end - 1));
    cursor = end;
  }
  return bodies;
}

async function analyticsSurfaces() {
  const sourcePaths = [
    'src/layouts/Base.astro',
    'scripts/configure-legacy-analytics.mjs',
    'scripts/build-sign-pages.mjs',
    'scripts/build-archive.mjs',
  ].map((path) => resolve(root, path));
  const publicPaths = await walkHtml(resolve(root, 'public'));
  const candidates = [...sourcePaths, ...publicPaths];
  const surfaces = [];
  for (const path of candidates) {
    const source = await readFile(path, 'utf8');
    if (source.includes('window.plausible.init')) {
      surfaces.push({ path: relative(root, path), source });
    }
  }
  return surfaces;
}

describe('Plausible referrer privacy', () => {
  it('nulls the referrer in every source and checked-in outbound payload transform', async () => {
    const surfaces = await analyticsSurfaces();
    expect(surfaces.length).toBeGreaterThan(0);

    for (const surface of surfaces) {
      // Forms sent, outside links and downloads are not in the approved event list, so every loader switches off
      // the counts Plausible's script adds by itself.
      const options = surface.source.split('var options = {').slice(1).map((rest) => rest.split('transformRequest:')[0]);
      expect(options, surface.path).not.toHaveLength(0);
      for (const block of options) {
        for (const option of ['formSubmissions', 'outboundLinks', 'fileDownloads']) {
          expect(block, `${surface.path} must switch off ${option}`).toContain(`${option}: false,`);
        }
      }
      const bodies = transformBodies(surface.source);
      expect(bodies, `${surface.path} must transform every Plausible payload`).not.toHaveLength(0);

      for (const body of bodies) {
        const transform = new Function('payload', 'document', 'location', `${body}\nreturn payload;`);
        const payload = {
          r: 'https://zodiacs.org/?private_query=discard',
          u: 'https://zodiacs.org/current/?private_query=discard',
          p: { url: 'https://zodiacs.org/current/?private_query=discard' },
        };
        const transformed = transform(
          payload,
          { querySelector: () => ({ href: 'https://zodiacs.org/canonical/' }) },
          { origin: 'https://zodiacs.org', pathname: '/fallback/' },
        );

        expect(transformed.r, `${surface.path} retained a referrer`).toBeNull();
        expect(transformed.u).toBe('https://zodiacs.org/canonical/');
        expect(transformed.p).not.toHaveProperty('url');
      }
    }
  });
});

describe('Vercel Web Analytics referrer and query privacy', () => {
  async function extractVercelLoader() {
    const base = await readFile(resolve(root, 'src/layouts/Base.astro'), 'utf8');
    const blockStart = base.indexOf('{webAnalyticsEnabled && (');
    expect(blockStart).toBeGreaterThan(-1);
    const scriptStart = base.indexOf('<script is:inline', blockStart);
    const bodyStart = base.indexOf('>', scriptStart) + 1;
    const bodyEnd = base.indexOf('</script>', bodyStart);
    expect(bodyEnd).toBeGreaterThan(bodyStart);
    return base.slice(bodyStart, bodyEnd);
  }

  it('omits cookies and HTTP Referer on both the insights script and /_vercel/insights/ beacons while sanitizing URLs and external referrers', async () => {
    const loader = await extractVercelLoader();
    const appended = [];
    const fetchCalls = [];
    const origFetch = (input, init) => {
      fetchCalls.push({ input, init });
      if (input === '/_vercel/insights/script.js') {
        return Promise.resolve({
          ok: true,
          redirected: false,
          headers: new Headers({ 'content-type': 'application/javascript; charset=utf-8' }),
          text: () => Promise.resolve('/* vercel insights */'),
        });
      }
      return Promise.resolve({ ok: true });
    };
    const fakeWindow = { fetch: origFetch };
    const fakeDocument = {
      createElement: (tag) => ({ tag, dataset: {}, textContent: '' }),
      head: { appendChild: (el) => appended.push(el) },
    };
    const fakeSessionStorage = { getItem: () => null };
    const fakeLocation = { origin: 'https://zodiacs.org', href: 'https://zodiacs.org/today/?birth=secret#frag' };

    const run = new Function('window', 'document', 'sessionStorage', 'location', 'guidePrivateSessionKey', loader);
    run(fakeWindow, fakeDocument, fakeSessionStorage, fakeLocation, 'zodiacs:guide-private');
    await new Promise((resolveTick) => setTimeout(resolveTick, 0));

    expect(fetchCalls[0]).toEqual({
      input: '/_vercel/insights/script.js',
      init: { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' },
    });
    expect(appended).toHaveLength(1);
    expect(appended[0].dataset.zodiacsRemoteAnalytics).toBe('vercel');
    expect(appended[0].textContent).toBe('/* vercel insights */');

    const beforeSendCall = fakeWindow.vaq.find(([cmd]) => cmd === 'beforeSend');
    expect(beforeSendCall).toBeDefined();
    const cleaned = beforeSendCall[1]({ type: 'pageview', url: 'https://zodiacs.org/today/?birth=secret#frag' });
    expect(cleaned.url).toBe('https://zodiacs.org/today/');

    await fakeWindow.fetch('/_vercel/insights/view', {
      method: 'POST',
      keepalive: true,
      body: JSON.stringify({
        o: 'https://zodiacs.org/today/?birth=1990-05-03#frag',
        sv: '0.1.3',
        ts: 1795950000000,
        r: 'https://partner.example/form/result?birthDate=1990-05-03&name=Alice#section',
        en: 'unexpected_event',
        ed: { birthDate: '1990-05-03' },
        userId: 'should-drop',
        extraUrl: 'https://zodiacs.org/birth-chart/?secret=1',
      }),
    });
    await fakeWindow.fetch(new URL('https://zodiacs.org/_vercel/insights/view'), {
      method: 'POST',
      body: JSON.stringify({ o: 'https://zodiacs.org/about/', ts: 'not-a-number', r: 'https://zodiacs.org/birth-chart/?secret=1' }),
    });
    await fakeWindow.fetch('/_vercel/insights/view', {
      method: 'POST',
      body: JSON.stringify({ o: 'https://zodiacs.org/about/', r: 'javascript:alert(1)' }),
    });
    // Non-pageview endpoints (/event, /session, /identify, /group) and uninspectable payloads are dropped silently.
    const droppedEvent = await fakeWindow.fetch('/_vercel/insights/event', { method: 'POST', body: '{"o":"https://zodiacs.org/about/","en":"click"}' });
    const droppedSession = await fakeWindow.fetch('/_vercel/insights/session', { method: 'GET' });
    const droppedIdentify = await fakeWindow.fetch('/_vercel/insights/identify', { method: 'POST', body: '{"o":"https://zodiacs.org/about/","userId":"123"}' });
    const droppedMalformed = await fakeWindow.fetch('/_vercel/insights/view', { method: 'POST', body: '{not-json' });
    const droppedBinary = await fakeWindow.fetch('/_vercel/insights/view', { method: 'POST', body: new Uint8Array([1, 2, 3]) });
    const droppedRequest = await fakeWindow.fetch(new Request('https://zodiacs.org/_vercel/insights/view', { method: 'POST', body: '{"o":"https://zodiacs.org/about/"}' }));
    await fakeWindow.fetch('/api/other', { method: 'GET' });
    await fakeWindow.fetch('https://other.example/_vercel/insights/view', { method: 'POST', body: '{"r":"https://partner.example/path?q=1"}' });

    expect(droppedEvent.status).toBe(204);
    expect(droppedSession.status).toBe(204);
    expect(droppedIdentify.status).toBe(204);
    expect(droppedMalformed.status).toBe(204);
    expect(droppedBinary.status).toBe(204);
    expect(droppedRequest.status).toBe(204);
    expect(fetchCalls).toHaveLength(6);
    expect(fetchCalls[1].init).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
    expect(JSON.parse(fetchCalls[1].init.body)).toEqual({
      o: 'https://zodiacs.org/today/',
      sv: '0.1.3',
      ts: 1795950000000,
      r: 'https://partner.example/',
    });
    expect(fetchCalls[2].init).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
    expect(JSON.parse(fetchCalls[2].init.body)).toEqual({ o: 'https://zodiacs.org/about/' });
    expect(JSON.parse(fetchCalls[3].init.body)).toEqual({ o: 'https://zodiacs.org/about/' });
    expect(fetchCalls[4].init).toEqual({ method: 'GET' });
    expect(fetchCalls[5].init).toEqual({ method: 'POST', body: '{"r":"https://partner.example/path?q=1"}' });
  });

  it('refuses to execute non-JavaScript or redirected responses from the insights script endpoint', async () => {
    const loader = await extractVercelLoader();
    const cases = [
      { ok: true, redirected: false, headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }), text: () => Promise.resolve('<html>fallback</html>') },
      { ok: true, redirected: true, headers: new Headers({ 'content-type': 'application/javascript' }), text: () => Promise.resolve('/* redirected */') },
      { ok: true, redirected: false, headers: new Headers(), text: () => Promise.resolve('/* missing mime */') },
    ];
    for (const fakeResponse of cases) {
      const appended = [];
      const fakeWindow = { fetch: () => Promise.resolve(fakeResponse) };
      const fakeDocument = {
        createElement: (tag) => ({ tag, dataset: {}, textContent: '' }),
        head: { appendChild: (el) => appended.push(el) },
      };
      const run = new Function('window', 'document', 'sessionStorage', 'location', 'guidePrivateSessionKey', loader);
      run(fakeWindow, fakeDocument, { getItem: () => null }, { origin: 'https://zodiacs.org', href: 'https://zodiacs.org/about/' }, 'zodiacs:guide-private');
      await new Promise((resolveTick) => setTimeout(resolveTick, 0));
      expect(appended).toHaveLength(0);
    }
  });

  it('does not load insights or wrap fetch inside a private Guide session', async () => {
    const loader = await extractVercelLoader();
    const appended = [];
    const origFetch = () => Promise.resolve({ ok: true });
    const fakeWindow = { fetch: origFetch };
    const fakeDocument = {
      createElement: (tag) => ({ tag, dataset: {} }),
      head: { appendChild: (el) => appended.push(el) },
    };
    const fakeSessionStorage = { getItem: (key) => (key === 'zodiacs:guide-private' ? '1' : null) };
    const fakeLocation = { origin: 'https://zodiacs.org', href: 'https://zodiacs.org/today/' };

    const run = new Function('window', 'document', 'sessionStorage', 'location', 'guidePrivateSessionKey', loader);
    run(fakeWindow, fakeDocument, fakeSessionStorage, fakeLocation, 'zodiacs:guide-private');

    expect(appended).toHaveLength(0);
    expect(fakeWindow.fetch).toBe(origFetch);
  });
});

describe('the page view a page with a saved chart sends without a script', () => {
  async function inlineScript(condition) {
    const base = await readFile(resolve(root, 'src/layouts/Base.astro'), 'utf8');
    const blockStart = base.indexOf(`{${condition} && (`);
    expect(blockStart).toBeGreaterThan(-1);
    const bodyStart = base.indexOf('>', base.indexOf('<script is:inline', blockStart)) + 1;
    return base.slice(bodyStart, base.indexOf('</script>', bodyStart));
  }

  async function open({
    href = 'https://zodiacs.org/today/', referrer = '', webdriver = false, userAgent = 'Mozilla/5.0 (iPhone) Safari',
    stored = {}, storage = { getItem: (key) => stored[key] ?? null }, fetch = () => Promise.resolve({ ok: true }),
  } = {}) {
    const calls = [];
    const url = new URL(href);
    const run = new Function('window', 'document', 'sessionStorage', 'location', 'navigator', 'guidePrivateSessionKey', await inlineScript('scriptlessPageViewEnabled'));
    run(
      { fetch: (input, init) => { calls.push({ input, init }); return fetch(); } },
      { referrer }, // no createElement and no head: adding a script would throw
      storage,
      { origin: url.origin, host: url.host, pathname: url.pathname, search: url.search, hash: url.hash, href },
      { webdriver, userAgent },
      'zodiacs:guide-private',
    );
    return calls;
  }

  it('sends the page path once, with no query, fragment, cookie or Referer', async () => {
    const calls = await open({ href: 'https://zodiacs.org/birth-chart/?date=1990-05-03#t=14:30' });
    expect(calls).toHaveLength(1);
    expect(calls[0].input).toBe('/_vercel/insights/view');
    expect(calls[0].init).toEqual({
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: '{"o":"https://zodiacs.org/birth-chart/","sv":"0.1.3"}',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    });
  });

  it('keeps only the origin of another site, and nothing of this one', async () => {
    const referrerSent = async (referrer) => JSON.parse((await open({ referrer }))[0].init.body).r;
    expect(await referrerSent('https://partner.example/form?birthDate=1990-05-03&name=Alice#section')).toBe('https://partner.example/');
    expect(await referrerSent('https://zodiacs.org/birth-chart/?date=1990-05-03')).toBeUndefined();
    expect(await referrerSent('https://www.zodiacs.org/birth-chart/?date=1990-05-03')).toBeUndefined();
    expect(await referrerSent('android-app://com.example.app/')).toBeUndefined();
    expect(await referrerSent('')).toBeUndefined();
  });

  it.each([
    'https://partner.example/form/result?name=Alice',
    'https://search.example/?q=zodiacs.org',
    'https://zodiacs.org/birth-chart/?date=1990-05-03',
    'https://www.zodiacs.org/',
    'android-app://com.example.app/',
    '',
  ])("sends what the loader lets Vercel's own script send, arriving from '%s'", async (referrer) => {
    const href = 'https://zodiacs.org/today/?birth=1990-05-03#frag';
    const { host } = new URL(href);
    const sent = [];
    const fakeWindow = { fetch: (input, init) => { sent.push({ input, init }); return Promise.resolve({ ok: false }); } };
    const loader = new Function('window', 'document', 'sessionStorage', 'location', 'guidePrivateSessionKey', await inlineScript('webAnalyticsEnabled'));
    loader(fakeWindow, {}, { getItem: () => null }, { origin: 'https://zodiacs.org', href }, 'zodiacs:guide-private');
    // The request Vercel's script 0.1.3 makes for a page view: it leaves out a referrer that names this host.
    const view = { o: href, sv: '0.1.3', ...(referrer && !referrer.includes(host) ? { r: referrer } : {}) };
    await fakeWindow.fetch('/_vercel/insights/view', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(view) });
    expect(await open({ href, referrer })).toEqual([sent.at(-1)]);
  });

  it('sends nothing in a private Guide tab or an automated browser', async () => {
    expect(await open({ stored: { 'zodiacs:guide-private': '1' } })).toEqual([]);
    expect(await open({ webdriver: true })).toEqual([]);
    expect(await open({ userAgent: 'Mozilla/5.0 HeadlessChrome/140.0.0.0' })).toEqual([]);
  });

  it("looks for that private tab under Guide's own key, and no other", async () => {
    const base = await readFile(resolve(root, 'src/layouts/Base.astro'), 'utf8');
    const block = base.slice(base.indexOf('{scriptlessPageViewEnabled && ('));
    expect(block.slice(block.indexOf('<script'), block.indexOf('>') + 1))
      .toBe('<script is:inline define:vars={{ guidePrivateSessionKey: GUIDE_PRIVATE_SESSION_KEY }}>');
    expect(await open({ stored: { 'zodiacs:another-mark': '1' } })).toHaveLength(1);
  });

  it('still sends the view, and throws nothing, when the browser blocks storage', async () => {
    const storage = { getItem: () => { throw new DOMException('Storage is blocked', 'SecurityError'); } };
    expect(await open({ storage })).toHaveLength(1);
  });

  it('stays silent when the request fails', async () => {
    await expect(open({ fetch: () => Promise.reject(new TypeError('offline')) })).resolves.toHaveLength(1);
    await expect(open({ fetch: () => { throw new TypeError('blocked'); } })).resolves.toHaveLength(1);
  });
});

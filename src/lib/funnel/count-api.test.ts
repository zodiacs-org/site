import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import {
  FUNNEL_INSTANCE_CEILING,
  FUNNEL_MAX_BYTES,
  FUNNEL_ROUTE_KEY,
  FUNNEL_RPC,
  funnelEventFrom,
  funnelRpcArguments,
  handleFunnelCount,
  instanceCeiling,
  isSiteOrigin,
} from './count-api';
import { funnelRequest } from './counter';
import { FUNNEL_CONTENT_TYPE, FUNNEL_COUNTERS_SWITCH, FUNNEL_COUNT_PATH, FUNNEL_EVENTS } from './events';

const read = (path: string) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

const ENV = {
  PUBLIC_FUNNEL_COUNTERS_ENABLED: '1',
  NODE_ENV: 'production',
  PUBLIC_SUPABASE_URL: 'https://abcdefgh.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_0123456789abcdefghijklmnop',
  VERCEL_ENV: 'preview',
};
/** What a browser on the site sends, plus the details the endpoint must never read or pass on. */
const PLANTED = {
  cookie: 'zg_session=planted-session-cookie-4f1c',
  'x-forwarded-for': '203.0.113.7',
  'x-real-ip': '203.0.113.7',
  'x-vercel-forwarded-for': '203.0.113.7',
  'user-agent': 'Mozilla/5.0 (Planted Agent 4f1c)',
  referer: 'https://zodiacs.org/birth-chart/#c=planted-chart-code',
  'accept-language': 'pt-BR',
};
const ALLOWED_HEADERS = ['origin', 'sec-fetch-site', 'x-forwarded-host', 'host', 'content-type', 'content-length'];

interface Probe { read: Set<string>; touched: Set<string> }

function request(body: unknown, headers: Record<string, string> = {}, method = 'POST', query: Record<string, string | string[]> = { [FUNNEL_ROUTE_KEY]: 'count' }) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const stream = Readable.from([Buffer.from(text)]) as Readable & Record<string, unknown>;
  const probe: Probe = { read: new Set(), touched: new Set() };
  const all: Record<string, string> = {
    origin: 'https://zodiacs.org',
    host: 'zodiacs.org',
    'x-forwarded-host': 'zodiacs.org',
    'sec-fetch-site': 'same-origin',
    'content-type': FUNNEL_CONTENT_TYPE,
    'content-length': String(Buffer.byteLength(text)),
    ...PLANTED,
    ...headers,
  };
  for (const [key, value] of Object.entries(all)) if (value === '') delete all[key];
  stream.method = method;
  stream.query = query;
  stream.headers = new Proxy(all, {
    get(target, name) {
      if (typeof name === 'string') probe.read.add(name);
      return Reflect.get(target, name);
    },
  });
  for (const name of ['socket', 'connection', 'cookies', 'ip', 'ips', 'rawHeaders']) {
    Object.defineProperty(stream, name, { get() { probe.touched.add(name); return undefined; } });
  }
  return { req: stream, probe };
}

function response() {
  const out = {
    statusCode: 0,
    headers: {} as Record<string, string>,
    body: '',
    setHeader(key: string, value: string) { out.headers[key.toLowerCase()] = value; },
    end(text?: string) { out.body = text ?? ''; },
  };
  return out;
}

function storeFetch(status = 204) {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status }));
}

async function call(body: unknown, options: { headers?: Record<string, string>; method?: string; query?: Record<string, string>; env?: Record<string, string | undefined>; fetcher?: ReturnType<typeof storeFetch>; takeSlot?: () => boolean } = {}) {
  const { req, probe } = request(body, options.headers, options.method, options.query);
  const res = response();
  const fetcher = options.fetcher ?? storeFetch();
  await handleFunnelCount(req, res, { env: options.env ?? ENV, fetcher: fetcher as unknown as typeof fetch, takeSlot: options.takeSlot ?? (() => true) });
  return { res, fetcher, probe };
}

describe('the funnel count endpoint', () => {
  it('answers 404 and reads nothing while its switch is off', async () => {
    for (const value of [undefined, '', '0', 'true', 'yes']) {
      const { res, fetcher, probe } = await call({ event: 'chart_started' }, { env: { ...ENV, [FUNNEL_COUNTERS_SWITCH]: value } });
      expect(res.statusCode, String(value)).toBe(404);
      expect(fetcher).not.toHaveBeenCalled();
      expect([...probe.read]).toEqual([]);
    }
  });

  it('counts each of the five words through the one function, with 204, no cookie and nothing logged', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
    try {
      for (const event of FUNNEL_EVENTS) {
        const { res, fetcher } = await call({ event });
        expect(res.statusCode, event).toBe(204);
        expect(res.body).toBe('');
        expect(res.headers['cache-control']).toBe('no-store');
        expect(res.headers).not.toHaveProperty('set-cookie');
        expect(fetcher).toHaveBeenCalledTimes(1);
        const [url, init] = fetcher.mock.calls[0];
        expect(url).toBe(`https://abcdefgh.supabase.co/rest/v1/rpc/${FUNNEL_RPC}`);
        expect(init?.method).toBe('POST');
        expect(JSON.parse(String(init?.body))).toEqual({ count_scope: 'preview', count_event: event });
      }
      expect(spies.reduce((count, spy) => count + spy.mock.calls.length, 0)).toBe(0);
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
    const { fetcher } = await call({ event: 'chart_completed' }, { env: { ...ENV, VERCEL_ENV: 'production' } });
    expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ count_scope: 'production', count_event: 'chart_completed' });
  });

  it('counts only the transactional client when old and new tabs POST the same event', async () => {
    const fetcher = storeFetch();
    const current = funnelRequest('chart_started');
    const body = String(current.body);
    const [oldTab, newTab] = await Promise.all([
      call(body, { fetcher, headers: { 'content-type': 'application/json' } }),
      call(body, { fetcher, headers: { 'content-type': new Headers(current.headers).get('content-type')! } }),
    ]);
    expect([oldTab.res.statusCode, newTab.res.statusCode]).toEqual([415, 204]);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('reads no cookie, IP address, user agent or referrer, and passes none of them to the store', async () => {
    const { res, fetcher, probe } = await call({ event: 'return_today_d2_d7' });
    expect(res.statusCode).toBe(204);
    expect([...probe.read].filter((name) => !ALLOWED_HEADERS.includes(name))).toEqual([]);
    for (const name of Object.keys(PLANTED)) expect(probe.read.has(name), name).toBe(false);
    expect([...probe.touched]).toEqual([]);
    const [url, init] = fetcher.mock.calls[0];
    const sent = `${String(url)} ${JSON.stringify(init?.headers)} ${String(init?.body)}`;
    for (const value of ['203.0.113.7', 'planted-session-cookie', 'Planted Agent', 'planted-chart-code', 'pt-BR', 'zodiacs.org/birth-chart']) {
      expect(sent, value).not.toContain(value);
    }
  });

  it('reads the Origin, Sec-Fetch-Site, Host, X-Forwarded-Host, Content-Type and Content-Length headers and no other, as the ledger and ANALYTICS.md name them', async () => {
    // X-Forwarded-Host names the host serving the request when the platform sets it; Host is read only without it.
    const forwarded = await call({ event: 'chart_started' });
    expect(forwarded.res.statusCode).toBe(204);
    expect(forwarded.probe.read.has('host')).toBe(false);
    const direct = await call({ event: 'chart_started' }, { headers: { 'x-forwarded-host': '' } });
    expect(direct.res.statusCode).toBe(204);
    expect([...new Set([...forwarded.probe.read, ...direct.probe.read])].sort()).toEqual([...ALLOWED_HEADERS].sort());
    const names = ['Origin', 'Sec-Fetch-Site', 'Host', 'X-Forwarded-Host', 'Content-Type', 'Content-Length'];
    expect(names.map((name) => name.toLowerCase()).sort()).toEqual([...ALLOWED_HEADERS].sort());
    const named = `reads only the ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} headers`;
    const ledger = JSON.parse(read('docs/claims/ledger.json')) as { claims: { id: string; statement: string }[] };
    expect(ledger.claims.find((claim) => claim.id === 'priv.funnel-counts')?.statement).toContain(`the server ${named} (never a cookie, IP address, user agent or Referer)`);
    expect(read('docs/ANALYTICS.md').replace(/\s+/gu, ' ')).toContain(`${named}, never a cookie, the IP address, the user agent or the Referer`);
  });

  it('refuses an unknown word, an extra field or anything but one object, without repeating it', async () => {
    const bodies: unknown[] = [
      { event: 'chart_viewed' },
      { event: 'CHART_STARTED' },
      { event: ' chart_started' },
      { event: 'chart_started', birthDate: '1990-06-15' },
      { event: 'chart_started', sign: 'leo' },
      { event: 'chart_started', visitorId: 'v-4f1c' },
      { event: 'chart_started', event_time: '14:30' },
      { event: ['chart_started'] },
      { event: 1 },
      { event: null },
      {},
      [],
      ['chart_started'],
      'chart_started',
      '"chart_started"',
      'null',
      '{"event":"chart_started","__proto__":{"admin":true}}',
    ];
    for (const body of bodies) {
      const { res, fetcher } = await call(body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
      expect(res.body).not.toMatch(/1990|leo|4f1c|14:30|admin/u);
      expect(['{"error":"invalid_event"}', '{"error":"invalid_json"}']).toContain(res.body);
    }
    expect(funnelEventFrom({ event: 'chart_started' })).toBe('chart_started');
    expect(funnelEventFrom(Object.assign(Object.create({ inherited: 1 }), { event: 'chart_started' }))).toBe('chart_started');
  });

  it('refuses another origin, method, type, query or size before reading the store', async () => {
    const valid = { event: 'chart_started' };
    const cases: [Parameters<typeof call>[1], number, string][] = [
      [{ headers: { origin: 'https://evil.example' } }, 403, 'forbidden'],
      [{ headers: { origin: '' } }, 403, 'forbidden'],
      [{ headers: { origin: 'null' } }, 403, 'forbidden'],
      [{ headers: { origin: 'https://zodiacs.org/birth-chart/' } }, 403, 'forbidden'],
      [{ headers: { origin: 'http://zodiacs.org' } }, 403, 'forbidden'],
      [{ headers: { origin: 'https://zodiacs.org.evil.example', host: 'zodiacs.org.evil.example', 'x-forwarded-host': 'zodiacs.org.evil.example' } }, 403, 'forbidden'],
      [{ headers: { 'x-forwarded-host': 'evil.example' } }, 403, 'forbidden'],
      [{ headers: { 'sec-fetch-site': 'cross-site' } }, 403, 'forbidden'],
      [{ headers: { 'sec-fetch-site': 'same-site' } }, 403, 'forbidden'],
      [{ method: 'GET' }, 405, 'method_not_allowed'],
      [{ method: 'OPTIONS' }, 405, 'method_not_allowed'],
      [{ method: 'PUT' }, 405, 'method_not_allowed'],
      [{ headers: { 'content-type': 'application/json' } }, 415, 'unsupported_media_type'],
      [{ headers: { 'content-type': 'text/plain' } }, 415, 'unsupported_media_type'],
      [{ headers: { 'content-type': 'application/x-www-form-urlencoded' } }, 415, 'unsupported_media_type'],
      [{ headers: { 'content-type': '' } }, 415, 'unsupported_media_type'],
      [{ query: { [FUNNEL_ROUTE_KEY]: 'count', birth: '1990-06-15' } }, 400, 'invalid_request'],
      [{ query: { [FUNNEL_ROUTE_KEY]: 'count', utm_source: 'x' } }, 400, 'invalid_request'],
      [{ query: { [FUNNEL_ROUTE_KEY]: 'other' } }, 400, 'invalid_request'],
      [{ headers: { 'content-length': String(FUNNEL_MAX_BYTES + 1) } }, 413, 'too_large'],
    ];
    for (const [options, status, error] of cases) {
      const { res, fetcher } = await call(valid, options);
      expect(res.statusCode, JSON.stringify(options)).toBe(status);
      expect(JSON.parse(res.body)).toEqual({ error });
      expect(fetcher).not.toHaveBeenCalled();
      if (status === 405) expect(res.headers.allow).toBe('POST');
    }
    // A long body is refused by its size even when it declares none.
    const long = await call({ event: 'chart_started', padding: 'x'.repeat(FUNNEL_MAX_BYTES) }, { headers: { 'content-length': '' } });
    expect(long.res.statusCode).toBe(413);
    expect(long.fetcher).not.toHaveBeenCalled();
    const broken = await call('{"event":', {});
    expect([broken.res.statusCode, broken.res.body]).toEqual([400, '{"error":"invalid_json"}']);
  });

  it('answers 503 and stores nothing while Supabase is not configured', async () => {
    const unconfigured = [
      { PUBLIC_FUNNEL_COUNTERS_ENABLED: '1', NODE_ENV: 'production' },
      { ...ENV, SUPABASE_SERVICE_ROLE_KEY: undefined },
      { ...ENV, PUBLIC_SUPABASE_URL: 'https://example.com' },
      { ...ENV, VERCEL_ENV: undefined },
      { ...ENV, VERCEL_ENV: 'development' },
    ];
    for (const env of unconfigured) {
      const { res, fetcher } = await call({ event: 'chart_started' }, { env });
      expect(res.statusCode).toBe(503);
      expect(res.body).toBe('{"error":"unavailable"}');
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it('answers 503, saying nothing more, when the store refuses, fails or times out', async () => {
    for (const fetcher of [
      storeFetch(500),
      storeFetch(404),
      vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => { throw new Error('connect ECONNREFUSED 10.0.0.1:5432 secret-host'); }),
      vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit): Promise<Response> => { throw new DOMException('The operation timed out.', 'TimeoutError'); }),
    ]) {
      const { res } = await call({ event: 'chart_completed' }, { fetcher });
      expect(res.statusCode).toBe(503);
      expect(res.body).toBe('{"error":"unavailable"}');
    }
  });

  it('caps the counts one server instance writes in a window, whoever sends them', async () => {
    let now = 0;
    const take = instanceCeiling({ counts: 2, windowMs: 1_000 }, () => now);
    expect([take(), take(), take()]).toEqual([true, true, false]);
    now = 999;
    expect(take()).toBe(false);
    now = 1_000;
    expect([take(), take(), take()]).toEqual([true, true, false]);
    expect(FUNNEL_INSTANCE_CEILING).toEqual({ counts: 1200, windowMs: 60_000 });
    const { res, fetcher, probe } = await call({ event: 'chart_saved_local' }, { takeSlot: () => false });
    expect([res.statusCode, res.body]).toEqual([429, '{"error":"busy"}']);
    expect(fetcher).not.toHaveBeenCalled();
    expect([...probe.read].filter((name) => !ALLOWED_HEADERS.includes(name))).toEqual([]);
  });

  it('takes the site, its Vercel deployments and, outside production, localhost', () => {
    const site = (origin: string, host: string, env: Record<string, string | undefined> = ENV) => isSiteOrigin({ headers: { origin, host } }, env);
    expect(site('https://zodiacs.org', 'zodiacs.org')).toBe(true);
    expect(site('https://site-git-branch-zodiacsofficial.vercel.app', 'site-git-branch-zodiacsofficial.vercel.app')).toBe(true);
    expect(site('https://www.zodiacs.org', 'www.zodiacs.org')).toBe(false);
    expect(site('https://evil.vercel.app', 'site-zodiacsofficial.vercel.app')).toBe(false);
    expect(site('https://evilvercel.app', 'evilvercel.app')).toBe(false);
    expect(site('http://localhost:4321', 'localhost:4321')).toBe(false);
    expect(site('http://localhost:4321', 'localhost:4321', { ...ENV, NODE_ENV: 'development' })).toBe(true);
    expect(site('http://127.0.0.1:4321', '127.0.0.1:4321', { ...ENV, NODE_ENV: 'test' })).toBe(true);
    expect(site('http://localhost:4321', 'localhost:9999', { ...ENV, NODE_ENV: 'development' })).toBe(false);
    expect(site('ftp://zodiacs.org', 'zodiacs.org')).toBe(false);
    expect(site('https://user@zodiacs.org', 'zodiacs.org')).toBe(false);
  });
});

describe('the route', () => {
  it('rejects a second dispatch key before another handler can claim a funnel POST', async () => {
    const { default: dispatch } = await import('../../../api/compatibility');
    vi.stubEnv(FUNNEL_COUNTERS_SWITCH, '1');
    try {
      for (const [key, value] of Object.entries({
        __zodiacs_ai: '1', __zodiacs_compute: 'chart', __zodiacs_og_route: 'image',
        __zodiacs_share: 'compatibility-link', __zodiacs_games_route: '1', __zodiacs_good_days: 'outcome', action: 'registry-news',
      })) {
        const { req, probe } = request({}, {}, 'POST', { [FUNNEL_ROUTE_KEY]: 'count', [key]: value });
        const res = response();
        await dispatch(req, res);
        expect([res.statusCode, res.body], key).toEqual([400, '{"error":"invalid_request"}']);
        expect(probe.read.size).toBe(0);
      }
      const { req } = request({}, {}, 'POST', { [FUNNEL_ROUTE_KEY]: ['count', 'count'], __zodiacs_ai: '1' });
      const res = response();
      await dispatch(req, res);
      expect([res.statusCode, res.body]).toEqual([400, '{"error":"invalid_request"}']);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('rewrites /api/funnel/count into the existing compatibility function', () => {
    const vercel = JSON.parse(read('vercel.json')) as { rewrites: { source: string; destination: string }[] };
    expect(vercel.rewrites).toContainEqual({ source: FUNNEL_COUNT_PATH, destination: `/api/compatibility?${FUNNEL_ROUTE_KEY}=count` });
    const handler = read('api/compatibility.ts');
    expect(handler).toContain(`if (req.query?.${FUNNEL_ROUTE_KEY} !== undefined) {`);
    expect(handler).toContain("await import('../src/lib/funnel/count-api.js');");
    expect(handler).toContain('await handleFunnelCount(req, res, { env: process.env });');
  });
});

describe('the migration', () => {
  const sql = read('supabase/migrations/20261204090000_funnel_counts_daily.sql');
  const code = sql.replace(/--.*$/gmu, '');
  const words = (list: string) => list.split(',').map((word) => word.trim().slice(1, -1));

  it('names exactly the five words, in the table and in both functions', () => {
    const table = code.match(/event text not null check \(event in \(([^)]*)\)\)/u)?.[1];
    const fn = code.match(/count_event not in \(([^)]*)\)/u)?.[1];
    const report = code.match(/pg_catalog\.unnest\(array\[([^\]]*)\]\)/u)?.[1];
    expect(words(table ?? '')).toEqual([...FUNNEL_EVENTS]);
    expect(words(fn ?? '')).toEqual([...FUNNEL_EVENTS]);
    expect(words(report ?? '')).toEqual([...FUNNEL_EVENTS]);
  });

  it('takes the arguments the endpoint sends', () => {
    const declared = [...(code.match(/funnel_count_v1\(([^)]*)\)\s*returns/u)?.[1] ?? '').matchAll(/(count_\w+) text/gu)].map((match) => match[1]);
    expect(declared).toEqual(Object.keys(funnelRpcArguments('chart_started', 'preview')));
    expect(code).toContain(`create or replace function public.${FUNNEL_RPC}(`);
  });

  it('keeps a day, a scope, a word and a count, no identifier, address, agent, referrer, cookie, sign or birth detail, and grants only the service role', () => {
    const table = code.match(/create table if not exists funnel_private\.daily_counts \(([\s\S]*?)\n\);/u)?.[1] ?? '';
    const columns = table.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('primary key'))
      .map((line) => line.split(' ').slice(0, 2).join(' '));
    expect(columns).toEqual(['day_utc date', 'scope text', 'event text', 'count bigint']);
    expect(code).not.toMatch(/\b(?:ip|inet|cidr|user_agent|agent|referr?er|cookie|session_id|visitor|device|user_id|account|sign|birth\w*|email|name|timestamp|timestamptz|json|jsonb)\b/iu);
    expect(code).toContain('enable row level security');
    expect(code).toContain('revoke all on schema funnel_private from public, anon, authenticated;');
    expect(code).toContain('revoke all on table funnel_private.daily_counts from public, anon, authenticated, service_role;');
    expect(code).toContain('grant select, insert, update on table funnel_private.daily_counts to service_role;');
    expect(code).toContain('revoke all on function public.funnel_count_v1(text, text) from public, anon, authenticated;');
    expect(code).toContain('grant execute on function public.funnel_count_v1(text, text) to service_role;');
    // The report reads the same totals, and only the service role may call it.
    expect(code).toContain('revoke all on function public.funnel_counts_report_v1(text, integer) from public, anon, authenticated;');
    expect(code).toContain('grant execute on function public.funnel_counts_report_v1(text, integer) to service_role;');
    expect(code).not.toMatch(/grant[^;]*\bto\b[^;]*\b(?:anon|authenticated|public)\b/iu);
    expect(code).toContain('security invoker');
    expect(code).not.toMatch(/security definer|\bdelete\b|\btruncate\b/iu);
    expect(code).toContain("(pg_catalog.clock_timestamp() at time zone 'UTC')::date");
  });

  it('is run by the SQL suite after a replay', () => {
    const suite = read('scripts/test-phase6-assistant-sql.sh');
    const replay = suite.indexOf('supabase/migrations/20261204090000_funnel_counts_daily.sql');
    expect(replay).toBeGreaterThan(-1);
    expect(suite.indexOf('supabase/tests/funnel_counts_daily.sql')).toBeGreaterThan(replay);
  });
});

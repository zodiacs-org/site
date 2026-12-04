import { describe, it, expect, vi } from 'vitest';
import { QUOTA_LEASE_SIZE, createQuotaLeases, reserveAiQuota } from './quota';

const env = { PUBLIC_SUPABASE_URL: 'https://synthetic.supabase.co', SUPABASE_SERVICE_ROLE_KEY: `sb_secret_${'x'.repeat(40)}`, VERCEL_ENV: 'preview' };
const LEASE_URL = 'https://synthetic.supabase.co/rest/v1/rpc/zodiacs_mcp_quota_lease_v2';
const SINGLE_URL = 'https://synthetic.supabase.co/rest/v1/rpc/zodiacs_mcp_quota_reserve_v1';
const lease = (granted: number, expiresInMs = 45_000) => new Response(JSON.stringify({ granted, expires_in_ms: expiresInMs }));
const clock = () => { let at = 1_000; return { now: () => at, advance: (ms: number) => { at += ms; } }; };
type Call = [string, RequestInit];

describe('atomic MCP budget boundary', () => {
  it('asks for a lease with only the trusted scope, budget kind and lease size, with secret-key authentication', async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(2));
    expect(await reserveAiQuota('event', env, fetcher, createQuotaLeases())).toBe('allowed');
    const [url, options] = fetcher.mock.calls[0] as unknown as Call;
    expect(url).toBe(LEASE_URL);
    expect(JSON.parse(options.body as string)).toEqual({ quota_scope: 'preview', quota_kind: 'event', requested: QUOTA_LEASE_SIZE.event });
    expect(options.headers).not.toHaveProperty('Authorization');
    expect(options.redirect).toBe('error');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });
  it('uses legacy service-role JWT authorization without putting credentials in a URL', async () => {
    const key = 'synthetic-service-role-jwt-value';
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(0));
    expect(await reserveAiQuota('request', { ...env, SUPABASE_SERVICE_ROLE_KEY: key }, fetcher, createQuotaLeases())).toBe('limited');
    expect((fetcher.mock.calls[0][1]!.headers as Record<string, string>).Authorization).toBe(`Bearer ${key}`);
    expect(fetcher.mock.calls[0][0]).not.toContain(key);
  });
  it('refuses incomplete configuration before network work', async () => {
    const fetcher = vi.fn();
    for (const changed of [{ VERCEL_ENV: 'development' }, { VERCEL_ENV: undefined }, { PUBLIC_SUPABASE_URL: 'https://example.com' }, { SUPABASE_SERVICE_ROLE_KEY: '' }]) {
      expect(await reserveAiQuota('event', { ...env, ...changed }, fetcher, createQuotaLeases())).toBe('unavailable');
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('fails closed on transport, permissions, schema and timeout failures', async () => {
    const replies = [
      async () => { throw new Error('synthetic timeout'); },
      async () => new Response('false', { status: 403 }),
      async () => new Response('false', { status: 500 }),
      async () => new Response('{}'),
      async () => new Response('null'),
      async () => new Response('true'),
      async () => new Response('[]'),
      async () => new Response('invalid'),
      async () => lease(1.5),
      async () => lease(-1),
      async () => lease(QUOTA_LEASE_SIZE.event + 1),
      async () => lease(1, -1),
      async () => lease(1, 60_001),
      async () => new Response(JSON.stringify({ granted: '1', expires_in_ms: 1000 })),
    ];
    for (const fetcher of replies) {
      expect(await reserveAiQuota('event', env, fetcher, createQuotaLeases())).toBe('unavailable');
    }
  });
});

describe('leased MCP budget slots (ZOD-445)', () => {
  it('spends the leased slots without another database call, then leases again', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(3));
    for (let i = 0; i < 3; i += 1) expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('never spends a slot after the database window it came from has ended', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(5, 10_000));
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    time.advance(9_999);
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(1);
    time.advance(1);
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('dates the lease from when the request left, so a slow answer cannot stretch the window', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => { time.advance(2_000); return lease(4, 5_000); });
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    time.advance(2_999);
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(1);
    time.advance(1);
    await reserveAiQuota('request', env, fetcher, store);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('remembers a full window until it ends instead of asking the database on every call', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(0, 20_000));
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('limited');
    time.advance(19_999);
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('limited');
    expect(fetcher).toHaveBeenCalledTimes(1);
    time.advance(1);
    fetcher.mockImplementationOnce(async () => lease(2));
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('keeps request and event slots, and preview and production, apart', async () => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => lease(1));
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('allowed');
    expect(await reserveAiQuota('event', { ...env, VERCEL_ENV: 'production' }, fetcher, store)).toBe('allowed');
    expect(fetcher.mock.calls.map(([, options]) => JSON.parse((options as RequestInit).body as string))).toEqual([
      { quota_scope: 'preview', quota_kind: 'request', requested: QUOTA_LEASE_SIZE.request },
      { quota_scope: 'preview', quota_kind: 'event', requested: QUOTA_LEASE_SIZE.event },
      { quota_scope: 'production', quota_kind: 'event', requested: QUOTA_LEASE_SIZE.event },
    ]);
  });
  it('makes one lease call for calls arriving together, and admits no more than it was granted', async () => {
    const store = createQuotaLeases(clock().now);
    let answer: (response: Response) => void = () => {};
    const fetcher = vi.fn((_url: RequestInfo | URL, _options?: RequestInit) => new Promise<Response>(resolve => { answer = resolve; }));
    const calls = Array.from({ length: 5 }, () => reserveAiQuota('request', env, fetcher, store));
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockImplementation(async () => lease(0, 30_000));
    answer(lease(3));
    const verdicts = await Promise.all(calls);
    expect(verdicts.filter(v => v === 'allowed')).toHaveLength(3);
    expect(verdicts.filter(v => v === 'limited')).toHaveLength(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('does not hand out a failed lease call: each waiting call asks again and fails closed on its own', async () => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _options?: RequestInit) => new Response('', { status: 503 }));
    const verdicts = await Promise.all([reserveAiQuota('event', env, fetcher, store), reserveAiQuota('event', env, fetcher, store)]);
    expect(verdicts).toEqual(['unavailable', 'unavailable']);
    expect(store.leases.size).toBe(0);
  });
});

describe('before the lease migration is applied', () => {
  it('falls back to the single-slot call, exactly as before, while the lease function is missing', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (url: RequestInfo | URL, _options?: RequestInit) => String(url) === LEASE_URL ? new Response('{"code":"PGRST202"}', { status: 404 }) : new Response('true'));
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('allowed');
    const urls = () => fetcher.mock.calls.map(([url]) => String(url));
    expect(urls()).toEqual([LEASE_URL, SINGLE_URL]);
    expect(JSON.parse((fetcher.mock.calls[1][1] as RequestInit).body as string)).toEqual({ quota_scope: 'preview', quota_kind: 'event' });
    // No lease call again for a while: each tool call costs the one database call it cost before.
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('allowed');
    expect(urls()).toEqual([LEASE_URL, SINGLE_URL, SINGLE_URL]);
    time.advance(5 * 60_000);
    await reserveAiQuota('event', env, fetcher, store);
    expect(urls()).toEqual([LEASE_URL, SINGLE_URL, SINGLE_URL, LEASE_URL, SINGLE_URL]);
  });
  it('keeps the single-slot call failing closed', async () => {
    const store = createQuotaLeases(clock().now);
    for (const single of [() => new Response('false'), () => new Response('null'), () => new Response('true', { status: 403 })]) {
      const fetcher = vi.fn(async (url: RequestInfo | URL, _options?: RequestInit) => String(url) === LEASE_URL ? new Response('', { status: 404 }) : single());
      expect(['limited', 'unavailable']).toContain(await reserveAiQuota('request', env, fetcher, store));
    }
    const refuses = vi.fn(async (url: RequestInfo | URL, _options?: RequestInit) => String(url) === LEASE_URL ? new Response('', { status: 404 }) : new Response('false'));
    expect(await reserveAiQuota('request', env, refuses, createQuotaLeases())).toBe('limited');
  });
});

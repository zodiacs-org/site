import { describe, it, expect, vi } from 'vitest';
import { QUOTA_LEASE_SIZE, createQuotaLeases, reserveAiQuota, type QuotaKind } from './quota';

const env = { PUBLIC_SUPABASE_URL: 'https://synthetic.supabase.co', SUPABASE_SERVICE_ROLE_KEY: `sb_secret_${'x'.repeat(40)}`, VERCEL_ENV: 'preview' };
const LEASE_URL = 'https://synthetic.supabase.co/rest/v1/rpc/zodiacs_mcp_quota_lease_v2';
const SINGLE_URL = 'https://synthetic.supabase.co/rest/v1/rpc/zodiacs_mcp_quota_reserve_v1';
const lease = (granted: number, expiresInMs = 45_000) => new Response(JSON.stringify({ granted, expires_in_ms: expiresInMs }));
const missingLease = () => Response.json({ code: 'PGRST202' }, { status: 404 });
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
  it('cancels unread response bodies on non-OK v2 and v1 replies so sockets return to the pool', async () => {
    const v2Reply = new Response('upstream error', { status: 503 });
    const v2Cancel = vi.spyOn(v2Reply.body!, 'cancel');
    expect(await reserveAiQuota('event', env, async () => v2Reply, createQuotaLeases())).toBe('unavailable');
    expect(v2Cancel).toHaveBeenCalledTimes(1);

    const v1Reply = new Response('forbidden', { status: 403 });
    const v1Cancel = vi.spyOn(v1Reply.body!, 'cancel');
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url) === LEASE_URL ? missingLease() : v1Reply);
    expect(await reserveAiQuota('request', env, fetcher, createQuotaLeases())).toBe('unavailable');
    expect(v1Cancel).toHaveBeenCalledTimes(1);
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
  it.each([
    { ttl: 0, elapsed: 0 },
    { ttl: 20, elapsed: 20 },
    { ttl: 20, elapsed: 100 },
  ])('refuses the initiating caller and waiters when a $ttl ms grant takes $elapsed ms to decode', async ({ ttl, elapsed }) => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async () => {
      const response = lease(8, ttl);
      const decode = response.json.bind(response);
      vi.spyOn(response, 'json').mockImplementation(async () => {
        const body = await decode();
        time.advance(elapsed);
        return body;
      });
      return response;
    });
    const calls = Array.from({ length: 3 }, () => reserveAiQuota('request', env, fetcher, store));
    expect(await Promise.all(calls)).toEqual(Array(3).fill('unavailable'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValueOnce(lease(8));
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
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
  it.each([
    { kind: 'request', count: 40, slots: 8, refills: 5 },
    { kind: 'event', count: 12, slots: 2, refills: 6 },
  ] as const)('admits all $count concurrent $kind callers across $refills refills', async ({ kind, count, slots, refills }) => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn(async () => lease(slots));
    const calls = Array.from({ length: count }, () => reserveAiQuota(kind, env, fetcher, store));
    expect(await Promise.all(calls)).toEqual(Array(count).fill('allowed'));
    expect(fetcher).toHaveBeenCalledTimes(refills);
  });
  it.each([
    ['503', async () => new Response(null, { status: 503 })],
    ['timeout', async () => { throw new DOMException('Timed out', 'TimeoutError'); }],
    ['network error', async () => { throw new TypeError('Failed to fetch'); }],
  ] as const)('shares a refill %s with all ten callers and lets the next call recover', async (_, fail) => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn<() => Promise<Response>>(fail);
    const calls = Array.from({ length: 10 }, () => reserveAiQuota('request', env, fetcher, store));
    expect(await Promise.all(calls)).toEqual(Array(10).fill('unavailable'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(store.leases.size).toBe(0);
    fetcher.mockResolvedValueOnce(lease(8));
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('enforces one database window across six instances refilling both budgets concurrently', async () => {
    const time = clock();
    const instances = Array.from({ length: 6 }, () => createQuotaLeases(time.now));
    const capacity = { request: 240, event: 60 };
    const reserved = { request: 0, event: 0 };
    const fetcher = async (_url: RequestInfo | URL, options?: RequestInit) => {
      const { quota_kind: kind, requested } = JSON.parse(options!.body as string) as { quota_kind: QuotaKind; requested: number };
      const granted = Math.min(requested, capacity[kind] - reserved[kind]);
      reserved[kind] += granted;
      return lease(granted);
    };
    const bursts = (['request', 'event'] as const).map(async kind => {
      const count = capacity[kind] + 60;
      const calls = Array.from({ length: count }, (_, i) => reserveAiQuota(kind, env, fetcher, instances[i % instances.length]));
      const verdicts = await Promise.all(calls);
      expect(verdicts.filter(v => v === 'allowed')).toHaveLength(capacity[kind]);
      expect(verdicts.filter(v => v === 'limited')).toHaveLength(60);
    });
    await Promise.all(bursts);
    expect(reserved).toEqual(capacity);
  });
  it('leaves a committed grant charged when its reply is lost', async () => {
    const store = createQuotaLeases(clock().now);
    let remaining = 2;
    const fetcher = vi.fn(async () => {
      if (!remaining) return lease(0);
      remaining -= 2;
      throw new TypeError('Connection closed after commit');
    });
    const calls = Array.from({ length: 3 }, () => reserveAiQuota('event', env, fetcher, store));
    expect(await Promise.all(calls)).toEqual(Array(3).fill('unavailable'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    const other = createQuotaLeases(clock().now);
    expect(await reserveAiQuota('event', env, fetcher, other)).toBe('limited');
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('limited');
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});

describe('before the lease migration is applied', () => {
  it('falls back to the single-slot call, exactly as before, while the lease function is missing', async () => {
    const time = clock();
    const store = createQuotaLeases(time.now);
    const fetcher = vi.fn(async (url: RequestInfo | URL, _options?: RequestInit) => String(url) === LEASE_URL ? missingLease() : new Response('true'));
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
  it('sends all twelve callers to v1 on discovery and bypasses v2 for the next twelve', async () => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn(async (url: RequestInfo | URL) => String(url) === LEASE_URL ? missingLease() : new Response('true'));
    const burst = () => Array.from({ length: 12 }, () => reserveAiQuota('request', env, fetcher, store));
    expect(await Promise.all(burst())).toEqual(Array(12).fill('allowed'));
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([LEASE_URL, ...Array(12).fill(SINGLE_URL)]);
    fetcher.mockClear();
    const cached = burst();
    // All twelve v1 calls start immediately, before any of their replies settle.
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(Array(12).fill(SINGLE_URL));
    expect(await Promise.all(cached)).toEqual(Array(12).fill('allowed'));
  });
  it('remembers missing functions only on the backend that reported them', async () => {
    const store = createQuotaLeases(clock().now);
    const other = { ...env, PUBLIC_SUPABASE_URL: 'https://other.supabase.co' };
    const fetcher = vi.fn(async (url: RequestInfo | URL) => {
      if (url === LEASE_URL) return missingLease();
      return url === SINGLE_URL ? new Response('true') : lease(2);
    });
    expect(await reserveAiQuota('request', env, fetcher, store)).toBe('allowed');
    expect(await reserveAiQuota('event', other, fetcher, store)).toBe('allowed');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([LEASE_URL, SINGLE_URL, LEASE_URL.replace(env.PUBLIC_SUPABASE_URL, other.PUBLIC_SUPABASE_URL)]);
  });
  it.each(['{"code":"PGRST125"}', 'not found', 'null'])('keeps v2 after an unrelated 404 with body %s', async body => {
    const store = createQuotaLeases(clock().now);
    const fetcher = vi.fn(async (_url: RequestInfo | URL) => lease(2))
      .mockResolvedValueOnce(new Response(body, { status: 404 }));
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('unavailable');
    expect(await reserveAiQuota('event', env, fetcher, store)).toBe('allowed');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([LEASE_URL, LEASE_URL]);
  });
  it.each([
    ['false', 200, 'limited'],
    ['null', 200, 'unavailable'],
    ['true', 403, 'unavailable'],
  ] as const)('preserves the v1 verdict for %s with HTTP %i', async (body, status, expected) => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => url === LEASE_URL ? missingLease() : new Response(body, { status }));
    expect(await reserveAiQuota('request', env, fetcher, createQuotaLeases())).toBe(expected);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([LEASE_URL, SINGLE_URL]);
  });
});

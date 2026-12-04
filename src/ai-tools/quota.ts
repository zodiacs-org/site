import type { RateLimitVerdict } from '../lib/compute-api/constants';

export type QuotaKind = 'request' | 'event';
type Environment = Readonly<Record<string, string | undefined>>;

export interface ServiceRpc { url: string; scope: 'preview' | 'production'; headers: Record<string, string> }

/** The deployment's trusted scope and service-role headers, or nothing when the
 * deployment is not fully configured. Shared by the quota and the daily usage
 * counter; the key travels only in headers, never in a URL.
 */
export function serviceRpc(env: Environment): ServiceRpc | undefined {
  const url = env.PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const scope = env.VERCEL_ENV;
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)
    || !key || key.length < 24 || key.length > 2048
    || (scope !== 'preview' && scope !== 'production')) return undefined;
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  return { url, scope, headers };
}

/** How many slots one warm instance takes from the service-wide window at a
 * time (ZOD-445). The database bounds each lease too (25 and 5), so a faulty
 * caller cannot take the whole window in one call. Small enough that a few
 * warm instances cannot strand the window: a slot left over when the window
 * ends is simply not used.
 */
export const QUOTA_LEASE_SIZE: Readonly<Record<QuotaKind, number>> = { request: 8, event: 2 };
const LEASE_RPC = 'zodiacs_mcp_quota_lease_v2';
const SINGLE_RPC = 'zodiacs_mcp_quota_reserve_v1';
/** When the lease function is not in the database yet (the migration waits for
 * the owner), the single-slot v1 call is used, exactly as before, and the lease
 * function is asked for again after this long.
 */
const LEASE_MISSING_RECHECK_MS = 5 * 60_000;
const MAX_WINDOW_MS = 60_000;

interface Lease { remaining: number; usableUntil: number; limitedUntil: number }

/** Leases held by this instance. Only counts and times: no caller, address,
 * argument or result is kept.
 */
export interface QuotaLeases {
  readonly leases: Map<string, Lease>;
  readonly refills: Map<string, Promise<RateLimitVerdict | 'single'>>;
  leaseMissingUntil: number;
  readonly now: () => number;
}

export function createQuotaLeases(now: () => number = () => performance.now()): QuotaLeases {
  return { leases: new Map(), refills: new Map(), leaseMissingUntil: Number.NEGATIVE_INFINITY, now };
}

const instanceLeases = createQuotaLeases();

async function reserveSingle(kind: QuotaKind, rpc: ServiceRpc, fetcher: typeof fetch): Promise<RateLimitVerdict> {
  try {
    const response = await fetcher(`${rpc.url}/rest/v1/rpc/${SINGLE_RPC}`, {
      method: 'POST', headers: rpc.headers, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(3000), body: JSON.stringify({ quota_scope: rpc.scope, quota_kind: kind }),
    });
    if (!response.ok) return 'unavailable';
    const result = await response.json();
    return result === true ? 'allowed' : result === false ? 'limited' : 'unavailable';
  } catch { return 'unavailable'; }
}

/** One lease call. The caller that made it takes the first granted slot; the
 * rest wait in the instance for the next tool calls until the database window
 * ends. 'single' means the lease function does not exist yet.
 */
async function refill(kind: QuotaKind, rpc: ServiceRpc, key: string, fetcher: typeof fetch, store: QuotaLeases): Promise<RateLimitVerdict | 'single'> {
  if (store.now() < store.leaseMissingUntil) return 'single';
  const requested = QUOTA_LEASE_SIZE[kind];
  // Read before the request leaves, so the lease ends no later than the database's window does.
  const sentAt = store.now();
  try {
    const response = await fetcher(`${rpc.url}/rest/v1/rpc/${LEASE_RPC}`, {
      method: 'POST', headers: rpc.headers, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(3000), body: JSON.stringify({ quota_scope: rpc.scope, quota_kind: kind, requested }),
    });
    // PostgREST answers 404 for a function it does not have: the migration has not been applied.
    if (response.status === 404) { store.leaseMissingUntil = sentAt + LEASE_MISSING_RECHECK_MS; return 'single'; }
    if (!response.ok) return 'unavailable';
    const result: unknown = await response.json();
    if (!result || typeof result !== 'object' || Array.isArray(result)) return 'unavailable';
    const { granted, expires_in_ms: expiresIn } = result as Record<string, unknown>;
    if (!Number.isInteger(granted) || !Number.isInteger(expiresIn)) return 'unavailable';
    const slots = granted as number; const windowLeft = expiresIn as number;
    if (slots < 0 || slots > requested || windowLeft < 0 || windowLeft > MAX_WINDOW_MS) return 'unavailable';
    if (slots === 0) {
      // The window is full until it ends; asking again before then cannot be admitted.
      store.leases.set(key, { remaining: 0, usableUntil: 0, limitedUntil: sentAt + windowLeft });
      return 'limited';
    }
    store.leases.set(key, { remaining: slots - 1, usableUntil: sentAt + windowLeft, limitedUntil: 0 });
    return 'allowed';
  } catch { return 'unavailable'; }
}

/** A service-wide, database-clock budget shared by every instance and region.
 * No IP, caller identifier, arguments or request receipt is persisted. The
 * existing Firewall remains the separate per-address abuse boundary.
 *
 * Each warm instance leases a few slots of the current database window in one
 * call and spends them on its next tool calls, so most calls skip the database
 * round trip (ZOD-445). Every slot is still admitted by the database inside
 * its window, so the service-wide ceiling holds exactly. Any failure refuses,
 * as before; nothing is retried or refunded.
 */
export async function reserveAiQuota(kind: QuotaKind, env: Environment, fetcher: typeof fetch = fetch, store: QuotaLeases = instanceLeases): Promise<RateLimitVerdict> {
  const rpc = serviceRpc(env);
  if (!rpc) return 'unavailable';
  const key = `${rpc.url}|${rpc.scope}|${kind}`;
  // A few rounds at most: a caller that waited on another caller's lease call takes a slot from it, or makes its own.
  for (let round = 0; round < 4; round += 1) {
    const now = store.now();
    const lease = store.leases.get(key);
    if (lease && lease.remaining > 0 && now < lease.usableUntil) { lease.remaining -= 1; return 'allowed'; }
    if (lease && now < lease.limitedUntil) return 'limited';
    const pending = store.refills.get(key);
    if (pending) { await pending; continue; }
    const call = refill(kind, rpc, key, fetcher, store);
    store.refills.set(key, call);
    let verdict: RateLimitVerdict | 'single';
    try { verdict = await call; } finally { store.refills.delete(key); }
    return verdict === 'single' ? reserveSingle(kind, rpc, fetcher) : verdict;
  }
  // Other callers on this instance took every slot of each lease this caller waited on.
  return 'limited';
}

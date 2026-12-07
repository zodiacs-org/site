/**
 * POST /api/funnel/count (rewritten to api/compatibility.ts, so no function is
 * added): adds one to one of the five funnel counts (ZOD-428) for the UTC day.
 *
 * - Off unless PUBLIC_FUNNEL_COUNTERS_ENABLED is exactly '1': it answers 404
 *   and reads nothing.
 * - Only from a page of this site: the Origin must name the host serving the
 *   request (zodiacs.org, a Vercel deployment, or localhost outside
 *   production), and Sec-Fetch-Site, when sent, must be same-origin. Those,
 *   the host (X-Forwarded-Host, else Host) and the body's type and length are
 *   the only headers read: never a cookie, the IP address, the user agent or
 *   the Referer.
 * - The query may hold only the rewrite's own key, and the body at most
 *   FUNNEL_MAX_BYTES of JSON holding exactly `{"event": word}` with one of the
 *   five words. Anything else, an extra field included, is refused without
 *   being repeated.
 * - At most FUNNEL_INSTANCE_CEILING counts a minute are written from each
 *   server instance, whoever sends them, so a flood is bounded without reading
 *   any address.
 * - It writes through one Supabase function with the service role, which
 *   keeps the database's own UTC date, the deployment scope and the word, and
 *   adds one. Nothing is logged: the handler has no console call, and no
 *   cookie is ever set.
 */
import { serviceRpc } from '../../ai-tools/quota.js';
import { FUNNEL_CONTENT_TYPE, FUNNEL_COUNTERS_SWITCH, isFunnelEvent, type FunnelEvent } from './events.js';

export const FUNNEL_RPC = 'funnel_count_v1';
/** The rewrite's own query key (vercel.json). A request carrying any other key is refused. */
export const FUNNEL_ROUTE_KEY = '__zodiacs_funnel';
/** The longest body accepted; the longest real one, `{"event":"profile_opened_with_save"}`, is 36 bytes. */
export const FUNNEL_MAX_BYTES = 256;
/** Counts written per window from one server instance, for every sender together. */
export const FUNNEL_INSTANCE_CEILING = Object.freeze({ counts: 1200, windowMs: 60_000 });
const RPC_TIMEOUT_MS = 3_000;

export interface FunnelCountDeps {
  env: Readonly<Record<string, string | undefined>>;
  fetcher?: typeof fetch;
  /** True when this instance may write one more count now. */
  takeSlot?: () => boolean;
}

/** A per-instance ceiling: `counts` writes in each `windowMs`, shared by every sender. */
export function instanceCeiling(
  limit: { counts: number; windowMs: number } = FUNNEL_INSTANCE_CEILING,
  clock: () => number = Date.now,
): () => boolean {
  let windowStart = Number.NEGATIVE_INFINITY;
  let used = 0;
  return () => {
    const now = clock();
    if (now - windowStart >= limit.windowMs) {
      windowStart = now;
      used = 0;
    }
    if (used >= limit.counts) return false;
    used += 1;
    return true;
  };
}

const takeInstanceSlot = instanceCeiling();

function header(req: any, name: string): string {
  const value = req.headers?.[name];
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  return typeof value === 'string' ? value : '';
}

/** True when the Origin names the host serving this request, and that host is the site's own. */
export function isSiteOrigin(req: any, env: Readonly<Record<string, string | undefined>>): boolean {
  const site = header(req, 'sec-fetch-site').trim().toLowerCase();
  if (site && site !== 'same-origin') return false;
  const origin = header(req, 'origin').trim();
  if (!origin || origin === 'null') return false;
  let source: URL;
  try {
    source = new URL(origin);
  } catch {
    return false;
  }
  // A bare origin only: no path, user, or spelling a browser would not send.
  if (source.origin !== origin) return false;
  const production = (env.NODE_ENV ?? process.env.NODE_ENV) === 'production';
  if (source.protocol !== 'https:' && (production || source.protocol !== 'http:')) return false;
  const host = (header(req, 'x-forwarded-host') || header(req, 'host')).split(',')[0]?.trim().toLowerCase() ?? '';
  if (!host || source.host !== host) return false;
  const name = source.hostname;
  return name === 'zodiacs.org'
    || name.endsWith('.vercel.app')
    || (!production && (name === 'localhost' || name === '127.0.0.1'));
}

function onlyRouteQuery(req: any): boolean {
  const query: unknown = req.query;
  if (query === undefined || query === null) return true;
  return typeof query === 'object' && !Array.isArray(query)
    && Object.entries(query).every(([key, value]) => key === FUNNEL_ROUTE_KEY && value === 'count');
}

/** The word a body names when it is exactly `{"event": word}` with one of the five words; null otherwise. */
export function funnelEventFrom(body: unknown): FunnelEvent | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'event') return null;
  const event = (body as { event?: unknown }).event;
  return isFunnelEvent(event) ? event : null;
}

/** The arguments the database function takes, and nothing else. */
export function funnelRpcArguments(event: FunnelEvent, scope: 'preview' | 'production') {
  return { count_scope: scope, count_event: event };
}

function send(res: any, status: number, error?: string): void {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (!error) {
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ error }));
}

async function readBody(req: any): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
      const text = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : req.body;
      if (Buffer.byteLength(text) > FUNNEL_MAX_BYTES) throw new Error('too-large');
      return JSON.parse(text);
    }
    if (Buffer.byteLength(JSON.stringify(req.body)) > FUNNEL_MAX_BYTES) throw new Error('too-large');
    return req.body;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > FUNNEL_MAX_BYTES) throw new Error('too-large');
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function handleFunnelCount(req: any, res: any, deps: FunnelCountDeps): Promise<void> {
  if (deps.env[FUNNEL_COUNTERS_SWITCH] !== '1') return send(res, 404, 'not_found');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, 'method_not_allowed');
  }
  if (!onlyRouteQuery(req)) return send(res, 400, 'invalid_request');
  if (!isSiteOrigin(req, deps.env)) return send(res, 403, 'forbidden');
  if (header(req, 'content-type').trim().toLowerCase() !== FUNNEL_CONTENT_TYPE) {
    return send(res, 415, 'unsupported_media_type');
  }
  const declared = Number(header(req, 'content-length') || 0);
  if (!Number.isFinite(declared) || declared > FUNNEL_MAX_BYTES) return send(res, 413, 'too_large');
  let body: unknown;
  try {
    body = await readBody(req);
  } catch (error) {
    return error instanceof Error && error.message === 'too-large'
      ? send(res, 413, 'too_large')
      : send(res, 400, 'invalid_json');
  }
  const event = funnelEventFrom(body);
  if (!event) return send(res, 400, 'invalid_event');
  const rpc = serviceRpc(deps.env);
  if (!rpc) return send(res, 503, 'unavailable');
  if (!(deps.takeSlot ?? takeInstanceSlot)()) return send(res, 429, 'busy');
  try {
    const response = await (deps.fetcher ?? fetch)(`${rpc.url}/rest/v1/rpc/${FUNNEL_RPC}`, {
      method: 'POST',
      headers: rpc.headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      body: JSON.stringify(funnelRpcArguments(event, rpc.scope)),
    });
    await response.body?.cancel().catch(() => undefined);
    return response.ok ? send(res, 204) : send(res, 503, 'unavailable');
  } catch {
    return send(res, 503, 'unavailable');
  }
}

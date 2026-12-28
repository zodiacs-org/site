import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import registry from '../../integrations/mcp-registry/server.json' with { type: 'json' };
import { COMPUTE_RATE_LIMIT_ID, type RateLimitVerdict } from '../lib/compute-api/constants';
import { AI_ROUTE_PARAM, AI_SWITCH_ENV, AI_VERSION, ORIGIN } from './contracts';
import { de440ServerInfo } from './de440-contract';

// SEP-2127 puts a public description at each endpoint's /server-card address.
export const SERVER_CARD_ROUTE = 'server-card';
export const DE440_SERVER_CARD_ROUTE = 'de440-server-card';
type ServerCardRoute = typeof SERVER_CARD_ROUTE | typeof DE440_SERVER_CARD_ROUTE;

// server/discover lists the stateless revisions. Older revisions use initialize.
const supportedProtocolVersions = ['2026-07-28'] as const;

export function serverCard(route: ServerCardRoute, siteOrigin: string = ORIGIN) {
  const de440 = route === DE440_SERVER_CARD_ROUTE ? de440ServerInfo() : undefined;
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: registry.name,
    version: de440?.version ?? AI_VERSION,
    description: registry.description,
    title: de440?.title ?? registry.title,
    websiteUrl: registry.websiteUrl,
    repository: registry.repository,
    icons: registry.icons,
    remotes: [{
      type: 'streamable-http',
      url: `${siteOrigin}${de440 ? '/mcp/de440' : '/mcp'}`,
      supportedProtocolVersions,
    }],
  };
}

// If-None-Match uses weak comparison, including when a proxy weakens the tag.
function etagMatches(header: string | undefined, etag: string) {
  return header?.split(',').some(entry => {
    const tag = entry.trim();
    return tag === '*' || tag === etag || tag === `W/${etag}`;
  });
}

type CardRequest = IncomingMessage & { query?: Record<string, unknown> };
interface CardContext {
  route: ServerCardRoute;
  rawQuery: URLSearchParams | undefined;
  siteOrigin: string;
  env: Readonly<Record<string, string | undefined>>;
  rateLimit: (req: IncomingMessage, id: string) => Promise<RateLimitVerdict>;
  refuse: (res: ServerResponse, status: number, code: string, retry?: number) => void;
}

export async function answerServerCard(req: CardRequest, res: ServerResponse, context: CardContext): Promise<void> {
  const { route, rawQuery, siteOrigin, env, rateLimit, refuse } = context;
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
  res.setHeader('Access-Control-Expose-Headers', 'ETag');

  // Node carries the rewrite in the URL. Vercel can supply it in query alone.
  // Check both views so a collapsed duplicate or an extra key cannot be hidden.
  const parsed = req.query?.[AI_ROUTE_PARAM];
  if (!rawQuery || rawQuery.size > 1 || (rawQuery.size === 1 && rawQuery.get(AI_ROUTE_PARAM) !== route)
    || Object.keys(req.query ?? {}).some(key => key !== AI_ROUTE_PARAM)
    || (parsed !== undefined && parsed !== route)) {
    return refuse(res, 400, 'invalid-query');
  }
  const method = req.method ?? 'GET';
  if (method === 'OPTIONS') {
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 204;
    res.end();
    return;
  }
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    return refuse(res, 405, 'method-not-allowed');
  }
  if (env[AI_SWITCH_ENV] !== '1') return refuse(res, 503, 'disabled', 3600);
  let verdict: RateLimitVerdict;
  try { verdict = await rateLimit(req, COMPUTE_RATE_LIMIT_ID); } catch { verdict = 'unavailable'; }
  if (verdict === 'limited') return refuse(res, 429, 'rate-limited', 60);
  if (verdict !== 'allowed') return refuse(res, 503, 'rate-limit-unavailable', 300);

  const body = JSON.stringify(serverCard(route, siteOrigin));
  // The Swift responder uses the first 16 bytes of the SHA-256 digest.
  const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (etagMatches(req.headers['if-none-match'], etag)) {
    res.statusCode = 304;
    res.end();
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/mcp-server-card+json');
  res.setHeader('Content-Length', String(Buffer.byteLength(body)));
  res.end(method === 'HEAD' ? undefined : body);
}

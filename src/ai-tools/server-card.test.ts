import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import registry from '../../integrations/mcp-registry/server.json' with { type: 'json' };
import { COMPUTE_RATE_LIMIT_ID, type RateLimitVerdict } from '../lib/compute-api/constants';
import { AI_VERSION } from './contracts';
import { de440ServerInfo } from './de440-contract';
import { createAiNodeHandler } from './http';
import { DE440_SERVER_CARD_ROUTE, SERVER_CARD_ROUTE, serverCard } from './server-card';

const foreign = 'https://example.com';
const preview = 'zodiacs-org-abc123xyz-zodiacsofficial.vercel.app';
const endpoints = [
  { endpoint: '/mcp', protocol: '1', route: SERVER_CARD_ROUTE, version: AI_VERSION, title: registry.title },
  { endpoint: '/mcp/de440', protocol: 'de440', route: DE440_SERVER_CARD_ROUTE, ...de440ServerInfo() },
] as const;

// Use the Node transport without req.query. The router tests also exercise both
// representations together through vercel.json and the generated runtime.
describe.each(endpoints)('$endpoint/server-card', ({ endpoint, route, protocol, version, title }) => {
  let server: Server;
  let url: string;
  let rpc: string;
  const de440Route = route === DE440_SERVER_CARD_ROUTE;
  const env = { ZODIACS_MCP_ENABLED: '1', ZODIACS_MCP_STAGING_HOST: preview };
  const rateLimit = vi.fn(async (_req: unknown, _id: string): Promise<RateLimitVerdict> => 'allowed');
  const atomicQuota = vi.fn(async () => 'allowed' as const);
  const options = { de440: true, de440Route, env, rateLimit, atomicQuota };

  beforeAll(async () => {
    const allowedHosts: string[] = [];
    const handle = createAiNodeHandler({ ...options, allowedHosts });
    server = createServer(handle);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
    allowedHosts.push(host);
    const base = `http://${host}/api/compatibility?__zodiacs_ai=`;
    url = base + route;
    rpc = base + protocol;
  });
  afterAll(() => new Promise<void>(resolve => server.close(() => resolve())));

  it('uses the registry fields and fits the Swift SDK card constraints', () => {
    const card = serverCard(route);
    expect(card).toStrictEqual({
      $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
      name: registry.name, version, description: registry.description, title,
      websiteUrl: registry.websiteUrl, repository: registry.repository, icons: registry.icons,
      remotes: [{ type: 'streamable-http', url: `https://zodiacs.org${endpoint}`, supportedProtocolVersions: ['2026-07-28'] }],
    });
    expect(card.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/u);
    expect(card.name.length).toBeLessThanOrEqual(200);
    expect(card.version).toMatch(/^\d+\.\d+\.\d+(?:\+[a-z0-9.]+)?$/u);
    expect(card.version.length).toBeLessThanOrEqual(255);
    for (const text of [card.description, card.title]) {
      expect([...text].length).toBeGreaterThan(0);
      expect([...text].length).toBeLessThanOrEqual(100);
    }
    for (const link of [card.websiteUrl, card.repository.url, ...card.icons.map(icon => icon.src)]) {
      expect(new URL(link).protocol).toBe('https:');
    }
  });

  it('serves the exact bytes and a strong digest to any Origin, with the same headers on HEAD', async () => {
    const body = JSON.stringify(serverCard(route));
    const etag = `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`;
    for (const method of ['GET', 'HEAD']) {
      const response = await fetch(url, { method, headers: { Origin: foreign } });
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(method === 'HEAD' ? '' : body);
      expect(Object.fromEntries(response.headers)).toMatchObject({
        'content-type': 'application/mcp-server-card+json', 'content-length': String(Buffer.byteLength(body)),
        etag, 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*',
        'access-control-expose-headers': 'ETag', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex',
      });
      expect(response.headers.has('vary')).toBe(false);
    }
  });

  it('revalidates GET and HEAD by weak comparison and ignores stale tags', async () => {
    const etag = (await fetch(url)).headers.get('etag')!;
    for (const method of ['GET', 'HEAD']) {
      for (const value of [etag, `W/${etag}`, `"old", W/${etag}`, '*']) {
        const response = await fetch(url, { method, headers: { 'If-None-Match': value } });
        expect(response.status).toBe(304);
        expect(response.headers.get('etag')).toBe(etag);
        expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
        expect(response.headers.has('content-type')).toBe(false);
        expect(await response.text()).toBe('');
      }
      expect((await fetch(url, { method, headers: { 'If-None-Match': '"old"' } })).status).toBe(200);
    }
  });

  it('accepts a foreign preflight only for the card, without charging a request', async () => {
    rateLimit.mockClear();
    const headers = { Origin: foreign, 'Access-Control-Request-Method': 'GET' };
    const response = await fetch(url, { method: 'OPTIONS', headers });
    expect(response.status).toBe(204);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET',
      'access-control-allow-headers': 'Content-Type, If-None-Match', 'cache-control': 'no-store',
    });
    for (const method of ['OPTIONS', 'POST']) {
      const blocked = await fetch(rpc, { method, headers });
      expect(blocked.status).toBe(403);
      expect(await blocked.text()).toContain('origin-not-allowed');
    }
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it('rejects writes, unexpected keys and duplicate routes without caching', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await fetch(url, { method });
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('GET, HEAD, OPTIONS');
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
    }
    for (const suffix of ['&x=1', '&__zodiacs_ai=1', `&__zodiacs_ai=${route}`]) {
      const response = await fetch(url + suffix);
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.text()).toContain('invalid-query');
    }
  });

  it('applies the switch and per-address limit even on revalidation, never the shared budget', async () => {
    rateLimit.mockClear();
    atomicQuota.mockClear();
    async function refused(status: number, code: string, retry: string) {
      const response = await fetch(url, { headers: { 'If-None-Match': '*' } });
      expect(response.status).toBe(status);
      expect(response.headers.get('retry-after')).toBe(retry);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(await response.text()).toContain(code);
    }
    env.ZODIACS_MCP_ENABLED = '0';
    try { await refused(503, 'disabled', '3600'); } finally { env.ZODIACS_MCP_ENABLED = '1'; }
    expect(rateLimit).not.toHaveBeenCalled();
    rateLimit.mockResolvedValueOnce('limited').mockResolvedValueOnce('unavailable').mockRejectedValueOnce(new Error());
    await refused(429, 'rate-limited', '60');
    await refused(503, 'rate-limit-unavailable', '300');
    await refused(503, 'rate-limit-unavailable', '300');
    expect((await fetch(url)).status).toBe(200);
    expect(rateLimit.mock.calls.map(([, id]) => id)).toEqual(Array(4).fill(COMPUTE_RATE_LIMIT_ID));
    expect(atomicQuota).not.toHaveBeenCalled();
  });

  it('accepts a parsed rewrite alone, checks Host first and rejects ambiguous query representations', async () => {
    const handle = createAiNodeHandler(options);
    async function get(host: string, query: Record<string, unknown>, url = endpoint + '/server-card') {
      const headers = new Headers();
      let body = '';
      const res = { statusCode: 0, setHeader: headers.set.bind(headers), end(value: string) { body = value; } };
      await handle({ url, query, method: 'GET', headers: { host, origin: foreign } }, res);
      return { status: res.statusCode, headers, body };
    }
    const parsed = { __zodiacs_ai: route };
    const blocked = await get('example.com', parsed);
    expect(blocked.status).toBe(403);
    expect(blocked.body).toContain('host-not-allowed');
    expect(blocked.headers.has('access-control-allow-origin')).toBe(false);
    const staging = await get(preview, parsed);
    expect(staging.status).toBe(200);
    expect(JSON.parse(staging.body).remotes[0].url).toBe(`https://${preview}${endpoint}`);
    expect((await get('www.zodiacs.org', parsed)).body).toBe(JSON.stringify(serverCard(route)));
    expect((await get(preview, { ...parsed, extra: '1' })).status).toBe(400);
    const missing = await get(preview, {});
    expect(missing.status).toBe(403);
    expect(missing.body).toContain('origin-not-allowed');
    expect(missing.headers.has('access-control-allow-origin')).toBe(false);
    for (const duplicate of [route, '1']) {
      const array = await get(preview, { __zodiacs_ai: [route, duplicate] });
      const collapsed = await get(preview, parsed, `${url}&__zodiacs_ai=${duplicate}`);
      for (const response of [array, collapsed]) {
        expect(response.status).toBe(400);
        expect(response.body).toContain('invalid-query');
        expect(response.headers.get('cache-control')).toBe('no-store');
      }
    }
    expect((await get(preview, parsed, '/api/compatibility?extra=1')).status).toBe(400);
    expect((await get(preview, { __zodiacs_ai: '1' }, url)).status).toBe(400);
    expect((await get(preview, { __zodiacs_ai: de440Route ? SERVER_CARD_ROUTE : DE440_SERVER_CARD_ROUTE })).status).toBe(403);
  });

  it('differs from server/discover only in the registry name', async () => {
    const response = await fetch(rpc, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': '2026-07-28', 'MCP-Method': 'server/discover',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: {
        'io.modelcontextprotocol/protocolVersion': '2026-07-28',
        'io.modelcontextprotocol/clientInfo': { name: 'card-test', version: '1' },
        'io.modelcontextprotocol/clientCapabilities': {},
      } } }),
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    const { result } = JSON.parse(text.split('\n').find(line => line.startsWith('data: '))?.slice(6) ?? text);
    const info = result._meta['io.modelcontextprotocol/serverInfo'];
    const card = serverCard(route);
    expect([card.name, info.name]).toEqual(['org.zodiacs/astrology', 'zodiacs']);
    expect(card.version).toBe(info.version);
    if (info.title !== undefined) expect(card.title).toBe(info.title);
    expect(card.remotes[0].supportedProtocolVersions).toStrictEqual(result.supportedVersions);
  });
});

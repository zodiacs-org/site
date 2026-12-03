import { afterAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { LOCAL_PAGES_META, localHref, localPageTable } from './local-links';

/**
 * The hosted server sends the site's current list of translated pages with every result a link-carrying panel shows
 * (the readings, occasions and feature cards), in _meta, so the cards link to pages translated after they were built.
 * The list is for the panel only: the answer the model reads is the same with it, without it, or with a broken one.
 */
const LIVE = JSON.parse(readFileSync(new URL('../data/ai-local-pages.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-11-09T12:00:00Z');
const ON = { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1', ZODIACS_NUMEROLOGY_ENABLED: '1' };
const servers: Server[] = [];
afterAll(async () => { await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });

async function serve(localPages?: () => Promise<unknown>) {
  let handle: (req: unknown, res: unknown) => Promise<void> = async () => {};
  const server = createServer((req, res) => { void handle(req, res); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  handle = createAiNodeHandler({ env: ON, allowedHosts: [host], rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed', countUsage: async () => {},
    dependencies: { now: () => NOW, ...(localPages ? { localPages } : {}) } });
  return host;
}
function post(host: string, body: unknown) {
  return new Promise<string>((resolve, reject) => {
    const req = request(`http://${host}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' } }, (res) => {
      let text = ''; res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve(text));
    });
    req.on('error', reject); req.end(JSON.stringify(body));
  });
}
const result = async (host: string, name: string, args: unknown) => {
  const text = await post(host, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  return JSON.parse(text.includes('data: ') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text).result;
};
const NUMEROLOGY = { birthDate: '1990-11-29' };

describe('the translated page list sent with each answer', () => {
  it('is the site\'s current list, a list the panels accept', () => {
    expect(localPageTable(LIVE)).not.toBeNull();
    expect(LIVE.locales).toEqual(['es', 'pt', 'fr', 'it']);
  });

  it('comes with a feature card\'s result, and the answer the model reads is the same without it', async () => {
    const withList = await result(await serve(async () => LIVE), 'get_numerology', NUMEROLOGY);
    expect(withList.isError).toBe(false);
    const without = await result(await serve(), 'get_numerology', NUMEROLOGY);
    expect(withList._meta?.[LOCAL_PAGES_META]).toEqual(LIVE);
    expect(without._meta?.[LOCAL_PAGES_META]).toBeUndefined();
    expect(withList.content).toEqual(without.content);
    expect(withList.structuredContent).toEqual(without.structuredContent);
  });

  it('comes with a readings card and an occasion card too', async () => {
    const host = await serve(async () => LIVE);
    const chinese = await result(host, 'get_chinese_zodiac', { year: 1990 });
    expect(chinese.isError).toBe(false);
    expect(chinese._meta?.[LOCAL_PAGES_META]).toEqual(LIVE);
    const birthday = await result(host, 'get_birthday', { date: '11-29' });
    expect(birthday.isError).toBe(false);
    expect(birthday._meta?.[LOCAL_PAGES_META]).toEqual(LIVE);
  });

  it('does not come with a result no card shows', async () => {
    const reply = await result(await serve(async () => LIVE), 'get_capabilities', {});
    expect(reply._meta?.[LOCAL_PAGES_META]).toBeUndefined();
  });

  it('is left out when it cannot be read or is not a list, and the answer still comes', async () => {
    const expected = await result(await serve(), 'get_numerology', NUMEROLOGY);
    for (const broken of [async () => { throw new Error('unreadable'); }, async () => ({ locales: ['es'], exact: { 'not a path': 1 }, families: [] }), async () => null, async () => ({ locales: ['es'], exact: {}, families: [['(', 1]] })]) {
      const reply = await result(await serve(broken), 'get_numerology', NUMEROLOGY);
      expect(reply._meta?.[LOCAL_PAGES_META]).toBeUndefined();
      expect(reply.structuredContent).toEqual(expected.structuredContent);
    }
  });

  it('moves a link the panels\' built-in list does not know, once a result brings it', () => {
    const later = { locales: ['es', 'pt', 'fr', 'it'], exact: { '/page-translated-later/': 1 }, families: [] };
    const table = localPageTable(later)!;
    expect(localHref('https://zodiacs.org/page-translated-later/?ref=assistant', 'es')).toBe('https://zodiacs.org/page-translated-later/?ref=assistant');
    expect(localHref('https://zodiacs.org/page-translated-later/?ref=assistant', 'es', table)).toBe('https://zodiacs.org/es/page-translated-later/?ref=assistant');
    expect(localHref('https://zodiacs.org/page-translated-later/?ref=assistant', 'pt', table)).toBe('https://zodiacs.org/page-translated-later/?ref=assistant');
  });
});

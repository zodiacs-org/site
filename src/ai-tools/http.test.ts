import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { Client, LATEST_PROTOCOL_VERSION, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createAiNodeHandler } from './http';
import { AI_TOOL_NAMES, HOROSCOPE_URI, MAX_HTTP_BYTES, OUTPUT_SCHEMAS, TOOL_TITLES, WIDGET_URI, STUDIO_URI, LEGACY_WIDGET_URIS, LEGACY_STUDIO_URIS, LEGACY_HOROSCOPE_URIS, OCCASIONS_URI, LEGACY_OCCASIONS_URIS, LEGACY_READINGS_URI, OCCASION_TOOL_NAMES, READINGS_URI, COVERAGE_TOOL_NAMES } from './contracts';
import committedWindow from '../data/horoscope-window.json';
import type { HoroscopeWindow } from './horoscope/window';
import { COMPUTE_EVENTS_RATE_LIMIT_ID, COMPUTE_RATE_LIMIT_ID } from '../lib/compute-api/constants';

let server: Server, base: string;
let enabled: string | undefined = '1'; let verdict: 'allowed' | 'limited' | 'unavailable' = 'allowed';
let allowedHost: string; const counted: string[] = [];
let atomicRequest: 'allowed' | 'limited' | 'unavailable' | 'throw' = 'allowed';
let atomicEvent: 'allowed' | 'limited' | 'unavailable' = 'allowed';
const atomicCounted: string[] = [];
let occasionsSwitch: string | undefined;
let coverageSwitch: string | undefined;
const env = { get ZODIACS_MCP_ENABLED() { return enabled; }, get ZODIACS_OCCASIONS_ENABLED() { return occasionsSwitch; }, get ZODIACS_COVERAGE_ENABLED() { return coverageSwitch; } };
beforeAll(async () => {
  server = createServer((req, res) => { void createAiNodeHandler({ env, de440: true, allowedHosts: [allowedHost], atomicQuota: async kind => { atomicCounted.push(kind); if (kind === 'request' && atomicRequest === 'throw') throw new Error('budget unreachable'); return (kind === 'request' ? atomicRequest : atomicEvent) as 'allowed' | 'limited' | 'unavailable'; }, rateLimit: async (_req, id) => { counted.push(id); return verdict; }, dependencies: { horoscopeWindow: async () => committedWindow as HoroscopeWindow } })(req, res); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/mcp`;
  allowedHost = new URL(base).host;
});
afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); });
const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
const rpc = (method: string, params: unknown = {}, id = 1) => ({ jsonrpc: '2.0', id, method, params });
const post = (body: unknown, extra: Record<string, string> = {}) => fetch(base, { method: 'POST', headers: { ...headers, ...extra }, body: JSON.stringify(body) });
async function readMessage(response: Response) {
  const text = await response.text();
  return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find(line => line.startsWith('data: '))!.slice(6) : text);
}

describe('stateless MCP HTTP boundary', () => {
  it('refuses exhausted or unavailable global budgets even when the Firewall allows', async () => {
    try {
      for (const [budget, status, retry] of [['limited', 429, '60'], ['unavailable', 503, '300']] as const) {
        atomicRequest = budget; atomicCounted.length = 0;
        const response = await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} }));
        expect(response.status).toBe(status);
        expect(response.headers.get('retry-after')).toBe(retry);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(atomicCounted).toEqual(['request']);
      }
    } finally { atomicRequest = 'allowed'; }
  });
  it('keeps connecting, listing tools and reading panels out of the service-wide budget, but not the address rule', async () => {
    const H = { 'MCP-Protocol-Version': '2025-06-18' };
    try {
      atomicRequest = 'limited'; counted.length = 0; atomicCounted.length = 0;
      const init = await post(rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'budget-test', version: '1' } }));
      expect(init.status).toBe(200);
      expect((await readMessage(init)).result.serverInfo.name).toBe('zodiacs');
      expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' }, H)).status).toBeLessThan(300);
      const list = await post(rpc('tools/list'), H);
      expect(list.status).toBe(200);
      expect((await readMessage(list)).result.tools.length).toBeGreaterThan(0);
      const resources = await post(rpc('resources/list'), H);
      expect(resources.status).toBe(200);
      const uri = (await readMessage(resources)).result.resources[0].uri;
      expect((await post(rpc('resources/read', { uri }), H)).status).toBe(200);
      // Every request still meets the per-address rule; none of them used the service-wide budget.
      expect(counted).toEqual(Array(5).fill(COMPUTE_RATE_LIMIT_ID));
      expect(atomicCounted).toEqual([]);
      // A tool call is counted against both, the address rule first.
      counted.length = 0;
      const call = await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} }), H);
      expect(call.status).toBe(429);
      expect(call.headers.get('retry-after')).toBe('60');
      expect(counted).toEqual([COMPUTE_RATE_LIMIT_ID]);
      expect(atomicCounted).toEqual(['request']);
      // A method sent as a non-string still meets the budget.
      atomicCounted.length = 0;
      expect((await post({ jsonrpc: '2.0', id: 2, method: ['tools/call'], params: { name: 'get_capabilities', arguments: {} } }, H)).status).toBe(429);
      expect(atomicCounted).toEqual(['request']);
      // The address rule still refuses setup messages once that address is limited.
      atomicRequest = 'allowed'; verdict = 'limited';
      expect((await post(rpc('tools/list'), H)).status).toBe(429);
    } finally { verdict = 'allowed'; atomicRequest = 'allowed'; }
  });
  it('fails closed when the budget cannot count a tool call', async () => {
    try {
      atomicRequest = 'throw';
      const response = await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} }), { 'MCP-Protocol-Version': '2025-06-18' });
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('300');
    } finally { atomicRequest = 'allowed'; }
  });
  it('still counts the health check against both limits', async () => {
    try {
      verdict = 'limited'; expect((await fetch(`${base}?__zodiacs_ai=health`)).status).toBe(429);
      verdict = 'allowed'; atomicRequest = 'limited'; expect((await fetch(`${base}?__zodiacs_ai=health`)).status).toBe(429);
    } finally { verdict = 'allowed'; atomicRequest = 'allowed'; }
  });
  it('reserves a global event slot for a date fact and refuses before returning computation', async () => {
    try {
      atomicEvent = 'limited'; atomicCounted.length = 0;
      const message = await readMessage(await post(rpc('tools/call', { name: 'check_sky_fact', arguments: { kind: 'phase', phase: 'new', date: '2026-10-10', zone: 'UTC' } }), { 'MCP-Protocol-Version': '2025-06-18' }));
      expect(message.result.isError).toBe(true);
      expect(message.result.structuredContent.ok).toBe(false);
      expect(message.result.structuredContent.error.retryAfterSeconds).toBe(60);
      expect(message.result.structuredContent).not.toHaveProperty('data');
      expect(atomicCounted).toEqual(['request', 'event']);
    } finally { atomicEvent = 'allowed'; }
  });
  it('works with the official SDK client: list, call, widget read and close', async () => {
    const client = new Client({ name: 'zodiacs-ai-test', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(base)));
    try {
      const tools = await client.listTools(); expect(tools.tools.map(tool => tool.name)).toEqual(AI_TOOL_NAMES);
      for (const tool of tools.tools) {
        expect(tool.title).toBe(TOOL_TITLES[tool.name as keyof typeof TOOL_TITLES]);
        expect(tool.annotations?.title).toBe(tool.title);
        expect(tool.annotations?.readOnlyHint).toBe(true);
        expect(tool.annotations?.destructiveHint).toBe(false);
        expect(tool.annotations?.openWorldHint).toBe(false);
        expect(tool.outputSchema).toBeDefined();
      }
      expect(tools.tools.find(tool => tool.name === 'check_sky_fact')?.description).toContain('https://zodiacs.org/developers/compute/');
      const calendar = tools.tools.find(tool => tool.name === 'get_upcoming_events')!;
      expect(calendar._meta?.['openai/ui']).toEqual({ entrypoints: [{ type: 'thread' }] });
      expect((calendar._meta?.ui as { resourceUri?: string } | undefined)?.resourceUri).toBe(WIDGET_URI);
      expect(calendar.annotations?.idempotentHint).toBe(false);
      const opened = await client.callTool({ name: 'get_upcoming_events', arguments: {} });
      expect(opened.isError).toBe(false);
      expect(OUTPUT_SCHEMAS.get_upcoming_events.parse(opened.structuredContent).ok).toBe(true);
      const studio = tools.tools.find(tool => tool.name === 'open_chart_studio')!;
      expect(studio._meta?.['openai/ui']).toEqual({ entrypoints: [{ type: 'thread' }] });
      const launch = await client.callTool({ name: 'open_chart_studio', arguments: {} });
      expect(launch.isError).toBe(false); expect(OUTPUT_SCHEMAS.open_chart_studio.parse(launch.structuredContent).ok).toBe(true);
      const horoscopes = tools.tools.find(tool => tool.name === 'get_horoscope')!;
      expect(horoscopes._meta?.['openai/ui']).toEqual({ entrypoints: [{ type: 'global' }, { type: 'thread' }] });
      expect(horoscopes.title).toBe('Horoscopes');
      // Hosts choose a tool from this transport description, before any reading exists.
      // Its limits are stated as facts about the tool (ZOD-58), not as orders to the assistant.
      expect(horoscopes.description).toMatch(/Limits: no betting tips, sports picks, stock picks, investment timing, financial forecasts, election forecasts, health predictions or guaranteed outcomes/u);
      expect(horoscopes.description).toMatch(/including when such a request mentions a horoscope[.]/u);
      expect((horoscopes._meta?.ui as { resourceUri?: string } | undefined)?.resourceUri).toBe(HOROSCOPE_URI);
      expect(horoscopes._meta?.['openai/widgetAccessible']).toBe(true);
      expect(horoscopes._meta?.['openai/outputTemplate']).toBe(HOROSCOPE_URI);
      const reading = await client.callTool({ name: 'get_horoscope', arguments: { sign: 'leo', zone: 'Asia/Bangkok', date: committedWindow.generatedFor } });
      expect(reading.isError).toBe(false);
      const parsed = OUTPUT_SCHEMAS.get_horoscope.parse(reading.structuredContent);
      expect(parsed.ok && parsed.data.status).toBe('available');
      expect((reading._meta?.['zodiacs/horoscope'] as { sign?: string } | undefined)?.sign).toBe('leo');
      const horoscopePanel = await client.readResource({ uri: HOROSCOPE_URI });
      expect((horoscopePanel.contents[0] as { text: string }).text.startsWith('<!doctype html>')).toBe(true);
      expect(horoscopePanel.contents[0]._meta?.ui).toMatchObject({ csp: { connectDomains: [], resourceDomains: ['https://zodiacs.org'] } });
      expect(horoscopePanel.contents[0]._meta?.['openai/widgetCSP']).toMatchObject({ connect_domains: [], resource_domains: ['https://zodiacs.org'] });
      for (const uri of LEGACY_HOROSCOPE_URIS) {
        const previous = await client.readResource({ uri });
        expect(previous.contents[0]).toEqual({ ...horoscopePanel.contents[0], uri });
      }
      const refused = await client.callTool({ name: 'open_chart_studio', arguments: { birth: 'private-canary' } });
      expect(refused.isError).toBe(true); expect(JSON.stringify(refused)).not.toContain('private-canary');
      const panel = await client.readResource({ uri: STUDIO_URI });
      // 0.7.4: Chart Studio's fonts load from zodiacs.org first, so its panel names zodiacs.org as a resource domain.
      expect(panel.contents[0]._meta?.ui).toMatchObject({ csp: { connectDomains: [], resourceDomains: ['https://zodiacs.org'] } });
      expect(panel.contents[0]._meta?.['openai/ui']).toMatchObject({ preferredDisplayMode: 'fullscreen' });
      expect(panel.contents[0]).toHaveProperty('text', expect.stringContaining('Chart Studio'));
      expect(studio._meta?.['openai/outputTemplate']).toBe(STUDIO_URI);
      for (const uri of LEGACY_STUDIO_URIS) {
        const previousPanel = await client.readResource({ uri });
        expect(previousPanel.contents[0]).toEqual({ ...panel.contents[0], uri });
      }
      const result = await client.callTool({ name: 'get_sky', arguments: { instant: '2026-10-01T06:00:00Z', zone: 'Asia/Bangkok' } });
      expect(result.isError).toBe(false); expect(OUTPUT_SCHEMAS.get_sky.parse(result.structuredContent).ok).toBe(true);
      const widget = await client.readResource({ uri: WIDGET_URI });
      expect(widget.contents[0].mimeType).toBe('text/html;profile=mcp-app');
      expect(widget.contents[0]._meta?.['openai/ui']).toEqual({ availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'inline' });
      for (const uri of LEGACY_WIDGET_URIS) {
        const previous = await client.readResource({ uri });
        expect(previous.contents[0]).toEqual({ ...widget.contents[0], uri });
      }
    } finally { await client.close(); }
  });
  it.each(['2025-03-26', '2025-06-18', LATEST_PROTOCOL_VERSION])('accepts a supported %s raw protocol handshake', async protocolVersion => {
    const response = await post(rpc('initialize', { protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' } }));
    expect(response.status).toBe(200);
    const result = await readMessage(response); expect(result.error).toBeUndefined(); expect(result.result.serverInfo.name).toBe('zodiacs');
  });
  it('keeps application outputs and errors uncacheable and suppresses input diagnostics', async () => {
    const response = await post(rpc('tools/call', { name: 'get_sky', arguments: { 'private-canary-1985': 'secret' } }), { 'MCP-Protocol-Version': '2025-06-18' });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).not.toContain('private-canary');
    const next = await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} }), { 'MCP-Protocol-Version': '2025-06-18' });
    expect((await readMessage(next)).result.isError).toBe(false);
  });
  it('rejects malformed JSON, batches, oversized bodies, arbitrary query data and origins', async () => {
    expect((await fetch(base, { method: 'POST', headers, body: '{' })).status).toBe(400);
    expect((await post([rpc('tools/list')])).status).toBe(400);
    expect((await post({ text: 'a'.repeat(MAX_HTTP_BYTES) })).status).toBe(413);
    expect((await fetch(`${base}?birth=private-canary`, { method: 'POST', headers, body: '{}' })).status).toBe(400);
    expect((await post(rpc('tools/list'), { Origin: 'https://attacker.example' })).status).toBe(403);
    const hostStatus = await new Promise<number>(resolve => {
      const req = request(base, { method: 'POST', headers: { ...headers, Host: 'attacker.example' } }, res => { res.resume(); res.on('end', () => resolve(res.statusCode!)); });
      req.end(JSON.stringify(rpc('tools/list')));
    });
    expect(hostStatus).toBe(403);
    expect((await post(rpc('tools/list'), { 'Content-Type': 'text/plain' })).status).toBe(415);
  });
  it('defaults off and fails closed if the production limiter cannot count', async () => {
    try {
      enabled = undefined; expect((await post(rpc('tools/list'))).status).toBe(503);
      enabled = '1'; verdict = 'unavailable'; expect((await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} }))).status).toBe(503);
      // A setup message fails closed too: the address rule still counts it.
      expect((await post(rpc('tools/list'))).status).toBe(503);
      verdict = 'limited'; const response = await post(rpc('tools/call', { name: 'get_capabilities', arguments: {} })); expect(response.status).toBe(429); expect(response.headers.get('retry-after')).toBe('60');
    } finally { enabled = '1'; verdict = 'allowed'; }
  });
  it('allows only the exact configured staging hostname and rejects invalid host configuration', async () => {
    async function status(host: string, stagingHost: string) {
      let code = 0;
      const res = { setHeader() {}, end() {}, set statusCode(value: number) { code = value; } };
      await createAiNodeHandler({ env: { ZODIACS_MCP_STAGING_HOST: stagingHost } })({ headers: { host }, method: 'GET', url: '/mcp?__zodiacs_ai=health' }, res);
      return code;
    }
    expect(await status('review.example', 'review.example')).toBe(503);
    expect(await status('other.review.example', 'review.example')).toBe(403);
    for (const setting of ['*.example', 'https://review.example', 'review.example/path', 'review.example:443']) expect(await status('review.example', setting)).toBe(403);
    // integrations/chatgpt/README.md tells a preview operator the value must be the exact lowercase hostname:
    // anything else is ignored, so the preview answers as if the variable were unset.
    for (const setting of ['Review.example', ' review.example', 'review.example ', 'review.example.', 'example']) expect(await status('review.example', setting)).toBe(403);
    // Production's own two hostnames stay allowed whether or not a staging hostname is set.
    for (const host of ['zodiacs.org', 'www.zodiacs.org', 'ZODIACS.ORG']) expect(await status(host, 'review.example')).toBe(503);
  });
  it('applies the documented Origin rule: five origins, preflight included, and no rule without an Origin header', async () => {
    // The rule /developers/ai/, /developers/mcp/ and integrations/chatgpt/README.md describe. Not to be widened.
    const allowed = ['https://chatgpt.com', 'https://chat.openai.com', 'https://claude.ai', 'https://claude.com', 'https://zodiacs.org'];
    const preflight = (origin: string) => fetch(base, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
    for (const origin of allowed) {
      const response = await preflight(origin);
      expect(response.status, origin).toBe(204);
      expect(response.headers.get('access-control-allow-origin'), origin).toBe(origin);
      expect((await post(rpc('tools/list'), { Origin: origin })).status, origin).toBe(200);
    }
    for (const origin of ['https://example.com', 'https://www.zodiacs.org', 'http://zodiacs.org', 'https://chatgpt.com.example', 'https://claude.ai/', 'null']) {
      const response = await preflight(origin);
      expect(response.status, origin).toBe(403);
      expect(response.headers.get('access-control-allow-origin'), origin).toBeNull();
      expect(await response.text(), origin).toContain('origin-not-allowed');
      expect((await post(rpc('tools/list'), { Origin: origin })).status, origin).toBe(403);
    }
    // A server-side caller or MCP client that sends no Origin header is not subject to the rule.
    expect((await post(rpc('tools/list'))).status).toBe(200);
  });
  it('refuses oversized chunked input without losing the response connection', async () => {
    const status = await new Promise<number>(resolve => {
      const req = request(base, { method: 'POST', headers }, res => { res.resume(); res.on('end', () => resolve(res.statusCode!)); });
      req.write('{"value":"'); req.write('a'.repeat(MAX_HTTP_BYTES)); req.end('"}');
    });
    expect(status).toBe(413);
  });
  it('counts event searches and date facts against both existing incoming quotas', async () => {
    for (const [name, args] of [
      ['get_upcoming_events', { from: '2026-10-01T00:00:00Z', to: '2026-10-08T00:00:00Z', kinds: ['lunation'] }],
      ['check_sky_fact', { kind: 'phase', phase: 'new', date: '2026-10-10', zone: 'UTC' }],
    ] as const) {
      counted.length = 0;
      await readMessage(await post(rpc('tools/call', { name, arguments: args }), { 'MCP-Protocol-Version': '2025-06-18' }));
      expect(counted).toEqual([COMPUTE_RATE_LIMIT_ID, COMPUTE_EVENTS_RATE_LIMIT_ID]);
    }
  });
  it('serves guarded health and refuses unsupported streaming subscriptions', async () => {
    expect((await fetch(`${base}?__zodiacs_ai=health`)).status).toBe(200);
    expect((await fetch(base)).status).toBe(405);
    const response = await post(rpc('subscriptions/listen'));
    expect((await response.json()).error.code).toBe(-32601);
  });
  it('accepts Claude origins and uses the time zone an assistant shares with the call', async () => {
    for (const origin of ['https://claude.ai', 'https://claude.com']) expect((await post(rpc('tools/list'), { Origin: origin })).status).toBe(200);
    const response = await post(rpc('tools/call', { name: 'get_horoscope', arguments: { sign: 'leo' }, _meta: { 'openai/userLocation': { city: 'Bangkok', country: 'TH', timezone: 'Asia/Bangkok' } } }));
    const result = (await readMessage(response)).result;
    expect(result.structuredContent.data.zoneSource).toBe('assistant');
    expect(result.structuredContent.data.zone).toBe('Asia/Bangkok');
    expect(JSON.stringify(result.structuredContent)).not.toContain('TH');
  });
  it('lists and runs the occasion tools only with ZODIACS_OCCASIONS_ENABLED=1', async () => {
    const names = async () => (await readMessage(await post(rpc('tools/list')))).result.tools.map((tool: { name: string }) => tool.name);
    expect(await names()).toEqual(AI_TOOL_NAMES);
    occasionsSwitch = '1';
    try {
      expect(await names()).toEqual([...AI_TOOL_NAMES, ...OCCASION_TOOL_NAMES]);
      const call = await readMessage(await post(rpc('tools/call', { name: 'get_life_milestones', arguments: { birthDate: '1997-03-15' } })));
      expect(call.result.structuredContent).toMatchObject({ ok: true, tool: 'get_life_milestones', data: { birthDate: '1997-03-15' } });
    } finally { occasionsSwitch = undefined; }
    expect(await names()).toEqual(AI_TOOL_NAMES);
  });
  it('offers the occasions panel only with the switch on, and all occasion tools open it', async () => {
    const resources = async () => (await readMessage(await post(rpc('resources/list')))).result.resources.map((resource: { uri: string }) => resource.uri);
    for (const uri of [OCCASIONS_URI, ...LEGACY_OCCASIONS_URIS]) expect(await resources()).not.toContain(uri);
    occasionsSwitch = '1';
    try {
      for (const uri of [OCCASIONS_URI, ...LEGACY_OCCASIONS_URIS]) expect(await resources()).toContain(uri);
      const tools = (await readMessage(await post(rpc('tools/list')))).result.tools;
      for (const name of OCCASION_TOOL_NAMES) {
        const meta = tools.find((tool: { name: string }) => tool.name === name)._meta;
        expect(meta['openai/outputTemplate']).toBe(OCCASIONS_URI);
        expect(meta.ui.resourceUri).toBe(OCCASIONS_URI);
      }
      const read = await post(rpc('resources/read', { uri: OCCASIONS_URI }));
      expect(read.status).toBe(200);
      const content = (await readMessage(read)).result.contents[0];
      expect(content.mimeType).toBe('text/html;profile=mcp-app');
      expect(content.text).toContain('<div id="occasions">');
      // The cards' own pieces are photographs since 0.7.0, dark only; the brass pieces are no longer named.
      expect(content.text).toContain('https://zodiacs.org/assets/card-art/photo/wedding-1200.webp');
      expect(content.text).not.toContain('-hero-');
      expect(content._meta?.ui).toMatchObject({ csp: { connectDomains: [], resourceDomains: ['https://zodiacs.org'] } });
      expect(content._meta?.['openai/widgetCSP']).toMatchObject({ connect_domains: [], resource_domains: ['https://zodiacs.org'] });
      for (const uri of LEGACY_OCCASIONS_URIS) {
        const previous = (await readMessage(await post(rpc('resources/read', { uri })))).result.contents[0];
        expect(previous).toEqual({ ...content, uri });
      }
      // Scripts and fonts remain inline. The only remote assets are static art on our own site.
      expect(content.text).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=["']https?:/u);
    } finally { occasionsSwitch = undefined; }
  });
  it('lists and reads the readings panel only while coverage is on, inline and without a sidebar launch', async () => {
    const resources = async () => (await readMessage(await post(rpc('resources/list')))).result.resources.map((resource: { uri: string }) => resource.uri);
    expect(READINGS_URI).toBe('ui://zodiacs/readings-v13.html');
    occasionsSwitch = '1';
    try {
      expect(await resources()).not.toContain(READINGS_URI);
      coverageSwitch = '1';
      const listed = await resources();
      expect(listed).toContain(READINGS_URI);
      expect(listed).toContain(LEGACY_READINGS_URI);
      // The retired staging addresses are never served.
      for (const retired of ['ui://zodiacs/readings-v1.html', 'ui://zodiacs/readings-v2.html']) expect(listed).not.toContain(retired);
      const tools = (await readMessage(await post(rpc('tools/list')))).result.tools;
      // get_horoscope_period also needs the published months and the program, which this server is not given.
      for (const name of COVERAGE_TOOL_NAMES.filter((tool) => tool !== 'get_horoscope_period')) {
        const meta = tools.find((tool: { name: string }) => tool.name === name)._meta;
        expect(meta['openai/outputTemplate']).toBe(READINGS_URI);
        expect(meta.ui.resourceUri).toBe(READINGS_URI);
        // A launcher calls a tool with {}: only one that answers an empty call advertises it (0.7.2).
        if (name === 'get_chinese_zodiac') expect(meta['openai/ui'].entrypoints).toEqual([{ type: 'thread' }]);
        else expect(meta['openai/ui']).toBeUndefined();
      }
      const read = await post(rpc('resources/read', { uri: READINGS_URI }));
      expect(read.status).toBe(200);
      const content = (await readMessage(read)).result.contents[0];
      expect(content.mimeType).toBe('text/html;profile=mcp-app');
      expect(content.text).toContain('<div id="readings">');
      expect(content.text).toContain('https://zodiacs.org/assets/sign-art/leo-1200.avif');
      expect(content.text).toContain('https://zodiacs.org/assets/art/chinese-zodiac/rat-1280.webp');
      expect(content._meta?.ui).toMatchObject({ csp: { connectDomains: [], resourceDomains: ['https://zodiacs.org'] } });
      expect(content._meta?.['openai/ui']).toMatchObject({ preferredDisplayMode: 'inline' });
      expect(content.text).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=["']https?:/u);
    } finally { coverageSwitch = undefined; occasionsSwitch = undefined; }
  });
  it('serves the newer per-request protocol envelope without a session', async () => {
    const response = await post(rpc('tools/list', { _meta: {
      'io.modelcontextprotocol/protocolVersion': '2026-07-28',
      'io.modelcontextprotocol/clientInfo': { name: 'synthetic-modern-client', version: '1' },
      'io.modelcontextprotocol/clientCapabilities': {},
    } }), { 'MCP-Protocol-Version': '2026-07-28', 'MCP-Method': 'tools/list' });
    expect(response.status).toBe(200);
    expect((await readMessage(response)).result.tools.map((tool: { name: string }) => tool.name)).toEqual(AI_TOOL_NAMES);
  });
});

describe('named argument refusals and protocol errors', () => {
  beforeAll(() => { occasionsSwitch = '1'; });
  afterAll(() => { occasionsSwitch = undefined; });
  const call = async (name: string, args: unknown) => readMessage(await post(rpc('tools/call', { name, arguments: args }), { 'MCP-Protocol-Version': '2025-06-18' }));
  it('names a missing field and an enum field, never echoing values', async () => {
    const missing = await call('get_life_milestones', {});
    expect(missing.result.isError).toBe(true);
    expect(missing.result.structuredContent).toMatchObject({ ok: false, tool: 'get_life_milestones', error: { code: 'invalid-arguments', message: 'birthDate is required.' } });
    const sign = await call('get_horoscope', { sign: 'ophiuchus' });
    expect(sign.result.structuredContent.error.message).toMatch(/^sign must be one of: aries, /);
    expect(JSON.stringify(sign)).not.toContain('ophiuchus');
    const extra = await call('get_sky', { secretField: 'x' });
    expect(JSON.stringify(extra)).not.toContain('secretField');
  });
  it('accepts plain dates on get_upcoming_events and explains any other form', async () => {
    const plain = await call('get_upcoming_events', { from: '2026-11-01', to: '2026-11-20' });
    expect(plain.result.isError).toBeFalsy();
    const reply = await call('get_upcoming_events', { from: '1 Nov 2026', to: '2026-11-20' });
    expect(reply.result.structuredContent.error.message).toContain('from is not in the accepted form. Use an ISO 8601 time with Z or an offset');
  });
  it('answers bad JSON with a JSON-RPC parse error', async () => {
    const bad = await fetch(base, { method: 'POST', headers, body: '{"jsonrpc":"2.0",' });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe(-32700);
  });
});

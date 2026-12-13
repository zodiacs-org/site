import { afterAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { createAiNodeHandler } from '../http';
import committedWindow from '../../data/horoscope-window.json';
import committedMonths from '../../data/horoscope-months.json';
import committedProgram from '../../data/horoscope-program.json';
import type { HoroscopeWindow } from '../horoscope/window';
import type { HoroscopeProgram } from '../../lib/horoscope-program-types';
import { expectedCapabilityReply } from '../../../tests/helpers/de440-capabilities';

/**
 * The account switch defaults off. Off (unset, empty, '0' or anything but '1'),
 * the hosted server must answer initialize, tools/list, resources/list and a
 * call to the account tool with exactly the bytes the 0.5.0 submission answers
 * with. The fixture was captured from the base branch before the account code
 * existed; regenerate it only from a released commit (CAPTURE_FLAG_OFF_FIXTURE=1).
 * 0.5.1 changed only the reported version in it, and so did 0.6.0 in the released and occasions scenarios.
 * 0.6.0 added the coverage scenario (ZODIACS_COVERAGE_ENABLED=1 with the occasion tools), whose tools/list is the
 * thirteen entries byte for byte and then the five 0.6.0 tools (src/ai-tools/release-060.test.ts).
 * find_birthplace is offered with those coverage tools, so that scenario's tools/list ends with it.
 * 0.6.1 changes the reported version, the server instructions and the get_capabilities text in every scenario, and
 * gives the five coverage tools the readings panel (readings-v3) in the coverage scenario's tools/list and
 * resources/list. The released and occasions scenarios' tools/list and resources/list stay byte for byte.
 * 0.6.2 changes only the reported version, in every scenario.
 * 0.6.3 changes only the reported version, in every scenario.
 * 0.6.4 changes the reported version in every scenario, and the one sentence on what links carry wherever the server
 * instructions or the get_capabilities text hold it. Every tools/list and resources/list answer stays byte for byte.
 * 0.6.5 changes the reported version in every scenario, and takes a baby's arrival and a coming of age out of
 * get_occasion_sky wherever tools/list holds it (src/ai-tools/published-tools.ts). Nothing else changes.
 * 0.6.6 changes only the reported version, in every scenario.
 * On 8 November 2026, still 0.6.6, the occasions and coverage scenarios' server instructions and get_capabilities
 * privacy text each gain one sentence: Zodiacs is not directed at children under 13, and its tools refuse a birth date
 * less than 13 years ago. Their compatibility limitation now says that from 13 to 17 it points to a friendship reading
 * (src/ai-tools/under-13.test.ts). The released scenario, every tools/list and every resources/list keep their bytes.
 * 0.6.7 (ZOD-58) changes the reported version in every scenario, and rewrites tool descriptions and the server
 * instructions as plain descriptions, so every scenario's initialize, tools/list and bearer answers change in those
 * texts too (src/ai-tools/published-tools.ts). Every schema keeps its bytes. The horoscope panel moves to
 * horoscopes-v7, so a panel opened for a birth date under 18 stays softened when another sign is picked in it: get_horoscope's
 * panel address changes in every tools/list, and each resources/list gains v7, with v6 kept under a legacy name.
 * ZOD-207 (a draft on top of ZOD-58, still 0.6.7) adds to the server instructions what is outside Zodiacs, that a
 * named child under 13 gets no horoscope and, in the coverage scenario, which tool takes which request; it says "Ask
 * before using someone else's birth details" there in the words get_capabilities uses; and it adds routing and
 * declining sentences to the get_natal_chart, explain_astrology and get_horoscope_period descriptions and to four of
 * the thirteen published ones, get_horoscope, check_sky_fact, get_upcoming_events and open_chart_studio, which the
 * owner approved on 13 November 2026 (src/ai-tools/published-tools.ts, src/ai-tools/tryouts-routing.test.ts). ZOD-207
 * changes no schema, no panel address and no resources/list.
 * ZOD-64 (PR 1068's minute times, still 0.6.7, approved by Dias on 2026-11-17) changes the time that
 * get_upcoming_events' description quotes for Neptune entering Aries from 14:31:41 to 14:32 UTC, in every tools/list
 * (src/ai-tools/published-tools.ts). Nothing else in any scenario changes.
 * Developer 0.3.51 (still 0.6.7, owner approved on 17 November 2026 for the next directory resubmission) puts invented
 * examples in eighteen input schema field descriptions of the published tools and the same examples in the later
 * tools, so every scenario's tools/list changes in that example text only (INVENTED_EXAMPLES in
 * src/ai-tools/published-tools.ts). No name, schema shape, annotation or resources/list changes.
 * 0.6.8 changes only the reported version, in every scenario, to ship those invented examples for the directory
 * resubmission.
 * For 0.6.9, the fixture was captured from the rebuilt published runtime. The version, panel addresses
 * and five tools' input descriptions follow the fixes Dias approved on 20 November 2026.
 * After 0.7.0, still 0.7.0, the answer cards take the site's current list of translated pages from each answer, so
 * the occasions and readings panels move to occasions-v11 and readings-v9: their addresses change in every tools/list
 * and bearer answer, and each resources/list gains the new address with the old one kept under a legacy name. The
 * get_capabilities entries keep their bytes, and nothing else changes.
 * 0.7.1 (approved by Dias on 2026-12-03) reports 0.7.1, makes get_horoscope the sole global Store launcher (every
 * other panel tool moves to thread-only), and moves sky-events to v6 and chart-studio to v7 (each keeping its old
 * address under a legacy name). Every tool name, description, input schema, output schema, annotation and icon stays
 * byte-identical.
 * 0.7.2 (approved by Dias on 2026-12-05) reports 0.7.2, lists the starter prompts as MCP prompts (initialize gains the
 * prompts capability), keeps a launcher only on the tools that answer an empty call, moves four panels on, and gives
 * three published tools optional output fields (src/ai-tools/published-tools.ts, as072).
 * 0.7.3 (built on 7 December 2026 at the owner's request) reports 0.7.3 and gives check_sky_fact the feature cards'
 * panel (features-v5): its tools/list entry gains the readings icon, the two panel addresses in _meta and three optional
 * output fields (as073), and every scenario's resources/list now ends with the features panel and its earlier
 * addresses, since one of the six released tools opens it. Nothing else in any scenario changes.
 * Wave 1 (still 0.7.3) appends one fact to the server instructions in every scenario (CARD_FACTS in
 * src/ai-tools/server.ts): what a Zodiacs card already shows, and the answer fields that each hold one line. Only the
 * initialize text changes; every tools/list and resources/list answer, and every other answer here, keeps its bytes.
 * 0.7.4 (built on 8 December 2026 at the owner's request; uploading waits for Dias's yes) reports 0.7.4 and opens the
 * card facts in the server instructions on hosts that show panels, with one fact about what a comparison of friends,
 * family or colleagues shows and what a reply about them leaves out.
 * The features, horoscopes, occasions, readings and Chart Studio panels move to their 0.7.4 addresses in every
 * tools/list and resources/list (each earlier address kept under a legacy name), Chart Studio names zodiacs.org as a
 * resource domain, and the thirteen change where as074 records it (src/ai-tools/published-tools.ts): get_upcoming_events'
 * title, description and widgetAccessible, check_sky_fact's description and skyAlert field, and get_compatibility's
 * description, relationship input and relationship and question fields.
 */
const FIXTURE = new URL('./flag-off.fixture.json', import.meta.url);
const servers: Server[] = [];
afterAll(async () => { await Promise.all(servers.map(server => new Promise<void>(resolve => server.close(() => resolve())))); });

async function serve(env: Record<string, string | undefined>) {
  let handle: (req: unknown, res: unknown) => Promise<void> = async () => {};
  const server = createServer((req, res) => { void handle(req, res); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  handle = createAiNodeHandler({ env: { ZODIACS_MCP_ENABLED: '1', ...env }, allowedHosts: [host], rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed',
    countUsage: async () => undefined, dependencies: { horoscopeWindow: async () => committedWindow as HoroscopeWindow,
      // As api/_ai/handler.ts supplies them, so the occasions scenario lists every tool production lists.
      horoscopeMonths: async () => committedMonths, horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram } });
  return host;
}

function post(host: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; headers: Record<string, unknown>; text: string }>((resolve, reject) => {
    const req = request(`http://${host}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18', ...headers } }, res => {
      let text = ''; res.setEncoding('utf8');
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, text }));
    });
    req.on('error', reject); req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

const rpc = (method: string, params: unknown = {}) => ({ jsonrpc: '2.0', id: 1, method, params });
const SCENARIOS = { released: {}, occasions: { ZODIACS_OCCASIONS_ENABLED: '1' }, coverage: { ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1' } } as const;
const REQUESTS: Record<string, [string, unknown, Record<string, string>?]> = {
  initialize: ['/mcp', rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'flag-off', version: '1' } })],
  toolsList: ['/mcp', rpc('tools/list')],
  resourcesList: ['/mcp', rpc('resources/list')],
  capabilities: ['/mcp', rpc('tools/call', { name: 'get_capabilities', arguments: {} })],
  save: ['/mcp', rpc('tools/call', { name: 'save_to_zodiacs', arguments: { kind: 'occasion', occasion: { occasion: 'wedding', date: '2027-06-12' } } })],
  // A bearer token is ignored while the switch is off, as before.
  bearer: ['/mcp', rpc('tools/list'), { Authorization: 'Bearer not-a-token' }],
};

async function capture(env: Record<string, string | undefined>) {
  const host = await serve(env);
  const out: Record<string, { status: number; contentType: unknown; wwwAuthenticate: unknown; text: string }> = {};
  for (const [name, [path, body, headers]] of Object.entries(REQUESTS)) {
    const reply = await post(host, path, body, headers);
    out[name] = { status: reply.status, contentType: reply.headers['content-type'] ?? null, wwwAuthenticate: reply.headers['www-authenticate'] ?? null, text: reply.text };
  }
  return out;
}

describe('the account switch off', () => {
  it('preserves the published bytes and reports DE440 capabilities with accounts off', async () => {
    if (process.env.CAPTURE_FLAG_OFF_FIXTURE === '1') {
      const fixture: Record<string, unknown> = {};
      for (const [name, env] of Object.entries(SCENARIOS)) fixture[name] = await capture(env);
      writeFileSync(FIXTURE, JSON.stringify(fixture, null, 2) + '\n');
    }
    const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    for (const [name, env] of Object.entries(SCENARIOS)) {
      for (const accounts of [undefined, '', '0', 'true', ' 1']) {
        // Account settings without the switch change nothing either.
        const current = await capture({ ...env, ZODIACS_ACCOUNTS_ENABLED: accounts, ZODIACS_ACCOUNTS_OAUTH_CLIENTS: '00000000-0000-4000-8000-000000000000',
          PUBLIC_SUPABASE_URL: 'https://synthetic.supabase.co', PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic' });
        const recorded = fixture[name];
        const expected = { ...recorded, capabilities: { ...recorded.capabilities, text: expectedCapabilityReply(recorded.capabilities.text) } };
        expect(current, `${name} with ZODIACS_ACCOUNTS_ENABLED=${JSON.stringify(accounts)}`).toEqual(expected);
      }
    }
  }, 60_000);
});

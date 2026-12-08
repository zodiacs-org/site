import { afterAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createAiNodeHandler } from './http';
import { CARD_FACTS, CHILD_HOROSCOPE, GOOD_DAYS_INSTRUCTION, OUTSIDE_ZODIACS, UNDER_13_INSTRUCTION, WHICH_TOOL } from './server';
import { MOMENT_ROUTING } from './features/moment-chart-contract';
import { loadPlaceTable } from './features/place-table';
import { FEATURES_HTML } from '../../integrations/generated/features.mjs';
import { HOROSCOPES_HTML } from '../../integrations/generated/horoscopes.mjs';
import { OCCASIONS_HTML } from '../../integrations/generated/occasions.mjs';
import { READINGS_HTML } from '../../integrations/generated/readings.mjs';
import { READINGS_SKY_EVENTS_HTML } from '../../integrations/generated/readings-sky-events.mjs';
import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';
import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * What the server says before any tool is called, and what each panel may do once opened (Wave 1, 0.7.3).
 * The instructions gain CARD_FACTS: what a Zodiacs card already shows, and the answer fields that each hold one line
 * (headline, skyAlert, nextStep, and a retrograde check's nextChange), as facts and never as orders (ZOD-58). Every
 * panel with a Copy control may write to the clipboard, declared on resources/read only, so resources/list, tools/list
 * and every panel's HTML keep their bytes.
 */
const servers: Server[] = [];
afterAll(async () => { await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });

const BASE = { ZODIACS_MCP_ENABLED: '1' };
const OCCASIONS = { ...BASE, ZODIACS_OCCASIONS_ENABLED: '1' };
const COVERAGE = { ...OCCASIONS, ZODIACS_COVERAGE_ENABLED: '1' };
// As production lists its 27 tools (src/ai-tools/release-073.test.ts).
const PRODUCTION = { ...COVERAGE, ZODIACS_YEAR_SCORE_ENABLED: '1', ZODIACS_SOLAR_RETURN_ENABLED: '1', ZODIACS_NUMEROLOGY_ENABLED: '1', ZODIACS_GOOD_DAYS_ENABLED: '1', ZODIACS_PERSONAL_TOOLS_ENABLED: '1' };
// Every switch that adds a sentence or a panel: good days, the moment chart's routing and the sky events readings panel.
const EVERYTHING = { ...PRODUCTION, ZODIACS_MOMENT_CHART_ENABLED: '1', ZODIACS_SKY_EVENTS_ENABLED: '1' };
const SCENARIOS = { released: BASE, occasions: OCCASIONS, coverage: COVERAGE, production: PRODUCTION, everything: EVERYTHING } as const;

async function serve(env: Record<string, string>) {
  const allowedHosts: string[] = [];
  const handle = createAiNodeHandler({
    env, allowedHosts, rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed', countUsage: async () => undefined,
    dependencies: { horoscopeWindow: async () => committedWindow as HoroscopeWindow, horoscopeMonths: async () => committedMonths, horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram, placeTable: async () => loadPlaceTable() },
  });
  const server = createServer((req, res) => { void handle(req, res); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  allowedHosts.push(host);
  return async (method: string, params: unknown = {}) => {
    const response = await fetch(`http://${host}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    const text = await response.text();
    return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text);
  };
}

const instructionsFor = async (env: Record<string, string>) => (await (await serve(env))('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'server-test', version: '1' } })).result.instructions as string;

// Built from code points so this file holds no dash and no curly quote itself.
const DASHES = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`, 'u');
const CURLY_QUOTES = new RegExp(`[${String.fromCharCode(0x2018, 0x2019, 0x201c, 0x201d)}]`, 'u');

/**
 * The listing policy the ChatGPT plugin gate holds every name, description and the instructions to
 * (POLICY_RULES in tests/chatgpt-plugin-gate.spec.ts), read from the gate itself so the two never drift apart.
 */
function gatePolicyRules(): { id: string; pattern: RegExp; allowedInRefusal: boolean }[] {
  const gate = readFileSync(new URL('../../tests/chatgpt-plugin-gate.spec.ts', import.meta.url), 'utf8');
  const block = gate.slice(gate.indexOf('const POLICY_RULES'), gate.indexOf('];', gate.indexOf('const POLICY_RULES')));
  return [...block.matchAll(/\{ id: '([^']+)', pattern: \/(.+)\/([a-z]*), allowedInRefusal: (true|false) \}/gu)]
    .map(([, id, source, flags, allowed]) => ({ id, pattern: new RegExp(source, flags), allowedInRefusal: allowed === 'true' }));
}
// What release-060.test.ts refuses in the instructions, and the orders it refuses in every tool description.
const RELEASE_060_INSTRUCTIONS = /plainly and confidently|Answer in plain words first|do not call its tools/u;
const ORDERS = /offer once|every morning|plainly and confidently|\blead with\b|give them the returned|share the (?:score|themes|forecast|reading|rating)|tell the person|do not frame|describe it as|never make one up|\buse it\b|\bpass (?:the|its)\b|\bsupply\b|never guess|\bask (?:the|them)\b/iu;

describe('the server instructions (Wave 1)', () => {
  it('reads the gate\'s whole listing policy', () => {
    const rules = gatePolicyRules();
    expect(rules.map((rule) => rule.id)).toEqual(['competitor named', 'comparison or superlative', 'pricing or upsell', 'purchase prompt', 'crypto', 'trading or investing', 'advertising', 'unverifiable claim', 'steering the model', 'endorsement']);
  });

  it('says what a card already shows and where the answer keeps each line, as facts with no order in them', () => {
    // What the panel shows, and the four fields that each carry one line.
    expect(CARD_FACTS).toContain('shows its answer as a Zodiacs card beside the reply, with the answer\'s first line, its scores or dates, the next step and the links');
    expect(CARD_FACTS).toContain('a line the card already shows reads twice when the reply repeats it');
    for (const field of ['headline', 'skyAlert', 'nextStep', 'nextChange']) expect(CARD_FACTS, field).toMatch(new RegExp(`\\b${field}\\b`, 'u'));
    expect(CARD_FACTS).toContain('skyAlert names the one major sky event of the next 48 hours');
    expect(CARD_FACTS).toContain('A planet\'s retrograde check also says when it next turns, in nextChange.');
    // Facts, never orders: no listing policy word at all, no order the descriptions refuse, no imperative opening.
    for (const rule of gatePolicyRules()) expect(CARD_FACTS, rule.id).not.toMatch(rule.pattern);
    expect(CARD_FACTS).not.toMatch(RELEASE_060_INSTRUCTIONS);
    expect(CARD_FACTS).not.toMatch(ORDERS);
    expect(CARD_FACTS).not.toMatch(/\b(?:do not|don't|never|always|must|should|please)\b/iu);
    expect(CARD_FACTS).not.toMatch(DASHES);
    expect(CARD_FACTS).not.toMatch(CURLY_QUOTES);
  });

  it('says it once in every switch set, after which tool takes what and before the good days and moment chart sentences', async () => {
    for (const [name, env] of Object.entries(SCENARIOS)) {
      const instructions = await instructionsFor(env);
      expect(instructions.split(CARD_FACTS).length - 1, name).toBe(1);
      expect(instructions.indexOf(CARD_FACTS), name).toBeGreaterThan(instructions.indexOf(OUTSIDE_ZODIACS));
      if (env !== BASE && env !== OCCASIONS) expect(instructions, name).toContain(`${WHICH_TOOL} ${CARD_FACTS}`);
      else expect(instructions, name).toContain(`${OUTSIDE_ZODIACS} ${CARD_FACTS}`);
      if (instructions.includes(GOOD_DAYS_INSTRUCTION)) expect(instructions, name).toContain(`${CARD_FACTS}${GOOD_DAYS_INSTRUCTION}`);
      if (instructions.includes(MOMENT_ROUTING)) expect(instructions.indexOf(MOMENT_ROUTING), name).toBeGreaterThan(instructions.indexOf(CARD_FACTS));
    }
  });

  it('keeps the under-13 sentence where it was: beside the named-child horoscope sentence and before the under-18 one', async () => {
    for (const [name, env] of Object.entries(SCENARIOS)) {
      const instructions = await instructionsFor(env);
      const under18 = instructions.indexOf('If a person or a birth date is under 18');
      expect(under18, name).toBeGreaterThan(0);
      expect(instructions.indexOf(CARD_FACTS), name).toBeGreaterThan(under18);
      if (env === BASE) { expect(instructions, name).not.toContain(UNDER_13_INSTRUCTION); continue; }
      expect(instructions, name).toContain(`${UNDER_13_INSTRUCTION} ${CHILD_HOROSCOPE}`);
      expect(instructions.indexOf(UNDER_13_INSTRUCTION), name).toBeLessThan(under18);
    }
  });

  it('holds no dash, no curly quote and no word the gate refuses outside a refusal, in any switch set', async () => {
    const strict = gatePolicyRules().filter((rule) => !rule.allowedInRefusal);
    expect(strict.map((rule) => rule.id)).toEqual(['competitor named', 'comparison or superlative', 'crypto', 'advertising', 'steering the model', 'endorsement']);
    for (const [name, env] of Object.entries(SCENARIOS)) {
      const instructions = await instructionsFor(env);
      expect(instructions, name).not.toMatch(DASHES);
      expect(instructions, name).not.toMatch(CURLY_QUOTES);
      expect(instructions, name).not.toMatch(RELEASE_060_INSTRUCTIONS);
      for (const rule of strict) expect(instructions, `${name}: ${rule.id}`).not.toMatch(rule.pattern);
    }
  });
});

describe('the panels\' clipboard permission (Wave 1)', () => {
  // Every panel whose Copy control writes to the clipboard, by the panel's own code.
  const COPY_PANELS = { 'chart-studio': STUDIO_HTML, features: FEATURES_HTML, horoscopes: HOROSCOPES_HTML, occasions: OCCASIONS_HTML, readings: READINGS_HTML, 'readings-sky-events': READINGS_SKY_EVENTS_HTML };

  it('lets every panel with a Copy control write to the clipboard, and omits it on sky-events, on every address served', async () => {
    for (const [name, html] of Object.entries(COPY_PANELS)) expect(html, name).toContain('navigator.clipboard');
    expect(WIDGET_HTML, 'sky-events').not.toContain('navigator.clipboard');
    const rpc = await serve(EVERYTHING);
    const resources = (await rpc('resources/list')).result.resources as { uri: string; name: string; _meta?: { ui?: Record<string, unknown> } }[];
    const panel = (resource: { name: string }) => resource.name.replace(/-legacy(?:-\d+)?$/u, '');
    const declared = new Set<string>();
    for (const resource of resources) {
      const read = (await rpc('resources/read', { uri: resource.uri })).result.contents[0];
      const permissions = read._meta?.ui?.permissions;
      if (panel(resource) === 'sky-events') {
        expect(permissions, resource.uri).toBeUndefined();
        continue;
      }
      expect(permissions, resource.uri).toEqual({ clipboardWrite: {} });
      // The read keeps its other metadata, in the order panelMeta writes it.
      expect(Object.keys(read._meta.ui), resource.uri).toEqual(['csp', 'prefersBorder', 'permissions']);
      declared.add(panel(resource));
      // resources/list keeps its bytes: only the feature cards listed the permission before Wave 1, and still do.
      expect(resource._meta?.ui?.permissions, resource.uri).toEqual(panel(resource) === 'features' ? { clipboardWrite: {} } : undefined);
    }
    expect([...declared].sort()).toEqual(Object.keys(COPY_PANELS).sort());
  });
});

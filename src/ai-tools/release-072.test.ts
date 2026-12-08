import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { AI_VERSION, FEATURES_URI, HOROSCOPE_URI, LEGACY_FEATURES_URIS, LEGACY_HOROSCOPE_URIS, LEGACY_OCCASIONS_URIS, LEGACY_READINGS_SKY_EVENTS_URIS, LEGACY_READINGS_URIS, LEGACY_STUDIO_URIS, LEGACY_WIDGET_URIS, OCCASIONS_URI, READINGS_SKY_EVENTS_URI, READINGS_URI, STUDIO_URI, WIDGET_URI } from './contracts';
import { EMPTY_CALL_TOOLS } from './server';
import { executeAiTool } from './tools';
import { starterPrompts } from './answer-delight';
import { skyAlert, skyAlertEvents } from './sky-alerts';
import { localWhen } from './horoscope/reading';
import { signDegree } from './card-kit/words';
import { DEDICATED_FIELDS_072, PUBLISHED_TOOLS_071, PUBLISHED_TOOLS_072, ZOD_441_SENTENCES, as072, descriptionWithoutZod441 } from './published-tools';
import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';
import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';
import { HOROSCOPES_HTML } from '../../integrations/generated/horoscopes.mjs';
import { loadPlaceTable } from './features/place-table';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * Zodiacs 0.7.2 (ZOD-441): the starter prompts in the listing and as MCP prompts, launchers only where an empty call
 * answers, one optional field each for an answer's headline, sky alert and next step, a sky event at the same minute in
 * every tool, and the panels that show them (horoscopes-v9, sky-events-v7, chart-studio-v8, occasions-v12, readings-v11
 * and v12, features-v4). Dias approved these changes on 5 December 2026, and the listing's words and starter prompts from
 * ZOD-449 on 7 December 2026; uploading and submitting the release wait for his yes. 0.7.3 (./release-073.test.ts) keeps
 * all of it: the version moves on, the features panel moves to features-v5 for the sky fact check's card, and the 0.7.2
 * definitions are PUBLISHED_TOOLS_072, one step before the current ones.
 */
const OWNER_PROMPTS = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?'];
const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;
const placeTable = async () => loadPlaceTable();

let server: Server;
let endpoint: string;
beforeAll(async () => {
  const allowedHosts: string[] = [];
  // As production lists the 27 tools: every switch the live connector has on.
  const handle = createAiNodeHandler({
    de440: true,
    env: { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1', ZODIACS_YEAR_SCORE_ENABLED: '1', ZODIACS_SOLAR_RETURN_ENABLED: '1', ZODIACS_NUMEROLOGY_ENABLED: '1', ZODIACS_GOOD_DAYS_ENABLED: '1', ZODIACS_PERSONAL_TOOLS_ENABLED: '1' },
    allowedHosts, rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed', countUsage: async () => undefined,
    dependencies: { horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program, placeTable },
  });
  server = createServer((req, res) => { void handle(req, res); });
  server.keepAliveTimeout = 10 * 60_000;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  allowedHosts.push(host);
  endpoint = `http://${host}/mcp`;
});
afterAll(async () => { await new Promise<void>((resolve) => server.close(() => resolve())); });

async function rpc(method: string, params: unknown) {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const text = await response.text();
  return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text);
}

describe('Zodiacs 0.7.2', () => {
  it('offers the three owner prompts in the listing and as MCP prompts, with no arguments and no list changes', async () => {
    expect(AI_VERSION).toBe('0.7.4');
    const listing = JSON.parse(readFileSync(new URL('../../plugins/zodiacs-sky/plugin.json', import.meta.url), 'utf8'));
    expect(listing.version).toBe('0.7.4');
    expect(listing.extensions['com.openai'].interface.defaultPrompt).toEqual(OWNER_PROMPTS);
    expect(starterPrompts({ horoscope: true, birthTools: true })).toEqual(OWNER_PROMPTS);
    for (const prompt of OWNER_PROMPTS) {
      expect(prompt.length).toBeLessThanOrEqual(128);
      expect(prompt).not.toMatch(/[\u2013\u2014]/u);
    }
    const init = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-072', version: '1' } })).result;
    expect(init.capabilities.prompts).toEqual({ listChanged: false });
    const prompts = (await rpc('prompts/list', {})).result.prompts as { name: string; title: string; description: string; arguments?: unknown }[];
    expect(prompts.map((prompt) => prompt.name)).toEqual(['mercury-retrograde', 'famous-sign-twins', 'compare-two-charts']);
    for (const [index, prompt] of prompts.entries()) {
      expect(prompt.arguments).toBeUndefined();
      expect(`${prompt.title} ${prompt.description}`).not.toMatch(/[\u2013\u2014]|\b(?:get|find|check|open|explain|search)_[a-z_]+\b/u);
      const got = (await rpc('prompts/get', { name: prompt.name })).result;
      expect(got.messages).toEqual([{ role: 'user', content: { type: 'text', text: OWNER_PROMPTS[index] } }]);
    }
    expect((await rpc('prompts/get', { name: 'no-such-prompt' })).error).toMatchObject({ code: -32602 });
  });

  it('advertises a launcher only on tools that answer an empty call, with get_horoscope the one global launcher', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; _meta?: Record<string, any> }[];
    expect(tools).toHaveLength(27);
    const launchers = tools.filter((tool) => tool._meta?.['openai/ui']).map((tool) => tool.name);
    expect(launchers).toEqual(['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_sky_calendar', 'get_chinese_zodiac']);
    expect(new Set(launchers)).toEqual(new Set(EMPTY_CALL_TOOLS));
    expect(tools.filter((tool) => tool._meta?.['openai/ui']?.entrypoints?.some((entry: { type: string }) => entry.type === 'global')).map((tool) => tool.name)).toEqual(['get_horoscope']);
    for (const tool of tools) {
      const result = (await rpc('tools/call', { name: tool.name, arguments: {} })).result;
      if (launchers.includes(tool.name)) expect(result.isError, `${tool.name} answers {}`).toBe(false);
      else if (tool._meta?.ui) expect(result.isError, `${tool.name} needs details, so it has no launcher`).toBe(true);
    }
  }, 120_000);

  it('changes the thirteen published definitions only where 0.7.2 records it', async () => {
    const changed = PUBLISHED_TOOLS_071.flatMap((tool) => as072(tool).changed);
    expect([...changed].sort()).toEqual([
      'get_life_milestones.description',
      ...['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_occasion_sky', 'get_life_milestones', 'get_compatibility', 'find_chart_twins', 'get_famous_chart', 'get_birthday', 'get_sky_calendar']
        .flatMap((name) => [`${name}._meta.ui.resourceUri`, `${name}._meta.openai/outputTemplate`]),
      ...['get_occasion_sky', 'get_life_milestones', 'get_compatibility', 'find_chart_twins', 'get_famous_chart', 'get_birthday'].map((name) => `${name}._meta.openai/ui`),
      'get_horoscope.outputSchema.anyOf[0].properties.data.properties.skyAlert',
      'get_horoscope.outputSchema.anyOf[0].properties.data.properties.nextStep',
      'get_compatibility.outputSchema.anyOf[0].properties.data.anyOf[0].properties.headline',
      'get_compatibility.outputSchema.anyOf[0].properties.data.anyOf[0].properties.nextStep',
      'get_famous_chart.outputSchema.anyOf[0].properties.data.oneOf[0].properties.nextStep',
    ].sort());
    expect(Object.keys(DEDICATED_FIELDS_072)).toEqual(['get_horoscope', 'get_compatibility', 'get_famous_chart']);
    // The milestones description changes three words, and back again gives 0.7.1's.
    const [[was, now]] = ZOD_441_SENTENCES.get_life_milestones;
    expect(was.replace('early forties', 'around midlife')).toBe(now);
    const milestones = PUBLISHED_TOOLS_072.find((tool) => tool.name === 'get_life_milestones')!;
    expect(descriptionWithoutZod441('get_life_milestones', String(milestones.description))).toBe(PUBLISHED_TOOLS_071.find((tool) => tool.name === 'get_life_milestones')!.description);
    // Every new field is an optional string: no answer valid before is invalid now.
    const holders = (node: unknown, field: string, into: Record<string, unknown>[] = []): Record<string, unknown>[] => {
      if (Array.isArray(node)) { for (const item of node) holders(item, field, into); return into; }
      if (!node || typeof node !== 'object') return into;
      const record = node as Record<string, unknown>;
      const properties = record.properties as Record<string, unknown> | undefined;
      if (properties && JSON.stringify(properties[field]) === '{"type":"string"}') into.push(record);
      for (const value of Object.values(record)) holders(value, field, into);
      return into;
    };
    for (const tool of PUBLISHED_TOOLS_072.filter((entry) => DEDICATED_FIELDS_072[String(entry.name)])) {
      for (const field of DEDICATED_FIELDS_072[String(tool.name)].add) {
        const found = holders(tool.outputSchema, field).filter((record) => DEDICATED_FIELDS_072[String(tool.name)].has.every((key) => key in (record.properties as object)));
        expect(found, `${tool.name}.${field}`).toHaveLength(1);
        expect((found[0].required as string[] | undefined) ?? [], `${tool.name}.${field}`).not.toContain(field);
      }
    }
    // 0.7.3 lists these with one more step, as073 (src/ai-tools/release-060.test.ts compares the current ones byte for byte).
  });

  it('shows a sky event at the same minute in every tool: the new Moon and total solar eclipse of 12 August 2026', async () => {
    const now = new Date('2026-08-11T20:00:00Z');
    const on = { occasions: true, coverage: true, skyEvents: true, now: () => now };
    const listed = await executeAiTool('get_upcoming_events', { from: '2026-08-11T00:00:00Z', to: '2026-08-14T00:00:00Z', zone: 'Asia/Bangkok' }, on);
    if (!listed.ok || listed.tool !== 'get_upcoming_events') throw new Error(JSON.stringify(listed));
    const newMoon = listed.data.events.find((event) => event.kind === 'lunation' && event.type === 'new')!;
    const solved = (listed.data.calculation.result as { events: { kind: string; type?: string; at: string }[] }).events.find((event) => event.kind === 'lunation' && event.type === 'new')!;
    // Solved at 17:36:44 UTC on DE440: every tool shows 17:37 (00:37 in Bangkok), never 17:36.
    expect(solved.at.slice(11, 16)).toBe('17:36');
    expect(Number(solved.at.slice(17, 19))).toBeGreaterThanOrEqual(30);
    expect(newMoon.at).toBe('2026-08-12T17:37:00Z');
    expect(newMoon.localAt).toBe('2026-08-13T00:37:00+07:00');
    const searched = await executeAiTool('search_sky_events', { from: '2026-08-12', to: '2026-08-13', kinds: ['new-moon', 'solar-eclipse'], zone: 'Asia/Bangkok' }, on);
    if (!searched.ok || searched.tool !== 'search_sky_events') throw new Error(JSON.stringify(searched));
    const moon = searched.data.events.find((event) => event.kind === 'new-moon')!;
    const eclipse = searched.data.events.find((event) => event.kind === 'solar-eclipse')!;
    expect(moon.at).toEqual({ utc: '2026-08-12T17:37:00Z', local: 'Thu 13 Aug 2026, 00:37' });
    // The eclipse peaks at 17:45:53 UTC: 17:46 in the search and in the 48-hour alert alike.
    expect(eclipse.at).toEqual({ utc: '2026-08-12T17:46:00Z', local: 'Thu 13 Aug 2026, 00:46' });
    expect(skyAlert({ from: now, now, zone: 'Asia/Bangkok', live: true })!.sentence).toBe('Coming up in the sky: a total solar eclipse in Leo peaks in about 22 hours, tomorrow at 00:46 Bangkok time (17:46 UTC on 12 August).');
    const [, alertMoon] = skyAlertEvents(now, now);
    expect(alertMoon.kind).toBe('new-moon');
    // A horoscope's sky fact for the same instant reads the same minute on the reader's clock.
    expect(localWhen(alertMoon.at, 'Asia/Bangkok')).toBe('Thu 13 Aug, 12:37 am');
    expect(localWhen(alertMoon.at, 'UTC')).toBe('Wed 12 Aug, 5:37 pm');
  });

  it('shows the new Moon of 9 December 2026 at 00:52 UTC in the event list, the alert and the sky calendar\'s next event', async () => {
    const now = new Date('2026-12-08T10:00:00Z');
    const on = { occasions: true, coverage: true, now: () => now };
    const listed = await executeAiTool('get_upcoming_events', { from: '2026-12-08T00:00:00Z', to: '2026-12-10T00:00:00Z' }, on);
    if (!listed.ok || listed.tool !== 'get_upcoming_events') throw new Error(JSON.stringify(listed));
    expect(listed.data.events.find((event) => event.kind === 'lunation')!.at).toBe('2026-12-09T00:52:00Z');
    expect(skyAlert({ from: now, now, zone: 'UTC', live: true })!.sentence).toBe('Coming up in the sky: the new Moon in Sagittarius arrives in about 15 hours, tomorrow at 00:52 UTC.');
    // The calendar feed's own instant is 00:51:51: its next-event line rounds it as the others do.
    const calendar = await executeAiTool('get_sky_calendar', {}, on);
    if (!calendar.ok || calendar.tool !== 'get_sky_calendar') throw new Error(JSON.stringify(calendar));
    expect(calendar.data.note.endsWith('Next up: the new moon on 9 December 2026 at 00:52 UTC.')).toBe(true);
  });

  it('keeps the Moon\'s sign and the hours to go when an answer already mentions that Moon', () => {
    const now = new Date('2026-12-08T10:00:00Z');
    const alert = skyAlert({ from: now, now, zone: 'Asia/Bangkok', live: true })!;
    expect(alert.timing).toBe('The new Moon in Sagittarius this reading mentions arrives in about 15 hours, tomorrow at 07:52 Bangkok time (00:52 UTC).');
    expect(skyAlert({ from: now, now, zone: 'Asia/Bangkok', live: true, sign: 'sagittarius' })!.timing).toBe('The new Moon in your sign arrives in about 15 hours, tomorrow at 07:52 Bangkok time (00:52 UTC).');
  });

  it('never shows a degree within a sign as 30', () => {
    expect(signDegree(29.95)).toBe('29.9');
    expect(signDegree(29.99)).toBe('29.9');
    expect(signDegree(29.94)).toBe('29.9');
    expect(signDegree(12.36)).toBe('12.4');
    expect(signDegree(0)).toBe('0.0');
    expect(signDegree(29.996, 2)).toBe('29.99');
    expect(signDegree(29.994, 2)).toBe('29.99');
    expect(signDegree(5.555, 2)).toBe('5.56');
  });

  it('serves each panel at its new address, and every earlier address still', async () => {
    // 0.7.3 moved only the features panel on, to features-v5, and 0.7.4 moves every panel but sky-events on (./release-074.test.ts):
    // the 0.7.2 addresses are each still served, now first among the earlier ones.
    expect([WIDGET_URI, LEGACY_HOROSCOPE_URIS[0], LEGACY_STUDIO_URIS[0], LEGACY_OCCASIONS_URIS[0], LEGACY_READINGS_URIS[0], LEGACY_READINGS_SKY_EVENTS_URIS[0], LEGACY_FEATURES_URIS[1]]).toEqual([
      'ui://zodiacs/sky-events-v7.html', 'ui://zodiacs/horoscopes-v9.html', 'ui://zodiacs/chart-studio-v8.html', 'ui://zodiacs/occasions-v12.html',
      'ui://zodiacs/readings-v11.html', 'ui://zodiacs/readings-v12.html', 'ui://zodiacs/features-v4.html',
    ]);
    expect(LEGACY_WIDGET_URIS[0]).toBe('ui://zodiacs/sky-events-v6.html');
    expect(LEGACY_HOROSCOPE_URIS[1]).toBe('ui://zodiacs/horoscopes-v8.html');
    expect(LEGACY_STUDIO_URIS[1]).toBe('ui://zodiacs/chart-studio-v7.html');
    expect(LEGACY_OCCASIONS_URIS[1]).toBe('ui://zodiacs/occasions-v11.html');
    expect(LEGACY_READINGS_URIS[1]).toBe('ui://zodiacs/readings-v9.html');
    expect(LEGACY_READINGS_SKY_EVENTS_URIS[1]).toBe('ui://zodiacs/readings-v10.html');
    expect(LEGACY_FEATURES_URIS[2]).toBe('ui://zodiacs/features-v3.html');
    const resources = new Set(((await rpc('resources/list', {})).result.resources as { uri: string }[]).map((resource) => resource.uri));
    for (const uri of [WIDGET_URI, ...LEGACY_WIDGET_URIS, HOROSCOPE_URI, ...LEGACY_HOROSCOPE_URIS, STUDIO_URI, ...LEGACY_STUDIO_URIS, OCCASIONS_URI, ...LEGACY_OCCASIONS_URIS, READINGS_URI, ...LEGACY_READINGS_URIS, FEATURES_URI, ...LEGACY_FEATURES_URIS]) {
      expect(resources.has(uri), uri).toBe(true);
    }
  });

  it('ships horoscopes-v9 with one-tap questions, sky-events-v7 without a second load, and chart-studio-v8 with the polar note', () => {
    for (const text of ['Try asking', ...OWNER_PROMPTS, "How do my Sun sign and my friend's get along as friends?", 'sendFollowUpMessage', 'ui/message', 'try-chip', 'sky-alert']) expect(HOROSCOPES_HTML, text).toContain(text);
    expect(HOROSCOPES_HTML).toMatch(/\.try-chip\{min-width:44px;min-height:44px/u);
    for (const text of ['hostDriven', 'toolInfo', 'ui/notifications/tool-input-partial', 'exploreLinks']) expect(WIDGET_HTML, text).toContain(text);
    expect(WIDGET_HTML).not.toContain('hostInputPending');
    expect(STUDIO_HTML).toContain('Placidus houses cannot be drawn this close to the pole, so this chart keeps whole-sign houses, which work at any latitude, and there is no second house system to compare it with.');
  });
});

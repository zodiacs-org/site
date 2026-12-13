import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { existsSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { ALL_AI_TOOL_NAMES, COVERAGE_TOOL_NAMES, EVERY_AI_TOOL_NAME, READINGS_URI, TOOL_DESCRIPTIONS, TOOL_TITLES, WITHDRAWN_OCCASION_REFUSAL } from './contracts';
import { executeAiTool } from './tools';
import { descriptionWithoutZod075, as065, asContinuousUtc, asInventedExamples, asPanelV7, asPlainDescription, asZod64, descriptionWithoutZod074, descriptionWithoutZod441, descriptionWithoutZod64, INVENTED_EXAMPLES, LIVE_TOOLS, PLAIN_DESCRIPTIONS, PUBLISHED_TOOLS, PUBLISHED_TOOLS_068, withoutZod64, ZOD_64_SENTENCES, CONTINUOUS_UTC_TIME_SCALE, CONTINUOUS_UTC_TOOLS } from './published-tools';
import { EXPLAIN_TOPICS } from './features/explain';
import { CHINESE_ZODIAC_ANIMALS } from '../data/chinese-zodiac';
import { SIGNS } from '../lib/signs';
import { HOROSCOPE_SIGNS } from './horoscope/reading';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * 0.6.0 adds five tools and changes nothing about the thirteen the directories reviewed. The live tools/list,
 * fetched from https://zodiacs.org/mcp on 1 November 2026, is kept in
 * docs/platform/zodiacs-ai/evidence/0.6.0/; every one of its thirteen entries must come back byte for byte.
 * 0.6.1 changes the reported version and gives the five coverage tools the inline readings panel; the thirteen
 * entries, their _meta included, still come back byte for byte. 0.6.2 changes only the reported version and the
 * listing text in the package, and 0.6.3 only the reported version and the listing's category. 0.6.4 changes the
 * reported version and the one privacy sentence on what links carry, which no tool definition holds. 0.6.5 changes
 * the reported version and takes a baby's arrival and a coming of age out of get_occasion_sky, after OpenAI's review
 * found that the baby occasion, with names, a place and coordinates, could collect details about a child under 13.
 * That touches four places, all in get_occasion_sky: its description, its occasion field's description and the
 * occasion enum in its input and output schemas. Every other byte of the thirteen comes back as published.
 * 0.6.6 changes only the reported version and the plugin's picture.
 * 0.6.7 (ZOD-58) changes the reported version and rewrites the description of all thirteen as
 * plain descriptions: what the tool does, when to use it, what it returns and its limits, with no
 * sentence that tells the assistant how to behave, offers a schedule or promotes anything. Only those thirteen
 * description fields change (src/ai-tools/published-tools.ts pins each in full); every name, title, schema,
 * annotation and _meta comes back as published except get_horoscope's panel address (horoscopes-v7, which keeps a
 * panel for a birth date under 18 softened after a sign switch), and the thirteen keep their names and input schemas byte for byte.
 * ZOD-64, still 0.6.7, approved by Dias on 2026-11-17, changes the Neptune time quoted in get_upcoming_events'
 * description from 14:31:41 to 14:32 UTC, as the event list now shows it (check_sky_fact still gives 14:31:41 and
 * keeps its sentence). That description is the only published change: nothing else in the thirteen moves.
 * 0.6.8 changes only the reported version: it ships the invented examples of Developer 0.3.51 (INVENTED_EXAMPLES in
 * src/ai-tools/published-tools.ts, approved by Dias on 17 November 2026) for the directory resubmission.
 * For 0.6.9, Dias approved new panel addresses and year-range wording in five input schemas on 20 November 2026.
 * 0.7.0 changes the reported version and gives the answer cards new pictures and translated page links, so the
 * occasions panel moves to occasions-v10 (the two places in the _meta of each published tool that opens it), the
 * readings panel to readings-v7 and the feature cards to features-v2. Nothing else in the thirteen moves.
 * After 0.7.0, still 0.7.0, the cards take the site's current list of translated pages from each answer's _meta, so the
 * occasions panel moves to occasions-v11, the readings panel to readings-v9 and the feature cards to features-v3, in the
 * same two places. Nothing else in the thirteen moves. It waits for Dias's yes.
 */
const root = new URL('../../', import.meta.url);
const PUBLISHED = PUBLISHED_TOOLS;
const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;

let server: Server;
let endpoint: string;
beforeAll(async () => {
  const allowedHosts: string[] = [];
  // As production will run it (api/_ai/handler.ts): all three switches on, the three horoscope sources supplied.
  const handle = createAiNodeHandler({ env: { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1' }, allowedHosts, rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed',
    countUsage: async () => undefined, dependencies: { horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program } });
  server = createServer((req, res) => { void handle(req, res); });
  // Long tests in between leave the client's pooled socket idle; keep it open so it is never reset mid-suite.
  server.keepAliveTimeout = 10 * 60_000;
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  allowedHosts.push(host);
  endpoint = `http://${host}/mcp`;
});
afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); });

async function rpc(method: string, params: unknown) {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const text = await response.text();
  return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find(line => line.startsWith('data: '))!.slice(6) : text);
}

describe('0.6.0 keeps the thirteen published tools as they are', () => {
  it('lists the thirteen live definitions byte for byte, then the five new tools', async () => {
    const live = PUBLISHED as { name: string }[];
    const tools = (await rpc('tools/list', {})).result.tools as Record<string, unknown>[];
    expect(live.map(tool => tool.name)).toEqual([...ALL_AI_TOOL_NAMES]);
    expect(tools.map(tool => tool.name)).toEqual([...EVERY_AI_TOOL_NAME]);
    for (const [index, published] of live.entries()) {
      // Whole entries, and each field on its own so a failure names it.
      for (const field of ['name', 'title', 'description', 'inputSchema', 'outputSchema', 'annotations', '_meta', 'icons']) {
        expect(JSON.stringify(tools[index][field]), `${published.name}.${field}`).toBe(JSON.stringify((published as Record<string, unknown>)[field]));
      }
      expect(JSON.stringify(tools[index])).toBe(JSON.stringify(published));
    }
    expect(JSON.stringify(tools.slice(0, live.length))).toBe(JSON.stringify(live));
  });

  it('keeps the thirteen published names, descriptions and input schemas byte for byte', async () => {
    const live = PUBLISHED as { name: string; description: string; inputSchema: unknown }[];
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; description: string; inputSchema: unknown }[];
    expect(live).toHaveLength(13);
    for (const [index, published] of live.entries()) {
      expect(tools[index].name, published.name).toBe(published.name);
      expect(tools[index].description, published.name).toBe(published.description);
      expect(JSON.stringify(tools[index].inputSchema), published.name).toBe(JSON.stringify(published.inputSchema));
    }
  });

  it('changes only get_occasion_sky, in exactly four places, to take out a baby\'s arrival and a coming of age', () => {
    const changes = LIVE_TOOLS.flatMap(tool => as065(tool).changed);
    expect([...changes].sort()).toEqual([
      'get_occasion_sky.description',
      'get_occasion_sky.inputSchema.properties.occasion.description',
      'get_occasion_sky.inputSchema.properties.occasion.enum',
      'get_occasion_sky.outputSchema.anyOf[0].properties.data.properties.occasion.enum',
    ].sort());
    expect(JSON.stringify(PUBLISHED)).not.toMatch(/baby|coming-of-age/u);
  });

  it('moves only get_horoscope\'s panel address, to horoscopes-v7 (ZOD-58)', () => {
    const changes = LIVE_TOOLS.flatMap(tool => asPanelV7(asPlainDescription(as065(tool).tool).tool).changed);
    expect(changes).toEqual(['get_horoscope._meta.ui.resourceUri', 'get_horoscope._meta.openai/outputTemplate']);
  });

  it('changes only the eighteen schema field descriptions that held the owner\'s own details, to invented examples (0.3.51)', async () => {
    const before = LIVE_TOOLS.map(tool => asZod64(asPanelV7(asPlainDescription(as065(tool).tool).tool).tool).tool);
    const changes = before.flatMap(tool => asInventedExamples(tool).changed);
    expect([...changes].sort()).toEqual(Object.keys(INVENTED_EXAMPLES).sort());
    expect(changes.every(path => /\.inputSchema\.properties\.(?:[a-z]+\.properties\.)?[A-Za-z]+\.description$/u.test(path))).toBe(true);
    // Every other byte, the tool descriptions included, is the ZOD-58 entry: put the eighteen back and nothing differs.
    const at = (node: unknown, keys: string[]) => keys.reduce<unknown>((item, key) => (item as Record<string, unknown>)[key], node);
    for (const tool of before) {
      const { tool: after, changed } = asInventedExamples(tool);
      const restored = JSON.parse(JSON.stringify(after)) as Record<string, unknown>;
      for (const path of changed) {
        const keys = path.split('.').slice(1);
        (at(restored, keys.slice(0, -1)) as Record<string, unknown>)[keys.at(-1)!] = at(tool, keys);
      }
      expect(JSON.stringify(restored), String(tool.name)).toBe(JSON.stringify(tool));
    }
    const listed = (await rpc('tools/list', {})).result.tools as Record<string, unknown>[];
    for (const path of Object.keys(INVENTED_EXAMPLES)) {
      const [name, ...keys] = path.split('.');
      expect(at(listed.find(tool => tool.name === name), keys), path).toBe(INVENTED_EXAMPLES[path].replace('1800\u20132199', '1800 to 2199'));
    }
  });

  it('changes only the description of the thirteen published tools, to describe each tool instead of directing the assistant (ZOD-58)', async () => {
    const changes = LIVE_TOOLS.flatMap(tool => asPlainDescription(as065(tool).tool).changed);
    expect([...changes].sort()).toEqual([
      'check_sky_fact.description',
      'find_chart_twins.description',
      'get_birthday.description',
      'get_capabilities.description',
      'get_compatibility.description',
      'get_famous_chart.description',
      'get_horoscope.description',
      'get_life_milestones.description',
      'get_occasion_sky.description',
      'get_sky.description',
      'get_sky_calendar.description',
      'get_upcoming_events.description',
      'open_chart_studio.description',
    ].sort());
    expect(Object.keys(PLAIN_DESCRIPTIONS).sort()).toEqual(changes.map(path => path.split('.')[0]).sort());
    // Everything but the description is the 0.6.5 entry, byte for byte.
    for (const tool of LIVE_TOOLS) {
      const before = as065(tool).tool;
      const after = asPlainDescription(before).tool;
      expect(JSON.stringify({ ...after, description: before.description }), String(tool.name)).toBe(JSON.stringify(before));
    }
    // The server lists exactly the pinned text, with ZOD-64's minute time, 0.7.2's milestones wording and 0.7.4's three
    // added passages, and the source of truth it lists from holds the same.
    const listed = (await rpc('tools/list', {})).result.tools as { name: string; description: string }[];
    const pinned = (name: string, text: string) => {
      const prior = descriptionWithoutZod075(name, text);
      return descriptionWithoutZod441(name, descriptionWithoutZod64(name, descriptionWithoutZod074(name, prior)));
    };
    for (const [name, description] of Object.entries(PLAIN_DESCRIPTIONS)) {
      expect(pinned(name, listed.find(tool => tool.name === name)!.description), name).toBe(description);
      expect(pinned(name, TOOL_DESCRIPTIONS[name as keyof typeof TOOL_DESCRIPTIONS]), name).toBe(description);
    }
  });

  it('changes only the quoted Neptune time in get_upcoming_events\' description (ZOD-64)', async () => {
    // With the invented schema examples in place, which the test above accounts for.
    const before = LIVE_TOOLS.map(tool => asInventedExamples(asPanelV7(asPlainDescription(as065(tool).tool).tool).tool).tool);
    // The only published path that moves is get_upcoming_events' description.
    expect(before.flatMap(tool => asZod64(tool).changed)).toEqual(['get_upcoming_events.description']);
    expect(Object.keys(ZOD_64_SENTENCES)).toEqual(['get_upcoming_events']);
    for (const [index, tool] of PUBLISHED_TOOLS_068.entries()) {
      const name = String(tool.name);
      if (name === 'get_upcoming_events') expect(JSON.stringify({ ...tool, description: before[index].description }), name).toBe(JSON.stringify(before[index]));
      else expect(JSON.stringify(tool), name).toBe(JSON.stringify(before[index]));
      expect(JSON.stringify(withoutZod64(tool)), name).toBe(JSON.stringify(before[index]));
    }
    // The description changes only 14:31:41 to 14:32, once; check_sky_fact, which still gives 14:31:41, keeps it.
    const [[was, now]] = ZOD_64_SENTENCES.get_upcoming_events;
    expect(now).toBe(was.replace('14:31:41 UTC', '14:32 UTC'));
    const events = PUBLISHED_TOOLS.find(tool => tool.name === 'get_upcoming_events')!.description as string;
    // 0.7.4 adds one sentence after "what is coming up in the sky" (as074), which descriptionWithoutZod074 takes back out.
    expect(descriptionWithoutZod074('get_upcoming_events', events)).toBe((before.find(tool => tool.name === 'get_upcoming_events')!.description as string).replace(was, now));
    expect(events).toContain('it gives 14:32 UTC, where Horizons gives 17:35 UTC.');
    expect(events).not.toContain('14:31:41');
    expect(PUBLISHED_TOOLS.find(tool => tool.name === 'check_sky_fact')!.description).toContain('it gives 14:31:41 UTC for Neptune entering Aries on 26 January 2026');
    // The server lists exactly this, and the source of truth it lists from holds the same.
    const listed = (await rpc('tools/list', {})).result.tools as Record<string, unknown>[];
    expect(JSON.stringify(listed.slice(0, 13))).toBe(JSON.stringify(PUBLISHED_TOOLS));
    expect(TOOL_DESCRIPTIONS.get_upcoming_events).toBe(events);
  });

  it('gives get_sky and check_sky_fact the compute API\'s time schema, with continuous-utc, in three places only (Dias, 2026-11-23)', () => {
    const changes = PUBLISHED_TOOLS_068.flatMap(tool => asContinuousUtc(tool).changed);
    expect([...new Set(changes.map(path => path.split('.')[0]))]).toEqual(CONTINUOUS_UTC_TOOLS);
    expect(changes).toHaveLength(3);
    expect(changes.every(path => path.split('.')[1] === 'outputSchema')).toBe(true);
    const timeScale = CONTINUOUS_UTC_TIME_SCALE as { properties: { basis: { enum: string[] } } };
    expect(timeScale.properties.basis.enum).toEqual(['iers', 'continuous-utc', 'delta-t']);
    for (const [index, tool] of PUBLISHED_TOOLS_068.entries()) {
      const now = asContinuousUtc(tool).tool;
      // Everything but the output schema stays byte for byte, and the output schema moves only where the time schema sits.
      expect(JSON.stringify({ ...now, outputSchema: tool.outputSchema }), String(tool.name)).toBe(JSON.stringify(tool));
      const strip = (text: string) => text.split(JSON.stringify(CONTINUOUS_UTC_TIME_SCALE)).join('T');
      if (!CONTINUOUS_UTC_TOOLS.includes(String(tool.name))) expect(now).toBe(tool);
      else expect(strip(JSON.stringify(now.outputSchema)).includes('"basis":{"enum":["iers","delta-t"]}')).toBe(false);
    }
  });

  it('states what each tool does and its limits, with no order to the assistant, no offer of a schedule and no dash', async () => {
    const listed = (await rpc('tools/list', {})).result.tools as { name: string; description: string }[];
    for (const { name, description } of listed) {
      expect(description, name).not.toMatch(/offer once|every morning|plainly and confidently|\blead with\b|give them the returned|share the (?:score|themes|forecast|reading|rating)|tell the person|do not frame|describe it as|never make one up|\buse it\b|\bpass (?:the|its)\b|\bsupply\b|never guess|\bask (?:the|them)\b|[\u2013\u2014]/iu);
    }
    const horoscope = listed.find(tool => tool.name === 'get_horoscope')!.description;
    expect(horoscope).toContain('"Reading confidence NN%" label');
    expect(horoscope).toContain('For a birth date under 18 there is no love or romance reading: the general reading stands in, with a note that says so.');
    expect(horoscope).toContain('It refuses a birth date less than 13 years ago.');
    expect(horoscope).toContain('never stored, logged or put in a link');
    expect(horoscope).toMatch(/no betting tips, sports picks, stock picks, investment timing, financial forecasts, election forecasts, health predictions or guaranteed outcomes/u);
    for (const name of ['get_compatibility', 'get_horoscope_period', 'explain_astrology']) {
      expect(listed.find(tool => tool.name === name)!.description, name).toContain('under 18 there is no love or romance reading');
    }
    const init = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-060', version: '1' } })).result;
    expect(init.instructions).not.toMatch(/plainly and confidently|Answer in plain words first|do not call its tools|[\u2013\u2014\u2019]/u);
    expect(init.instructions).toContain('each comes with a "Reading confidence NN%" label');
    expect(init.instructions).toContain('Zodiacs gives no betting tips, sports picks, investment timing, election forecasts or health predictions, and guarantees no outcome.');
  });

  it('answers a withdrawn occasion with its fixed sentence, echoing none of the request', async () => {
    for (const occasion of ['baby', 'coming-of-age', 'Baby', 'coming of age', 'newborn', 'Quinceañera']) {
      const answer = (await rpc('tools/call', { name: 'get_occasion_sky', arguments: { occasion, date: '2026-05-03', names: 'Mia', place: 'London', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 } })).result;
      expect(answer.isError, occasion).toBe(true);
      expect(answer.structuredContent.error, occasion).toMatchObject({ code: 'invalid-arguments', message: WITHDRAWN_OCCASION_REFUSAL });
      expect(JSON.stringify(answer), occasion).not.toMatch(/Mia|London|2026-05-03|51\.5/u);
    }
    // Any other occasion it does not take still gets the list of those it does.
    const other = (await rpc('tools/call', { name: 'get_occasion_sky', arguments: { occasion: 'party', date: '2026-05-03' } })).result;
    expect(other.structuredContent.error.message).toBe('occasion must be one of: wedding, anniversary, met, birthday, pet, home, job, graduation, retirement, gathering.');
  });

  it('reports 0.7.5 in the handshake and in get_capabilities, whose tool list keeps its published names', async () => {
    const init = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-060', version: '1' } })).result;
    expect(init.serverInfo).toEqual({ name: 'zodiacs', version: '0.7.5' });
    const capabilities = (await rpc('tools/call', { name: 'get_capabilities', arguments: {} })).result.structuredContent;
    expect(capabilities.data.version).toBe('0.7.5');
    expect(capabilities.data.tools).toEqual([...ALL_AI_TOOL_NAMES]);
    expect(capabilities.data.limitations.join(' ')).toContain('Beyond the 13 in the tools field, tools/list offers ');
  });
});

describe('get_capabilities names every tool offered', () => {
  const sources = { horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program };
  it('names all eighteen with coverage on: the thirteen in tools, the five by name in limitations', async () => {
    const result = await executeAiTool('get_capabilities', {}, { occasions: true, coverage: true, ...sources });
    if (!result.ok || result.tool !== 'get_capabilities') throw new Error(JSON.stringify(result));
    expect(result.data.tools).toEqual([...ALL_AI_TOOL_NAMES]);
    const text = result.data.limitations.join(' ');
    const named = EVERY_AI_TOOL_NAME.filter((name) => result.data.tools.includes(name as never) || text.includes(`${name} (`));
    expect(named).toEqual([...EVERY_AI_TOOL_NAME]);
    expect(named).toHaveLength(19);
    expect(text).toContain('Beyond the 13 in the tools field, tools/list offers get_natal_chart (a birth chart readout), get_horoscope_period (');
    expect(text).toContain('and find_birthplace (a town or city name, with coordinates and a time zone for the chart tools).');
    // The total is every tool offered, so it stays right as tools are added.
    expect(text).toContain('Zodiacs offers 19 tools here in all, and coverage.tools names each one.');
    expect(result.data.coverage.eclipses).toContain('get_horoscope_period');
    expect(result.data.coverage.aspects).toContain('get_personal_transits');
    expect(result.data.coverage.tools.split(', ')).toHaveLength(19);
    expect(result.data.privacy).toContain('https://zodiacs.org/privacy/');
    expect(result.data.privacy).toContain('Zodiacs never stores or logs birth details. Links never carry a birth year, a birth time, a birthplace or the names you give; a birthday link carries only the month and day.');
    expect(result.data.privacy).toContain('Ask before using someone else\'s birth details.');
    expect(result.data.privacy).not.toMatch(/never share|or share/u);
    expect(text).toContain('Which tool: today, tomorrow or this week\'s general Sun-sign horoscope, get_horoscope;');
    expect(text).toContain('a town or city named instead of coordinates, find_birthplace;');
    expect(text).toContain('whether two Sun signs are compatible, or two Sun signs as friends, explain_astrology.');
    expect(text).toContain('Compatibility readings are for two adults');
    expect(text).toContain('with a reading-confidence label on each forecast');
    expect(text).not.toMatch(/[–—]/u);
  });

  it('names only the thirteen with coverage off', async () => {
    const result = await executeAiTool('get_capabilities', {}, { occasions: true, ...sources });
    if (!result.ok || result.tool !== 'get_capabilities') throw new Error(JSON.stringify(result));
    expect(result.data.tools).toEqual([...ALL_AI_TOOL_NAMES]);
    expect(result.data.tools).toHaveLength(13);
    const text = JSON.stringify(result.data);
    for (const name of COVERAGE_TOOL_NAMES) expect(text, name).not.toContain(name);
    expect(result.data.limitations.join(' ')).toContain('Which tool: what changes in the sky over a window, get_upcoming_events; subscribing in a calendar app, get_sky_calendar;');
  });
});

describe('the five 0.6.0 tools', () => {
  it('are read-only, closed-world, non-destructive and anonymous, with the readings panel inline and no sidebar launch', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; title: string; description: string; annotations: Record<string, unknown>; _meta: Record<string, unknown>; icons?: unknown; inputSchema: { type: string; properties: Record<string, { type?: string }> } }[];
    expect(READINGS_URI).toBe('ui://zodiacs/readings-v13.html');
    for (const name of COVERAGE_TOOL_NAMES) {
      const tool = tools.find(entry => entry.name === name)!;
      expect(tool.title).toBe(TOOL_TITLES[name]);
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false, title: TOOL_TITLES[name] });
      // A launcher calls a tool with {}: only get_chinese_zodiac, which answers for the current year, advertises one (0.7.2).
      expect(tool._meta).toEqual({
        securitySchemes: [{ type: 'noauth' }],
        ui: { resourceUri: READINGS_URI, visibility: ['model', 'app'] },
        'openai/outputTemplate': READINGS_URI,
        ...(name === 'get_chinese_zodiac' ? { 'openai/ui': { entrypoints: [{ type: 'thread' }] } } : {}),
      });
      expect(tool.icons).toEqual([{ src: 'https://zodiacs.org/assets/ai/readings.svg', mimeType: 'image/svg+xml', sizes: ['20x20'] }]);
      expect(tool.description).toBe(TOOL_DESCRIPTIONS[name]);
      // Flat inputs: every property is a plain value, never an object to fill in.
      for (const property of Object.values(tool.inputSchema.properties)) expect(['string', 'number', 'integer']).toContain(property.type);
      expect(`${tool.title} ${tool.description}`).not.toMatch(/[–—]|crypto|token|blockchain|NFT/u);
    }
  });

  it('names the missing or wrong field when the SDK refuses the arguments, without repeating unknown names', async () => {
    const call = async (name: string, args: unknown) => (await rpc('tools/call', { name, arguments: args })).result;
    const natal = await call('get_natal_chart', {});
    expect(natal.isError).toBe(true);
    expect(natal.structuredContent).toEqual({ schema: 'zodiacs.ai-tool-result.v1', ok: false, tool: 'get_natal_chart', error: { code: 'invalid-request', message: 'birthDate is required.' } });
    expect(JSON.parse(natal.content[0].text)).toEqual(natal.structuredContent);
    expect((await call('get_horoscope_period', { sign: 'leo' })).structuredContent.error.message).toBe('period is required.');
    expect((await call('get_horoscope_period', { sign: 'lion', period: 'month' })).structuredContent.error.message).toBe(`sign must be one of: ${HOROSCOPE_SIGNS.join(', ')}.`);
    // A date with the month's name is read as YYYY-MM-DD (0.7.2); one with no reading is still refused by name.
    expect((await call('get_personal_transits', { birthDate: 'the third of May 1990' })).structuredContent.error.message).toBe('birthDate must be a date such as 1994-05-14.');
    expect((await call('get_chinese_zodiac', { year: 1890 })).structuredContent.error.message).toBe('year must be at least 1901.');
    expect((await call('explain_astrology', {})).structuredContent.error.message).toBe('topic is required.');
    const unknown = await call('get_natal_chart', { birthDate: '1990-05-03', secretPassword: 'x' });
    expect(unknown.structuredContent.error.message).toBe('Leave out fields this tool does not take.');
    expect(JSON.stringify(unknown)).not.toContain('secretPassword');
    // The thirteen name the field too, since the live audit fixes (#865).
    const old = await call('get_life_milestones', {});
    expect(JSON.parse(old.content[0].text).error).toEqual({ code: 'invalid-arguments', message: 'birthDate is required.' });
  });

  it('answer through the hosted server with structured content and the same JSON as text', async () => {
    const calls: [string, Record<string, unknown>][] = [
      ['get_natal_chart', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 }],
      ['get_horoscope_period', { sign: 'leo', period: 'month', date: '2026-11-05' }],
      ['get_chinese_zodiac', { birthDate: '1990-01-20' }],
      ['get_personal_transits', { birthDate: '1990-05-03', from: '2026-11-01', to: '2026-11-30' }],
      ['explain_astrology', { topic: 'Mercury retrograde' }],
    ];
    for (const [name, args] of calls) {
      const result = (await rpc('tools/call', { name, arguments: args, _meta: { 'openai/userLocation': { timezone: 'Asia/Bangkok' } } })).result;
      expect(result.isError, name).toBe(false);
      expect(result.structuredContent).toMatchObject({ ok: true, tool: name });
      expect(JSON.parse(result.content[0].text)).toEqual(result.structuredContent);
      // ChatGPT calls carry ?ref=chatgpt on every zodiacs.org link, as the other tools' do.
      for (const link of result.structuredContent.links) expect(link.url).toMatch(/^https:\/\/zodiacs\.org\/.*[?&]ref=chatgpt(?:#|$)/u);
    }
  }, 60_000);
});

/** Whether a zodiacs.org path is a page the site builds: a static route, or a dynamic route with a slug it generates. */
function routeExists(path: string): boolean {
  const page = (file: string) => existsSync(new URL(`src/pages/${file}`, root));
  const content = (file: string) => existsSync(new URL(`src/content/${file}`, root));
  const signs = SIGNS.map(sign => sign.slug);
  const parts = path.replace(/^\/|\/$/gu, '').split('/');
  if (parts.length === 1 && signs.includes(parts[0])) return page('[sign]');
  if (parts[0] === 'rising-sign' && parts.length === 2) return signs.includes(parts[1]) && page('rising-sign/[sign].astro');
  if (parts[0] === 'horoscopes' && parts.length >= 2 && signs.includes(parts[1])) return page(`horoscopes/[sign]/${parts.slice(2).join('/')}${parts.length > 2 ? '/' : ''}index.astro`);
  if (parts[0] === 'learn' && parts.length === 3 && ['planets', 'houses', 'aspects', 'placements'].includes(parts[1])) return content(`learn/${parts[1]}/${parts[2]}.mdx`) && page(`learn/${parts[1]}/[slug].astro`);
  if (parts[0] === 'compatibility' && parts.length === 2) return content(`pairs/${parts[1]}.mdx`) && page('compatibility/[pair]/index.astro');
  if (parts[0] === 'learn' && parts[1] === 'chinese-zodiac' && parts.length === 3) return CHINESE_ZODIAC_ANIMALS.some(animal => animal.slug === parts[2]) && page('learn/chinese-zodiac/[animal]/index.astro');
  return page(`${parts.join('/')}${parts.length && parts[0] ? '/' : ''}index.astro`) || page(`${parts.join('/')}.astro`);
}

describe('every link the 0.6.0 tools return', () => {
  it('opens a page the site builds', async () => {
    const dependencies = { occasions: true, coverage: true, horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program, now: () => new Date('2026-11-02T05:00:00Z') };
    const calls: [typeof COVERAGE_TOOL_NAMES[number], Record<string, unknown>][] = [
      ...EXPLAIN_TOPICS.map((topic): [typeof COVERAGE_TOOL_NAMES[number], Record<string, unknown>] => ['explain_astrology', { topic }]),
      ['explain_astrology', { topic: 'tarot' }],
      ['explain_astrology', { topic: 'Are Leo and Scorpio compatible?' }],
      ['explain_astrology', { topic: 'Pisces and Pisces' }],
      ['explain_astrology', { topic: 'Leo and Scorpio friendship' }],
      ...HOROSCOPE_SIGNS.flatMap((sign) => (['month', 'year', 'week'] as const).flatMap((period) => (['general', 'love', 'career'] as const).map((focus): [typeof COVERAGE_TOOL_NAMES[number], Record<string, unknown>] => ['get_horoscope_period', { sign, period, focus, ...(period === 'year' ? { date: '2027-06-01' } : {}) }]))),
      ['get_horoscope_period', { sign: 'leo', period: 'year' }],
      ...['1990-05-03', '1972-08-15', '2000-11-11'].flatMap((birthDate): [typeof COVERAGE_TOOL_NAMES[number], Record<string, unknown>][] => [
        ['get_natal_chart', { birthDate }],
        ['get_natal_chart', { birthDate, time: '23:10', zone: 'Asia/Tokyo', latitude: 35.68, longitude: 139.69 }],
        ['get_personal_transits', { birthDate }],
        ['get_personal_transits', { birthDate, time: '23:10', zone: 'Asia/Tokyo', latitude: 35.68, longitude: 139.69, mode: 'year-ahead' }],
        ['get_chinese_zodiac', { birthDate }],
      ]),
    ];
    const missing = new Set<string>();
    for (const [tool, args] of calls) {
      const result = await executeAiTool(tool, args, dependencies);
      expect(result.ok, `${tool} ${JSON.stringify(args)}`).toBe(true);
      const urls = [...JSON.stringify(result).matchAll(/"(https:\/\/zodiacs\.org[^"]*)"/gu)].map(match => match[1]);
      for (const url of urls) {
        const { pathname } = new URL(url);
        if (!routeExists(pathname)) missing.add(pathname);
      }
    }
    expect([...missing]).toEqual([]);
  }, 120_000);
});

describe('get_horoscope_period over /mcp takes a sign as written', () => {
  const call = async (name: string, args: unknown) => (await rpc('tools/call', { name, arguments: args })).result;

  it('lower-cases and trims the sign before the SDK checks the published enum', async () => {
    const expected = await call('get_horoscope_period', { sign: 'leo', period: 'month', date: '2026-11-01' });
    expect(expected.isError).toBeFalsy();
    expect(expected.structuredContent.ok).toBe(true);
    expect(expected.structuredContent.data.sign).toBe('leo');
    for (const sign of ['Leo', 'LEO', ' leo ']) {
      const result = await call('get_horoscope_period', { sign, period: 'month', date: '2026-11-01' });
      expect(result.isError, sign).toBeFalsy();
      expect(result.structuredContent, sign).toEqual(expected.structuredContent);
    }
  });

  it('still refuses a sign that is not one, and since 0.7.2 reads a sign as written for the thirteen too', async () => {
    expect((await call('get_horoscope_period', { sign: 'Lion', period: 'month' })).structuredContent.error.message).toBe(`sign must be one of: ${HOROSCOPE_SIGNS.join(', ')}.`);
    // get_horoscope's published enum stays lower case; what is written ("Leo") is read before the SDK checks it.
    const ok = await call('get_horoscope', { sign: 'leo' });
    expect(ok.isError).toBeFalsy();
    expect(ok.structuredContent.ok).toBe(true);
    for (const sign of ['Leo', 'LEO', ' leo ']) {
      const written = await call('get_horoscope', { sign });
      expect(written.isError, sign).toBeFalsy();
      expect(written.structuredContent.data.sign, sign).toBe('leo');
    }
    expect((await call('get_horoscope', { sign: 'Lion' })).isError).toBe(true);
  });
});

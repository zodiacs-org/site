import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { h, options } from 'preact';
import { render } from 'preact-render-to-string';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import {
  AI_VERSION, FEATURES_URI, HOROSCOPE_URI, LEGACY_FEATURES_URIS, LEGACY_HOROSCOPE_URIS, LEGACY_OCCASIONS_URIS, LEGACY_READINGS_SKY_EVENTS_URIS,
  LEGACY_READINGS_URIS, LEGACY_STUDIO_URIS, LEGACY_WIDGET_URIS, OCCASIONS_URI, READINGS_SKY_EVENTS_URI, READINGS_URI, STUDIO_URI, TOOL_DESCRIPTIONS, TOOL_TITLES, WIDGET_URI,
} from './contracts';
import { CARD_FACTS } from './server';
import { executeAiTool } from './tools';
import {
  DEDICATED_FIELDS_074, INPUT_FIELDS_074, PANEL_URIS_074, PUBLISHED_TOOLS, PUBLISHED_TOOLS_073, PUBLISHED_TOOLS_074, TITLES_074, WIDGET_ACCESSIBLE_074, ZOD_074_SENTENCES, as074, descriptionWithoutZod074,
} from './published-tools';
import { skyFactAlertLine, type SkyFactResult } from './features/sky-fact';
import { COLLEAGUE_QUESTIONS, friendQuestion } from './answer-delight';
import { friendshipScoreLine, type CompatibilityData } from './features/compatibility';
import { FAMILY_OR_COLLEAGUES_LINES, FAMOUS_PAIR_LINES, FRIENDSHIP_ELEMENTS, FRIENDSHIP_POLARITY, friendshipContactLine, notPartnersPattern } from './features/friendship-words';
import { contactLine } from '../lib/contact-line';
import { elementInteraction, modalityInteraction, pairFacts, polarityNote } from '../lib/compat';
import { SIGNS } from '../lib/signs';
import { COMPAT_VERDICTS } from '../lib/compat-score';
import { CopyCard } from './card-kit/parts';
import { Compatibility } from './occasions-panel/views';
import { RetrogradeCard } from './features-panel/views';
import { Explainer, explainerArt } from './readings-panel/views';
import { loadPlaceTable } from './features/place-table';
import { FEATURES_HTML } from '../../integrations/generated/features.mjs';
import { HOROSCOPES_HTML } from '../../integrations/generated/horoscopes.mjs';
import { OCCASIONS_HTML } from '../../integrations/generated/occasions.mjs';
import { READINGS_HTML } from '../../integrations/generated/readings.mjs';
import { READINGS_SKY_EVENTS_HTML } from '../../integrations/generated/readings-sky-events.mjs';
import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';
import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';
import { ART_PIECES as FEATURE_ART } from '../../scripts/build-features-panel.mjs';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';
import type { SkyAlert } from './sky-alert-words';
import type { RetrogradeForMeData } from './personal/retrograde-for-me';

/**
 * Zodiacs 0.7.4 (built on 8 December 2026 at the owner's request, after the 0.7.3 card audit). Every card opens on a
 * short first screen (the picture as a band, the answer, one or two one-tap next steps and a fold), the panels' fonts
 * load from zodiacs.org with the inline copy as the fallback, and five panels move to new addresses: features-v6,
 * horoscopes-v10, occasions-v13, readings-v13 (readings-v14 with the lunar nodes) and chart-studio-v9; sky-events stays
 * v7. check_sky_fact names a major sky event of the 48 hours after the moment checked, get_compatibility takes how two
 * people know each other, and get_upcoming_events is titled "Coming up in the sky". The published definitions change
 * in 30 places that src/ai-tools/published-tools.ts records (as074). Uploading and submitting wait for Dias's yes.
 */
const DASH = /[–—]/u;
const placeTable = async () => loadPlaceTable();
const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;
const ALL_ON = { occasions: true, coverage: true, personal: true, placeTable };
const at = (iso: string) => ({ ...ALL_ON, now: () => new Date(iso) });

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

/** The 30 places of the thirteen that 0.7.4 changes, sorted. */
const CHANGED_074 = [
  'check_sky_fact._meta.openai/outputTemplate',
  'check_sky_fact._meta.ui.resourceUri',
  'check_sky_fact.description',
  'check_sky_fact.outputSchema.anyOf[0].properties.data.properties.skyAlert',
  'find_chart_twins._meta.openai/outputTemplate',
  'find_chart_twins._meta.ui.resourceUri',
  'get_birthday._meta.openai/outputTemplate',
  'get_birthday._meta.ui.resourceUri',
  'get_compatibility._meta.openai/outputTemplate',
  'get_compatibility._meta.ui.resourceUri',
  'get_compatibility.description',
  'get_compatibility.inputSchema.properties.relationship',
  'get_compatibility.outputSchema.anyOf[0].properties.data.anyOf[0].properties.question',
  'get_compatibility.outputSchema.anyOf[0].properties.data.anyOf[0].properties.relationship',
  'get_famous_chart._meta.openai/outputTemplate',
  'get_famous_chart._meta.ui.resourceUri',
  'get_horoscope._meta.openai/outputTemplate',
  'get_horoscope._meta.ui.resourceUri',
  'get_life_milestones._meta.openai/outputTemplate',
  'get_life_milestones._meta.ui.resourceUri',
  'get_occasion_sky._meta.openai/outputTemplate',
  'get_occasion_sky._meta.ui.resourceUri',
  'get_sky_calendar._meta.openai/outputTemplate',
  'get_sky_calendar._meta.ui.resourceUri',
  'get_upcoming_events._meta.openai/widgetAccessible',
  'get_upcoming_events.annotations.title',
  'get_upcoming_events.description',
  'get_upcoming_events.title',
  'open_chart_studio._meta.openai/outputTemplate',
  'open_chart_studio._meta.ui.resourceUri',
];

describe('Zodiacs 0.7.4', () => {
  it('reports 0.7.5 and developer 0.3.73 everywhere they are named', async () => {
    expect(AI_VERSION).toBe('0.7.5');
    for (const path of ['../../plugins/zodiacs-sky/plugin.json', '../../plugins/zodiacs-sky/.claude-plugin/plugin.json', '../../plugins/zodiacs-sky/.codex-plugin/plugin.json', '../../integrations/mcp-registry/server.json']) {
      expect(JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version, path).toBe('0.7.5');
    }
    for (const path of ['../../plugins/zodiacs-developer/package.json', '../../plugins/zodiacs-developer/plugin.json', '../../plugins/zodiacs-developer/.codex-plugin/plugin.json']) {
      expect(JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version, path).toBe('0.3.73');
    }
    const notes = JSON.parse(readFileSync(new URL('../../plugins/zodiacs-sky/plugin.json', import.meta.url), 'utf8')).extensions['com.openai'].publication.release_notes as string;
    expect(notes.startsWith('0.7.5: ')).toBe(true);
    expect(notes).toContain(' 0.7.3: ');
    expect(notes).not.toMatch(DASH);
    expect((await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-074', version: '1' } })).result.serverInfo).toEqual({ name: 'zodiacs', version: '0.7.5' });
  });

  it('moves five panels to their 0.7.4 addresses, keeps sky-events at v7, and serves every earlier address with the current panel', async () => {
    expect([LEGACY_FEATURES_URIS[0], HOROSCOPE_URI, LEGACY_OCCASIONS_URIS[0], LEGACY_READINGS_URIS[0], LEGACY_READINGS_SKY_EVENTS_URIS[0], STUDIO_URI, WIDGET_URI]).toEqual([
      'ui://zodiacs/features-v6.html', 'ui://zodiacs/horoscopes-v10.html', 'ui://zodiacs/occasions-v13.html', 'ui://zodiacs/readings-v13.html',
      'ui://zodiacs/readings-v14.html', 'ui://zodiacs/chart-studio-v9.html', 'ui://zodiacs/sky-events-v7.html',
    ]);
    expect([LEGACY_FEATURES_URIS[1], LEGACY_HOROSCOPE_URIS[0], LEGACY_OCCASIONS_URIS[1], LEGACY_READINGS_URIS[1], LEGACY_READINGS_SKY_EVENTS_URIS[1], LEGACY_STUDIO_URIS[0], LEGACY_WIDGET_URIS[0]]).toEqual([
      'ui://zodiacs/features-v5.html', 'ui://zodiacs/horoscopes-v9.html', 'ui://zodiacs/occasions-v12.html', 'ui://zodiacs/readings-v11.html',
      'ui://zodiacs/readings-v12.html', 'ui://zodiacs/chart-studio-v8.html', 'ui://zodiacs/sky-events-v6.html',
    ]);
    // The four addresses as074 moves the thirteen to are the four of these the thirteen name.
    expect(Object.values(PANEL_URIS_074)).toEqual([LEGACY_FEATURES_URIS[0], HOROSCOPE_URI, LEGACY_OCCASIONS_URIS[0], STUDIO_URI]);
    const resources = (await rpc('resources/list', {})).result.resources as { uri: string; name: string }[];
    for (const [current, html] of [[FEATURES_URI, FEATURES_HTML], [HOROSCOPE_URI, HOROSCOPES_HTML], [OCCASIONS_URI, OCCASIONS_HTML], [READINGS_URI, READINGS_HTML], [STUDIO_URI, STUDIO_HTML]] as const) {
      const legacy = { [FEATURES_URI]: LEGACY_FEATURES_URIS, [HOROSCOPE_URI]: LEGACY_HOROSCOPE_URIS, [OCCASIONS_URI]: LEGACY_OCCASIONS_URIS, [READINGS_URI]: LEGACY_READINGS_URIS, [STUDIO_URI]: LEGACY_STUDIO_URIS }[current]!;
      for (const uri of [current, legacy[0]]) {
        expect(resources.some((resource) => resource.uri === uri), uri).toBe(true);
        expect((await rpc('resources/read', { uri })).result.contents[0].text, uri).toBe(html);
      }
    }
    // Chart Studio's fonts load from zodiacs.org, so its panel names zodiacs.org as a resource domain, as the card panels do.
    const studio = (await rpc('resources/read', { uri: STUDIO_URI })).result.contents[0];
    expect(studio._meta.ui.csp).toEqual({ connectDomains: [], resourceDomains: ['https://zodiacs.org'] });
    expect(studio._meta['openai/widgetCSP']).toEqual({ connect_domains: [], resource_domains: ['https://zodiacs.org'] });
    // The sky calendar has no fonts of its own and keeps no resource domain.
    expect((await rpc('resources/read', { uri: WIDGET_URI })).result.contents[0]._meta.ui.csp).toEqual({ connectDomains: [], resourceDomains: [] });
  });

  it('changes the thirteen published definitions only where as074 records it, and lists exactly them', async () => {
    expect(PUBLISHED_TOOLS_073.flatMap((tool) => as074(tool).changed).sort()).toEqual(CHANGED_074);
    expect(Object.keys(ZOD_074_SENTENCES)).toEqual(['check_sky_fact', 'get_upcoming_events', 'get_compatibility']);
    expect(Object.keys(DEDICATED_FIELDS_074)).toEqual(['check_sky_fact', 'get_compatibility']);
    expect(Object.keys(INPUT_FIELDS_074)).toEqual(['get_compatibility']);
    expect(TITLES_074).toEqual({ get_upcoming_events: ['Sky calendar', 'Coming up in the sky'] });
    expect(WIDGET_ACCESSIBLE_074).toEqual(['get_upcoming_events']);
    const touched = new Set(CHANGED_074.map((path) => path.split('.')[0]));
    // Eleven of the thirteen: every one but get_capabilities and get_sky.
    expect(touched.size).toBe(11);
    expect(PUBLISHED_TOOLS_073.map((tool) => String(tool.name)).filter((name) => !touched.has(name)).sort()).toEqual(['get_capabilities', 'get_sky']);
    for (const [index, before] of PUBLISHED_TOOLS_073.entries()) {
      const after = PUBLISHED_TOOLS_074[index];
      const name = String(before.name);
      expect(after.name).toBe(before.name);
      if (!touched.has(name)) { expect(JSON.stringify(after), name).toBe(JSON.stringify(before)); continue; }
      // No icon, annotation hint, launcher or key order moves, and only the three descriptions named change.
      expect(Object.keys(after), name).toEqual(Object.keys(before));
      expect(JSON.stringify(after.icons), name).toBe(JSON.stringify(before.icons));
      expect({ ...(after.annotations as object), title: undefined }, name).toEqual({ ...(before.annotations as object), title: undefined });
      expect((after._meta as Record<string, unknown>)['openai/ui'], name).toEqual((before._meta as Record<string, unknown>)['openai/ui']);
      expect(descriptionWithoutZod074(name, String(after.description)), name).toBe(before.description);
      if (name !== 'get_compatibility') expect(JSON.stringify(after.inputSchema), name).toBe(JSON.stringify(before.inputSchema));
    }
    // Each new passage is a fact about the tool: no dash, no curly quote, no order to the assistant.
    for (const [, now] of Object.values(ZOD_074_SENTENCES).flat()) {
      expect(now).not.toMatch(DASH);
      expect(now).not.toMatch(/[‘’“”]/u);
      expect(now).not.toMatch(/\b(?:always|never|must|should|do not|don't|call|use)\b/iu);
    }
    // The source of truth the server lists from holds the same three descriptions.
    for (const name of Object.keys(ZOD_074_SENTENCES)) {
      expect(TOOL_DESCRIPTIONS[name as keyof typeof TOOL_DESCRIPTIONS], name).toBe(PUBLISHED_TOOLS.find((tool) => tool.name === name)!.description);
    }
    // The live list names the thirteen first; this DE440 route names its ephemeris in each description and output
    // schema, and src/ai-tools/release-060.test.ts compares the published route byte for byte.
    const listed = (await rpc('tools/list', {})).result.tools as Record<string, unknown>[];
    expect(listed).toHaveLength(27);
    expect(listed.slice(0, 13).map((tool) => tool.name)).toEqual(PUBLISHED_TOOLS.map((tool) => tool.name));
    for (const [index, published] of PUBLISHED_TOOLS.entries()) {
      const { description: _d, outputSchema: _o, ...rest } = listed[index];
      const { description: _pd, outputSchema: _po, ...publishedRest } = published;
      expect(JSON.stringify(rest), String(published.name)).toBe(JSON.stringify(publishedRest));
    }
  });

  it('titles get_upcoming_events "Coming up in the sky", lets its panel call the tool, and keeps the five 0.7.2 launchers', async () => {
    expect(TOOL_TITLES.get_upcoming_events).toBe('Coming up in the sky');
    expect(TOOL_TITLES.get_sky_calendar).toBe('Sky calendar for your calendar app');
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; title: string; annotations: { title: string }; _meta?: Record<string, any> }[];
    const events = tools.find((tool) => tool.name === 'get_upcoming_events')!;
    expect([events.title, events.annotations.title]).toEqual(['Coming up in the sky', 'Coming up in the sky']);
    expect(events._meta?.['openai/widgetAccessible']).toBe(true);
    expect(Object.keys(events._meta!)).toEqual(['securitySchemes', 'ui', 'openai/outputTemplate', 'openai/ui', 'openai/widgetAccessible']);
    expect(tools.filter((tool) => tool._meta?.['openai/widgetAccessible']).map((tool) => tool.name)).toEqual(['get_upcoming_events', 'get_horoscope']);
    expect(tools.filter((tool) => tool._meta?.['openai/ui']).map((tool) => tool.name)).toEqual(['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_sky_calendar', 'get_chinese_zodiac']);
  });

  it('names the one major sky event of the 48 hours after the moment checked, once, and none for a past moment', async () => {
    const alert = async (args: Record<string, unknown>, now: string, context = {}) => {
      const result = await executeAiTool('check_sky_fact', args, at(now), context);
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      return result.data.skyAlert;
    };
    const mercury = { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' };
    expect(await alert(mercury, '2026-12-07T12:00:00Z')).toBe('Coming up in the sky: the new Moon in Sagittarius arrives on Wednesday 9 December at 00:52 UTC.');
    // A check of now, on the clock the assistant shares: the same Moon on the Bangkok clock, with UTC beside it.
    expect(await alert(mercury, '2026-12-07T13:00:00Z', { hostZone: 'Asia/Bangkok' })).toBe('Coming up in the sky: the new Moon in Sagittarius arrives on Wednesday 9 December at 07:52 Bangkok time (00:52 UTC).');
    // Saturn's own station on 10 December is already its nextChange, and a full Moon checked is the answer itself.
    expect(await alert({ kind: 'retrograde', body: 'Saturn', instant: '2026-12-09T12:00:00Z' }, '2026-12-08T12:00:00Z')).toBeUndefined();
    expect(await alert({ kind: 'phase', phase: 'full', date: '2026-12-24', zone: 'Asia/Bangkok' }, '2026-12-08T12:00:00Z')).toBeUndefined();
    expect(await alert({ kind: 'phase', phase: 'new', date: '2026-12-09' }, '2026-12-08T12:00:00Z')).toBeUndefined();
    // A moment past gets no alert at all: long past, or earlier than the call by under a day.
    expect(await alert({ kind: 'retrograde', body: 'Mercury', instant: '2026-09-23T12:00:00Z' }, '2026-12-08T12:00:00Z')).toBeUndefined();
    expect(await alert(mercury, '2026-12-08T12:00:00Z')).toBeUndefined();
    // The line is always the whole sentence, never the timing form, and never said twice.
    const result = { fact: { kind: 'retrograde', body: 'Mercury', zone: null }, facts: { lon: 0, sign: 'sagittarius', degree: 1, speed: 1, retrograde: false, flags: [] } } as unknown as SkyFactResult;
    const moon = { kind: 'new-moon', at: '2026-12-09T00:51:51Z', sign: 'sagittarius', body: null, type: null, backward: false, rank: 1, title: 'New Moon in Sagittarius', sentence: 'Coming up in the sky: the new Moon in Sagittarius arrives.', timing: 'The new Moon in Sagittarius this reading mentions arrives.' } as SkyAlert;
    expect(skyFactAlertLine(result, moon, ['Mercury is moving direct in Sagittarius, at 1.9°.'])).toBe(moon.sentence);
    expect(skyFactAlertLine(result, moon, ['The new Moon in Sagittarius falls tonight.'])).toBeNull();
    expect(skyFactAlertLine(result, { ...moon, kind: 'station', body: 'Mercury', type: 'direct' }, [])).toBeNull();
    expect(skyFactAlertLine(result, null, [])).toBeNull();
  });

  it('searches from the moment checked when it is later than now, and names a station of the planet checked unless nextChange gives it', async () => {
    const check = async (args: Record<string, unknown>, now: string, dependencies = {}) => {
      const result = await executeAiTool('check_sky_fact', args, { ...at(now), ...dependencies });
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      return result.data as { nextChange?: string; skyAlert?: string };
    };
    const saturnTomorrow = 'Coming up in the sky: Saturn turns direct in Aries tomorrow at 23:31 UTC.';
    const saturnThursday = 'Coming up in the sky: Saturn turns direct in Aries on Thursday 10 December at 23:31 UTC.';
    // Review r4851952069: at midnight, a check of noon the same day never names the new Moon at 00:52, eleven hours
    // before the moment checked, and does name Saturn's station inside the 48 hours after it, as a check made at noon does.
    const noon = { kind: 'retrograde', body: 'Mercury', instant: '2026-12-09T12:00:00Z' };
    const early = await check(noon, '2026-12-09T00:00:00Z');
    expect(early.skyAlert).toBe(saturnTomorrow);
    expect(early.skyAlert).not.toContain('00:52');
    expect((await check(noon, '2026-12-09T12:00:00Z')).skyAlert).toBe(saturnTomorrow);
    // An instant earlier today is past: no alert.
    expect((await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-09T06:00:00Z' }, '2026-12-09T18:00:00Z')).skyAlert).toBeUndefined();
    // A day checked: today is searched from now, so 00:52 is never named; a day to come from its start; a day over gets none.
    for (const zone of [{}, { zone: 'UTC' }]) {
      const today = await check({ kind: 'retrograde', body: 'Mercury', date: '2026-12-09', ...zone }, '2026-12-09T12:00:00Z');
      expect(today.skyAlert).toBe(saturnTomorrow);
      expect((await check({ kind: 'retrograde', body: 'Mercury', date: '2026-12-10', ...zone }, '2026-12-09T12:00:00Z')).skyAlert).toBe(saturnThursday);
      expect((await check({ kind: 'retrograde', body: 'Mercury', date: '2026-12-08', ...zone }, '2026-12-09T12:00:00Z')).skyAlert).toBeUndefined();
    }
    // Review r4851952076: a sign check of Saturn has no nextChange, so Saturn's own station is named, as for Jupiter;
    // a retrograde check of Saturn gives that station in nextChange, so it is not said twice.
    const signCheck = await check({ kind: 'sign', body: 'Saturn', sign: 'aries', instant: '2026-12-09T12:00:00Z' }, '2026-12-08T12:00:00Z');
    expect(signCheck.nextChange).toBeUndefined();
    expect(signCheck.skyAlert).toBe(saturnThursday);
    expect((await check({ kind: 'sign', body: 'Jupiter', sign: 'cancer', instant: '2026-12-09T12:00:00Z' }, '2026-12-08T12:00:00Z')).skyAlert).toBe(saturnThursday);
    const turnCheck = await check({ kind: 'retrograde', body: 'Saturn', instant: '2026-12-09T12:00:00Z' }, '2026-12-08T12:00:00Z');
    expect(turnCheck.nextChange).toBe('It turns direct at 23:31 UTC on 10 December 2026, in Aries.');
    expect(turnCheck.skyAlert).toBeUndefined();
    // When a busy count leaves the turn search out, there is no nextChange, so the station is named after all.
    const busy = await check({ kind: 'retrograde', body: 'Saturn', instant: '2026-12-09T12:00:00Z' }, '2026-12-08T12:00:00Z', { allowEvents: async () => 'limited' });
    expect(busy.nextChange).toBeUndefined();
    expect(busy.skyAlert).toBe(saturnThursday);
  }, 60_000);

  it('reads an instant stamped a moment before the server clock as a check of right now, and searches from now', async () => {
    const check = async (args: Record<string, unknown>, now: () => Date) => {
      const result = await executeAiTool('check_sky_fact', args, { ...ALL_ON, now });
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      return result.data as { skyAlert?: string };
    };
    const saturnTomorrow = 'Coming up in the sky: Saturn turns direct in Aries tomorrow at 23:31 UTC.';
    // 0.7.5 also accepts a server-stamped check of right now.
    expect((await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury' }, at('2026-12-09T12:00:00Z'))).ok).toBe(true);
    // The caller stamps the instant from a clock that runs on 50 ms each time it is read, so the server reads a later now.
    let tick = Date.parse('2026-12-09T12:00:00Z');
    const clock = () => new Date(tick += 50);
    expect((await check({ kind: 'retrograde', body: 'Mercury', instant: clock().toISOString() }, clock)).skyAlert).toBe(saturnTomorrow);
    // The assistant's "right now" 30 seconds behind: searched from now, so the new Moon at 00:51:51, between the
    // instant and now, is not named, and Saturn's station is.
    const lag = await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-09T00:51:40Z' }, () => new Date('2026-12-09T00:52:10Z'));
    expect(lag.skyAlert).toBe(saturnTomorrow);
    // Ten minutes behind, or earlier the same day, is a moment past: no alert.
    expect((await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-09T11:50:00Z' }, () => new Date('2026-12-09T12:00:00Z'))).skyAlert).toBeUndefined();
    expect((await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-09T06:00:00Z' }, () => new Date('2026-12-09T18:00:00Z'))).skyAlert).toBeUndefined();
  }, 60_000);

  it('takes how two people know each other: for friends, family or colleagues one question to ask each other, and every earlier call as it was', async () => {
    const pair = { a: { name: 'Ana', birthDate: '1990-05-03' }, b: { name: 'Luis', birthDate: '1992-08-10' } };
    const call = async (extra: Record<string, unknown>) => executeAiTool('get_compatibility', { ...pair, ...extra }, at('2026-12-08T12:00:00Z'));
    const plain = await call({});
    const friends = await call({ relationship: 'friends' });
    const partners = await call({ relationship: 'partners' });
    if (!plain.ok || !friends.ok || !partners.ok) throw new Error(JSON.stringify([plain, friends, partners]));
    const [p, f, pa] = [plain.data, friends.data, partners.data] as Record<string, unknown>[];
    // No relationship: no new key at all, so the answer is the one 0.7.3 gave.
    expect('relationship' in p || 'question' in p).toBe(false);
    // Friends: the relationship and one question by the two Suns' elements (Taurus, earth, and Leo, fire). The score's
    // communication is as calculated and its own line names it alone, the Suns meet in the friendship line's
    // words, and there is no share card of the score, no pair page written about couples and no partner's invitation.
    expect(f.relationship).toBe('friends');
    expect(f.question).toBe('When one of you wants to move fast, what does the other need first?');
    const [fs, ps] = [f.score, p.score] as CompatibilityData['score'][];
    expect(fs.areas).toEqual({ communication: ps.areas.communication });
    expect(fs.headline).toBe(`${friendshipScoreLine(ps.areas.communication)} Reading confidence 60%.`);
    expect(ps.headline.endsWith(' Reading confidence 60%.')).toBe(true);
    expect(ps.headline).toMatch(/^(?:Attraction|Communication|Long-term stability) is the strongest part of this pairing|^Attraction, communication and stability are evenly matched/u);
    expect(f.headline).toBe("Taurus and Leo: quick and careful, and the closest link between them is Ana's Mars square Luis's Mars, within a degree.");
    expect(p.headline).toBe("Taurus and Leo: fire starts, earth finishes, and the closest link between them is Ana's Mars square Luis's Mars, within a degree.");
    expect(f.nextStep).toBe(p.nextStep);
    const [fc, pc] = [f.contacts, p.contacts] as CompatibilityData['contacts'][];
    expect(fc.map(({ line: _, ...rest }) => rest)).toEqual(pc.map(({ line: _, ...rest }) => rest));
    expect([f.shareUrl, f.pageUrl]).toEqual([null, null]);
    expect([typeof p.shareUrl, p.pageUrl]).toEqual(['string', 'https://zodiacs.org/compatibility/taurus-leo/']);
    expect(friends.ok && friends.links.map((link) => link.title)).not.toContain('Invite your partner to compare charts on Zodiacs');
    expect(plain.ok && plain.links.map((link) => link.title)).toContain('Invite your partner to compare charts on Zodiacs');
    expect(Object.keys(f).slice(-2)).toEqual(['relationship', 'question']);
    // Partners, named: the reading as it has always been, with no question, byte for byte past the relationship.
    expect(pa.relationship).toBe('partners');
    expect(pa).not.toHaveProperty('question');
    expect(JSON.stringify({ ...pa, relationship: undefined })).toBe(JSON.stringify(p));
    // Family are asked what friends are; colleagues are asked about the work they share.
    for (const [relationship, question] of [['family', f.question as string], ['colleagues', 'Before a deadline, who speeds up and who double-checks?']]) {
      const other = await call({ relationship });
      if (!other.ok) throw new Error(JSON.stringify(other));
      expect((other.data as { question?: string }).question, relationship).toBe(question);
    }
    expect(JSON.stringify(f)).not.toMatch(DASH);
    // A word the list does not hold is refused, naming the field and the words it takes, with nothing calculated.
    const refused = (await rpc('tools/call', { name: 'get_compatibility', arguments: { ...pair, relationship: 'spouses' } })).result;
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent.error.message).toBe('relationship must be one of: partners, friends, family, colleagues.');
    // The eleven questions: one per pair of elements and one for a Sun that changes sign that day.
    const sun = (slug: string | null) => ({ sun: slug }) as never;
    expect(friendQuestion({ a: sun('aries'), b: sun('leo') })).toBe('Who starts the plan, and who finishes it?');
    expect(friendQuestion({ a: sun('pisces'), b: sun('gemini') })).toBe('Do you want advice right now, or company?');
    expect(friendQuestion({ a: sun('virgo'), b: sun('capricorn') })).toBe('Which routine would you never give up, and which would you trade?');
    expect(friendQuestion({ a: sun(null), b: sun('leo') })).toBe('What first made you friends?');
    expect(friendQuestion({ a: sun(null), b: sun('leo'), relationship: 'friends' } as never)).toBe('What first made you friends?');
    // Family or colleagues are not asked what made them friends.
    for (const relationship of ['family', 'colleagues']) {
      expect(friendQuestion({ a: sun('leo'), b: sun(null), relationship } as never), relationship).toBe('What does the other do well that you have never told them?');
    }
    expect(friendQuestion({ a: sun('aries'), b: sun('leo'), relationship: 'family' } as never)).toBe('Who starts the plan, and who finishes it?');
    expect(friendQuestion({ a: sun('aries'), b: sun('leo'), relationship: 'colleagues' } as never)).toBe('On a shared project, who gets it started and who gets it finished?');
  });

  it('shows friends, family or colleagues no attraction, long-term stability or overall score, on the card, in its fold or in its copy', async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    globals.CARD_ART = new Proxy({}, { get: (_target, key) => (typeof key === 'string' ? `https://zodiacs.org/assets/card-art/photo/${key}-1200.webp` : undefined) });
    globals.OCCASIONS_ICONS = new Proxy({}, { get: (_target, key) => (typeof key === 'string' ? `data:image/webp;base64,${key}` : undefined) });
    // What each card hands its Copy button, as the card builds it: the copy is the card's too.
    let copied: string[] = [];
    const previous = options.vnode;
    options.vnode = (vnode) => { if (vnode.type === CopyCard) copied.push((vnode.props as unknown as { text: string }).text); previous?.(vnode); };
    const ROMANCE = /attraction|long-term stability|way of loving|romance|romantic|passion|chemistry/iu;
    // Two people of each element (Aries and Leo, Taurus and Capricorn, Libra and Gemini, Cancer and Pisces), so every
    // pair of elements is met, with and without birth times, and a famous person.
    const people = [
      { name: 'Ana', birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 },
      { name: 'Luis', birthDate: '1992-08-10', time: '21:15', zone: 'America/Mexico_City', latitude: 19.4326, longitude: -99.1332 },
      { name: 'Mia', birthDate: '1985-03-25' }, { name: 'Kai', birthDate: '1979-01-05' }, { name: 'Zoe', birthDate: '1988-10-10' },
      { name: 'Ian', birthDate: '1970-06-05' }, { name: 'Eve', birthDate: '1983-07-06' }, { birthDate: '1999-03-05' },
      { famous: 'Frida Kahlo' },
    ];
    const elementLines = { friends: new Set<string>(), others: new Set<string>(), famous: new Set<string>() };
    const patternLines = new Set<string>();
    // The pair page's words about couples: every element label, the polarity lines that differ from the friends', and
    // the modality's partnership.
    const ELEMENTS = ['fire', 'earth', 'air', 'water'] as const;
    const COUPLES = [
      ...new Set(ELEMENTS.flatMap((x) => ELEMENTS.map((y) => elementInteraction(x, y).label))),
      ...[...new Set(SIGNS.flatMap((x) => SIGNS.map((y) => polarityNote(x, y))))].filter((line) => !Object.values(FRIENDSHIP_POLARITY).includes(line)),
      'partnership',
    ];
    expect(COUPLES).toContain('Steam');
    expect(COUPLES).toContain('Shared heat');
    expect(COUPLES).toContain('Both private: a quiet, deeply felt bond that needs time alone together.');
    let rendered = 0;
    try {
      for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
        const pair = { a: people[i], b: people[j] };
        for (const relationship of ['friends', 'family', 'colleagues', 'partners']) {
          const result = await executeAiTool('get_compatibility', { ...pair, relationship }, at('2026-12-08T12:00:00Z'));
          if (!result.ok || result.tool !== 'get_compatibility') throw new Error(JSON.stringify(result));
          const data = result.data as CompatibilityData;
          copied = [];
          const html = render(h(Compatibility, { data }));
          expect(copied, relationship).toHaveLength(1);
          const label = `${JSON.stringify(pair)} as ${relationship}`;
          if (relationship === 'partners') {
            // Two adults who asked for it: the score ring leads, and the score's three parts are in the fold and the copy.
            expect(html, label).toContain('class="ring"');
            expect(html, label).toContain('Attraction');
            expect(copied[0], label).toContain('long-term stability');
            // And the pair page's own words, as they have always been: its element label in the copy, its polarity line
            // and its modality note.
            if (data.signPair) {
              const [x, y] = data.signPair.signs.map((slug) => SIGNS.find((sign) => sign.slug === slug)!);
              expect(data.signPair.element, label).toEqual(elementInteraction(x.element, y.element));
              expect(data.signPair.modality, label).toEqual(modalityInteraction(x.modality, y.modality));
              expect(data.signPair.polarity, label).toBe(polarityNote(x, y));
              expect(copied[0], label).toContain(`${data.signPair.element.label}. ${data.signPair.modality.label}.`);
            }
            continue;
          }
          rendered++;
          const famous = data.a.famous || data.b.famous;
          if (data.signPair) (famous ? elementLines.famous : elementLines[relationship === 'friends' ? 'friends' : 'others']).add(data.signPair.element.note);
          // None of the pair page's words about couples, in the answer or in the copy: no "Steam", no "Shared heat", no
          // "time alone together", no "an easy partnership".
          for (const couples of COUPLES) {
            expect(JSON.stringify(data), `${label}: ${couples}`).not.toContain(couples);
            expect(copied[0], `${label}: ${couples}`).not.toContain(couples);
          }
          if (data.signPair) {
            const [x, y] = data.signPair.signs.map((slug) => SIGNS.find((sign) => sign.slug === slug)!);
            const friendsOnly = relationship === 'friends';
            // With a famous person the lines speak about the two from outside, for friends, family or colleagues alike.
            const words = (line: string, key: string) => (famous ? FAMOUS_PAIR_LINES[key] ?? line : friendsOnly ? line : FAMILY_OR_COLLEAGUES_LINES[key] ?? line);
            const elements = [x.element, y.element].sort().join('+');
            const polarities = [x.polarity, y.polarity].sort().join('+');
            const modalities = [x.modality, y.modality].sort().join('+');
            expect(data.signPair.element.note, label).toBe(words(FRIENDSHIP_ELEMENTS[elements], elements));
            expect(`${data.signPair.element.label}.`, label).toBe(data.signPair.element.note.slice(0, data.signPair.element.note.indexOf('.') + 1));
            expect(data.signPair.polarity, label).toBe(words(FRIENDSHIP_POLARITY[polarities], polarities));
            const modality = modalityInteraction(x.modality, y.modality);
            expect(data.signPair.modality, label).toEqual({ ...modality, note: (famous ? FAMOUS_PAIR_LINES[modalities] ?? modality.note : modality.note).replace('partnership', friendsOnly ? 'friendship' : 'team') });
            if (famous) for (const line of [data.signPair.element.note, data.signPair.modality.note, data.signPair.polarity]) expect(line, label).not.toMatch(/\byou\b|\byour\b|each other|\btogether\b/iu);
            // The copy names the modality alone, since the element line opens the card's fold.
            expect(copied[0], label).toContain(`\n${data.signPair.modality.label}.\n`);
            patternLines.add(data.signPair.modality.note).add(data.signPair.polarity);
          }
          // Family or colleagues are never called friends: not in the answer, on the card or in its copy.
          if (relationship !== 'friends') expect(JSON.stringify(data) + html + copied[0], label).not.toMatch(/\bfriends?\b|\bfriendship\b/iu);
          // The whole card, its fold included (a closed fold is in the markup), and its copy.
          expect(html, label).not.toMatch(ROMANCE);
          expect(copied[0], label).not.toMatch(ROMANCE);
          expect(html, label).not.toContain('class="ring"');
          expect(html, label).not.toContain('/100');
          expect(copied[0], label).not.toContain('/100');
          for (const verdict of Object.values(COMPAT_VERDICTS)) expect(html + copied[0], label).not.toContain(verdict);
          // Communication is its one score, in the meta line, and in the copy as the score's own line.
          expect(html, label).toContain(`Communication ${data.score.areas.communication} out of 100.`);
          expect(copied[0], label).toContain(friendshipScoreLine(data.score.areas.communication));
          expect(JSON.stringify(data), label).not.toMatch(/way of loving|between attraction and tension/iu);
          // No share card of the score and no pair page: the card offers neither.
          expect(html, label).not.toContain('Share the reading');
          expect(html, label).not.toContain('Read this pair');
          // A famous person is asked nothing, and nothing is celebrated with them: their next step's own offers.
          expect(data.question === undefined, label).toBe(famous);
          expect(html.includes('Ask each other:'), label).toBe(!famous);
          expect(html.includes('Rate the days ahead for a celebration together'), label).toBe(!famous);
        }
      }
    } finally {
      options.vnode = previous;
      delete globals.CARD_ART;
      delete globals.OCCASIONS_ICONS;
    }
    expect(rendered).toBe(108);
    // All ten pairs of elements were met, each in its friendship line, and for family or colleagues in the same line
    // unless it calls the two friends.
    expect([...elementLines.friends].sort()).toEqual(Object.values(FRIENDSHIP_ELEMENTS).sort());
    expect([...elementLines.others].sort()).toEqual(Object.entries(FRIENDSHIP_ELEMENTS).map(([key, line]) => FAMILY_OR_COLLEAGUES_LINES[key] ?? line).sort());
    // Frida Kahlo, a Cancer, met every element: water's four pairs in the words about a famous person.
    expect([...elementLines.famous].sort()).toEqual(['earth+water', 'fire+water', 'air+water', 'water+water'].map((key) => FAMOUS_PAIR_LINES[key]).sort());
    for (const line of Object.values(FAMILY_OR_COLLEAGUES_LINES)) {
      expect(line).not.toMatch(/\bfriends?\b|\bfriendship\b/iu);
      expect(line).not.toMatch(ROMANCE);
      expect(line).not.toMatch(DASH);
    }
    // The cardinal and mutable pairs met: partners keep their easy partnership, friends read a friendship, and family
    // or colleagues a team; two private signs are a quiet friendship for friends, and quiet and loyal for the others.
    expect(modalityInteraction('cardinal', 'mutable').note).toBe('One leads, one adapts: an easy partnership with few power struggles.');
    for (const line of [
      'One leads, one adapts: an easy friendship with few power struggles.',
      'One leads, one adapts: an easy team with few power struggles.',
      'Both private: a quiet, loyal friendship that grows with time.',
      'Both private: quiet and loyal, and closer with time.',
      'Both outgoing: active, sociable and rarely still.',
    ]) expect(patternLines, line).toContain(line);
    // Every contact line two charts can have, and every element pair, in the words friends read.
    const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    for (const a of BODIES) for (const b of BODIES) for (const aspect of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) {
      const line = friendshipContactLine(contactLine('Ana', a, 'Luis', b, aspect));
      expect(line, `${a} ${aspect} ${b}`).not.toMatch(ROMANCE);
      expect(line, `${a} ${aspect} ${b}`).not.toMatch(DASH);
    }
    expect(friendshipContactLine(contactLine('Ana', 'Venus', 'Luis', 'Mars', 'opposition'))).toBe('Ana’s warmth pulls against Luis’s drive. A strong pull that swings between rapport and tension.');
    expect(Object.keys(FRIENDSHIP_ELEMENTS)).toHaveLength(10);
    for (const line of Object.values(FRIENDSHIP_ELEMENTS)) expect(line).not.toMatch(ROMANCE);
  });

  it('leads a retrogrades card with the planet asked for, on the picture of Mercury for Mercury', async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    globals.FEATURES_ICONS = {};
    globals.CARD_ART = Object.fromEntries(FEATURE_ART.map((key: string) => [key, `https://zodiacs.org/assets/card-art/photo/${key}-1200.webp`]));
    try {
      const asked = await executeAiTool('get_retrograde_for_me', { birthDate: '1990-05-03', planets: ['Mercury'], currentZone: 'UTC' }, at('2026-12-08T12:00:00Z'));
      const all = await executeAiTool('get_retrograde_for_me', { birthDate: '1990-05-03', currentZone: 'UTC' }, at('2026-12-08T12:00:00Z'));
      if (!asked.ok || !all.ok || asked.tool !== 'get_retrograde_for_me' || all.tool !== 'get_retrograde_for_me') throw new Error(JSON.stringify([asked, all]));
      const data = asked.data as RetrogradeForMeData;
      expect(data.asked).toEqual(['Mercury']);
      expect(all.data).not.toHaveProperty('asked');
      const html = render(h(RetrogradeCard, { data, links: asked.links }));
      expect([...html.matchAll(/card-art\/photo\/([a-z-]+)-1200\.webp/gu)].map((match) => match[1])).toEqual(['mercury-retrograde']);
      expect(html).toContain('Retrogrades for you');
      // The description says how to ask for one planet.
      const listed = ((await rpc('tools/list', {})).result.tools as { name: string; description: string }[]).find((tool) => tool.name === 'get_retrograde_for_me')!;
      expect(listed.description).toContain('planets names which of Mercury, Venus and Mars to read, such as Mercury alone for a question about Mercury retrograde; without it all three are read.');
    } finally { delete globals.FEATURES_ICONS; delete globals.CARD_ART; }
  });

  it("shows an explainer about retrogrades on the retrograde pictures, Mercury's for Mercury", async () => {
    expect(explainerArt('mercury-retrograde', 'mercury retrograde')).toBe('mercury-retrograde');
    expect(explainerArt('retrogrades', 'retrogrades')).toBe('retrograde');
    expect(explainerArt('retrogrades', 'why does mercury go retrograde')).toBe('mercury-retrograde');
    expect(explainerArt('stations', 'stations')).toBe('retrograde');
    expect(explainerArt('leo', 'leo')).toBeNull();
    const globals = globalThis as unknown as Record<string, unknown>;
    globals.READINGS_ICONS = {};
    globals.CARD_ART = Object.fromEntries(['chart', 'mercury-retrograde', 'retrograde', 'leo'].map((key) => [key, `https://zodiacs.org/assets/card-art/photo/${key}-1200.webp`]));
    const picture = async (topic: string) => {
      const result = await executeAiTool('explain_astrology', { topic }, { ...at('2026-12-08T12:00:00Z'), skyEvents: true });
      if (!result.ok || result.tool !== 'explain_astrology') throw new Error(JSON.stringify(result));
      const html = render(h(Explainer, { data: result.data }));
      expect(html.match(/<h1[^>]*>([^<]*)</u)?.[1], topic).not.toBe(html.match(/<p class="verdict">([^<]*)</u)?.[1]);
      return [...html.matchAll(/card-art\/photo\/([a-z-]+)-1200\.webp/gu)].map((match) => match[1]);
    };
    try {
      expect(await picture('mercury retrograde')).toEqual(['mercury-retrograde']);
      expect(await picture('retrogrades')).toEqual(['retrograde']);
      expect(await picture('stations')).toEqual(['retrograde']);
      expect(await picture('leo')).toEqual(['leo']);
      expect(await picture('big three')).toEqual(['chart']);
    } finally { delete globals.READINGS_ICONS; delete globals.CARD_ART; }
  });

  it('loads every panel font from zodiacs.org, keeps the inline copy as a fallback, and gives the cards one-tap next steps', () => {
    for (const [name, html, faces] of [['features', FEATURES_HTML, 5], ['occasions', OCCASIONS_HTML, 5], ['readings', READINGS_HTML, 5], ['readings with nodes', READINGS_SKY_EVENTS_HTML, 5], ['horoscopes', HOROSCOPES_HTML, 5], ['chart studio', STUDIO_HTML, 3]] as const) {
      expect(html.match(/@font-face\{/gu)?.length, name).toBe(faces);
      expect(html.match(/src:url\(https:\/\/zodiacs\.org\/fonts\/[a-z0-9-]+\.woff2\) format\('woff2'\);/gu)?.length, name).toBe(faces);
      // No face names a data: URL, which a sandbox whose font-src allows only zodiacs.org reports; the fallback adds the
      // inline copy from its bytes, only for a face that fails.
      expect(html, name).not.toContain('url(data:font');
      expect(html, name).toContain('loadingerror');
      expect(html, name).toContain('new FontFace(');
    }
    for (const [name, html] of [['features', FEATURES_HTML], ['occasions', OCCASIONS_HTML], ['readings', READINGS_HTML], ['horoscopes', HOROSCOPES_HTML]] as const) {
      for (const text of ['next-chip', 'sendFollowUpMessage', 'ui/message']) expect(html, `${name} ${text}`).toContain(text);
    }
    // The horoscope picker's starter chips are as 0.7.2 made them; the sky calendar sets no font of its own.
    expect(HOROSCOPES_HTML).toMatch(/\.try-chip\{min-width:44px;min-height:44px/u);
    expect(WIDGET_HTML).not.toContain('@font-face');
    for (const piece of ['mercury-retrograde', 'retrograde', 'chart']) expect(READINGS_HTML).toContain(`https://zodiacs.org/assets/card-art/photo/${piece}-1200.webp`);
    // vercel.json gives the fonts the header a sandboxed panel needs to load them.
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    expect(vercel.headers.find((rule) => rule.source === '/fonts/(.*)')!.headers).toContainEqual({ key: 'Access-Control-Allow-Origin', value: '*' });
  });

  it('says what a card shows only for hosts that show panels, and that a friends comparison carries its question', async () => {
    expect(CARD_FACTS.startsWith('In a host that shows panels, a tool whose definition names a panel shows its answer as a Zodiacs card')).toBe(true);
    expect(CARD_FACTS).toContain('A comparison of two friends, family members or colleagues shows on its card how the two tend to interact, communication as its one score and, when neither is a famous person, one question for the two to ask each other, in question; their score contains only the communication score and its headline, so a reply about them gives no overall score, verdict, attraction or long-term stability: none is read for them.');
    expect(CARD_FACTS).not.toMatch(DASH);
    const init = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-074', version: '1' } })).result;
    expect(init.instructions).toContain(CARD_FACTS);
  });

  it('says in the description, its relationship input, the card facts and the bundled skill that a reply about friends, family or colleagues leads with how they interact and communication alone', async () => {
    type Listed = { name: string; description: string; inputSchema: { properties: Record<string, { description?: string }> } };
    const published = PUBLISHED_TOOLS.find((tool) => tool.name === 'get_compatibility') as unknown as Listed;
    const live = ((await rpc('tools/list', {})).result.tools as Listed[]).find((tool) => tool.name === 'get_compatibility')!;
    const input = published.inputSchema.properties.relationship.description!;
    expect(live.inputSchema.properties.relationship.description).toBe(input);
    const skill = readFileSync(new URL('../../plugins/zodiacs-sky/skills/explore-the-sky/SKILL.md', import.meta.url), 'utf8').replace(/\s+/gu, ' ');
    const texts = { description: published.description, live: live.description, input, cardFacts: CARD_FACTS, skill };
    // The passage that put the score and its three parts after how the two interact is gone from every one of them.
    for (const [where, text] of Object.entries(texts)) {
      expect(text, where).not.toContain('with the score and its three parts after');
      expect(text, where).not.toMatch(DASH);
    }
    // Partners, the default: the score out of 100 and its verdict first, then its three parts, the share link and the
    // invitation. Friends, family or colleagues: how the two interact, communication alone, the question when neither
    // is famous, and the score, its verdict, attraction and long-term stability left out, with no share link, pair page
    // or invitation.
    for (const where of ['description', 'live'] as const) {
      const text = texts[where];
      expect(text, where).toContain('partners, friends, family or colleagues; partners is the default when it is left out.');
      expect(text, where).toContain('For partners the answer opens with the score out of 100 and its verdict, then attraction, communication and long-term stability, and shareUrl is the link for sharing the score.');
      expect(text, where).toContain('For friends, family or colleagues the answer opens with how the two tend to interact, its one score is communication, in score.headline, and it carries one question for the two to ask each other, in question, when neither is a famous person.');
      expect(text, where).toContain("For friends, family or colleagues the tool returns only headline and communication in the score, with no overall score, verdict, attraction or long-term stability, and their answer has no shareUrl, no link to the pair's page and no invitation to a partner.");
      expect(text, where).toContain('For partners its results include a link inviting a partner to compare charts on the site.');
      expect(text.split('shareUrl is the link for sharing the score').length - 1, where).toBe(1);
    }
    expect(input).toContain('For partners the answer opens with the score out of 100 and its verdict, then attraction, communication and long-term stability, with shareUrl and a link inviting a partner.');
    expect(input).toContain('For friends, family or colleagues it opens with how the two tend to interact, its one score is communication, in score.headline');
    expect(input).toContain('a reply about them leaves out the overall score, its verdict, attraction and long-term stability, and their answer has no shareUrl, pair page link or partner invitation.');
    expect(CARD_FACTS).toContain('shows on its card how the two tend to interact, communication as its one score');
    expect(CARD_FACTS).toContain('their score contains only the communication score and its headline');
    expect(skill).toContain('Give `relationship` when they say how the two know each other: partners, friends, family or colleagues.');
    expect(skill).toContain('For partners, or when no relationship is given, lead with the compatibility score out of 100 and its verdict, then the attraction, communication and stability scores and the closest contacts.');
    expect(skill).toContain('For friends, family or colleagues, lead with how the two tend to interact and the communication score (`score.headline`) alone, then the closest contacts. The tool returns only communication and its headline in the score, so never invent or give an overall score, verdict, attraction or long-term stability for them in the reply. Give the question to ask each other only when neither is a famous person.');
    // What the answer holds agrees: friends, family or colleagues get no share link, no pair page and no invitation, and
    // their score's own line names communication alone; partners and a call with no relationship get all three.
    const pair = { a: { name: 'Ana', birthDate: '1990-05-03' }, b: { name: 'Luis', birthDate: '1992-08-10' } };
    for (const relationship of [undefined, 'partners', 'friends', 'family', 'colleagues']) {
      const result = await executeAiTool('get_compatibility', { ...pair, ...(relationship ? { relationship } : {}) }, at('2026-12-08T12:00:00Z'));
      if (!result.ok || result.tool !== 'get_compatibility') throw new Error(JSON.stringify(result));
      const data = result.data as CompatibilityData;
      const partners = !relationship || relationship === 'partners';
      expect([data.shareUrl !== null, data.pageUrl !== null, result.links.some((link) => link.title.startsWith('Invite your partner'))], String(relationship)).toEqual([partners, partners, partners]);
      expect(data.score.headline.startsWith(friendshipScoreLine(data.score.areas.communication)), String(relationship)).toBe(!partners);
    }
  });

  it('speaks about a famous person from outside, never in "you", "your" or "each other", as friends, family or colleagues', async () => {
    const RECIPROCAL = /\byou\b|\byour\b|each other|\btogether\b/iu;
    const ROMANCE = /attraction|long-term stability|way of loving|romance|romantic|passion|chemistry/iu;
    // Every pair of Sun signs, as the comparison works it out: the element, polarity and modality lines with a famous
    // person, and the same lines without one, as they were.
    for (const x of SIGNS) for (const y of SIGNS) {
      const facts = pairFacts(x.slug, y.slug);
      for (const relationship of ['friends', 'family', 'colleagues'] as const) {
        const label = `${x.slug} ${y.slug} as ${relationship}`;
        const pattern = notPartnersPattern(facts, relationship, true);
        for (const line of [pattern.element.note, pattern.polarity, pattern.modality.note]) {
          expect(line, label).not.toMatch(RECIPROCAL);
          expect(line, label).not.toMatch(ROMANCE);
          expect(line, label).not.toMatch(DASH);
        }
        // The element and polarity lines are one set for all three: none calls the two friends.
        expect(`${pattern.element.note} ${pattern.polarity}`, label).not.toMatch(/\bfriends?\b|\bfriendship\b/iu);
        expect(pattern.element.label, label).toBe(pattern.element.note.slice(0, pattern.element.note.indexOf('.')));
        expect(pattern.modality.label, label).toBe(facts.modality.label);
        const colleagues = notPartnersPattern(facts, 'colleagues', true);
        expect([pattern.element, pattern.polarity], label).toEqual([colleagues.element, colleagues.polarity]);
        // Without a famous person: the lines as they were.
        const elements = [x.element, y.element].sort().join('+');
        const polarities = [x.polarity, y.polarity].sort().join('+');
        const was = (line: string, key: string) => (relationship === 'friends' ? line : FAMILY_OR_COLLEAGUES_LINES[key] ?? line);
        expect(notPartnersPattern(facts, relationship), label).toEqual({
          element: { label: was(FRIENDSHIP_ELEMENTS[elements], elements).split('.')[0], note: was(FRIENDSHIP_ELEMENTS[elements], elements) },
          modality: { ...facts.modality, note: facts.modality.note.replace('partnership', relationship === 'friends' ? 'friendship' : 'team') },
          polarity: was(FRIENDSHIP_POLARITY[polarities], polarities),
        });
      }
    }
    expect(Object.keys(FAMOUS_PAIR_LINES).sort()).toEqual([...Object.keys(FRIENDSHIP_ELEMENTS), ...Object.keys(FRIENDSHIP_POLARITY), 'cardinal+fixed', 'fixed+mutable'].sort());
    expect(FAMOUS_PAIR_LINES['earth+water']).toBe('Listener and anchor. One listens closely and the other keeps things steady.');
    expect(FAMOUS_PAIR_LINES['earth+fire']).toBe('Quick and careful. One rushes ahead and the other checks the plan.');
    expect(FAMOUS_PAIR_LINES['fire+fire']).toBe('Full speed. Bold plans and high energy, with disagreements that pass quickly.');
    expect([FAMOUS_PAIR_LINES['day+day'], FAMOUS_PAIR_LINES['night+night'], FAMOUS_PAIR_LINES['day+night']]).toEqual([
      'Both outgoing: active, sociable energy that is rarely still.',
      'Both private: quiet, steady energy.',
      'One outgoing, one private: one talks it out and the other thinks it through.',
    ]);
    // Through the tool, a famous person on either side or both: the signs' lines from outside, and no question.
    const sides = [{ name: 'Ana', birthDate: '1990-05-03' }, { name: 'Mia', birthDate: '1985-04-05' }, { name: 'Ian', birthDate: '1970-06-05' }, { name: 'Eve', birthDate: '1983-07-06' }, { famous: 'Albert Einstein' }];
    for (const other of sides) for (const [a, b] of [[other, { famous: 'Frida Kahlo' }], [{ famous: 'Frida Kahlo' }, other]]) {
      for (const relationship of ['friends', 'family', 'colleagues']) {
        const result = await executeAiTool('get_compatibility', { a, b, relationship }, at('2026-12-08T12:00:00Z'));
        if (!result.ok) throw new Error(JSON.stringify(result));
        const data = result.data as CompatibilityData;
        const label = `${JSON.stringify([a, b])} as ${relationship}`;
        expect(data.signPair, label).not.toBeNull();
        for (const line of [data.signPair!.element.note, data.signPair!.polarity, data.signPair!.modality.note]) expect(line, label).not.toMatch(RECIPROCAL);
        expect(Object.values(FAMOUS_PAIR_LINES), label).toContain(data.signPair!.element.note);
        expect(Object.values(FAMOUS_PAIR_LINES), label).toContain(data.signPair!.polarity);
        expect(data, label).not.toHaveProperty('question');
      }
    }
  });

  it('asks colleagues about the work they share, for every pair of elements, and friends or family what it always asked', async () => {
    // A Sun in each element twice over (Aries and Leo, Taurus and Capricorn, Gemini and Libra, Cancer and Pisces).
    const BY_ELEMENT: Record<string, { birthDate: string }[]> = {
      fire: [{ birthDate: '1985-04-05' }, { birthDate: '1992-08-10' }],
      earth: [{ birthDate: '1990-05-03' }, { birthDate: '1979-01-05' }],
      air: [{ birthDate: '1970-06-05' }, { birthDate: '1988-10-10' }],
      water: [{ birthDate: '1983-07-06' }, { birthDate: '1999-03-05' }],
    };
    const FRIEND_QUESTIONS: Record<string, string> = {
      'fire+fire': 'Who starts the plan, and who finishes it?',
      'earth+fire': 'When one of you wants to move fast, what does the other need first?',
      'air+fire': 'Which idea of yours would the other turn into an adventure?',
      'fire+water': 'What does each of you need after a hard day?',
      'earth+earth': 'Which routine would you never give up, and which would you trade?',
      'air+earth': 'What plan have you talked about for years and never started?',
      'earth+water': 'What do you count on each other for without saying so?',
      'air+air': 'What is the one thing you have never said to each other?',
      'air+water': 'Do you want advice right now, or company?',
      'water+water': 'Which small kindness from the other do you remember best?',
    };
    const ELEMENTS = Object.keys(BY_ELEMENT);
    let pairs = 0;
    for (let i = 0; i < ELEMENTS.length; i++) for (let j = i; j < ELEMENTS.length; j++) {
      const key = [ELEMENTS[i], ELEMENTS[j]].sort().join('+');
      const pair = { a: BY_ELEMENT[ELEMENTS[i]][0], b: BY_ELEMENT[ELEMENTS[j]][1] };
      pairs++;
      for (const relationship of ['friends', 'family', 'colleagues']) {
        const result = await executeAiTool('get_compatibility', { ...pair, relationship }, at('2026-12-08T12:00:00Z'));
        if (!result.ok) throw new Error(JSON.stringify(result));
        const question = (result.data as { question?: string }).question!;
        expect(question, `${key} as ${relationship}`).toBe(relationship === 'colleagues' ? COLLEAGUE_QUESTIONS[key] : FRIEND_QUESTIONS[key]);
        if (relationship !== 'colleagues') continue;
        expect(question, key).not.toBe('What is the one thing you have never said to each other?');
        expect(question, key).not.toMatch(/after a hard day|each other|never said|\bfriends?\b|\bfriendship\b/iu);
        expect(question, key).not.toMatch(/\b(?:love|romance|romantic|attraction|date|partner|kiss)\b/iu);
        expect(question, key).not.toMatch(DASH);
        expect(Object.values(FRIEND_QUESTIONS), key).not.toContain(question);
      }
    }
    expect(pairs).toBe(10);
    expect(Object.keys(COLLEAGUE_QUESTIONS).sort()).toEqual(Object.keys(FRIEND_QUESTIONS).sort());
    expect(new Set(Object.values(COLLEAGUE_QUESTIONS)).size).toBe(10);
    expect(COLLEAGUE_QUESTIONS).toEqual({
      'fire+fire': 'On a shared project, who gets it started and who gets it finished?',
      'earth+fire': 'Before a deadline, who speeds up and who double-checks?',
      'air+fire': 'Which idea from the other would you most like to try first?',
      'fire+water': 'When plans change, do you want a quick heads-up or time to think it over?',
      'earth+earth': 'Which work habit would you never give up, and which would you happily drop?',
      'air+earth': 'Which idea has sat on the list for ages, and what would it take to start it?',
      'earth+water': 'What do you count on the other to handle without asking?',
      'air+air': 'Which meeting could have been a two-line message?',
      'air+water': 'When a problem comes up, do you want a fix right away or a minute to think?',
      'water+water': 'Which small kindness from the other made your week easier?',
    });
  });

  it('keeps explain_astrology, partners, a call with no relationship and friends or family without a famous person byte for byte', async () => {
    // Digests of the answers as they were before the famous-person wording and the colleagues' questions (checked on
    // the commit before them). Colleagues are held past their question, which is theirs now.
    const digest = (answers: unknown[]) => createHash('sha256').update(JSON.stringify(answers)).digest('hex');
    const explained: unknown[] = [];
    for (let i = 0; i < SIGNS.length; i++) for (let j = i; j < SIGNS.length; j++) {
      for (const topic of [`${SIGNS[i].slug} and ${SIGNS[j].slug} friendship`, `${SIGNS[i].slug} and ${SIGNS[j].slug} compatibility`]) {
        explained.push(await executeAiTool('explain_astrology', { topic }, at('2026-12-08T12:00:00Z')));
      }
    }
    const people = [{ name: 'Ana', birthDate: '1990-05-03' }, { name: 'Luis', birthDate: '1992-08-10' }, { name: 'Zoe', birthDate: '1988-10-10' }, { birthDate: '1999-03-05' }, { famous: 'Frida Kahlo' }];
    const groups: Record<string, unknown[]> = { partners: [], others: [] };
    for (const a of people) for (const b of people) {
      if (a === b) continue;
      const famous = 'famous' in a || 'famous' in b;
      for (const relationship of [undefined, 'partners', ...(famous ? [] : ['friends', 'family', 'colleagues'])]) {
        const result = await executeAiTool('get_compatibility', { a, b, ...(relationship ? { relationship } : {}) }, at('2026-12-08T12:00:00Z'));
        const kept = relationship === 'colleagues' && result.ok ? { ...result, data: { ...(result.data as object), question: undefined } } : result;
        groups[!relationship || relationship === 'partners' ? 'partners' : 'others'].push(kept);
      }
    }
    expect([explained.length, groups.partners.length, groups.others.length]).toEqual([156, 40, 36]);
    expect({ explained: digest(explained), partners: digest(groups.partners), others: digest(groups.others) }).toEqual({
      explained: '26b4fed6bd468aac43b12b7090d71aa1a57da6df6343b26771f4fd460ae1908c',
      partners: '0e1269bf203844c426684207c7d7c7e071a43e5f44b48a0c3c11112f198b5e60',
      // 0.7.4 baseline with only the four partner-only score fields removed.
      others: '9d50e2b82382a2a5c0e4e91c75d98328bdce44738be7c967e047b27f5efd021a',
    });
  });

  it('records the 0.7.4 exception in AGENTS.md, after 0.7.3 and in its words', () => {
    const agents = readFileSync(new URL('../../AGENTS.md', import.meta.url), 'utf8');
    const record = agents.match(/For 0\.7\.4, Dias approved on 2026-12-09, by delegation, [\s\S]*?\(`src\/ai-tools\/published-tools\.ts`\)\./u)?.[0].replace(/\s+/gu, ' ');
    expect(record).toBeDefined();
    expect(agents.indexOf('For 0.7.3, ')).toBeGreaterThan(0);
    expect(agents.indexOf('For 0.7.4, ')).toBeGreaterThan(agents.indexOf('For 0.7.3, '));
    expect(record).toContain(`the ${CHANGED_074.length} changes \`as074\` records in eleven of the thirteen tools`);
    expect(new Set(CHANGED_074.map((path) => path.split('.')[0])).size).toBe(11);
    for (const uri of [LEGACY_FEATURES_URIS[0], HOROSCOPE_URI, LEGACY_OCCASIONS_URIS[0], LEGACY_READINGS_URIS[0], LEGACY_READINGS_SKY_EVENTS_URIS[0], STUDIO_URI]) {
      expect(record, uri).toContain(`\`${uri.replace(/^ui:\/\/zodiacs\/|\.html$/gu, '')}\``);
    }
    for (const words of ["`check_sky_fact`'s `nextChange` and `skyAlert` description", "`get_upcoming_events`' title, description and `openai/widgetAccessible`",
      "`get_compatibility`'s optional `relationship` input and `question` output", "`get_retrograde_for_me`'s `planets` guidance and optional `asked` field", 'bundled `explore-the-sky` skill']) {
      expect(record, words).toContain(words);
    }
    expect(record).not.toMatch(DASH);
    // No email address in the record.
    expect(record).not.toContain('@');
  });

  it('ships the current packages beside every earlier one, byte for byte', () => {
    const packages = new URL('../../integrations/packages/', import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('manifest.json', packages), 'utf8')) as { packages: { name: string; version: string; file: string; bytes: number }[] };
    expect(manifest.packages.map((entry) => [entry.name, entry.version])).toEqual([['zodiacs-sky', '0.7.5'], ['zodiacs-developer', '0.3.73']]);
    for (const entry of manifest.packages) expect(statSync(new URL(entry.file, packages)).size, entry.file).toBe(entry.bytes);
    for (const earlier of ['zodiacs-developer-0.3.72.zip', 'zodiacs-developer-0.3.71.zip', 'zodiacs-developer-0.3.70.zip', 'zodiacs-sky-0.7.4.zip', 'zodiacs-developer-0.3.69.zip', 'zodiacs-sky-0.7.3.zip', 'zodiacs-developer-0.3.68.zip', 'zodiacs-sky-0.7.2.zip', 'zodiacs-developer-0.3.67.zip']) expect(existsSync(new URL(earlier, packages)), earlier).toBe(true);
  });
});

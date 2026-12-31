import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { createServer, type Server } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { AI_VERSION, FEATURES_URI, INPUT_SCHEMAS, LEGACY_FEATURES_URIS } from './contracts';
import { EMPTY_CALL_TOOLS } from './server';
import { executeAiTool } from './tools';
import { DEDICATED_FIELDS_073, FEATURES_URI_073, PUBLISHED_TOOLS, PUBLISHED_TOOLS_072, PUBLISHED_TOOLS_073, as073 } from './published-tools';
import { nextStation } from './features/sky-fact-station';
import { clockName, readsRetrogradeForYou, skyFactHeadline, skyFactNextStep, whenOn } from './features/sky-fact';
import { RETROGRADE_PLANETS } from '../lib/retrograde-for-you/reading';
import { FEATURES_HTML } from '../../integrations/generated/features.mjs';
import { ART_PIECES } from '../../scripts/build-features-panel.mjs';
import { SkyFactCard } from './features-panel/views';
import { loadPlaceTable } from './features/place-table';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * Zodiacs 0.7.3 (built on 7 December 2026 at the owner's request): the first starter prompt, "Is Mercury retrograde
 * right now?", calls check_sky_fact, which until now was one of the four tools with no Zodiacs card, so the answer
 * showed as a plain box. check_sky_fact now opens the feature cards' panel (features-v5, with features-v4 and every
 * earlier address still served), its answer carries the fact in one line, a retrograde check's next turn and one next
 * step, and its links fit the kind of check. It still needs a claim to check, so it advertises no launcher. The
 * published definition changes in three places that src/ai-tools/published-tools.ts records (as073). On 8 December
 * 2026 the owner gave the card two pictures of its own: the owner's picture of Mercury for Mercury's retrograde and
 * the site's full Moon for a Moon phase. Uploading and submitting the release wait for Dias's yes.
 * Wave 1 (still 0.7.3, no definition or panel changes) states the times of a check read with no zone on the clock the
 * assistant shares, and names the field a kind of check needs or does not take before anything is calculated.
 * 0.7.4 (./release-074.test.ts) moves the feature cards on to features-v6 and keeps features-v5 served, and records its
 * own changes to the thirteen in as074; what 0.7.3 recorded is checked here against PUBLISHED_TOOLS_073.
 */
const DASH = /[–—]/u;
const placeTable = async () => loadPlaceTable();
const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;
const ALL_ON = { occasions: true, coverage: true, personal: true, placeTable };

let server: Server;
let endpoint: string;
// The hosted event quota, as the tests set it: every count it is asked for, and its verdict.
let eventVerdict: 'allowed' | 'limited' | 'unavailable' = 'allowed';
const eventCounts: string[] = [];
beforeAll(async () => {
  const allowedHosts: string[] = [];
  // As production lists the 27 tools: every switch the live connector has on.
  const handle = createAiNodeHandler({
    de440: true,
    env: { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1', ZODIACS_YEAR_SCORE_ENABLED: '1', ZODIACS_SOLAR_RETURN_ENABLED: '1', ZODIACS_NUMEROLOGY_ENABLED: '1', ZODIACS_GOOD_DAYS_ENABLED: '1', ZODIACS_PERSONAL_TOOLS_ENABLED: '1' },
    allowedHosts, rateLimit: async () => 'allowed', atomicQuota: async (kind) => { if (kind !== 'event') return 'allowed'; eventCounts.push(kind); return eventVerdict; }, countUsage: async () => undefined,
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

describe('Zodiacs 0.7.3', () => {
  it('keeps the 0.7.3 feature cards address, features-v5, served after 0.7.4 moves the panel on, with every earlier address', async () => {
    // The artwork update keeps both features-v6 and features-v5 served.
    expect(AI_VERSION).toBe('0.7.5');
    expect(FEATURES_URI_073).toBe('ui://zodiacs/features-v5.html');
    expect(LEGACY_FEATURES_URIS[1]).toBe(FEATURES_URI_073);
    expect(LEGACY_FEATURES_URIS).toEqual(['ui://zodiacs/features-v6.html', 'ui://zodiacs/features-v5.html', 'ui://zodiacs/features-v4.html', 'ui://zodiacs/features-v3.html', 'ui://zodiacs/features-v2.html', 'ui://zodiacs/features-v1.html']);
    for (const path of ['../../plugins/zodiacs-sky/plugin.json', '../../plugins/zodiacs-sky/.claude-plugin/plugin.json', '../../plugins/zodiacs-sky/.codex-plugin/plugin.json', '../../integrations/mcp-registry/server.json']) {
      expect(JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).version, path).toBe('0.7.5');
    }
    const init = (await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'release-073', version: '1' } })).result;
    expect(init.serverInfo).toEqual({ name: 'zodiacs', version: '0.7.5' });
    const resources = ((await rpc('resources/list', {})).result.resources as { uri: string; name: string }[]);
    const uris = resources.map((resource) => resource.uri);
    expect(uris.slice(-1 - LEGACY_FEATURES_URIS.length)).toEqual([FEATURES_URI, ...LEGACY_FEATURES_URIS]);
    expect(resources.find((resource) => resource.uri === FEATURES_URI)?.name).toBe('features');
    expect(resources.find((resource) => resource.uri === 'ui://zodiacs/features-v5.html')?.name).toBe('features-legacy-5');
    expect(resources.find((resource) => resource.uri === 'ui://zodiacs/features-v4.html')?.name).toBe('features-legacy-4');
    const read = (await rpc('resources/read', { uri: FEATURES_URI })).result.contents[0];
    expect(read.text).toBe(FEATURES_HTML);
    for (const earlier of ['ui://zodiacs/features-v5.html', 'ui://zodiacs/features-v4.html']) expect((await rpc('resources/read', { uri: earlier })).result.contents[0].text, earlier).toBe(FEATURES_HTML);
    expect(read._meta['openai/ui']).toEqual({ availableDisplayModes: ['inline'], preferredDisplayMode: 'inline' });
    expect(read._meta.ui.permissions).toEqual({ clipboardWrite: {} });
  });

  it('gives check_sky_fact the feature cards panel and the readings icon, with no launcher, and keeps every other launcher as 0.7.2 set it', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; icons?: unknown; _meta?: Record<string, any> }[];
    expect(tools).toHaveLength(27);
    const fact = tools.find((tool) => tool.name === 'check_sky_fact')!;
    expect(fact._meta?.ui).toEqual({ resourceUri: FEATURES_URI, visibility: ['model', 'app'] });
    expect(fact._meta?.['openai/outputTemplate']).toBe(FEATURES_URI);
    expect(fact._meta?.['openai/ui']).toBeUndefined();
    expect(fact.icons).toEqual([{ src: 'https://zodiacs.org/assets/ai/readings.svg', mimeType: 'image/svg+xml', sizes: ['20x20'] }]);
    expect(EMPTY_CALL_TOOLS.has('check_sky_fact')).toBe(false);
    expect(tools.filter((tool) => tool._meta?.['openai/ui']).map((tool) => tool.name)).toEqual(['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_sky_calendar', 'get_chinese_zodiac']);
    // An empty call is refused, so a launcher would only fail: the tool needs a claim to check.
    expect((await rpc('tools/call', { name: 'check_sky_fact', arguments: {} })).result.isError).toBe(true);
    // The other tools of the features panel are as before; the sky tools without a card stay without one.
    for (const name of ['get_year_score', 'get_numerology', 'get_retrograde_for_me']) expect(tools.find((tool) => tool.name === name)!._meta?.ui?.resourceUri, name).toBe(FEATURES_URI);
    for (const name of ['get_sky', 'get_capabilities', 'find_birthplace']) expect(tools.find((tool) => tool.name === name)!._meta?.ui, name).toBeUndefined();
  });

  it('changes the thirteen published definitions only where 0.7.3 records it, and lists exactly them', async () => {
    const changed = PUBLISHED_TOOLS_072.flatMap((tool) => as073(tool).changed);
    expect([...changed].sort()).toEqual([
      'check_sky_fact.icons', 'check_sky_fact._meta.ui', 'check_sky_fact._meta.openai/outputTemplate',
      'check_sky_fact.outputSchema.anyOf[0].properties.data.properties.headline',
      'check_sky_fact.outputSchema.anyOf[0].properties.data.properties.nextChange',
      'check_sky_fact.outputSchema.anyOf[0].properties.data.properties.nextStep',
    ].sort());
    expect(Object.keys(DEDICATED_FIELDS_073)).toEqual(['check_sky_fact']);
    // Every other entry 0.7.3 listed is byte for byte as 0.7.2 listed it (0.7.4's own changes are as074's).
    for (const [index, tool] of PUBLISHED_TOOLS_072.entries()) {
      if (tool.name === 'check_sky_fact') continue;
      expect(JSON.stringify(PUBLISHED_TOOLS_073[index]), String(tool.name)).toBe(JSON.stringify(tool));
    }
    // check_sky_fact keeps its name, title, description, input schema and annotations, and its keys stay in the order the SDK lists a tool with a panel.
    const before = PUBLISHED_TOOLS_072.find((tool) => tool.name === 'check_sky_fact')!;
    const after = PUBLISHED_TOOLS_073.find((tool) => tool.name === 'check_sky_fact')!;
    for (const field of ['name', 'title', 'description', 'inputSchema', 'annotations']) expect(JSON.stringify(after[field]), field).toBe(JSON.stringify(before[field]));
    expect(Object.keys(after)).toEqual(['name', 'title', 'description', 'inputSchema', 'annotations', 'icons', '_meta', 'outputSchema']);
    expect(Object.keys(after._meta as object)).toEqual(['securitySchemes', 'ui', 'openai/outputTemplate']);
    // Each new field is an optional string: no answer valid before is invalid now.
    const data = (after.outputSchema as any).anyOf[0].properties.data;
    for (const field of DEDICATED_FIELDS_073.check_sky_fact.add) {
      expect(data.properties[field], field).toEqual({ type: 'string' });
      expect(data.required ?? [], field).not.toContain(field);
    }
    // The live server lists the thirteen exactly as recorded (src/ai-tools/release-060.test.ts compares them byte for
    // byte on the published route); this DE440 route names its ephemeris in each output schema and description, so the rest is compared here.
    const listed = (await rpc('tools/list', {})).result.tools as Record<string, unknown>[];
    expect(listed.slice(0, 13).map((tool) => tool.name)).toEqual(PUBLISHED_TOOLS.map((tool) => tool.name));
    const { outputSchema: _listedSchema, description: _listedDescription, ...listedFact } = listed.find((tool) => tool.name === 'check_sky_fact')!;
    const { outputSchema: _publishedSchema, description: _publishedDescription, ...publishedFact } = PUBLISHED_TOOLS.find((tool) => tool.name === 'check_sky_fact')!;
    expect(JSON.stringify(listedFact)).toBe(JSON.stringify(publishedFact));
  });

  it('answers "Is Mercury retrograde right now?" with the fact in one line, the next turn and a next step, and links that fit a retrograde', async () => {
    const result = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' }, ALL_ON, { ref: 'chatgpt' });
    if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
    expect(result.data.answer).toBe('false');
    expect(result.data.headline).toBe('Mercury is moving direct in Sagittarius, at 1.9°.');
    expect(result.data.nextChange).toBe('Its next retrograde begins at 17:36 UTC on 9 February 2027, in Pisces.');
    // Mercury moves direct, so the personal step reads its next retrograde, not one under way.
    expect(result.data.nextStep).toBe('From here, Zodiacs can show what its next retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    expect(result.links.map((link) => link.url)).toEqual(['https://zodiacs.org/retrogrades/?ref=chatgpt', 'https://zodiacs.org/sky-calendar/?ref=chatgpt', 'https://zodiacs.org/methodology/?ref=chatgpt']);
    for (const text of [result.data.headline, result.data.nextChange, result.data.nextStep]) {
      expect(text).not.toMatch(DASH);
      expect(text).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b|\b(?:get|check|find|open|explain|search|draw)_[a-z_]+\b/u);
    }
    // Right now, on the server's clock: a yes or a no, the next turn inside the engine's span, and no dashes.
    const live = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', instant: new Date().toISOString() }, ALL_ON);
    if (!live.ok || live.tool !== 'check_sky_fact') throw new Error(JSON.stringify(live));
    expect(['true', 'false']).toContain(live.data.answer);
    expect(live.data.headline).toMatch(/^Mercury is (?:retrograde|moving direct) in [A-Z][a-z]+, at \d{1,2}\.\d°\.$/u);
    expect(live.data.nextChange).toMatch(live.data.answer === 'true' ? /^It turns direct at \d{2}:\d{2} UTC on \d{1,2} [A-Z][a-z]+ \d{4}, in [A-Z][a-z]+\.$/u : /^Its next retrograde begins at \d{2}:\d{2} UTC on \d{1,2} [A-Z][a-z]+ \d{4}, in [A-Z][a-z]+\.$/u);
    expect(JSON.stringify(live.data)).not.toMatch(DASH);
    // A retrograde planet: when it turns direct, in the sign it turns in. A day in a zone: the turn on that clock, with UTC beside it.
    const retro = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', instant: '2027-02-20T12:00:00Z' }, ALL_ON);
    if (!retro.ok || retro.tool !== 'check_sky_fact') throw new Error(JSON.stringify(retro));
    expect(retro.data.answer).toBe('true');
    expect(retro.data.headline).toMatch(/^Mercury is retrograde in (?:Pisces|Aquarius), at \d{1,2}\.\d°\.$/u);
    expect(retro.data.nextChange).toBe('It turns direct at 12:32 UTC on 3 March 2027, in Aquarius.');
    expect(retro.data.nextStep).toBe('From here, Zodiacs can show what this retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    // A day on the person's own clock: the turn falls inside it, so the answer depends on the time of day, not the zone.
    const day = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: '2027-02-10', zone: 'Asia/Bangkok' }, ALL_ON);
    if (!day.ok || day.tool !== 'check_sky_fact') throw new Error(JSON.stringify(day));
    expect(day.data.answer).toBe('depends');
    expect(day.data.calculation.result.basis).toBe('local-day');
    expect(day.data.headline).toBe('Mercury turns retrograde at 00:36 Bangkok time on 10 February 2027 (17:36 UTC on 9 February), so whether it is retrograde on this date depends on the time of day.');
    expect(day.data.nextChange).toBe('It turns direct at 19:32 Bangkok time on 3 March 2027 (12:32 UTC), in Aquarius.');
    expect(day.data.nextStep).toBe('From here, Zodiacs can show what its retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    // The same turn on a date given with no zone: read in every time zone, the answer depends on the zone.
    const anyZone = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: '2027-02-09' }, ALL_ON);
    if (!anyZone.ok || anyZone.tool !== 'check_sky_fact') throw new Error(JSON.stringify(anyZone));
    expect(anyZone.data.answer).toBe('depends');
    expect(anyZone.data.calculation.result.basis).toBe('any-zone-day');
    expect(anyZone.data.headline).toBe('Mercury turns retrograde at 17:36 UTC on 9 February 2027, so whether it is retrograde on this date depends on the time zone.');
    // The Sun and the Moon never turn: the line says so, and the next step is a sign check's.
    const sun = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Sun', instant: '2026-12-07T14:00:00Z' }, ALL_ON);
    if (!sun.ok || sun.tool !== 'check_sky_fact') throw new Error(JSON.stringify(sun));
    expect(sun.data.headline).toBe('The Sun is never retrograde: it always moves forward through the signs.');
    expect(sun.data.nextChange).toBeUndefined();
    expect(sun.data.nextStep).toBe('From here, Zodiacs can list what changes in the sky this week, or show where every planet is right now.');
  });

  it('offers the reading of a retrograde in your own chart only for Mercury, Venus and Mars, worded by the answer', async () => {
    const offers = { horoscope: true, retrogradesForYou: true };
    const elsewhere = 'From here, Zodiacs can list what else changes in the sky this week, or put every retrograde in your calendar app.';
    expect(skyFactNextStep('retrograde', offers, 'Mercury', 'true')).toBe('From here, Zodiacs can show what this retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    expect(skyFactNextStep('retrograde', offers, 'Mercury', 'false')).toBe('From here, Zodiacs can show what its next retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    expect(skyFactNextStep('retrograde', offers, 'Mercury', 'depends')).toBe('From here, Zodiacs can show what its retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
    // The planets offered are the ones retrogrades for you reads, and no other.
    const planets = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    expect(planets.filter(readsRetrogradeForYou)).toEqual([...RETROGRADE_PLANETS]);
    for (const body of planets) {
      for (const answer of ['true', 'false', 'depends'] as const) {
        const step = skyFactNextStep('retrograde', offers, body, answer);
        if ((RETROGRADE_PLANETS as readonly string[]).includes(body)) expect(step, `${body} ${answer}`).toContain('in your own birth chart, from your birth date');
        else expect(step, `${body} ${answer}`).toBe(elsewhere);
      }
    }
    // Where retrogrades for you is not offered, no planet offers it.
    expect(skyFactNextStep('retrograde', { horoscope: true }, 'Mercury', 'true')).toBe(elsewhere);
    // Saturn retrograde, end to end: the step goes on to the week's sky and the calendar.
    const saturn = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Saturn', instant: '2026-12-07T14:00:00Z' }, ALL_ON);
    if (!saturn.ok || saturn.tool !== 'check_sky_fact') throw new Error(JSON.stringify(saturn));
    expect(saturn.data.answer).toBe('true');
    expect(saturn.data.headline).toBe('Saturn is retrograde in Aries, at 7.9°.');
    expect(saturn.data.nextChange).toBe('It turns direct at 23:31 UTC on 10 December 2026, in Aries.');
    expect(saturn.data.nextStep).toBe(elsewhere);
    const venus = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Venus', instant: '2026-12-07T14:00:00Z' }, ALL_ON);
    if (!venus.ok || venus.tool !== 'check_sky_fact') throw new Error(JSON.stringify(venus));
    expect(venus.data.answer).toBe('false');
    expect(venus.data.nextStep).toBe('From here, Zodiacs can show what its next retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.');
  });

  it('names a fixed-offset clock as UTC with its offset, in the line, the next turn and the card alike', async () => {
    expect(clockName('Etc/GMT-7')).toBe('UTC+07:00');
    expect(clockName('Etc/GMT+5')).toBe('UTC-05:00');
    expect(clockName('Etc/GMT-14')).toBe('UTC+14:00');
    for (const zone of ['Etc/GMT+0', 'Etc/GMT-0', 'Etc/GMT0', 'GMT0', 'Etc/GMT', 'Etc/UTC', 'UTC', 'Etc/Zulu', 'Universal']) expect(clockName(zone), zone).toBe('UTC');
    expect(clockName('Asia/Bangkok')).toBe('Bangkok time');
    expect(clockName('America/Argentina/Buenos_Aires')).toBe('Buenos Aires time');
    expect(clockName('EST5EDT')).toBe('local time');
    expect(whenOn('2027-02-09T17:36:20Z', 'Etc/GMT-7')).toBe('at 00:36 UTC+07:00 on 10 February 2027 (17:36 UTC on 9 February)');
    expect(whenOn('2027-02-09T17:36:20Z', 'Etc/GMT+0')).toBe('at 17:36 UTC on 9 February 2027');
    const fixed = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: '2027-02-10', zone: 'Etc/GMT-7' }, ALL_ON);
    if (!fixed.ok || fixed.tool !== 'check_sky_fact') throw new Error(JSON.stringify(fixed));
    expect(fixed.data.headline).toBe('Mercury turns retrograde at 00:36 UTC+07:00 on 10 February 2027 (17:36 UTC on 9 February), so whether it is retrograde on this date depends on the time of day.');
    expect(fixed.data.nextChange).toBe('It turns direct at 19:32 UTC+07:00 on 3 March 2027 (12:32 UTC), in Aquarius.');
  });

  it('finds the next station in a bounded search, and leaves the line out beyond the span the engine reads', () => {
    const started = performance.now();
    const mercury = nextStation('Mercury', new Date('2026-12-07T14:00:00Z'));
    expect(performance.now() - started).toBeLessThan(250);
    expect(mercury).toMatchObject({ type: 'retrograde', sign: 'pisces' });
    expect(mercury!.at.toISOString().slice(0, 16)).toBe('2027-02-09T17:36');
    // Venus and Mars can be two years between turns: found in the wider windows.
    expect(nextStation('Venus', new Date('2026-12-07T14:00:00Z'))).toMatchObject({ type: 'retrograde', sign: 'gemini' });
    expect(nextStation('Mars', new Date('2026-12-07T14:00:00Z'))).toMatchObject({ type: 'retrograde', sign: 'virgo' });
    expect(nextStation('Sun', new Date('2026-12-07T14:00:00Z'))).toBeNull();
    expect(nextStation('Mars', new Date('2199-11-01T00:00:00Z'))).toBeNull();
    expect(whenOn('2027-02-09T17:36:20Z', 'Asia/Bangkok')).toBe('at 00:36 Bangkok time on 10 February 2027 (17:36 UTC on 9 February)');
    expect(whenOn('2027-02-09T17:36:20Z', null)).toBe('at 17:36 UTC on 9 February 2027');
    expect(skyFactNextStep('phase', { horoscope: true }, undefined, 'true')).toBe('From here, Zodiacs can put every new and full Moon in your calendar app, or list what else changes in the sky this week.');
  });

  it('counts the search for the next turn once, and answers without it when the count is busy or unavailable', async () => {
    const instant = { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' };
    const headline = 'Mercury is moving direct in Sagittarius, at 1.9°.';
    const nextStep = 'From here, Zodiacs can show what its next retrograde touches in your own birth chart, from your birth date, or list what else changes in the sky this week.';
    // An instant check runs no search before the next turn's, so that search is counted, once. A busy or unavailable
    // count, or one that fails, leaves the next turn out; the check still answers, with its line and its next step.
    for (const verdict of ['limited', 'unavailable', 'fails'] as const) {
      const allowEvents = vi.fn(async () => { if (verdict === 'fails') throw new Error('the count is unreachable'); return verdict; });
      const result = await executeAiTool('check_sky_fact', instant, { ...ALL_ON, allowEvents });
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      expect(allowEvents, verdict).toHaveBeenCalledTimes(1);
      expect(result.data.answer, verdict).toBe('false');
      expect(result.data.headline, verdict).toBe(headline);
      expect(result.data.nextStep, verdict).toBe(nextStep);
      expect(result.data, verdict).not.toHaveProperty('nextChange');
    }
    const allowed = vi.fn(async () => 'allowed' as const);
    const counted = await executeAiTool('check_sky_fact', instant, { ...ALL_ON, allowEvents: allowed });
    if (!counted.ok || counted.tool !== 'check_sky_fact') throw new Error(JSON.stringify(counted));
    expect(allowed).toHaveBeenCalledTimes(1);
    expect(counted.data.headline).toBe(headline);
    expect(counted.data.nextChange).toBe('Its next retrograde begins at 17:36 UTC on 9 February 2027, in Pisces.');
    // A date check is counted once, before its own searches, and that count covers the next turn: never a second.
    const daily = vi.fn(async () => 'allowed' as const);
    const day = await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: '2027-02-10', zone: 'Asia/Bangkok' }, { ...ALL_ON, allowEvents: daily });
    if (!day.ok || day.tool !== 'check_sky_fact') throw new Error(JSON.stringify(day));
    expect(daily).toHaveBeenCalledTimes(1);
    expect(day.data.nextChange).toBe('It turns direct at 19:32 Bangkok time on 3 March 2027 (12:32 UTC), in Aquarius.');
    // The Sun and the Moon never turn, and a sign check looks for no turn: nothing is searched, so nothing is counted.
    const never = vi.fn(async () => 'limited' as const);
    for (const body of ['Sun', 'Moon']) {
      const result = await executeAiTool('check_sky_fact', { kind: 'retrograde', body, instant: '2026-12-07T14:00:00Z' }, { ...ALL_ON, allowEvents: never });
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      expect(result.data.headline, body).toMatch(/ is never retrograde: it always moves forward through the signs\.$/u);
      expect(result.data, body).not.toHaveProperty('nextChange');
    }
    const sign = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Mercury', sign: 'sagittarius', instant: '2026-12-07T14:00:00Z' }, { ...ALL_ON, allowEvents: never });
    expect(sign.ok).toBe(true);
    expect(never).not.toHaveBeenCalled();
  });

  it('counts an instant check\'s next turn against the hosted event quota, and answers without the line when the quota is spent', async () => {
    const check = async (args: Record<string, unknown>) => (await rpc('tools/call', { name: 'check_sky_fact', arguments: args })).result;
    try {
      eventVerdict = 'limited'; eventCounts.length = 0;
      const spent = await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' });
      expect(spent.isError).not.toBe(true);
      expect(spent.structuredContent.ok).toBe(true);
      expect(spent.structuredContent.data.headline).toBe('Mercury is moving direct in Sagittarius, at 1.9°.');
      expect(spent.structuredContent.data.nextStep).toMatch(/^From here, Zodiacs can /u);
      expect(spent.structuredContent.data).not.toHaveProperty('nextChange');
      expect(eventCounts).toEqual(['event']);
      eventVerdict = 'allowed'; eventCounts.length = 0;
      const open = await check({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' });
      expect(open.structuredContent.data.nextChange).toBe('Its next retrograde begins at 17:36 UTC on 9 February 2027, in Pisces.');
      expect(eventCounts).toEqual(['event']);
      // The Sun searches nothing, so it spends nothing.
      eventCounts.length = 0;
      const sun = await check({ kind: 'retrograde', body: 'Sun', instant: '2026-12-07T14:00:00Z' });
      expect(sun.structuredContent.ok).toBe(true);
      expect(eventCounts).toEqual([]);
    } finally { eventVerdict = 'allowed'; eventCounts.length = 0; }
  });

  it('says the fact in one line for a sign, a sign change and a Moon phase, with links that fit each', async () => {
    const sign = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Sun', sign: 'sagittarius', instant: '2026-12-07T14:00:00Z' }, ALL_ON, { ref: 'chatgpt' });
    if (!sign.ok || sign.tool !== 'check_sky_fact') throw new Error(JSON.stringify(sign));
    expect(sign.data.answer).toBe('true');
    expect(sign.data.headline).toBe('The Sun is in Sagittarius, at 15.5°.');
    expect(sign.data.nextChange).toBeUndefined();
    expect(sign.links.map((link) => link.url)).toEqual(['https://zodiacs.org/sky-calendar/?ref=chatgpt', 'https://zodiacs.org/methodology/?ref=chatgpt']);
    const moon = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Moon', sign: 'sagittarius', date: '2026-12-07', zone: 'Europe/Madrid' }, ALL_ON);
    if (!moon.ok || moon.tool !== 'check_sky_fact') throw new Error(JSON.stringify(moon));
    expect(moon.data.answer).toBe('depends');
    expect(moon.data.headline).toBe('The Moon enters Sagittarius at 16:07 Madrid time on 7 December 2026 (15:07 UTC), so whether it is in Sagittarius on this date depends on the time of day.');
    const moonAnyZone = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Moon', sign: 'sagittarius', date: '2026-12-07' }, ALL_ON);
    if (!moonAnyZone.ok || moonAnyZone.tool !== 'check_sky_fact') throw new Error(JSON.stringify(moonAnyZone));
    expect(moonAnyZone.data.headline).toBe('The Moon enters Sagittarius at 15:07 UTC on 7 December 2026, so whether it is in Sagittarius on this date depends on the time zone.');
    const between = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Moon', sign: 'scorpio', date: '2026-12-10', zone: 'Europe/Madrid' }, ALL_ON);
    if (!between.ok || between.tool !== 'check_sky_fact') throw new Error(JSON.stringify(between));
    expect(between.data.headline).toBe('The Moon is not in Scorpio on this date: it moves from Sagittarius into Capricorn.');
    const ingress = await executeAiTool('check_sky_fact', { kind: 'ingress', body: 'Sun', sign: 'libra', date: '2026-09-23', zone: 'Asia/Bangkok' }, ALL_ON, { ref: 'assistant' });
    if (!ingress.ok || ingress.tool !== 'check_sky_fact') throw new Error(JSON.stringify(ingress));
    expect(ingress.data.headline).toBe('The Sun enters Libra at 07:05 Bangkok time on 23 September 2026 (00:05 UTC).');
    expect(ingress.links.map((link) => link.url)).toEqual(['https://zodiacs.org/sky-calendar/?ref=assistant', 'https://zodiacs.org/methodology/?ref=assistant']);
    const phase = await executeAiTool('check_sky_fact', { kind: 'phase', phase: 'full', date: '2026-12-24', zone: 'Asia/Bangkok' }, ALL_ON, { ref: 'chatgpt' });
    if (!phase.ok || phase.tool !== 'check_sky_fact') throw new Error(JSON.stringify(phase));
    expect(phase.data.headline).toBe('The full Moon falls at 08:28 Bangkok time on 24 December 2026 (01:28 UTC), at 2.2° Cancer.');
    expect(phase.data.nextStep).toBe('From here, Zodiacs can put every new and full Moon in your calendar app, or list what else changes in the sky this week.');
    expect(phase.links.map((link) => link.url)).toEqual(['https://zodiacs.org/full-moon-calendar/?ref=chatgpt', 'https://zodiacs.org/sky-calendar/?ref=chatgpt', 'https://zodiacs.org/methodology/?ref=chatgpt']);
    const none = await executeAiTool('check_sky_fact', { kind: 'phase', phase: 'full', date: '2026-12-20', zone: 'Asia/Bangkok' }, ALL_ON);
    if (!none.ok || none.tool !== 'check_sky_fact') throw new Error(JSON.stringify(none));
    expect(none.data.headline).toBe('There is no full Moon on this date.');
    const depends = await executeAiTool('check_sky_fact', { kind: 'phase', phase: 'new', date: '2026-12-09' }, ALL_ON);
    if (!depends.ok || depends.tool !== 'check_sky_fact') throw new Error(JSON.stringify(depends));
    expect(depends.data.answer).toBe('depends');
    expect(depends.data.headline).toBe('The new Moon falls at 00:52 UTC on 9 December 2026, so whether it falls on this date depends on the time zone.');
    // The headline is the same function the card reads, so a cached answer without one reads the same words.
    expect(skyFactHeadline(depends.data.calculation.result as never)).toBe(depends.data.headline);
  });

  it('keeps the 0.7.3 packages beside every later and earlier one, byte for byte', () => {
    const packages = new URL('../../integrations/packages/', import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('manifest.json', packages), 'utf8')) as { packages: { name: string; version: string; file: string; bytes: number }[] };
    // The current candidates keep the earlier package pairs beside them.
    expect(manifest.packages.map((entry) => [entry.name, entry.version])).toEqual([['zodiacs-sky', '0.7.5'], ['zodiacs-developer', '0.3.73']]);
    for (const entry of manifest.packages) expect(statSync(new URL(entry.file, packages)).size, entry.file).toBe(entry.bytes);
    for (const earlier of ['zodiacs-developer-0.3.72.zip', 'zodiacs-developer-0.3.71.zip', 'zodiacs-developer-0.3.70.zip', 'zodiacs-sky-0.7.4.zip', 'zodiacs-developer-0.3.69.zip', 'zodiacs-sky-0.7.3.zip', 'zodiacs-developer-0.3.68.zip', 'zodiacs-sky-0.7.2.zip', 'zodiacs-developer-0.3.67.zip', 'zodiacs-developer-0.3.66.zip', 'zodiacs-sky-0.7.1.zip']) expect(existsSync(new URL(earlier, packages)), earlier).toBe(true);
    for (const piece of ['mercury-retrograde', 'retrograde', 'moon-phase']) expect(FEATURES_HTML).toContain(`https://zodiacs.org/assets/card-art/photo/${piece}-1200.webp`);
    expect(FEATURES_HTML).not.toContain('https://zodiacs.org/assets/card-art/photo/sky-calendar-1200.webp');
    expect(FEATURES_HTML).toContain('Copy the check');
    expect(Buffer.byteLength(JSON.stringify(FEATURES_HTML))).toBeLessThan(600_000);
  });

  it('shows Mercury\'s retrograde on the picture of Mercury, every other planet\'s on the retrograde loop and a Moon phase on the full Moon', async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    // The pictures the built panel carries, as scripts/build-features-panel.mjs inlines them.
    globals.FEATURES_ICONS = {};
    globals.CARD_ART = Object.fromEntries(ART_PIECES.map((key: string) => [key, `https://zodiacs.org/assets/card-art/photo/${key}-1200.webp`]));
    const pictureFor = async (args: Record<string, unknown>) => {
      const result = await executeAiTool('check_sky_fact', args, ALL_ON, { ref: 'assistant' });
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      const html = render(h(SkyFactCard, { data: result.data as never, links: result.links }));
      return [...html.matchAll(/card-art\/photo\/([a-z-]+)-1200\.webp/gu)].map((match) => match[1]);
    };
    try {
      expect(await pictureFor({ kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' })).toEqual(['mercury-retrograde']);
      expect(await pictureFor({ kind: 'retrograde', body: 'Mercury', instant: '2027-02-20T12:00:00Z' })).toEqual(['mercury-retrograde']);
      for (const body of ['Venus', 'Mars', 'Saturn']) expect(await pictureFor({ kind: 'retrograde', body, instant: '2026-12-07T14:00:00Z' }), body).toEqual(['retrograde']);
      expect(await pictureFor({ kind: 'phase', phase: 'full', date: '2026-12-24', zone: 'Asia/Bangkok' })).toEqual(['moon-phase']);
      expect(await pictureFor({ kind: 'phase', phase: 'new', date: '2026-12-09' })).toEqual(['moon-phase']);
    } finally {
      delete globals.FEATURES_ICONS;
      delete globals.CARD_ART;
    }
  });

  it('states a check read with no zone on the clock the assistant shares, with UTC beside it, and keeps the calculation in UTC (Wave 1)', async () => {
    const check = async (args: Record<string, unknown>, hostZone?: string) => {
      const result = await executeAiTool('check_sky_fact', args, ALL_ON, hostZone ? { hostZone } : {});
      if (!result.ok || result.tool !== 'check_sky_fact') throw new Error(JSON.stringify(result));
      return result.data;
    };
    const instant = { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' };
    // "Is Mercury retrograde right now?" from Bangkok: the next turn on the Bangkok clock, UTC beside it.
    const bangkok = await check(instant, 'Asia/Bangkok');
    const plain = await check(instant);
    expect(bangkok.headline).toBe('Mercury is moving direct in Sagittarius, at 1.9°.');
    expect(bangkok.nextChange).toBe('Its next retrograde begins at 00:36 Bangkok time on 10 February 2027 (17:36 UTC on 9 February), in Pisces.');
    expect(bangkok.nextStep).toBe(plain.nextStep);
    // Display only: the verdict, the calculation, its UTC instants and its receipt are what they are without the clock.
    expect(bangkok.answer).toBe(plain.answer);
    expect(JSON.stringify(bangkok.calculation)).toBe(JSON.stringify(plain.calculation));
    expect((bangkok.calculation.result as { fact: { zone: string | null } }).fact.zone).toBeNull();
    expect(JSON.stringify(bangkok)).not.toContain('Asia/Bangkok');
    // A date with no zone is still read in every time zone; the turn is stated on the person's clock.
    const anyZone = await check({ kind: 'retrograde', body: 'Mercury', date: '2027-02-09' }, 'Asia/Bangkok');
    expect(anyZone.calculation.result.basis).toBe('any-zone-day');
    expect(anyZone.headline).toBe('Mercury turns retrograde at 00:36 Bangkok time on 10 February 2027 (17:36 UTC on 9 February), so whether it is retrograde on this date depends on the time zone.');
    expect(anyZone.nextChange).toBe('It turns direct at 19:32 Bangkok time on 3 March 2027 (12:32 UTC), in Aquarius.');
    expect((await check({ kind: 'phase', phase: 'new', date: '2026-12-09' }, 'Asia/Bangkok')).headline).toBe('The new Moon falls at 07:52 Bangkok time on 9 December 2026 (00:52 UTC), so whether it falls on this date depends on the time zone.');
    expect((await check({ kind: 'sign', body: 'Moon', sign: 'sagittarius', date: '2026-12-07' }, 'America/New_York')).headline).toBe('The Moon enters Sagittarius at 10:07 New York time on 7 December 2026 (15:07 UTC), so whether it is in Sagittarius on this date depends on the time zone.');
    // A zone the person gives wins over the assistant's.
    const madrid = { kind: 'retrograde', body: 'Mercury', date: '2027-02-10', zone: 'Europe/Madrid' };
    expect(JSON.stringify(await check(madrid, 'Asia/Bangkok'))).toBe(JSON.stringify(await check(madrid)));
    // A name the zone list does not know, or a UTC clock, leaves the lines exactly as without one; a name is read in any case.
    for (const hostZone of ['Not/AZone', 'Etc/UTC', 'UTC']) expect(JSON.stringify(await check(instant, hostZone)), hostZone).toBe(JSON.stringify(plain));
    expect((await check(instant, 'asia/bangkok')).nextChange).toBe(bangkok.nextChange);
    // Through the server: ChatGPT's userLocation time zone reaches the lines the card and the reply read.
    const shared = (await rpc('tools/call', { name: 'check_sky_fact', arguments: instant, _meta: { 'openai/userLocation': { timezone: 'Asia/Bangkok' } } })).result;
    expect(shared.structuredContent.data.nextChange).toBe(bangkok.nextChange);
    expect(shared.content[0].text).toBe(JSON.stringify(shared.structuredContent));
    for (const text of [bangkok.headline, bangkok.nextChange, anyZone.headline, anyZone.nextChange]) expect(text).not.toMatch(DASH);
  });

  it('names the field a kind of check needs or does not take before calculating, with the published input schema unchanged (Wave 1)', async () => {
    const issues = (args: Record<string, unknown>) => {
      const parsed = INPUT_SCHEMAS.check_sky_fact.safeParse(args);
      return parsed.success ? [] : parsed.error.issues.map((issue) => [issue.code, issue.path.join('.'), issue.message]);
    };
    // Every combination the compute API takes passes.
    for (const args of [
      { kind: 'sign', body: 'Moon', sign: 'leo', instant: '2026-12-07T14:00:00Z' }, { kind: 'retrograde', body: 'Mercury', date: '2027-02-10', zone: 'Asia/Bangkok' },
      { kind: 'ingress', body: 'Sun', sign: 'libra', date: '2026-09-23' }, { kind: 'phase', phase: 'full', date: '2026-12-24' },
      // An instant with a zone is still taken: the tool drops the zone, as before.
      { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z', zone: 'Asia/Bangkok' },
    ]) expect(issues(args), JSON.stringify(args)).toEqual([]);
    // Each kind names what it needs, and what it does not take.
    expect(issues({ kind: 'sign', body: 'Moon', instant: '2026-12-07T14:00:00Z' })).toEqual([['custom', 'sign', 'sign is required.']]);
    expect(issues({ kind: 'sign', sign: 'leo', instant: '2026-12-07T14:00:00Z' })).toEqual([['custom', 'body', 'body is required.']]);
    expect(issues({ kind: 'retrograde', instant: '2026-12-07T14:00:00Z' })).toEqual([['custom', 'body', 'body is required.']]);
    expect(issues({ kind: 'retrograde', body: 'Mercury', sign: 'leo', instant: '2026-12-07T14:00:00Z' })).toEqual([['custom', 'sign', 'A retrograde check takes no sign.']]);
    expect(issues({ kind: 'ingress', body: 'Sun', phase: 'full', date: '2026-09-23' })).toEqual([['custom', 'sign', 'sign is required.'], ['custom', 'phase', 'An ingress check takes no phase.']]);
    expect(issues({ kind: 'phase', body: 'Moon', sign: 'leo', date: '2026-12-24' })).toEqual([['custom', 'body', 'A Moon phase check takes no body.'], ['custom', 'sign', 'A Moon phase check takes no sign.'], ['custom', 'phase', 'phase is required.']]);
    // A kind the schema does not know is refused by its enum alone, and nothing from the request is repeated.
    expect(issues({ kind: 'private-canary', body: 'Moon', date: '2026-12-24' }).map(([code, path]) => [code, path])).toEqual([['invalid_value', 'kind']]);
    // Called directly, the refusal keeps its code and names every field at once.
    expect(await executeAiTool('check_sky_fact', { kind: 'phase', phase: 'full', body: 'Moon', date: '2026-12-24' }, ALL_ON)).toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'A Moon phase check takes no body.' } });
    expect(await executeAiTool('check_sky_fact', { kind: 'ingress', date: '2026-09-23' }, ALL_ON)).toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'body is required. sign is required.' } });
    // Through the hosted server: the schema refusal names the field, echoes no value and calculates nothing.
    eventCounts.length = 0;
    const hosted = (await rpc('tools/call', { name: 'check_sky_fact', arguments: { kind: 'retrograde', body: 'Mercury', sign: 'leo', date: '2027-02-10' } })).result;
    expect(hosted.isError).toBe(true);
    expect(hosted.structuredContent).toMatchObject({ ok: false, tool: 'check_sky_fact', error: { code: 'invalid-arguments', message: 'A retrograde check takes no sign.' } });
    expect(eventCounts).toEqual([]);
    const canary = (await rpc('tools/call', { name: 'check_sky_fact', arguments: { kind: 'phase', phase: 'full', body: 'Moon', date: '2026-12-24', zone: 'Private/Canary' } })).result;
    expect(JSON.stringify(canary)).not.toMatch(/Private\/Canary|private-canary/iu);
    // The refinement adds nothing to the published input schema: the live listing is the recorded one, byte for byte.
    const listed = ((await rpc('tools/list', {})).result.tools as { name: string; inputSchema: unknown }[]).find((tool) => tool.name === 'check_sky_fact')!;
    expect(JSON.stringify(listed.inputSchema)).toBe(JSON.stringify(PUBLISHED_TOOLS.find((tool) => tool.name === 'check_sky_fact')!.inputSchema));
  });
});

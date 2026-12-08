import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createAiNodeHandler } from './http';
import { loadPlaceTable } from './features/place-table';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * How much each answer carries (Wave 1). One ordinary call per tool production offers goes through the hosted server
 * with production's switches, and its structured content must stay within that tool's ceiling: about 8% above what it
 * measured on 8 December 2026, so an answer that grows by more fails here at once. get_horoscope reads the committed
 * window, which the Daily Sky moves every day, so its ceiling allows 12% above the longest of the window's 36 readings
 * that day. Raise a ceiling on purpose, in the change that makes an answer longer, never to quiet this test.
 *
 * The text is the structured content serialized, as the MCP specification asks of a tool that returns structured
 * content: a host that shows no panel reads that text as the answer, so the two stay one answer, byte for byte.
 * Every date and birth date here is made up; the clock is fixed, so each answer is the same on every run.
 */
const CEILINGS: Readonly<Record<string, number>> = {
  get_capabilities: 11750, // 10847 bytes on 8 December 2026
  get_sky: 7400, // 6837
  get_upcoming_events: 7200, // 6636
  check_sky_fact: 5800, // 5361
  get_horoscope: 3000, // 2434 to 2678 across the window's twelve signs and three days
  open_chart_studio: 350, // 314
  get_occasion_sky: 3150, // 2878
  get_life_milestones: 5900, // 5462
  get_compatibility: 5100, // 4679
  find_chart_twins: 3650, // 3364
  get_famous_chart: 2200, // 2026
  get_birthday: 2250, // 2063
  get_sky_calendar: 1800, // 1636
  get_natal_chart: 9500, // 8771
  get_horoscope_period: 5900, // 5443
  get_chinese_zodiac: 2750, // 2503
  get_personal_transits: 13950, // 12876
  explain_astrology: 2050, // 1887
  find_birthplace: 650, // 592
  get_year_score: 3900, // 3568
  get_solar_return: 2150, // 1947
  get_numerology: 2400, // 2211
  find_good_days: 5600, // 5156
  get_vedic_signs: 2050, // 1879
  get_retrograde_for_me: 9250, // 8543
  get_astrocartography: 24250, // 22411
  get_personal_day: 2800, // 2547
};

const birth = { birthDate: '1990-05-03' };
const CALLS: Readonly<Record<string, Record<string, unknown>>> = {
  get_capabilities: {},
  get_sky: { instant: '2026-12-08T12:00:00Z' },
  get_upcoming_events: { from: '2026-12-08T00:00:00Z', to: '2026-12-15T00:00:00Z' },
  check_sky_fact: { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' },
  get_horoscope: { sign: 'leo' },
  open_chart_studio: {},
  get_occasion_sky: { occasion: 'wedding', date: '2027-06-12', time: '17:00', zone: 'Europe/Rome', latitude: 43.77, longitude: 11.26, place: 'Florence, Italy' },
  get_life_milestones: birth,
  get_compatibility: { a: birth, b: { birthDate: '1992-08-10' } },
  find_chart_twins: birth,
  get_famous_chart: { name: 'Frida Kahlo' },
  get_birthday: birth,
  get_sky_calendar: {},
  get_natal_chart: { ...birth, time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 },
  get_horoscope_period: { sign: 'leo', period: 'month', date: '2026-12-08' },
  get_chinese_zodiac: birth,
  get_personal_transits: birth,
  explain_astrology: { topic: 'mercury retrograde' },
  find_birthplace: { place: 'Lisbon' },
  get_year_score: birth,
  get_solar_return: birth,
  get_numerology: birth,
  find_good_days: { goal: 'launch', from: '2027-01-01', to: '2027-01-31' },
  get_vedic_signs: birth,
  get_retrograde_for_me: birth,
  get_astrocartography: { ...birth, time: '08:30', zone: 'Europe/Madrid' },
  get_personal_day: { ...birth, date: '2026-12-08' },
};

const FIXED_NOW = new Date('2026-12-08T12:00:00Z');
// The daily horoscope reads the committed window on its own day.
const WINDOW_NOW = new Date(`${(committedWindow as HoroscopeWindow).generatedFor}T05:00:00Z`);
let clock = FIXED_NOW;
let server: Server;
let endpoint: string;
beforeAll(async () => {
  const allowedHosts: string[] = [];
  // As production lists its 27 tools (src/ai-tools/release-073.test.ts).
  const handle = createAiNodeHandler({
    de440: true,
    env: { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1', ZODIACS_YEAR_SCORE_ENABLED: '1', ZODIACS_SOLAR_RETURN_ENABLED: '1', ZODIACS_NUMEROLOGY_ENABLED: '1', ZODIACS_GOOD_DAYS_ENABLED: '1', ZODIACS_PERSONAL_TOOLS_ENABLED: '1' },
    allowedHosts, rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed', countUsage: async () => undefined,
    dependencies: { now: () => clock, horoscopeWindow: async () => committedWindow as HoroscopeWindow, horoscopeMonths: async () => committedMonths, horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram, placeTable: async () => loadPlaceTable() },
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

describe('answer size (Wave 1)', () => {
  it('has a call and a ceiling for every tool production offers, and no other', async () => {
    const listed = ((await rpc('tools/list', {})).result.tools as { name: string }[]).map((tool) => tool.name);
    expect(listed).toHaveLength(27);
    expect([...listed].sort()).toEqual(Object.keys(CEILINGS).sort());
    expect(Object.keys(CALLS).sort()).toEqual(Object.keys(CEILINGS).sort());
  });

  it('keeps each answer within its ceiling, with the text the structured content serialized', async () => {
    const over: string[] = [];
    for (const [tool, args] of Object.entries(CALLS)) {
      clock = tool === 'get_horoscope' ? WINDOW_NOW : FIXED_NOW;
      const result = (await rpc('tools/call', { name: tool, arguments: args })).result;
      expect(result.isError, `${tool}: ${JSON.stringify(result.structuredContent?.error)}`).toBe(false);
      expect(result.structuredContent, tool).toMatchObject({ ok: true, tool });
      // One text block, the structured content serialized: the same answer for a host that shows no panel.
      expect(result.content, tool).toEqual([{ type: 'text', text: JSON.stringify(result.structuredContent) }]);
      const bytes = Buffer.byteLength(JSON.stringify(result.structuredContent), 'utf8');
      if (bytes > CEILINGS[tool]) over.push(`${tool}: ${bytes} bytes, ceiling ${CEILINGS[tool]}`);
    }
    clock = FIXED_NOW;
    expect(over).toEqual([]);
  }, 120_000);
});

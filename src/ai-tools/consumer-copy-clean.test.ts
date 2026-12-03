import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createAiNodeHandler } from './http';
import { executeAiTool, type AiDependencies } from './tools';
import { EXPLAIN_TOPICS, NUMEROLOGY_POINTER, TAROT_POINTER } from './features/explain';
import { HOROSCOPE_DISCLOSURE } from './horoscope/reading';
import { loadPlaceTable } from './features/place-table';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

const TOOL_NAME = /\b(?:get|check|find|open|explain|search|draw)_[a-z_]+\b/u;
const ASSISTANT_ORDER = /\bSay so plainly\b|\bChoose one of the listed topics\b|\bor answer without Zodiacs\b|\band say that it is\b/iu;
const DASH = /[–—]/u;

const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;
const placeTable = async () => loadPlaceTable();

const FIXED_NOW = () => new Date('2026-12-03T12:00:00.000Z');

const baseDependencies: AiDependencies = {
  occasions: true,
  coverage: true,
  yearScore: true,
  solarReturn: true,
  numerology: true,
  goodDays: true,
  personal: true,
  horoscopeWindow: window,
  horoscopeMonths: months,
  horoscopeProgram: program,
  placeTable,
  now: FIXED_NOW,
};

function consumerStringsOf(result: unknown): string[] {
  if (!result || typeof result !== 'object') return [];
  const envelope = result as { links?: { title?: string }[]; data?: Record<string, unknown>; error?: { message?: string } };
  const out: string[] = [];
  for (const link of envelope.links ?? []) {
    if (typeof link.title === 'string') out.push(link.title);
  }
  if (typeof envelope.error?.message === 'string') out.push(envelope.error.message);
  const data = envelope.data;
  if (!data) return out;
  for (const key of ['disclosure', 'note', 'message', 'summary', 'verdict'] as const) {
    if (typeof data[key] === 'string') out.push(data[key]);
  }
  for (const key of ['notes', 'unknown', 'paragraphs'] as const) {
    const list = data[key];
    if (Array.isArray(list)) {
      for (const item of list) {
        if (typeof item === 'string') out.push(item);
        else if (item && typeof item === 'object' && typeof (item as { text?: unknown }).text === 'string') {
          out.push((item as { text: string }).text);
        }
      }
    }
  }
  const personal = data.personal as { note?: unknown } | undefined;
  if (typeof personal?.note === 'string') out.push(personal.note);
  const reading = data.reading as { paragraphs?: { text?: unknown; heading?: unknown }[] } | undefined;
  for (const paragraph of reading?.paragraphs ?? []) {
    if (typeof paragraph.heading === 'string') out.push(paragraph.heading);
    if (typeof paragraph.text === 'string') out.push(paragraph.text);
  }
  return out;
}

describe('consumer-visible tool copy stays free of internal tool names and assistant orders', () => {
  it('emits no internal tool names or assistant directives across every live consumer tool', async () => {
    const today = (committedWindow as { generatedFor: string }).generatedFor;
    const calls = [
      ['get_sky', {}],
      ['get_upcoming_events', {}],
      ['check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: today, zone: 'Asia/Bangkok' }],
      ['get_horoscope', { sign: 'leo', period: 'day', focus: 'general', zone: 'Asia/Bangkok' }],
      ['get_horoscope', { sign: 'leo', period: 'day', focus: 'love', birthDate: '2010-05-10', zone: 'Asia/Bangkok' }],
      ['get_horoscope', { sign: 'leo', period: 'week', birthDate: '1992-07-15', birthTime: '14:30', birthZone: 'Europe/London', zone: 'Asia/Bangkok' }],
      ['open_chart_studio', {}],
      ['get_occasion_sky', { occasion: 'wedding', date: '2027-09-18', time: '16:30', zone: 'Europe/Lisbon', latitude: 38.7223, longitude: -9.1393, place: 'Lisbon, Portugal' }],
      ['get_life_milestones', { birthDate: '1992-07-15' }],
      ['get_compatibility', { a: { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }, b: { birthDate: '1994-03-22', time: '09:15', zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 } }],
      ['find_chart_twins', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London' }],
      ['get_famous_chart', { name: 'Frida Kahlo' }],
      ['get_birthday', { birthDate: '1992-07-15' }],
      ['get_sky_calendar', {}],
      ['get_natal_chart', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, place: 'London, UK' }],
      ['get_natal_chart', { birthDate: '1990-10-24', zone: 'Asia/Tokyo' }],
      ['get_horoscope_period', { sign: 'leo', period: 'week', focus: 'general' }],
      ['get_horoscope_period', { sign: 'leo', period: 'month', date: today }],
      ['get_chinese_zodiac', { birthDate: '1992-07-15' }],
      ['get_personal_transits', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_personal_transits', { birthDate: '1992-07-15', mode: 'year-ahead' }],
      ['find_birthplace', { place: 'London', country: 'United Kingdom' }],
      ['get_year_score', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_solar_return', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_numerology', { birthDate: '1992-07-15', name: 'Alex Mercer' }],
      ['find_good_days', { goal: 'launch', from: '2026-12-10', to: '2027-01-10' }],
      ['get_vedic_signs', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_retrograde_for_me', { birthDate: '1992-07-15', planets: ['Mercury'], currentZone: 'Asia/Bangkok' }],
      ['get_astrocartography', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_personal_day', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, currentZone: 'Asia/Bangkok' }],
    ] as const;

    for (const skyEvents of [false, true]) {
      const deps: AiDependencies = { ...baseDependencies, skyEvents, tarot: true, tarotPage: true };
      for (const [tool, args] of calls) {
        const result = await executeAiTool(tool, args, deps);
        expect(result.ok, `${tool} (skyEvents=${skyEvents})`).toBe(true);
        for (const text of consumerStringsOf(result)) {
          expect(text, `${tool} (skyEvents=${skyEvents}): ${text}`).not.toMatch(TOOL_NAME);
          expect(text, `${tool} (skyEvents=${skyEvents}): ${text}`).not.toMatch(ASSISTANT_ORDER);
        }
      }
      if (skyEvents) {
        const events = await executeAiTool('search_sky_events', { from: '2026-12-01', to: '2027-06-01' }, deps);
        expect(events.ok).toBe(true);
        for (const text of consumerStringsOf(events)) {
          expect(text, `search_sky_events: ${text}`).not.toMatch(TOOL_NAME);
          expect(text, `search_sky_events: ${text}`).not.toMatch(ASSISTANT_ORDER);
        }
      }
      for (const topic of [
        ...EXPLAIN_TOPICS,
        ...(skyEvents ? ['chiron', 'house-systems', 'stations', 'new-and-full-moons', 'ingresses', 'void-of-course-moon', 'eclipses', 'lunar-nodes'] : []),
        'numerology',
        'tarot',
        'horary',
        'quantum entanglement',
        'Moon in the 13th house',
      ]) {
        const explained = await executeAiTool('explain_astrology', { topic }, deps);
        expect(explained.ok, `explain_astrology(${topic})`).toBe(true);
        for (const text of consumerStringsOf(explained)) {
          expect(text, `explain_astrology(${topic}, skyEvents=${skyEvents}): ${text}`).not.toMatch(TOOL_NAME);
          expect(text, `explain_astrology(${topic}, skyEvents=${skyEvents}): ${text}`).not.toMatch(ASSISTANT_ORDER);
          expect(text, `explain_astrology(${topic}, skyEvents=${skyEvents}): ${text}`).not.toMatch(DASH);
        }
      }
    }
  }, 20_000);

  it('preserves horoscope disclosure, Reading confidence labels, and separate-tradition notices', async () => {
    const horoscope = await executeAiTool('get_horoscope', { sign: 'leo', period: 'day', focus: 'general', zone: 'Asia/Bangkok' }, baseDependencies);
    expect(horoscope.ok).toBe(true);
    if (!horoscope.ok || horoscope.tool !== 'get_horoscope') throw new Error('unexpected');
    expect((horoscope.data as { disclosure: string }).disclosure).toBe(`${HOROSCOPE_DISCLOSURE} Reading confidence 40%.`);

    const week = await executeAiTool('get_horoscope', { sign: 'leo', period: 'week', birthDate: '1992-07-15', birthTime: '14:30', birthZone: 'Europe/London', zone: 'Asia/Bangkok' }, baseDependencies);
    expect(week.ok).toBe(true);
    if (!week.ok || week.tool !== 'get_horoscope') throw new Error('unexpected');
    expect((week.data as { personal?: { note: string } }).personal?.note).toMatch(/Reading confidence \d+%\.$/u);
    expect((week.data as { personal?: { note: string } }).personal?.note).not.toMatch(TOOL_NAME);

    expect(NUMEROLOGY_POINTER).toContain('separate tradition from astrology');
    expect(NUMEROLOGY_POINTER).toContain('not astrology');
    expect(NUMEROLOGY_POINTER).not.toMatch(TOOL_NAME);
    expect(TAROT_POINTER).toContain('separate practice from astrology');
    expect(TAROT_POINTER).toContain('not astrology');
    expect(TAROT_POINTER).not.toMatch(TOOL_NAME);

    const minorCompat = await executeAiTool(
      'get_compatibility',
      { a: { birthDate: '2010-05-10' }, b: { birthDate: '1994-03-22' } },
      baseDependencies,
    );
    expect(minorCompat.ok).toBe(false);
    if (minorCompat.ok) throw new Error('unexpected');
    expect(minorCompat.error.message).toContain('for two adults');
    expect(minorCompat.error.message).not.toMatch(TOOL_NAME);
    expect(minorCompat.error.message).not.toMatch(DASH);
  });
});

describe('hosted 27-tool de440 contract stays intact for zero-resubmission copy changes', () => {
  let server: Server;
  let endpoint: string;

  beforeAll(async () => {
    const allowedHosts: string[] = [];
    const handle = createAiNodeHandler({
      de440: true,
      env: {
        ZODIACS_MCP_ENABLED: '1',
        ZODIACS_OCCASIONS_ENABLED: '1',
        ZODIACS_COVERAGE_ENABLED: '1',
        ZODIACS_YEAR_SCORE_ENABLED: '1',
        ZODIACS_SOLAR_RETURN_ENABLED: '1',
        ZODIACS_NUMEROLOGY_ENABLED: '1',
        ZODIACS_GOOD_DAYS_ENABLED: '1',
        ZODIACS_PERSONAL_TOOLS_ENABLED: '1',
      },
      allowedHosts,
      rateLimit: async () => 'allowed',
      atomicQuota: async () => 'allowed',
      countUsage: async () => undefined,
      dependencies: { horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program, placeTable },
    });
    server = createServer((req, res) => { void handle(req, res); });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
    allowedHosts.push(host);
    endpoint = `http://${host}/mcp`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function rpc(method: string, params: unknown) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const text = await response.text();
    return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text);
  }

  it('advertises all 27 DE440 tools cleanly and delivers clean horoscope disclosure over MCP', async () => {
    const list = (await rpc('tools/list', {})).result.tools as { name: string }[];
    expect(list).toHaveLength(27);
    const call = (await rpc('tools/call', { name: 'get_horoscope', arguments: { sign: 'leo', period: 'day', focus: 'general', zone: 'Asia/Bangkok' } })).result;
    expect(call.structuredContent.data.disclosure).toBe(`${HOROSCOPE_DISCLOSURE} Reading confidence 40%.`);
    expect(call.structuredContent.data.disclosure).not.toMatch(TOOL_NAME);
    expect(call._meta['zodiacs/horoscope'].disclosure).toBe(HOROSCOPE_DISCLOSURE);
  });
});

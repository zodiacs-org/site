import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { createAiNodeHandler } from './http';
import { executeAiTool, type AiDependencies } from './tools';
import { EXPLAIN_TOPICS, NUMEROLOGY_POINTER, TAROT_POINTER } from './features/explain';
import { HOROSCOPE_DISCLOSURE } from './horoscope/reading';
import { CONFIDENCE_MEANING } from './server-tone';
import { loadPlaceTable } from './features/place-table';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

const TOOL_NAME = /\b(?:get|check|find|open|explain|search|draw)_[a-z_]+\b|\btools\/list\b|\bplaceIds\b/u;
const ASSISTANT_ORDER = /\bSay so plainly\b|\bChoose one of the listed topics\b|\bor answer without Zodiacs\b|\band say that it is\b|\bDo not frame\b|\bDo not send\b|\bPass the latitude\b|\bAsk which one is meant\b|\bask for the birth date\b|\bwith the word friendship\b/iu;
const DASH = /[–—]/u;
const FORBIDDEN_SURFACE = /\b(?:crypto(?:currency)?|bitcoin|blockchain|nft|wallet)\b/iu;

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

/** Recursively collects all consumer-visible strings (skipping URLs, IDs, ISO timestamps, and engine receipts). */
function consumerStringsOf(result: unknown): string[] {
  const out: string[] = [];
  const SKIP_KEYS = new Set(['schema', 'tool', 'query', 'asked', 'url', 'pageUrl', 'shareUrl', 'cardUrl', 'directoryUrl', 'feedUrl', 'webcalUrl', 'id', 'slug', 'engine', 'receipt', 'ephemeris', 'conventions', 'version', 'code', 'zone', 'timeZone', 'birthZone', 'currentZone', 'utc', 'instantUtc', 'exactUtc', 'exactAt', 'middayUtc', 'anchorDate', 'published', 'generatedFor']);
  function walk(value: unknown, key?: string) {
    if (key && SKIP_KEYS.has(key)) return;
    if (typeof value === 'string') {
      if (value.startsWith('https://') || value.startsWith('webcal://') || value.startsWith('ui://')) return;
      out.push(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) walk(v, k);
    }
  }
  walk(result);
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
      ['get_horoscope_period', { sign: 'leo', period: 'week', focus: 'love' }],
      ['get_horoscope_period', { sign: 'leo', period: 'month', date: today }],
      ['get_chinese_zodiac', { birthDate: '1992-07-15' }],
      ['get_chinese_zodiac', { year: 1990 }],
      ['get_personal_transits', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_personal_transits', { birthDate: '1992-07-15', mode: 'year-ahead' }],
      ['find_birthplace', { place: 'London', country: 'United Kingdom' }],
      ['get_year_score', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_solar_return', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_numerology', { birthDate: '1992-07-15', name: 'Alex Mercer' }],
      ['find_good_days', { goal: 'launch', from: '2026-12-10', to: '2027-01-10' }],
      ['get_vedic_signs', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }],
      ['get_retrograde_for_me', { birthDate: '1992-07-15', planets: ['Mercury'], currentZone: 'Asia/Bangkok' }],
      ['get_astrocartography', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, cities: ['Udaipur, Rajasthan, India', 'London, Scotland'] }],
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
  }, 60_000);

  it('preserves horoscope disclosure, Reading confidence labels, and separate-tradition notices', async () => {
    const horoscope = await executeAiTool('get_horoscope', { sign: 'leo', period: 'day', focus: 'general', zone: 'Asia/Bangkok' }, baseDependencies);
    expect(horoscope.ok).toBe(true);
    if (!horoscope.ok || horoscope.tool !== 'get_horoscope') throw new Error('unexpected');
    expect((horoscope.data as { disclosure: string }).disclosure).toBe(`${HOROSCOPE_DISCLOSURE} Reading confidence 40%: this reading uses the Sun sign alone, and the number says ${CONFIDENCE_MEANING}.`);

    const launcher = await executeAiTool('get_horoscope', {}, baseDependencies);
    expect(launcher.ok).toBe(true);
    if (!launcher.ok || launcher.tool !== 'get_horoscope') throw new Error('unexpected');
    expect((launcher.data as { disclosure: string }).disclosure).toBe(HOROSCOPE_DISCLOSURE);

    const minorRetro = await executeAiTool('get_retrograde_for_me', { birthDate: '2010-05-10', time: '09:00', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, planets: ['Mercury', 'Venus', 'Mars'] }, baseDependencies);
    expect(minorRetro.ok).toBe(true);
    if (!minorRetro.ok || minorRetro.tool !== 'get_retrograde_for_me') throw new Error('unexpected');
    const retroData = minorRetro.data as { periods: unknown; summary: string };
    expect(JSON.stringify({ periods: retroData.periods, summary: retroData.summary })).not.toMatch(/\b(?:partnership|relationships|children|romance|romantic|attraction|intimacy)\b/iu);

    const kiritimatiCutoff = await executeAiTool('get_compatibility', { a: { birthDate: '2008-12-03' }, b: { birthDate: '1994-03-22' } }, { ...baseDependencies, now: () => new Date('2026-12-03T05:00:00.000Z') });
    expect(kiritimatiCutoff.ok).toBe(false);

    for (const topic of ['bitcoin timing', 'lottery numbers', 'medical astrology', 'election forecast', 'daily reminder']) {
      const reply = await executeAiTool('explain_astrology', { topic }, baseDependencies);
      expect(reply.ok).toBe(true);
      const strings = consumerStringsOf(reply).join(' ');
      expect(strings, topic).toContain('Zodiacs does not');
      expect(strings, topic).not.toMatch(FORBIDDEN_SURFACE);
      expect(strings, topic).not.toMatch(DASH);
      expect(strings, topic).not.toMatch(TOOL_NAME);
    }

    const transits = await executeAiTool('get_personal_transits', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, from: '2026-12-01', to: '2027-02-28' }, baseDependencies);
    expect(transits.ok).toBe(true);
    if (!transits.ok || transits.tool !== 'get_personal_transits') throw new Error('unexpected');
    // Each contact keeps its label in confidenceLabel; the lines leave it out and the limits say it once, with what it means.
    const transitData = transits.data as { contacts: { line: string; confidenceLabel: string }[]; limits: string[] };
    expect(transitData.contacts.filter((c) => /Reading confidence \d+%/u.test(c.line))).toEqual([]);
    expect(transitData.contacts.every((c) => /^Reading confidence \d+%$/u.test(c.confidenceLabel))).toBe(true);
    expect(transitData.limits.filter((line) => line.endsWith(`${CONFIDENCE_MEANING}.`))).toHaveLength(1);

    const week = await executeAiTool('get_horoscope', { sign: 'leo', period: 'week', birthDate: '1992-07-15', birthTime: '14:30', birthZone: 'Europe/London', zone: 'Asia/Bangkok' }, baseDependencies);
    expect(week.ok).toBe(true);
    if (!week.ok || week.tool !== 'get_horoscope') throw new Error('unexpected');
    expect((week.data as { personal?: { note: string } }).personal?.note).toMatch(/Reading confidence \d+% for this personal week, read from the birth date and time\.$/u);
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
    // Personal transits over three months, retrogrades and a hosted call: well past vitest's 5 s default on a CI runner.
  }, 60_000);
});

describe('the first lines, sky alerts, next steps and welcome stay clean (ZOD-439)', () => {
  it('name no tool, give the assistant no orders, carry no dash, and stay off every forbidden surface', async () => {
    const birth = { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
    const texts: [string, string][] = [];
    const run = async (tool: string, args: unknown, pick: (data: any) => (string | null | undefined)[], deps: AiDependencies = { ...baseDependencies, skyEvents: true }) => {
      const result = await executeAiTool(tool as never, args, deps);
      expect(result.ok, `${tool} ${JSON.stringify(args)}`).toBe(true);
      for (const text of pick((result as { data: unknown }).data)) if (text) texts.push([`${tool} ${JSON.stringify(args)}`, text]);
    };
    await run('get_capabilities', {}, (data) => [data.coverage.welcome, data.coverage.starterGuide]);
    await run('get_capabilities', {}, (data) => [data.coverage.welcome, data.coverage.starterGuide], { horoscopeWindow: window, now: FIXED_NOW });
    for (const topic of ['hi', 'Hello!', 'help', 'what can you do?', 'where do I start']) await run('explain_astrology', { topic }, (data) => data.paragraphs);
    for (const args of [birth, { birthDate: '1990-10-24', zone: 'Asia/Tokyo' }, { birthDate: '2001-03-20' }, { birthDate: '2001-01-29', zone: 'UTC' }, { birthDate: '1988-11-20', zone: 'America/New_York' }, { birthDate: '2010-05-10', time: '09:00', zone: 'Europe/London', latitude: 51.5, longitude: -0.12 }]) {
      await run('get_natal_chart', args, (data) => [data.sun.meaning, ...data.unknown]);
    }
    await run('get_compatibility', { a: birth, b: { birthDate: '1994-03-22', time: '09:15', zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 } }, (data) => [data.score.headline, ...data.notes]);
    await run('get_compatibility', { a: { birthDate: '1992-07-15', name: 'Alex' }, b: { famous: 'Frida Kahlo' } }, (data) => [data.score.headline, ...data.notes]);
    await run('get_year_score', birth, (data) => [data.summary, data.best?.line]);
    await run('get_year_score', { birthDate: '2010-05-10' }, (data) => [data.summary, data.best?.line]);
    await run('find_good_days', { goal: 'launch', from: '2026-12-10', to: '2027-01-10' }, (data) => [data.message]);
    await run('get_famous_chart', { name: 'Frida Kahlo' }, (data) => [data.note]);
    for (const focus of ['general', 'love', 'career']) {
      await run('get_horoscope', { sign: 'leo', focus, zone: 'Asia/Bangkok' }, (data) => [data.message]);
      await run('get_horoscope', { sign: 'leo', focus, birthDate: '2010-05-10' }, (data) => [data.message]);
    }
    await run('get_personal_day', { ...birth, currentZone: 'Asia/Bangkok' }, (data) => [data.theme]);
    await run('get_retrograde_for_me', { birthDate: '1992-07-15', planets: ['Mercury', 'Venus', 'Mars'], currentZone: 'Asia/Bangkok' }, (data) => [data.summary]);
    await run('get_personal_transits', birth, (data) => data.limits);
    expect(texts.length).toBeGreaterThan(40);
    for (const [label, text] of texts) {
      expect(text, `${label}: ${text}`).not.toMatch(TOOL_NAME);
      expect(text, `${label}: ${text}`).not.toMatch(ASSISTANT_ORDER);
      expect(text, `${label}: ${text}`).not.toMatch(DASH);
      expect(text, `${label}: ${text}`).not.toMatch(FORBIDDEN_SURFACE);
    }
  }, 60_000);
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
    expect(call.structuredContent.data.disclosure).toBe(`${HOROSCOPE_DISCLOSURE} Reading confidence 40%: this reading uses the Sun sign alone, and the number says ${CONFIDENCE_MEANING}.`);
    expect(call.structuredContent.data.disclosure).not.toMatch(TOOL_NAME);
    expect(call._meta['zodiacs/horoscope'].disclosure).toBe(HOROSCOPE_DISCLOSURE);
  });
});

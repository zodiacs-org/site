import { describe, it, expect, vi } from 'vitest';
import { positions, ENGINE_VERSION } from '@zodiacs/engine';
import { computeEvents } from '../lib/compute-api/endpoints';
import { LOCAL_DAY_MESSAGES, parseEventsRequest } from '../lib/compute-api/validate';
import { executeAiTool, namedRefusal, type AiCallContext } from './tools';
import { moonPhase } from '@zodiacs/engine';
import { moonPhaseNameFromAngle } from '../lib/engine/lite';
import { AI_TOOL_NAMES, AI_VERSION } from './contracts';
import committedWindow from '../data/horoscope-window.json';
import { addDays, type HoroscopeWindow } from './horoscope/window';
import { distinctDailyReading } from './horoscope-variety';
import { MOON_LED_LINES_FROM } from '../lib/horoscope-program';
const dependencies = { now: () => new Date('2026-10-01T06:00:00Z') };

describe('public AI tools', () => {
  it('advertises the published engine and bounded tool surface', async () => {
    const result = await executeAiTool('get_capabilities', {}, dependencies);
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'get_capabilities') {
      expect(result.data.engine.version).toBe(ENGINE_VERSION);
      expect(result.data.tools).toEqual(AI_TOOL_NAMES.filter(tool => tool !== 'get_horoscope'));
      expect(result.data.limits.eventWindowDays).toBe(92);
    }
    const withHoroscopes = await executeAiTool('get_capabilities', {}, { ...dependencies, horoscopeWindow: async () => committedWindow as HoroscopeWindow });
    if (withHoroscopes.ok && withHoroscopes.tool === 'get_capabilities') expect(withHoroscopes.data.tools).toEqual(AI_TOOL_NAMES);
  });
  it('calculates now rather than the noon daily snapshot with numerical parity', async () => {
    const result = await executeAiTool('get_sky', { zone: 'Asia/Bangkok' }, dependencies);
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'get_sky') {
      expect(result.data.mode).toBe('current-instant');
      expect(result.data.time.utc).toBe('2026-10-01T06:00:00.000Z');
      expect(result.data.time.display).toContain('13:00:00');
      expect(result.data.calculation.result.instants[0].bodies).toEqual(positions(dependencies.now()).map(({ ephemeris: _ephemeris, fallback: _fallback, ...body }) => body));
      expect(result.data.calculation.cite.version).toBe(ENGINE_VERSION);
    }
  });
  it('preserves event results, receipts and unproven completeness in a local timezone', async () => {
    const args = { from: '2026-10-01T00:00:00Z', to: '2026-10-08T00:00:00Z', kinds: ['lunation' as const], zone: 'America/New_York' };
    const result = await executeAiTool('get_upcoming_events', args, dependencies);
    const expected = computeEvents(parseEventsRequest({ from: args.from, to: args.to, kinds: args.kinds }));
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'get_upcoming_events') {
      expect(result.data.calculation).toEqual(expected);
      // The list gives each time to the minute (clear-time.test.ts); everything else is the calculation's own event.
      expect(result.data.events.map(({ localAt: _local, at: _at, ...event }) => event)).toEqual(expected.result.events.map(({ at: _exact, ...event }) => event));
      expect(result.data.events.map((event) => Math.abs(Date.parse(event.at) - Date.parse(expected.result.events[result.data.events.indexOf(event)].at)) <= 30_000)).not.toContain(false);
      expect(result.data.completeness).toBe('tested-not-proven');
    }
  });
  it('retains timezone ambiguity instead of changing depends to true', async () => {
    const result = await executeAiTool('check_sky_fact', { kind: 'ingress', body: 'Sun', sign: 'libra', date: '2026-09-23' }, dependencies);
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'check_sky_fact') expect(result.data.answer).toBe('depends');
  });
  it('opens native entrypoints with an exact seven-day UTC window and keeps explicit bounds mandatory', async () => {
    const result = await executeAiTool('get_upcoming_events', {}, dependencies);
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'get_upcoming_events') {
      expect(result.data.from).toBe('2026-10-01T06:00:00.000Z');
      expect(result.data.to).toBe('2026-10-08T06:00:00.000Z');
      expect(result.data.zone).toBe('UTC');
    }
    for (const input of [{ zone: 'Asia/Bangkok' }, { from: '2026-10-01T00:00:00Z' }, { birth: 'private-canary' }]) {
      const refusal = await executeAiTool('get_upcoming_events', input, dependencies);
      expect(refusal.ok).toBe(false); expect(JSON.stringify(refusal)).not.toContain('private-canary');
    }
  });
  it.each([
    ['get_sky', { instant: '2026-02-30T00:00:00Z' }],
    ['get_sky', { zone: 'Not/AZone' }],
    ['get_sky', { instant: '2026-10-01T00:00:00' }],
    ['get_upcoming_events', { from: '2026-10-01T00:00:00Z', to: '2027-01-15T00:00:00Z' }],
    ['get_upcoming_events', { from: '2026-10-01T00:00:00Z', to: '2026-10-08T00:00:00Z', kinds: ['eclipse'] }],
    ['check_sky_fact', { kind: 'prediction', date: '2026-10-01' }],
    ['get_sky', { birthDetails: 'private-canary-1985' }],
  ] as const)('refuses %s malformed or unsupported arguments without echoing values', async (tool, input) => {
    const result = await executeAiTool(tool, input, dependencies);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('private-canary');
  });
  it('keeps check_sky_fact to its four kinds, and refuses an aspect fact', async () => {
    // Every other argument is one the four kinds take, so the kind alone is refused.
    const result = await executeAiTool('check_sky_fact', { kind: 'aspect', body: 'Moon', date: '2026-10-14' }, dependencies);
    expect(result.ok).toBe(false);
    expect((await executeAiTool('check_sky_fact', { kind: 'retrograde', body: 'Mercury', date: '2026-10-14' }, dependencies)).ok).toBe(true);
  });
  it('fails closed under the events limiter and produces no logs or fetches', async () => {
    const log = vi.spyOn(console, 'log'); const error = vi.spyOn(console, 'error'); const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const result = await executeAiTool('get_upcoming_events', { from: '2026-10-01T00:00:00Z', to: '2026-10-08T00:00:00Z' }, { ...dependencies, allowEvents: async () => 'unavailable' });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('rate-limit-unavailable');
      expect(log).not.toHaveBeenCalled(); expect(error).not.toHaveBeenCalled(); expect(fetchSpy).not.toHaveBeenCalled();
    } finally { vi.restoreAllMocks(); }
  });
  it('resolves a date-only fact within its requested civil timezone', async () => {
    const result = await executeAiTool('check_sky_fact', { kind: 'ingress', body: 'Sun', sign: 'libra', date: '2026-09-23', zone: 'Asia/Bangkok' }, dependencies);
    expect(result.ok).toBe(true);
    if (result.ok && result.tool === 'check_sky_fact') expect(result.data.answer).toBe('true');
  });
  it('refuses a hosted check_sky_fact date when a civil zone flags calendar-unknown, while still answering UTC', async () => {
    const refused = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Sun', sign: 'aquarius', date: '1918-02-08', zone: 'Europe/Moscow' }, dependencies);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe('calendar-unknown');
    const utcResult = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Sun', sign: 'aquarius', date: '1918-02-08', zone: 'UTC' }, dependencies);
    expect(utcResult.ok).toBe(true);
    if (utcResult.ok && utcResult.tool === 'check_sky_fact') {
      const zone = (utcResult.data.calculation.result as { zone: { start: { flags: string[] }; end: { flags: string[] } } | null }).zone;
      expect(zone).not.toBeNull();
      expect([...zone!.start.flags, ...zone!.end.flags]).toEqual([]);
    }
  });
  it('refuses a date its zone lived in two parts, rather than credit part of it to the next day', async () => {
    // St. John's went from 00:01 back to 23:01 on 29 October 1989, so the 28th and the 29th each came in two parts.
    for (const date of ['1989-10-28', '1989-10-29']) {
      const refused = await executeAiTool('check_sky_fact', { kind: 'ingress', body: 'Moon', sign: 'scorpio', date, zone: 'America/St_Johns' }, dependencies);
      expect(refused, date).toMatchObject({ ok: false, tool: 'check_sky_fact', error: { code: 'invalid-request', message: `date: ${LOCAL_DAY_MESSAGES.splitDay}` } });
    }
    expect((await executeAiTool('check_sky_fact', { kind: 'ingress', body: 'Moon', sign: 'scorpio', date: '1989-10-30', zone: 'America/St_Johns' }, dependencies)).ok).toBe(true);
  });
});

describe('horoscopes', () => {
  const window = committedWindow as HoroscopeWindow;
  const centre = window.generatedFor;
  const at = (instant: string) => ({ now: () => new Date(instant), horoscopeWindow: async () => window });
  async function read(input: Record<string, unknown>, instant: string, context: AiCallContext = {}) {
    const result = await executeAiTool('get_horoscope', input, at(instant), context);
    if (!result.ok || result.tool !== 'get_horoscope') throw new Error(JSON.stringify(result));
    return result.data;
  }
  const passagesOf = (date: string, sign: string, surface: 'today' | 'love' | 'career') =>
    window.editions.find(edition => edition.anchorDate === date)!.signs[sign as 'leo'][surface].passages.map(passage => passage.text);
  // A love or career day as the answer gives it: the published passages, made distinct from the day before's.
  const answerOf = (date: string, sign: string, surface: 'love' | 'career') =>
    distinctDailyReading(window, sign, surface, date, passagesOf(date, sign, surface).map(text => ({ text }))).map(paragraph => paragraph.text);

  it.each(['2026-12-04', '2028-02-29'])('supplies no unrelated week for an unavailable leap day, even with edition date %s', async (anchorDate) => {
    const edition = structuredClone(window.editions[0]);
    edition.anchorDate = anchorDate;
    Object.assign(edition.signs.leo.weekly.period, { from: '2026-11-30', through: '2026-12-06' });
    const context: AiCallContext = {};
    const result = await executeAiTool('get_horoscope', { sign: 'leo', period: 'week', date: '2028-02-29' }, {
      now: () => new Date('2026-12-04T12:00:00Z'), horoscopeWindow: async () => ({ ...window, editions: [edition] }),
    }, context);
    expect(result).toMatchObject({ ok: true, data: { status: 'unavailable', date: '2028-02-29', shareUrl: null } });
    expect(context.horoscopePanel).toMatchObject({ requested: { period: 'week', date: '2028-02-29' }, weeks: [] });
  });

  it('gives a reader in Bangkok, already in tomorrow, the edition written for that day', async () => {
    const data = await read({ sign: 'leo', zone: 'Asia/Bangkok' }, `${centre}T22:30:00Z`);
    expect(data.status).toBe('available');
    expect(data.date).toBe(addDays(centre, 1));
    expect(data.reading!.paragraphs.map(paragraph => paragraph.text)).toEqual(passagesOf(addDays(centre, 1), 'leo', 'today'));
    const love = await read({ sign: 'leo', zone: 'Asia/Bangkok', focus: 'love' }, `${centre}T22:30:00Z`);
    expect(love.status).toBe('available');
    expect(love.reading!.paragraphs.map(paragraph => paragraph.text)).toEqual(answerOf(addDays(centre, 1), 'leo', 'love'));
  });
  it('gives readers in the Americas, still in yesterday, the edition for their own date', async () => {
    const newYork = await read({ sign: 'virgo', zone: 'America/New_York', focus: 'career' }, `${addDays(centre, 1)}T01:30:00Z`);
    expect(newYork.date).toBe(centre);
    expect(newYork.reading!.paragraphs.map(paragraph => paragraph.text)).toEqual(answerOf(centre, 'virgo', 'career'));
    // The published career passages come first. Before MOON_LED_LINES_FROM the day's Moon follows, from the edition's own
    // noon position; from that date on the passages open with it, so nothing is added.
    const published = passagesOf(centre, 'virgo', 'career');
    expect(newYork.reading!.paragraphs.map(paragraph => paragraph.text)).toEqual(centre < MOON_LED_LINES_FROM
      ? [...published, expect.stringMatching(/^The Moon, at \d+° [A-Z][a-z]+ in your [a-z]+ solar house, brings /u)]
      : published);
    const losAngeles = await read({ sign: 'virgo', zone: 'America/Los_Angeles' }, `${centre}T03:00:00Z`);
    expect(losAngeles.date).toBe(addDays(centre, -1));
    expect(losAngeles.status).toBe('available');
  });
  it('says plainly when a date is not published yet or no longer kept', async () => {
    const later = await read({ sign: 'aries', date: addDays(centre, 2) }, `${centre}T12:00:00Z`);
    expect(later.status).toBe('unavailable');
    expect(later.message).toContain("isn't published yet");
    const earlier = await read({ sign: 'aries', date: addDays(centre, -2) }, `${centre}T12:00:00Z`);
    expect(earlier.message).toContain('no longer kept here');
    expect(earlier.available!.map(item => item.date)).toEqual(window.editions.map(edition => edition.anchorDate));
  });
  it('asks for a sign instead of guessing one', async () => {
    const data = await read({}, `${centre}T12:00:00Z`);
    expect(data.status).toBe('choose-sign');
    expect(data.reading).toBeUndefined();
  });
  it('uses the assistant time zone hint, ignores a bad hint and refuses a bad explicit zone', async () => {
    expect((await read({ sign: 'leo' }, `${centre}T12:00:00Z`, { hostZone: 'Asia/Tokyo' })).zoneSource).toBe('assistant');
    const fallback = await read({ sign: 'leo' }, `${centre}T12:00:00Z`, { hostZone: 'Mars/Olympus' });
    expect(fallback.zone).toBe('UTC'); expect(fallback.zoneSource).toBe('default');
    const refused = await executeAiTool('get_horoscope', { sign: 'leo', zone: 'Mars/Olympus' }, at(`${centre}T12:00:00Z`));
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe('invalid-timezone');
  });
  it('keeps weekly readings to the week containing the reader\'s date', async () => {
    const data = await read({ sign: 'pisces', period: 'week', focus: 'love' }, `${centre}T12:00:00Z`);
    expect(data.status).toBe('available');
    expect(data.focus).toBe('general');
    expect(data.dateLabel.startsWith('Week of')).toBe(true);
  });
  it('sends the panel every reading for the sign, and shows people no UTC or time-zone IDs', async () => {
    const context: AiCallContext = {};
    const data = await read({ sign: 'capricorn', zone: 'Europe/London' }, `${centre}T12:00:00Z`, context);
    expect(context.horoscopePanel!.days.map(day => day.date)).toEqual(window.editions.map(edition => edition.anchorDate));
    expect(context.horoscopePanel!.weeks.length).toBeGreaterThan(0);
    const visible = JSON.stringify({ title: data.reading, why: data.why, label: data.dateLabel });
    expect(visible).not.toMatch(/UTC|Europe\/London|\d{4}-\d{2}-\d{2}T/);
    expect(data.zoneLabel).toBe('London');
  });
  it('reports the release version', async () => {
    expect(AI_VERSION).toBe('0.7.5');
    const result = await executeAiTool('get_capabilities', {}, dependencies);
    if (result.ok && result.tool === 'get_capabilities') expect(result.data.version).toBe('0.7.5');
    else expect.unreachable();
  });
  it('names the missing field in a refusal, with the same code', async () => {
    const result = await executeAiTool('check_sky_fact', { kind: 'sign', body: 'Moon' }, dependencies);
    expect(result).toMatchObject({ ok: false, tool: 'check_sky_fact', error: { code: 'invalid-request', message: 'sign is required.' } });
    const phase = await executeAiTool('check_sky_fact', { kind: 'phase', date: '2026-10-01' }, dependencies);
    expect(phase).toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'phase is required.' } });
  });
  it('names fields in every compute refusal sentence', () => {
    expect(namedRefusal('This field is required.', '/sign')).toBe('sign is required.');
    expect(namedRefusal('This field is required.', '/local/date')).toBe('local.date is required.');
    expect(namedRefusal('Must be one of: new, full.', '/phase')).toBe('phase must be one of: new, full.');
    expect(namedRefusal('Each must be one of: Sun.', '/bodies/2')).toBe('bodies[2] each must be one of: Sun.');
    expect(namedRefusal('Give exactly one of instant and date.', '')).toBe('Give exactly one of instant and date.');
    expect(namedRefusal('Give exactly one of instant and date.', undefined)).toBe('Give exactly one of instant and date.');
  });
  it('names the Moon phase by the standard rule in get_sky', async () => {
    // Two days before the full Moon of 25 January 2024: gibbous, not full.
    const instant = '2024-01-23T17:54:00Z';
    const result = await executeAiTool('get_sky', { instant }, dependencies);
    if (result.ok && result.tool === 'get_sky') {
      expect(result.data.moonPhase.name).toBe('Waxing Gibbous');
      expect(result.data.moonPhase.name).toBe(moonPhaseNameFromAngle(moonPhase(new Date(instant)).angle));
    } else expect.unreachable();
  });
});

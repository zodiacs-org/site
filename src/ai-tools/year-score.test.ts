import { afterAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { EVERY_AI_TOOL_NAME, UNDER_13_REFUSAL, YEAR_SCORE_SWITCH_ENV } from './contracts';
import { createLocalTimeModule } from '../../api/_compute/local-time.mjs';
import { getYearScore } from './features/year-score';
import { rangeWorthShowing } from '../lib/year-score/range';
import { FIGURE_NOTE } from '../lib/year-score/people';
import { figureTierSummary, scoreTier } from '../lib/year-score/tier';
import { MINOR_NOTE } from './features/reading-guards';
import { REPEATED_BIRTH_TIME } from '../lib/vedic-signs/clock';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';
import { expectedCapabilityReply } from '../../tests/helpers/de440-capabilities';

/**
 * ZODIACS_YEAR_SCORE_ENABLED stays off until the owner switches it on. Off (unset, '0' or anything but '1'), or on
 * without the coverage switch, the hosted server answers exactly as main does (src/ai-tools/accounts/flag-off.fixture.json).
 * On, it adds get_year_score last in tools/list and changes no other entry.
 */
const FIXTURE = JSON.parse(readFileSync(new URL('./accounts/flag-off.fixture.json', import.meta.url), 'utf8')) as Record<string, Record<string, { text: string }>>;
const LONG_NOTE = 'No birth time was given, so the chart is cast for midday and the Moon is left out. The score can move with the birth time; the range shows by how much.';
const SHORT_NOTE = 'No birth time was given, so the chart is cast for midday and the Moon is left out. The score can move with the birth time.';
const servers: Server[] = [];
afterAll(async () => { await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });
const NOW = new Date('2026-11-09T08:00:00Z');

async function serve(env: Record<string, string | undefined>, counted: string[] = []) {
  let handle: (req: unknown, res: unknown) => Promise<void> = async () => {};
  const server = createServer((req, res) => { void handle(req, res); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);
  const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
  handle = createAiNodeHandler({ env: { ZODIACS_MCP_ENABLED: '1', ...env }, allowedHosts: [host], rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed',
    countUsage: async (tool) => { counted.push(tool); }, dependencies: { now: () => NOW, horoscopeWindow: async () => committedWindow as HoroscopeWindow,
      horoscopeMonths: async () => committedMonths, horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram } });
  return host;
}
function post(host: string, body: unknown) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = request(`http://${host}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' } }, (res) => {
      let text = ''; res.setEncoding('utf8');
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode!, text }));
    });
    req.on('error', reject); req.end(JSON.stringify(body));
  });
}
const rpc = (method: string, params: unknown = {}) => ({ jsonrpc: '2.0', id: 1, method, params });
const message = (text: string) => JSON.parse(text.includes('\ndata: ') || text.startsWith('event:') || text.startsWith('data: ') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text);
const COVERAGE = { ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1' };

describe('the Year Ahead Score switch off', () => {
  it('preserves the tool list, reports DE440 capabilities and refuses the disabled tool as unknown', async () => {
    expect(YEAR_SCORE_SWITCH_ENV).toBe('ZODIACS_YEAR_SCORE_ENABLED');
    for (const [name, env] of [['coverage', COVERAGE], ['occasions', { ZODIACS_OCCASIONS_ENABLED: '1' }]] as const) {
      for (const value of name === 'coverage' ? [undefined, '0', 'true', ' 1'] : ['1']) {
        const counted: string[] = [];
        const host = await serve({ ...env, ZODIACS_YEAR_SCORE_ENABLED: value }, counted);
        expect((await post(host, rpc('tools/list'))).text, `${name} ${String(value)}`).toBe(FIXTURE[name].toolsList.text);
        expect((await post(host, rpc('tools/call', { name: 'get_capabilities', arguments: {} }))).text)
          .toBe(expectedCapabilityReply(FIXTURE[name].capabilities.text));
        const refused = await post(host, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Jensen Huang' } }));
        expect(refused.text).toBe(FIXTURE[name].save.text);
        expect(counted).not.toContain('get_year_score');
      }
    }
  }, 60_000);
});

describe('the Year Ahead Score switch on', () => {
  const env = { ...COVERAGE, ZODIACS_YEAR_SCORE_ENABLED: '1' };
  it('lists get_year_score last and every other tool exactly as main does', async () => {
    const host = await serve(env);
    const tools = message((await post(host, rpc('tools/list'))).text).result.tools as Record<string, any>[];
    const before = message(FIXTURE.coverage.toolsList.text).result.tools as Record<string, any>[];
    expect(tools.map((tool) => tool.name)).toEqual([...EVERY_AI_TOOL_NAME, 'get_year_score']);
    expect(JSON.stringify(tools.slice(0, before.length))).toBe(JSON.stringify(before));
    const tool = tools.at(-1)!;
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: false });
    // The person's own details only: no public figure until ZODIACS_YEAR_SCORE_PEOPLE_ENABLED=1.
    expect(Object.keys(tool.inputSchema.properties)).toEqual(['birthDate', 'time', 'zone', 'latitude', 'longitude', 'from']);
    expect(tool.inputSchema.required).toEqual(['birthDate']);
    expect(tool.description).toContain('It scores the person\'s own chart only');
    expect(tool.description).not.toMatch(/[–—]/u);
  });

  it('refuses a public figure while the people switch is off, naming nothing from the request', async () => {
    for (const value of [undefined, '0', 'true']) {
      const counted: string[] = [];
      const host = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: value }, counted);
      const result = message((await post(host, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Jensen Huang' } }))).text).result;
      expect(result.isError, String(value)).toBe(true);
      expect(JSON.stringify(result)).not.toContain('Jensen');
    }
    // The people switch alone, without the Year Ahead Score switch, offers nothing.
    const alone = await serve({ ...COVERAGE, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1' });
    expect((await post(alone, rpc('tools/list'))).text).toBe(FIXTURE.coverage.toolsList.text);
  });

  it('with the people switch on, takes a public figure as well and says so', async () => {
    const host = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1' });
    const tools = message((await post(host, rpc('tools/list'))).text).result.tools as Record<string, any>[];
    const tool = tools.at(-1)!;
    expect(Object.keys(tool.inputSchema.properties)).toEqual(['person', 'birthDate', 'time', 'zone', 'latitude', 'longitude', 'from']);
    expect(tool.description).toContain("how a well-known person's year looks");
  });

  it('scores a directory figure by name and counts the call, with the people switch on', async () => {
    const counted: string[] = [];
    const host = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1', PUBLIC_YEAR_SCORE_ENABLED: '1', PUBLIC_YEAR_PEOPLE_ENABLED: '1' }, counted);
    const result = message((await post(host, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Jensen Huang', from: '2026-07-17' } }))).text).result;
    expect(result.isError).toBe(false);
    const data = result.structuredContent.data;
    expect(data).toMatchObject({ status: 'found', from: '2026-07-17', to: '2027-07-16', subject: { kind: 'person', name: 'Jensen Huang', sun: 'aquarius', timeKnown: false } });
    expect(data.score).toBeGreaterThanOrEqual(0);
    expect(data.score).toBeLessThanOrEqual(10);
    expect(data.confidenceLabel).toBe('Reading confidence 55%');
    expect(data.drivers.length).toBeGreaterThan(0);
    expect(data.sources[0].url).toMatch(/^https:\/\//u);
    expect(data.pageUrl).toBe('https://zodiacs.org/year/jensen-huang/?ref=assistant');
    expect(counted).toEqual(['get_year_score']);
  });

  it('omits disabled year-score and figure links when their public switches are off', async () => {
    const offHost = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1' });
    const selfOff = message((await post(offHost, rpc('tools/call', { name: 'get_year_score', arguments: { birthDate: '1990-05-03' } }))).text).result.structuredContent;
    expect(selfOff.data.pageUrl).toBeNull();
    expect(selfOff.data.shareUrl).toBeNull();
    expect((selfOff.links as { url: string }[]).map((l) => l.url)).toEqual(['https://zodiacs.org/transits/?ref=assistant']);

    const figOff = message((await post(offHost, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Jensen Huang' } }))).text).result.structuredContent;
    expect(figOff.data.pageUrl).toBeNull();
    expect(figOff.data.shareUrl).toBeNull();
    expect((figOff.links as { url: string }[]).some((l) => l.url.includes('/year'))).toBe(false);

    // Calculator on, people pages off: figure falls back to /year-score/ and omits disabled figure shareUrl.
    const calcOnlyHost = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1', PUBLIC_YEAR_SCORE_ENABLED: '1' });
    const figCalcOnly = message((await post(calcOnlyHost, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Jensen Huang' } }))).text).result.structuredContent;
    expect(figCalcOnly.data.pageUrl).toBe('https://zodiacs.org/year-score/?ref=assistant');
    expect(figCalcOnly.data.shareUrl).toBeNull();
    expect((figCalcOnly.links as { url: string }[]).some((l) => l.url.includes('/year/jensen-huang'))).toBe(false);
  });

  it('refuses a child’s birth date before working anything out', async () => {
    const host = await serve(env);
    const result = message((await post(host, rpc('tools/call', { name: 'get_year_score', arguments: { birthDate: '2016-03-01' } }))).text).result;
    expect(result.isError).toBe(true);
    expect(result.structuredContent.error.message).toBe(UNDER_13_REFUSAL);
  });

  it('names its own fields when the arguments are wrong', async () => {
    const host = await serve({ ...env, ZODIACS_YEAR_SCORE_PEOPLE_ENABLED: '1' });
    const both = message((await post(host, rpc('tools/call', { name: 'get_year_score', arguments: { person: 'Elon Musk', birthDate: '1990-01-01' } }))).text).result;
    expect(both.structuredContent.error.message).toBe('Give either person or birthDate, not both.');
    const none = message((await post(host, rpc('tools/call', { name: 'get_year_score', arguments: {} }))).text).result;
    expect(none.structuredContent.error.message).toBe('Give either person or birthDate, not both.');
  });
});

describe('getYearScore', () => {
  const clock = createLocalTimeModule();
  afterAll(() => clock.dispose());
  // Dias, 9 November 2026: career, wellbeing and legal themes are allowed as the tradition reads them;
  // no money, earnings or promotion forecasts (ZOD-30, 13 November 2026);
  // price or trading calls, buy or sell signals, diagnoses, death predictions, legal outcomes and doom are not.
  const banned = /\b(?:buy|sell|selling|price targets?|stocks?|crypto\w*|bitcoin|tokens?|diagnos\w*|prognos\w*|death|die|dies|dying|doom\w*|disaster|ruin\w*|catastroph\w*)\b|\byou will (?:win|lose)\b|[–—]/iu;

  it('keeps a person’s own birth details out of every link and line, and makes no trading call or diagnosis', async () => {
    const { data, links } = await getYearScore({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
    expect(data.subject).toMatchObject({ kind: 'self', name: null, sun: 'taurus', timeKnown: true });
    const text = JSON.stringify({ data, links });
    for (const detail of ['1990', '05-03', '08:30', 'Madrid']) expect(text).not.toContain(detail);
    expect(data.pageUrl).toBe('https://zodiacs.org/year-score/');
    const words = [data.label, data.summary, data.best?.line, data.hardest?.line, ...data.drivers.map((driver) => driver.line), ...data.limits].join(' ');
    expect(words).not.toMatch(banned);
    // No mandatory reflection note on every result (Dias, 9 November 2026).
    expect(data).not.toHaveProperty('note');
    expect(data.drivers.every((driver) => driver.exact.every((day) => day >= '2026-11-09' && day <= '2027-11-08'))).toBe(true);
  });

  it('answers a name the directory does not have plainly, with no score', async () => {
    const { data } = await getYearScore({ person: 'Somebody Unlisted' }, NOW, clock, 'https://zodiacs.org');
    expect(data).toMatchObject({ status: 'not-in-directory', score: null, subject: null, drivers: [] });
  });

  it('holds back a figure whose published birth dates disagree, answering with no score', async () => {
    // Changpeng Zhao's sources give 5 February and 10 September 1977; he stays out until a primary source settles it.
    const { data } = await getYearScore({ person: 'Changpeng Zhao' }, NOW, clock, 'https://zodiacs.org');
    expect(data).toMatchObject({ status: 'not-in-directory', score: null });
  });

  it('gives the range across the birth day without a birth time, and none with one', async () => {
    for (const args of [{ birthDate: '1990-05-03' }, { birthDate: '1990-05-03', zone: 'Europe/Madrid' }, { birthDate: '1990-05-03', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 }]) {
      const { data } = await getYearScore({ ...args, from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
      expect(data.scoreRange, JSON.stringify(args)).not.toBeNull();
      expect(data.scoreRange!.low).toBeLessThanOrEqual(data.score!);
      expect(data.score!).toBeLessThanOrEqual(data.scoreRange!.high);
      // The note points to the range only when the range is shown (spread 0.3 or more).
      expect(data.limits).toContain(rangeWorthShowing(data.scoreRange) ? LONG_NOTE : SHORT_NOTE);
    }
    const timed = await getYearScore({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
    expect(timed.data.scoreRange).toBeNull();
    const figure = await getYearScore({ person: 'Jensen Huang' }, NOW, clock, 'https://zodiacs.org');
    expect(figure.data.scoreRange!.low).toBeLessThanOrEqual(figure.data.score!);
    expect(figure.data.score!).toBeLessThanOrEqual(figure.data.scoreRange!.high);
    const unlisted = await getYearScore({ person: 'Somebody Unlisted' }, NOW, clock, 'https://zodiacs.org');
    expect(unlisted.data.scoreRange).toBeNull();
  });

  it('mentions the range in the untimed note only when the range is shown', async () => {
    // 3 May 1990 spreads 4.7 to 4.9, too narrow to show; 15 January 1990 spreads 3.7 to 5.8.
    const narrow = await getYearScore({ birthDate: '1990-05-03', from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
    expect(rangeWorthShowing(narrow.data.scoreRange)).toBe(false);
    expect(narrow.data.limits).toContain(SHORT_NOTE);
    expect(narrow.data.limits).not.toContain(LONG_NOTE);
    const wide = await getYearScore({ birthDate: '1990-01-15', from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
    expect(rangeWorthShowing(wide.data.scoreRange)).toBe(true);
    expect(wide.data.limits).toContain(LONG_NOTE);
    expect(wide.data.limits).not.toContain(SHORT_NOTE);
    const timed = await getYearScore({ birthDate: '1990-01-15', time: '08:30', zone: 'Europe/Madrid', from: '2026-11-09' }, NOW, clock, 'https://zodiacs.org');
    expect(timed.data.limits.some((limit) => limit.startsWith('No birth time'))).toBe(false);
  });

  it('refuses a start before the birth date', async () => {
    await expect(getYearScore({ birthDate: '2005-05-03', from: '2004-01-01' }, NOW, clock, 'https://zodiacs.org')).rejects.toThrow(RangeError);
  });

  it('refuses skipped birth dates, reads DST gap times on the new clock and says so, and notes repeated DST fold times', async () => {
    await expect(getYearScore({ birthDate: '2011-12-30', zone: 'Pacific/Apia' }, NOW, clock, 'https://zodiacs.org')).rejects.toThrow(RangeError);
    await expect(getYearScore({ birthDate: '2011-12-30', time: '12:00', zone: 'Pacific/Apia' }, NOW, clock, 'https://zodiacs.org')).rejects.toThrow(RangeError);
    // A skipped time is read at the same moment on the new clock, as every hosted tool reads it, and said first.
    expect((await getYearScore({ birthDate: '1990-03-25', time: '02:30', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org')).data.limits[0]).toBe('The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day. Zodiacs reads it as the same moment on the new clock, an hour later. Check the birth time if it matters.');
    // Pre-standard-time LMT gaps are found with the unrounded longitude (-0.2149 in Africa/Accra skips 1915-11-02 00:00).
    expect((await getYearScore({ birthDate: '1915-11-02', time: '00:00', zone: 'Africa/Accra', latitude: 5.55, longitude: -0.2149 }, NOW, clock, 'https://zodiacs.org')).data.limits[0]).toMatch(/^The birth time given did not exist on the birthplace clock/u);
    const fold = await getYearScore({ birthDate: '1990-09-30', time: '02:10', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(fold.data.limits).toContain(REPEATED_BIRTH_TIME);
  });

  it('keeps a 17-year-old born on 1 March under 18 on 29 February of a leap year', async () => {
    const leapDay = new Date('2028-02-29T12:00:00Z');
    const { data } = await getYearScore({ birthDate: '2010-03-01', from: '2028-02-29' }, leapDay, clock, 'https://zodiacs.org');
    expect(data.under18).toBe(true);
    expect(data.limits).toContain(MINOR_NOTE);
  });
});

describe('get_year_score share links', () => {
  const clock = createLocalTimeModule();
  afterAll(() => clock.dispose());
  it('gives a person’s own score a link with the Sun sign and score only', async () => {
    const { data } = await getYearScore({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(data.shareUrl).toBe(`https://zodiacs.org/share/year-score/?s=taurus&v=${data.score!.toFixed(1)}`);
  });
  it('names no Sun sign and gives no link when an untimed birth day straddles a sign change, unless the birthplace clock settles it', async () => {
    // The Sun entered Aries on 20 March 1990 at 21:19 UTC.
    const { data } = await getYearScore({ birthDate: '1990-03-20' }, NOW, clock, 'https://zodiacs.org');
    expect(data.subject?.sun).toBeNull();
    expect(data.shareUrl).toBeNull();
    // The Tokyo clock's 23:59 is 14:59 UTC, before the change.
    const tokyo = await getYearScore({ birthDate: '1990-03-20', zone: 'Asia/Tokyo' }, NOW, clock, 'https://zodiacs.org');
    expect(tokyo.data.subject?.sun).toBe('pisces');
    expect(tokyo.data.shareUrl).toContain('s=pisces');
  });
  it('gives a figure the slug and its start month, scored from the first of the month like its page and card', async () => {
    const { data } = await getYearScore({ person: 'Jensen Huang' }, NOW, clock, 'https://zodiacs.org');
    expect(data.from).toBe('2026-11-01');
    expect(data.shareUrl).toBe('https://zodiacs.org/share/year-score/?p=jensen-huang&m=2026-11');
    const backtest = await getYearScore({ person: 'Jensen Huang', from: '2026-07-17' }, NOW, clock, 'https://zodiacs.org');
    expect(backtest.data.shareUrl).toBeNull();
  });
});

describe('get_year_score for a named figure (ZOD-12)', () => {
  const clock = createLocalTimeModule();
  afterAll(() => clock.dispose());
  const reader = /\b(?:earnings?|money|spending|agreements?|energy|you|your|yourself|way of loving|emotional life|career|work)\b/iu;
  it('uses neutral words for the summary, the months and the drivers, and says what the number is not', async () => {
    for (const person of ['Jensen Huang', 'Taylor Swift', 'Lionel Messi']) {
      const { data } = await getYearScore({ person }, NOW, clock, 'https://zodiacs.org');
      expect(data.status).toBe('found');
      expect(data.summary, person).toBe(figureTierSummary(scoreTier(data.score!).key));
      expect(data.limits, person).toContain(FIGURE_NOTE);
      const words = [data.summary, data.best?.line, data.hardest?.line, ...data.drivers.flatMap((driver) => [driver.title, driver.line])].filter(Boolean).join(' ');
      expect(words, person).not.toMatch(reader);
      for (const month of [data.best, data.hardest]) if (month) expect(month.line).toMatch(/^[A-Z][a-z]+ \d{4}: \d{1,2}\.\d\/10\.$/u);
      for (const driver of data.drivers) expect(driver.title).toContain(`${person}'s`);
    }
  });
  it('keeps a person’s own reading in the reader’s words, with its strongest and most demanding months', async () => {
    const { data } = await getYearScore({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(data.best!.month).not.toBe(data.hardest!.month);
    expect(data.summary).toBe(`${scoreTier(data.score!).summary} ${data.best!.name} is the year's strongest month and ${data.hardest!.name} its most demanding, so lean into the first and pace yourself through the second.`);
    expect(data.summary).not.toMatch(/[\u2013\u2014]/u);
    expect(data.limits).not.toContain(FIGURE_NOTE);
  });
});

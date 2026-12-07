import { afterAll, describe, expect, it } from 'vitest';
import { createServer, request, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { EVERY_AI_TOOL_NAME, SOLAR_RETURN_SWITCH_ENV, UNDER_13_REFUSAL } from './contracts';
import { createLocalTimeModule } from '../../api/_compute/local-time.mjs';
import { getSolarReturn } from './features/solar-return';
import { MINOR_NOTE } from './features/reading-guards';
import { REPEATED_BIRTH_TIME } from '../lib/vedic-signs/clock';
import { parseSolarReturnShare } from '../lib/solar-return/share';
import { handleSolarReturnImageRequest, handleSolarReturnLinkRequest, isResultShareRoute } from '../server/result-preview';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';
import type { HoroscopeWindow } from './horoscope/window';
import vercel from '../../vercel.json';

/** ZODIACS_SOLAR_RETURN_ENABLED stays off until the owner switches it on; off, the server answers as main does. */
const FIXTURE = JSON.parse(readFileSync(new URL('./accounts/flag-off.fixture.json', import.meta.url), 'utf8')) as Record<string, Record<string, { text: string }>>;
const servers: Server[] = [];
afterAll(async () => { await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve())))); });
const NOW = new Date('2026-11-09T08:00:00Z');
const COVERAGE = { ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1' };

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

describe('the solar return switch', () => {
  it('off: tools/list and get_capabilities as main answers them, and the tool is unknown', async () => {
    expect(SOLAR_RETURN_SWITCH_ENV).toBe('ZODIACS_SOLAR_RETURN_ENABLED');
    for (const value of [undefined, '0', 'true']) {
      const counted: string[] = [];
      const host = await serve({ ...COVERAGE, ZODIACS_SOLAR_RETURN_ENABLED: value }, counted);
      expect((await post(host, rpc('tools/list'))).text).toBe(FIXTURE.coverage.toolsList.text);
      expect((await post(host, rpc('tools/call', { name: 'get_solar_return', arguments: { birthDate: '1990-05-03' } }))).text).toBe(FIXTURE.coverage.save.text);
      expect(counted).toEqual([]);
    }
  });
  it('on: lists get_solar_return last, every other tool as main, answers and counts, and refuses a child', async () => {
    const counted: string[] = [];
    const host = await serve({ ...COVERAGE, ZODIACS_SOLAR_RETURN_ENABLED: '1' }, counted);
    const tools = message((await post(host, rpc('tools/list'))).text).result.tools as Record<string, any>[];
    expect(tools.map((tool) => tool.name)).toEqual([...EVERY_AI_TOOL_NAME, 'get_solar_return']);
    expect(JSON.stringify(tools.slice(0, -1))).toBe(JSON.stringify(message(FIXTURE.coverage.toolsList.text).result.tools));
    expect(tools.at(-1)!.description).not.toMatch(/[–—]/u);
    const result = message((await post(host, rpc('tools/call', { name: 'get_solar_return', arguments: { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 } }))).text).result;
    expect(result.isError).toBe(false);
    expect(result.structuredContent.data).toMatchObject({ which: 'next', returnYear: 2027, sun: 'taurus', timeKnown: true, placed: true, shareUrl: null });
    expect(result.structuredContent.data.pageUrl).toBe('https://zodiacs.org/solar-return/?ref=assistant');
    expect(counted).toEqual(['get_solar_return']);
    const shareHost = await serve({ ...COVERAGE, ZODIACS_SOLAR_RETURN_ENABLED: '1', PUBLIC_SOLAR_RETURN_SHARE_ENABLED: '1' });
    const withShare = message((await post(shareHost, rpc('tools/call', { name: 'get_solar_return', arguments: { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 } }))).text).result;
    expect(withShare.structuredContent.data.shareUrl).toContain('https://zodiacs.org/share/solar-return/');
    const child = message((await post(host, rpc('tools/call', { name: 'get_solar_return', arguments: { birthDate: '2020-01-01' } }))).text).result;
    expect(child.structuredContent.error.message).toBe(UNDER_13_REFUSAL);
  });
});

describe('getSolarReturn', () => {
  const clock = createLocalTimeModule();
  afterAll(() => clock.dispose());
  const banned = /\b(?:buy|sell|stocks?|crypto\w*|bitcoin|diagnos\w*|death|die|dies|dying|doom\w*)\b|\byou will (?:win|lose)\b|[–—]/iu;

  it('gives the next birthday’s chart with every theme when the time and place are known, and keeps birth details out of links', async () => {
    const { data, links } = await getSolarReturn({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 }, NOW, clock, 'https://zodiacs.org');
    expect(data.instantUtc.slice(0, 10)).toMatch(/^2027-05-0[2-4]$/u);
    expect(data.rising).not.toBeNull();
    expect(data.themes.map((theme) => theme.kind)).toEqual(['rising', 'sun-house', 'moon', 'jupiter', 'saturn', 'aspect']);
    expect(data.placements.find((row) => row.body === 'Sun')).toMatchObject({ sign: 'taurus' });
    expect(data.placements.every((row) => row.house !== null)).toBe(true);
    // The return falls on the birthday, so its date is in the answer; the year, time and place of birth are not, and no link carries the birthday.
    const text = JSON.stringify({ data, links });
    for (const detail of ['1990', '08:30', '40.42']) expect(text).not.toContain(detail);
    for (const url of [data.pageUrl, data.shareUrl!, ...links.map((link) => link.url)]) expect(url).not.toMatch(/05-03|1990|0503|Madrid|40\.4/u);
    expect(parseSolarReturnShare(new URL(data.shareUrl!).searchParams)).toMatchObject({ sun: 'taurus', year: 2027, jupiter: data.placements.find((row) => row.body === 'Jupiter')!.sign });
    expect(data.themes.map((theme) => theme.line).join(' ')).not.toMatch(banned);
    expect(data.confidenceLabel).toBe('Reading confidence 70%');
  });
  it('links to the birthday report only while the site has it switched on', async () => {
    const args = { birthDate: '1990-05-03' };
    const off = await getSolarReturn(args, NOW, clock, 'https://zodiacs.org');
    expect(off.links.map((link) => link.url)).not.toContain('https://zodiacs.org/birthday-report/');
    const on = await getSolarReturn(args, NOW, clock, 'https://zodiacs.org', true);
    expect(on.links.map((link) => link.url)).toContain('https://zodiacs.org/birthday-report/');
  });
  it('leaves out the Moon, rising sign and houses without a birth time, and says so', async () => {
    const { data } = await getSolarReturn({ birthDate: '1990-05-03' }, NOW, clock, 'https://zodiacs.org');
    expect(data.rising).toBeNull();
    expect(data.placements.some((row) => row.body === 'Moon')).toBe(false);
    expect(data.placements.every((row) => row.house === null)).toBe(true);
    expect(data.themes.map((theme) => theme.kind)).toEqual(['jupiter', 'saturn', 'aspect']);
    expect(data.limits.join(' ')).toContain('No birth time was given');
    expect(data.confidenceLabel).toBe('Reading confidence 55%');
  });
  it('casts an untimed birth from 12:00 UTC whatever the zone, as the site does, and says the return can move by about a day', async () => {
    const tokyo = await getSolarReturn({ birthDate: '1990-05-03', zone: 'Asia/Tokyo' }, NOW, clock, 'https://zodiacs.org');
    const plain = await getSolarReturn({ birthDate: '1990-05-03' }, NOW, clock, 'https://zodiacs.org');
    expect(tokyo.data.instantUtc).toBe(plain.data.instantUtc);
    expect(tokyo.data.placements).toEqual(plain.data.placements);
    expect(tokyo.data.themes).toEqual(plain.data.themes);
    expect(tokyo.data.sun).toBe('taurus');
    expect(tokyo.data.shareUrl).toBe(plain.data.shareUrl);
    for (const { data } of [tokyo, plain]) {
      expect(data.limits.join(' ')).toContain('about a day');
      expect(data.limits.join(' ')).not.toContain('half a day');
    }
  });
  it('gives an untimed return as its UTC date, not a clock time, on any clock', async () => {
    const plain = await getSolarReturn({ birthDate: '1990-05-03' }, NOW, clock, 'https://zodiacs.org');
    const elsewhere = await getSolarReturn({ birthDate: '1990-05-03', zone: 'Asia/Tokyo', currentZone: 'America/Los_Angeles' }, NOW, clock, 'https://zodiacs.org');
    for (const { data } of [plain, elsewhere]) {
      expect(data.local).toMatch(/^[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2} \d{4}$/u);
      expect(data.local).not.toMatch(/\d\d:\d\d/u);
      expect(data.zone).toBe('UTC');
      expect(data.limits).toContain('Without a birth time the return is given as its date in UTC, not a clock time, and it can be a day either side.');
      expect(data.limits.join(' ')).not.toMatch(/The time is/u);
    }
    expect(elsewhere.data.local).toBe(plain.data.local);
    expect(plain.data.local).toBe(new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(plain.data.instantUtc)).replace(',', ''));
    // A timed birth keeps its clock time on the person's clock.
    const timed = await getSolarReturn({ birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(timed.data.local).toMatch(/, \d\d:\d\d$/u);
    expect(timed.data.zone).toBe('Europe/Madrid');
    expect(timed.data.limits).toContain('The time is on the birthplace clock (Europe/Madrid) because no current time zone was given.');
  });
  it('names no Sun sign and gives no share link when an untimed birth day straddles a sign change', async () => {
    // The Sun entered Aries on 20 March 1990 at 21:19 UTC.
    const { data } = await getSolarReturn({ birthDate: '1990-03-20' }, NOW, clock, 'https://zodiacs.org');
    expect(data.sun).toBeNull();
    expect(data.shareUrl).toBeNull();
    // On the Tokyo clock the day ended at 14:59 UTC, before the change: still Pisces all day.
    const tokyo = await getSolarReturn({ birthDate: '1990-03-20', zone: 'Asia/Tokyo' }, NOW, clock, 'https://zodiacs.org');
    expect(tokyo.data.sun).toBe('pisces');
  });
  it('gives the current return when asked', async () => {
    const { data } = await getSolarReturn({ birthDate: '1990-05-03', which: 'current' }, NOW, clock, 'https://zodiacs.org');
    expect(data.instantUtc.slice(0, 4)).toBe('2026');
  });
  it('refuses skipped birth dates, reads a DST gap time on the new clock and says so, and notes repeated DST fold times', async () => {
    await expect(getSolarReturn({ birthDate: '2011-12-30', zone: 'Pacific/Apia' }, NOW, clock, 'https://zodiacs.org')).rejects.toThrow(RangeError);
    // Madrid, 25 March 1990: 02:30 never showed; it is read as 03:30, as every hosted tool reads it, and said first.
    const gap = await getSolarReturn({ birthDate: '1990-03-25', time: '02:30', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(gap.data.limits[0]).toBe('The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day. Zodiacs reads it as the same moment on the new clock, an hour later. Check the birth time if it matters.');
    const fold = await getSolarReturn({ birthDate: '1990-09-30', time: '02:10', zone: 'Europe/Madrid' }, NOW, clock, 'https://zodiacs.org');
    expect(fold.data.limits).toContain(REPEATED_BIRTH_TIME);
  });
  it('suppresses rising sign and houses at geographic poles while preserving them for valid near-pole coordinates', async () => {
    for (const latitude of [90, -90]) {
      const { data } = await getSolarReturn({ birthDate: '1990-05-03', time: '08:30', zone: 'UTC', latitude, longitude: 0 }, NOW, clock, 'https://zodiacs.org');
      expect(data.rising).toBeNull();
      expect(data.placements.every((row) => row.house === null)).toBe(true);
      expect(data.limits.join(' ')).toContain('geographic pole');
    }
    for (const latitude of [89.999, -89.999]) {
      const { data } = await getSolarReturn({ birthDate: '1990-05-03', time: '08:30', zone: 'UTC', latitude, longitude: 0 }, NOW, clock, 'https://zodiacs.org');
      expect(data.rising).not.toBeNull();
      expect(data.placements.every((row) => row.house !== null)).toBe(true);
      expect(data.limits.join(' ')).not.toContain('geographic pole');
    }
  });
  it('applies the non-rolling leap-day under-18 cutoff and keeps minor 5th-house copy free of romance or duplicated words', async () => {
    const leapDay = new Date('2028-02-29T12:00:00Z');
    const { data } = await getSolarReturn({ birthDate: '2010-03-01', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 }, leapDay, clock, 'https://zodiacs.org');
    expect(data.under18).toBe(true);
    expect(data.limits).toContain(MINOR_NOTE);
    const themeText = data.themes.map((t) => `${t.title} ${t.line}`).join(' ');
    expect(themeText).not.toMatch(/\b(?:romance|romantic|play,\s*play)\b/iu);
  });
  it('aligns shareUrl year with the local returnYear across UTC New Year boundaries', async () => {
    // 1990-01-01 00:10 UTC: next solar return after 2026-11-09 falls late on 2026-12-31 UTC, which is 2027-01-01 in Pacific/Auckland.
    const { data } = await getSolarReturn({ birthDate: '1990-01-01', time: '00:10', zone: 'UTC', currentZone: 'Pacific/Auckland' }, NOW, clock, 'https://zodiacs.org');
    expect(data.shareUrl).not.toBeNull();
    expect(parseSolarReturnShare(new URL(data.shareUrl!).searchParams)!.year).toBe(data.returnYear);
    // Late 2199-12-31 UTC is already 2200 in Pacific/Kiritimati; parseSolarReturnShare accepts y=2200 so the share link resolves.
    const late2199 = await getSolarReturn({ birthDate: '2000-12-31', time: '12:00', zone: 'UTC', currentZone: 'Pacific/Kiritimati' }, new Date('2199-11-01T00:00:00Z'), clock, 'https://zodiacs.org');
    expect(late2199.data.returnYear).toBe(2200);
    expect(late2199.data.shareUrl).not.toBeNull();
    expect(parseSolarReturnShare(new URL(late2199.data.shareUrl!).searchParams)!.year).toBe(2200);
  });
  it('validates historical LMT clock gaps using the unrounded longitude', async () => {
    // At longitude -0.2149 in Africa/Accra, 1915-11-02 00:00 fell in the local mean time transition gap
    // (rounding to -0.21 would shift LMT by ~1s and wrongly accept the skipped time).
    const skipped = await getSolarReturn({
      birthDate: '1915-11-02', time: '00:00', zone: 'Africa/Accra', latitude: 5.55, longitude: -0.2149,
    }, NOW, clock, 'https://zodiacs.org');
    expect(skipped.data.limits[0]).toMatch(/^The birth time given did not exist on the birthplace clock/u);
  });
});

describe('the solar return share card', () => {
  it('is routed through the share function and draws a card and a page with no birth detail', async () => {
    expect(isResultShareRoute('solar-return-link') && isResultShareRoute('solar-return-image')).toBe(true);
    expect((vercel as { rewrites: unknown[] }).rewrites).toContainEqual({ source: '/share/solar-return/', destination: '/api/compatibility?__zodiacs_share=solar-return-link' });
    const image = await handleSolarReturnImageRequest(new Request('https://zodiacs.org/api/og/solar-return-image?s=taurus&y=2027&r=leo&j=leo'));
    expect(image.headers.get('content-type')).toBe('image/jpeg');
    const html = await (await handleSolarReturnLinkRequest(new Request('https://zodiacs.org/share/solar-return/?s=taurus&y=2027&r=leo&j=leo'))).text();
    expect(html).toContain('My 2027 solar return: Leo rising');
    expect(html).toContain('href="/solar-return/"');
    expect(html).not.toMatch(/[–—]/u);
    for (const query of ['s=taurus&y=2027&j=leo&d=05-03', 's=taurus&y=27&j=leo', 's=taurus&y=2027']) expect(parseSolarReturnShare(new URLSearchParams(query)), query).toBeNull();
  }, 30_000);
});

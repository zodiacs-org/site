import { describe, expect, it } from 'vitest';
import { friendlyArguments, isZoneAbbreviation, readClock, readFullDate, readMonthDay } from './friendly-input';
import { EVERY_TOOL_NAME, INPUT_SCHEMAS, inputSchemaFor } from './contracts';
import { executeAiTool, normaliseToolCall } from './tools';
import committedWindow from '../data/horoscope-window.json';
import type { HoroscopeWindow } from './horoscope/window';

/** ZOD-441: what people write is read in the form the schemas take, when it has exactly one reading. */
describe('friendly input', () => {
  it('reads dates with the month\'s name, or with the year first, as YYYY-MM-DD', () => {
    for (const text of ['June 15, 1990', '15 June 1990', 'Jun 15 1990', '1990/06/15', 'June 15th, 1990', '15th of June, 1990', '15-Jun-1990', '1990 June 15', ' 1990.6.15 ', 'JUNE 15 1990', 'jun. 15, 1990']) {
      expect(readFullDate(text), text).toEqual({ value: '1990-06-15' });
    }
    expect(readFullDate('Sept 3 2001')).toEqual({ value: '2001-09-03' });
    // A day the calendar lacks keeps its numbers, so the tool refuses it as before.
    expect(readFullDate('February 30, 2026')).toEqual({ value: '2026-02-30' });
  });

  it('refuses to guess the order of a date written in numbers with the year last', () => {
    for (const text of ['03/04/1990', '3-4-1990', '03.04.1990', '31/12/1988', '04/03/90', '31 01 1990', ' 31 / 1 / 1990 ']) expect(readFullDate(text), text).toEqual({ ambiguous: true });
    expect(readFullDate('1990 6 15')).toEqual({ value: '1990-06-15' });
  });

  it('reads nothing into text with no single date in it', () => {
    for (const text of ['the third of May', 'May 1990', 'June 15, 90', '1990', 'tomorrow', '1990-06-15T10:00', 'June 45, 1990', 'Smarch 3 1990', 'Monday, January 5, 1990', '32/13/2020', '31/04/1990']) expect(readFullDate(text), text).toBeNull();
  });

  it('reads a birthday with the month\'s name and no year as MM-DD', () => {
    expect(readMonthDay('June 15')).toBe('06-15');
    expect(readMonthDay('15th of June')).toBe('06-15');
    expect(readMonthDay('6/15')).toBeNull();
    expect(readMonthDay('June 15, 1990')).toBeNull();
  });

  it('reads 12-hour and loose 24-hour times as HH:MM', () => {
    const times: [string, string][] = [['2:30 PM', '14:30'], ['9:05 am', '09:05'], ['12:00 AM', '00:00'], ['12:30pm', '12:30'], ['12 PM', '12:00'], ['2 p.m.', '14:00'], ['11.45 pm', '23:45'], ['9:05', '09:05'], ['14:30:00', '14:30']];
    for (const [text, clock] of times) expect(readClock(text), text).toBe(clock);
    for (const text of ['13:30 PM', '0:30 am', '25:99', '14:30:15', 'noon', '2:75 pm']) expect(readClock(text), text).toBeNull();
  });

  it('tells a zone abbreviation or a fixed offset from a zone with a place', () => {
    for (const text of ['EST', 'EDT', 'PST', 'PDT', 'CST', 'MST', 'IST', 'CET', 'BST', 'GMT+2', 'utc-05:00', 'est', ' UTC +5:30 ']) expect(isZoneAbbreviation(text), text).toBe(true);
    for (const text of ['UTC', 'GMT', 'Etc/UTC', 'GMT+0', 'Etc/GMT+2', 'America/New_York', 'Europe/London', 'EST5EDT', 'Asia/Kolkata']) expect(isZoneAbbreviation(text), text).toBe(false);
  });

  it('normalises the fields a schema names, nested ones included, and leaves the rest alone', () => {
    const { args, refusal } = friendlyArguments({ a: { birthDate: 'May 3, 1990', time: '8:30 am', zone: 'Europe/Madrid' }, b: { birthDate: '1988/11/21' } }, INPUT_SCHEMAS.get_compatibility);
    expect(refusal).toBeNull();
    expect(args).toEqual({ a: { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, b: { birthDate: '1988-11-21' } });
    const sign = friendlyArguments({ sign: '  SCORPIO  ', focus: 'Love', period: 'DAY' }, INPUT_SCHEMAS.get_horoscope);
    expect(sign.args).toEqual({ sign: 'scorpio', focus: 'love', period: 'day' });
    const body = friendlyArguments({ kind: 'Retrograde', body: 'mercury' }, INPUT_SCHEMAS.check_sky_fact);
    expect(body.args).toEqual({ kind: 'retrograde', body: 'Mercury' });
    // Nothing to change: the very same object comes back.
    const same = { birthDate: '1990-06-15', time: '14:30' };
    expect(friendlyArguments(same, INPUT_SCHEMAS.get_natal_chart).args).toBe(same);
  });

  it('refuses an ambiguous numeric date and a zone abbreviation by field, without repeating the value', () => {
    const date = friendlyArguments({ birthDate: '03/04/1990' }, INPUT_SCHEMAS.get_natal_chart);
    expect(date.refusal).toBe('birthDate is written in numbers that can be read day first or month first. Give it as YYYY-MM-DD, such as 1994-05-14, or with the month\'s name, such as 14 May 1994.');
    const nested = friendlyArguments({ a: { birthDate: '1990-05-03' }, b: { birthDate: '21/11/1988' } }, INPUT_SCHEMAS.get_compatibility);
    expect(nested.refusal).toMatch(/^b\.birthDate is written in numbers/u);
    const zone = friendlyArguments({ birthDate: '1990-05-03', time: '08:30', zone: 'EST' }, INPUT_SCHEMAS.get_natal_chart);
    expect(zone.refusal).toMatch(/^zone needs a time zone with a place in its name, such as America\/New_York or Europe\/London\./u);
    for (const text of [date.refusal, nested.refusal, zone.refusal]) {
      expect(text).not.toMatch(/03\/04\/1990|21\/11\/1988|\bEST\b|[\u2013\u2014]/u);
      expect(text).not.toMatch(/get_|_[a-z]+\(|tool/u);
    }
  });

  it('preserves every own key at each normalized level for the strict schema', () => {
    const schema = INPUT_SCHEMAS.get_compatibility;
    const input = JSON.parse('{"a":{"birthDate":"May 3, 1990","__proto__":null},"b":{"birthDate":"1990-05-14"},"__proto__":{"marker":1}}');
    const normalized = friendlyArguments(input, schema).args as typeof input;
    expect(normalized.a.birthDate).toBe('1990-05-03');
    for (const [before, after] of [[input, normalized], [input.a, normalized.a]]) {
      expect(Object.keys(after)).toEqual(Object.keys(before));
      expect(Object.getOwnPropertyDescriptor(after, '__proto__')?.value).toEqual(before.__proto__);
    }
    const checked = schema.safeParse(normalized);
    expect(checked.error?.issues.filter(i => i.code === 'unrecognized_keys').map(i => i.path)).toEqual([['a'], []]);
  });

  it('finds a field kind for every date, clock, zone and list field of every tool', () => {
    // A field whose form these rules cannot read would silently go unread; each pattern in use is one they know.
    for (const tool of EVERY_TOOL_NAME) {
      let schema;
      try { schema = inputSchemaFor(tool, true, { yearScorePeople: true }); } catch { continue; }
      expect(() => friendlyArguments({}, schema), tool).not.toThrow();
    }
  });
});

describe('friendly input on the tools', () => {
  const now = new Date(`${(committedWindow as HoroscopeWindow).generatedFor}T12:00:00Z`);
  const dependencies = { occasions: true, coverage: true, horoscopeWindow: async () => committedWindow as HoroscopeWindow, now: () => now };

  it('gives the same chart for a written date and time as for the ISO form', async () => {
    const plain = await executeAiTool('get_natal_chart', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 }, dependencies);
    const written = await executeAiTool('get_natal_chart', { birthDate: 'May 3rd, 1990', time: '8:30 AM', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7 }, dependencies);
    expect(plain.ok).toBe(true);
    expect(JSON.stringify(written)).toBe(JSON.stringify(plain));
  });

  it('reads a sign in capitals for a horoscope', async () => {
    const result = await executeAiTool('get_horoscope', { sign: '  SCORPIO ' }, dependencies);
    expect(result).toMatchObject({ ok: true, data: { sign: 'scorpio' } });
  });

  it('refuses an ambiguous date and a zone abbreviation in plain words', async () => {
    const ambiguous = await executeAiTool('get_natal_chart', { birthDate: '03/04/1990' }, dependencies);
    expect(ambiguous).toMatchObject({ ok: false, error: { code: 'invalid-arguments' } });
    expect(JSON.stringify(ambiguous)).not.toContain('03/04/1990');
    const zone = await executeAiTool('get_natal_chart', { birthDate: '1990-05-03', time: '08:30', zone: 'EST', latitude: 40.71, longitude: -74.01 }, dependencies);
    expect(zone).toMatchObject({ ok: false, error: { code: 'invalid-arguments', message: expect.stringMatching(/^zone needs a time zone with a place in its name/u) } });
    const nested = await executeAiTool('get_compatibility', { a: { birthDate: '1990-05-03', time: '08:30', zone: 'PST' }, b: { birthDate: '1988-11-21' } }, dependencies);
    expect(nested).toMatchObject({ ok: false, error: { message: expect.stringMatching(/^a\.zone needs a time zone/u) } });
  });

  it('still refuses a day the calendar does not have, however it is written', async () => {
    for (const birthDate of ['1990-02-30', 'February 30, 1990', '30 Feb 1990']) {
      const result = await executeAiTool('get_natal_chart', { birthDate }, dependencies);
      expect(result, birthDate).toMatchObject({ ok: false, error: { message: expect.stringMatching(/birthDate must be a real date/u) } });
    }
    // A horoscope's date too: never rolled on to 2 March, and never a failed calculation.
    for (const date of ['2026-02-30', 'February 30, 2026', '2026-12-32']) {
      const result = await executeAiTool('get_horoscope', { sign: 'leo', date }, dependencies);
      expect(result, date).toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'date must be a real date, such as 2026-12-01.' } });
    }
  });

  it.each([true, false])('validates the horoscope birth date with occasions set to %s', async occasions => {
    for (const birthDate of ['February 30, 1990', '2026-02-30']) {
      const result = await executeAiTool('get_horoscope', { sign: 'leo', birthDate }, { ...dependencies, occasions });
      expect(result).toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'The birth date must be a real date from 1800 to 2199.' } });
    }
    const valid = await executeAiTool('get_horoscope', { sign: 'leo', birthDate: 'February 29, 1992' }, { ...dependencies, occasions });
    expect(valid.ok).toBe(true);
  });

  it('puts a child\'s birth date before any request to rewrite a field', async () => {
    const year = now.getUTCFullYear() - 5;
    const result = await executeAiTool('get_natal_chart', { birthDate: `${year}-06-01`, zone: 'EST' }, dependencies);
    expect(result).toMatchObject({ ok: false, error: { message: expect.stringMatching(/not directed at children under 13/u) } });
  });

  it('normalises a JSON-RPC call in place and reports what it could not read', () => {
    const message = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_natal_chart', arguments: { birthDate: '15 June 1990', time: '2:30 pm' } } };
    expect(normaliseToolCall(message)).toEqual({ changed: true, refusal: null });
    expect(message.params.arguments).toEqual({ birthDate: '1990-06-15', time: '14:30' });
    const ambiguous = { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_natal_chart', arguments: { birthDate: '06/07/1990' } } };
    expect(normaliseToolCall(ambiguous)).toMatchObject({ changed: false, refusal: expect.stringMatching(/^birthDate is written in numbers/u) });
    expect(normaliseToolCall({ jsonrpc: '2.0', id: 3, method: 'tools/list' })).toEqual({ changed: false, refusal: null });
    expect(normaliseToolCall({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'no_such_tool', arguments: { date: 'June 1, 2020' } } })).toEqual({ changed: false, refusal: null });
  });
});

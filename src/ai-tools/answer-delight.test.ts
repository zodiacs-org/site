import { describe, expect, it } from 'vitest';
import { executeAiTool, type AiDependencies } from './tools';
import { alertLine, mentionsMoon, namesEvent, skyAlert, skyAlertEvents, type SkyAlertEvent } from './sky-alerts';
import {
  COLLEAGUE_QUESTIONS, MOON_WAY, RISING_WAY, SUN_WAY, compatibilityHeadline, compatibilityNextStep, famousNextStep, friendQuestion, goodDaysHeadline, horoscopeNextStep, isGreeting,
  natalHeadline, natalNextStep, starterGuide, starterPrompts, strongestStretch, welcomeLines, withCompatibilityDelight, withYearScoreDelight, yearScoreHeadline, yearScoreNextStep,
} from './answer-delight';
import { UNDER_13_REFUSAL } from './contracts';
import { MINOR_NOTE } from './features/reading-guards';
import { figureTierSummary, scoreTier } from '../lib/year-score/tier';
import { GOAL_RULES } from '../lib/good-days/goals';
import { pairFacts } from '../lib/compat';
import { SIGNS as SIGN_TABLE } from '../lib/signs';
import { SUN } from '../lib/interpretations';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import { loadPlaceTable } from './features/place-table';
import type { HoroscopeWindow } from './horoscope/window';
import type { YearScoreData } from './features/year-score';
import type { CompatibilityData } from './features/compatibility';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

/**
 * ZOD-439. The hosted answers add a first line worth sending a friend, the one major sky event of the next 48 hours,
 * one real reason to keep talking, and a welcome for "hi" and "help". Since 0.7.2 (ZOD-441) each has its own optional
 * field (headline, skyAlert, nextStep), so it is said once. Every alert here is checked against get_upcoming_events'
 * own search.
 */
const DASH = /[\u2013\u2014]/u;
const TOOL_NAME = /\b(?:get|check|find|open|explain|search|draw|save)_[a-z_]+\b|\btools\/list\b/u;
const ORDER = /\b(?:do not|don't|tell the user|call |ask the user|ask for the birth date|say so plainly|make sure)\b/iu;
const BANNED = /\b(?:delve|unlock|embark|tapestry|vibrant|elevate|empower|harness|cosmic|celestial dance|journey of)\b|in today's world/iu;
const ROMANCE = /\b(?:love|loving|lover|romance|romantic|attraction|intimacy|sexual|chemistry|dating|flirt\w*|compatib\w*|partner\w*)\b/iu;
const clean = (text: string, label: string) => {
  expect(text, label).not.toMatch(DASH);
  expect(text, label).not.toMatch(TOOL_NAME);
  expect(text, label).not.toMatch(ORDER);
  expect(text, label).not.toMatch(BANNED);
};

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const;
const ALL_ON: AiDependencies = {
  occasions: true, coverage: true, yearScore: true, solarReturn: true, numerology: true, goodDays: true, personal: true,
  horoscopeWindow: async () => committedWindow as HoroscopeWindow,
  horoscopeMonths: async () => committedMonths,
  horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram,
  placeTable: async () => loadPlaceTable(),
};
async function call(tool: string, args: unknown, now: string, dependencies: AiDependencies = ALL_ON) {
  const result = await executeAiTool(tool as never, args, { ...dependencies, now: () => new Date(now) });
  if (!result.ok) throw new Error(`${tool}: ${result.error.message}`);
  return result.data as any;
}

/**
 * get_upcoming_events' own events over a window: the solved instants its calculation carries under its receipt, each
 * with the minute the published list shows for it.
 */
async function upcoming(from: string, to: string) {
  const data = await call('get_upcoming_events', { from, to }, from, {});
  const solved = data.calculation.result.events as { kind: string; at: string; body?: string; type?: string; sign: string; retrograde?: boolean }[];
  return solved.map((event, index) => ({ ...event, shown: (data.events[index] as { at: string }).at }));
}
const minute = (iso: string) => iso.slice(0, 16);

describe('the 48-hour sky alert, from the event search get_upcoming_events runs on DE440', () => {
  it('fires for a full Moon, with the search\'s own sign and time, on the reader\'s clock', async () => {
    const now = new Date('2026-12-23T11:28:00Z');
    const alert = skyAlert({ from: now, now, zone: 'UTC', live: true })!;
    const full = (await upcoming('2026-12-23T00:00:00Z', '2026-12-26T00:00:00Z')).find((event) => event.kind === 'lunation' && event.type === 'full')!;
    expect(alert).toMatchObject({ kind: 'full-moon', sign: full.sign, rank: 1 });
    expect(full.sign).toBe('cancer');
    expect(Math.abs(Date.parse(alert.at) - Date.parse(full.at))).toBeLessThan(1000);
    expect(minute(alert.at)).toBe('2026-12-24T01:28');
    expect(minute(full.shown)).toBe('2026-12-24T01:28');
    expect(alert.sentence).toBe('Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, tomorrow at 01:28 UTC.');
    expect(skyAlert({ from: now, now, zone: 'Asia/Bangkok', live: true })!.sentence).toBe('Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, tomorrow at 08:28 Bangkok time (01:28 UTC).');
    // On a clock behind UTC the same moment is still today, and the UTC time says its own date.
    expect(skyAlert({ from: now, now, zone: 'America/Los_Angeles', live: true })!.sentence).toBe('Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, today at 17:28 Los Angeles time (01:28 UTC on 24 December).');
    // A zone with no place in its name is local time, never a misleading GMT+5.
    expect(skyAlert({ from: now, now, zone: 'Etc/GMT+5', live: true })!.sentence).toBe('Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, today at 20:28 local time (01:28 UTC on 24 December).');
  });

  it('puts an eclipse first, from the eclipse table, ahead of its own new Moon', async () => {
    const now = new Date('2026-08-11T20:00:00Z');
    const [first, second] = skyAlertEvents(now, now);
    expect(first).toMatchObject({ kind: 'solar-eclipse', type: 'total', sign: 'leo', rank: 0, at: '2026-08-12T17:45:53.037Z' });
    const newMoon = (await upcoming('2026-08-11T00:00:00Z', '2026-08-14T00:00:00Z')).find((event) => event.kind === 'lunation' && event.type === 'new')!;
    expect(second).toMatchObject({ kind: 'new-moon', sign: newMoon.sign });
    expect(Math.abs(Date.parse(second.at) - Date.parse(newMoon.at))).toBeLessThan(1000);
    // The published list shows each event to the nearest minute, and so does the alert.
    expect(minute(newMoon.shown)).toBe('2026-08-12T17:37');
    expect(skyAlert({ from: now, now, zone: 'UTC', live: true })!.sentence).toBe('Coming up in the sky: a total solar eclipse in Leo peaks in about 22 hours, tomorrow at 17:46 UTC.');
    const lunar = new Date('2026-03-02T12:00:00Z');
    expect(skyAlert({ from: lunar, now: lunar, zone: 'UTC', live: true })!.sentence).toBe('Coming up in the sky: a total lunar eclipse in Virgo peaks in about 24 hours, tomorrow at 11:34 UTC.');
  });

  it('fires for a retrograde station with the search\'s own instant, and ranks a new Moon above a station', async () => {
    const now = new Date('2027-01-09T23:00:00Z');
    const alert = skyAlert({ from: now, now, zone: 'UTC', live: true })!;
    const station = (await upcoming('2027-01-09T00:00:00Z', '2027-01-12T00:00:00Z')).find((event) => event.kind === 'station' && event.body === 'Mars')!;
    expect(alert).toMatchObject({ kind: 'station', body: 'Mars', type: station.type, sign: station.sign });
    expect(Math.abs(Date.parse(alert.at) - Date.parse(station.at))).toBeLessThan(1000);
    expect(minute(station.shown)).toBe('2027-01-10T12:59');
    expect(alert.sentence).toBe('Coming up in the sky: Mars turns retrograde in Virgo in about 14 hours, tomorrow at 12:59 UTC.');
    expect(skyAlert({ from: now, now, zone: 'Asia/Bangkok', live: true })!.sentence).toBe('Coming up in the sky: Mars turns retrograde in Virgo in about 14 hours, today at 19:59 Bangkok time (12:59 UTC).');
    const ranked = skyAlertEvents(new Date('2026-12-09T00:00:00Z'), new Date('2026-12-09T00:00:00Z'));
    expect(ranked.map((event) => [event.kind, event.body])).toEqual([['new-moon', null], ['station', 'Saturn']]);
    expect(skyAlert({ from: new Date('2026-12-09T00:00:00Z'), now: new Date('2026-12-09T00:00:00Z'), zone: 'UTC', live: true })!.sentence).toBe('Coming up in the sky: the new Moon in Sagittarius arrives in under an hour, today at 00:52 UTC.');
  });

  it('says a sign change and the season it begins, and leaves Mercury\'s and the Moon\'s sign changes out', async () => {
    const now = new Date('2026-12-21T12:00:00Z');
    expect(skyAlert({ from: now, now, zone: 'UTC', live: true })!.sentence).toBe('Coming up in the sky: the Sun enters Capricorn in about 9 hours, today at 20:50 UTC, and Capricorn season begins.');
    // Mercury enters Sagittarius on 6 December 2026: the search lists it, and the alert says nothing.
    const quiet = new Date('2026-12-05T00:00:00Z');
    const listed = await upcoming('2026-12-05T00:00:00Z', '2026-12-07T00:00:00Z');
    expect(listed.some((event) => event.kind === 'ingress' && event.body === 'Mercury' && event.sign === 'sagittarius')).toBe(true);
    expect(skyAlert({ from: quiet, now: quiet, zone: 'UTC', live: true })).toBeNull();
  });

  it('invents nothing when no major event falls within 48 hours, and never alerts about one already past', () => {
    const calm = new Date('2026-11-28T00:00:00Z');
    expect(skyAlertEvents(calm, calm)).toEqual([]);
    expect(skyAlert({ from: calm, now: calm, zone: 'UTC', live: true })).toBeNull();
    // From the start of 23 December, read at 02:00 on the 24th: the full Moon at 01:28 has passed.
    expect(skyAlert({ from: new Date('2026-12-23T00:00:00Z'), now: new Date('2026-12-24T02:00:00Z'), zone: 'UTC', live: true })).toBeNull();
    // Outside the engine's years the search cannot run, and no alert is guessed.
    expect(skyAlert({ from: new Date('2210-01-01T00:00:00Z'), now: new Date('2210-01-01T00:00:00Z'), zone: 'UTC', live: true })).toBeNull();
  });

  it('names the day, and the year when it is not this one, for a reading of a day still to come', () => {
    expect(skyAlert({ from: new Date('2026-12-23T00:00:00Z'), now: new Date('2026-12-21T12:00:00Z'), zone: 'UTC', live: false })!.sentence).toBe('Coming up in the sky: the full Moon in Cancer peaks on Thursday 24 December at 01:28 UTC.');
    expect(skyAlert({ from: new Date('2027-01-09T23:00:00Z'), now: new Date('2026-12-30T00:00:00Z'), zone: 'UTC', live: false })!.sentence).toBe('Coming up in the sky: Mars turns retrograde in Virgo on Sunday 10 January 2027 at 12:59 UTC.');
  });

  it('knows when an answer already names the event', () => {
    const full: SkyAlertEvent = { kind: 'full-moon', at: '2026-12-24T01:28:14.114Z', sign: 'cancer', body: null, type: null, backward: false, rank: 1 };
    expect(namesEvent(['The full Moon in Cancer lights up home.'], full)).toBe(true);
    expect(namesEvent(['Cancer season ends with a full Moon.'], full)).toBe(true);
    expect(namesEvent(['Last week\'s full Moon in Gemini is behind you.'], full)).toBe(false);
    const venus: SkyAlertEvent = { kind: 'ingress', at: '2026-12-04T08:12:39.852Z', sign: 'scorpio', body: 'Venus', type: null, backward: false, rank: 4 };
    expect(namesEvent(['Venus enters Scorpio'], venus)).toBe(true);
    expect(namesEvent(['Venus enters Sagittarius next month.'], venus)).toBe(false);
    const mars: SkyAlertEvent = { kind: 'station', at: '2027-01-10T12:59:11.366Z', sign: 'virgo', body: 'Mars', type: 'retrograde', backward: false, rank: 2 };
    expect(namesEvent(['Mars is not retrograde now. It next turns retrograde on Sun 10 Jan 2027.'], mars)).toBe(true);
    expect(namesEvent(['Mercury turns direct.'], mars)).toBe(false);
    // A new or full Moon the answer mentions, with its sign or without one, gets its time alone; another sign's is another Moon.
    expect(mentionsMoon(['The full moon puts home, family, and your private life on the day’s agenda.'], full)).toBe(true);
    expect(mentionsMoon(['The Full Moon in Cancer brings home into focus.'], full)).toBe(true);
    expect(mentionsMoon(['Last week\'s full Moon in Gemini is behind you.'], full)).toBe(false);
    expect(mentionsMoon(['The new moon puts home on the day’s agenda.'], full)).toBe(false);
    expect(mentionsMoon(['Venus enters Scorpio'], venus)).toBe(false);
    const alert = skyAlert({ from: new Date('2026-12-23T11:28:00Z'), now: new Date('2026-12-23T11:28:00Z'), zone: 'UTC', live: true })!;
    // The Moon's sign and the hours to go stay in the line, so neither is lost (0.7.2).
    expect(alertLine(alert, ['The full moon puts home on the day’s agenda.'])).toBe('The full Moon in Cancer this reading mentions peaks in about 14 hours, tomorrow at 01:28 UTC.');
    expect(alertLine(alert, ['Last week\'s full Moon in Gemini is behind you.'])).toBe(alert.sentence);
    expect(alertLine(alert, ['Finish one thing before you start the next.'])).toBe(alert.sentence);
    expect(alertLine(null, ['The full moon puts home on the day’s agenda.'])).toBeNull();
    // A station or a sign change the answer already names gets nothing; there is no time-alone line for them.
    const station = skyAlert({ from: new Date('2027-01-09T23:00:00Z'), now: new Date('2027-01-09T23:00:00Z'), zone: 'UTC', live: true })!;
    expect(station.timing).toBeNull();
    expect(alertLine(station, ['Mars turns retrograde in Virgo tomorrow.'])).toBeNull();
  });

  it('reads as one plain sentence: no dash, no tool name, no romance, whichever event and clock', () => {
    for (let day = 0; day < 120; day += 1) {
      const now = new Date(Date.parse('2026-12-01T06:00:00Z') + day * 86_400_000);
      for (const zone of ['UTC', 'Asia/Bangkok', 'America/New_York']) {
        const alert = skyAlert({ from: now, now, zone, live: true });
        if (!alert) continue;
        for (const line of [alert.sentence, alert.timing ?? '']) {
          clean(line, line);
          expect(line, line).not.toMatch(ROMANCE);
        }
        expect(alert.sentence, alert.sentence).toMatch(/^Coming up in the sky: [^.]+(?:\.\d+[^.]*)?\.$/u);
        expect(alert.timing ?? '', alert.sentence).toMatch(alert.kind === 'full-moon' || alert.kind === 'new-moon' ? /^The (?:new|full) Moon in [A-Z][a-z]+ this reading mentions (?:arrives|peaks) (?:in (?:under an hour|about an hour|about \d+ hours), )?(?:today|tomorrow|on [A-Z][a-z]+ \d+ [A-Z][a-z]+) at [^.]+\.$/u : /^$/u);
        // A reading in the event's own sign says "your sign" once, and names the sign at most once more (its season).
        for (const sign of SIGNS) {
          const read = skyAlert({ from: now, now, zone, live: true, sign })!;
          const name = `${sign.charAt(0).toUpperCase()}${sign.slice(1)}`;
          if (sign !== alert.sign) {
            expect(read.sentence, `${sign}: ${read.sentence}`).toBe(alert.sentence);
            continue;
          }
          for (const line of [read.sentence, read.timing ?? '']) {
            if (!line) continue;
            expect(line.match(/\byour sign\b/gu), `${sign}: ${line}`).toHaveLength(1);
            expect((line.match(new RegExp(`\\b${name}\\b`, 'gu')) ?? []).length, `${sign}: ${line}`).toBe(read.kind === 'ingress' && read.body === 'Sun' && line === read.sentence ? 1 : 0);
          }
        }
      }
    }
  });
});

/** A window of three days of plain readings, centred on `centre`, with no Moon receipts: no look ahead is added. */
function syntheticWindow(centre: string, today = 'Finish one thing before you start the next.'): HoroscopeWindow {
  const day = (offset: number) => new Date(Date.parse(`${centre}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  const reading = (surface: string, from: string, through: string, text: string) => ({ surface, period: { from, through, utcBasis: true }, title: surface, status: 'publishable', passages: [{ text, evidenceRefs: [] }] });
  return {
    ...(committedWindow as HoroscopeWindow), generatedFor: centre, evidence: {},
    editions: [-1, 0, 1].map((offset) => ({
      anchorDate: day(offset),
      signs: Object.fromEntries(SIGNS.map((sign) => [sign, {
        today: reading('today', day(offset), day(offset), today),
        love: reading('love', day(offset), day(offset), 'Say the kind thing plainly.'),
        career: reading('career', day(offset), day(offset), 'Clear the oldest task first.'),
        weekly: reading('weekly', day(-3), day(3), 'A week for steady work.'),
      }])),
    })),
  } as unknown as HoroscopeWindow;
}

describe('the sky alert in the readings that use the live sky', () => {
  const NOW = '2026-12-23T11:28:00Z';
  const ALERT = 'Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, tomorrow at 01:28 UTC.';
  const window = syntheticWindow('2026-12-23');
  const horoscopes: AiDependencies = { ...ALL_ON, horoscopeWindow: async () => window };

  it('get_horoscope: today\'s reading carries the alert and one next step, each in its own field; another day\'s is held to its own date', async () => {
    const STEP = 'Today also has a love reading and a career reading, and a birth date turns this into a personal forecast for your week.';
    const today = await call('get_horoscope', { sign: 'leo', zone: 'UTC' }, NOW, horoscopes);
    expect({ skyAlert: today.skyAlert, nextStep: today.nextStep, message: today.message }).toEqual({ skyAlert: ALERT, nextStep: STEP, message: undefined });
    // Tomorrow's reading looks from its own midnight, and names the day.
    const tomorrow = await call('get_horoscope', { sign: 'leo', zone: 'UTC', date: '2026-12-24' }, NOW, horoscopes);
    expect(tomorrow.skyAlert).toBe('Coming up in the sky: the full Moon in Cancer peaks on Thursday 24 December at 01:28 UTC.');
    // Yesterday's reading gets no alert at all.
    const yesterday = await call('get_horoscope', { sign: 'leo', zone: 'UTC', date: '2026-12-22' }, NOW, horoscopes);
    expect(yesterday.skyAlert).toBeUndefined();
    expect(JSON.stringify(yesterday)).not.toMatch(/Coming up in the sky|this reading mentions/u);
    // A reading that already mentions the full Moon, with its sign or without it, is not told about it again: it gets
    // that Moon's sign and time, with the hours to go.
    for (const text of ['The full Moon in Cancer lights up home tonight.', 'The full moon puts home, family, and your private life on the day’s agenda.']) {
      const said = await call('get_horoscope', { sign: 'leo', zone: 'UTC' }, NOW, { ...ALL_ON, horoscopeWindow: async () => syntheticWindow('2026-12-23', text) });
      expect([said.skyAlert, said.nextStep], text).toEqual(['The full Moon in Cancer this reading mentions peaks in about 14 hours, tomorrow at 01:28 UTC.', STEP]);
    }
    // The reading's own sign is "your sign", in the alert and in the Moon's time alike.
    expect((await call('get_horoscope', { sign: 'cancer', zone: 'UTC' }, NOW, horoscopes)).skyAlert).toBe('Coming up in the sky: the full Moon in your sign peaks in about 14 hours, tomorrow at 01:28 UTC.');
    const mentioned = syntheticWindow('2026-12-23', 'The full moon puts your identity and how you present yourself on the day’s agenda.');
    expect((await call('get_horoscope', { sign: 'cancer', zone: 'UTC' }, NOW, { ...ALL_ON, horoscopeWindow: async () => mentioned })).skyAlert).toBe('The full Moon in your sign peaks in about 14 hours, tomorrow at 01:28 UTC.');
    // The case found in review: Aries in Bangkok, the day before the new Moon of 9 December 2026, whose reading says
    // "The new moon puts ..." with no sign in that sentence. The line keeps the Moon's sign and the hours to go (0.7.2).
    const newMoon = syntheticWindow('2026-12-08', 'The new moon puts travel, learning, beliefs, and long-term plans on the day’s agenda.');
    const bangkok = { ...ALL_ON, horoscopeWindow: async () => newMoon };
    expect((await call('get_horoscope', { sign: 'aries', zone: 'Asia/Bangkok' }, '2026-12-08T10:00:00Z', bangkok)).skyAlert).toBe('The new Moon in Sagittarius this reading mentions arrives in about 15 hours, tomorrow at 07:52 Bangkok time (00:52 UTC).');
    expect((await call('get_horoscope', { sign: 'sagittarius', zone: 'Asia/Bangkok' }, '2026-12-08T10:00:00Z', bangkok)).skyAlert).toBe('The new Moon in your sign arrives in about 15 hours, tomorrow at 07:52 Bangkok time (00:52 UTC).');
    // The published reading and the panel's words are untouched.
    expect(today.reading.paragraphs).toEqual([{ text: 'Finish one thing before you start the next.' }]);
  });

  it('get_horoscope under 18: the same alert, no love reading offered, no romance anywhere', async () => {
    const data = await call('get_horoscope', { sign: 'leo', focus: 'love', zone: 'UTC', birthDate: '2010-05-10' }, NOW, horoscopes);
    expect(data.focus).toBe('general');
    expect(data.skyAlert).toBe(ALERT);
    expect(data.nextStep).toContain("Today's career reading looks at work under the same sky");
    expect(data.message).toContain('Zodiacs does not give love or romance readings for anyone under 18, so this is the general reading instead.');
    expect([data.message.replace('Zodiacs does not give love or romance readings for anyone under 18, so this is the general reading instead.', ''), data.skyAlert, data.nextStep].join(' ')).not.toMatch(ROMANCE);
  });

  it('get_personal_day, get_retrograde_for_me and get_personal_transits carry it too, never on a refusal', async () => {
    const birth = { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
    // Each in its own skyAlert field (0.7.2): the theme, the summary and the limits keep the tool's own words.
    const day = await call('get_personal_day', { ...birth, currentZone: 'UTC' }, NOW);
    expect(day.skyAlert).toBe(ALERT);
    expect(day.theme).not.toContain('Coming up in the sky');
    const ahead = await call('get_personal_day', { ...birth, currentZone: 'UTC', date: '2026-12-24' }, '2026-12-22T12:00:00Z');
    expect(ahead.skyAlert).toBe('Coming up in the sky: the full Moon in Cancer peaks on Thursday 24 December at 01:28 UTC.');
    const gone = await call('get_personal_day', { ...birth, currentZone: 'UTC', date: '2026-12-22' }, NOW);
    expect(gone.skyAlert).toBeUndefined();
    expect(JSON.stringify(gone)).not.toMatch(/Coming up in the sky|this reading mentions/u);
    const retro = await call('get_retrograde_for_me', { ...birth, currentZone: 'UTC', planets: ['Mercury', 'Venus', 'Mars'] }, NOW);
    expect(retro.skyAlert).toBe(ALERT);
    expect(retro.summary).not.toContain('Coming up in the sky');
    // Mars stations within the 48 hours, and its loop already gives the date: no second word for it.
    const station = await call('get_retrograde_for_me', { ...birth, currentZone: 'UTC', planets: ['Mercury', 'Venus', 'Mars'] }, '2027-01-09T23:00:00Z');
    expect(station.skyAlert).toBeUndefined();
    expect(JSON.stringify(station)).not.toContain('Coming up in the sky');
    const transits = await call('get_personal_transits', { ...birth, currentZone: 'UTC' }, NOW);
    expect(transits.skyAlert).toBe(ALERT);
    expect(transits.limits).not.toContain(ALERT);
    // A child's birth date is refused before anything is worked out, alert included.
    const child = await executeAiTool('get_personal_day', { birthDate: '2016-05-10' }, { ...ALL_ON, now: () => new Date(NOW) });
    expect(child.ok).toBe(false);
    expect(JSON.stringify(child)).not.toContain('Coming up in the sky');
    const horoscopeChild = await executeAiTool('get_horoscope', { sign: 'leo', birthDate: '2016-05-10' }, { ...horoscopes, now: () => new Date(NOW) });
    expect(horoscopeChild).toMatchObject({ ok: false, error: { message: UNDER_13_REFUSAL } });
  }, 60_000);
});

describe('one line worth sending a friend', () => {
  const BIRTH = { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
  const NOW = '2026-12-04T03:00:00Z';
  const notPersonal = (text: string) => { for (const detail of ['1992', '07-15', '14:30', 'London', '51.5']) expect(text).not.toContain(detail); };

  it('get_natal_chart: the big three in one line, in its own field beside the Sun\'s own reading', async () => {
    const data = await call('get_natal_chart', BIRTH, NOW);
    const headline = 'Cancer Sun, Aquarius Moon, Scorpio rising: you come across private, look after everyone close, and watch feelings from a step back.';
    expect(data.headline).toBe(headline);
    expect(data.sun.meaning).toBe(SUN.cancer);
    notPersonal(headline);
    // Without a birth time: the Sun and the Moon, and the element that leads; the rising sign is never guessed.
    const untimed = await call('get_natal_chart', { birthDate: '1990-05-01', zone: 'Europe/Madrid' }, NOW);
    expect(untimed.headline).toBe('Taurus Sun, Moon in Cancer or Leo: you stay the course, and the birth time decides which Moon you have.');
    const settled = await call('get_natal_chart', { birthDate: '1988-11-20', zone: 'America/New_York' }, NOW);
    expect(settled.headline.startsWith('Scorpio Sun, Aries Moon: you read between the lines and act on feelings quickly')).toBe(true);
    expect(settled.sun.meaning).toBe(SUN.scorpio);
    expect(natalHeadline({ sun: { sign: 'taurus' }, moon: { sign: 'cancer', possibleSigns: ['cancer'] }, rising: { sign: null }, balance: { elements: { fire: 0, earth: 5, air: 0, water: 4 } } } as never))
      .toBe('Taurus Sun, Cancer Moon: you stay the course and keep home close, in a chart led by earth.');
  });

  it('get_natal_chart: on a cusp day the line says what the birth time decides, and invents nothing', async () => {
    const moonCusp = await call('get_natal_chart', { birthDate: '2001-01-29', zone: 'UTC' }, NOW);
    expect(moonCusp.moon.sign).toBeNull();
    expect(moonCusp.headline).toBe('Aquarius Sun, Moon in Pisces or Aries: you go your own way, and the birth time decides which Moon you have.');
    const sunCusp = await call('get_natal_chart', { birthDate: '2001-03-20' }, NOW);
    expect(sunCusp.sun.meaning).toBeNull();
    expect(sunCusp.headline).toBe('Born on the Pisces and Aries cusp: the birth time decides both your Sun sign and your Moon sign.');
    expect(sunCusp.unknown).not.toContain(sunCusp.headline);
    expect(natalHeadline({ sun: { sign: null, possibleSigns: ['pisces', 'aries'] }, moon: { sign: 'taurus', possibleSigns: ['taurus'] }, rising: { sign: null }, balance: { elements: {} } } as never))
      .toBe('Pisces and Aries cusp, Taurus Moon: the birth time decides your Sun sign, and you need steady ground either way.');
  });

  it('get_natal_chart: every big three fits in 140 characters and never repeats the Sun reading that follows it', () => {
    const words = (text: string) => text.toLowerCase().replace(/[^a-z ]/gu, ' ').split(/\s+/u).filter((word) => word.length >= 5 && !['across', 'every', 'things'].includes(word));
    for (const sun of SIGNS) {
      const meaning = new Set(words(SUN[sun]));
      for (const phrase of [SUN_WAY[sun], MOON_WAY[sun], RISING_WAY[sun]]) {
        for (const word of words(phrase)) expect([...meaning].some((other) => other.slice(0, 5) === word.slice(0, 5)), `${sun}: ${phrase}`).toBe(false);
      }
      for (const moon of SIGNS) for (const rising of SIGNS) {
        const line = natalHeadline({ sun: { sign: sun }, moon: { sign: moon, possibleSigns: [moon] }, rising: { sign: rising }, balance: { elements: {} } } as never);
        expect(line.length, line).toBeLessThanOrEqual(140);
        clean(line, line);
        expect(line, line).not.toMatch(ROMANCE);
      }
    }
  });

  it('every first line fits 140 characters: each birth chart case, each comparison, each year and each good day', () => {
    const lines: string[] = [];
    const ELEMENTS = [{}, { fire: 5, earth: 2, air: 2, water: 1 }, { fire: 1, earth: 5, air: 2, water: 2 }, { fire: 2, earth: 1, air: 5, water: 2 }, { fire: 2, earth: 2, air: 1, water: 5 }];
    const chart = (sun: string | null, suns: string[], moon: string | null, moons: string[], rising: string | null, elements = {}) =>
      natalHeadline({ sun: { sign: sun, possibleSigns: suns }, moon: { sign: moon, possibleSigns: moons }, rising: { sign: rising }, balance: { elements } } as never);
    for (const a of SIGNS) for (const b of SIGNS) {
      for (const c of SIGNS) lines.push(chart(a, [a], b, [b], c));
      for (const elements of ELEMENTS) lines.push(chart(a, [a], b, [b], null, elements));
      if (a === b) continue;
      // Any two signs, not only neighbours: a cusp of the Sun with each Moon, and of the Moon with each Sun.
      for (const c of SIGNS) lines.push(chart(null, [a, b], c, [c], null), chart(c, [c], null, [a, b], null));
      lines.push(chart(null, [a, b], null, [a, b], null));
    }
    expect(lines).toHaveLength(12 ** 3 + 12 ** 2 * ELEMENTS.length + 12 * 11 * (12 * 2 + 1));
    // Every pair of Sun signs, with every pair of bodies, aspect and closeness, and with names short or long.
    const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    const LABELS = [['Person A', 'Person B'], ['Al', 'Bo'], ['Alexandra Montgomery', 'Frida Kahlo']];
    for (const a of SIGNS) for (const b of SIGNS) {
      const signPair = { element: pairFacts(a, b).element };
      for (const aBody of BODIES) for (const bBody of BODIES) for (const aspect of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) {
        for (const orb of [0.05, 0.5, 2]) for (const [aLabel, bLabel] of LABELS) {
          lines.push(compatibilityHeadline({ a: { sun: a, label: aLabel }, b: { sun: b, label: bLabel }, signPair, contacts: [{ aBody, bBody, aspect, orb, generational: false }] } as never)!);
        }
      }
    }
    // Every tier, with the two longest month names a year can lean into and pace through.
    for (const score of [9.9, 10, 7.2, 4.4, 2.5, 1.9]) {
      const tier = scoreTier(score);
      lines.push(yearScoreHeadline({ status: 'found', subject: { kind: 'self' }, score, label: tier.label, best: { month: '2027-09', name: 'September 2027' }, hardest: { month: '2026-12', name: 'December 2026' } } as never)!);
    }
    // A good day with a long reason gives way to the score alone, for every goal, on the longest dates.
    for (const goal of Object.keys(GOAL_RULES)) for (const date of ['2027-09-29', '2026-09-30']) {
      lines.push(goodDaysHeadline({ best: [{ date, verdict: 'A strong day for it', score: 100, reason: `${'A waxing Moon, '.repeat(9)}and more.` }], goal, goalLabel: goal, zone: 'UTC' } as never, new Date('2026-12-04T03:00:00Z'))!);
    }
    expect(lines.filter((line) => !line || line.length > 140 || DASH.test(line))).toEqual([]);
    expect(lines.reduce((longest, line) => Math.max(longest, line.length), 0)).toBeGreaterThan(130);
  }, 60_000);

  it('get_compatibility: the two signs\' chemistry and the closest personal link lead the headline', async () => {
    const data = await call('get_compatibility', { a: BIRTH, b: { birthDate: '1994-03-22', time: '09:15', zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 } }, NOW);
    // The first line in its own field (0.7.2); the score's own headline keeps its words and its label.
    expect(data.headline).toBe('Cancer and Aries: passion meets feeling, and the closest link between them is Moon sextile Sun, almost exact.');
    expect(data.score.headline).toBe('Attraction is the strongest part of this pairing; long-term stability will take the most work. Reading confidence 75%.');
    notPersonal(data.headline);
    const same = await call('get_compatibility', { a: { birthDate: '1992-07-15', name: 'Alex' }, b: { famous: 'Frida Kahlo' } }, NOW);
    // Both have a name, so the closest link says whose planet is whose.
    expect(same.headline).toMatch(/^Two Cancer Suns: you read each other instantly, and the closest link between them is Alex's [A-Z][a-z]+ [a-z]+ Frida Kahlo's [A-Z][a-z]+(?:, almost exact|, within a degree)?\.$/u);
    expect(same.headline).toMatch(/(?:Alex's (?:Sun|Mercury|Venus|Mars)|Frida Kahlo's (?:Sun|Mercury|Venus|Mars))/u);
    expect(same.score.headline).toMatch(/Reading confidence \d+%\.$/u);
    // A comparison with neither Sun settled has no pair to name, and says only the closest link.
    expect(compatibilityHeadline({ a: { sun: null, label: 'Person A' }, b: { sun: 'leo', label: 'Person B' }, signPair: null, contacts: [{ aBody: 'Venus', bBody: 'Mars', aspect: 'trine', orb: 2.3, generational: false }] } as never))
      .toBe('The closest link between these two charts is Venus trine Mars.');
    expect(compatibilityHeadline({ a: { sun: null, label: 'Person A' }, b: { sun: null, label: 'Person B' }, signPair: null, contacts: [] } as never)).toBeNull();
  });

  it('get_year_score: a person\'s score, the month to lean into and the one to pace; a named figure keeps its neutral words (ZOD-12)', async () => {
    const data = await call('get_year_score', BIRTH, NOW);
    const headline = `Your year ahead scores ${data.score.toFixed(1)} out of 10, ${data.label.charAt(0).toLowerCase()}${data.label.slice(1)}: lean into ${data.best.name} and pace yourself through ${data.hardest.name}.`;
    // The headline in its own field (0.7.2); the summary keeps the tier's words, without the sentence the headline replaces.
    expect(data.headline).toBe(headline);
    expect(data.summary).toBe(scoreTier(data.score).summary);
    expect(yearScoreHeadline(data)).toBe(headline);
    expect(headline.length).toBeLessThanOrEqual(140);
    notPersonal(data.summary);
    notPersonal(data.headline);
    const figure = await call('get_year_score', { person: 'Taylor Swift' }, NOW, { ...ALL_ON, yearScorePeople: true });
    expect(figure.summary).toBe(figureTierSummary(scoreTier(figure.score).key));
    expect(figure.headline).toBeUndefined();
    expect(figure.nextStep).toBeUndefined();
    expect(JSON.stringify(figure)).not.toMatch(/Your year ahead|strongest stretch|lean into/u);
  }, 30_000);

  it('find_good_days: the best day and why, only when it is a clearly good day', async () => {
    const data = await call('find_good_days', { goal: 'launch', from: '2026-12-10', to: '2027-01-10' }, NOW);
    expect(data.headline).toBe('Saturday 19 December stands out for a launch, at 84 out of 100: a waxing Moon (73% lit), and the Moon in Aries.');
    expect(data.message).toBe('Days and times are in UTC because no time zone was given.');
    const top = data.best[0];
    expect(goodDaysHeadline({ ...data, best: [{ ...top, verdict: 'A mixed day for it' }] }, new Date(NOW))).toBeNull();
    expect(goodDaysHeadline({ ...data, best: [] }, new Date(NOW))).toBeNull();
    // A year other than this one is named; a long reason gives way to the score alone.
    expect(goodDaysHeadline({ ...data, best: [{ ...top, date: '2027-01-08', reason: `${'A waxing Moon, '.repeat(9)}and more.` }] }, new Date(NOW))).toBe('Friday 8 January 2027 stands out for a launch, at 84 out of 100.');
  }, 30_000);
});

describe('one real reason to keep talking', () => {
  const window = syntheticWindow('2026-12-23');
  const base = { window, sign: 'leo', date: '2026-12-23', today: true, minor: false, birthDateGiven: false, offers: { birthTools: true, yearScore: true } } as const;

  it('get_horoscope: the day\'s other readings and what a birth date adds; never love under 18; nothing about tomorrow', () => {
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'general' })).toBe('Today also has a love reading and a career reading, and a birth date turns this into a personal forecast for your week.');
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'love' })).toBe("Today's career reading looks at work under the same sky, and a birth date turns this into a personal forecast for your week.");
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'career', today: false })).toBe("The same day's love reading looks at relationships under the same sky, and a birth date turns this into a personal forecast for your week.");
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'general', minor: true, birthDateGiven: true })).toBe("Today's career reading looks at work under the same sky, and the same birth date can also score your year ahead out of 10.");
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'career', minor: true, birthDateGiven: true, offers: { birthTools: true, yearScore: false } })).toBe("The week's reading shows the bigger picture.");
    expect(horoscopeNextStep({ ...base, period: 'week', focus: 'general' })).toBe('A birth date turns this into a personal forecast for your week.');
    // Without the birth-date tools no birth date is offered.
    expect(horoscopeNextStep({ ...base, period: 'day', focus: 'general', offers: { birthTools: false, yearScore: false } })).toBe('Today also has a love reading and a career reading.');
    expect(horoscopeNextStep({ ...base, period: 'week', focus: 'general', offers: { birthTools: false, yearScore: false } })).toBeNull();
    for (const focus of ['general', 'career'] as const) {
      for (const period of ['day', 'week'] as const) {
        const line = horoscopeNextStep({ ...base, period, focus, minor: true, birthDateGiven: true }) ?? '';
        expect(line).not.toMatch(ROMANCE);
        expect(line).not.toMatch(/\btomorrow\b/iu);
      }
    }
  });

  it('get_natal_chart: what a birth time or place adds, else the sky now; no comparison under 18', async () => {
    const all = { yearScore: true, birthTools: true, placeLookup: true };
    expect(natalNextStep({ timeKnown: false, placed: false, under18: false }, all)).toBe('A birth time and a birthplace add the rising sign and all twelve houses: how you come across, and where each planet does its work.');
    expect(natalNextStep({ timeKnown: true, placed: false, under18: false }, all)).toBe('A birthplace (a town or city name is enough) adds the rising sign and all twelve houses: how you come across, and where each planet does its work.');
    expect(natalNextStep({ timeKnown: true, placed: true, under18: false }, all)).toBe("A birth chart shows the sky at birth, not the sky now: this week's transits show when the moving planets line up with the planets in your chart, the Year Ahead Score rates the next twelve months out of 10, and a second birth date sets it beside another chart.");
    expect(natalNextStep({ timeKnown: true, placed: true, under18: true }, all)).toBe("A birth chart shows the sky at birth, not the sky now: this week's transits show when the moving planets line up with the planets in your chart and the Year Ahead Score rates the next twelve months out of 10.");
    expect(natalNextStep({ timeKnown: true, placed: true, under18: false }, { yearScore: false, birthTools: true, placeLookup: false })).toBe("A birth chart shows the sky at birth, not the sky now: this week's transits show when the moving planets line up with the planets in your chart and a second birth date sets it beside another chart.");
    for (const under18 of [false, true]) expect(natalNextStep({ timeKnown: true, placed: true, under18 }, all).match(/\bnow\b/gu)).toHaveLength(1);
    // In the answer it has its own field (0.7.2); the under-18 note still closes what the chart cannot say.
    const minor = await call('get_natal_chart', { birthDate: '2010-05-10', time: '09:00', zone: 'Europe/London', latitude: 51.5, longitude: -0.12 }, '2026-12-04T03:00:00Z');
    expect(minor.nextStep).toBe(natalNextStep(minor, all));
    expect(minor.unknown.at(-1)).toBe(MINOR_NOTE);
    expect(JSON.stringify([minor.sun.meaning, minor.headline, minor.nextStep, minor.unknown.filter((line: string) => line !== MINOR_NOTE)])).not.toMatch(/\b(?:compatib\w*|romance|romantic|attraction)\b/iu);
  });

  it('get_famous_chart, get_compatibility and get_year_score: a next step from the answer\'s own people, signs and months', async () => {
    const NOW = '2026-12-04T03:00:00Z';
    const famous = await call('get_famous_chart', { name: 'Frida Kahlo' }, NOW);
    expect(famous.nextStep).toBe(famousNextStep('Frida Kahlo'));
    expect(famous.note).not.toContain('With your own birth date');
    expect(famousNextStep('Frida Kahlo')).toBe("With your own birth date, Zodiacs can compare your chart with Frida Kahlo's or find the famous people who share your Sun and Moon signs.");
    const unknownName = await call('get_famous_chart', { name: 'Nobody Listed Anywhere' }, NOW);
    expect(JSON.stringify(unknownName)).not.toContain('With your own birth date');
    const pair = { a: { famous: false }, b: { famous: false } } as never;
    expect(compatibilityNextStep(pair, { goodDays: true, yearScore: true })).toBe("From here, Zodiacs can find the best days for a trip or a celebration together, or score either person's year ahead out of 10.");
    expect(compatibilityNextStep(pair, { goodDays: false, yearScore: false })).toBe("From here, Zodiacs can rate the days ahead for a celebration together, or show which famous people share either chart's Sun and Moon signs.");
    expect(compatibilityNextStep({ a: { famous: false }, b: { famous: true } } as never, { goodDays: true, yearScore: true })).toBe('From here, Zodiacs can find the other famous people who share your Sun and Moon signs, or score your own year ahead out of 10.');
    const compared = await call('get_compatibility', { a: { birthDate: '1992-07-15' }, b: { birthDate: '1994-03-22' } }, NOW);
    expect(compared.nextStep).toBe(compatibilityNextStep(compared, { goodDays: true, yearScore: true }));
    expect(compared.notes).not.toContain(compared.nextStep);
    // Under 18 there is no comparison at all, so no next step either.
    expect((await executeAiTool('get_compatibility', { a: { birthDate: '2010-05-10' }, b: { birthDate: '1994-03-22' } }, { ...ALL_ON, now: () => new Date(NOW) })).ok).toBe(false);
    const year = await call('get_year_score', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }, NOW);
    expect(year.nextStep).toBe(yearScoreNextStep(year, { goodDays: true }));
    expect(year.best.line).not.toContain(year.nextStep);
    expect(yearScoreNextStep(year, { goodDays: false })).toMatch(/^(?:Your strongest stretch runs from [A-Z][a-z]+(?: \d{4})? to [A-Z][a-z]+ \d{4}|That month is your high point): your transits for those weeks show where to aim it\.$/u);
    // A best month that stands alone is named once, in its own line, and the step after it does not name it again.
    const alone = { status: 'found', subject: { kind: 'self' }, under18: false, score: 6.1, label: 'A balanced year', summary: null, months: [{ month: '2026-12', score: 4.2 }, { month: '2027-01', score: 7.9 }, { month: '2027-02', score: 3.8 }], best: { month: '2027-01', name: 'January 2027', score: 7.9, line: 'January 2027 is the strongest month: Jupiter backs your Sun.' }, hardest: { month: '2027-02', name: 'February 2027', score: 3.8, line: 'February 2027 is the hardest month.' } } as unknown as YearScoreData;
    const delighted = withYearScoreDelight(alone, { goodDays: true } as never);
    expect(delighted.best!.line).toBe('January 2027 is the strongest month: Jupiter backs your Sun.');
    expect(delighted.nextStep).toBe('That month is your high point: your transits for those weeks, and the best days in them to launch, travel or move, show where to aim it.');
    expect(strongestStretch([{ month: '2026-12', score: 6.8 }, { month: '2027-01', score: 8.5 }, { month: '2027-02', score: 8.7 }, { month: '2027-03', score: 9 }, { month: '2027-04', score: 8.8 }, { month: '2027-05', score: 3.1 }], '2027-03')).toEqual(['2027-01', '2027-02', '2027-03', '2027-04']);
    expect(strongestStretch([{ month: '2027-03', score: 5.9 }, { month: '2027-04', score: 6.2 }], '2027-04')).toEqual(['2027-04']);
  }, 30_000);

  it('offers only what this server offers: no Year Ahead Score or good days when they are switched off', async () => {
    const NOW = '2026-12-04T03:00:00Z';
    const off: AiDependencies = { ...ALL_ON, yearScore: false, goodDays: false };
    const chart = await call('get_natal_chart', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 }, NOW, off);
    const compared = await call('get_compatibility', { a: { birthDate: '1992-07-15' }, b: { birthDate: '1994-03-22' } }, NOW, off);
    const reading = await call('get_horoscope', { sign: 'leo', birthDate: '1992-07-15' }, NOW, off);
    for (const text of [chart.nextStep, chart.unknown.join(' '), compared.nextStep, compared.notes.join(' '), reading.nextStep ?? '', reading.message ?? '']) {
      expect(text).not.toMatch(/Year Ahead|year ahead out of 10|best days/u);
    }
  }, 30_000);
});

describe('hi, help and what Zodiacs can do', () => {
  const NOW = '2026-12-04T03:00:00Z';

  it('get_capabilities leads its coverage with a welcome, three easy things to ask and the years, and keeps every field', async () => {
    const data = await call('get_capabilities', {}, NOW);
    expect(Object.keys(data)).toEqual(['name', 'version', 'engine', 'tools', 'limits', 'conventions', 'coverage', 'privacy', 'limitations']);
    expect(Object.keys(data.coverage).slice(0, 3)).toEqual(['welcome', 'starterGuide', 'years']);
    // The welcome leads with what a reader can ask (ZOD-449); the years it covers follow in their own statement.
    expect(data.coverage.welcome).toBe("Welcome to Zodiacs. Check whether Mercury is retrograde right now, find famous people who share your Sun or Moon sign, compare two adults' birth charts or read the horoscope published for your sign. Ask in plain words, and every answer keeps what was calculated apart from what astrology reads into it.");
    expect(data.coverage.starterGuide).toBe('Three easy ways to start: "Is Mercury retrograde right now?", "Which famous people share my Sun or Moon sign?" or "Can my friend and I compare our charts and find something to talk about?".');
    expect(data.coverage.years).toBe('Zodiacs works out the sky for any date from 1800 to 2199.');
    const sky = await call('get_capabilities', {}, NOW, { horoscopeWindow: ALL_ON.horoscopeWindow });
    expect(sky.coverage.welcome).toBe('Welcome to Zodiacs. Check whether Mercury is retrograde right now, see what changes in the sky this week, explore your own birth chart or read the horoscope published for your sign. Ask in plain words, and every answer keeps what was calculated apart from what astrology reads into it.');
    expect(sky.coverage.starterGuide).toBe('Three easy ways to start: "Is Mercury retrograde right now?", "Show today\'s horoscope for my sign" or "Build my birth chart from my birthday".');
    const bare = await call('get_capabilities', {}, NOW, {});
    expect(bare.coverage.welcome).not.toContain('horoscope');
    expect(bare.coverage.starterGuide).toBe('Three easy ways to start: "Is Mercury retrograde right now?", "Where is the Moon right now?" or "Build my birth chart from my birthday".');
    for (const text of [data.coverage.welcome, data.coverage.starterGuide, sky.coverage.welcome, sky.coverage.starterGuide, bare.coverage.welcome, bare.coverage.starterGuide]) {
      clean(text, text);
      expect(text).not.toMatch(/1800|2199/u);
    }
    for (const text of [sky.coverage.welcome, sky.coverage.starterGuide, bare.coverage.welcome, bare.coverage.starterGuide]) expect(text).not.toMatch(/compare|famous people/u);
  });

  it('explain_astrology welcomes a greeting or a request for help, and still explains every astrology question', async () => {
    for (const topic of ['hi', 'Hi!', 'hello', 'Hello there', 'hey', 'help', 'Help me', 'what can you do?', 'What can I ask?', 'where do I start', 'Where should I begin?', 'get started', 'start', 'Good morning', 'how does this work', "what's this?", "What's Zodiacs?", 'What’s this?', 'what is this', 'whats zodiacs']) {
      expect(isGreeting(topic), topic).toBe(true);
      const data = await call('explain_astrology', { topic }, NOW);
      expect(data, topic).toMatchObject({ found: true, query: topic, topic: null, title: 'Welcome to Zodiacs', message: null });
      expect(data.paragraphs, topic).toEqual([welcomeLines({ horoscope: true, birthTools: true }), starterGuide({ horoscope: true, birthTools: true }), 'Or name a sign, a planet or any part of a birth chart, and it is explained here in plain words.']);
      for (const text of data.paragraphs) clean(text, `${topic}: ${text}`);
    }
    for (const topic of ['hiatus', 'help with my Saturn return', 'start of Aries', 'hello kitty', 'helpers in the sixth house', 'Leo rising', 'his Venus sign', "what's a trine?", 'what is this aspect', "what's Zodiacs' house system?"]) {
      expect(isGreeting(topic), topic).toBe(false);
      expect((await call('explain_astrology', { topic }, NOW)).title, topic).not.toBe('Welcome to Zodiacs');
    }
    expect((await call('explain_astrology', { topic: 'help with my Saturn return' }, NOW))).toMatchObject({ found: true, topic: 'saturn-return' });
    expect(starterPrompts({ horoscope: true, birthTools: true })).toEqual(['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?']);
    expect(starterPrompts({ horoscope: false, birthTools: true })).toEqual(starterPrompts({ horoscope: true, birthTools: true }));
    expect(starterPrompts({ horoscope: true, birthTools: false })).toEqual(['Is Mercury retrograde right now?', "Show today's horoscope for my sign", 'Build my birth chart from my birthday']);
    expect(starterPrompts({ horoscope: false, birthTools: false })).toEqual(['Is Mercury retrograde right now?', 'Where is the Moon right now?', 'Build my birth chart from my birthday']);
  });
});

describe('a question for two friends, family members or colleagues (0.7.4)', () => {
  const pair = (a: string | null, b: string | null) => ({ a: { sun: a }, b: { sun: b } }) as never;
  it('asks one question by how the two Suns\' elements meet, the same whichever comes first', () => {
    const asked: [string, string, string][] = [
      ['aries', 'leo', 'Who starts the plan, and who finishes it?'],
      ['aries', 'taurus', 'When one of you wants to move fast, what does the other need first?'],
      ['sagittarius', 'gemini', 'Which idea of yours would the other turn into an adventure?'],
      ['leo', 'cancer', 'What does each of you need after a hard day?'],
      ['taurus', 'virgo', 'Which routine would you never give up, and which would you trade?'],
      ['capricorn', 'aquarius', 'What plan have you talked about for years and never started?'],
      ['virgo', 'scorpio', 'What do you count on each other for without saying so?'],
      ['libra', 'gemini', 'What is the one thing you have never said to each other?'],
      ['aquarius', 'pisces', 'Do you want advice right now, or company?'],
      ['cancer', 'pisces', 'Which small kindness from the other do you remember best?'],
    ];
    for (const [a, b, question] of asked) {
      expect(friendQuestion(pair(a, b)), `${a} ${b}`).toBe(question);
      expect(friendQuestion(pair(b, a)), `${b} ${a}`).toBe(question);
      expect(question).not.toMatch(/[–—]/u);
      expect(question).not.toMatch(/\b(?:love|romance|romantic|attraction|date|partner|kiss)\b/iu);
    }
    expect(new Set(asked.map(([, , question]) => question)).size).toBe(10);
    // Friends and family are asked the same; colleagues are asked about the work they share, by the same pairs.
    for (const [a, b, question] of asked) {
      const as = (x: string, y: string, relationship: string) => ({ a: { sun: x }, b: { sun: y }, relationship }) as never;
      expect(friendQuestion(as(a, b, 'friends')), `${a} ${b}`).toBe(question);
      expect(friendQuestion(as(a, b, 'family')), `${a} ${b}`).toBe(question);
      const key = [a, b].map((slug) => SIGN_TABLE.find((sign) => sign.slug === slug)!.element).sort().join('+');
      for (const [x, y] of [[a, b], [b, a]]) expect(friendQuestion(as(x, y, 'colleagues')), `${x} ${y}`).toBe(COLLEAGUE_QUESTIONS[key]);
    }
    // A Sun that changes sign on the birth date settles no element: the general question.
    expect(friendQuestion(pair(null, 'leo'))).toBe('What first made you friends?');
    expect(friendQuestion(pair('leo', null))).toBe('What first made you friends?');
  });

  it('asks colleagues nothing a coworker would not ask: no secrets, no hard days, and never what friends are asked', () => {
    const colleagues = Object.values(COLLEAGUE_QUESTIONS);
    expect(colleagues).toHaveLength(10);
    expect(new Set(colleagues).size).toBe(10);
    for (const question of colleagues) {
      expect(question).not.toBe('What is the one thing you have never said to each other?');
      expect(question).not.toMatch(/after a hard day|never said|each other|\bfriends?\b|\bfriendship\b/iu);
      expect(question).not.toMatch(ROMANCE);
      expect(question.endsWith('?')).toBe(true);
      clean(question, question);
    }
    // The question for a Sun that changes sign that day stays the one family or colleagues are asked.
    expect(friendQuestion({ a: { sun: null }, b: { sun: 'leo' }, relationship: 'colleagues' } as never)).toBe('What does the other do well that you have never told them?');
  });

  it('adds the question only for friends, family or colleagues, at the end of the answer', async () => {
    const dependencies: AiDependencies = { occasions: true, now: () => new Date('2026-12-08T12:00:00Z') };
    const pairArgs = { a: { name: 'Ana', birthDate: '1990-05-03' }, b: { name: 'Luis', birthDate: '1992-08-10' } };
    for (const [relationship, question] of [
      ['friends', 'When one of you wants to move fast, what does the other need first?'],
      ['family', 'When one of you wants to move fast, what does the other need first?'],
      ['colleagues', 'Before a deadline, who speeds up and who double-checks?'],
    ]) {
      const result = await executeAiTool('get_compatibility', { ...pairArgs, relationship }, dependencies);
      if (!result.ok) throw new Error(JSON.stringify(result));
      expect(Object.entries(result.data as Record<string, unknown>).slice(-2), relationship).toEqual([['relationship', relationship], ['question', question]]);
    }
    for (const extra of [{}, { relationship: 'partners' }]) {
      const result = await executeAiTool('get_compatibility', { ...pairArgs, ...extra }, dependencies);
      if (!result.ok) throw new Error(JSON.stringify(result));
      expect(result.data).not.toHaveProperty('question');
    }
  });

  it('asks nothing of a famous person: a comparison with one, as friends, family or colleagues, carries no question', async () => {
    const dependencies: AiDependencies = { occasions: true, now: () => new Date('2026-12-08T12:00:00Z') };
    for (const pair of [{ a: { name: 'Ana', birthDate: '1990-05-03' }, b: { famous: 'Frida Kahlo' } }, { a: { famous: 'Frida Kahlo' }, b: { name: 'Sam', birthDate: '1994-02-01' } }, { a: { famous: 'Frida Kahlo' }, b: { famous: 'Albert Einstein' } }]) {
      for (const relationship of ['friends', 'family', 'colleagues']) {
        const result = await executeAiTool('get_compatibility', { ...pair, relationship }, dependencies);
        if (!result.ok) throw new Error(JSON.stringify(result));
        const data = result.data as CompatibilityData;
        expect(data.relationship, relationship).toBe(relationship);
        expect(data, `${JSON.stringify(pair)} ${relationship}`).not.toHaveProperty('question');
        // And the signs' lines speak about the two from outside, never to them.
        for (const line of [data.signPair!.element.note, data.signPair!.polarity]) expect(line, `${JSON.stringify(pair)} ${relationship}`).not.toMatch(/\byou\b|\byour\b|each other/iu);
        // The next step is a famous comparison's own, which offers nothing to do together.
        expect(data.nextStep).not.toMatch(/together/u);
      }
    }
    // The rule itself, on a comparison as calculated: a famous side on either end, or both, and no question.
    const sun = (slug: string, famous: boolean) => ({ sun: slug, famous }) as never;
    const base = { signPair: null, contacts: [], relationship: 'family' } as unknown as CompatibilityData;
    const offers = { goodDays: true, yearScore: true } as never;
    expect(withCompatibilityDelight({ ...base, a: sun('taurus', false), b: sun('leo', false) }, offers).question).toBe('When one of you wants to move fast, what does the other need first?');
    for (const [a, b] of [[true, false], [false, true], [true, true]]) {
      expect(withCompatibilityDelight({ ...base, a: sun('taurus', a), b: sun('leo', b) }, offers), `${a} ${b}`).not.toHaveProperty('question');
    }
  });

  it('opens a comparison of friends, family or colleagues on the friendship line, and partners on the pair page\'s words', () => {
    const facts = (note: string, relationship?: string) => ({
      a: { sun: 'taurus', label: 'Ana' }, b: { sun: 'leo', label: 'Luis' }, contacts: [],
      signPair: { element: { label: 'Spark and soil', note }, modality: { label: '', note: '' } }, ...(relationship ? { relationship } : {}),
    }) as never;
    expect(compatibilityHeadline(facts('Fire starts, earth finishes: you’ll get a lot done together, but expect clashes over pace.'))).toBe('Taurus and Leo: fire starts, earth finishes.');
    expect(compatibilityHeadline(facts('Fire starts, earth finishes: you’ll get a lot done together, but expect clashes over pace.', 'partners'))).toBe('Taurus and Leo: fire starts, earth finishes.');
    expect(compatibilityHeadline(facts('Quick and careful. One rushes ahead and the other checks the plan: together you get a lot done, though you may disagree about pace.', 'colleagues'))).toBe('Taurus and Leo: quick and careful.');
  });
});

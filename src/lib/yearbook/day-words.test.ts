/**
 * The good day finder's sentences, read back into their parts (./day-words.ts):
 * every reason, period line and note the finder gives across 2027, for several
 * charts and clocks, must parse and write back to the finder's own English,
 * byte for byte. A sentence the finder gains or rewords fails here before a
 * Spanish, Portuguese, French, Italian or German almanac could show it in
 * English or drop it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { GOOD_DAY_VERDICTS, type GoodDaysResult } from '../good-days/find';
import { GOOD_DAYS_NOTE } from '../good-days/goals';
import { UNTIMED_DROPPED_MESSAGE, type BirthDetails } from '../good-days/personal';
import { almanacMonthDays } from './compute';
import { FOCUS_DAY_CAUTION } from './compose';
import { almanacWords, ALMANAC_WORDS } from './copy';
import {
  DAY_MESSAGE_KEYS,
  ENGLISH_DAYS,
  dayLanguage,
  dayMessageKey,
  parseDayCaution,
  parseDayClause,
  parseDayPeriod,
  parseFocusReason,
  writeDayCaution,
  writeDayClause,
  writeDayPeriod,
  writeFocusReason,
} from './day-words';
import { ALMANAC_LOCALES, MONTH_INDEXES } from './edition';
import './copy-es';
import './copy-pt';
import './copy-fr';
import './copy-it';
import './copy-de';

const clock = createLocalTimeModule();
afterAll(() => clock.dispose());

const TODAY = '2026-12-07';
/** Charts and clocks chosen to reach every shape: a timed and an untimed chart, a chart with no birth details, clocks either side of UTC. */
const READERS: { name: string; birth: BirthDetails | null; zone: string }[] = [
  { name: 'timed, Bangkok', birth: { date: '1998-03-20', time: '06:00', zone: 'Europe/London' }, zone: 'Asia/Bangkok' },
  { name: 'untimed, New York', birth: { date: '1990-02-07', zone: 'America/New_York' }, zone: 'America/New_York' },
  { name: 'timed, Honolulu', birth: { date: '1985-08-14', time: '23:10', zone: 'Europe/Paris' }, zone: 'Pacific/Honolulu' },
  { name: 'untimed, UTC', birth: { date: '1976-11-02', zone: 'Asia/Tokyo' }, zone: 'UTC' },
  { name: 'timed, Auckland', birth: { date: '2001-06-30', time: '12:45', zone: 'America/Sao_Paulo' }, zone: 'Pacific/Auckland' },
];

const results: { reader: string; month: number; result: GoodDaysResult }[] = [];

beforeAll(async () => {
  for (const reader of READERS) {
    for (const month of MONTH_INDEXES) {
      const result = await almanacMonthDays(month, { birth: reader.birth as BirthDetails, zone: reader.zone, today: TODAY }, clock);
      results.push({ reader: reader.name, month, result });
    }
  }
}, 600_000);

const NON_ENGLISH = ALMANAC_LOCALES.filter((locale) => locale !== 'en');
const DASHES = /[‒-―]/u;
/** English the finder writes, which must never survive into another language's sentence. */
// Words only the finder's English uses. "Eclipse", "natal" and "tradition" are left out: other languages write them too.
const ENGLISH_LEFTOVER = /\b(?:the|Moon|Sun|of course|your|until|then in|today|waxing|waning|falls|away|ago|stands|reads|keeps|beginnings|a sign|days?|window)\b/u;

describe('the day finder’s sentences, read into parts', () => {
  it('reads every focus day’s reason across 2027 and writes the finder’s own English back', () => {
    let count = 0;
    for (const { reader, month, result } of results) {
      for (const day of result.best) {
        const parsed = parseFocusReason(day.reason);
        expect(parsed, `${reader}, month ${month}: ${day.reason}`).not.toBeNull();
        expect(writeFocusReason(parsed!, ENGLISH_DAYS)).toBe(day.reason);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(150);
  });

  it('reads every reset day’s reason across 2027 and writes the finder’s own English back', () => {
    let count = 0;
    const kinds = new Set<string>();
    for (const { reader, month, result } of results) {
      for (const day of result.avoid) {
        const parsed = parseDayCaution(day.reason);
        expect(parsed, `${reader}, month ${month}: ${day.reason}`).not.toBeNull();
        expect(writeDayCaution(parsed!, ENGLISH_DAYS)).toBe(day.reason);
        kinds.add(parsed!.kind);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(150);
    // The year holds eclipses, stations, retrogrades and the void-of-course Moon, so the test reads more than one shape.
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });

  it('reads every factor the finder lists for a day, so a reason built from any of them is known too', () => {
    const texts = new Set<string>();
    for (const { result } of results) for (const day of result.best) for (const factor of day.factors) texts.add(factor);
    const cautions = [...texts].filter((text) => !/(?:prefers for a beginning|for a start|tradition welcomes for a launch|as tradition prefers for a launch|in step with you|a supportive contact in your own chart)\.$/u.test(text));
    expect(cautions.length).toBeGreaterThan(10);
    for (const text of cautions) {
      const parsed = parseDayCaution(text);
      expect(parsed, text).not.toBeNull();
      expect(writeDayCaution(parsed!, ENGLISH_DAYS)).toBe(text);
    }
  });

  it('reads every period line and every note the finder gives', () => {
    const lines = new Set<string>();
    const notes = new Set<string>();
    for (const { result } of results) {
      for (const period of result.periods) lines.add(period.line);
      for (const message of result.messages) notes.add(message);
    }
    expect(lines.size).toBeGreaterThan(5);
    for (const line of lines) {
      const parsed = parseDayPeriod(line);
      expect(parsed, line).not.toBeNull();
      expect(writeDayPeriod(parsed!, ENGLISH_DAYS)).toBe(line);
    }
    expect(notes.size).toBeGreaterThan(1);
    for (const note of notes) expect(dayMessageKey(note), note).not.toBeNull();
    expect(dayMessageKey(UNTIMED_DROPPED_MESSAGE)).toBe('untimed-dropped');
  });

  it('reads the shapes a year may not hold: a Moon changing sign, a named day’s clock, each kind of contact', () => {
    const clauses = [
      'A waxing Moon (63% lit)',
      'the Moon in Leo',
      'The Moon in Leo until 14:10, then in Virgo',
      'the Moon in Cancer until Mon 11 Jan, 22:05, then in Leo until 23:40, then in Virgo',
      'Mercury direct',
      'the Moon trines Jupiter at 09:15',
      'The Moon sextiles the Sun at Sun 3 Jan, 00:12',
      'the Moon in step with your Leo Sun',
      'the Moon in Aries from 12:18, in step with your Leo Sun',
      'the Moon in Aries until 12:18, in step with your Sagittarius Sun',
      'the Moon in Aries from 03:00 until 21:30, in step with your Leo Sun',
      'Venus trines your natal Sun',
      'Jupiter meets your natal Moon',
    ];
    for (const text of clauses) {
      const parsed = parseDayClause(text);
      expect(parsed, text).not.toBeNull();
      const lowered = /^(?:The|An?) /u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
      expect(writeDayClause(parsed!, ENGLISH_DAYS)).toBe(lowered);
    }
    const cautions = [
      'The Moon is dark, around the new Moon: tradition waits for the first crescent before a beginning.',
      'The Moon is waning (41% lit): tradition saves it for finishing rather than starting.',
      'The Moon is in Scorpio, a sign tradition sets aside for a launch.',
      'The Moon is in Leo until 14:10, then in Scorpio, a sign tradition sets aside for a launch.',
      'The Moon is in Scorpio until 09:00, then in Sagittarius: Scorpio is a sign tradition sets aside for a launch, and Sagittarius is a sign tradition reads as bold and lasting for a start.',
      'A total lunar eclipse in Leo falls today: tradition keeps important beginnings away from eclipses.',
      'An annular solar eclipse in Aquarius is 1 day away: tradition keeps important beginnings clear of the days around it.',
      'A partial lunar eclipse in Aquarius is 3 days ago: tradition keeps important beginnings clear of the days around it.',
      'Mercury stands still today and turns retrograde: tradition keeps important beginnings away from a station day.',
      'Mars stands still today and turns direct: tradition keeps important beginnings away from a station day.',
      'Mercury is retrograde, which tradition reads as delays and second thoughts in plans, messages and paperwork.',
      'Mars is retrograde, which tradition reads as a time to hold back on decisive moves.',
      'The Moon is void of course for most of the day (from 07:12 to Tue 12 Jan, 02:30), when tradition says new beginnings drift.',
      'The Moon is void of course from 14:10 to 18:44; tradition would begin outside those hours.',
      'The Moon squares Mars at 14:10, a contact tradition reads as friction.',
      'The Moon opposes Saturn at 06:02, a contact tradition reads as friction.',
      'The Moon is in Taurus, square or opposite your Leo Sun by sign: a day tradition reads as a little out of step with you.',
      'The Moon is in Taurus from 12:18, square or opposite your Leo Sun by sign: a day tradition reads as a little out of step with you.',
      'Saturn squares your natal Sun today (exact at 14:32), a contact tradition reads as pressure in your own chart.',
      'Mars opposes your natal Venus today, a contact tradition reads as pressure in your own chart.',
      'Nothing in particular counts for it.',
    ];
    for (const text of cautions) {
      const parsed = parseDayCaution(text);
      expect(parsed, text).not.toBeNull();
      expect(writeDayCaution(parsed!, ENGLISH_DAYS)).toBe(text);
    }
    const reasons = [
      'No strong contacts either way; the quietest day the window offers.',
      'A waxing Moon (63% lit), and the Moon in Leo.',
      'The Moon in Leo until 14:10, then in Virgo, and Mercury direct. But the Moon is void of course for most of the day (from 07:12 to 19:30), when tradition says new beginnings drift.',
      'Mercury direct. But Mercury is retrograde, which tradition reads as delays and second thoughts in plans, messages and paperwork.',
      'A waxing Moon (12% lit). But an annular solar eclipse in Aquarius is 2 days away: tradition keeps important beginnings clear of the days around it.',
    ];
    for (const text of reasons) {
      const parsed = parseFocusReason(text);
      expect(parsed, text).not.toBeNull();
      expect(writeFocusReason(parsed!, ENGLISH_DAYS)).toBe(text);
    }
    const periods = [
      'Mercury is retrograde from 9 February 2027 to 3 March 2027. Mercury is retrograde, which tradition reads as delays and second thoughts in plans, messages and paperwork.',
      'Mars is retrograde from 1 January 2027 (it began before this window) to 31 January 2027 (it carries on after this window). Mars is retrograde, which tradition reads as a time to hold back on decisive moves.',
      'Annular solar eclipse in Aquarius on 6 February 2027: tradition keeps the day itself and the day either side clear for beginnings.',
    ];
    for (const text of periods) {
      const parsed = parseDayPeriod(text);
      expect(parsed, text).not.toBeNull();
      expect(writeDayPeriod(parsed!, ENGLISH_DAYS)).toBe(text);
    }
  });

  it('refuses a sentence it does not know rather than guessing', () => {
    expect(parseFocusReason('A full Moon to celebrate under.')).toBeNull();
    expect(parseDayCaution('The Moon is full, a phase tradition sets aside for a launch.')).toBeNull();
    expect(parseDayCaution('The Moon is in Atlantis, a sign tradition sets aside for a launch.')).toBeNull();
    expect(parseDayPeriod('Jupiter is retrograde from 1 January 2027 to 2 January 2027.')).toBeNull();
    expect(dayMessageKey('Something new.')).toBeNull();
    const es = dayLanguage(almanacWords('es').days!);
    expect(es.dayReason('A sentence the finder never wrote.', 'focus')).toBe(almanacWords('es').days!.fallback.focus);
    expect(es.dayReason('A sentence the finder never wrote.', 'reset')).toBe(almanacWords('es').days!.fallback.reset);
    expect(es.dayPeriod('A line the finder never wrote.')).toBe('');
    expect(es.dayMessage('A note the finder never wrote.')).toBe('');
  });

  it('keeps the composer’s copies of the finder’s words equal to the finder’s', () => {
    expect(FOCUS_DAY_CAUTION).toBe(GOOD_DAY_VERDICTS.mixed);
    expect(ALMANAC_WORDS.focusCaution).toBe(GOOD_DAY_VERDICTS.mixed);
    expect(ALMANAC_WORDS.goodDaysNote).toBe(GOOD_DAYS_NOTE);
    expect(Object.keys(ENGLISH_DAYS.messages).sort()).toEqual([...DAY_MESSAGE_KEYS].sort());
  });
});

describe.each(NON_ENGLISH)('the day finder’s sentences in %s', (locale) => {
  const words = almanacWords(locale);

  it('has its own words registered, not English standing in', () => {
    expect(words.locale).toBe(locale);
    expect(words.days).not.toBe(ENGLISH_DAYS);
  });

  it('says every reason, period line and note of 2027 in its own language, with no dash and no English left over', () => {
    const said: string[] = [];
    for (const { result } of results) {
      for (const day of result.best) said.push(words.dayReason(day.reason, 'focus'));
      for (const day of result.avoid) said.push(words.dayReason(day.reason, 'reset'));
      for (const period of result.periods) said.push(words.dayPeriod(period.line));
      for (const message of result.messages) said.push(words.dayMessage(message));
    }
    expect(said.length).toBeGreaterThan(400);
    for (const text of said) {
      expect(text.length, text).toBeGreaterThan(8);
      expect(text, text).not.toMatch(DASHES);
      expect(text, text).not.toMatch(ENGLISH_LEFTOVER);
      expect(text, text).not.toMatch(/undefined|null|NaN|\[object|\$\{/u);
      expect(text, text).not.toMatch(/ {2,}| [,.](?!\S)|^\s|\s$/u);
      expect(text, text).not.toBe(words.days!.fallback.focus);
      expect(text, text).not.toBe(words.days!.fallback.reset);
    }
  });

  it('writes every template, the rare ones included, as a finished sentence', () => {
    const T = words.days!;
    const at = { time: '14:10', day: null };
    const named = { time: '22:05', day: { weekday: 1, date: 11, month: 0 } };
    const eclipse = { kind: 'annular', type: 'solar' as const, sign: 'aquarius' };
    const lunar = { kind: 'total', type: 'lunar' as const, sign: 'leo' };
    const course = [{ sign: 'cancer', until: named }, { sign: 'leo', until: null }];
    const texts = [
      T.quietest, T.nothing, T.dark, T.fallback.focus, T.fallback.reset,
      T.supports([T.waxing(63)]), T.supports([T.moonIn(course), T.direct('Mercury')]),
      T.but(T.dark), T.but(T.retrograde.Mercury), T.but(T.eclipseToday(lunar)),
      T.waning(41),
      ...(['conjunction', 'sextile', 'trine', 'square', 'opposition'] as const).flatMap((aspect) => [
        T.supports([T.moonAspect(aspect, 'Sun', at)]), T.supports([T.moonAspect(aspect, 'Jupiter', named)]),
        T.moonHard(aspect, 'Mars', at), T.moonHard(aspect, 'Saturn', named),
        T.supports([T.natal('Venus', aspect, 'Sun')]), T.supports([T.natal('Jupiter', aspect, 'Moon')]), T.supports([T.natal('Jupiter', aspect, 'Venus')]),
        T.natalPressure('Saturn', aspect, 'Sun', '14:32'), T.natalPressure('Mars', aspect, 'Venus', null), T.natalPressure('Mars', aspect, 'Moon', null),
      ]),
      T.supports([T.inStep(null, 'leo')]), T.supports([T.inStep({ sign: 'aries', from: at, until: null }, 'leo')]),
      T.supports([T.inStep({ sign: 'aries', from: null, until: at }, 'sagittarius')]), T.supports([T.inStep({ sign: 'aries', from: at, until: named }, 'leo')]),
      T.outOfStep({ sign: 'taurus', from: null, until: null }, 'leo'), T.outOfStep({ sign: 'taurus', from: at, until: null }, 'aquarius'),
      T.outOfStep({ sign: 'virgo', from: null, until: at }, 'pisces'), T.outOfStep({ sign: 'libra', from: at, until: named }, 'cancer'),
      T.moonSigns([{ sign: 'scorpio', until: null }], [{ sign: 'scorpio', good: false }], true),
      T.moonSigns([{ sign: 'leo', until: at }, { sign: 'scorpio', until: null }], [{ sign: 'scorpio', good: false }], true),
      T.moonSigns([{ sign: 'scorpio', until: at }, { sign: 'sagittarius', until: null }], [{ sign: 'scorpio', good: false }, { sign: 'sagittarius', good: true }], false),
      T.moonSigns([{ sign: 'capricorn', until: at }, { sign: 'aquarius', until: null }], [{ sign: 'capricorn', good: false }], false),
      T.eclipseToday(eclipse), T.eclipseToday(lunar),
      T.eclipseNear(eclipse, 1, true), T.eclipseNear(eclipse, 2, true), T.eclipseNear(lunar, 1, false), T.eclipseNear(lunar, 3, false),
      T.eclipseNear({ kind: 'partial', type: 'lunar', sign: 'virgo' }, 2, false), T.eclipseNear({ kind: 'penumbral', type: 'lunar', sign: 'libra' }, 1, true),
      T.station('Mercury', 'retrograde'), T.station('Mercury', 'direct'), T.station('Mars', 'retrograde'), T.station('Mars', 'direct'), T.station('Venus', 'direct'),
      T.retrograde.Mercury, T.retrograde.Venus, T.retrograde.Mars,
      T.voidMost(at, named), T.voidPart(at, at),
      T.retrogradePeriod('Mercury', '2027-02-09', false, '2027-03-03', false), T.retrogradePeriod('Mars', '2027-01-01', true, '2027-01-31', true),
      T.eclipsePeriod(eclipse, '2027-02-06'), T.eclipsePeriod(lunar, '2027-07-18'),
      ...DAY_MESSAGE_KEYS.map((key) => T.messages[key]),
    ];
    for (const text of texts) {
      expect(text.length, text).toBeGreaterThan(8);
      expect(text, text).not.toMatch(DASHES);
      expect(text, text).not.toMatch(ENGLISH_LEFTOVER);
      expect(text, text).not.toMatch(/undefined|null|NaN|\[object|\$\{/u);
      expect(text, text).not.toMatch(/ {2,}| [,.](?!\S)|^\s|\s$/u);
      // No health, money, betting or guarantee words in any language.
      expect(text, text).not.toMatch(/\b(?:garant\w*|apuesta\w*|aposta\w*|pari\b|paris\b|scommess\w*|Wette\w*|inver\w*|invest\w*|dinero|dinheiro|argent|denaro|Geld|salud|saúde|santé|salute|Gesundheit|Krankheit)\b/iu);
    }
    // Every sentence ends as a sentence; a clause carried on after "but" begins without a capital article.
    for (const text of [T.quietest, T.nothing, T.dark, T.waning(41), T.retrograde.Mercury, T.voidPart(at, at), T.eclipseToday(lunar), T.station('Mars', 'direct'), T.eclipsePeriod(eclipse, '2027-02-06')]) {
      expect(text, text).toMatch(/[.!?]$/u);
    }
    expect(T.supports([T.waxing(63)])).toMatch(/^\p{Lu}.*\.$/u);
  });
});

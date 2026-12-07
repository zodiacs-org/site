import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { computeChart } from '../engine/full';
import type { EclipseRecord } from '../upcoming';
import eclipsesData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import ingressesData from '../../data/ingresses.json';
import { GOOD_DAYS_NOTE } from '../good-days/goals';
import { UNDER_13_SENTENCE } from '../good-days/find';
import type { BirthDetails } from '../good-days/personal';
import { generalSky, type IngressWindowRecord } from '../year-sky/general';
import { scanYearSky, type YearSkyNatal } from '../year-sky/scan';
import { personalYear, type PersonalYear } from '../year-sky/moments';
import type { YearScore } from '../year-score/core';
import { almanacMonthDays, almanacYearScore, FOCUS_DAY_COUNT } from './compute';
import { composeAlmanac, RESET_DAY_COUNT, sharedByMonth, type AlmanacEdition, type MonthDays } from './compose';
import { almanacCalendar, almanacCalendarEvents, almanacCalendarFilename } from './calendar';
import { almanacMinor, almanacRefusal, minorGuard } from './guards';
import { ALMANAC_WORDS, characterSentence, dayList, daysSentence, leadSentence, monthCharacter, reflection } from './copy';
import { ALMANAC_CALENDAR_FILENAME, ALMANAC_PATH, ALMANAC_PREVIEW_CALENDAR_FILENAME, MONTH_INDEXES, monthKey, monthWindow } from './edition';
import {
  GIFT_CODE,
  GIFT_LINE_LIMITS,
  GIFT_PRINT_ATTRIBUTE,
  GIFT_PRINT_MODE,
  GIFT_REDEEM_URL,
  SAMPLE_GIFT_CODE,
  giftCardUrl,
  giftCodeFromHash,
  giftLine,
  isGiftHash,
  printGiftCard,
  takeGiftHash,
} from './gift-card';

const ECLIPSES = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
const INGRESSES = (ingressesData as { windows: IngressWindowRecord[] }).windows;
const TABLES = { eclipses: ECLIPSES, ingresses: INGRESSES };
const DASHES = /[‒–—―]/u;
const general = generalSky({ eclipses: ECLIPSES, retrogrades: skyData.retrogrades, ingresses: INGRESSES });
/** The reader reads in Bangkok; the charts were born in London and New York, so no clock in the files is the birthplace's. */
const READER_ZONE = 'Asia/Bangkok';
const TODAY = '2026-12-07';
const NOW = new Date('2026-12-07T12:00:00Z');
const PAGE_URL = `https://zodiacs.org${ALMANAC_PATH}`;
const clock = createLocalTimeModule();
afterAll(() => clock.dispose());

/** 20 March 1998, 06:00 on the London clock (GMT), at 51.5° N 0.12° W: Sun 29° Pisces. */
const TIMED = { utc: '1998-03-20T06:00:00.000Z', latitude: 51.5, longitude: -0.12 };
const TIMED_BIRTH: BirthDetails = { date: '1998-03-20', time: '06:00', zone: 'Europe/London' };
/** 7 February 1990 in New York, birth time unknown: the chart is cast for local noon. */
const UNTIMED = { utc: '1990-02-07T17:00:00.000Z', latitude: 40.71, longitude: -74.01 };
const UNTIMED_BIRTH: BirthDetails = { date: '1990-02-07', zone: 'America/New_York' };
const FORBIDDEN = ['1998-03-20', '19980320', '1998', 'T06:00', '1990-02-07', '19900207', '1990', 'Europe/London', 'London', 'America/New_York', 'New York', '51.5', '-0.12', '40.71', '-74.01', 'Test Person'];

function natalFor(input: typeof TIMED, timeKnown: boolean): YearSkyNatal {
  const chart = computeChart({ utc: new Date(input.utc), latitude: input.latitude, longitude: input.longitude, houseSystem: 'whole', timeKnown });
  return {
    bodies: chart.bodies.filter((b) => !b.body.includes('Node')).map(({ body, lon }) => ({ body, lon })),
    asc: timeKnown ? chart.angles!.asc : null,
    mc: timeKnown ? chart.angles!.mc : null,
    utc: chart.input.utc.toISOString(),
    timeKnown,
  };
}

interface Fixture {
  personal: PersonalYear;
  score: YearScore;
  days: Map<number, MonthDays>;
}

let timed: Fixture;
let untimed: Fixture;

async function fixture(input: typeof TIMED, birth: BirthDetails, timeKnown: boolean, months: readonly number[]): Promise<Fixture> {
  const natal = natalFor(input, timeKnown);
  const personal = personalYear(scanYearSky(natal, 2027, general.retrogrades), natal, TABLES);
  const score = almanacYearScore(natal.utc, timeKnown);
  const days = new Map<number, MonthDays>();
  for (const month of months) days.set(month, await almanacMonthDays(month, { birth, zone: READER_ZONE, today: TODAY }, clock));
  return { personal, score, days };
}

beforeAll(async () => {
  timed = await fixture(TIMED, TIMED_BIRTH, true, MONTH_INDEXES);
  untimed = await fixture(UNTIMED, UNTIMED_BIRTH, false, [0]);
}, 240_000);

const compose = (base: Fixture, unlocked: boolean, overrides: Partial<{ minor: boolean; days: Map<number, MonthDays> }> = {}) => composeAlmanac({
  score: base.score,
  personal: base.personal,
  general: general.moments,
  days: overrides.days ?? base.days,
  unlocked,
  zone: READER_ZONE,
  minor: overrides.minor ?? false,
});

/** Every string an almanac shows or prints. */
function editionText(edition: AlmanacEdition): string[] {
  return [
    ALMANAC_WORDS.coverSigns(edition.signs), edition.tier.label, edition.tier.summary,
    ...edition.highlights.flatMap((item) => [item.title, item.when]),
    ...edition.allYear.map((item) => item.line),
    ...edition.months.flatMap((month) => [
      month.name,
      ...month.shared.flatMap((line) => [line.when, line.title]),
      ...(month.spread ? [
        month.spread.takeaway, month.spread.reflection, month.spread.lead ?? '', ...month.spread.mechanics,
        ...month.spread.turns.flatMap((turn) => [turn.when, turn.title, turn.line, turn.detail]),
        ...(typeof month.spread.days === 'object' ? [...month.spread.days.focus, ...month.spread.days.reset].flatMap((day) => [day.when, day.verdict ?? '', day.reason]) : []),
      ] : []),
    ]),
  ];
}

function copyStrings(): string[] {
  const out: string[] = [];
  for (const value of Object.values(ALMANAC_WORDS)) {
    if (typeof value === 'string') out.push(value);
    else if (typeof value === 'object') out.push(...Object.values(value as Record<string, string>));
  }
  out.push(
    ALMANAC_WORDS.savedLede(null), ALMANAC_WORDS.savedLede('Ana'), ALMANAC_WORDS.monthTitle('May'), ALMANAC_WORDS.pace('6.4'),
    ALMANAC_WORDS.calendarButton(true), ALMANAC_WORDS.calendarButton(false), ALMANAC_WORDS.calendarNote('x.ics'),
    ALMANAC_WORDS.mechanicsTitle('May'), ALMANAC_WORDS.codeSelf('Z27S-0000-0000-0000-0000'), ALMANAC_WORDS.codeGift('Z27G-0000-0000-0000-0000'),
    ALMANAC_WORDS.monthEvent('May', '6.4'), ALMANAC_WORDS.calendarMore(PAGE_URL), ALMANAC_WORDS.mechanicsPace('6.4', '0.10', '0.05'),
    ALMANAC_WORDS.mechanicsLead('Saturn square your Sun', null), ALMANAC_WORDS.mechanicsZone(READER_ZONE), ALMANAC_WORDS.fillingMonth('May', 4),
    ALMANAC_WORDS.coverSigns({ sun: 'pisces', moon: 'leo', rising: 'libra' }),
    ...(['focus', 'balanced', 'reset'] as const).map((character) => characterSentence('May', character)), characterSentence('May', 'balanced', true),
    leadSentence(null), daysSentence(['2027-05-03'], ['2027-05-20']),
    ALMANAC_WORDS.giftTo('Sam'), ALMANAC_WORDS.giftFrom('Alex'), ALMANAC_WORDS.giftQrLabel(true), ALMANAC_WORDS.giftQrLabel(false),
  );
  return out;
}

describe('the 2027 almanac, composed', () => {
  it('opens January alone in the preview, with the other months as chapters of the shared sky', () => {
    const edition = compose(timed, false);
    expect(edition.unlocked).toBe(false);
    expect(edition.pace).toBeNull();
    expect(edition.months.map((month) => month.open)).toEqual(MONTH_INDEXES.map((index) => index === 0));
    expect(edition.months.slice(1).every((month) => month.spread === null)).toBe(true);
    expect(edition.months.filter((month) => month.shared.length > 0).length).toBeGreaterThan(6);
    const january = edition.months[0].spread!;
    expect(january.score).toBe(timed.score.months[0].score);
    expect(january.confidence).toBe(70);
    expect(january.takeaway).toMatch(/^January /u);
    expect(january.reflection).toMatch(/\?$/u);
    expect(january.mechanics).toContain(GOOD_DAYS_NOTE);
    expect(typeof january.days).toBe('object');
    const days = january.days as { focus: unknown[]; reset: unknown[] };
    expect(days.focus.length).toBeGreaterThan(0);
    expect(days.focus.length).toBeLessThanOrEqual(FOCUS_DAY_COUNT);
    expect(days.reset.length).toBeLessThanOrEqual(RESET_DAY_COUNT);
    for (const turn of january.turns) expect(turn.date === null || turn.date.startsWith('2027-01')).toBe(true);
    expect(edition.complete).toBe(true);
    // The calendar file for the preview holds January only.
    expect(edition.calendar.every((moment) => moment.dates.every((date) => date.at < '2027-02-02'))).toBe(true);
  });

  it('opens all twelve months once unlocked, each with its pace, turning points, focus and reset days', () => {
    const edition = compose(timed, true);
    expect(edition.unlocked).toBe(true);
    expect(edition.months.every((month) => month.open && month.spread !== null)).toBe(true);
    expect(edition.pace!.map((month) => month.score)).toEqual(timed.score.months.map((month) => month.score));
    expect(edition.months.map((month) => month.key)).toEqual(MONTH_INDEXES.map(monthKey));
    for (const month of edition.months) {
      const spread = month.spread!;
      expect(spread.score).toBe(timed.score.months[month.index].score);
      expect(spread.character).toBe(monthCharacter(spread.score));
      expect(spread.takeaway.startsWith(month.name)).toBe(true);
      // A month no slow planet touches is called quiet, and never said to hold support or pressure.
      const quiet = timed.score.months[month.index].lead === null;
      expect(spread.takeaway.includes('quiet in the slow planets')).toBe(quiet);
      expect(spread.lead === null).toBe(quiet);
      expect(typeof spread.days).toBe('object');
      const { from, to } = monthWindow(month.index);
      const days = spread.days as { focus: { date: string }[]; reset: { date: string }[] };
      for (const day of [...days.focus, ...days.reset]) expect(day.date >= from && day.date <= to).toBe(true);
      for (const turn of spread.turns) expect(turn.date === null || (turn.date >= from && turn.date <= to)).toBe(true);
    }
    expect(edition.months.flatMap((month) => month.spread!.turns).length).toBeGreaterThan(10);
    expect(edition.complete).toBe(true);
  });

  it('reads an untimed chart without the Moon, at the lower confidence, and says so', () => {
    const edition = compose(untimed, false);
    expect(edition.timeKnown).toBe(false);
    expect(edition.confidence).toBe(55);
    expect(edition.signs.moon).toBeNull();
    expect(edition.allYear).toEqual([]);
    expect(edition.months[0].spread!.mechanics.some((line) => line.includes('No birth time was given'))).toBe(true);
  });

  it('is deterministic: the same chart and the same days give the same almanac', async () => {
    expect(compose(timed, true)).toEqual(compose(timed, true));
    expect(almanacYearScore(natalFor(TIMED, true).utc, true)).toEqual(timed.score);
    const again = await almanacMonthDays(0, { birth: TIMED_BIRTH, zone: READER_ZONE, today: TODAY }, clock);
    expect(again).toEqual(timed.days.get(0));
  }, 60_000);

  it('waits for a month’s days before the calendar file can be written', () => {
    const edition = compose(timed, true, { days: new Map([[0, timed.days.get(0)!], [1, 'failed']]) });
    expect(edition.months[1].spread!.days).toBe('failed');
    expect(edition.months[2].spread!.days).toBe('pending');
    expect(edition.complete).toBe(false);
  });

  it('dates the shared sky on the clock it is read on', () => {
    const utc = sharedByMonth(general.moments, 'UTC');
    expect(utc).toHaveLength(12);
    const eclipse = general.moments.find((moment) => moment.id.startsWith('eclipse-2027-08'))!;
    expect(utc[7].some((line) => line.key.startsWith(eclipse.id))).toBe(true);
    for (const [index, lines] of utc.entries()) {
      for (const line of lines) expect(line.date === null || line.date.startsWith(monthKey(index))).toBe(true);
    }
  });
});

describe('the almanac’s age rules', () => {
  it('refuses a birth date under 13 or still to come before anything is worked out', async () => {
    expect(almanacRefusal('2014-06-01', NOW)).toBe('under_13');
    expect(almanacRefusal('2027-06-01', NOW)).toBe('future_birth_date');
    expect(almanacRefusal('1998-03-20', NOW)).toBeNull();
    await expect(almanacMonthDays(0, { birth: { date: '2015-06-01' }, zone: READER_ZONE, today: TODAY }, clock)).rejects.toThrow(UNDER_13_SENTENCE);
  });

  it('leaves romantic wording out for a birth date under 18', () => {
    expect(almanacMinor('2010-06-01', NOW)).toBe(true);
    expect(almanacMinor('1998-03-20', NOW)).toBe(false);
    expect(minorGuard('Talks that touch your way of loving, around play, romance and making things.')).toBe('Talks that touch your way of caring, around play and making things.');
    const text = editionText(compose(timed, true, { minor: true })).join('\n');
    expect(text).not.toMatch(/\b(?:romance|romantic|way of loving|attraction)\b/iu);
  });
});

describe('the calendar file', () => {
  const unfold = (ics: string) => ics.replace(/\r\n /gu, '');

  it('writes January alone in the preview, and the whole year once unlocked', () => {
    const preview = compose(timed, false);
    const ics = unfold(almanacCalendar(preview, { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL })!);
    expect(almanacCalendarFilename(preview)).toBe(ALMANAC_PREVIEW_CALENDAR_FILENAME);
    expect(ics).toContain('X-WR-CALNAME:Zodiacs.org · My 2027 almanac');
    const starts = [...ics.matchAll(/DTSTART(?:;VALUE=DATE)?:(\d{8})/gu)].map((match) => match[1]);
    expect(starts.length).toBeGreaterThan(3);
    expect(starts.every((date) => date.startsWith('202701'))).toBe(true);
    expect(ics).toContain('SUMMARY:Focus day');
    expect(ics).toContain('SUMMARY:January: pace');

    const full = compose(timed, true);
    const fullIcs = unfold(almanacCalendar(full, { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL })!);
    expect(almanacCalendarFilename(full)).toBe(ALMANAC_CALENDAR_FILENAME);
    const months = new Set([...fullIcs.matchAll(/DTSTART(?:;VALUE=DATE)?:(\d{6})/gu)].map((match) => match[1]));
    expect([...months].sort()).toEqual(MONTH_INDEXES.map((index) => monthKey(index).replace('-', '')));
    expect(fullIcs.match(/SUMMARY:[A-Za-z]+: pace \d/gu)).toHaveLength(12);
    const events = almanacCalendarEvents(full, { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL });
    expect(new Set(events.map((event) => event.uid)).size).toBe(events.length);
    expect(fullIcs.match(/BEGIN:VEVENT/gu)).toHaveLength(events.length);
    // The preview's January events keep their UIDs in the full file, so a later import updates them.
    const previewUids = new Set([...ics.matchAll(/UID:(\S+)/gu)].map((match) => match[1]));
    const fullUids = new Set([...fullIcs.matchAll(/UID:(\S+)/gu)].map((match) => match[1]));
    expect([...previewUids].every((uid) => fullUids.has(uid))).toBe(true);
  });

  it('carries no birth date, time, place, coordinates or name, and links only to the almanac', () => {
    for (const base of [timed, untimed]) {
      for (const unlocked of [false, true]) {
        if (base === untimed && unlocked) continue;
        const edition = compose(base, unlocked);
        const ics = unfold(almanacCalendar(edition, { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL })!);
        for (const forbidden of FORBIDDEN) expect(ics, forbidden).not.toContain(forbidden);
        for (const url of ics.matchAll(/https?:\/\/[^\s\\]+/gu)) expect(url[0]).toBe(PAGE_URL);
        // What the print edition shows comes from the same composed almanac.
        const printed = JSON.stringify(edition);
        for (const forbidden of FORBIDDEN) expect(printed, forbidden).not.toContain(forbidden);
      }
    }
  });
});

describe('the almanac’s words', () => {
  it('use no em or en dashes and keep clear of health, money, betting, market and token words', () => {
    const words = [...copyStrings(), ...editionText(compose(timed, true)), ...editionText(compose(untimed, false))];
    for (const text of words) expect(text, text).not.toMatch(DASHES);
    const all = words.join(' ');
    expect(all).not.toMatch(/\b(?:illness|medical|money|invest\w*|financ\w*|bet|betting|lottery|tokens?|crypto|markets?|guaranteed)\b/iu);
    expect(all).not.toMatch(/properly|shows its work|no mush|not vibes|like a human/iu);
    expect(dayList(['2027-01-25', '2027-01-06', '2027-01-12'])).toBe('January 6, 12 and 25');
    expect(reflection(null, 'reset')).toMatch(/\?$/u);
  });

  it('keep the page, the island and the stylesheet to the house rules', () => {
    const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');
    const page = readFileSync(resolve('src/pages/2027-yearbook/index.astro'), 'utf8');
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    const emblem = readFileSync(resolve('src/components/yearbook/AlmanacEmblem.tsx'), 'utf8');
    const css = readFileSync(resolve('src/styles/yearbook.css'), 'utf8');
    for (const source of [page, island, emblem, css]) expect(strip(source)).not.toMatch(DASHES);
    expect(page.match(/<h1\b/gu)).toHaveLength(1);
    expect(page).toContain('<Base privateSurface clientUi');
    // No :has(), no entrance marks, motion only on opacity and transform, and still for reduced motion and print.
    expect(css).not.toContain(':has(');
    for (const source of [page, island, emblem]) expect(source).not.toMatch(/data-enter/u);
    expect(css).not.toContain('infinite');
    // As src/lib/motion-contract.test.ts reads a transition: each comma part's leading property name.
    for (const [, value] of css.matchAll(/\btransition\s*:\s*([^;{}]+);/gu)) {
      const properties = value.split(',').map((part) => part.trim().match(/^([a-z-]+)/iu)?.[1]).filter(Boolean);
      expect(properties.length).toBeGreaterThan(0);
      for (const property of properties) expect(['opacity', 'transform']).toContain(property);
    }
    for (const block of css.matchAll(/@keyframes[^{]+\{([\s\S]*?\})\s*\}/gu)) {
      for (const [, property] of block[1].matchAll(/([a-z-]+)\s*:/gu)) expect(['opacity', 'transform']).toContain(property);
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{\s*\.yb-emblem\[data-settle\]/u);
    expect(css).toMatch(/@media print \{[\s\S]*animation: none !important/u);
    // The island loads nothing of the assistant tools, and the checkout only behind the build switch.
    expect(island).not.toMatch(/ai-tools\//u);
    expect(island).toMatch(/if \(import\.meta\.env\.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1'\) return null;\s*return import\('\.\.\/lib\/yearbook\/checkout-client'\);/u);
    expect(island.match(/checkout-client/gu)).toHaveLength(1);
  });
});

describe('the gift card', () => {
  const CODE = 'Z27G-ABCD-EFGH-JKMN-PQRS';
  const read = (path: string) => readFileSync(resolve(path), 'utf8');
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');

  it('reads a scanned card’s #gift= code, in any case, and nothing that is not exactly a gift code', () => {
    expect(isGiftHash('#gift=x')).toBe(true);
    expect(isGiftHash('#GIFT=x')).toBe(true);
    expect(isGiftHash('#gifts')).toBe(false);
    expect(isGiftHash('#redeem')).toBe(false);
    expect(giftCodeFromHash(`#gift=${CODE}`)).toBe(CODE);
    expect(giftCodeFromHash(`#gift=${CODE.toLowerCase()}`)).toBe(CODE);
    expect(giftCodeFromHash(`#gift=${encodeURIComponent(` ${CODE} `)}`)).toBe(CODE);
    for (const hash of ['', '#unlock', '#redeem', '#gift=', `#gift=${SAMPLE_GIFT_CODE}`, '#gift=Z27S-ABCD-EFGH-JKMN-PQRS', `#gift=${CODE}&born=1998-03-20`, '#gift=%E0%A4%A', '#gift=1998-03-20']) {
      expect(giftCodeFromHash(hash), hash).toBeNull();
    }
    // The sample card's code can never pass for a real one.
    expect(GIFT_CODE.test(SAMPLE_GIFT_CODE)).toBe(false);
    expect(giftCardUrl(SAMPLE_GIFT_CODE)).toBe(GIFT_REDEEM_URL);
    expect(giftCardUrl(CODE)).toBe(`${PAGE_URL}#gift=${CODE}`);
  });

  it('takes the code out of the address at once, keeping the rest of it, and leaves other addresses alone', () => {
    const calls: unknown[][] = [];
    const history = { state: { kept: true }, replaceState: (...args: unknown[]) => { calls.push(args); } };
    expect(takeGiftHash({ hash: `#gift=${CODE}`, pathname: ALMANAC_PATH, search: '' }, history)).toBe(CODE);
    expect(calls).toEqual([[{ kept: true }, '', ALMANAC_PATH]]);
    // A code that is not one leaves the address too, and fills nothing.
    expect(takeGiftHash({ hash: '#gift=1998-03-20', pathname: ALMANAC_PATH, search: '?session_id=cs_test_abcdefgh' }, history)).toBeNull();
    expect(calls[1]).toEqual([{ kept: true }, '', `${ALMANAC_PATH}?session_id=cs_test_abcdefgh`]);
    for (const hash of ['', '#unlock', '#redeem', '#almanac']) {
      expect(takeGiftHash({ hash, pathname: ALMANAC_PATH, search: '' }, history)).toBeNull();
    }
    expect(calls).toHaveLength(2);
    for (const [, , url] of calls) expect(String(url)).not.toMatch(/#|Z27G|1998/u);
  });

  it('prints the giver’s lines tidied and cut to their lengths', () => {
    expect(GIFT_LINE_LIMITS).toEqual({ to: 40, from: 40, note: 160 });
    expect(giftLine('  Sam \n\t Rivera  ', GIFT_LINE_LIMITS.to)).toBe('Sam Rivera');
    expect(giftLine(`a${String.fromCharCode(0)}b${String.fromCharCode(7)}c`, 10)).toBe('a b c');
    expect(giftLine('x'.repeat(50), GIFT_LINE_LIMITS.to)).toHaveLength(40);
    // Cut by characters, so a character outside the basic plane is never split.
    expect(giftLine('🌙'.repeat(45), GIFT_LINE_LIMITS.from)).toBe('🌙'.repeat(40));
    expect(giftLine('   ', GIFT_LINE_LIMITS.note)).toBe('');
  });

  it('prints the card alone: the page is marked before the dialog opens and unmarked after it', () => {
    const attributes = new Map<string, string>();
    const root = {
      setAttribute: (name: string, value: string) => { attributes.set(name, value); },
      removeAttribute: (name: string) => { attributes.delete(name); },
    };
    const listeners = new Map<string, Set<() => void>>();
    const fire = (type: string) => { for (const listener of [...(listeners.get(type) ?? [])]) listener(); };
    const seen: (string | undefined)[] = [];
    let saysWhenDone = true;
    const view = {
      print: () => { seen.push(attributes.get(GIFT_PRINT_ATTRIBUTE)); if (saysWhenDone) fire('afterprint'); },
      addEventListener: (type: string, listener: () => void) => { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type)!.add(listener); },
      removeEventListener: (type: string, listener: () => void) => { listeners.get(type)?.delete(listener); },
    };
    const waiting = () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0);

    printGiftCard(root, view as never);
    expect(seen).toEqual([GIFT_PRINT_MODE]);
    expect(GIFT_PRINT_MODE).toBe('gift-card');
    expect(attributes.has(GIFT_PRINT_ATTRIBUTE)).toBe(false);
    expect(waiting()).toBe(0);

    // A browser that never says printing ended: the next touch or key press clears the mark.
    saysWhenDone = false;
    printGiftCard(root, view as never);
    expect(attributes.get(GIFT_PRINT_ATTRIBUTE)).toBe('gift-card');
    fire('pointerdown');
    expect(attributes.has(GIFT_PRINT_ATTRIBUTE)).toBe(false);
    expect(waiting()).toBe(0);
    printGiftCard(root, view as never);
    fire('keydown');
    expect(attributes.has(GIFT_PRINT_ATTRIBUTE)).toBe(false);

    // A page that closes first clears it, and a dialog that cannot open leaves nothing behind.
    printGiftCard(root, view as never)();
    expect(attributes.has(GIFT_PRINT_ATTRIBUTE)).toBe(false);
    printGiftCard(root, { ...view, print: () => { throw new Error('blocked'); } } as never);
    expect(attributes.has(GIFT_PRINT_ATTRIBUTE)).toBe(false);
    expect(waiting()).toBe(0);
  });

  it('is wired so only the card’s address reaches its QR code, and a scanned code fills the code box', () => {
    const island = read('src/islands/Yearbook2027.tsx');
    // The fragment is taken before anything else reads the address, in every build; the box is filled only where codes work.
    const mount = island.slice(island.indexOf('setMounted(true);'), island.indexOf('void confirmSession(sessionId);'));
    const take = mount.indexOf('const scanned = takeGiftHash(location, history);');
    expect(take).toBeGreaterThan(-1);
    expect(take).toBeLessThan(mount.indexOf('if (!CHECKOUT_ENABLED) return;'));
    expect(mount.indexOf('setCode(scanned);')).toBeGreaterThan(mount.indexOf('if (!CHECKOUT_ENABLED) return;'));
    // The QR code encodes the card's address alone: a gift code unlocked on this device, else the sample's #redeem.
    expect(island).toContain("const giftCode = unlock?.kind === 'gift' ? unlock.code : null;");
    expect(island).toContain('const giftUrl = giftCardUrl(giftCode);');
    expect(island.match(/encodeQr\(/gu)).toHaveLength(1);
    expect(island).toContain("qr.encodeQr(giftUrl, { level: 'M' })");
    expect(island).toContain("const loadQr = createModuleLoader(() => import('../lib/yearbook/qr'));");
    // The giver's lines are printed and kept nowhere else.
    expect(island).not.toMatch(/(?:localStorage|sessionStorage|fetch\(|replaceState\(|writeUnlock\()[^\n]*gift(?:To|From|Note)/u);
    expect(island).toContain('printGiftCard(document.documentElement, window)');
    expect(island).toContain('{giftCode ?? SAMPLE_GIFT_CODE}');
    // The sample card's #redeem lands on the code box, or on the notice while checkout is off.
    expect(island).toContain('<form id="redeem" class="yb-offer__code"');
    expect(island).toContain('<p id="redeem" class="notice yb-offer__notice">');
    for (const file of ['src/lib/yearbook/gift-card.ts', 'src/lib/yearbook/qr.ts']) expect(strip(read(file)), file).not.toMatch(DASHES);
  });

  it('prints on its own, never with the almanac, and wears dark ink on white paper only in print', () => {
    const css = read('src/styles/yearbook.css');
    const start = css.indexOf('@media print {');
    const print = css.slice(start);
    const screen = strip(css.slice(0, start));
    expect(print).toContain(':root:not([data-yb-print="gift-card"]) .yb-gift { display: none !important; }');
    for (const level of ['body > :not(main)', 'main > :not(.yb-page)', '.yb-page > :not(.yb-anchor)', '.yb > :not(.yb-offer)', '.yb-offer > :not(.yb-gift)', '.yb-gift > :not(.yb-gift__card)']) {
      expect(print).toContain(`:root[data-yb-print="gift-card"] ${level}`);
    }
    // The almanac's own print rules stand aside while the card prints, and only then.
    expect(print).toContain(':root[data-yearbook-print]:not([data-yb-print]) .yb > :not(.yb-book)');
    expect(print).toMatch(/\.yb-gift__card \{[^}]*break-inside: avoid;/u);
    // Dark only on screen: white paper and black ink appear in the print rules alone.
    expect(screen).not.toMatch(/#fff\b|#ffffff\b|#000\b|#111\b|\bwhite\b/iu);
    expect(screen).toContain('.yb-gift__qr-paper { fill: var(--ink-0); }');
    expect(css).not.toContain(':has(');
  });
});

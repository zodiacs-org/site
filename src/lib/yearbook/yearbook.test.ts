import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { h } from 'preact';
import { render as renderHtml } from 'preact-render-to-string';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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
import { CHECKOUT_WORDS } from './copy-checkout';
import { eclipseMarks, retrogradeLoops } from './sky-marks';
import CoverPlate from '../../components/yearbook/CoverPlate';
import CadenceRibbon from '../../components/yearbook/CadenceRibbon';
import { ALMANAC_CALENDAR_FILENAME, ALMANAC_PATH, ALMANAC_PREVIEW_CALENDAR_FILENAME, MONTH_INDEXES, monthKey, monthWindow } from './edition';
import { almanacPage, almanacYearScoreSection } from './page';
import { ALMANAC_LINK } from './link';
import { yearbookCover, yearbookCoverQuery, yearbookCoverShare, yearbookCoverShareText, yearbookCoverShareUrl } from './share';
import type { StoryCardShareProps } from '../../components/StoryCardShare';
import { confirmReturnedSession } from './checkout-client';
import { CONTACT_CONFIDENCE_FAQ } from '../reading-confidence-note';
import { yearSkyWords } from '../year-sky/copy';
import { OG_EN } from '../../strings/seo.en.mjs';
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
/** The Observatory Folio's instruments, held to the same house rules as the page and the island. */
const INSTRUMENTS = [
  'src/styles/yearbook-plate.css',
  'src/components/yearbook/AlmanacEmblemPrint.tsx',
  'src/components/yearbook/CadenceRibbon.tsx',
  'src/components/yearbook/ChapterCrest.tsx',
  'src/components/yearbook/CoverPlate.tsx',
  'src/components/yearbook/MeridianPlate.tsx',
  'src/components/yearbook/RhythmStrip.tsx',
  'src/components/yearbook/SpecimenFolio.astro',
  'src/components/yearbook/scenes/meridian-plate.ts',
];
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

/** Every string in a words object, its lists and nested objects included; functions are sampled by the callers. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
}

/** Every string ALMANAC_WORDS can show, in any build. */
function almanacStrings(): string[] {
  return [
    ...stringsIn(ALMANAC_WORDS),
    ALMANAC_WORDS.savedLede(null), ALMANAC_WORDS.savedLede('Ana'), ALMANAC_WORDS.monthTitle('May'), ALMANAC_WORDS.pace('6.4'),
    ALMANAC_WORDS.calendarButton(true), ALMANAC_WORDS.calendarButton(false), ALMANAC_WORDS.calendarNote('x.ics'),
    ALMANAC_WORDS.mechanicsTitle('May'),
    ALMANAC_WORDS.monthEvent('May', '6.4'), ALMANAC_WORDS.calendarMore(PAGE_URL), ALMANAC_WORDS.mechanicsPace('6.4', '0.10', '0.05'),
    ALMANAC_WORDS.mechanicsLead('Saturn square your Sun', null), ALMANAC_WORDS.mechanicsZone(READER_ZONE), ALMANAC_WORDS.fillingMonth('May', 4),
    ALMANAC_WORDS.coverSigns({ sun: 'pisces', moon: 'leo', rising: 'libra' }),
    ALMANAC_WORDS.printNote(true), ALMANAC_WORDS.printNote(false), ALMANAC_WORDS.toolsWaiting(true), ALMANAC_WORDS.toolsWaiting(false),
    ALMANAC_WORDS.coverBasis(70, true), ALMANAC_WORDS.coverBasis(55, false), ALMANAC_WORDS.ribbonLabel(true), ALMANAC_WORDS.ribbonLabel(false),
    ALMANAC_WORDS.ribbonMonth('May', '6.4', 'a focus month'), ALMANAC_WORDS.ribbonShared('May'), ALMANAC_WORDS.season('capricorn'),
    ALMANAC_WORDS.plateRest(5, 3), ALMANAC_WORDS.specimenBasis('Sun in Leo', 55),
    ...(['focus', 'balanced', 'reset'] as const).map((character) => characterSentence('May', character)), characterSentence('May', 'balanced', true),
    leadSentence(null), daysSentence(['2027-05-03'], ['2027-05-20']),
  ];
}

/** Every string CHECKOUT_WORDS can show, only in a build with checkout on. */
function checkoutStrings(): string[] {
  return [
    ...stringsIn(CHECKOUT_WORDS),
    CHECKOUT_WORDS.codeSelf('Z27S-0000-0000-0000-0000'), CHECKOUT_WORDS.codeGift('Z27G-0000-0000-0000-0000'),
    CHECKOUT_WORDS.giftTo('Sam'), CHECKOUT_WORDS.giftFrom('Alex'), CHECKOUT_WORDS.giftQrLabel(true), CHECKOUT_WORDS.giftQrLabel(false),
  ];
}

const copyStrings = () => [...almanacStrings(), ...checkoutStrings()];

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

  it('gives each focus day, reset day and turning point a reminder the day before, and the month notes none, as the page says', () => {
    const ics = unfold(almanacCalendar(compose(timed, true), { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL })!);
    const events = ics.split('BEGIN:VEVENT\r\n').slice(1).map((block) => block.slice(0, block.indexOf('END:VEVENT')));
    const summary = (event: string) => /^SUMMARY:([^\r\n]*)/mu.exec(event)![1];
    const notes = events.filter((event) => /^[A-Za-z]+: pace \d/u.test(summary(event)));
    expect(notes).toHaveLength(12);
    for (const note of notes) expect(note, summary(note)).not.toContain('BEGIN:VALARM');
    const dated = events.filter((event) => !notes.includes(event));
    const kinds = new Set(dated.map((event) => (['Focus day', 'Reset day'].includes(summary(event)) ? summary(event) : 'turning point')));
    expect([...kinds].sort()).toEqual(['Focus day', 'Reset day', 'turning point']);
    // All-day events start at midnight, so 15 hours before is the morning before; a timed one is a day before to the minute.
    for (const event of dated) expect(event, summary(event)).toMatch(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-(?:PT15H|P1D)\r\n/u);
    const note = ALMANAC_WORDS.calendarNote(ALMANAC_CALENDAR_FILENAME);
    expect(note).toContain('Focus days, reset days and turning points each have a reminder the day before.');
    expect(note).not.toMatch(/\b(?:each|every|all) events?\b/iu);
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
    for (const source of [page, island, emblem, css, ...INSTRUMENTS.map((file) => readFileSync(resolve(file), 'utf8'))]) expect(strip(source)).not.toMatch(DASHES);
    expect(page.match(/<h1\b/gu)).toHaveLength(1);
    expect(page).toContain('<Base privateSurface clientUi');
    // No :has(), no entrance marks, motion only on opacity and transform, and still for reduced motion and print.
    expect(css).not.toContain(':has(');
    for (const source of [page, island, emblem, ...INSTRUMENTS.map((file) => readFileSync(resolve(file), 'utf8'))]) expect(source).not.toMatch(/data-enter/u);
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

describe('the Observatory Folio’s stylesheet', () => {
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');
  const css = strip(readFileSync(resolve('src/styles/yearbook-plate.css'), 'utf8'));

  /** The body of the first block opened by `opening`, braces balanced. */
  function blockAfter(text: string, opening: string): string {
    const start = text.indexOf(opening);
    expect(start, opening).toBeGreaterThan(-1);
    let depth = 0;
    for (let index = start + opening.length - 1; index < text.length; index += 1) {
      if (text[index] === '{') depth += 1;
      else if (text[index] === '}' && --depth === 0) return text.slice(start + opening.length, index);
    }
    throw new Error(`unclosed ${opening}`);
  }

  it('moves only transform, opacity and stroke-dashoffset, and animates only on screen without a reduced-motion preference', () => {
    for (const [, value] of css.matchAll(/\btransition\s*:\s*([^;{}]+);/gu)) {
      const properties = value.split(',').map((part) => part.trim().match(/^([a-z-]+)/iu)?.[1]).filter(Boolean);
      expect(properties.length).toBeGreaterThan(0);
      for (const property of properties) expect(['opacity', 'transform', 'stroke-dashoffset', 'none']).toContain(property);
    }
    for (const block of css.matchAll(/@keyframes[^{]+\{([\s\S]*?\})\s*\}/gu)) {
      for (const [, property] of block[1].matchAll(/([a-z-]+)\s*:/gu)) expect(['opacity', 'transform', 'stroke-dashoffset']).toContain(property);
    }
    const motion = blockAfter(css, '@media screen and (prefers-reduced-motion: no-preference) {');
    const outside = css.replace(motion, '');
    expect(outside).not.toMatch(/\banimation\s*:/u);
    expect(css).not.toContain(':has(');
    // The one loop: the gift card's light across its rule, every 8 s, and nowhere under reduced motion.
    expect(css.match(/\binfinite\b/gu)).toHaveLength(1);
    expect(motion).toContain('.yb-gift__card .yb-sheen { animation: yb-sheen-cycle 8s linear infinite; }');
    expect(blockAfter(css, '@media (prefers-reduced-motion: reduce) {')).toContain('.yb-sheen { display: none; }');
    // The ribbon's story waits and plays only through its own mark's state, inside the same block.
    expect(motion).toContain('.yb-ribbon-go[data-story="wait"] ~ .yb-ribbon__plot .yb-ribbon__spline { stroke-dashoffset: 1; }');
    expect(outside).not.toContain('data-story');
  });

  it('prints the instruments finished: the cover in a double rule with its plate in one ink, each month with a running head', () => {
    const print = blockAfter(css, '@media print {');
    expect(print).toContain('.yb-book .yb-cover { overflow: visible; padding: 16mm 12mm 12mm; border: 0.8mm double #222;');
    expect(print).toContain('.yb-emblem--plate .yb-emblem__month { stroke: #222; opacity: 1; }');
    expect(print).toContain('.yb-book .yb-month__running { display: flex;');
    expect(print).toMatch(/\.yb-sheen, \.yb-plate__canvas[^{]*\{ display: none !important; \}/u);
    expect(print).toContain('print-color-adjust: exact;');
    // Dark only on screen: white paper and black ink appear in print alone (a mask's black is not paint).
    const screen = css.replace(print, '').replace(/mask-image:[^;]+;/gu, '');
    expect(screen).not.toMatch(/#fff\b|#ffffff\b|#000\b|#111\b|#222\b|\bwhite\b(?!-space)/iu);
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
    // With checkout off the code leaves the address with no notice at all.
    expect(mount.indexOf('setOfferStatus(C.giftCodeReady);')).toBeGreaterThan(mount.indexOf('if (!CHECKOUT_ENABLED) return;'));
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
    // The card, the offer and the code box its #redeem lands on exist only while checkout is on.
    expect(island).toContain('{CHECKOUT_ENABLED && <aside id="unlock" class="yb-offer"');
    expect(island).toContain('<form id="redeem" class="yb-offer__code"');
    expect(island.match(/id="redeem"/gu)).toHaveLength(1);
    expect(island).not.toContain('yb-offer__notice');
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

/**
 * docs/positioning/site.md: "With checkout off, no price appears anywhere a
 * visitor or a search engine reads. A free month is a gift, not a teaser."
 * Every build has checkout off until PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1.
 */
const SELLING = /\$\s?\d|\b12\.00\b|\bUSD\b|\bdollars?\b|\bcheckout\b|\bpa(?:y|id|ying|yments?)\b|\bstripe\b|\bsubscription\b|\bunlock\w*|\bfull (?:almanac|year)\b|\bpreview\b|\blocked\b|\bgift codes?\b|\bgive it as a gift\b|\bbuy\b|\bpurchase\w*|\bteaser\b/iu;
/** What the reviewer saw in the default build, word for word. */
const TEASERS = ['$12', 'Unlock for myself', 'Give it as a gift', 'Checkout opens once it is enabled.', 'In the full almanac', 'January is free', 'January preview'];
const ISLAND_PROPS = { eclipses: [], ingresses: [], retrogrades: [], general: [] };
type IslandModule = typeof import('../../islands/Yearbook2027');

/** The island as a build with the switch at this value bundles it: the switch is read once, as the module loads. */
async function islandBuiltWith(value: string): Promise<IslandModule> {
  vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', value);
  vi.resetModules();
  try {
    return await import('../../islands/Yearbook2027');
  } finally {
    vi.unstubAllEnvs();
  }
}

function pageStrings(page: ReturnType<typeof almanacPage>): string[] {
  return [
    page.description, page.heroLede, page.chaptersLede,
    ...page.links.flatMap((link) => [link.label, link.href]),
    ...page.chapterTags.filter((tag): tag is string => tag !== null),
    ...page.faq.flatMap(({ q, a }) => [q, a]),
    JSON.stringify(page.jsonLd),
  ];
}

describe('the checkout switch', () => {
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');
  let off: IslandModule;
  let on: IslandModule;
  const islandOff = () => off;

  beforeAll(async () => {
    off = await islandBuiltWith('');
    on = await islandBuiltWith('1');
  }, 120_000);

  describe('off, as every build is until the owner switches it on', () => {
    it('leaves every price, payment and locked month out of the words any build may show', () => {
      for (const text of almanacStrings()) expect(text, text).not.toMatch(SELLING);
      for (const text of almanacStrings()) for (const teaser of TEASERS) expect(text, text).not.toContain(teaser);
    });

    it('prints the page as the January edition, with no price in its words, its questions or its structured data', () => {
      const page = almanacPage(false);
      for (const text of pageStrings(page)) {
        expect(text, text).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(text, text).not.toContain(teaser);
      }
      expect(page.description).toBe(ALMANAC_WORDS.pageDescription);
      expect(page.heroLede).toMatch(/^A personal timing calendar for January 2027: /u);
      expect(page.heroLede).toContain('calculated in your browser');
      expect(page.links).toEqual([{ href: '#almanac', label: ALMANAC_WORDS.heroLink, quiet: false }]);
      expect(page.chapterTags).toEqual([ALMANAC_WORDS.chapterOpen, ...Array(11).fill(null)]);
      // The questions are January's, the reader's privacy, a missing birth time and the exports, then the two every build asks.
      expect(page.faq.map(({ q }) => q)).toEqual([
        'What is in your January 2027?',
        'Do my birth details leave this device?',
        'What if I do not know my birth time?',
        'Can I print it or add it to my calendar?',
        'Is this a forecast of events?',
        CONTACT_CONFIDENCE_FAQ.q,
      ]);
      // Structured data: free to use, with no Offer, price or currency, and the FAQ exactly as the page prints it.
      const [application, faqPage] = page.jsonLd as [Record<string, unknown>, { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }];
      expect(application).toMatchObject({ '@type': 'WebApplication', url: `https://zodiacs.org${ALMANAC_PATH}`, description: page.description, isAccessibleForFree: true });
      expect(application).not.toHaveProperty('offers');
      expect(JSON.stringify(page.jsonLd)).not.toMatch(/"Offer"|"price|priceCurrency|checkout|\$/u);
      expect(faqPage.mainEntity.map((item) => [item.name, item.acceptedAnswer.text])).toEqual(page.faq.map(({ q, a }) => [q, a]));
    });

    it('renders the island with the chooser alone: no offer, price, code box, gift card or disabled buy button', () => {
      const html = renderHtml(h(off.default, ISLAND_PROPS));
      expect(html).toContain('data-yearbook-chooser');
      expect(html).toContain(ALMANAC_WORDS.privacy);
      for (const absent of ['data-yearbook-offer', 'id="unlock"', 'id="redeem"', 'data-yearbook-checkout', 'data-yearbook-gift', 'yb-offer']) expect(html).not.toContain(absent);
      expect(html).not.toMatch(/<button\b[^>]*\bdisabled\b/u);
      expect(html).not.toMatch(SELLING);
      for (const teaser of TEASERS) expect(html).not.toContain(teaser);
      for (const words of [CHECKOUT_WORDS.offerTitle, CHECKOUT_WORDS.offerPrice, CHECKOUT_WORDS.offerBody, CHECKOUT_WORDS.codeLabel, CHECKOUT_WORDS.giftPreview, CHECKOUT_WORDS.offerPaymentNote]) {
        expect(html).not.toContain(words);
      }
    });

    it('prints the rest of the year as the dates everyone shares, with nothing said to be held back', () => {
      const months = compose(timed, false).months;
      const html = renderHtml(h(off.RestOfYear, { months }));
      expect(html).toContain(ALMANAC_WORDS.appendixLede);
      expect(html).not.toContain(CHECKOUT_WORDS.appendixLede);
      expect(html).not.toMatch(SELLING);
      expect(html.match(/class="yb-appendix__month"/gu)).toHaveLength(11);
    });

    it('keeps the Year Ahead Score page, the 2027 sky link and the share card free of price and teaser words', () => {
      const section = almanacYearScoreSection(false);
      const yearSkyLink = yearSkyWords('en').moreLinks.find((link) => link.path === ALMANAC_PATH)!;
      for (const text of [section.title, section.text, yearSkyLink.label, OG_EN.yearbook.title, OG_EN.yearbook.line, OG_EN.yearbook.alt]) {
        expect(text, text).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(text, text).not.toContain(teaser);
      }
      expect(section.text).toContain('calculated in your browser');
      const seo = strip(readFileSync(resolve('src/strings/seo.en.mjs'), 'utf8'));
      expect(seo).not.toMatch(/\$12|checkout|full almanac|January is free/iu);
    });

    it('reads every switched word on both pages from the switch, never from the page itself', () => {
      const page = readFileSync(resolve('src/pages/2027-yearbook/index.astro'), 'utf8');
      expect(page).toContain("const page = almanacPage(import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1');");
      for (const use of ['description={page.description}', 'jsonLd={page.jsonLd}', '{page.heroLede}', 'page.links.map(', '{page.chaptersLede}', 'page.chapterTags[index]', '<Faq items={page.faq} />']) {
        expect(page).toContain(use);
      }
      const yearScore = readFileSync(resolve('src/pages/year-score/index.astro'), 'utf8');
      expect(yearScore).toContain("const almanac = almanacYearScoreSection(import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1');");
      expect(yearScore).toContain('<h2>{almanac.title}</h2>');
      expect(yearScore).toContain('<p>The <a href="/2027-yearbook/">2027 almanac</a> {almanac.text}</p>');
      // Outside its comments and the switch's own name, neither page holds a price or a switched word of its own.
      const code = (source: string) => strip(source).replaceAll('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '');
      expect(code(page)).not.toMatch(/\$12|12\.00|price|'Offer'|checkout|full almanac|January is free|Free: open it above|In the full/iu);
      // The Year Ahead Score keeps its own free Offer in its structured data.
      expect(code(yearScore)).not.toMatch(/\$12|12\.00|checkout|full almanac|January is free/iu);
    });

    it('keeps the link the birth chart and the good day finder show free of price and teaser words', () => {
      expect(ALMANAC_LINK.href).toBe(ALMANAC_PATH);
      for (const text of [ALMANAC_LINK.label, ALMANAC_LINK.rest, `${ALMANAC_LINK.label}${ALMANAC_LINK.rest}`]) {
        expect(text, text).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(text, text).not.toContain(teaser);
        expect(text, text).not.toMatch(/[–—]/u);
        expect(text, text).not.toMatch(/\bfree\b/iu);
      }
      expect(ALMANAC_LINK.rest).toBe(': focus days, turning points and reset days from your own birth chart.');
      // Both pages print the shared words, and the birth chart only for the reader's own chart in English.
      const chart = strip(readFileSync(resolve('src/islands/ChartCalculator.tsx'), 'utf8'));
      const finder = strip(readFileSync(resolve('src/islands/GoodDayFinder.tsx'), 'utf8'));
      const line = '<a href={ALMANAC_LINK.href}>{ALMANAC_LINK.label}</a>{ALMANAC_LINK.rest}</p>';
      expect(chart).toContain(`{mode === 'full' && locale === 'en' && subjectMode === 'self' && (\n            <p class="calc__saved calc__almanac" data-almanac-link>${line}`);
      expect(finder).toContain(`<p class="field__help good-days__almanac" data-almanac-link>${line}`);
      for (const source of [chart, finder]) expect(source).not.toMatch(/copy-checkout|CHECKOUT_WORDS/u);
    });

    it('carries none of the words that tell a buyer to save their code', () => {
      const html = renderHtml(h(off.default, ISLAND_PROPS));
      expect(html).not.toContain('data-yearbook-save-code');
      for (const words of [CHECKOUT_WORDS.saveCodeTitle, CHECKOUT_WORDS.saveCodeSelf, CHECKOUT_WORDS.saveCodeGift]) expect(html).not.toContain(words);
    });
  });

  describe('on (PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1)', () => {
    it('offers the full year at $12 on the page, in its questions and in its structured data', () => {
      const page = almanacPage(true);
      expect(page.description).toBe(CHECKOUT_WORDS.pageDescription);
      expect(page.links).toEqual([
        { href: '#almanac', label: CHECKOUT_WORDS.offerFree, quiet: false },
        { href: '#unlock', label: 'The full year is $12, once: for you, or as a gift for a partner or friend', quiet: true },
      ]);
      expect(page.chapterTags).toEqual([CHECKOUT_WORDS.chapterFree, ...Array(11).fill(CHECKOUT_WORDS.chapterLocked)]);
      expect(page.faq.map(({ q }) => q)).toEqual(['What is in the free January?', 'What does the full almanac add?', 'How does the gift work?', 'Is this a forecast of events?', CONTACT_CONFIDENCE_FAQ.q]);
      expect(page.faq[1].a).toContain('It is $12 once, with no subscription and no account.');
      expect(page.faq[2].a).toContain('Choose Give it as a gift at checkout');
      const [application] = page.jsonLd as [{ offers: { name: string; price: string; priceCurrency: string }[] }];
      expect(application.offers.map(({ name, price, priceCurrency }) => [name, price, priceCurrency])).toEqual([['January 2027', '0', 'USD'], ['The full 2027 almanac', '12.00', 'USD']]);
      expect(almanacYearScoreSection(true).text).toMatch(/January is free\.$/u);
    });

    it('renders the offer, its two enabled checkout buttons, the code box and the gift card in the island, once its words arrive', async () => {
      // Before they arrive the offer is an empty frame: no price yet, and nothing of the checkout's words.
      const frame = renderHtml(h(on.default, ISLAND_PROPS));
      expect(frame).toContain('<aside id="unlock" class="yb-offer" data-yearbook-offer="true"></aside>');
      expect(frame).not.toContain(CHECKOUT_WORDS.offerPrice);
      vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '1');
      try {
        // The build's own module instance: its words, with the functions of that instance.
        expect(stringsIn(await on.checkoutWordsReady())).toEqual(stringsIn(CHECKOUT_WORDS));
      } finally {
        vi.unstubAllEnvs();
      }
      const html = renderHtml(h(on.default, ISLAND_PROPS));
      expect(html).toContain('<aside id="unlock" class="yb-offer" aria-label="The full 12-month almanac" data-yearbook-offer="true" data-ready>');
      // The gift card wears the plate's mark, a sheen across its double rule and the brand lockup at its foot.
      expect(html).toContain('<span class="yb-sheen" aria-hidden="true"></span>');
      expect(html).toContain('class="yb-emblem yb-emblem--plate yb-gift__emblem"');
      expect(html).toContain('<p class="yb-gift__foot yb-lockup" aria-hidden="true"><img class="yb-lockup__ring" src="/assets/brand/tilted-ring.svg"');
      expect(html).toContain(`<p class="yb-offer__price">${CHECKOUT_WORDS.offerPrice}</p>`);
      expect(CHECKOUT_WORDS.offerPrice).toBe('$12, once, for yourself or as a gift');
      // Both buttons can be pressed: nothing is unlocked and no checkout is under way.
      expect(html).toContain('<button type="button" class="btn btn--primary" data-yearbook-checkout="self"><span>Unlock for myself</span>');
      expect(html).toContain('<button type="button" class="btn btn--ghost" data-yearbook-checkout="gift"><span>Give it as a gift</span>');
      expect(html).toContain('<form id="redeem" class="yb-offer__code">');
      expect(html).toContain(CHECKOUT_WORDS.codeLabel);
      expect(html).toContain(CHECKOUT_WORDS.offerPaymentNote);
      expect(html).toContain('data-yearbook-gift-preview');
      expect(html).toContain('id="yb-gift"');
      // The chooser is the same in both builds.
      const chooser = (markup: string) => markup.slice(markup.indexOf('<form class="yb-chooser"'), markup.indexOf('</form>') + '</form>'.length);
      expect(chooser(html)).toBe(chooser(renderHtml(h(off.default, ISLAND_PROPS))));
    });

    it('says what the full almanac adds in the printed rest of the year', () => {
      const html = renderHtml(h(on.RestOfYear, { months: compose(timed, false).months, checkout: CHECKOUT_WORDS }));
      expect(html).toContain(CHECKOUT_WORDS.appendixLede);
      expect(html).not.toContain(ALMANAC_WORDS.appendixLede);
      // The switch decides: a build with it off never prints the checkout's lede, whatever reaches it.
      const off = renderHtml(h(islandOff().RestOfYear, { months: compose(timed, false).months, checkout: CHECKOUT_WORDS }));
      expect(off).toContain(ALMANAC_WORDS.appendixLede);
      expect(off).not.toContain(CHECKOUT_WORDS.appendixLede);
    });

    it('tells a buyer, before the code itself, to save it now and why', async () => {
      // No account, and the site never receives the buyer's email address, so the code is how the almanac opens elsewhere.
      expect(CHECKOUT_WORDS.saveCodeTitle).toBe('Save your code now.');
      for (const words of [CHECKOUT_WORDS.saveCodeSelf, CHECKOUT_WORDS.saveCodeGift]) {
        expect(words).toMatch(/^There is no account, and Zodiacs never receives your email address \(Stripe takes it for your receipt\)\./u);
        expect(words).toMatch(/copy it.* or write it down before you leave this page\.$/u);
        expect(words).not.toMatch(/[–—]/u);
      }
      expect(CHECKOUT_WORDS.saveCodeSelf).toContain('how you open your almanac again on another phone or computer');
      expect(CHECKOUT_WORDS.saveCodeGift).toContain('This code is the gift itself');
      expect(CHECKOUT_WORDS.codeSelf('Z27S-0000-0000-0000-0000')).toBe('Your code is Z27S-0000-0000-0000-0000.');
      vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '1');
      try {
        await on.checkoutWordsReady();
      } finally {
        vi.unstubAllEnvs();
      }
      const html = renderHtml(h(on.default, ISLAND_PROPS));
      const panel = html.slice(html.indexOf(`<h2 class="yb-offer__title">${CHECKOUT_WORDS.unlockedTitle}</h2>`));
      const save = panel.indexOf(`<p class="yb-offer__save" data-yearbook-save-code="true"><strong>${CHECKOUT_WORDS.saveCodeTitle}</strong> ${CHECKOUT_WORDS.saveCodeSelf}</p>`);
      expect(save).toBeGreaterThan(0);
      expect(save).toBeLessThan(panel.indexOf('<p class="yb-offer__code-line">'));
      // Copying the code is the panel's first, primary action; opening the almanac follows it.
      expect(panel).toMatch(/<button type="button" class="btn btn--primary" disabled data-yearbook-copy-code="true"><span>Copy the code<\/span><\/button><a class="btn btn--ghost" href="#almanac"/u);
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain("{unlock?.kind === 'gift' ? C.saveCodeGift : C.saveCodeSelf}");
    });
  });

  it('puts a month’s reading confidence beside the sky behind it, not beside its pace, in either build', () => {
    const month = compose(timed, false).months[0];
    for (const island of [off, on]) {
      const html = renderHtml(h(island.MonthSpreadView, { month }));
      const head = html.slice(html.indexOf('<header class="yb-month__head">'), html.indexOf('</header>'));
      expect(head).toContain(`<p class="yb-month__pace">Pace ${month.spread!.score.toFixed(1)} of 10</p>`);
      expect(head).not.toContain('Reading confidence');
      expect(html).toContain(`<summary>The sky behind January <span class="yb-confidence">Reading confidence ${month.spread!.confidence}%</span></summary>`);
      expect(html.indexOf('Reading confidence', html.indexOf('</header>'))).toBeGreaterThan(-1);
    }
  });

  it('holds Print and the calendar file, disabled and saying why, until every open month has its days, in either build', () => {
    const filling = compose(timed, true, { days: new Map([[0, timed.days.get(0)!], [1, 'failed']]) });
    const full = compose(timed, true);
    expect(filling.complete).toBe(false);
    const ignore = () => {};
    for (const island of [off, on]) {
      const waiting = renderHtml(h(island.AlmanacExports, { edition: filling, onCalendar: ignore, onPrint: ignore }));
      for (const button of ['data-yearbook-calendar', 'data-yearbook-print']) {
        const tag = waiting.match(new RegExp(`<button\\b[^>]*\\b${button}\\b[^>]*>`, 'u'))![0];
        expect(tag, button).toMatch(/\bdisabled\b/u);
        expect(tag, button).toContain('aria-describedby="yb-tools-waiting"');
      }
      expect(waiting).toContain(`<p class="sharing-note" aria-hidden="true">${ALMANAC_WORDS.calendarNote(ALMANAC_CALENDAR_FILENAME)}</p>`);
      expect(waiting).toContain(`<p id="yb-tools-waiting" class="sharing-note" data-active>${ALMANAC_WORDS.toolsWaiting(true)}</p>`);
      expect(ALMANAC_WORDS.toolsWaiting(true)).toContain('the print edition are ready once every month’s days are worked out');
      const ready = renderHtml(h(island.AlmanacExports, { edition: full, onCalendar: ignore, onPrint: ignore }));
      expect(ready).not.toMatch(/<button\b[^>]*\bdisabled\b/u);
      expect(ready).not.toContain('aria-describedby');
      expect(ready).toContain(`<p class="sharing-note" data-active>${ALMANAC_WORDS.calendarNote(ALMANAC_CALENDAR_FILENAME)}</p>`);
      expect(ready).toContain(`<p id="yb-tools-waiting" class="sharing-note" aria-hidden="true">${ALMANAC_WORDS.toolsWaiting(true)}</p>`);
      // Printing itself refuses a year still being worked out, whatever reaches it.
      let printed = 0;
      const view = { print: () => { printed += 1; } };
      expect(island.printAlmanac(filling, view)).toBe(false);
      expect(island.printAlmanac(null, view)).toBe(false);
      expect(printed).toBe(0);
      expect(island.printAlmanac(full, view)).toBe(true);
      expect(printed).toBe(1);
    }
    // The island's Print button reaches the browser's print only through that guard.
    const source = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
    expect(source).not.toContain('window.print()');
    expect(source).toContain('onPrint={() => { printAlmanac(edition, window); }}');
  });

  it('says what the edition in hand holds in its print and tools notes, so January never promises the whole year', () => {
    expect(ALMANAC_WORDS.printNote(false)).toBe('The print edition is set for white paper: the cover, then January on a page of its own, then the dates the rest of the year shares.');
    expect(ALMANAC_WORDS.printNote(true)).toBe('The print edition is set for white paper: the cover, then each month on a page of its own.');
    expect(ALMANAC_WORDS.toolsWaiting(false)).toBe('The calendar file and the print edition are ready once January’s days are worked out.');
    for (const text of [ALMANAC_WORDS.printNote(false), ALMANAC_WORDS.toolsWaiting(false)]) expect(text).not.toMatch(/\b(?:each|every) month/u);
    const january = compose(timed, false, { days: new Map() });
    expect(january.complete).toBe(false);
    for (const island of [off, on]) {
      const waiting = renderHtml(h(island.AlmanacExports, { edition: january, onCalendar: () => {}, onPrint: () => {} }));
      expect(waiting).toContain(`<p id="yb-tools-waiting" class="sharing-note" data-active>${ALMANAC_WORDS.toolsWaiting(false)}</p>`);
      expect(waiting).not.toContain(ALMANAC_WORDS.toolsWaiting(true));
    }
    const source = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
    expect(source).toContain('{W.printNote(edition.unlocked)} {W.fileNote}');
    expect(source).toContain('{W.toolsWaiting(edition.unlocked)}');
  });

  it('keeps the checkout’s words out of the island but for one import behind the switch, fetched only in that build', async () => {
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    const code = strip(island);
    // A type import is erased in the build; no other import of the checkout's words, static or re-exported, reaches the island.
    expect(code).not.toMatch(/^import\s+(?!type\b)[^;]*['"][^'"]*copy-checkout['"]/mu);
    expect(code).not.toMatch(/^export\s[^;]*from\s+['"][^'"]*copy-checkout['"]/mu);
    expect(code.match(/copy-checkout/gu)).toHaveLength(2);
    expect(code).toMatch(/async function importCheckoutWords\(\) \{\s*if \(import\.meta\.env\.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1'\) return null;\s*return import\('\.\.\/lib\/yearbook\/copy-checkout'\);\s*\}/u);
    expect(code).toContain('const loadCheckoutWords = createModuleLoader(importCheckoutWords);');
    expect(code).not.toMatch(/\$12|Z27G|In the full almanac/u);
    // Nor do the words any build may show re-export them.
    for (const file of ['src/lib/yearbook/copy.ts', 'src/lib/yearbook/compose.ts', ...INSTRUMENTS]) {
      const text = strip(readFileSync(resolve(file), 'utf8'));
      expect(text, file).not.toMatch(/copy-checkout|CHECKOUT_WORDS|\$12|Z27G|In the full almanac/u);
    }
    // With the switch off, asking for them gives nothing; with it on, the words themselves.
    expect(await off.checkoutWordsReady()).toBeNull();
    const html = renderHtml(h(off.default, ISLAND_PROPS));
    for (const word of stringsIn(CHECKOUT_WORDS)) expect(html, word).not.toContain(word);
  });

  it('draws January on the ribbon with its number, and the other months as the dates everyone shares, with no word held back', () => {
    const sky = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const island of [off, on]) {
      const months = island.ribbonMonths(compose(timed, false));
      expect(months.filter((month) => month.score !== null).map((month) => month.index)).toEqual([0]);
      const html = renderHtml(h(CadenceRibbon, { months, eclipses: sky.eclipses, loops: sky.loops, onPick: () => {} }));
      const values = [...html.matchAll(/<li style="--t:\d+ms">([^<]*)<\/li>/gu)].map((match) => match[1]);
      expect(values).toEqual([timed.score.months[0].score.toFixed(1), ...Array(11).fill('')]);
      expect(html.match(/class="yb-ribbon__pt"/gu)).toHaveLength(1);
      expect(html.match(/class="yb-ribbon__disc"/gu)).toHaveLength(12);
      expect(html.match(/class="yb-ribbon__stub"/gu)).toHaveLength(11);
      expect(html.match(/class="yb-ribbon__tick"/gu)).toHaveLength(sky.eclipses.length + sky.loops.length);
      expect(html).not.toMatch(SELLING);
      for (const teaser of TEASERS) expect(html).not.toContain(teaser);
      const year = renderHtml(h(CadenceRibbon, { months: island.ribbonMonths(compose(timed, true)), eclipses: sky.eclipses, loops: sky.loops, onPick: () => {} }));
      const all = [...year.matchAll(/<li style="--t:\d+ms">([^<]*)<\/li>/gu)].map((match) => match[1]);
      expect(all).toEqual(timed.score.months.map((month) => (month.score >= 9.95 ? '10' : month.score.toFixed(1))));
      expect(year.match(/class="yb-ribbon__pt"/gu)).toHaveLength(12);
      expect(year).not.toContain('yb-ribbon__stub');
    }
  });

  it('puts the cover’s reading confidence in its basis line, never beside the score or the tier', () => {
    const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const edition of [compose(timed, false), compose(timed, true), compose(untimed, false)]) {
      const paces = edition.months.map((month) => (month.open ? month.spread!.score : null));
      const html = renderHtml(h(CoverPlate, { edition, paces, dedication: '', marks }));
      const block = (name: string) => html.match(new RegExp(`<p class="${name}[^"]*"[^>]*>[\\s\\S]*?</p>`, 'u'))![0];
      const basis = block('yb-cover__basis');
      expect(basis).toContain(`Reading confidence ${edition.confidence}%.`);
      // Every mention of reading confidence on the cover is in its basis line.
      expect(html.split('Reading confidence').length).toBe(basis.split('Reading confidence').length);
      for (const verdict of ['yb-cover__score', 'yb-cover__tier', 'yb-cover__summary']) expect(block(verdict), verdict).not.toContain('Reading confidence');
      expect(html.indexOf('yb-cover__basis')).toBeGreaterThan(html.indexOf('yb-cover__summary'));
      expect(basis.includes('Moon,')).toBe(edition.timeKnown);
      expect(html).toContain(edition.unlocked ? ALMANAC_WORDS.fullLabel : ALMANAC_WORDS.januaryLabel);
      expect(html).not.toMatch(DASHES);
    }
  });

  it('sets each open month as a page: its crest as the heading, its strip, and a card and a track for each turning point', () => {
    const month = compose(timed, false).months[0];
    const spread = month.spread!;
    const days = spread.days as { focus: unknown[]; reset: unknown[] };
    for (const island of [off, on]) {
      const html = renderHtml(h(island.MonthSpreadView, { month }));
      expect(html).toContain(`<h2 id="yb-month-${month.key}" class="display yb-crest__name yb-month__title">January 2027</h2>`);
      expect(html).toContain('Capricorn season');
      expect(html.match(/<svg class="yb-strip"/gu)).toHaveLength(1);
      expect(html.match(/class="yb-turn"/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/<svg class="yb-track"/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/class="yb-strip__focus"/gu)?.length ?? 0).toBe(days.focus.length);
      expect(html.match(/yb-day__chip--focus/gu)?.length ?? 0).toBe(days.focus.length);
      expect(html.match(/yb-day__chip--reset/gu)?.length ?? 0).toBe(days.reset.length);
      expect(html).not.toMatch(DASHES);
    }
  });

  it('offers the cover card under the tools in either build: the reader’s plate in its preview, and nothing sold or held back', () => {
    const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const edition of [compose(timed, false), compose(timed, true), compose(untimed, false)]) {
      const paces = MONTH_INDEXES.map((index) => (edition.unlocked || index === 0 ? edition.months[index].spread?.score ?? null : null));
      for (const island of [off, on]) {
        const html = renderHtml(h(island.AlmanacShare, { edition, paces, marks, origin: 'https://zodiacs.org' }));
        expect(html).toMatch(/^<div class="yb-share" data-yearbook-share="true"><section class="story-share tile" aria-label="Share your 2027 cover">/u);
        expect(html).toContain(`<h3 class="story-share__title">${ALMANAC_WORDS.shareTitle}</h3>`);
        expect(html).toContain(`<p class="story-share__lede">${ALMANAC_WORDS.shareLede}</p>`);
        // The preview box holds the reader's own plate, the same marks the cover draws, until the card is made.
        const preview = html.slice(html.indexOf('story-share__preview'), html.indexOf('story-share__body'));
        expect(preview).toContain('yb-emblem yb-emblem--plate yb-share__emblem');
        expect(preview.match(/class="yb-emblem__month"/gu)).toHaveLength(12);
        expect(preview.match(/data-shown/gu)).toHaveLength(edition.unlocked ? 12 : 1);
        expect(preview).not.toContain('<img');
        expect(html.match(/<button/gu)).toHaveLength(3);
        expect(html).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(html).not.toContain(teaser);
        expect(html).not.toMatch(DASHES);
        // The plate's coordinates are decimals, so the birthplace's coordinates are looked for in the link below instead.
        for (const word of FORBIDDEN.filter((entry) => !/^-?\d+\.\d+$/u.test(entry))) expect(html, word).not.toContain(word);
      }
      // The link and the words shared with it: the signs, the score, the paces the edition holds and the reading's confidence, nothing else.
      const card = (off.AlmanacShare({ edition, paces, marks, origin: 'https://zodiacs.org' }) as { props: { children: { props: StoryCardShareProps } } }).props.children.props;
      const cover = yearbookCover({ signs: edition.signs, score: edition.score, confidence: edition.confidence, paces })!;
      expect(cover.confidence).toBe(edition.confidence);
      expect(card.pageUrl).toBe(yearbookCoverShareUrl('https://zodiacs.org', cover));
      expect(card.pageUrl).toMatch(edition.unlocked ? /\?s=[a-z]+(?:&m=[a-z]+)?(?:&r=[a-z]+)?&v=\d{1,2}\.\d&p=\d{1,2}(?:,\d{1,2}){11}&c=(?:55|70)$/u : /\?s=[a-z]+(?:&m=[a-z]+)?(?:&r=[a-z]+)?&v=\d{1,2}\.\d&p=\d{1,2}&c=(?:55|70)$/u);
      expect(card.pageUrl).toContain(`s=${edition.signs.sun}`);
      expect(card.pageUrl.includes('&m=')).toBe(edition.timeKnown);
      // A birth time and place read at 70, a birth date alone at 55, as the cover's basis prints it.
      expect(card.pageUrl.endsWith(`&c=${edition.timeKnown ? 70 : 55}`)).toBe(true);
      expect(card.shareText).toBe(yearbookCoverShareText(cover));
      expect(card.shareText).not.toContain('Reading confidence');
      expect(card.cardKey).toBe(yearbookCoverQuery(yearbookCoverShare(cover)!));
      expect(card.cardKey.endsWith(`&c=${edition.confidence}`)).toBe(true);
      expect(typeof card.prepare).toBe('function');
      for (const word of FORBIDDEN) expect(`${card.pageUrl} ${card.shareText}`, word).not.toContain(word);
    }
    // A chart that does not settle its Sun sign still gets the card; its link is the almanac's own page, and its card is kept by its score, paces and confidence.
    const unsettled = { ...compose(untimed, false), signs: { sun: null, moon: null, rising: null } };
    const unsettledPaces = [unsettled.months[0].spread!.score, ...Array(11).fill(null)];
    const card = (off.AlmanacShare({ edition: unsettled, paces: unsettledPaces, marks, origin: 'https://zodiacs.org' }) as { props: { children: { props: StoryCardShareProps } } }).props.children.props;
    expect(card.pageUrl).toBe(PAGE_URL);
    const cover = yearbookCover({ signs: unsettled.signs, score: unsettled.score, confidence: unsettled.confidence, paces: unsettledPaces })!;
    expect(unsettled.confidence).toBe(55);
    expect(card.cardKey).toBe(`${cover.score.toFixed(1)}|${cover.paces.join(',')}|55`);
  });

  it('places the cover card right after the tools, loads its drawing only on request and leaves it out of print', () => {
    const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
    const share = island.indexOf('<AlmanacShare edition={edition} paces={paces} marks={sky} origin={location.origin} />');
    expect(share).toBeGreaterThan(island.indexOf('data-yearbook-tools'));
    expect(share).toBeLessThan(island.indexOf('{shownMonths.map((month) => <MonthSpreadView'));
    expect(island).not.toMatch(/^import[^;]*cover-card/mu);
    expect(island).toContain("const loadCoverCard = createModuleLoader(() => import('../lib/yearbook/cover-card'));");
    expect(island).toContain('prepare={async () => (await loadCoverCard()).prepareYearbookCoverCard(cover, marks)}');
    const css = strip(readFileSync(resolve('src/styles/yearbook.css'), 'utf8'));
    const print = css.slice(css.indexOf('@media print {'));
    expect(print).toContain('.yb-tools, .yb-share, .yb-filling { display: none !important; }');
  });
});

describe('the return from Stripe', () => {
  const SESSION = 'cs_test_a1B2c3D4e5F6g7H8';
  const CODE = 'Z27S-ABCD-EFGH-JKMN-PQRS';
  const TOKEN = `${Buffer.from(JSON.stringify({ e: 2027, k: 'self', d: '2026-12-08' })).toString('base64url')}.${'A'.repeat(43)}`;
  const PAID = { unlocked: true, kind: 'self', edition: 2027, token: TOKEN, giftCode: CODE };
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');

  /** The page's address bar as the client reads and tidies it; each change is recorded. */
  function addressBar(search: string) {
    const calls: unknown[][] = [];
    const location = { pathname: ALMANAC_PATH, search, hash: '#unlock' };
    const history = {
      state: { kept: true },
      replaceState(state: unknown, unused: string, url?: string | URL | null) {
        calls.push([state, unused, url]);
        location.search = new URL(String(url), 'https://zodiacs.org').search;
      },
    };
    return { location, history, calls };
  }

  /** Answers the verify requests in turn, recording what each one sent. */
  function answering(...replies: (() => Promise<Response>)[]) {
    const sent: unknown[] = [];
    vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
      sent.push([path, JSON.parse(String(init.body))]);
      return replies.shift()!();
    });
    return sent;
  }
  const reply = (status: number, body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status }));
  afterEach(() => { vi.unstubAllGlobals(); });

  it('keeps the session id in the address while the payment cannot be confirmed, and lets it go once it is', async () => {
    const sent = answering(() => Promise.reject(new TypeError('offline')), reply(503, { error: 'unavailable' }), reply(429, {}), reply(200, PAID));
    const page = addressBar(`?session_id=${SESSION}`);
    // Offline, the server or Stripe down, or too many requests: asking again can help, so the id stays for Try again or a reload.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(await confirmReturnedSession(SESSION, page)).toEqual({ unavailable: true });
      expect(page.calls).toEqual([]);
      expect(page.location.search).toBe(`?session_id=${SESSION}`);
    }
    expect(await confirmReturnedSession(SESSION, page)).toEqual({ unlock: { edition: 2027, kind: 'self', token: TOKEN, code: CODE } });
    expect(page.calls).toEqual([[{ kept: true }, '', `${ALMANAC_PATH}#unlock`]]);
    // Each try sent the same id, and nothing else.
    expect(sent).toEqual(Array(4).fill(['/api/yearbook/verify', { sessionId: SESSION }]));
  });

  it('lets the id go after a refusal that asking again cannot change, keeping the rest of the address', async () => {
    for (const status of [400, 402, 403]) {
      answering(reply(status, { error: 'refused' }));
      const page = addressBar(`?ref=card&session_id=${SESSION}`);
      expect(await confirmReturnedSession(SESSION, page), String(status)).toEqual({ refused: true });
      expect(page.calls, String(status)).toEqual([[{ kept: true }, '', `${ALMANAC_PATH}?ref=card#unlock`]]);
    }
    // An answer the device cannot read is not final: the id stays.
    answering(reply(200, { unlocked: true, kind: 'self', edition: 2027 }));
    const page = addressBar(`?session_id=${SESSION}`);
    expect(await confirmReturnedSession(SESSION, page)).toEqual({ unavailable: true });
    expect(page.calls).toEqual([]);
  });

  it('is wired so the island keeps an unconfirmed session for Try again and says what to do after a refusal', () => {
    const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
    const mount = island.slice(island.indexOf('setMounted(true);'), island.indexOf('void confirmSession(sessionId);'));
    expect(mount).toContain("const sessionId = new URLSearchParams(location.search).get('session_id');");
    // The island never edits the address itself: the gift fragment leaves through takeGiftHash, the session through the client.
    expect(island).not.toContain('replaceState(');
    expect(island).not.toContain("delete('session_id')");
    expect(island).toContain('client.confirmReturnedSession(sessionId, { location, history })');
    expect(island).toContain("setRetrySession('unavailable' in outcome ? sessionId : null);");
    expect(island).toContain("else setOfferStatus('refused' in outcome ? C.verifyRefused : C.verifyError);");
    expect(island).toContain('{retrySession && <button type="button" class="btn btn--ghost yb-offer__retry" disabled={offerBusy !== null} onClick={() => { void confirmSession(retrySession); }} data-yearbook-verify-retry><span>{C.verifyRetry}</span></button>}');
    // The refusal points to the same address and details as the terms' paragraph on payments that go wrong.
    const terms = readFileSync(resolve('src/pages/terms/index.astro'), 'utf8').replace(/\{' '\}/gu, ' ').replace(/<[^>]+>/gu, '').replace(/\s+/gu, ' ');
    expect(terms).toContain('email admin@zodiacs.org with the day you paid and the email address you gave at checkout');
    expect(CHECKOUT_WORDS.verifyRefused).toContain('If you paid, email admin@zodiacs.org with the day you paid and the email address you gave at checkout.');
  });
});

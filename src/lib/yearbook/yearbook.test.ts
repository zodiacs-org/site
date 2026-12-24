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
import { GOOD_DAY_VERDICTS, UNDER_13_SENTENCE } from '../good-days/find';
import type { BirthDetails } from '../good-days/personal';
import { generalSky, type IngressWindowRecord } from '../year-sky/general';
import { scanYearSky, type YearSkyNatal } from '../year-sky/scan';
import { personalYear, type PersonalYear } from '../year-sky/moments';
import type { YearScore } from '../year-score/core';
import { almanacMonthDays, almanacYearScore, FOCUS_DAY_COUNT } from './compute';
import { composeAlmanac, FOCUS_DAY_CAUTION, RESET_DAY_COUNT, sharedByMonth, type AlmanacEdition, type MonthDays } from './compose';
import { almanacCalendar, almanacCalendarEvents, almanacCalendarFilename } from './calendar';
import { almanacMinor, almanacRefusal, minorGuard } from './guards';
import { ALMANAC_WORDS, characterSentence, dayList, daysSentence, leadSentence, monthCharacter, reflection } from './copy';
import { CHECKOUT_WORDS } from './copy-checkout';
import { eclipseMarks, retrogradeLoops } from './sky-marks';
import CoverPlate from '../../components/yearbook/CoverPlate';
import CadenceRibbon from '../../components/yearbook/CadenceRibbon';
import RhythmStrip, { stripLabels, stripLanes } from '../../components/yearbook/RhythmStrip';
import { CODE_WORDS } from './copy-codes';
import { PROFILE_ACCESS_EVENT, RETURN_CHART_KEY, openReturnChart, peekReturnChart, rememberReturnChart, savedChartRecord, tabStorage, takeReturnChart } from './keep-chart';
import { deviceStorage, readUnlock, unlockForDevice, UNLOCK_KEY, writeUnlock } from './unlock';
import { PROFILE_ACCESS_HEAD_SCRIPT } from '../account-v2/profile-access-page';
import { ACCOUNT_V2_PROFILE_ACCESS_KEY } from '../account-v2/profile-access';
import { profileAccessAllowed, type AccountV2ProfileAccessReader } from '../account-v2/profile-access-reader';
import { loadProfile } from '../profile/read-store';
import { EMPTY_PROFILE, PROFILE_KEY } from '../profile/schema';
import { scoreTier } from '../year-score/tier';
import { ALMANAC_CALENDAR_FILENAME, ALMANAC_PATH, ALMANAC_PREVIEW_CALENDAR_FILENAME, MONTH_INDEXES, monthKey, monthWindow } from './edition';
import { almanacPage, almanacYearScoreSection } from './page';
import { ALMANAC_LINK } from './link';
import { yearbookCover, yearbookCoverQuery, yearbookCoverShare, yearbookCoverShareText, yearbookCoverShareUrl } from './share';
import type { StoryCardShareProps } from '../../components/StoryCardShare';
import { confirmReturnedSession, redeemCode } from './checkout-client';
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
  UNLOCK_CODE,
  codeEmailHref,
  giftCardUrl,
  giftCodeFromHash,
  giftLine,
  isGiftHash,
  printGiftCard,
  reopenUrl,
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
  'src/components/yearbook/PaceMeter.tsx',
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
    ALMANAC_WORDS.coverBasis(70, true), ALMANAC_WORDS.coverBasis(55, false),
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
    CHECKOUT_WORDS.bridgeTitle('February'), CHECKOUT_WORDS.bridgeNext('February'),
    CHECKOUT_WORDS.giftLinkManual(`${PAGE_URL}#gift=Z27G-0000-0000-0000-0000`),
    CHECKOUT_WORDS.emailBody('Z27S-0000-0000-0000-0000', `${PAGE_URL}#gift=Z27S-0000-0000-0000-0000`),
    CHECKOUT_WORDS.giftTo('Sam'), CHECKOUT_WORDS.giftFrom('Alex'), CHECKOUT_WORDS.giftQrLabel(true), CHECKOUT_WORDS.giftQrLabel(false),
  ];
}

const copyStrings = () => [...almanacStrings(), ...checkoutStrings()];

describe('the 2027 almanac, composed', () => {
  it('opens January alone in the preview, with the other months as chapters of the shared sky and every month’s pace', () => {
    const edition = compose(timed, false);
    expect(edition.unlocked).toBe(false);
    // All twelve paces in either edition: the Year Ahead Score works them out on the device, and /year-score/ shows them free.
    expect(edition.pace.map((month) => month.index)).toEqual(MONTH_INDEXES);
    expect(edition.pace.map((month) => month.score)).toEqual(timed.score.months.map((month) => month.score));
    expect(edition.pace.map((month) => month.character)).toEqual(timed.score.months.map((month) => monthCharacter(month.score)));
    expect(edition.pace.map((month) => month.quiet)).toEqual(timed.score.months.map((month) => month.lead === null));
    expect(compose(timed, true).pace).toEqual(edition.pace);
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

  it('labels no focus day "A good day for it": a focus day names only a caution, on the page, in the calendar and in the example', () => {
    // The composer copies the finder's word for a day with cautions rather than load the finder.
    expect(FOCUS_DAY_CAUTION).toBe(GOOD_DAY_VERDICTS.mixed);
    const full = compose(timed, true);
    const focus = full.months.flatMap((month) => (typeof month.spread!.days === 'object' ? month.spread!.days.focus : []));
    expect(focus.length).toBeGreaterThan(12);
    for (const day of focus) expect([null, GOOD_DAY_VERDICTS.mixed], day.date).toContain(day.verdict);
    const ics = almanacCalendar(full, { generatedAt: '2026-12-07T00:00:00Z', pageUrl: PAGE_URL })!;
    for (const text of [editionText(full).join('\n'), editionText(compose(untimed, false)).join('\n'), ics]) {
      expect(text).not.toContain(GOOD_DAY_VERDICTS.good);
      expect(text).not.toContain(GOOD_DAY_VERDICTS.strong);
    }
    const specimen = JSON.parse(readFileSync(resolve('src/data/yearbook-specimen.json'), 'utf8')) as { focus: { verdict: string | null }[] };
    expect(specimen.focus.length).toBeGreaterThan(0);
    for (const day of specimen.focus) expect([null, GOOD_DAY_VERDICTS.mixed]).toContain(day.verdict);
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
    // The page is one template in every language (AlmanacPage.astro); each language's page only names its locale, and the English one its share card.
    const page = readFileSync(resolve('src/components/yearbook/AlmanacPage.astro'), 'utf8');
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    const offerViews = readFileSync(resolve('src/islands/Yearbook2027Checkout.tsx'), 'utf8');
    const keepChart = readFileSync(resolve('src/lib/yearbook/keep-chart.ts'), 'utf8');
    const emblem = readFileSync(resolve('src/components/yearbook/AlmanacEmblem.tsx'), 'utf8');
    const css = readFileSync(resolve('src/styles/yearbook.css'), 'utf8');
    for (const source of [page, island, offerViews, keepChart, emblem, css, ...INSTRUMENTS.map((file) => readFileSync(resolve(file), 'utf8'))]) expect(strip(source)).not.toMatch(DASHES);
    expect(page.match(/<h1\b/gu)).toHaveLength(1);
    expect(page).toContain('<Base privateSurface clientUi stableTypography');
    expect(page).toContain('class="section--tight container yb-page" style="padding-block: 0"');
    // One :has(), the site's own rule that keeps the floating Guide button off narrow screens (src/styles/calculator.css); no
    // entrance marks, motion only on opacity and transform, and still for reduced motion and print.
    expect(css.match(/:has\(/gu)).toHaveLength(1);
    expect(css).toMatch(/@media \(max-width: 900px\) \{\s*body:has\(\.yb-page\) \.zguide-launcher \{ display: none; \}\s*\}/u);
    for (const source of [page, island, offerViews, emblem, ...INSTRUMENTS.map((file) => readFileSync(resolve(file), 'utf8'))]) expect(source).not.toMatch(/data-enter/u);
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
    expect(island).toContain("client: () => import('../lib/yearbook/checkout-client')");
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

  it('sets every number on a month’s strip and tracks at a fixed, readable size, draws nothing behind a month’s name and leaves no empty box over the ribbon', () => {
    const rule = (selector: string) => {
      const match = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')} \\{([^}]*)\\}`, 'u').exec(css);
      expect(match, selector).not.toBeNull();
      return match![1];
    };
    const px = (block: string) => Number(/font:\s*\d+\s+(\d+(?:\.\d+)?)px/u.exec(block)?.[1] ?? NaN);
    // HTML text in CSS pixels, so a 390px phone shows it at its size: 11px day numbers, focus and reset numbers and track ends.
    expect(px(rule('.yb-strip__day'))).toBeGreaterThanOrEqual(11);
    expect(px(rule('.yb-strip__focus, .yb-strip__reset'))).toBeGreaterThanOrEqual(11);
    expect(px(rule('.yb-track__end'))).toBeGreaterThanOrEqual(11);
    expect(rule('.yb-strip__field')).toContain('height: 60px;');
    // A mark in the second lane drops below the axis on a narrow strip, which makes room for it.
    expect(css).toMatch(/@container yb-strip \(max-width: 559\.98px\) \{\s*\.yb-strip\[data-lanes="2"\] \.yb-strip__field \{ height: 86px; \}/u);
    expect(css).not.toMatch(/aspect-ratio: 620|aspect-ratio: 420 \/ 14|font-size: 7(?:\.5)?px|font-size: 8\.5px/u);
    // The crest: a ringed disc and a hairline beside the name, never a filled shape behind it.
    expect(css).not.toMatch(/yb-crest__halo|yb-crest__glow|yb-crest__ring/u);
    expect(rule('.yb-crest__line')).toContain('height: 1px;');
    // The ribbon's readout is two fixed lines, not a 96px band waiting for a hover.
    expect(css).not.toMatch(/yb-ribbon__band|yb-ribbon__lens/u);
    expect(rule('.yb-ribbon__readout')).toContain('height: 46px;');
    // The bars wear ink, never a season's hue, so an even month never takes the key's focus colour.
    expect(rule('.yb-ribbon__bar--focus')).toContain('stroke: var(--ink-0);');
    expect(rule('.yb-ribbon__bar--even')).toContain('stroke: var(--hair-3);');
    expect(rule('.yb-ribbon__bar--reset')).toContain('stroke-dasharray');
    expect(css).not.toMatch(/yb-ribbon__bar[^{]*\{[^}]*--sign-/u);
  });

  it('wears the site’s void on screen and reserves the entire preview and clipboard fallback before drawing', () => {
    const screen = blockAfter(css, '@media screen {');
    expect(css).toMatch(/\.yb-cover \{[^}]*background: var\(--void-1\);/u);
    expect(screen).toContain('color: var(--ink-0); }');
    expect(screen).not.toContain('--cover-hue');
    // Every screen colour is a token, a sign hue, or the hairlines', inks' and void's own rgb at an alpha (DESIGN.md, "Visual
    // System"). The story image's thumbnail alone wears that image's own sky.
    const page = strip(readFileSync(resolve('src/styles/yearbook.css'), 'utf8'));
    const thumbnail = /\.yb-share \.story-share__preview \{[^}]*\}/u.exec(page)![0];
    for (const sheet of [css, page.replace(thumbnail, '')]) {
      const onScreen = sheet.replace(blockAfter(sheet, '@media print {'), '').replace(/mask-image:[^;]+;/gu, '');
      expect(onScreen).not.toMatch(/#[0-9a-f]{3,8}\b(?=[^{}]*[;}])/iu);
      for (const [, rgb] of onScreen.matchAll(/rgba?\(\s*(\d+,\s*\d+,\s*\d+)/gu)) expect(['198, 204, 218', '238, 241, 247', '6, 7, 9']).toContain(rgb);
      // No glow and no drop shadow: a shadow only draws a hairline ring, with no blur.
      for (const [, value] of onScreen.matchAll(/box-shadow:\s*([^;]+);/gu)) {
        for (const layer of value.split(/,(?![^(]*\))/u)) expect(layer.trim()).toMatch(/^(?:none|(?:inset )?0 0 0 \d+px var\(--(?:void|hair)-\d\))$/u);
      }
    }
    expect(screen).toContain('.yb-cover__sign img { display: block; width: 40px; height: 40px; }');
    const print = blockAfter(css, '@media print {');
    expect(print).toContain('.yb-cover__sign { display: none; }');
    expect(print).not.toContain('gradient(');
    const share = blockAfter(readFileSync(resolve('src/styles/yearbook.css'), 'utf8'), '@media screen {');
    expect(share).toContain('width: min(100%, 270px); height: auto; aspect-ratio: 9 / 16');
    expect(share).toContain('top: 41.1458%');
    expect(share).toMatch(/\.story-share__status \{[^}]*height: 8em; overflow: auto;/u);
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

  it('reads a #gift= code, in any case: a gift’s or a buyer’s own reopen link, and nothing that is not exactly one code', () => {
    const own = 'Z27S-ABCD-EFGH-JKMN-PQRS';
    expect(isGiftHash('#gift=x')).toBe(true);
    expect(isGiftHash('#GIFT=x')).toBe(true);
    expect(isGiftHash('#gifts')).toBe(false);
    expect(isGiftHash('#redeem')).toBe(false);
    expect(giftCodeFromHash(`#gift=${CODE}`)).toBe(CODE);
    expect(giftCodeFromHash(`#gift=${CODE.toLowerCase()}`)).toBe(CODE);
    expect(giftCodeFromHash(`#gift=${encodeURIComponent(` ${CODE} `)}`)).toBe(CODE);
    // The reopen link a buyer emails themselves carries their own code the same way.
    expect(giftCodeFromHash(`#gift=${own}`)).toBe(own);
    for (const hash of ['', '#unlock', '#redeem', '#gift=', `#gift=${SAMPLE_GIFT_CODE}`, '#gift=Z27X-ABCD-EFGH-JKMN-PQRS', `#gift=${CODE}&born=1998-03-20`, '#gift=%E0%A4%A', '#gift=1998-03-20']) {
      expect(giftCodeFromHash(hash), hash).toBeNull();
    }
    // The sample card's code can never pass for a real one.
    expect(GIFT_CODE.test(SAMPLE_GIFT_CODE)).toBe(false);
    expect(UNLOCK_CODE.test(SAMPLE_GIFT_CODE)).toBe(false);
    expect(giftCardUrl(SAMPLE_GIFT_CODE)).toBe(GIFT_REDEEM_URL);
    expect(giftCardUrl(CODE)).toBe(`${PAGE_URL}#gift=${CODE}`);
    // A gift card's QR code holds only a gift's code; a reopen link holds either kind, and anything else is the plain page.
    expect(giftCardUrl(own)).toBe(GIFT_REDEEM_URL);
    expect(reopenUrl(own)).toBe(`${PAGE_URL}#gift=${own}`);
    expect(reopenUrl(CODE)).toBe(`${PAGE_URL}#gift=${CODE}`);
    for (const value of [SAMPLE_GIFT_CODE, '', null, '1998-03-20']) expect(reopenUrl(value)).toBe(PAGE_URL);
  });

  it('writes the email to yourself with the code and its reopen link alone: no address, name, price or birth detail', () => {
    for (const code of [CODE, 'Z27S-ABCD-EFGH-JKMN-PQRS']) {
      const href = codeEmailHref(code, { subject: CHECKOUT_WORDS.emailSubject, body: CHECKOUT_WORDS.emailBody });
      expect(href.startsWith('mailto:?subject=')).toBe(true);
      const params = new URLSearchParams(href.slice('mailto:?'.length));
      expect([...params.keys()]).toEqual(['subject', 'body']);
      expect(params.get('subject')).toBe('My 2027 almanac code');
      const body = params.get('body')!;
      expect(body).toBe(`My 2027 almanac code: ${code}\n\nReopen the almanac on any device: ${PAGE_URL}#gift=${code}`);
      // The only code and the only link it holds are these; nothing else could identify the reader.
      expect(body.match(/Z27[SG](?:-[0-9A-Z]{4}){4}/gu)).toEqual([code, code]);
      expect([...body.matchAll(/https?:\/\/\S+/gu)].map((match) => match[0])).toEqual([`${PAGE_URL}#gift=${code}`]);
      for (const word of FORBIDDEN) expect(body, word).not.toContain(word);
      expect(body).not.toMatch(/\$|@|\bpaid\b|\bprice\b/u);
    }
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
    const island = strip(read('src/islands/Yearbook2027.tsx'));
    const offerViews = strip(read('src/islands/Yearbook2027Checkout.tsx'));
    // The fragment is taken before anything else reads the address, in every build; the code is opened only where codes work.
    const mount = island.slice(island.indexOf('setMounted(true);'), island.indexOf('return () => { live = false; };'));
    const take = mount.indexOf('const scanned = takeGiftHash(location, history);');
    const gate = mount.indexOf('if (!CODES_ENABLED) return;');
    expect(take).toBeGreaterThan(-1);
    expect(take).toBeLessThan(gate);
    // When codes work, nobody has to press Open with code: the page asks for the code itself and holds back the offer meanwhile.
    expect(mount.indexOf("if (scanned && !kept && !sessionId) setArriving('checking');")).toBeGreaterThan(gate);
    expect(mount.indexOf('if (scanned && !kept) { void openArrivingCode(scanned); return; }')).toBeGreaterThan(gate);
    expect(mount).not.toContain('setCode(scanned)');
    expect(island).toContain("window.addEventListener('hashchange', onHashChange);");
    expect(island).toContain("window.removeEventListener('hashchange', onHashChange);");
    expect(island).toContain('if (CODES_ENABLED && scanned && !unlock && !offerBusy && !retrySession) void openArrivingCode(scanned);');
    const arriving = island.slice(island.indexOf('async function openArrivingCode('), island.indexOf('async function buy('));
    expect(arriving).toContain('client.redeemCode(arrived)');
    expect(arriving).toContain("keep(outcome.unlock, 'code');");
    expect(arriving).toContain('greetCode();');
    // A scanned code that opens nothing fills the code box, open, so it can be checked by eye.
    expect(arriving).toMatch(/else if \('refused' in outcome\) \{\s*setArriving\(null\);\s*setCode\(arrived\);\s*setCodeOpen\(true\);\s*setCodeStatus\(C\.codeInvalid\);/u);
    // The QR code encodes the card's address alone: a gift code bought on this device, else the sample's #redeem.
    expect(island).toContain('const giftCode = selectedGift && gifts.includes(selectedGift) ? selectedGift : gifts[0] ?? null;');
    expect(island).toContain('const giftUrl = giftCardUrl(giftCode);');
    expect(island.match(/encodeQr\(/gu)).toHaveLength(1);
    expect(island).toContain("qr.encodeQr(giftUrl, { level: 'M' })");
    expect(island).toContain("const loadQr = createModuleLoader(() => import('../lib/yearbook/qr'));");
    // The giver's lines are printed and kept nowhere else.
    for (const source of [island, offerViews]) expect(source).not.toMatch(/(?:localStorage|sessionStorage|fetch\(|replaceState\(|writeUnlock\(|rememberReturnChart\()[^\n]*gift(?:To|From|Note)/u);
    expect(island).toContain('printGiftCard(document.documentElement, window)');
    expect(offerViews).toContain('{code ?? SAMPLE_GIFT_CODE}');
    // A past purchase can still be redeemed and its card printed during a sales pause.
    expect(island).toContain('{CODES_ENABLED && <section class="yb-unlock"');
    expect(island).toContain('const giftSection = CODES_ENABLED && C && V ? <V.GiftCard');
    expect(island).toContain('const offer = canOffer && V && edition && !edition.unlocked');
    expect(offerViews).toContain('<form id="redeem" class="yb-unlock__code"');
    expect(`${island}${offerViews}`.match(/id="redeem"/gu)).toHaveLength(1);
    expect(island).not.toContain('yb-offer__notice');
    for (const file of ['src/lib/yearbook/gift-card.ts', 'src/lib/yearbook/qr.ts']) expect(strip(read(file)), file).not.toMatch(DASHES);
  });

  it('prints on its own, never with the almanac, and wears dark ink on white paper only in print', () => {
    const css = read('src/styles/yearbook.css');
    const start = css.indexOf('@media print {');
    const print = css.slice(start);
    const screen = strip(css.slice(0, start));
    expect(print).toContain(':root:not([data-yb-print="gift-card"]) .yb-gift { display: none !important; }');
    // The real card under the chooser, or the sample in the offer after January: everything around either is left out.
    for (const level of ['body > :not(main)', 'main > :not(.yb-page)', '.yb-page > :not(.yb-anchor)', '.yb > :not(.yb-unlock):not(.yb-book)', '.yb-unlock > :not(.yb-gift)', '.yb-book > :not(.yb-offer)', '.yb-offer > :not(.yb-gift)', '.yb-gift > :not(.yb-gift__card)']) {
      expect(print).toContain(`:root[data-yb-print="gift-card"] ${level}`);
    }
    // The almanac's own print rules stand aside while the card prints, and only then; the offer and the shortcuts never print with it.
    expect(print).toContain(':root[data-yearbook-print]:not([data-yb-print]) .yb > :not(.yb-book)');
    expect(print).toContain(':root:not([data-yb-print="gift-card"]) .yb-offer { display: none !important; }');
    expect(print).toContain('.yb-jump { display: none !important; }');
    expect(print).toMatch(/\.yb-gift__card \{[^}]*break-inside: avoid;/u);
    // Dark only on screen: white paper and black ink appear in the print rules alone.
    expect(screen).not.toMatch(/#fff\b|#ffffff\b|#000\b|#111\b|\bwhite\b/iu);
    expect(screen).toContain('.yb-gift__qr-paper { fill: var(--ink-0); }');
    expect(css.match(/:has\(/gu)).toHaveLength(1);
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
async function islandBuiltWith(value: string, codes = ''): Promise<IslandModule> {
  vi.stubEnv('PUBLIC_YEARBOOK_CODES_ENABLED', codes);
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
    page.cta.label, page.cta.href,
    ...page.chapterTags.filter((tag): tag is string => tag !== null),
    ...page.faq.flatMap(({ q, a }) => [q, a]),
    JSON.stringify(page.jsonLd),
  ];
}

describe('the checkout switch', () => {
  const strip = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gmu, '');
  let views: typeof import('../../islands/Yearbook2027Checkout');
  let off: IslandModule;
  let on: IslandModule;
  const islandOff = () => off;

  beforeAll(async () => {
    off = await islandBuiltWith('');
    on = await islandBuiltWith('1');
    vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '1');
    try {
      views = await import('../../islands/Yearbook2027Checkout');
    } finally {
      vi.unstubAllEnvs();
    }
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
      // One button, down to the chooser, which the island opens on the same click.
      expect(page.cta).toEqual({ href: '#almanac', label: 'Open your free January 2027' });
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
      for (const absent of ['data-yearbook-offer', 'data-yearbook-unlock', 'yb-unlock', 'id="unlock"', 'id="redeem"', 'data-yearbook-checkout', 'data-yearbook-gift', 'yb-offer']) expect(html).not.toContain(absent);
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
      const page = readFileSync(resolve('src/components/yearbook/AlmanacPage.astro'), 'utf8');
      expect(page).toContain("const page = almanacPage(import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1', locale);");
      for (const use of ['description={page.description}', 'jsonLd={page.jsonLd}', '{page.heroLede}', 'href={page.cta.href} data-yearbook-start', '{page.cta.label}', '{page.chaptersLede}', 'page.chapterTags[index]', '<Faq items={page.faq} heading={W.faqTitle} />']) {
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
      expect(html).not.toContain('data-yearbook-recovery');
      expect(html).not.toContain(CHECKOUT_WORDS.recoveryNote);
    });
  });

  describe('codes enabled with checkout paused', () => {
    it('loads code entry and recovery without a price or a way to start a payment', async () => {
      const paused = await islandBuiltWith('0', '1');
      const words = await paused.offerWordsReady();
      const panels = (await paused.offerViewsReady())!;
      vi.resetModules();
      expect(stringsIn(words)).toEqual(stringsIn(CODE_WORDS));
      expect(stringsIn(words).join(' ')).not.toMatch(/\$\s?12|give it as a gift|give the 2027 almanac|unlock for myself/iu);
      const html = renderHtml(h(paused.default, ISLAND_PROPS));
      expect(html).toContain('data-yearbook-code-toggle');
      expect(html).not.toMatch(/data-yearbook-checkout|data-yearbook-offer|data-giving|\$12/u);
      const code = 'Z27G-ABCD-EFGH-JKMN-PQRS';
      const opened = renderHtml(h(panels.UnlockPanel, {
        C: CODE_WORDS, unlock: { edition: 2027, kind: 'gift', code, token: 'x', redeemed: true }, arrival: 'code', expanded: true,
        onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      expect(opened).toContain(CODE_WORDS.giftOpenTitle);
      expect(opened).toContain(CODE_WORDS.copyCode);
      expect(opened).not.toMatch(/data-yearbook-checkout|data-yearbook-send-gift|\$12/u);
      const client = await import('./checkout-client');
      const send = vi.fn();
      vi.stubGlobal('fetch', send);
      try {
        await expect(client.startPayment('gift')).rejects.toThrow();
        await expect(client.startPayment('self')).rejects.toThrow();
        expect(send).not.toHaveBeenCalled();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('on (PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1)', () => {
    it('offers the full year at $12 in its questions and structured data, never in the hero, which a scanned gift lands on', () => {
      const page = almanacPage(true);
      expect(page.description).toBe(CHECKOUT_WORDS.pageDescription);
      expect(page.cta).toEqual({ href: '#almanac', label: 'Open your free January 2027' });
      expect(`${page.heroLede} ${page.cta.label}`).not.toMatch(/\$|12\.00|checkout/iu);
      expect(page.chapterTags).toEqual([CHECKOUT_WORDS.chapterFree, ...Array(11).fill(CHECKOUT_WORDS.chapterLocked)]);
      expect(page.faq.map(({ q }) => q)).toEqual(['What is in the free January?', 'What does the full almanac add?', 'How does the gift work?', 'Is this a forecast of events?', CONTACT_CONFIDENCE_FAQ.q]);
      expect(page.faq[1].a).toContain('It is $12 once, with no subscription and no account.');
      expect(page.faq[2].a).toContain('Choose Give the 2027 Almanac to get a code for someone 13 or older');
      const [application] = page.jsonLd as [{ offers: { name: string; price: string; priceCurrency: string }[] }];
      expect(application.offers.map(({ name, price, priceCurrency }) => [name, price, priceCurrency])).toEqual([['January 2027', '0', 'USD'], ['The full 2027 almanac', '12.00', 'USD']]);
      expect(almanacYearScoreSection(true).text).toMatch(/January is free\.$/u);
    });

    it('offers a direct gift before birth details while the personal offer waits for January', async () => {
      // Wait for the address and any stored unlock before showing a price.
      const frame = renderHtml(h(on.default, ISLAND_PROPS));
      expect(frame).toContain('<section class="yb-unlock" data-giving data-yearbook-unlock="true"><p class="yb-unlock__status" role="status"></p></section>');
      expect(frame).not.toContain(CHECKOUT_WORDS.offerPrice);
      vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '1');
      try {
        // The build's own module instances: its words and views, with the functions of those instances.
        expect(stringsIn(await on.offerWordsReady())).toEqual(stringsIn(CHECKOUT_WORDS));
        expect(Object.keys((await on.offerViewsReady())!).sort()).toEqual(['AlmanacOffer', 'CodeBox', 'DirectGift', 'GiftCard', 'UnlockPanel', 'nextMonthBridge']);
      } finally {
        vi.unstubAllEnvs();
      }
      const html = renderHtml(h(on.default, ISLAND_PROPS));
      expect(html).toContain('<section class="yb-unlock" data-giving aria-label="Gift or unlock code" data-yearbook-unlock="true" data-ready><div class="yb-unlock__cell"><p class="yb-unlock__line"><button type="button" class="yb-unlock__toggle" aria-expanded="false" aria-controls="redeem" data-yearbook-code-toggle="true">Already have a gift or unlock code?</button></p></div>');
      expect(html).toContain('data-yearbook-checkout="gift"');
      expect(html).toContain('Give the 2027 Almanac');
      expect(html).toContain(CHECKOUT_WORDS.directGiftNote);
      expect(html).toContain('<details class="yb-gift-details"><summary class="btn btn--ghost"><span>Give the 2027 Almanac</span></summary>');
      expect(html.slice(0, html.indexOf('</summary>'))).not.toContain('$12');
      expect(html).toContain(CHECKOUT_WORDS.giftPrice);
      expect(html).toContain(CHECKOUT_WORDS.continueGift);
      expect(html).toContain('For someone 13 or older.');
      expect(html.indexOf('data-yearbook-checkout="gift"')).toBeGreaterThan(html.indexOf('</form>'));
      for (const absent of ['data-yearbook-offer', 'data-yearbook-checkout="self"', 'id="redeem"', 'id="yb-gift"', CHECKOUT_WORDS.offerPrice, CHECKOUT_WORDS.offerSelf, CHECKOUT_WORDS.offerGift, CHECKOUT_WORDS.offerPaymentNote]) {
        expect(html, absent).not.toContain(absent);
      }
      // The gift action has its own space. No room is reserved for the personal offer.
      const css = readFileSync(resolve('src/styles/yearbook.css'), 'utf8');
      expect(css).not.toMatch(/\.yb-offer \{[^}]*min-height/u);
      expect(css).toMatch(/\.yb-unlock \{[^}]*min-height: 44px;/u);
      // Opened, the line becomes the code box.
      const box = renderHtml(h(views.CodeBox, { C: CHECKOUT_WORDS, open: true, code: '', busy: false, onOpen: () => {}, onCode: () => {}, onSubmit: () => {} }));
      expect(box).toContain('<form id="redeem" class="yb-unlock__code">');
      expect(box).toContain(`<label class="field__label" for="yb-code">${CHECKOUT_WORDS.codeLabel}</label>`);
      expect(box).toMatch(/<button type="submit" class="btn btn--ghost" disabled><span>Open with code<\/span><\/button>/u);
      // The chooser is the same in both builds.
      const chooser = (markup: string) => markup.slice(markup.indexOf('<form class="yb-chooser"'), markup.indexOf('</form>') + '</form>'.length);
      expect(chooser(html)).toBe(chooser(renderHtml(h(off.default, ISLAND_PROPS))));
    });

    it('lets a buyer give a separate gift with the code panel closed or open, never on a gift arrival', () => {
      const buy = vi.fn();
      const giftOffer = h(views.DirectGift, { C: CHECKOUT_WORDS, unlocked: true, busy: false, onBuy: buy });
      for (const expanded of [false, true]) {
        for (const arrival of [null, 'paid', 'code'] as const) {
          for (const kind of ['self', 'gift'] as const) {
            const panel = renderHtml(h(views.UnlockPanel, {
              C: CHECKOUT_WORDS, unlock: { edition: 2027, kind, token: 'x', code: 'example', redeemed: arrival !== 'paid' },
              arrival, expanded, giftOffer, onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
            }));
            if (kind === 'self' && arrival !== 'code') {
              expect(panel).toContain('Give it as a gift');
              expect(panel).toContain('data-yearbook-checkout="gift"');
              expect(panel).toContain('For someone 13 or older.');
            } else {
              expect(panel).not.toMatch(/data-yearbook-checkout|\$12/u);
            }
          }
        }
      }
      expect(buy).not.toHaveBeenCalled();
    });

    it('sends just the gift kind from the direct button, even without a chart', async () => {
      const url = 'https://checkout.stripe.com/c/pay/test';
      const assign = vi.fn();
      const send = vi.fn(async () => new Response(JSON.stringify({ url })));
      vi.stubEnv('PUBLIC_YEARBOOK_CHECKOUT_ENABLED', '1');
      vi.stubGlobal('location', { assign });
      vi.stubGlobal('fetch', send);
      try {
        const client = await import('./checkout-client');
        const button = views.DirectGift({ C: CHECKOUT_WORDS, unlocked: false, busy: false, onBuy: client.startPayment })!;
        expect(button.type).toBe('details');
        expect(button.props.open).toBeFalsy();
        expect(send).not.toHaveBeenCalled();
        await button.props.children[1].props.children[0].props.onClick();
        expect(send).toHaveBeenCalledExactlyOnceWith('/api/yearbook/checkout', expect.objectContaining({
          method: 'POST', body: JSON.stringify({ kind: 'gift' }), cache: 'no-store',
        }));
        expect(assign).toHaveBeenCalledExactlyOnceWith(url);
      } finally {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
      }
    });

    it('follows the reader’s January with their own February and the $12 offer, then the tools and the cover card', () => {
      const edition = compose(timed, false);
      const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
      const offer = h(views.AlmanacOffer, {
        C: CHECKOUT_WORDS, edition, typed: false, save: false, onSave: () => {}, busy: false, status: '', giftOpen: false, onBuy: () => {}, onGiftToggle: () => {},
      });
      const html = renderHtml(h(on.AlmanacBook, {
        edition, sky: marks, dedication: '', onDedication: () => {}, status: '', onCalendar: () => {}, onPrint: () => {}, origin: 'https://zodiacs.org', offer, offerWords: CHECKOUT_WORDS,
      }));
      const at = (marker: string) => { const index = html.indexOf(marker); expect(index, marker).toBeGreaterThan(-1); return index; };
      expect(at('id="yb-month-2027-01"')).toBeLessThan(at('data-yearbook-offer'));
      expect(at('data-yearbook-offer')).toBeLessThan(at('data-yearbook-tools'));
      expect(at('data-yearbook-tools')).toBeLessThan(at('data-yearbook-share'));
      // The bridge is the reader's own February: its computed pace and character, its opening sentence and the sky everyone shares in it.
      const february = edition.pace[1];
      const bridge = views.nextMonthBridge(edition)!;
      expect(bridge).toMatchObject({ index: 1, name: 'February', score: february.score, character: february.character });
      expect(bridge.sentence).toBe(characterSentence('February', february.character, february.quiet));
      expect(bridge.shared).toEqual(edition.months[1].shared.filter((line) => line.date !== null).slice(0, 2).map((line) => `${line.when}: ${line.title}`));
      expect(bridge.shared.length).toBeGreaterThan(0);
      const offerHtml = html.slice(at('data-yearbook-offer'), at('data-yearbook-tools'));
      expect(offerHtml).toContain('Your February 2027');
      expect(offerHtml).toContain(`<span class="yb-bridge__character">${ALMANAC_WORDS.character[february.character]}</span><span class="yb-bridge__pace">Pace ${february.score.toFixed(1)} of 10</span>`);
      expect(offerHtml).toContain(bridge.sentence);
      for (const line of bridge.shared) expect(offerHtml).toContain(line);
      expect(offerHtml).toContain(`<p class="yb-offer__price">${CHECKOUT_WORDS.offerPrice}</p>`);
      expect(CHECKOUT_WORDS.offerPrice).toBe('$12, once, for yourself or as a gift');
      // Both buttons can be pressed: nothing is unlocked and no payment is under way.
      expect(offerHtml).toContain('<button type="button" class="btn btn--primary" data-yearbook-checkout="self"><span>Unlock for myself</span>');
      expect(offerHtml).toContain('<button type="button" class="btn btn--ghost" data-yearbook-checkout="gift"><span>Give it as a gift</span>');
      expect(offerHtml).toContain(CHECKOUT_WORDS.offerPaymentNote);
      expect(offerHtml).toContain('for someone 13 or older');
      expect(offerHtml).toContain('data-yearbook-gift-preview');
      // A saved chart's reading has nothing typed to keep, so no save choice.
      expect(offerHtml).not.toContain('data-yearbook-save-chart');
      // The sample gift card wears the plate's mark, a sheen across its double rule, the lockup at its foot and its sample stamp.
      const card = renderHtml(h(views.GiftCard, {
        C: CHECKOUT_WORDS, open: true, code: null, to: '', from: '', note: '', lines: { to: '', from: '', note: '' }, qr: null, failed: false, sky: marks,
        onTo: () => {}, onFrom: () => {}, onNote: () => {}, onPrint: () => {}, onClose: () => {},
      }));
      expect(card).toContain('<span class="yb-sheen" aria-hidden="true"></span>');
      expect(card).toContain('class="yb-emblem yb-emblem--plate yb-gift__emblem"');
      expect(card).toContain('<p class="yb-gift__foot yb-lockup" aria-hidden="true"><img class="yb-lockup__ring" src="/assets/brand/tilted-ring.svg"');
      expect(card).toContain(`<p class="yb-gift__code">${SAMPLE_GIFT_CODE}</p>`);
      expect(card).toContain(CHECKOUT_WORDS.giftSampleStamp);
      // The offer and the shortcuts never print; the book's print rules leave the offer out unless the gift card prints alone.
      expect(html).toContain('<nav class="yb-jump" aria-label="Shortcuts" data-yearbook-jump="true"><ul><li><a href="#yb-share">Share cover</a></li></ul></nav>');
    });

    it('offers to save typed details only on request: one unticked choice right above Unlock for myself, saved only when ticked', () => {
      const edition = compose(timed, false);
      const offer = (save: boolean) => renderHtml(h(views.AlmanacOffer, {
        C: CHECKOUT_WORDS, edition, typed: true, save, onSave: () => {}, busy: false, status: '', giftOpen: false, onBuy: () => {}, onGiftToggle: () => {},
      }));
      const unticked = offer(false);
      const box = unticked.match(/<input type="checkbox"[^>]*>/u)![0];
      expect(box).toContain('data-yearbook-save-chart');
      expect(box).not.toMatch(/\bchecked\b/u);
      expect(unticked).toContain(`<span>${CHECKOUT_WORDS.saveChartLabel}</span>`);
      expect(CHECKOUT_WORDS.saveChartLabel).toBe('Save this chart so your full year opens automatically when you return');
      expect(unticked.indexOf('data-yearbook-save-chart')).toBeLessThan(unticked.indexOf('Unlock for myself'));
      expect(unticked.indexOf('data-yearbook-save-chart')).toBeGreaterThan(unticked.indexOf(CHECKOUT_WORDS.offerPrice));
      expect(offer(true).match(/<input type="checkbox"[^>]*>/u)![0]).toMatch(/\bchecked\b/u);
      // The island: the choice starts unticked for every reading, and typed details are saved only when it is ticked, before paying for yourself.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain('const [saveChoice, setSaveChoice] = useState(false);');
      expect(island).toContain('setSaveChoice(false);');
      expect(island).toContain("const id = 'saved' in source ? source.saved : saveChoice ? await keeper.keepTypedChart(source.typed) : null;");
      expect(island.match(/keepTypedChart\(/gu)).toHaveLength(1);
      const buy = island.slice(island.indexOf('async function buy('), island.indexOf('async function keepForReturn('));
      expect(buy.indexOf("if (kind === 'self') await keepForReturn();")).toBeGreaterThan(-1);
      expect(buy.indexOf("if (kind === 'self') await keepForReturn();")).toBeLessThan(buy.indexOf('await client.startPayment(kind);'));
      // Nothing typed reaches storage anywhere else in the island.
      expect(island).not.toMatch(/saveChart\(|localStorage\.setItem|sessionStorage\.setItem/u);
    });

    it('opens an arriving gift with no price at all: a greeting by its kind, the chooser, and the code a tap away', () => {
      const unlock = (kind: 'self' | 'gift') => ({ edition: 2027 as const, kind, token: 'x', code: kind === 'gift' ? 'Z27G-ABCD-EFGH-JKMN-PQRS' : 'Z27S-ABCD-EFGH-JKMN-PQRS' });
      const panel = (kind: 'self' | 'gift', expanded: boolean) => renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock: unlock(kind), arrival: 'code', expanded, onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      const brief = panel('gift', false);
      expect(brief).toContain('<h2 class="yb-unlock__title">Your 2027 almanac gift is open</h2>');
      expect(brief).toContain(CHECKOUT_WORDS.giftOpenBody);
      expect(brief).toContain('data-yearbook-kept');
      expect(panel('self', false)).toContain('<h2 class="yb-unlock__title">Your 2027 almanac is open</h2>');
      for (const html of [brief, panel('gift', true), panel('self', true)]) {
        expect(html).not.toMatch(/\$\s?12|12\.00/u);
        for (const word of [CHECKOUT_WORDS.offerSelf, CHECKOUT_WORDS.offerGift, CHECKOUT_WORDS.offerPrice, CHECKOUT_WORDS.giftSend]) expect(html, word).not.toContain(word);
      }
      expect(panel('gift', true)).toContain('<code>Z27G-ABCD-EFGH-JKMN-PQRS</code>');
      // The island holds the offer back from the first render while the code is checked, and greets the reader in the chooser once it opens.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain('const canOffer = sales && arriving === null');
      expect(island).toContain('const offer = canOffer && V && edition && !edition.unlocked');
      expect(island).toContain("const welcome = CODES_ENABLED && C && V && arrival === 'code' && unlock && !edition ? (unlock.kind === 'gift' ? C.giftOpenTitle : C.codeOpenTitle) : null;");
      expect(island).toContain('{welcome && <p class="yb-chooser__welcome" data-yearbook-welcome>{welcome}</p>}');
      const greet = island.slice(island.indexOf('function greetCode() {'), island.indexOf('async function confirmSession('));
      expect(greet).toContain('setEntering(true);');
      expect(greet).toContain('focusChooser(true)');
    });

    it('leads a bought gift with Send the gift and its printable card, with the almanac itself a quiet link', () => {
      const html = renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock: { edition: 2027, kind: 'gift', token: 'x', code: 'Z27G-ABCD-EFGH-JKMN-PQRS' }, arrival: 'paid', expanded: false,
        onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      expect(html).toContain('<h2 class="yb-unlock__title">Your gift is ready to send</h2>');
      const send = html.indexOf('<button type="button" class="btn btn--primary" data-yearbook-send-gift="true"><span>Send the gift</span>');
      const card = html.indexOf('<span>Print or save gift card</span>');
      const recovery = html.indexOf('data-yearbook-recovery');
      const quiet = html.indexOf('<a class="yb-unlock__quiet" href="#almanac" data-yearbook-start="true">Open the full almanac</a>');
      expect(send).toBeGreaterThan(-1);
      expect(card).toBeGreaterThan(send);
      expect(recovery).toBeGreaterThan(card);
      expect(quiet).toBeGreaterThan(recovery);
      expect(html.match(/btn--primary/gu)).toHaveLength(1);
      // Sending uses the phone's share sheet where there is one, else copies the link; its words name no one and no price.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      const sendGift = island.slice(island.indexOf('async function sendGift('), island.indexOf('function toggleGift('));
      expect(sendGift).toContain('const url = giftCardUrl(value);');
      expect(sendGift).toContain('await navigator.share({ title: C.giftSendTitle, text: C.giftSendText, url });');
      expect(sendGift).toContain('await navigator.clipboard.writeText(`${C.giftSendText} ${url}`);');
      for (const text of [CHECKOUT_WORDS.giftSendTitle, CHECKOUT_WORDS.giftSendText]) {
        expect(text).not.toMatch(/\$|\b(?:price|paid|bought)\b/iu);
        for (const word of FORBIDDEN) expect(text, word).not.toContain(word);
      }
    });

    it('shows each gift with its own actions and keeps personal recovery separate after a reload', () => {
      const token = (k: 'gift' | 'self') => `${Buffer.from(JSON.stringify({ e: 2027, k })).toString('base64url')}.${'A'.repeat(43)}`;
      let raw: string | null = null;
      const storage = { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; } };
      const personal = 'Z27S-ABCD-EFGH-JKMN-PQRS';
      const gifts = ['Z27G-ABCD-EFGH-JKMN-PQRS', 'Z27G-1234-5678-9012-3456'];
      expect(writeUnlock(storage, { edition: 2027, kind: 'self', token: token('self'), code: personal })).toBe(true);
      for (const code of gifts) {
        const next = unlockForDevice(storage, { edition: 2027, kind: 'gift', token: token('gift'), code });
        expect(writeUnlock(storage, next)).toBe(true);
      }
      for (const arrival of ['paid', null] as const) {
        const html = renderHtml(h(views.UnlockPanel, {
          C: CODE_WORDS, unlock: readUnlock(storage)!, arrival, expanded: true,
          onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: gifts[0],
        }));
        expect(html.match(/data-yearbook-send-gift/gu)).toHaveLength(2);
        expect(html.match(/data-yearbook-gift-print-open/gu)).toHaveLength(2);
        expect(html.match(/data-yearbook-copy-code/gu)).toHaveLength(3);
        expect(html.match(/data-yearbook-email-code/gu)).toHaveLength(3);
        expect(html.match(/aria-expanded="true"/gu)).toHaveLength(1);
        const rows = html.split('data-yearbook-recovery').slice(1);
        for (const [i, code] of [gifts[1], gifts[0], personal].entries()) {
          expect(rows[i]).toContain(`<code>${code}</code>`);
          expect(decodeURIComponent(rows[i])).toContain(`${PAGE_URL}#gift=${code}`);
          expect(rows[i]).toContain(i === 2 ? CODE_WORDS.recoveryNote : CODE_WORDS.giftRecoveryNote);
        }
        expect(html).toContain(CODE_WORDS.personalCodeLabel);
        expect(html.indexOf(personal)).toBeGreaterThan(html.lastIndexOf('data-yearbook-send-gift'));
      }
    });

    it('shows the code to keep once a payment is confirmed: copy it, email it to yourself, and why', () => {
      const code = 'Z27S-ABCD-EFGH-JKMN-PQRS';
      const html = renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock: { edition: 2027, kind: 'self', token: 'x', code }, arrival: 'paid', expanded: false,
        onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      expect(html).toContain(`<p class="yb-recovery__code"><span class="yb-recovery__label">Your code</span> <code>${code}</code></p>`);
      expect(html).toContain('<button type="button" class="btn btn--ghost" data-yearbook-copy-code="true"><span>Copy code</span></button>');
      const href = html.match(/<a class="btn btn--ghost" href="([^"]+)" data-yearbook-email-code="true"><span>Email code to myself<\/span><\/a>/u)![1].replaceAll('&amp;', '&');
      expect(href).toBe(codeEmailHref(code, { subject: CHECKOUT_WORDS.emailSubject, body: CHECKOUT_WORDS.emailBody }));
      expect(decodeURIComponent(href)).toContain(`${PAGE_URL}#gift=${code}`);
      expect(html).toContain('Keep this code in a note or email so you can reopen your 2027 almanac on any device, even if your browser clears saved data.');
      expect(html).not.toContain(CHECKOUT_WORDS.giftSend);
      // One tap copies it and says so.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      const copy = island.slice(island.indexOf('async function copyCode('), island.indexOf('async function sendGift('));
      expect(copy).toContain('await navigator.clipboard.writeText(value);');
      expect(copy).toContain('setCodeStatus(C.copied);');
      expect(CHECKOUT_WORDS.copied).toBe('Code copied.');
      // A device that already kept its unlock shows one line that opens the same.
      const kept = renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock: { edition: 2027, kind: 'self', token: 'x', code }, arrival: null, expanded: false,
        onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      expect(kept).toBe(`<p class="yb-unlock__line"><span>${CHECKOUT_WORDS.keptLine}</span><button type="button" class="yb-unlock__toggle" aria-expanded="false" aria-controls="yb-unlock-open" data-yearbook-kept="true">Show your code</button></p>`);
    });

    it('opens the full year by itself on the way back from paying for a chart saved here', () => {
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      const confirm = island.slice(island.indexOf('async function confirmSession('), island.indexOf('async function openArrivingCode('));
      // After a final answer: a refusal or a gift lets the note go unread; a payment for yourself keeps the unlock, then
      // waits for this tab's saved charts before the note is read (the return from Stripe, below).
      expect(confirm.indexOf("if ('refused' in outcome || outcome.unlock.kind !== 'self') keeper?.takeReturnChart(keeper.tabStorage());")).toBeGreaterThan(confirm.indexOf("if ('unavailable' in outcome)"));
      expect(confirm.indexOf("keep(outcome.unlock, 'paid');")).toBeGreaterThan(-1);
      expect(confirm.indexOf('returnWait.current = keeper.openReturnChart({ storage: keeper.tabStorage(), chose: () => readerChose.current, open: openReturnedChart });'))
        .toBeGreaterThan(confirm.indexOf("keep(outcome.unlock, 'paid');"));
      expect(island.match(/takeReturnChart\(/gu)).toHaveLength(1);
      expect(island).not.toContain('loadProfile().charts.find((saved) => saved.id === back');
      // Once it is read, the chart opens with all twelve months, the panel with the code above it.
      const reopen = island.slice(island.indexOf('function openReturnedChart('), island.indexOf('async function openArrivingCode('));
      expect(reopen).toContain('const chart = loadProfile().charts.find((saved) => saved.id === id && readable(saved));');
      expect(reopen).toContain("void openChart(chart, 'panel');");
      // The note holds a saved chart's id, in this tab only, read once.
      const store = new Map<string, string>();
      const tab = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } };
      const id = '0b6f7a3e-2f1d-4f43-9c1e-6a1b2c3d4e5f';
      expect(rememberReturnChart(tab, id)).toBe(true);
      expect([...store.keys()]).toEqual([RETURN_CHART_KEY]);
      expect(peekReturnChart(tab)).toBe(id);
      expect(store.size).toBe(1);
      expect(takeReturnChart(tab)).toBe(id);
      expect(store.size).toBe(0);
      expect(takeReturnChart(tab)).toBeNull();
      expect(rememberReturnChart(tab, '1998-03-20 06:00 London')).toBe(false);
      expect(rememberReturnChart(null, id)).toBe(false);
      // A typed reading saved on request has the profile's own shape, with the date, time and place the reader typed.
      const chart = computeChart({ utc: new Date(TIMED.utc), latitude: TIMED.latitude, longitude: TIMED.longitude, houseSystem: 'whole', timeKnown: true });
      const city = { name: 'London', admin1: 'England', country: 'GB', lat: 51.5, lon: -0.12, tz: 'Europe/London', pop: 1 };
      const record = savedChartRecord({ entry: { id: 2027, name: '', date: '1998-03-20', time: '06:00', timeKnown: true, city, calendar: 'gregorian' }, chart, date: '1998-03-20' }, '2026-12-10T00:00:00.000Z', id)!;
      expect(record).toMatchObject({ id, name: 'My chart', birth: { date: '1998-03-20', time: '06:00', timeKnown: true, place: { name: 'London', tz: 'Europe/London', lat: 51.5, lon: -0.12 } } });
      expect(record.summary.utcISO).toBe(TIMED.utc);
      expect(record.summary.bodies.length).toBe(chart.bodies.length);
      expect(record.summary.calendarChecked).toBe(true);
      expect(savedChartRecord({ entry: { id: 2027, name: '', date: '1998-03-20', time: '', timeKnown: true, city: null, calendar: 'gregorian' }, chart, date: '1998-03-20' }, '2026-12-10T00:00:00.000Z', id)).toBeNull();
    });

    it('goes ahead to payment with no chart to note, leaving no earlier note behind to open another chart', () => {
      const store = new Map<string, string>();
      const tab = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } };
      const earlier = '0b6f7a3e-2f1d-4f43-9c1e-6a1b2c3d4e5f';
      // An earlier visit to the payment page from a saved chart left its note in this tab.
      expect(rememberReturnChart(tab, earlier)).toBe(true);
      // Now a typed chart could not be saved (a full list of saved charts, or the account's access check said no):
      // keepTypedChart answered null, and the earlier note goes, so the way back opens nothing.
      expect(rememberReturnChart(tab, null)).toBe(false);
      expect(store.size).toBe(0);
      // A new chart replaces an earlier one.
      rememberReturnChart(tab, earlier);
      expect(rememberReturnChart(tab, '5d2c1b0a-9e8f-4a7b-8c6d-5e4f3a2b1c0d')).toBe(true);
      expect([...store.entries()]).toEqual([[RETURN_CHART_KEY, '5d2c1b0a-9e8f-4a7b-8c6d-5e4f3a2b1c0d']]);
      // The island notes whatever it has, null included, and only then starts the payment, whatever keepTypedChart answered.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      const keep = island.slice(island.indexOf('async function keepForReturn() {'), island.indexOf('async function redeem('));
      expect(keep).toContain('keeper.rememberReturnChart(keeper.tabStorage(), id);');
      expect(keep).not.toContain('if (id)');
      expect(keep).toMatch(/\} catch \{\s*\}/u);
      const buy = island.slice(island.indexOf('async function buy('), island.indexOf('async function keepForReturn('));
      expect(buy.indexOf("if (kind === 'self') await keepForReturn();")).toBeLessThan(buy.indexOf('await client.startPayment(kind);'));
      // keepTypedChart answers null, never throws, when the browser or the access check will not save.
      const keeper = strip(readFileSync(resolve('src/lib/yearbook/keep-chart.ts'), 'utf8'));
      const typed = keeper.slice(keeper.indexOf('export async function keepTypedChart('), keeper.indexOf('export function tabStorage('));
      expect(typed).toContain("if (await ensureProfileWriteAccess(ACCESS_WAIT_MS) !== 'allowed') return null;");
      expect(typed).toContain("if (status !== 'saved' && status !== 'updated') return null;");
      expect(typed).toMatch(/\} catch \{\s*return null;\s*\}/u);
    });

    it('keeps a redeemed gift its recipient’s after a reload: no Send the gift, no Your code and gift card', () => {
      const code = 'Z27G-ABCD-EFGH-JKMN-PQRS';
      const token = `${Buffer.from(JSON.stringify({ e: 2027, k: 'gift', d: '2026-12-08' })).toString('base64url')}.${'A'.repeat(43)}`;
      const giftUnlock = { edition: 2027 as const, kind: 'gift' as const, token, code };
      const panel = (unlock: typeof giftUnlock & { redeemed?: boolean }, expanded: boolean) => renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock, arrival: null, expanded, onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      // Reloaded, the page says nothing of how the unlock came (arrival null): the redeemed mark alone keeps the recipient's view.
      for (const expanded of [false, true]) {
        const html = panel({ ...giftUnlock, redeemed: true }, expanded);
        for (const word of [CHECKOUT_WORDS.giftSend, CHECKOUT_WORDS.keptShowGift, CHECKOUT_WORDS.giftPrintCard, CHECKOUT_WORDS.giftReadyTitle]) expect(html, word).not.toContain(word);
        for (const hook of ['data-yearbook-send-gift', 'data-yearbook-gift-print-open', 'data-yearbook-gift-toggle']) expect(html, hook).not.toContain(hook);
      }
      expect(panel({ ...giftUnlock, redeemed: true }, false)).toBe(`<p class="yb-unlock__line"><span>${CHECKOUT_WORDS.keptLine}</span><button type="button" class="yb-unlock__toggle" aria-expanded="false" aria-controls="yb-unlock-open" data-yearbook-kept="true">${CHECKOUT_WORDS.keptShow}</button></p>`);
      expect(panel({ ...giftUnlock, redeemed: true }, true)).toContain(`<code>${code}</code>`);
      // A gift bought on this device is still its buyer's to send after a reload.
      expect(panel(giftUnlock, false)).toContain(CHECKOUT_WORDS.keptShowGift);
      expect(panel(giftUnlock, true)).toContain(`<span>${CHECKOUT_WORDS.giftSend}</span>`);
      // The mark is written and read with the rest of the unlock, as true or not at all; one kept before it existed reads as before.
      const store = new Map<string, string>();
      const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
      expect(writeUnlock(storage, { ...giftUnlock, redeemed: true })).toBe(true);
      expect(JSON.parse(store.get(UNLOCK_KEY)!)).toEqual({ ...giftUnlock, redeemed: true });
      expect(readUnlock(storage)).toEqual({ ...giftUnlock, redeemed: true });
      expect(writeUnlock(storage, { ...giftUnlock, redeemed: false })).toBe(true);
      expect(Object.keys(JSON.parse(store.get(UNLOCK_KEY)!))).toEqual(['edition', 'kind', 'token', 'code']);
      store.set(UNLOCK_KEY, JSON.stringify(giftUnlock));
      expect(readUnlock(storage)).toEqual(giftUnlock);
      expect(readUnlock(storage)).not.toHaveProperty('redeemed');
      store.set(UNLOCK_KEY, JSON.stringify({ ...giftUnlock, redeemed: 'yes' }));
      expect(readUnlock(storage)).not.toHaveProperty('redeemed');
      // The island gives the gift card and Send the gift a real code only for a gift bought here.
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain('purchasedGiftCodes(unlock)');
      expect(island).toContain("const recipient = unlock?.kind === 'gift' && unlock.redeemed;");
      expect(island).toContain('data-giving={CHECKOUT_ENABLED && !recipient');
      expect(island.slice(island.indexOf('async function sendGift('), island.indexOf('function toggleGift('))).toContain('if (!gifts.includes(value) || !C) return;');
      expect(island).toContain('{unlocked && giftCode && giftSection}');
    });

    it('greets an arriving gift once: the panel under the chooser leaves the greeting to it and points up to the chooser', () => {
      const unlock = { edition: 2027 as const, kind: 'gift' as const, token: 'x', code: 'Z27G-ABCD-EFGH-JKMN-PQRS', redeemed: true };
      const panel = (greeted: boolean, expanded: boolean) => renderHtml(h(views.UnlockPanel, {
        C: CHECKOUT_WORDS, unlock, arrival: 'code', greeted, expanded, onExpand: () => {}, onCopy: () => {}, onSend: () => {}, onCard: () => {}, openCard: null,
      }));
      // While the chooser greets the reader, the panel directly beneath it does not say the same sentence again.
      for (const expanded of [false, true]) {
        const html = panel(true, expanded);
        expect(html).not.toContain(CHECKOUT_WORDS.giftOpenTitle);
        expect(html).not.toContain('yb-unlock__title');
        expect(html).toContain(CHECKOUT_WORDS.giftOpenBody);
      }
      expect(panel(true, false)).toContain('data-yearbook-kept');
      // Once a chart is open the chooser no longer greets, and the panel carries the title itself.
      expect(panel(false, false)).toContain(`<h2 class="yb-unlock__title">${CHECKOUT_WORDS.giftOpenTitle}</h2>`);
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain('greeted={welcome !== null}');
      // The chooser sits above the panel, as its line says.
      expect(CHECKOUT_WORDS.giftOpenBody).toBe('All twelve months of 2027 are open here. Open them from a chart above.');
      expect(CHECKOUT_WORDS.unlockedBody).toContain('above');
      for (const text of checkoutStrings()) expect(text, text).not.toMatch(/\bfrom a chart below\b/u);
      const html = renderHtml(h(on.default, ISLAND_PROPS));
      expect(html.indexOf('<form class="yb-chooser"')).toBeGreaterThan(-1);
      expect(html.indexOf('<form class="yb-chooser"')).toBeLessThan(html.indexOf('<section class="yb-unlock"'));
    });

    it('says the real gift card’s QR code opens the 2027 almanac directly, as a scanned #gift= link does', () => {
      expect(CHECKOUT_WORDS.giftSampleNote).toBe('This is how the printed card looks. The real card carries the gift code you get at checkout, and scanning its QR code opens the 2027 almanac directly.');
      expect(CHECKOUT_WORDS.giftSampleScan).toBe('On a real card, scanning the QR code opens the 2027 almanac directly. This sample opens the page.');
      for (const text of [CHECKOUT_WORDS.giftSampleNote, CHECKOUT_WORDS.giftSampleScan]) {
        expect(text).not.toMatch(/filled in|fills|code box/u);
        expect(text).not.toMatch(DASHES);
      }
      const card = renderHtml(h(views.GiftCard, {
        C: CHECKOUT_WORDS, open: true, code: null, to: '', from: '', note: '', lines: { to: '', from: '', note: '' }, qr: null, failed: false, sky: { eclipses: [], loops: [] },
        onTo: () => {}, onFrom: () => {}, onNote: () => {}, onPrint: () => {}, onClose: () => {},
      }));
      expect(card).toContain(`<p class="yb-gift__intro">${CHECKOUT_WORDS.giftSampleNote}</p>`);
      expect(card).toContain(`<p class="yb-gift__step">${CHECKOUT_WORDS.giftSampleScan}</p>`);
      // What the words promise: a real card's code opens the year by itself where it lands, with nobody pressing Open with code.
      expect(giftCardUrl('Z27G-ABCD-EFGH-JKMN-PQRS')).toBe(`${PAGE_URL}#gift=Z27G-ABCD-EFGH-JKMN-PQRS`);
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      expect(island).toContain('if (scanned && !kept) { void openArrivingCode(scanned); return; }');
    });

    it('says what the full almanac adds in the printed rest of the year', () => {
      const html = renderHtml(h(on.RestOfYear, { months: compose(timed, false).months, offerWords: CHECKOUT_WORDS }));
      expect(html).toContain(CHECKOUT_WORDS.appendixLede);
      expect(html).not.toContain(ALMANAC_WORDS.appendixLede);
      // The switch decides: a build with it off never prints the checkout's lede, whatever reaches it.
      const off = renderHtml(h(islandOff().RestOfYear, { months: compose(timed, false).months, offerWords: CHECKOUT_WORDS }));
      expect(off).toContain(ALMANAC_WORDS.appendixLede);
      expect(off).not.toContain(CHECKOUT_WORDS.appendixLede);
    });

    it('explains why a buyer must keep their code: no account and Zodiacs never keeps their email address', () => {
      expect(CHECKOUT_WORDS.recoveryNote).toMatch(/^There is no account, and Zodiacs never keeps your email address \(Stripe takes it for your receipt\)\./u);
      expect(CHECKOUT_WORDS.recoveryNote).toContain('reopen your 2027 almanac on any device');
      expect(CHECKOUT_WORDS.recoveryNote).not.toMatch(/[–—]/u);
      for (const kind of ['self', 'gift'] as const) {
        const html = renderHtml(h(views.UnlockPanel, {
          C: CHECKOUT_WORDS,
          unlock: { edition: 2027, kind, token: 'x', code: kind === 'gift' ? 'Z27G-ABCD-EFGH-JKMN-PQRS' : 'Z27S-ABCD-EFGH-JKMN-PQRS' },
          arrival: 'paid',
          expanded: false,
          onExpand: () => {},
          onCopy: () => {},
          onSend: () => {},
          onCard: () => {},
          openCard: null,
        }));
        const note = kind === 'gift' ? CHECKOUT_WORDS.giftRecoveryNote : CHECKOUT_WORDS.recoveryNote;
        expect(html).toContain(`<p class="sharing-note">${note}</p>`);
      }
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

  it('keeps the checkout’s words and views out of the island but for imports behind the switch, fetched only in that build', async () => {
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    const code = strip(island);
    // A type import is erased in the build; no other import of the checkout's words or views, static or re-exported, reaches the island.
    expect(code).not.toMatch(/^import\s+(?!type\b)[^;]*['"][^'"]*(?:copy-checkout|Yearbook2027Checkout|keep-chart|checkout-client)['"]/mu);
    expect(code).not.toMatch(/^export\s[^;]*from\s+['"][^'"]*(?:copy-checkout|Yearbook2027Checkout|keep-chart)['"]/mu);
    expect(code.match(/copy-checkout/gu)).toHaveLength(2);
    expect(code).toContain("const codeModules = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1' || import.meta.env.PUBLIC_YEARBOOK_CODES_ENABLED === '1'");
    expect(code).toContain("words: import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1'");
    expect(code).toContain("views: () => import('./Yearbook2027Checkout')");
    expect(code).toContain("keeper: () => import('../lib/yearbook/keep-chart')");
    expect(code).not.toMatch(/\$12|Z27G|In the full almanac|stripe\.com/u);
    // Nor do the words any build may show re-export them.
    for (const file of ['src/lib/yearbook/copy.ts', 'src/lib/yearbook/compose.ts', ...INSTRUMENTS]) {
      const text = strip(readFileSync(resolve(file), 'utf8'));
      expect(text, file).not.toMatch(/copy-checkout|CHECKOUT_WORDS|\$12|Z27G-[0-9A-Z]{4}|In the full almanac/u);
    }
    // With the switch off, asking for them gives nothing; with it on, the words themselves.
    expect(await off.offerWordsReady()).toBeNull();
    expect(await off.offerViewsReady()).toBeNull();
    const html = renderHtml(h(off.default, ISLAND_PROPS));
    for (const word of stringsIn(CHECKOUT_WORDS)) expect(html, word).not.toContain(word);
  });

  it('bundles nothing of the checkout into a build with it off: no price, no checkout, no Stripe, no locked month', async () => {
    const { build } = await import('esbuild');
    /** The island alone, as a build bundles it with the switch at this value: every import stays outside, so only its own code is read. */
    const bundle = async (value: string, codes = '') => (await build({
      entryPoints: [resolve('src/islands/Yearbook2027.tsx')],
      bundle: true, write: false, format: 'esm', minify: true, logLevel: 'silent',
      jsx: 'automatic', jsxImportSource: 'preact',
      define: {
        'import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED': JSON.stringify(value),
        'import.meta.env.PUBLIC_YEARBOOK_CODES_ENABLED': JSON.stringify(codes),
      },
      // esbuild reads the filter as a Go pattern, which takes no flags.
      plugins: [{ name: 'island-only', setup(builder) { builder.onResolve({ filter: new RegExp('.*') }, (args) => (args.kind === 'entry-point' ? undefined : { path: args.path, external: true })); } }],
    })).outputFiles[0].text;
    const builtOff = await bundle('');
    expect(builtOff.length).toBeGreaterThan(10_000);
    expect(builtOff).not.toMatch(/\$\s?12|12\.00|checkout|stripe|in the full almanac|unlock for myself|give it as a gift/iu);
    for (const module of ['copy-checkout', 'Yearbook2027Checkout', 'keep-chart', 'checkout-client']) expect(builtOff, module).not.toContain(module);
    expect(builtOff).not.toContain('copy-codes');
    const paused = await bundle('0', '1');
    expect(paused).not.toContain('copy-checkout');
    for (const module of ['copy-codes', 'Yearbook2027Checkout', 'checkout-client']) expect(paused).toContain(module);
    // The same bundler with the switch on does reach them, so the check above reads a real build.
    const builtOn = await bundle('1');
    for (const module of ['copy-checkout', 'Yearbook2027Checkout', 'keep-chart', 'checkout-client']) expect(builtOn, module).toContain(module);
  }, 60_000);

  it('draws all twelve months on the ribbon in either edition, every bar in its character’s ink, with a readout and no empty box', () => {
    const sky = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    const expected = timed.score.months.map((month) => (month.score >= 9.95 ? '10' : month.score.toFixed(1)));
    for (const island of [off, on]) {
      for (const unlocked of [false, true]) {
        const edition = compose(timed, unlocked);
        const months = island.ribbonMonths(edition);
        expect(months.map((month) => month.score)).toEqual(timed.score.months.map((month) => month.score));
        expect(months.map((month) => month.open)).toEqual(MONTH_INDEXES.map((index) => unlocked || index === 0));
        // A closed month's readout names the first date everyone shares, never a turning point of its own.
        for (const month of months.filter((entry) => !entry.open)) {
          const shared = edition.months[month.index].shared.find((line) => line.date !== null);
          expect(month.first === null ? null : month.first.endsWith(shared!.title)).toBe(shared ? true : null);
        }
        const html = renderHtml(h(CadenceRibbon, { months, eclipses: sky.eclipses, loops: sky.loops, onPick: () => {} }));
        const values = [...html.matchAll(/<li style="--t:\d+ms">([^<]*)<\/li>/gu)].map((match) => match[1]);
        expect(values).toEqual(expected);
        expect(html.match(/class="yb-ribbon__pt"/gu)).toHaveLength(12);
        expect(html.match(/class="yb-ribbon__disc"/gu)).toHaveLength(12);
        expect(html).not.toContain('yb-ribbon__stub');
        expect(html.match(/class="yb-ribbon__tick"/gu)).toHaveLength(sky.eclipses.length + sky.loops.length);
        // Each month's bar is its character's, as the key draws it; no bar wears a season's hue.
        const bars = [...html.matchAll(/<line class="yb-ribbon__bar yb-ribbon__bar--(focus|even|reset)"[^>]*>/gu)];
        expect(bars.slice(0, 12).map((match) => match[1])).toEqual(timed.score.months.map((month) => ({ focus: 'focus', balanced: 'even', reset: 'reset' })[monthCharacter(month.score)]));
        expect(html).not.toMatch(/yb-ribbon__bar[^>]*--sign-/u);
        const key = html.slice(html.indexOf('<ul class="yb-ribbon__key">'));
        expect(key.indexOf('yb-ribbon__bar--focus')).toBeLessThan(key.indexOf('Focus month'));
        expect(key.indexOf('yb-ribbon__bar--even')).toBeLessThan(key.indexOf('Even month'));
        expect(key.indexOf('yb-ribbon__bar--reset')).toBeLessThan(key.indexOf('Reset month'));
        // The readout always names a month, January to begin with; there is no band waiting for a hover.
        expect(html).toContain('<div class="yb-ribbon__readout" aria-hidden="true"><span class="yb-ribbon__readout-row"><span class="yb-ribbon__readout-name">January 2027</span>');
        expect(html).not.toMatch(/yb-ribbon__band|yb-ribbon__lens/u);
        expect(html).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(html).not.toContain(teaser);
      }
    }
  });

  it('puts the cover’s reading confidence in its basis line, never beside the score or the tier, and sums up the tier in the almanac’s own words', () => {
    const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const edition of [compose(timed, false), compose(timed, true), compose(untimed, false)]) {
      const paces = on.editionPaces(edition);
      expect(paces).toEqual(edition.pace.map((month) => month.score));
      const html = renderHtml(h(CoverPlate, { edition, paces, dedication: '', marks }));
      const block = (name: string) => html.match(new RegExp(`<p class="${name}[^"]*"[^>]*>[\\s\\S]*?</p>`, 'u'))![0];
      expect(html).toContain('>Your 2027</h2>');
      const signs = Object.values(edition.signs).filter(Boolean);
      expect(html.match(/class="yb-cover__sign" aria-hidden="true"/gu) ?? []).toHaveLength(signs.length);
      for (const slug of signs) expect(html).toContain(`src="/assets/zodiac-icons/128/${slug}.webp" alt width="40" height="40"`);
      if (signs.length) expect(html).toContain(`<span class="yb-cover__line">${ALMANAC_WORDS.coverSigns(edition.signs)}</span>`);
      const basis = block('yb-cover__basis');
      expect(basis).toContain(`Reading confidence ${edition.confidence}%.`);
      // Every mention of reading confidence on the cover is in its basis line.
      expect(html.split('Reading confidence').length).toBe(basis.split('Reading confidence').length);
      for (const verdict of ['yb-cover__score', 'yb-cover__tier', 'yb-cover__summary']) expect(block(verdict), verdict).not.toContain('Reading confidence');
      expect(html.indexOf('yb-cover__basis')).toBeGreaterThan(html.indexOf('yb-cover__summary'));
      expect(basis.includes('Moon,')).toBe(edition.timeKnown);
      expect(html).toContain(edition.unlocked ? ALMANAC_WORDS.fullLabel : ALMANAC_WORDS.januaryLabel);
      // Every month's ray grows with its pace, in either edition.
      expect(html.match(/class="yb-emblem__month"[^>]*data-shown/gu)).toHaveLength(12);
      // The summary is the almanac's: no pointer to "the months below", no fragment, and the scale in digits beside a score in digits.
      expect(block('yb-cover__summary')).toContain(`${ALMANAC_WORDS.coverTier[edition.tier.key]} Scored from 0 to 10, where 5 is an ordinary year.`);
      expect(html).not.toMatch(/The months below|How the slow planets meet your chart across 2027\.|Five is an ordinary year/u);
      expect(html).not.toMatch(DASHES);
    }
    // Each tier's summary stands on its own in either edition; the Year Ahead Score's own words stay as they are on its page.
    for (const score of [9, 7, 5, 3, 1]) {
      const tier = scoreTier(score);
      expect(ALMANAC_WORDS.coverTier[tier.key]).toMatch(/2027/u);
      expect(ALMANAC_WORDS.coverTier[tier.key]).not.toMatch(/below|months? (?:to )?come|money|career|health/iu);
    }
    expect(scoreTier(5).summary).toBe('Support and pressure arrive in about equal measure. The months below show when each one leads.');
  });

  it('sets each open month as a page: its crest as the heading with nothing behind it, a strip and tracks whose numbers read on a phone', () => {
    const month = compose(timed, false).months[0];
    const spread = month.spread!;
    const days = spread.days as { focus: { date: string; verdict: string | null }[]; reset: unknown[] };
    for (const island of [off, on]) {
      const html = renderHtml(h(island.MonthSpreadView, { month }));
      expect(html).toContain(`<h2 id="yb-month-${month.key}" class="display yb-crest__name yb-month__title">January 2027</h2>`);
      expect(html).toContain('<span class="yb-crest__line" aria-hidden="true"></span><span class="yb-crest__season">Capricorn season</span>');
      expect(html).not.toMatch(/yb-crest__halo|<ellipse/u);
      expect(html.match(/<div class="yb-strip" aria-hidden="true"(?: data-lanes="2")?><div class="yb-strip__field">/gu)).toHaveLength(1);
      expect(html.match(/class="yb-turn"/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/<div class="yb-track" aria-hidden="true">/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/<span class="yb-track__end">1<\/span>/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/<span class="yb-track__end">31<\/span>/gu)).toHaveLength(spread.turns.length);
      expect(html.match(/class="yb-strip__focus"/gu)?.length ?? 0).toBe(days.focus.length);
      expect(html.match(/yb-day__chip--focus/gu)?.length ?? 0).toBe(days.focus.length);
      expect(html.match(/yb-day__chip--reset/gu)?.length ?? 0).toBe(days.reset.length);
      // A focus day prints its date and reason; "A good day for it" is never beside it.
      expect(html).not.toContain(GOOD_DAY_VERDICTS.good);
      expect(html.match(/class="yb-day__verdict"/gu)?.length ?? 0).toBe(days.focus.filter((day) => day.verdict !== null).length);
      expect(html).not.toMatch(DASHES);
    }
    // The strip's numbers are HTML, placed by percentage at their day: the axis labels the 1st, the 10th, the 20th and the last.
    expect(stripLabels(31)).toEqual([1, 10, 20, 31]);
    expect(stripLabels(28)).toEqual([1, 10, 20, 28]);
    const strip = renderHtml(h(RhythmStrip, { month: 0, focus: [{ date: '2027-01-10' }], reset: [{ date: '2027-01-21' }], turns: [{ date: '2027-01-05', body: 'Mars', personal: true }] }));
    expect(strip).toContain('<span class="yb-strip__focus" style="left:30.65%;--i:1">10</span>');
    expect(strip).toContain('<span class="yb-strip__reset" style="left:66.13%;--i:2">21</span>');
    expect([...strip.matchAll(/<span class="yb-strip__day" style="left:[\d.]+%">(\d+)<\/span>/gu)].map((match) => match[1])).toEqual(['1', '20', '31']);
    expect(strip).toMatch(/<span class="yb-strip__glyph" style="left:14\.52%;--i:0;--glyph:var\(--sign-[a-z]+\)"><svg viewBox="0 0 24 24" width="16" height="16"/u);
    expect(strip).toContain('<svg class="yb-strip__axis" viewBox="0 0 31 12" preserveAspectRatio="none"');
    expect(strip).not.toContain('data-lane');
    // Marks within two days of the one before them take the second lane, so adjacent days never cover each other's numbers.
    expect([...stripLanes([25, 26, 29])]).toEqual([[25, 0], [26, 1], [29, 0]]);
    expect([...stripLanes([9, 14, 16, 26, 25, 29])]).toEqual([[9, 0], [14, 0], [16, 1], [25, 0], [26, 1], [29, 0]]);
    expect([...stripLanes([8, 9, 10])]).toEqual([[8, 0], [9, 1], [10, 0]]);
    const close = renderHtml(h(RhythmStrip, { month: 0, focus: [], reset: [{ date: '2027-01-25' }, { date: '2027-01-26' }], turns: [] }));
    expect(close).toMatch(/^<div class="yb-strip" aria-hidden="true" data-lanes="2">/u);
    expect(close).toContain('<span class="yb-strip__reset" style="left:79.03%;--i:0">25</span>');
    expect(close).toContain('<span class="yb-strip__reset" style="left:82.26%;--i:1" data-lane="1">26</span>');
  });

  it('offers the cover card after the tools in either build: the reader’s plate with all twelve months in its preview, and nothing sold or held back', () => {
    const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const edition of [compose(timed, false), compose(timed, true), compose(untimed, false)]) {
      const paces = on.editionPaces(edition);
      expect(paces.every((pace) => typeof pace === 'number')).toBe(true);
      for (const island of [off, on]) {
        const html = renderHtml(h(island.AlmanacShare, { edition, paces, marks, origin: 'https://zodiacs.org' }));
        expect(html).toMatch(/^<div id="yb-share" class="yb-share" data-yearbook-share="true"><section class="story-share tile" aria-label="Share your 2027 cover">/u);
        expect(html).toContain(`<h3 class="story-share__title">${ALMANAC_WORDS.shareTitle}</h3>`);
        expect(html).toContain(`<p class="story-share__lede">${ALMANAC_WORDS.shareLede}</p>`);
        // The preview box holds the reader's own plate, the same marks the cover draws, until the card is made.
        const preview = html.slice(html.indexOf('story-share__preview'), html.indexOf('story-share__body'));
        expect(preview).toContain('yb-emblem yb-emblem--plate yb-share__emblem');
        expect(preview.match(/class="yb-emblem__month"/gu)).toHaveLength(12);
        expect(preview.match(/data-shown/gu)).toHaveLength(12);
        expect(preview).not.toContain('<img');
        expect(html.match(/<button/gu)).toHaveLength(3);
        expect(html).not.toMatch(SELLING);
        for (const teaser of TEASERS) expect(html).not.toContain(teaser);
        expect(html).not.toMatch(DASHES);
        // The plate's coordinates are decimals, so the birthplace's coordinates are looked for in the link below instead.
        for (const word of FORBIDDEN.filter((entry) => !/^-?\d+\.\d+$/u.test(entry))) expect(html, word).not.toContain(word);
      }
      // The link and the words shared with it: the signs, the score, all twelve paces and the reading's confidence, nothing else.
      const card = (off.AlmanacShare({ edition, paces, marks, origin: 'https://zodiacs.org' }) as { props: { children: { props: StoryCardShareProps } } }).props.children.props;
      const cover = yearbookCover({ signs: edition.signs, score: edition.score, confidence: edition.confidence, paces })!;
      expect(cover.paces).toHaveLength(12);
      expect(cover.confidence).toBe(edition.confidence);
      expect(card.pageUrl).toBe(yearbookCoverShareUrl('https://zodiacs.org', cover));
      expect(card.pageUrl).toMatch(/\?s=[a-z]+(?:&m=[a-z]+)?(?:&r=[a-z]+)?&v=\d{1,2}\.\d&p=\d{1,2}(?:,\d{1,2}){11}&c=(?:55|70)$/u);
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
    const unsettledPaces = on.editionPaces(unsettled);
    const card = (off.AlmanacShare({ edition: unsettled, paces: unsettledPaces, marks, origin: 'https://zodiacs.org' }) as { props: { children: { props: StoryCardShareProps } } }).props.children.props;
    expect(card.pageUrl).toBe(PAGE_URL);
    const cover = yearbookCover({ signs: unsettled.signs, score: unsettled.score, confidence: unsettled.confidence, paces: unsettledPaces })!;
    expect(unsettled.confidence).toBe(55);
    expect(card.cardKey).toBe(`${cover.score.toFixed(1)}|${cover.paces.join(',')}|55`);
  });

  it('reads first: the cover and its shortcuts, the year, the month spreads, then the tools and the cover card, in either build', () => {
    const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(general.retrogrades) };
    for (const island of [off, on]) {
      for (const unlocked of [false, true]) {
        const edition = compose(timed, unlocked);
        const html = renderHtml(h(island.AlmanacBook, {
          edition, sky: marks, dedication: '', onDedication: () => {}, status: '', onCalendar: () => {}, onPrint: () => {}, origin: 'https://zodiacs.org',
        }));
        const at = (marker: string) => { const index = html.indexOf(marker); expect(index, marker).toBeGreaterThan(-1); return index; };
        expect(html).toContain(`--cover-hue:var(--sign-${edition.signs.sun ?? 'cancer'})`);
        const order = ['class="yb-cover"', 'data-yearbook-jump', 'class="yb-overview"', 'class="yb-ribbon"', 'id="yb-month-2027-01"', 'data-yearbook-tools', 'data-yearbook-share'];
        for (let index = 1; index < order.length; index += 1) expect(at(order[index - 1]), order[index]).toBeLessThan(at(order[index]));
        if (unlocked) {
          expect(at('id="yb-month-2027-12"')).toBeLessThan(at('data-yearbook-tools'));
          expect(html).toContain('<li><a href="#yb-tools">Add to calendar</a></li><li><a href="#yb-tools">Print / PDF</a></li><li><a href="#yb-share">Share cover</a></li>');
          expect(html).not.toContain('class="yb-appendix"');
        } else {
          expect(html).toContain('<ul><li><a href="#yb-share">Share cover</a></li></ul>');
          expect(at('data-yearbook-share')).toBeLessThan(at('class="yb-appendix"'));
        }
        // The tools lead with the calendar file; the cover line waits behind a closed disclosure.
        const tools = html.slice(at('data-yearbook-tools'), at('data-yearbook-share'));
        expect(tools.indexOf(`<span>${ALMANAC_WORDS.calendarButton(unlocked)}</span>`)).toBeLessThan(tools.indexOf(ALMANAC_WORDS.printButton));
        expect(tools).toContain(`<details class="yb-tools__dedication" data-yearbook-dedication="true"><summary>${ALMANAC_WORDS.dedicationToggle}</summary>`);
        expect(tools).not.toMatch(/<details[^>]*\bopen\b/u);
        // All twelve paces on the cover, the ribbon and the card, in either edition.
        expect(html.slice(at('class="yb-cover"'), at('data-yearbook-jump')).match(/class="yb-emblem__month"[^>]*data-shown/gu)).toHaveLength(12);
        expect(html.match(/class="yb-ribbon__pt"/gu)).toHaveLength(12);
        expect(html.slice(at('data-yearbook-share')).match(/class="yb-emblem__month"[^>]*data-shown/gu)).toHaveLength(12);
        // The January edition is complete on its own: nothing in it is sold or held back.
        if (!unlocked) {
          expect(html).not.toMatch(SELLING);
          for (const teaser of TEASERS) expect(html).not.toContain(teaser);
        }
      }
    }
  });

  it('loads the cover card’s drawing only on request and leaves the tools, the card and the shortcuts out of print', () => {
    const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
    const book = island.slice(island.indexOf('export function AlmanacBook('), island.indexOf('export default function Yearbook2027('));
    const months = book.indexOf('{shownMonths.map((month) => <MonthSpreadView key={month.key} month={month} words={W} />)}');
    expect(months).toBeGreaterThan(-1);
    expect(months).toBeLessThan(book.indexOf('{offer}'));
    expect(book.indexOf('{offer}')).toBeLessThan(book.indexOf('data-yearbook-tools'));
    expect(book.indexOf('data-yearbook-tools')).toBeLessThan(book.indexOf('<AlmanacShare edition={edition} paces={paces} marks={sky} origin={origin} />'));
    expect(island).not.toMatch(/^import[^;]*cover-card/mu);
    expect(island).toContain("const loadCoverCard = createModuleLoader(() => import('../lib/yearbook/cover-card'));");
    expect(island).toContain('prepare: async () => (await loadCoverCard()).prepareYearbookCoverCard(cover, marks, locale),');
    const css = strip(readFileSync(resolve('src/styles/yearbook.css'), 'utf8'));
    const print = css.slice(css.indexOf('@media print {'));
    expect(print).toContain('.yb-tools, .yb-share, .yb-filling { display: none !important; }');
    expect(print).toContain('.yb-jump { display: none !important; }');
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

  it('refuses unrelated text in the code field or session id before making a request', async () => {
    const sent = answering();
    expect(await redeemCode('Example Place 1998-03-20 06:00')).toEqual({ refused: true });
    expect(await confirmReturnedSession('not-a-session', addressBar(''))).toEqual({ refused: true });
    expect(sent).toEqual([]);
  });

  it('marks an unlock a code opened as redeemed, and never one a payment opened', async () => {
    const GIFT = 'Z27G-ABCD-EFGH-JKMN-PQRS';
    const GIFT_TOKEN = `${Buffer.from(JSON.stringify({ e: 2027, k: 'gift', d: '2026-12-08' })).toString('base64url')}.${'A'.repeat(43)}`;
    const sent = answering(reply(200, { unlocked: true, kind: 'gift', edition: 2027, token: GIFT_TOKEN, giftCode: GIFT }), reply(200, PAID), reply(402, { error: 'refused' }));
    // A code, from a #gift= link, a scanned card or the code box: the recipient's.
    expect(await redeemCode(GIFT)).toEqual({ unlock: { edition: 2027, kind: 'gift', token: GIFT_TOKEN, code: GIFT, redeemed: true } });
    // The buyer back from paying: not redeemed, so a gift bought here can be sent from here.
    const paid = await confirmReturnedSession(SESSION, addressBar(`?session_id=${SESSION}`));
    expect(paid).toEqual({ unlock: { edition: 2027, kind: 'self', token: TOKEN, code: CODE } });
    expect((paid as { unlock: object }).unlock).not.toHaveProperty('redeemed');
    // A code that opens nothing marks nothing.
    expect(await redeemCode(GIFT)).toEqual({ refused: true });
    // The server is told only the code or the session, never the mark.
    expect(sent).toEqual([['/api/yearbook/verify', { giftCode: GIFT }], ['/api/yearbook/verify', { sessionId: SESSION }], ['/api/yearbook/verify', { giftCode: GIFT }]]);
  });

  describe('with the saved charts behind the account’s access check', () => {
    const CHART_ID = '0b6f7a3e-2f1d-4f43-9c1e-6a1b2c3d4e5f';
    const OTHER_ID = '5d2c1b0a-9e8f-4a7b-8c6d-5e4f3a2b1c0d';
    const settleTasks = async () => { for (let turn = 0; turn < 5; turn += 1) await new Promise((done) => { setTimeout(done, 0); }); };

    /** A chart saved in this browser, in the profile's own shape. */
    function savedChart(id: string) {
      const chart = computeChart({ utc: new Date(TIMED.utc), latitude: TIMED.latitude, longitude: TIMED.longitude, houseSystem: 'whole', timeKnown: true });
      const city = { name: 'London', admin1: 'England', country: 'GB', lat: 51.5, lon: -0.12, tz: 'Europe/London', pop: 1 };
      return savedChartRecord({ entry: { id: 2027, name: 'Mine', date: '1998-03-20', time: '06:00', timeKnown: true, city, calendar: 'gregorian' }, chart, date: '1998-03-20' }, '2026-12-10T00:00:00.000Z', id)!;
    }

    /**
     * A page load back from Stripe with encrypted account sync on: the head script's own reader, locked as every page
     * load starts; two charts saved in this browser; and this tab's note, from before paying, of the one paid from.
     * `grant` and `deny` stand in for the account's access check (src/lib/account-v2/profile-access-bootstrap.ts): a
     * grant is announced with zodiacs:profile-access, and a tab that stays locked announces nothing.
     */
    async function accountSyncPage({ syncOn = true } = {}) {
      const memory = () => {
        const store = new Map<string, string>();
        return {
          store,
          get length() { return store.size; },
          key: (index: number) => [...store.keys()][index] ?? null,
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => { store.set(key, String(value)); },
          removeItem: (key: string) => { store.delete(key); },
        };
      };
      const local = memory();
      const session = memory();
      const win = new EventTarget();
      new Function('window', 'localStorage', 'sessionStorage', PROFILE_ACCESS_HEAD_SCRIPT)(win, local, session);
      vi.stubGlobal('window', win);
      vi.stubGlobal('localStorage', local);
      vi.stubGlobal('sessionStorage', session);
      vi.stubGlobal('document', { documentElement: { hasAttribute: (name: string) => syncOn && name === 'data-account-sync-v2' } });
      local.setItem(PROFILE_KEY, JSON.stringify({ ...EMPTY_PROFILE, charts: [savedChart(CHART_ID), savedChart(OTHER_ID)] }));
      expect(rememberReturnChart(tabStorage(), CHART_ID)).toBe(true);
      // The check the way back waits on, as the save path loads it (src/lib/account-v2/profile-access-request.ts).
      const request = await import('../account-v2/profile-access-request');
      let settled = false;
      let decide = () => {};
      const decided = new Promise<void>((resolve) => { decide = resolve; });
      let asked = 0;
      request.setProfileAccessBootstrapImporterForTests(async () => {
        asked += 1;
        return { profileAccessDecision: () => decided, profileAccessSettled: () => settled };
      });
      const reader = Reflect.get(win, 'zodiacsProfileAccess') as AccountV2ProfileAccessReader;
      return {
        session,
        asked: () => asked,
        note: () => session.store.get(RETURN_CHART_KEY) ?? null,
        grant() {
          session.setItem(ACCOUNT_V2_PROFILE_ACCESS_KEY, JSON.stringify({ version: 1, mode: 'unowned' }));
          reader.activateLease!();
          win.dispatchEvent(new Event(PROFILE_ACCESS_EVENT));
          settled = true;
          decide();
        },
        deny() {
          settled = true;
          decide();
        },
        restore: () => request.setProfileAccessBootstrapImporterForTests(),
      };
    }

    /** The payment is confirmed and kept, as the island's confirmSession and keep do, with the saved charts still locked. */
    async function confirmPayment() {
      answering(reply(200, PAID));
      const outcome = await confirmReturnedSession(SESSION, addressBar(`?session_id=${SESSION}`));
      if (!('unlock' in outcome)) throw new Error('the payment was not confirmed');
      expect(writeUnlock(deviceStorage(), outcome.unlock)).toBe(true);
      return outcome.unlock;
    }

    /** What the island's openReturnedChart does with the id: finds the chart saved here, if this tab may read it. */
    function opener() {
      const opened: string[] = [];
      return { opened, open: (id: string) => { opened.push(loadProfile().charts.find((saved) => saved.id === id)?.id ?? `${id} unreadable`); } };
    }

    it('waits while the access check is pending, then opens the saved chart paid from, with all twelve months, once it grants', async () => {
      const page = await accountSyncPage();
      try {
        await confirmPayment();
        // The payment is confirmed while the check is still pending: the saved charts read as none.
        expect(profileAccessAllowed()).toBe(false);
        expect(loadProfile().charts).toEqual([]);
        const { opened, open } = opener();
        openReturnChart({ storage: tabStorage(), chose: () => false, open });
        // Nothing opens yet, and the note stays in this tab, unread.
        expect(opened).toEqual([]);
        expect(page.note()).toBe(CHART_ID);
        await settleTasks();
        expect(page.asked()).toBe(1);
        expect(opened).toEqual([]);
        expect(page.note()).toBe(CHART_ID);
        // The check grants this tab and says so: the chart paid from opens once, readable now, and the note is gone.
        page.grant();
        expect(opened).toEqual([CHART_ID]);
        expect(page.note()).toBeNull();
        // It opens with the payment's unlock kept on this device, so with all twelve months.
        expect(compose(timed, readUnlock(deviceStorage()) !== null).months.filter((month) => month.open)).toHaveLength(12);
        // The check's settled answer and later announcements open nothing more.
        await settleTasks();
        window.dispatchEvent(new Event(PROFILE_ACCESS_EVENT));
        expect(opened).toEqual([CHART_ID]);
      } finally {
        page.restore();
      }
    });

    it('never opens over a chart the reader opened while the payment was being confirmed', async () => {
      const page = await accountSyncPage();
      try {
        let chose = false;
        // While the verify request is in flight, the reader opens another saved chart themselves.
        answering(() => { chose = true; return Promise.resolve(new Response(JSON.stringify(PAID), { status: 200 })); });
        const outcome = await confirmReturnedSession(SESSION, addressBar(`?session_id=${SESSION}`));
        expect('unlock' in outcome).toBe(true);
        const { opened, open } = opener();
        openReturnChart({ storage: tabStorage(), chose: () => chose, open });
        // Their choice stands: the note goes at once, nothing waits on the check, and its grant opens nothing.
        expect(page.note()).toBeNull();
        page.grant();
        await settleTasks();
        expect(page.asked()).toBe(0);
        expect(opened).toEqual([]);
      } finally {
        page.restore();
      }
    });

    it('never opens over a chart the reader picked while the access check was still pending', async () => {
      const page = await accountSyncPage();
      try {
        await confirmPayment();
        let chose = false;
        const { opened, open } = opener();
        const wait = openReturnChart({ storage: tabStorage(), chose: () => chose, open });
        expect(page.note()).toBe(CHART_ID);
        // The reader picks or starts typing a chart of their own (the island's choose()): the note goes at once.
        chose = true;
        wait.cancel();
        expect(page.note()).toBeNull();
        page.grant();
        await settleTasks();
        expect(opened).toEqual([]);
      } finally {
        page.restore();
      }
    });

    it('lets the note go, opening nothing, when the access check settles without granting this tab', async () => {
      const page = await accountSyncPage();
      try {
        await confirmPayment();
        const { opened, open } = opener();
        openReturnChart({ storage: tabStorage(), chose: () => false, open });
        await settleTasks();
        expect(page.note()).toBe(CHART_ID);
        // The check decides the tab stays locked, and announces nothing.
        page.deny();
        await settleTasks();
        expect(page.note()).toBeNull();
        expect(opened).toEqual([]);
        // A later grant finds nothing waiting.
        page.grant();
        expect(opened).toEqual([]);
      } finally {
        page.restore();
      }
    });

    it('opens at once with account sync off, loading no access check', async () => {
      const page = await accountSyncPage({ syncOn: false });
      try {
        await confirmPayment();
        const { opened, open } = opener();
        openReturnChart({ storage: tabStorage(), chose: () => false, open });
        expect(opened).toEqual([CHART_ID]);
        expect(page.note()).toBeNull();
        await settleTasks();
        expect(page.asked()).toBe(0);
      } finally {
        page.restore();
      }
    });

    it('is wired so a chart the reader opens, picks or starts typing always wins over the way back', () => {
      const island = strip(readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8'));
      const choose = island.slice(island.indexOf('function choose() {'), island.indexOf('function submit('));
      expect(choose).toContain('readerChose.current = true;');
      expect(choose).toContain('returnWait.current?.cancel();');
      const submit = island.slice(island.indexOf('function submit('), island.indexOf('async function openChart('));
      expect(submit.indexOf('choose();')).toBeGreaterThan(-1);
      expect(submit.indexOf('choose();')).toBeLessThan(submit.indexOf('void openChart('));
      // Every way the chooser picks another chart: another saved chart, other details, the birth details' fields, back to the saved ones.
      for (const handler of [
        'onClick={() => { choose(); clear(); setEntering(true); }}',
        'onChange={(event) => { choose(); clear(); setSelected(event.currentTarget.value); }}',
        'onClick={() => { choose(); setEntering(true); }} data-yearbook-enter',
        'onChange={(patch) => { choose(); clear(); setEntry((current) => ({ ...current, ...patch })); }}',
        'onClick={() => { choose(); clear(); setEntering(false); }}',
      ]) expect(island, handler).toContain(handler);
      // The wait is let go when the island goes.
      const unmount = island.slice(island.indexOf('useEffect(() => () => {'), island.indexOf('const click = (event: MouseEvent) => {'));
      expect(unmount).toContain('clearGiftPrint.current?.();');
      expect(unmount).toContain('returnWait.current?.cancel();');
    });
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
    expect(island).toContain("if ('unavailable' in outcome) { setCodeStatus(C.verifyError); showPanel(); return; }");
    expect(island).toContain("if ('refused' in outcome) { setCodeStatus(C.verifyRefused); showPanel(); return; }");
    expect(island).toContain('{C && retrySession && <button type="button" class="btn btn--ghost yb-unlock__retry" disabled={offerBusy !== null} onClick={() => { void confirmSession(retrySession); }} data-yearbook-verify-retry><span>{C.verifyRetry}</span></button>}');
    // The refusal points to the same address and details as the terms' paragraph on payments that go wrong.
    const terms = readFileSync(resolve('src/pages/terms/index.astro'), 'utf8').replace(/\{' '\}/gu, ' ').replace(/<[^>]+>/gu, '').replace(/\s+/gu, ' ');
    expect(terms).toContain('email admin@zodiacs.org with the day you paid and the email address you gave at checkout');
    expect(CHECKOUT_WORDS.verifyRefused).toContain('If you paid, email admin@zodiacs.org with the day you paid and the email address you gave at checkout.');
  });
});

/**
 * get_year_score: the Year Ahead Score for one birth chart, a number from 0 to
 * 10 for the twelve months from a start date, with the best and hardest
 * months and the slow-planet transits that move the number
 * (src/lib/year-score/core.ts), each driver dated with its exact passes from
 * the site's transit scanner (src/lib/engine/transit-scan.ts).
 *
 * Two ways in: the person's own birth details, used for this one answer and
 * never stored, logged or put in a link; or a public figure from the Year
 * Ahead directory (src/data/year-people.json) by name.
 *
 * The words read career, wellbeing and legal themes as the tradition
 * does, never as a price or trading call, a diagnosis, a death prediction or a
 * legal outcome (src/lib/year-score/reading.ts). Pure: no network, storage or
 * logging.
 */
import { z } from 'zod';
import type { LocalTimeModule } from '../../lib/compute-api/local-time';
import { bodyLongitude, computeChart } from '../../lib/engine/full.js';
import { scanTransitContacts } from '../../lib/engine/transit-scan';
import { SIGNS } from '../../lib/signs';
import { birthDayEnvelope, settledSunSign } from '../../lib/sun-settled';
import { parseCivilDate, parseCivilTime } from '../../lib/time/civil-date';
import { SkippedBirthTimeError, resolveYearScoreBirth } from '../../lib/year-score/birth-clock';
import { skippedTimeNote } from '../clock-notes';
import { earliestToday } from '../../lib/birth-date-policy';
import { scoreYear, type LongitudeAt, type NatalPoints, type SlowPlanet, type YearScore } from '../../lib/year-score/core';
import { FIGURE_NOTE, YEAR_PEOPLE, figureDriverTitle, findYearPerson, yearPageStart, yearPersonPath, type YearPerson } from '../../lib/year-score/people';
import { figureTierSummary } from '../../lib/year-score/tier';
import { birthDayEnds, birthDayRange, cachedLongitude, untimedScoreNote } from '../../lib/year-score/range';
import { dayName, yearReading } from '../../lib/year-score/reading';
import { figureYearScoreShareUrl, yearScoreShareUrl } from '../../lib/year-score/share';
import { readingConfidence, readingConfidenceLabel, readingDetail } from '../reading-confidence';
import { MINOR_NOTE, isUnderAge, softenHealth } from './reading-guards';
import { softenMinorServer } from '../server-tone';

const DAY = 86_400_000;
const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,3}$/;
const DATE = /^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$/;
/** The earliest and latest start dates the tool takes. */
export const YEAR_SCORE_START_MIN = '2000-01-01';
export const YEAR_SCORE_START_MAX = '2099-12-31';

const zone = z.string().min(1).max(64).regex(ZONE_PATTERN);
export const yearScoreInput = z.strictObject({
  person: z.string().min(2).max(80).optional().describe('A public figure from the Zodiacs Year Ahead directory, by full name, such as Jensen Huang. Use instead of birth details. A name the directory does not have is answered plainly, with no score.'),
  birthDate: z.string().regex(DATE).optional().describe('The person’s own birth date, such as 1994-05-14. Used for this answer only; never stored, logged or put in a link.'),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional().describe('The birth time on the local clock, only if known. Never guess it. Needs zone. Without it the Moon is left out.'),
  zone: zone.optional().describe("The birthplace's time zone, such as Europe/Madrid. Needed with a time."),
  latitude: z.number().min(-90).max(90).optional().describe("Optional. The birthplace's latitude, with longitude. Nothing is stored."),
  longitude: z.number().min(-180).max(180).optional().describe("Optional. The birthplace's longitude, with latitude, for birth times before standard time. Nothing is stored."),
  from: z.string().regex(DATE).optional().describe('The first day of the twelve months, such as 2026-07-17. Defaults to today (UTC), or for a directory figure the first day of this month, as its page shows.'),
}).superRefine((args, context) => {
  if ((args.person === undefined) === (args.birthDate === undefined)) context.addIssue({ code: 'custom', message: 'Give either person or birthDate, not both.' });
  if (args.person !== undefined && (args.time !== undefined || args.zone !== undefined || args.latitude !== undefined || args.longitude !== undefined)) context.addIssue({ code: 'custom', message: 'With person, leave out the birth details.' });
  if ((args.latitude === undefined) !== (args.longitude === undefined)) context.addIssue({ code: 'custom', message: 'Give latitude and longitude together.' });
  if ((args.time !== undefined || args.latitude !== undefined) && !args.zone) context.addIssue({ code: 'custom', message: 'A birth time or a place needs its time zone.' });
});
export type YearScoreInput = z.infer<typeof yearScoreInput>;

/**
 * The MCP's own form while ZODIACS_YEAR_SCORE_PEOPLE_ENABLED is off (the default): the person's own birth details
 * only, with no person field, so an assistant cannot ask for a public figure's year until the owner approves it.
 * The site's pages and the scripts keep public-figure scoring (getYearScore takes both).
 */
export const yearScoreSelfInput = z.strictObject({
  birthDate: z.string().regex(DATE).describe('The person’s own birth date, such as 1994-05-14. Used for this answer only; never stored, logged or put in a link.'),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional().describe('The birth time on the local clock, only if known. Never guess it. Needs zone. Without it the Moon is left out.'),
  zone: zone.optional().describe("The birthplace's time zone, such as Europe/Madrid. Needed with a time."),
  latitude: z.number().min(-90).max(90).optional().describe("Optional. The birthplace's latitude, with longitude. Nothing is stored."),
  longitude: z.number().min(-180).max(180).optional().describe("Optional. The birthplace's longitude, with latitude, for birth times before standard time. Nothing is stored."),
  from: z.string().regex(DATE).optional().describe('The first day of the twelve months, such as 2026-07-17. Defaults to today (UTC).'),
}).superRefine((args, context) => {
  if ((args.latitude === undefined) !== (args.longitude === undefined)) context.addIssue({ code: 'custom', message: 'Give latitude and longitude together.' });
  if ((args.time !== undefined || args.latitude !== undefined) && !args.zone) context.addIssue({ code: 'custom', message: 'A birth time or a place needs its time zone.' });
});

const planet = z.enum(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const point = z.enum(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars']);
const aspect = z.enum(['conjunction', 'sextile', 'square', 'trine', 'opposition']);
const monthPick = z.object({ month: z.string(), name: z.string(), score: z.number().min(0).max(10), line: z.string() }).nullable();
export const yearScoreData = z.object({
  /** found: a score. not-in-directory: the name is not in the directory, and no score is given. */
  status: z.enum(['found', 'not-in-directory']),
  subject: z.object({
    kind: z.enum(['self', 'person']),
    /** The figure's name and description; null for a person's own details. */
    name: z.string().nullable(),
    description: z.string().nullable(),
    /** The natal Sun sign. Null when an untimed birth day straddles a sign change. */
    sun: z.string().nullable(),
    timeKnown: z.boolean(),
  }).nullable(),
  from: z.string().nullable(),
  to: z.string().nullable(),
  /** 0 to 10, one decimal. 5 is an ordinary year. */
  score: z.number().min(0).max(10).nullable(),
  label: z.string().nullable(),
  summary: z.string().nullable(),
  best: monthPick,
  hardest: monthPick,
  drivers: z.array(z.object({
    planet, aspect, point,
    tone: z.enum(['support', 'pressure', 'mixed']),
    /** Share of everything that moved the year, 0 to 1. */
    share: z.number().min(0).max(1),
    title: z.string(),
    line: z.string(),
    inOrb: z.string(),
    /** Exact passes inside the twelve months, as dates (UTC). */
    exact: z.array(z.string()),
  })).max(6),
  months: z.array(z.object({ month: z.string(), score: z.number().min(0).max(10) })),
  /** Without a birth time: the lowest and highest score across the birth day (the score above is the midday chart's). Null with a birth time. */
  scoreRange: z.object({ low: z.number().min(0).max(10), high: z.number().min(0).max(10) }).nullable(),
  /** For a figure whose sources disagree on the birth date: the score with the other date. */
  alternates: z.array(z.object({ birthDate: z.string(), score: z.number().min(0).max(10), label: z.string() })),
  confidence: z.number().int().min(40).max(95).nullable(),
  confidenceLabel: z.string().nullable(),
  /** The figure's birth-date sources, for a directory person. */
  sources: z.array(z.object({ title: z.string(), url: z.url() })),
  limits: z.array(z.string()),
  under18: z.boolean(),
  /** The /year-score/ or /year/[slug]/ page; null while the website's page is switched off (PUBLIC_YEAR_SCORE_ENABLED / PUBLIC_YEAR_PEOPLE_ENABLED). */
  pageUrl: z.url().nullable(),
  /** The share page with its picture: the Sun sign and score only for a person's own score, the slug for a figure. Null when the Sun sign is not settled or the share route is switched off. */
  shareUrl: z.url().nullable(),
  /** 0.7.2: a person's own year in one line, with the month to lean into and the one to pace (../answer-delight.ts). Never for a named figure. */
  headline: z.string().optional(),
  /** 0.7.2: the year's strongest stretch, as one next step (../answer-delight.ts, yearScoreNextStep). */
  nextStep: z.string().optional(),
});
export type YearScoreData = z.infer<typeof yearScoreData>;

export type YearScoreClock = Pick<LocalTimeModule, 'prepareLocalTime' | 'resolveLocalToUtc'>;

/** The natal longitudes the score reads, from a chart computed at `utc`. */
export function natalPointsAt(utc: Date, timeKnown: boolean): { natal: NatalPoints; sunLon: number } {
  const chart = computeChart({ utc, houseSystem: 'whole', timeKnown });
  const lon = (body: string) => chart.bodies.find((row) => row.body === body)!.lon;
  return { natal: { Sun: lon('Sun'), Moon: timeKnown ? lon('Moon') : null, Mercury: lon('Mercury'), Venus: lon('Venus'), Mars: lon('Mars') }, sunLon: lon('Sun') };
}

/**
 * The birth on its clock as the /year-score/ page resolves it, except that a time the clock skipped is read at the
 * same moment on the new clock, with the sentence every hosted tool gives (../clock-notes.ts), not refused.
 */
async function resolveBirthReadingSkipped(birthDate: string, time: string | null, timeZone: string | null, clock: YearScoreClock, longitude?: number): Promise<{ utc: Date; clockLimit: string | null }> {
  try {
    return await resolveYearScoreBirth(birthDate, time, timeZone, clock, longitude);
  } catch (error) {
    if (!(error instanceof SkippedBirthTimeError) || time === null || timeZone === null) throw error;
    const resolved = longitude !== undefined ? clock.resolveLocalToUtc(birthDate, time, timeZone, { longitude }) : clock.resolveLocalToUtc(birthDate, time, timeZone);
    return { utc: resolved.utc, clockLimit: skippedTimeNote(birthDate, time, resolved) };
  }
}

/** The instant of a birth: the given clock time, or noon, on the birthplace clock; noon UTC without a zone. */
export async function birthInstant(birthDate: string, time: string | null, timeZone: string | null, clock: YearScoreClock, longitude?: number): Promise<Date> {
  return (await resolveYearScoreBirth(birthDate, time, timeZone, clock, longitude)).utc;
}

/** The Sun's longitude from a chart cast at `at`, as the score reads it. */
const sunLonAt = (at: Date) => computeChart({ utc: at, houseSystem: 'whole', timeKnown: false }).bodies.find((row) => row.body === 'Sun')!.lon;

/**
 * The Sun sign, or null when an untimed birth day starts and ends in different signs (src/lib/sun-settled.ts):
 * the birthplace clock's 00:00 and 23:59 when its zone is known, else every clock's version of the date.
 * With a zone, `birthInstant` has already prepared the local time for the birth date.
 */
function settledSun(birthDate: string, utc: Date, timeKnown: boolean, timeZone: string | null, clock: YearScoreClock, longitude?: number): string | null {
  const local = (time: string) => (longitude !== undefined ? clock.resolveLocalToUtc(birthDate, time, timeZone!, { longitude }) : clock.resolveLocalToUtc(birthDate, time, timeZone!)).utc;
  const ends: [Date, Date] = timeKnown ? [utc, utc] : timeZone ? [local('00:00'), local('23:59')] : birthDayEnvelope(birthDate);
  const { sign } = settledSunSign(ends, sunLonAt);
  return sign === null ? null : SIGNS[sign].slug;
}

/** The score with the slow planets' daily positions cached (`longitudeAt`, shared with the range when given), so a second chart for the same window costs only arithmetic. */
export function scoreFrom(natal: NatalPoints, start: Date, longitudeAt: LongitudeAt = cachedLongitude((body: SlowPlanet, date: Date) => bodyLongitude(body, date))): YearScore {
  return scoreYear(natal, longitudeAt, start);
}

/**
 * The two ends of an untimed birth day: local 00:00 and 23:59 on the birthplace clock with a zone (midday plus and
 * minus 12 hours if either does not resolve), every clock's version of the date without one.
 */
async function untimedDayEnds(birthDate: string, timeZone: string | null, midday: Date, clock: YearScoreClock, longitude?: number): Promise<[Date, Date]> {
  if (!timeZone) return birthDayEnds(birthDate, midday);
  await clock.prepareLocalTime(birthDate, timeZone);
  let local: [Date, Date] | null;
  try {
    local = longitude !== undefined
      ? [clock.resolveLocalToUtc(birthDate, '00:00', timeZone, { longitude }).utc, clock.resolveLocalToUtc(birthDate, '23:59', timeZone, { longitude }).utc]
      : [clock.resolveLocalToUtc(birthDate, '00:00', timeZone).utc, clock.resolveLocalToUtc(birthDate, '23:59', timeZone).utc];
  } catch {
    local = null;
  }
  return birthDayEnds(birthDate, midday, local);
}

/** Exact passes of each driver inside the window, from the transit scanner. */
function exactPasses(natal: NatalPoints, year: YearScore): string[][] {
  const bodies = (Object.entries(natal) as [string, number | null][]).filter((entry): entry is [string, number] => entry[1] !== null).map(([body, lon]) => ({ body: body as never, lon }));
  const from = new Date(`${year.from}T00:00:00Z`);
  const to = new Date(Date.parse(`${year.to}T00:00:00Z`) + DAY);
  return year.drivers.map((driver) => scanTransitContacts({ bodies, angles: null }, from, to, { transitBodies: [driver.planet], natalPoints: [driver.point], aspects: [driver.aspect] })
    .map((contact) => contact.exactUtc.slice(0, 10)));
}

function today(now: Date): string {
  return now.toISOString().slice(0, 10);
}

const EMPTY = { subject: null, from: null, to: null, score: null, label: null, summary: null, best: null, hardest: null, drivers: [], months: [], scoreRange: null, alternates: [], confidence: null, confidenceLabel: null, sources: [] };

export interface YearScorePages {
  /** Whether /year-score/ and /share/year-score/ are switched on (PUBLIC_YEAR_SCORE_ENABLED=1). */
  pageOn?: boolean;
  /** Whether /year/[slug]/ and figure share cards are switched on (PUBLIC_YEAR_PEOPLE_ENABLED=1 with PUBLIC_YEAR_SCORE_ENABLED=1). */
  peoplePageOn?: boolean;
}

export async function getYearScore(args: YearScoreInput, now: Date, clock: YearScoreClock, origin: string, pages: YearScorePages = { pageOn: true, peoplePageOn: true }): Promise<{ data: YearScoreData; links: { title: string; url: string }[] }> {
  const pageOn = pages.pageOn !== false;
  const peoplePageOn = pageOn && pages.peoplePageOn !== false;
  const calcUrl = pageOn ? `${origin}/year-score/` : null;
  const links = [
    ...(calcUrl ? [{ title: 'Year Ahead Score on Zodiacs', url: calcUrl }] : []),
    { title: 'Your transits on Zodiacs', url: `${origin}/transits/` },
  ];
  // A figure is scored from the first day of the month by default, as its page and share card are, so all three agree.
  const start = args.from ?? (args.person !== undefined ? yearPageStart(now) : today(now));
  if (!parseCivilDate(start) || start < YEAR_SCORE_START_MIN || start > YEAR_SCORE_START_MAX) throw new RangeError(`from must be a real date from ${YEAR_SCORE_START_MIN} to ${YEAR_SCORE_START_MAX}.`);
  const startDate = new Date(`${start}T00:00:00Z`);
  const limits: string[] = [];
  let figure: YearPerson | undefined;
  let birthDate: string;
  let time: string | null;
  let timeZone: string | null;
  let longitude: number | undefined;
  let placed = false;
  if (args.person !== undefined) {
    figure = findYearPerson(args.person);
    if (!figure) {
      return {
        data: { status: 'not-in-directory', ...EMPTY, limits: [`That name is not in the Year Ahead directory, so no score is given. The directory has ${YEAR_PEOPLE.length} public figures; with the person’s own consent, their birth date gives a score instead.`], under18: false, pageUrl: calcUrl, shareUrl: null },
        links,
      };
    }
    ({ birthDate, birthTime: time, zone: timeZone } = figure);
  } else {
    birthDate = args.birthDate!;
    const parsed = parseCivilDate(birthDate);
    if (!parsed || parsed.year < 1800 || parsed.year > 2199) throw new RangeError('birthDate must be a real date from 1800 to 2199.');
    if (args.time !== undefined && !parseCivilTime(args.time)) throw new RangeError('time must be HH:MM, such as 09:15.');
    time = args.time ?? null;
    timeZone = args.zone ?? null;
    // Keep full longitude precision for the birthplace clock resolver so pre-standard-time LMT gaps match /year-score/.
    longitude = args.longitude;
    placed = args.latitude !== undefined && longitude !== undefined;
  }
  if (start < birthDate) throw new RangeError('from is before the birth date; there is no chart to meet yet.');
  const timeKnown = time !== null;
  const under18 = isUnderAge(birthDate, earliestToday(now), 18);
  const guard = (text: string) => softenHealth(under18 ? softenMinorServer(text) : text);
  const { utc, clockLimit } = await resolveBirthReadingSkipped(birthDate, time, timeZone, clock, longitude);
  if (clockLimit) limits.push(clockLimit);
  if (under18) limits.push(MINOR_NOTE);
  const { natal } = natalPointsAt(utc, timeKnown);
  const sun = settledSun(birthDate, utc, timeKnown, timeZone, clock, longitude);
  const longitudeAt = cachedLongitude((body: SlowPlanet, date: Date) => bodyLongitude(body, date));
  const year = scoreFrom(natal, startDate, longitudeAt);
  // Without a birth time the score can move with the hour of birth: five charts across the birth day, sharing the slow planets' pass.
  const scoreRange = timeKnown ? null : birthDayRange(natal, (at) => natalPointsAt(at, false).natal, await untimedDayEnds(birthDate, timeZone, utc, clock, longitude), longitudeAt, startDate);
  const reading = yearReading(year, guard);
  const exact = exactPasses(natal, year);
  if (!timeKnown) limits.push(figure ? 'No published birth time, so the chart is cast for noon on the birthplace clock and the Moon is left out.' : untimedScoreNote(scoreRange));
  if (!timeZone && !figure) limits.push('No time zone was given, so the birth is placed at noon UTC.');
  limits.push('The score reads Jupiter, Saturn, Uranus, Neptune and Pluto against the Sun, Moon, Mercury, Venus and Mars. Fast planets and eclipses are left out.');
  if (figure?.note) limits.push(figure.note);
  if (figure) limits.push(FIGURE_NOTE);
  const alternates = [];
  for (const alternate of figure?.alternateBirthDates ?? []) {
    const altUtc = await birthInstant(alternate.date, null, figure!.zone, clock);
    const altYear = scoreFrom(natalPointsAt(altUtc, false).natal, startDate);
    alternates.push({ birthDate: alternate.date, score: altYear.score, label: yearReading(altYear).tier.label });
  }
  const detail = readingDetail({ hasDate: true, hasTime: timeKnown, hasPlace: placed });
  // A named figure gets neutral words (ZOD-12): the figure's tier summary, months as numbers only, and drivers by
  // title and tone with the name in place of "your", never the reader's month and transit sentences.
  const pick = (month: typeof reading.best) => (month && figure ? { ...month, line: `${month.name}: ${month.score.toFixed(1)}/10.` } : month);
  // A person's own year names its strongest and most demanding months in the summary too, so a balanced year reads as
  // the shape it has. A named figure keeps the tier summary alone (ZOD-12).
  const contrast = !figure && reading.best && reading.hardest && reading.best.month !== reading.hardest.month
    ? ` ${reading.best.name} is the year's strongest month and ${reading.hardest.name} its most demanding, so lean into the first and pace yourself through the second.`
    : '';
  return {
    data: {
      status: 'found',
      subject: { kind: figure ? 'person' : 'self', name: figure?.name ?? null, description: figure?.description ?? null, sun, timeKnown },
      from: year.from,
      to: year.to,
      score: year.score,
      label: reading.tier.label,
      summary: figure ? figureTierSummary(reading.tier.key) : guard(`${reading.tier.summary}${contrast}`),
      best: pick(reading.best),
      hardest: pick(reading.hardest),
      drivers: reading.drivers.map((driver, index) => ({
        planet: driver.planet, aspect: driver.aspect, point: driver.point, tone: driver.tone, share: driver.share,
        title: figure ? figureDriverTitle(driver.title, figure.name) : driver.title,
        line: figure ? `${figureDriverTitle(driver.title, figure.name)}: ${driver.tone}.` : driver.line,
        inOrb: driver.inOrbFrom === driver.inOrbTo ? dayName(driver.inOrbFrom) : `${dayName(driver.inOrbFrom)} to ${dayName(driver.inOrbTo)}`,
        exact: exact[index],
      })),
      months: reading.months.map((month) => ({ month: month.month, score: month.score })),
      scoreRange,
      alternates,
      confidence: readingConfidence(detail),
      confidenceLabel: readingConfidenceLabel(detail),
      sources: figure?.sources ?? [],
      limits,
      under18,
      // A directory figure's own page when PUBLIC_YEAR_PEOPLE_ENABLED is on; else the calculator when PUBLIC_YEAR_SCORE_ENABLED is on, else null.
      pageUrl: figure && peoplePageOn ? `${origin}${yearPersonPath(figure.slug)}` : calcUrl,
      // A figure's card is scored for the month on the server, so it matches the figure's page; a person's own, from this answer.
      shareUrl: figure
        ? (peoplePageOn && start === yearPageStart(now) ? figureYearScoreShareUrl(origin, figure.slug, start.slice(0, 7)) : null)
        : (pageOn ? yearScoreShareUrl(origin, { sun, score: year.score }) : null),
    },
    links: figure && peoplePageOn ? [{ title: `${figure.name}'s year ahead on Zodiacs`, url: `${origin}${yearPersonPath(figure.slug)}` }, ...links] : links,
  };
}

/**
 * find_good_days: the best days in a window of up to a year for one goal, by the traditional rules of electional
 * astrology, with a plain one-line reason for each and the days to avoid. Offered only where
 * ZODIACS_GOOD_DAYS_ENABLED=1 joins the occasion and coverage switches, last in tools/list.
 *
 * The answer is computed by the site's own code (src/lib/good-days/find.ts, the module the /good-days/ page runs in
 * the browser) and pre-written sentences: no language model is called. It gives astrology's traditional reading of
 * each day plainly, money, career and legal themes included, and never a price or market call, medical timing or a
 * legal outcome; there is no procedure goal, and a medical one gets NO_MEDICAL_TIMING. A birth date, if the person
 * gives one, adds their own chart for this one call; it is never stored, logged, returned or put in a link. A birth
 * date under 13 is refused before anything is worked out (tools.ts, childBirthDateRefusal, and the finder itself), and
 * a relationship or wedding reading is refused for one under 18. Pure: no network, storage or logging.
 */
import { z } from 'zod';
import { GOAL_RULES, GOOD_DAYS_NOTE, GOOD_DAY_GOALS } from '../../lib/good-days/goals';
import { GOOD_DAYS_DEFAULT_COUNT, GOOD_DAYS_DEFAULT_DAYS, GOOD_DAYS_FIRST, GOOD_DAYS_LAST, GOOD_DAYS_MAX_COUNT, GOOD_DAYS_MAX_DAYS, findGoodDays, longDay, type GoodDaysClock } from '../../lib/good-days/find';
import { SIGNS } from '../../lib/signs';
import { readingConfidence, readingConfidenceLabel, readingDetail } from '../reading-confidence';
import { skippedTimeNoteFor, type ResolvedWall } from '../clock-notes';

const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,3}$/;
const DATE = /^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$/;
const zone = z.string().min(1).max(64).regex(ZONE_PATTERN);

export const goodDaysInput = z.strictObject({
  goal: z.enum(GOOD_DAY_GOALS).describe('What the day is for: launch (launching something new), contract (signing a contract), move (moving home), relationship (starting a relationship), travel (setting out on a journey), job (starting a new job) or wedding. Zodiacs gives no timing for surgery, medical procedures or treatment.'),
  from: z.string().regex(DATE).optional().describe("The first day to search, such as 2027-03-01, on the person's clock. Leave it out for today."),
  to: z.string().regex(DATE).optional().describe(`The last day to search, at most ${GOOD_DAYS_MAX_DAYS} days in all (about twelve months), from ${GOOD_DAYS_FIRST} to ${GOOD_DAYS_LAST}. Leave it out for ${GOOD_DAYS_DEFAULT_DAYS} days from from.`),
  zone: zone.optional().describe("The person's time zone, such as Europe/London, so days and times are on their clock. Without it, UTC."),
  count: z.number().int().min(1).max(GOOD_DAYS_MAX_COUNT).optional().describe(`How many best days to return: ${GOOD_DAYS_DEFAULT_COUNT} unless given, at most ${GOOD_DAYS_MAX_COUNT}.`),
  birthDate: z.string().regex(DATE).optional().describe("Optional: the person's own birth date, such as 1994-05-14, only if they ask for their own chart to be included. Used for this answer only, never stored. Never send a child's birth date."),
  birthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional().describe('Optional: the birth time on the birthplace clock, only if the person knows it. Never guess it. Needs birthDate and birthZone.'),
  birthZone: zone.optional().describe("Optional: the birthplace's time zone, such as America/New_York. Needs birthDate."),
}).superRefine((args, context) => {
  if (args.birthTime !== undefined && args.birthZone === undefined) context.addIssue({ code: 'custom', message: 'A birth time needs its birthplace time zone (birthZone).' });
  if ((args.birthTime !== undefined || args.birthZone !== undefined) && args.birthDate === undefined) context.addIssue({ code: 'custom', message: 'A birth time or birthplace time zone needs the birth date.' });
});
export type GoodDaysToolInput = z.infer<typeof goodDaysInput>;

const signSlug = z.enum(SIGNS.map((sign) => sign.slug) as [string, ...string[]]);
export const goodDaysData = z.object({
  goal: z.enum(GOOD_DAY_GOALS),
  goalLabel: z.string(),
  /** The first and last day searched, on the person's clock, and how many days that is. */
  from: z.string(),
  to: z.string(),
  days: z.number().int().min(1).max(GOOD_DAYS_MAX_DAYS),
  zone: z.string(),
  /** request: the call named a zone. assistant: the host shared one. default: UTC was assumed, and message says so. */
  zoneSource: z.enum(['request', 'assistant', 'default']),
  /** The best days, highest rated first, at least two days apart where the window allows. */
  best: z.array(z.object({
    date: z.string(),
    /** Such as Tue 12 Jan 2027. */
    label: z.string(),
    /** 0 to 100, astrology's traditional reading of the day for the goal. */
    score: z.number().int().min(0).max(100),
    verdict: z.string(),
    /** One plain line: the day's strongest reasons, then, after "But", its heaviest caution when one of ten points or more holds it back. */
    reason: z.string(),
    /** Every reason found, strongest first. */
    factors: z.array(z.string()),
    /** Void-of-course Moon periods that touch the day's waking hours (08:00 to 20:00), on the person's clock. */
    voidOfCourse: z.array(z.object({ from: z.string(), to: z.string() })),
    confidenceLabel: z.string(),
  })).max(GOOD_DAYS_MAX_COUNT),
  /** Days tradition would avoid for the goal, in date order, each with its one-line reason. */
  avoid: z.array(z.object({ date: z.string(), label: z.string(), score: z.number().int().min(0).max(100), reason: z.string() })),
  /** Retrograde periods of the planets the goal is read against, and eclipses, that touch the window. */
  periods: z.array(z.object({ kind: z.enum(['mercury-retrograde', 'venus-retrograde', 'mars-retrograde', 'eclipse']), from: z.string(), to: z.string(), line: z.string() })),
  /** With a birth date: the natal Sun sign (null when the Sun changed sign on an untimed day of birth). Nothing else about the birth is returned. */
  personal: z.object({ sun: signSlug.nullable(), timeKnown: z.boolean() }).nullable(),
  confidence: z.number().int().min(40).max(95),
  confidenceLabel: z.string(),
  /** The goal's own line: what tradition reads into its best days, and what it leaves to the person. */
  care: z.string(),
  /** What the answer leaves out or assumes, in plain sentences; null when there is nothing to add. */
  message: z.string().nullable(),
  /** The /good-days/ page; null while the website's page is switched off (PUBLIC_GOOD_DAYS_ENABLED). */
  pageUrl: z.url().nullable(),
  note: z.literal(GOOD_DAYS_NOTE),
  /** 0.7.2: the best day in one line, when it is a clearly good one (../answer-delight.ts, goodDaysHeadline). */
  headline: z.string().optional(),
});
export type GoodDaysData = z.infer<typeof goodDaysData>;

export interface GoodDaysOptions {
  zone: string;
  zoneSource: GoodDaysData['zoneSource'];
  /** Today on the person's clock, YYYY-MM-DD, for the default search window. */
  today: string;
  /** Calendar date for age checks (UTC-12 earliestToday so no one passes early). Defaults to today. */
  ageToday?: string;
  origin: string;
  /** Whether /good-days/ is switched on (PUBLIC_GOOD_DAYS_ENABLED=1). Defaults to true for direct callers. */
  pageOn?: boolean;
  /** The hosted boundary's event-search admission: a year of days is an event search. */
  allowEvents?: () => Promise<'allowed' | 'limited' | 'unavailable'>;
}

/** The site's clock, which also says how it read a wall time (its offset and flags), for the skipped-time note. */
export interface GoodDaysToolClock extends GoodDaysClock {
  resolveLocalToUtc(date: string, time: string, timeZone: string): ResolvedWall & { flags: readonly string[] };
}

export async function getGoodDays(args: GoodDaysToolInput, clock: GoodDaysToolClock, options: GoodDaysOptions): Promise<{ data: GoodDaysData; links: { title: string; url: string }[] } | { refused: 'rate-limited' | 'rate-limit-unavailable' }> {
  if (options.allowEvents) {
    const verdict = await options.allowEvents();
    if (verdict !== 'allowed') return { refused: verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable' };
  }
  const result = await findGoodDays({
    goal: args.goal, from: args.from, to: args.to, zone: options.zone, today: options.today,
    ...(options.ageToday ? { ageToday: options.ageToday } : {}),
    ...(args.count !== undefined ? { count: args.count } : {}),
    birth: args.birthDate ? { date: args.birthDate, ...(args.birthTime ? { time: args.birthTime } : {}), ...(args.birthZone ? { zone: args.birthZone } : {}) } : null,
  }, clock);
  const detail = readingDetail({ hasDate: true, hasTime: false, hasPlace: false });
  const label = readingConfidenceLabel(detail);
  const messages = result.messages.filter((line) => !(options.zoneSource !== 'default' && line.startsWith('Days and times are in UTC')));
  // A birth time the birthplace clock skipped is read at the same moment on the new clock, and said (../clock-notes.ts).
  if (args.birthDate && args.birthTime && args.birthZone) {
    await clock.prepareLocalTime(args.birthDate, args.birthZone);
    const skipped = skippedTimeNoteFor(args.birthDate, args.birthTime, clock.resolveLocalToUtc(args.birthDate, args.birthTime, args.birthZone));
    if (skipped) messages.unshift(skipped);
  }
  if (options.zoneSource === 'default' && !messages.some((line) => line.startsWith('Days and times are in UTC'))) messages.push('Days and times are in UTC because no time zone was given.');
  const pageUrl = options.pageOn !== false ? `${options.origin}/good-days/` : null;
  // "Tradition" is said once in the best days' factors and once in the days to avoid, in the order they are read.
  const factors = traditionOnce(result.best.flatMap((day) => day.factors.map(moonSignWords)));
  const avoidReasons = traditionOnce(result.avoid.map((day) => moonSignWords(day.reason)));
  let read = 0;
  const data: GoodDaysData = {
    goal: result.goal, goalLabel: result.goalLabel, from: result.from, to: result.to, days: result.days,
    zone: options.zone, zoneSource: options.zoneSource,
    best: result.best.map((day) => {
      const own = factors.slice(read, (read += day.factors.length));
      const reason = moonSignWords(day.reason);
      return { ...day, factors: own, reason: result.goal === 'relationship' ? withMercuryRetrograde(reason, day.date, own, result.periods) : reason, confidenceLabel: label };
    }),
    avoid: result.avoid.map((day, index) => ({ ...day, reason: avoidReasons[index] })),
    periods: result.periods.map(periodWords),
    personal: result.personal,
    confidence: readingConfidence(detail),
    confidenceLabel: label,
    care: result.care,
    message: messages.length ? messages.join(' ') : null,
    pageUrl,
    note: GOOD_DAYS_NOTE,
  };
  const links = [
    ...(pageUrl ? [{ title: 'Find good days on Zodiacs', url: pageUrl }] : []),
    { title: 'Void-of-course Moon calendar', url: `${options.origin}/void-of-course-moon/` },
    { title: 'Retrogrades', url: `${options.origin}/retrogrades/` },
    { title: 'Eclipses', url: `${options.origin}/eclipses/` },
    { title: 'How we calculate', url: `${options.origin}/methodology/` },
  ];
  return { data, links };
}

/**
 * What tradition reads in each sign the launch goal favours for the Moon. GOAL_RULES gives the goal one phrase for all
 * of them ("bold and lasting"), which reads wrong for Taurus or Cancer; the hosted answers name each sign's own. The
 * site and its panel keep GOAL_RULES as it is.
 */
const LAUNCH_MOON: Readonly<Record<string, string>> = {
  Aries: 'bold, for a quick and decisive start',
  Taurus: 'steady, for a start meant to last',
  Cancer: 'protective, for a start that is well looked after',
  Leo: 'confident, for a start made in plain view',
  Sagittarius: 'hopeful, for a start that aims wide',
};

/** A good-day line with each favoured Moon sign's own words, read as a sentence ("Taurus is a sign that tradition reads as"). */
export function moonSignWords(text: string): string {
  return text
    .replace(/\b(Aries|Taurus|Cancer|Leo|Sagittarius)(,| is) a sign tradition reads as bold and lasting for a start/gu, (_match, name: string, joint: string) => `${name}${joint} a sign tradition reads as ${LAUNCH_MOON[name]}`)
    .replace(/ is a sign tradition (reads|sets)/gu, ' is a sign that tradition $1');
}

/**
 * The finder's sentences say "tradition" in nearly every line. Read in a list, the first line that says it keeps it,
 * and each later one says the same thing without it: "a sign tradition reads as warm" reads "a sign read as warm".
 */
const TRADITION_AGAIN: readonly (readonly [RegExp, string])[] = [
  [/, the phase tradition prefers /gu, ', the phase preferred '],
  [/, a phase tradition sets aside /gu, ', a phase set aside '],
  [/: tradition waits for the first crescent before a beginning\./gu, ': a beginning waits for the first crescent.'],
  [/: tradition saves it for finishing rather than starting\./gu, ': a time for finishing rather than starting.'],
  [/; tradition prefers a waning Moon /gu, '; a waning Moon is preferred '],
  [/\ba sign (?:that )?tradition reads as /gu, 'a sign read as '],
  [/\ba sign (?:that )?tradition sets aside /gu, 'a sign set aside '],
  [/: tradition keeps important beginnings (away from|clear of) /gu, ': important beginnings are kept $1 '],
  [/, as tradition prefers /gu, ', as preferred '],
  [/, when tradition says new beginnings drift\./gu, ', when new beginnings are said to drift.'],
  [/; tradition would begin outside those hours\./gu, '; better to begin outside those hours.'],
  [/, a supportive contact tradition welcomes /gu, ', a supportive contact '],
  [/, a contact tradition reads as /gu, ', a contact read as '],
  [/, which tradition reads as /gu, ', read as '],
  [/: a day tradition reads as /gu, ': a day read as '],
];
const SAYS_TRADITION = /\btradition\b/u;

/** Lines in the order they are read, with "tradition" kept in the first that says it and reworded out of the rest. */
export function traditionOnce(lines: readonly string[]): string[] {
  let said = false;
  return lines.map((line) => {
    if (!SAYS_TRADITION.test(line)) return line;
    if (!said) { said = true; return line; }
    return TRADITION_AGAIN.reduce((out, [pattern, words]) => out.replace(pattern, words), line);
  });
}

/**
 * A relationship day's one-line reason with Mercury's retrograde named when the day falls in it and the line does not
 * say so: a first date or a first conversation is where slow replies and second thoughts show.
 */
export function withMercuryRetrograde(reason: string, date: string, factors: readonly string[], periods: readonly { kind: string; from: string; to: string }[]): string {
  if (/\bMercury\b/u.test(reason)) return reason;
  const retrograde = factors.some((factor) => factor.startsWith('Mercury is retrograde'))
    || periods.some((period) => period.kind === 'mercury-retrograde' && period.from <= date && date <= period.to);
  return retrograde ? `${reason} Mercury is retrograde that day, so allow for slow replies and second thoughts.` : reason;
}

/** What tradition reads in a retrograde during the window, said once and plainly. */
const RETROGRADE_MEANING: Readonly<Record<string, string>> = {
  Mercury: 'Tradition reads a Mercury retrograde as a time of delays and second thoughts in plans, messages and paperwork.',
  Venus: 'Astrology traditionally cautions against new commitments while Venus is retrograde.',
  Mars: 'Tradition reads a Mars retrograde as a time to hold back on decisive moves.',
};

/**
 * A retrograde period's line in plain words: when it turns within the window, or that it runs on past either end,
 * rather than "from 10 January 2027 to 10 January 2027 (it carries on after this window)". Eclipses are unchanged.
 */
export function periodWords<P extends { kind: string; from: string; to: string; line: string }>(period: P): P {
  const planet = /^(mercury|venus|mars)-retrograde$/u.exec(period.kind)?.[1];
  if (!planet) return period;
  const name = planet.charAt(0).toUpperCase() + planet.slice(1);
  const before = period.line.includes('(it began before this window)');
  const after = period.line.includes('(it carries on after this window)');
  const from = longDay(period.from);
  const to = longDay(period.to);
  const span = before && after ? `${name} is retrograde for the whole of this window.`
    : before ? `${name} is already retrograde when this window opens and turns direct on ${to}.`
      : after ? `${name} turns retrograde on ${from} and is still retrograde when this window closes.`
        : period.from === period.to ? `${name} is retrograde on ${from}.`
          : `${name} turns retrograde on ${from} and direct on ${to}.`;
  return { ...period, line: `${span} ${RETROGRADE_MEANING[name]}` };
}

/** For the description and get_capabilities: the window the finder covers, in words. */
export const GOOD_DAYS_SPAN = `${longDay(GOOD_DAYS_FIRST)} to ${longDay(GOOD_DAYS_LAST)}`;
/** Each goal's label, for the site picker and tests. */
export const GOOD_DAY_LABELS = Object.fromEntries(GOOD_DAY_GOALS.map((goal) => [goal, GOAL_RULES[goal].label]));

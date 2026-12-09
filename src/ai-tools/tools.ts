// First: the tools calculate on JPL DE440 wherever they run (src/lib/engine/server-de440.mjs).
import '../lib/engine/server-de440.mjs';
import { MOMENT_CHART_TOOL, MOMENT_ROUTING } from './features/moment-chart-contract';
import { moonPhase } from '@zodiacs/engine';
import { eventTimes, localIso, moonPhaseLabel } from './clear-time';
import { createLocalTimeModule } from '../../api/_compute/local-time.mjs';
import { ComputeApiError } from '../lib/compute-api/errors';
import { BUDGETS, EPOCH, EVENT_KINDS } from '../lib/compute-api/constants';
import { computeEvents, computePositions, computeSkyFact, refuseSplitDay } from '../lib/compute-api/endpoints';
import { BACKEND, engineStatements } from '../lib/compute-api/receipt';
import { parseEventsRequest, parsePositionsRequest, parseSkyFactRequest, zoneAt } from '../lib/compute-api/validate';
import type { LocalTimeModule } from '../lib/compute-api/local-time';
import { isFixedOffsetZone } from '../lib/time/fixed-zones';
import { parseCivilDate } from '../lib/time/civil-date';
import { OCCASION_MAX_YEAR, OCCASION_MIN_YEAR, occasionCard, validOccasionDate } from '../lib/occasions/card';
import { BIRTH_OCCASIONS } from '../lib/occasions/saved-path';
import { MILESTONE_WORDS, milestoneCard } from '../lib/occasions/milestone-card';
import type { Milestone } from '../lib/occasions/milestones';
import { compatibilityAgeRefusal, compatibilityMissing, computeCompatibility } from './features/compatibility';
import { findChartTwins, getFamousChart } from './features/people';
import { getBirthday, getSkyCalendar } from './features/birthday';
import { rateOccasionDate } from '../lib/occasions/date-score';
import { guardPersonalWeek, personalWeek } from './features/personal-week';
import { bestDays, type BestDays } from '../lib/occasions/best-dates';
import { occasionShareUrl } from '../lib/share-results';
import { milestoneShareUrl } from './share-links';
import { NATAL_MAX_YEAR, NATAL_MIN_YEAR, getNatalChart, natalChartInputWithHouses } from './features/natal-chart';
import { getHoroscopePeriod, type HoroscopeMonths } from './features/horoscope-period';
import { getChineseZodiac } from './features/chinese-zodiac';
import { getPersonalTransits } from './features/personal-transits';
import { explainAstrology } from './features/explain';
import { searchSkyEvents } from './features/sky-events';
import { getYearScore } from './features/year-score';
import { getSolarReturn } from './features/solar-return';
import { getNumerology } from './features/numerology';
import { getGoodDays } from './features/good-days';
import { drawTarotReading } from './features/tarot';
import { CONFIDENCE_MEANING, SERVER_MINOR_LOVE_NOTE, goodDaysPolicyRefusal, softenMinorServer } from './server-tone';
import { chooseSignMessage, distinctDailyReading, nextDayPreview, openableReadings } from './horoscope-variety';
import { delightAnswer, horoscopeExtras, withWelcome, type DelightContext } from './answer-delight';
import { searchesNextTurn, skyFactAlertLine, skyFactExtras, skyFactLinks, type SkyFactResult } from './features/sky-fact';
import { nextStation } from './features/sky-fact-station';
import { alertLine, skyAlert } from './sky-alerts';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';
import type { z } from 'zod';
import { AI_RESULT_SCHEMA, AI_TOOL_NAMES, AI_VERSION, ALL_AI_TOOL_NAMES, COVERAGE_TOOL_NAMES, INPUT_SCHEMAS, MAX_EVENT_DAYS, OCCASION_NOTE, OCCASION_TOOL_NAMES, ORIGIN, OUTPUT_SCHEMAS, PLACE_TOOL_NAMES, SKY_EVENTS_OUTPUT_SCHEMAS, SKY_EVENTS_TOOL_NAMES, NUMEROLOGY_TOOL_NAMES, TAROT_TOOL_NAMES, UNDER_13_REFUSAL, YEAR_SCORE_TOOL_NAMES, SOLAR_RETURN_TOOL_NAMES, inputSchemaFor, GOOD_DAYS_TOOL_NAMES, type AiToolName, type SolarReturnToolName, type CoverageToolName, type GoodDaysToolName, type NumerologyToolName, type TarotToolName, type PlaceToolName, type SkyEventsToolName, type YearScoreToolName } from './contracts';
import { isUnder13, isUnderAge, softenHealth } from './features/reading-guards';
import { earliestToday } from '../lib/birth-date-policy';
import { birthDateAgeGate, calendarDateCandidates } from './birth-date-age-gate';
import { friendlyArguments } from './friendly-input';
import { UNDER_13_SENTENCE as AGE_FIRST_UNDER_13 } from '../lib/good-days/find';
import { readingConfidence, readingConfidenceLabel, readingDetail } from './reading-confidence';
import { roundCoordinate, stripConsumerDashes } from './plain-text';
import { findBirthplace, type PlaceTable } from './features/birthplace';
import { HOROSCOPE_SIGNS, dateInZone, horoscopePanel, resolveHoroscope, softenMinorAnswer, softenMinorPanel, type HoroscopePanelData, type ZoneSource } from './horoscope/reading';
import type { HoroscopeWindow } from './horoscope/window';
import { castMomentChart } from './features/moment-chart';
import { PERSONAL_TOOL_NAMES, isPersonalTool, personalTool, type PersonalToolName } from './personal/registry';

export interface AiDependencies {
  /** Authenticated preview only; changes the declared privacy/limitations. */
  skyWatch?: boolean;
  localTime?: LocalTimeModule;
  now?: () => Date;
  /** The hosted boundary supplies both Firewall and atomic event admission. */
  allowEvents?: () => Promise<'allowed' | 'limited' | 'unavailable'>;
  /** The daily horoscope window; get_horoscope is offered only where it is supplied. */
  horoscopeWindow?: () => Promise<HoroscopeWindow>;
  /** The occasion tools (ZODIACS_OCCASIONS_ENABLED=1); off until their release. */
  occasions?: boolean;
  /** The 0.6.0 tools (ZODIACS_COVERAGE_ENABLED=1), offered only with the occasion tools. */
  coverage?: boolean;
  momentChart?: boolean;
  /**
   * search_sky_events, the natal chart's house system and nodes, and explain_astrology's event and house topics
   * (ZODIACS_SKY_EVENTS_ENABLED=1), in effect only with the coverage and occasion tools (skyEventsOn).
   */
  skyEvents?: boolean;
  /** get_year_score (ZODIACS_YEAR_SCORE_ENABLED=1), in effect only with the coverage and occasion tools (yearScoreOn). */
  yearScore?: boolean;
  /** get_year_score also takes a public figure (ZODIACS_YEAR_SCORE_PEOPLE_ENABLED=1); only with the Year Ahead Score switch in effect. */
  yearScorePeople?: boolean;
  /** get_solar_return (ZODIACS_SOLAR_RETURN_ENABLED=1), in effect only with the coverage and occasion tools (solarReturnOn). */
  solarReturn?: boolean;
  /** The site's /birthday-report/ page is live (PUBLIC_BIRTHDAY_REPORT_ENABLED=1), so get_solar_return may link to it. */
  birthdayReportPage?: boolean;
  /**
   * get_numerology (ZODIACS_NUMEROLOGY_ENABLED=1), in effect only with the coverage and occasion tools (numerologyOn).
   * Numerology is a separate tradition from astrology.
   */
  numerology?: boolean;
  /** find_good_days (ZODIACS_GOOD_DAYS_ENABLED=1), in effect only with the coverage and occasion tools (goodDaysOn). */
  goodDays?: boolean;
  /**
   * draw_tarot (ZODIACS_TAROT_ENABLED=1), in effect only with the coverage and occasion tools (tarotOn). Tarot is a
   * separate practice from astrology.
   */
  tarot?: boolean;
  /**
   * Whether the website's /tarot/ page is switched on (PUBLIC_TAROT_ENABLED exactly '1'). draw_tarot and
   * explain_astrology's tarot pointer link it only then: off, it is the 404 page, even with draw_tarot offered.
   */
  tarotPage?: boolean;
  /**
   * The personal tools (ZODIACS_PERSONAL_TOOLS_ENABLED=1, src/ai-tools/personal/registry.ts), in effect only with the
   * coverage and occasion tools (personalOn).
   */
  personal?: boolean;
  /**
   * Whether a website page or share route's own switch (its PUBLIC_*_ENABLED variable, exactly '1') is on.
   * Feature and personal tools link to gated pages and share cards only then; unset, they omit disabled destinations.
   */
  sitePageOn?: (flag: string) => boolean;
  /**
   * The site a gated tool's links go to when it is not zodiacs.org: the staging host the
   * call came in on, whose page switches sitePageOn and tarotPage read. Unset, ORIGIN.
   */
  siteOrigin?: string;
  /** The published monthly horoscopes (src/data/horoscope-months.json); get_horoscope_period needs it with the program and the window. */
  horoscopeMonths?: () => Promise<HoroscopeMonths>;
  /** The committed horoscope program (src/data/horoscope-program.json), for the yearly readings. */
  horoscopeProgram?: () => Promise<HoroscopeProgram>;
  /** save_to_zodiacs is offered (ZODIACS_ACCOUNTS_ENABLED=1 with the occasion tools); changes the declared privacy/limitations. */
  accounts?: boolean;
  /**
   * The GeoNames place index for find_birthplace. The host loads it beside the
   * function so the shared runtime does not carry the place names as copy.
   */
  placeTable?: () => Promise<PlaceTable>;
  /**
   * The site's current list of translated pages (src/data/ai-local-pages.json), read when a tool is called and sent
   * to the panel in the result's _meta, so the cards link to pages translated after they were built. Never shown to
   * the model as part of an answer, and never needed for one: without it a panel uses the list it was built with.
   */
  localPages?: () => Promise<unknown>;
}

/** Per-call facts from the host and results meant only for the panel. */
export interface AiCallContext {
  /** The time zone the assistant shares with the call, if any; validated before use. */
  hostZone?: string;
  /** Which assistant the call came through, added to zodiacs.org links as ?ref= so the site can count those visits. */
  ref?: 'chatgpt' | 'assistant';
  /** Set by get_horoscope: the selected sign's readings for the panel, never shown to the model. */
  horoscopePanel?: HoroscopePanelData;
  /** The opening's eligibility and public reading choices. No birth details go to a sign switch. */
  horoscopePicker?: { minor: boolean; requested: HoroscopePanelData['requested'] };
}

const PRIVACY_POLICY = 'https://zodiacs.org/privacy/';
/** With saving switched on (ZODIACS_ACCOUNTS_ENABLED=1), the one place a birth detail is kept: the person's own saved page. */
export const SAVED_PAGE_EXCEPTION = 'The only exception is a page a signed-in person chooses to save to their own account.';
const privacyWithBirthTools = (accounts: boolean) => `Public-sky tools and Sun-sign horoscopes need no birth details. The compatibility, occasion, chart-twin, birthday and milestone tools, and a personal weekly forecast in get_horoscope, take the dates you give for that answer only and save none of them. Zodiacs never stores or logs birth details. Links never carry a birth year, a birth time, a birthplace or the names you give; a birthday link carries only the month and day.${accounts ? ` ${SAVED_PAGE_EXCEPTION}` : ''} Ask before using someone else's birth details. The assistant provider can receive tool arguments and results. Hosted calculations run on Zodiacs infrastructure. Chart Studio calculates in the browser; only explicitly reviewed selections are sent to the assistant. Hosting-layer request metadata has a separate retention policy, set out in the privacy policy: ${PRIVACY_POLICY}. Links to zodiacs.org end in ?ref=chatgpt or ?ref=assistant so the site can count those visits; the page removes it as it opens.`;
const PRIVACY = `Public-sky tools and horoscopes need no birth details and save no request or result. The assistant provider can receive tool arguments and results. Hosted calculations run on Zodiacs infrastructure; the local developer server runs on its own machine. Chart Studio calculates in the browser; only explicitly reviewed selections are sent to the assistant, and downloaded records contain personal chart data. Hosting-layer request metadata has a separate retention policy, set out in the privacy policy: ${PRIVACY_POLICY}. Links to zodiacs.org end in ?ref=chatgpt or ?ref=assistant so the site can count those visits; the page removes it as it opens.`;
const methodLink = { title: 'How we calculate', url: `${ORIGIN}/methodology/` };
const moonLink = { title: 'Explore Moon phases', url: `${ORIGIN}/moon-phase/` };
/** The page get_sky_calendar points to, where the sky calendar is added to a calendar app. */
const calendarLink = { title: 'New and full Moons, eclipses and retrogrades in your calendar app', url: `${ORIGIN}/sky-calendar/` };
/** The daily horoscope email's sign-up on the sign's horoscope page (or the horoscopes page, to choose a sign). */
export function dailyEmailLink(origin: string, sign?: string): { title: string; url: string } {
  return sign
    ? { title: `The ${sign.charAt(0).toUpperCase()}${sign.slice(1)} horoscope by email each morning`, url: `${origin}/horoscopes/${sign}/#daily-email` }
    : { title: 'Your horoscope by email each morning', url: `${origin}/horoscopes/#daily-email` };
}
const LIMITS = { from: EPOCH.from, to: EPOCH.to, eventWindowDays: MAX_EVENT_DAYS, eventKinds: [...EVENT_KINDS], samples: BUDGETS['events.samples'], factSamples: BUDGETS['sky-fact.samples'] };

/** The zone's clock as ISO 8601 with its offset, 2026-11-10T15:35:46+07:00: a day-first date reads as another month in the United States. */
export function displayTime(utc: string, zone: string): string {
  return localIso(utc, zone);
}

function failure(tool: AiToolName, code: string, message: string, retryAfterSeconds?: number) {
  return stripConsumerDashes({ schema: AI_RESULT_SCHEMA, ok: false as const, tool, error: { code, message, ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }) } });
}

/** The compute API's sentence for a missing field (src/lib/compute-api/validate.ts), which names no field itself. */
const COMPUTE_REQUIRED = 'This field is required.';

/** A JSON Pointer as an assistant reads a field name: /sign is sign, /local/date is local.date, /bodies/2 is bodies[2]. */
function fieldName(pointer: string): string {
  return pointer.slice(1).split('/').map((part) => (/^\d+$/.test(part) ? `[${part}]` : part)).join('.').replace(/\.\[/g, '[');
}

/**
 * A compute API refusal with the field it refused named in the sentence, so an
 * assistant can correct the call: "sign is required." rather than "This field
 * is required.". The sentence is still fixed text plus the schema's own field
 * name, never a value from the request; one without a field stays as it is.
 */
export function namedRefusal(message: string, pointer: string | undefined): string {
  if (!pointer) return message;
  const field = fieldName(pointer);
  if (message === COMPUTE_REQUIRED) return `${field} is required.`;
  if (/^(?:Must|Each must) /.test(message)) return `${field} ${message.charAt(0).toLowerCase()}${message.slice(1)}`;
  return `${field}: ${message}`;
}

/** Whether the sky events switch is in effect: it joins the occasion and coverage switches, and alone changes nothing. */
export function skyEventsOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.skyEvents);
}

/** Whether the Year Ahead Score switch is in effect: like the sky events switch, it joins the occasion and coverage switches. */
export function yearScoreOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.yearScore);
}
/** Whether the numerology switch is in effect: it joins the occasion and coverage switches, and alone changes nothing. */
export function numerologyOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.numerology);
}

/** Whether get_year_score takes a public figure: its own switch, in effect only with the Year Ahead Score switch. */
export function yearScorePeopleOn(dependencies: AiDependencies): boolean {
  return yearScoreOn(dependencies) && !!dependencies.yearScorePeople;
}

/** Whether get_solar_return is offered: like the Year Ahead Score, it joins the occasion and coverage switches. */
export function solarReturnOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.solarReturn);
}

/** Whether the good days switch is in effect: it joins the occasion and coverage switches, and alone changes nothing. */
export function goodDaysOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.goodDays);
}

/** Whether the tarot switch is in effect: it joins the occasion and coverage switches, and alone changes nothing. */
export function tarotOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.tarot);
}

/** Whether the personal tools' switch is in effect: it joins the occasion and coverage switches, and alone changes nothing. */
export function personalOn(dependencies: AiDependencies): boolean {
  return !!(dependencies.occasions && dependencies.coverage && dependencies.personal);
}

/** The tools this server actually offers with these dependencies. */
export function offeredTools(dependencies: AiDependencies): AiToolName[] {
  const released: AiToolName[] = AI_TOOL_NAMES.filter((tool) => tool !== 'get_horoscope' || !!dependencies.horoscopeWindow);
  if (!dependencies.occasions) return released;
  if (!dependencies.coverage) return [...released, ...OCCASION_TOOL_NAMES];
  // The period horoscope reads the published months and the program alongside the daily window.
  const coverage = COVERAGE_TOOL_NAMES.filter((tool) => tool !== 'get_horoscope_period' || (!!dependencies.horoscopeWindow && !!dependencies.horoscopeMonths && !!dependencies.horoscopeProgram));
  // search_sky_events comes last, so the nineteen entries before it keep their places.
  // get_year_score comes after everything else, so every entry before it keeps its place.
  // get_numerology comes after get_solar_return, so every entry before it keeps its place.
  // find_good_days comes after them all, get_moment_chart after it, and draw_tarot last of these, so every entry before each keeps its place.
  // The personal tools come after everything else, so every entry before them keeps its place.
  return [...released, ...OCCASION_TOOL_NAMES, ...coverage, ...PLACE_TOOL_NAMES, ...(skyEventsOn(dependencies) ? SKY_EVENTS_TOOL_NAMES : []), ...(yearScoreOn(dependencies) ? YEAR_SCORE_TOOL_NAMES : []), ...(solarReturnOn(dependencies) ? SOLAR_RETURN_TOOL_NAMES : []), ...(numerologyOn(dependencies) ? NUMEROLOGY_TOOL_NAMES : []), ...(goodDaysOn(dependencies) ? GOOD_DAYS_TOOL_NAMES : []), ...(dependencies.momentChart ? [MOMENT_CHART_TOOL] as const : []), ...(tarotOn(dependencies) ? TAROT_TOOL_NAMES : []), ...(personalOn(dependencies) ? PERSONAL_TOOL_NAMES : [])];
}

const isCoverageTool = (tool: string): tool is CoverageToolName => (COVERAGE_TOOL_NAMES as readonly string[]).includes(tool);
const isPlaceTool = (tool: string): tool is PlaceToolName => (PLACE_TOOL_NAMES as readonly string[]).includes(tool);
export const isSkyEventsTool = (tool: string): tool is SkyEventsToolName => (SKY_EVENTS_TOOL_NAMES as readonly string[]).includes(tool);
export const isYearScoreTool = (tool: string): tool is YearScoreToolName => (YEAR_SCORE_TOOL_NAMES as readonly string[]).includes(tool);
export const isSolarReturnTool = (tool: string): tool is SolarReturnToolName => (SOLAR_RETURN_TOOL_NAMES as readonly string[]).includes(tool);
export const isNumerologyTool = (tool: string): tool is NumerologyToolName => (NUMEROLOGY_TOOL_NAMES as readonly string[]).includes(tool);
export const isGoodDaysTool = (tool: string): tool is GoodDaysToolName => (GOOD_DAYS_TOOL_NAMES as readonly string[]).includes(tool);
export const isTarotTool = (tool: string): tool is TarotToolName => (TAROT_TOOL_NAMES as readonly string[]).includes(tool);
/** What search_sky_events does, for get_capabilities. */
const SKY_EVENTS_TOOL_SUMMARY: Record<SkyEventsToolName, string> = {
  search_sky_events: 'eclipses, stations, sign changes, new and full Moons and void-of-course Moon periods, months or years ahead',
};
/** What each 0.6.0 tool does, for get_capabilities. */
const COVERAGE_TOOL_SUMMARY: Record<CoverageToolName, string> = {
  get_natal_chart: 'a birth chart readout',
  get_horoscope_period: 'monthly, yearly and weekly horoscopes from the published readings',
  get_chinese_zodiac: 'the Chinese zodiac',
  get_personal_transits: 'dated personal transits for up to 366 days or the year ahead',
  explain_astrology: 'explainers of astrology basics',
};

/** What a field must look like, for refusals that say how to fix it. */
const FIELD_FORMAT: Record<string, string> = {
  birthDate: 'a date such as 1994-05-14', birthTime: 'a time such as 09:15', birthZone: 'a time zone name such as America/New_York', date: 'a date such as 2026-12-01', from: 'a date such as 2026-11-01', to: 'a date such as 2026-12-01',
  time: 'a time such as 09:15', zone: 'a time zone name such as Europe/London', currentZone: 'a time zone name such as America/Mexico_City', place: 'plain text',
};

/** The birth years a tool takes, named when a date in the right form falls outside them (1799-05-03). */
const BIRTH_YEARS: Partial<Record<CoverageToolName | PlaceToolName | SkyEventsToolName | YearScoreToolName | SolarReturnToolName | NumerologyToolName | GoodDaysToolName | TarotToolName | PersonalToolName, string>> = {
  get_natal_chart: `${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}`,
  get_personal_transits: `${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}`,
  get_year_score: `${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}`,
  get_solar_return: `${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}`,
  get_numerology: '1800 to 2199',
};
/** Every personal tool takes a birth date in the natal chart's years. */
const birthYearsOf = (tool: CoverageToolName | PlaceToolName | SkyEventsToolName | YearScoreToolName | SolarReturnToolName | NumerologyToolName | GoodDaysToolName | TarotToolName | PersonalToolName) => (isPersonalTool(tool) ? `${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}` : BIRTH_YEARS[tool]);

/**
 * A 0.6.0 tool's refusal of arguments its schema does not accept, naming each field: "birthDate is required.",
 * "period must be one of: month, year, week.". The sentences are fixed text and the schema's own field names and
 * values; nothing from the request is repeated, so an unknown property's name never comes back. `schema` is the
 * tool's input schema in effect, its sky events form while that switch is on; an array item is named as kinds[0].
 */
export function coverageInputRefusal(tool: CoverageToolName | PlaceToolName | SkyEventsToolName | YearScoreToolName | SolarReturnToolName | NumerologyToolName | GoodDaysToolName | TarotToolName | PersonalToolName, input: unknown, schema: z.ZodType = INPUT_SCHEMAS[tool]) {
  const parsed = schema.safeParse(input ?? {});
  if (parsed.success) return null;
  const record = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  // Out-of-scope goals (medical, financial, gambling, election) get warm domain boundaries instead of the raw enum list.
  if (tool === 'find_good_days') {
    const policy = goodDaysPolicyRefusal(record.goal);
    if (policy) return failure(tool, 'invalid-request', policy);
  }
  const sentences = parsed.error.issues.map((issue: z.core.$ZodIssue) => {
    const field = issue.path.map((part) => (typeof part === 'number' ? `[${part}]` : String(part))).join('.').replace(/\.\[/gu, '[');
    if (issue.code === 'unrecognized_keys') return 'Leave out fields this tool does not take.';
    if (issue.code === 'custom' || !field) return issue.message;
    if (issue.path.length === 1 && record[field] === undefined) return `${field} is required.`;
    if (issue.code === 'invalid_value' && 'values' in issue) return `${field} must be one of: ${(issue.values as unknown[]).join(', ')}.`;
    if (issue.code === 'too_small' && 'minimum' in issue && issue.origin === 'number') return `${field} must be at least ${String(issue.minimum)}.`;
    if (issue.code === 'too_big' && 'maximum' in issue && issue.origin === 'number') return `${field} must be at most ${String(issue.maximum)}.`;
    if (issue.code === 'invalid_type' && issue.expected === 'number') return `${field} must be a number.`;
    if (issue.code === 'invalid_type' && issue.expected === 'int') return `${field} must be a whole number.`;
    if (field === 'birthDate' && birthYearsOf(tool) && typeof record.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(record.birthDate)) return `birthDate must be a date from ${birthYearsOf(tool)}, such as 1994-05-14.`;
    return `${field} must be ${FIELD_FORMAT[field] ?? 'in the documented form'}.`;
  });
  return failure(tool, 'invalid-request', [...new Set(sentences)].slice(0, 3).join(' '));
}

/** A computed instant as UTC and as the place's clock reads it. */
function clockTime(utc: string, zone: string | null) {
  // Built from parts: runtimes disagree on the punctuation of the joined string.
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone ?? 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(utc)).map((part) => [part.type, part.value]));
  const local = `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute}`;
  return { utc, local: zone ? local : `${local} UTC` };
}
const optionalClock = (utc: string | null, zone: string | null) => (utc ? clockTime(utc, zone) : null);

/** A birthday, a baby's arrival, or a coming of age: the date can be a birth date, so it stays out of every link (shared with the site's saves). */
export { BIRTH_OCCASIONS };

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const fieldOf = (value: unknown, key: string): unknown => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined);

/** The furthest any clock runs ahead of UTC (UTC+14), so no place has reached a later date. */
const LATEST_CLOCK_MS = 14 * 3_600_000;

/** How far behind this server's clock an instant may be and still be read as a check of right now (for skyAlert). */
const LIVE_CLOCK_GRACE_MS = 5 * 60_000;

/**
 * Today's date where a card's day is kept: in the time zone the call gives, else the one the assistant shares
 * (ChatGPT's user location), else the latest date anywhere. An unknown zone falls through to the next.
 */
function cardToday(now: Date, zones: readonly unknown[]): string {
  for (const zone of zones) if (typeof zone === 'string') { try { return dateInZone(now, zone); } catch { /* try the next */ } }
  return new Date(now.getTime() + LATEST_CLOCK_MS).toISOString().slice(0, 10);
}

/**
 * The birth dates a call carries: its birthDate, both people's in a comparison, and the days a birthday card can be
 * for once they have come, since a birthday on such a day can be a birth date: the card's date, and the latest day of
 * a best-day window that has begun, because the card then goes to a day in it. Whether a day has come is read on the
 * card's own clock, else the assistant's when the card names no place, else the clock furthest ahead, so a birthday
 * still to come is a day being planned.
 * A Chinese zodiac year alone, a birthday's month and day, and the dates of every other tool are not birth dates.
 * Read only to decide on the refusal below, never echoed, stored or logged.
 */
export function birthDatesIn(tool: AiToolName, args: unknown, now: Date, hostZone?: string): string[] {
  let dates: unknown[];
  if (tool === 'get_compatibility') dates = [fieldOf(fieldOf(args, 'a'), 'birthDate'), fieldOf(fieldOf(args, 'b'), 'birthDate')];
  else if (tool !== 'get_occasion_sky') dates = [fieldOf(args, 'birthDate')];
  else if (fieldOf(args, 'occasion') !== 'birthday') dates = [];
  else {
    // A place named without a zone may lie far from the person, so their shared zone is not the card's clock then.
    const today = cardToday(now, [fieldOf(args, 'zone'), fieldOf(args, 'place') === undefined ? hostZone : undefined]);
    const [date, from, to] = [fieldOf(args, 'date'), fieldOf(args, 'searchFrom'), fieldOf(args, 'searchTo')];
    // Use the oldest possible birthday only if every interpretation has already happened.
    // A window that has started can supply a birthday up to its end or the card's today.
    const pastDay = (days: string[]) => days.length && days.every(day => day <= today) ? days.sort()[0] : undefined;
    const starts = calendarDateCandidates(from);
    const ends = calendarDateCandidates(to);
    const windowDays: string[] = [];
    if (from === undefined) windowDays.push(...ends);
    else if (to === undefined) windowDays.push(...starts);
    else for (const start of starts) {
      for (const end of ends) {
        if (end < start) continue;
        windowDays.push(start > today ? start : end < today ? end : today);
      }
    }
    dates = [pastDay(calendarDateCandidates(date)), pastDay(windowDays)];
  }
  return dates.filter((date): date is string => typeof date === 'string');
}

/**
 * The hosted tools' refusal of a child's birth date, before anything is worked out: Zodiacs is not directed at
 * children under 13, so a call that carries a birth date less than 13 years before today, or one still to come, gets
 * the fixed refusal and no card, chart or reading. Null for every other call.
 *
 * "Today" is the calendar date at UTC-12, the earliest date anywhere on Earth, the same day the site's chart forms
 * use (../lib/birth-date-policy.ts). So nobody is accepted before their 13th birthday in any time zone; the UTC date
 * accepted a child west of UTC up to 12 hours early. The cost is the one the 9 November audit states: someone at
 * UTC+14 is accepted up to 26 hours after their 13th birthday begins.
 */
export function childBirthDateRefusal(tool: AiToolName, args: unknown, now: Date, hostZone?: string) {
  const today = earliestToday(now);
  const child = birthDatesIn(tool, args, now, hostZone).some(date => {
    if (!CIVIL_DATE.test(date)) return birthDateAgeGate(date, now) === 'UNDER_13';
    // Leave an unsupported year to the tool's date-range refusal.
    return Number(date.slice(0, 4)) <= NATAL_MAX_YEAR && isUnder13(date, today);
  });
  return child ? failure(tool, 'invalid-request', UNDER_13_REFUSAL) : null;
}

/**
 * The tools whose child refusal comes before any other sentence: every personal tool that takes a birth date (its
 * input names birthDate), so a call that carries a child's birth date, alone or with a birth time, zone, place or
 * field this tool cannot use, is refused for the age and is never asked for a birth time or birthplace. The hosted
 * server reads this set too (./server.ts, ./http.ts); every other tool keeps its replies.
 */
export const AGE_FIRST_TOOLS: ReadonlySet<string> = new Set<string>(PERSONAL_TOOL_NAMES.filter((name) => {
  const input = personalTool(name).input as { shape?: Record<string, unknown> };
  return input.shape !== undefined && 'birthDate' in input.shape;
}));

/**
 * The reply for a tool in AGE_FIRST_TOOLS before any other field is read, from the one age gate
 * (./birth-date-age-gate.ts): UNDER_13 gets the plain under-13 refusal (src/lib/good-days/find.ts), never the
 * birthday card wording of UNDER_13_REFUSAL; NEEDS_DATE gets the birth date asked for alone, "birthDate is required."
 * when it is missing and the date's form otherwise, never a birth time, zone or place; ADULT gets null, and the call
 * goes on, read as sent. The tool (executeAiTool) and the hosted server (./server.ts, and ./http.ts before the SDK's
 * schema check can name another field) reply with this.
 */
export function ageFirstRefusal(tool: AiToolName, args: unknown, now: Date) {
  const birthDate = fieldOf(args, 'birthDate');
  const gate = birthDateAgeGate(birthDate, now);
  if (gate === 'UNDER_13') return failure(tool, 'invalid-request', AGE_FIRST_UNDER_13);
  if (gate === 'NEEDS_DATE') return failure(tool, 'invalid-request', birthDate === undefined ? 'birthDate is required.' : `birthDate must be ${FIELD_FORMAT.birthDate}.`);
  return null;
}

/** The same decision before direct validation and when the hosted SDK rejects a call. */
export function priorityInputRefusal(tool: AiToolName, args: unknown, now: Date, hostZone: string | undefined, friendly: string | null, schema?: z.ZodType) {
  const birthDate = fieldOf(args, 'birthDate');
  if (tool === 'get_horoscope' && typeof birthDate === 'string' && CIVIL_DATE.test(birthDate) && !parseCivilDate(birthDate)) {
    return failure(tool, 'invalid-request', 'The birth date must be a real date from 1800 to 2199.');
  }
  const age = AGE_FIRST_TOOLS.has(tool) ? ageFirstRefusal(tool, args, now) : childBirthDateRefusal(tool, args, now, hostZone);
  if (age) return age;
  if (tool === 'get_compatibility') {
    const refusal = compatibilityAgeRefusal(birthDatesIn(tool, args, now), earliestToday(now));
    if (refusal) return failure(tool, 'invalid-request', refusal);
  }
  if (!friendly) return null;
  if (birthDate === undefined && schema) {
    const parsed = schema.safeParse(args);
    if (!parsed.success && parsed.error.issues.some(issue => issue.code === 'invalid_type' && issue.path.length === 1 && issue.path[0] === 'birthDate')) {
      return failure(tool, 'invalid-request', 'birthDate is required.');
    }
  }
  return failure(tool, 'invalid-arguments', friendly);
}

/**
 * The card page with its details after the #, as the site's own Copy link makes it. The page reads a
 * zone only with the place's coordinates, so a zone without them gets no link rather than one that
 * opens on a different card. A birthday, a baby's arrival, or a coming of age gets no card link: the
 * answer's links then give the occasions page, as the published description says to use when cardUrl is null.
 */
function occasionCardUrl(args: { occasion: string; date: string; time?: string; zone?: string; latitude?: number; longitude?: number; place?: string; names?: string }): string | null {
  if (BIRTH_OCCASIONS.has(args.occasion)) return null;
  if (args.zone && (args.latitude === undefined || args.longitude === undefined)) return null;
  const params = new URLSearchParams({ o: args.occasion, d: args.date });
  if (args.time) params.set('t', args.time);
  if (args.zone && args.latitude !== undefined && args.longitude !== undefined) {
    params.set('tz', args.zone);
    params.set('lat', roundCoordinate(args.latitude).toFixed(2));
    params.set('lon', roundCoordinate(args.longitude).toFixed(2));
  }
  return `${ORIGIN}/occasions/#${params.toString()}`;
}

/**
 * The Moon's phase reason, when its lit share rounds to 0% or 100%: "growing (0% full)" names a new Moon, and
 * "shrinking (100% full)" a full one, so the reason says that in words. The points it adds or takes are unchanged.
 */
export function moonPhaseReason(reason: string): string {
  const edge = /^The Moon is (growing|shrinking) \((0|100)% full\): (.+)$/u.exec(reason);
  if (!edge) return reason;
  const [, way, lit, meaning] = edge;
  const phase = lit === '0'
    ? (way === 'growing' ? 'The Moon has just turned new and is starting to grow' : 'The Moon is in its last dark hours before the new Moon')
    : (way === 'growing' ? 'The Moon is all but full and still growing' : 'The Moon has just turned full and is starting to wane');
  return `${phase}: ${meaning}`;
}

/**
 * A Pisces Moon's mood in the date rating, said as Pisces reads: the shared rating (../lib/occasions/date-score.ts)
 * gives every gentle Moon sign the same "warm, sociable mood", which fits Leo or Libra but not Pisces. The points it
 * adds are unchanged.
 */
export function moonMoodReason(reason: string): string {
  return reason === 'The Moon is in Pisces: a warm, sociable mood.' ? 'The Moon is in Pisces: a gentle, dreamy mood.' : reason;
}

/**
 * An occasion card's words where the Sun stays up, or down, all day: under the midnight sun the card never reads as
 * though the day ends in a sunset, and under the polar night never as though it had daylight. The title says which,
 * and the closing says what the Sun does there on that date.
 */
export function polarCardWords<T extends { title: string; closing: string }>(words: T, flags: readonly string[] | undefined): T {
  if (flags?.includes('sun-never-sets')) return { ...words, title: `${words.title}, under the midnight sun`, closing: `${words.closing} On this date the Sun stays above the horizon all night at this place.` };
  if (flags?.includes('sun-never-rises')) return { ...words, title: `${words.title}, in the polar night`, closing: `${words.closing} On this date the Sun stays below the horizon all day at this place.` };
  return words;
}

/** get_occasion_sky's one sentence for a day outside the engine's years or not on the calendar, whichever field it is in. */
export const OCCASION_DATE_RANGE = `Dates must be real dates from ${OCCASION_MIN_YEAR} to ${OCCASION_MAX_YEAR}, such as 2027-09-18.`;
/** The occasion's own refusals of such a day (../lib/occasions/card.ts and best-dates.ts), said as OCCASION_DATE_RANGE. */
const OCCASION_RANGE_REFUSAL = new RegExp(`real dates? from ${OCCASION_MIN_YEAR} to ${OCCASION_MAX_YEAR}\\.$`, 'u');

/** OCCASION_DATE_RANGE when a get_occasion_sky call's date or window is not a real date from 1800 to 2199, else null. */
export function occasionDateRefusal(input: unknown): string | null {
  for (const key of ['date', 'searchFrom', 'searchTo']) {
    const value = fieldOf(input, key);
    if (value !== undefined && (typeof value !== 'string' || !validOccasionDate(value))) return OCCASION_DATE_RANGE;
  }
  return null;
}

const MILESTONE_ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
/**
 * What each milestone is, in a clause: the answer's own words. The row states the age just before it, so the clause
 * names no age of its own: a Uranus opposition falls anywhere from 38 to 44 (births from 1900 to 2012).
 */
const MILESTONE_MEANING: Readonly<Record<Milestone['kind'], string>> = {
  'jupiter-return': 'Jupiter back where it was when you were born, as it is about every twelve years; astrologers read it as the start of a new twelve-year round',
  'saturn-return': 'Saturn back where it was at your birth, as it is about every 29 years; astrology reads it as a time to take stock and build what lasts',
  'uranus-opposition': 'Uranus opposite its place at your birth, once in a lifetime, around midlife; astrologers connect it with a wish to do something differently',
};

/**
 * A milestone's name as the answer gives it: which one, the age, its dates in words on the asked clock (UTC without
 * one) and what it means, so the answer reads without the ISO instants beside it. "Saturn return" stays the
 * milestone's kind; first, last and passes keep their instants for the panel and the card.
 */
export function milestoneName(milestone: Milestone, zone: string | null, withMeaning = true): string {
  const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone ?? 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
  const which = milestone.kind === 'uranus-opposition' ? '' : `${MILESTONE_ORDINALS[milestone.index - 1] ?? `Number ${milestone.index}`} `;
  const title = `${which}${MILESTONE_WORDS[milestone.kind].name}`;
  const span = milestone.passes.length > 1
    ? `from ${day(milestone.first)} to ${day(milestone.last)}, in ${milestone.passes.length} passes`
    : `on ${day(milestone.first)}`;
  return withMeaning ? `${title}, at age ${milestone.age}, ${span}: ${MILESTONE_MEANING[milestone.kind]}.` : `${title}, at age ${milestone.age}, ${span}.`;
}

function milestoneRow(milestone: Milestone, zone: string | null = null, withMeaning = true) {
  return { kind: milestone.kind, name: milestoneName(milestone, zone, withMeaning), index: milestone.index, age: milestone.age, first: milestone.first, last: milestone.last, passes: milestone.passes };
}

/** Each milestone's row, with what its kind means said on the first of that kind only. */
function milestoneRows(milestones: readonly Milestone[], zone: string | null) {
  const said = new Set<Milestone['kind']>();
  return milestones.map((milestone) => {
    const first = !said.has(milestone.kind);
    said.add(milestone.kind);
    return milestoneRow(milestone, zone, first);
  });
}
const occasionsLink = { title: 'Occasion cards on Zodiacs', url: `${ORIGIN}/occasions/` };

/** A Zodiacs page address (production or validated staging origin) with ?ref= added before any #, which the page reads and then removes. */
export function refUrl(url: string, ref: 'chatgpt' | 'assistant', siteOrigin?: string): string {
  const extra = siteOrigin ? siteOrigin.replace(/\/$/u, '') : undefined;
  if (!url.startsWith(`${ORIGIN}/`) && !(extra && url.startsWith(`${extra}/`))) return url;
  const hash = url.indexOf('#');
  const [base, fragment] = hash === -1 ? [url, ''] : [url.slice(0, hash), url.slice(hash)];
  return `${base}${base.includes('?') ? '&' : '?'}ref=${ref}${fragment}`;
}
/** Every page address in a result (fields named url or ending in Url, except feeds) with its ?ref= added. */
function withRef(value: unknown, ref: 'chatgpt' | 'assistant', siteOrigin?: string, key = ''): unknown {
  // A calendar feed is fetched by calendar apps, not visited, so its address stays as published.
  if (typeof value === 'string') return /(^url|Url)$/u.test(key) && key !== 'feedUrl' ? refUrl(value, ref, siteOrigin) : value;
  if (Array.isArray(value)) return value.map((item) => withRef(item, ref, siteOrigin));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, withRef(item, ref, siteOrigin, name)]));
  return value;
}

/** A feature's answer, or the plain message of the RangeError it refused the details with. */
async function feature<T>(run: () => Promise<T>): Promise<T | { failure: string }> {
  try { return await run(); } catch (error) {
    if (error instanceof RangeError) return { failure: error.message };
    throw error;
  }
}

/**
 * get_horoscope_period takes a sign as written ("Leo", "LEO", " leo "): it is lower-cased before validation, so the
 * published schema keeps its lower-case enum and any other value is refused as before. Since 0.7.2 every tool reads
 * its arguments this way and more (./friendly-input.ts); this stays for the callers that name it.
 */
export function normaliseCoverageInput(tool: AiToolName, input: unknown): unknown {
  if (tool !== 'get_horoscope_period' || !input || typeof input !== 'object' || Array.isArray(input)) return input;
  const sign = (input as Record<string, unknown>).sign;
  if (typeof sign !== 'string') return input;
  const lower = sign.trim().toLowerCase();
  return (HOROSCOPE_SIGNS as readonly string[]).includes(lower) ? { ...input, sign: lower } : input;
}

/**
 * A JSON-RPC tools/call message as each tool reads it, before the MCP SDK checks it against the tool's input schema
 * (./friendly-input.ts): dates with the month's name or the year first, 12-hour times and a list's values in any case
 * are put in the form the schema takes, in place. The schema is the tool's in effect (the sky events switch's wider
 * forms included); without one the published schema is read. Returns whether the arguments changed and, for a value
 * with no single reading (a date in numbers with the year last, a zone abbreviation), the sentence that refuses it.
 * Any other message, or a tool this server does not know, is left as it is.
 */
export function normaliseToolCall(message: unknown, schemaFor: (tool: AiToolName) => z.ZodType | undefined = (tool) => INPUT_SCHEMAS[tool as keyof typeof INPUT_SCHEMAS] as z.ZodType | undefined): { changed: boolean; refusal: string | null } {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return { changed: false, refusal: null };
  const { method, params } = message as Record<string, unknown>;
  if (method !== 'tools/call' || !params || typeof params !== 'object' || Array.isArray(params)) return { changed: false, refusal: null };
  const call = params as Record<string, unknown>;
  if (typeof call.name !== 'string') return { changed: false, refusal: null };
  let schema: z.ZodType | undefined;
  try { schema = schemaFor(call.name as AiToolName); } catch { schema = undefined; }
  if (!schema) return { changed: false, refusal: null };
  const friendly = friendlyArguments(call.arguments, schema);
  if (friendly.args === call.arguments) return { changed: false, refusal: friendly.refusal };
  call.arguments = friendly.args;
  return { changed: true, refusal: friendly.refusal };
}

/** A 0.6.0 tool's call as before 0.7.2, now read as every tool's is (normaliseToolCall). True when the arguments changed. */
export function normaliseCoverageCall(message: unknown): boolean {
  return normaliseToolCall(message).changed;
}

/** One typed operation per call. No network, persistence or logs; the horoscope window is read through its injected loader. */
export async function executeAiTool(tool: AiToolName, input: unknown, dependencies: AiDependencies, context: AiCallContext = {}) {
  // With the sky events switch on, the natal chart and the explainer take their wider forms (contracts.ts).
  const skyEvents = skyEventsOn(dependencies);
  // What people write, read in the form the tool's schema takes (./friendly-input.ts): a natural date, a 12-hour time,
  // a sign in capitals. A value with no single reading is refused below, after a child's birth date.
  let friendlyRefusal: string | null = null;
  try {
    const friendly = friendlyArguments(normaliseCoverageInput(tool, input), inputSchemaFor(tool, skyEvents, { yearScorePeople: yearScorePeopleOn(dependencies) }));
    input = friendly.args;
    friendlyRefusal = friendly.refusal;
  } catch { /* a tool this server does not know is refused below as before */ }
  let ownedLocalTime: ReturnType<typeof createLocalTimeModule> | undefined;
  const localTime = () => dependencies.localTime ?? (ownedLocalTime ??= createLocalTimeModule());
  const resolveZone = (name: string) => localTime().canonicalZoneName(name);
  // What an answer adds once calculated (./answer-delight.ts): its first line, the 48-hour sky alert, a next step and the welcome.
  const delight = (): DelightContext => ({
    offers: {
      horoscope: offeredTools(dependencies).includes('get_horoscope'), birthTools: !!dependencies.occasions, yearScore: yearScoreOn(dependencies), goodDays: goodDaysOn(dependencies),
      placeLookup: offeredTools(dependencies).includes('find_birthplace') && !!dependencies.placeTable, skyEvents,
      retrogradesForYou: offeredTools(dependencies).includes('get_retrograde_for_me'),
    },
    now: dependencies.now?.() ?? new Date(),
    origin: ORIGIN,
    startOfDay: async (date, zone) => { await localTime().prepareLocalTime(date, zone); return localTime().resolveLocalToUtc(date, '00:00', zone).utc; },
  });
  try {
    if ((OCCASION_TOOL_NAMES as readonly string[]).includes(tool) && !dependencies.occasions) return failure(tool, 'unavailable', 'This tool is not offered here.');
    if (((COVERAGE_TOOL_NAMES as readonly string[]).includes(tool) || isPlaceTool(tool) || isSkyEventsTool(tool) || isYearScoreTool(tool) || isSolarReturnTool(tool) || isNumerologyTool(tool) || isGoodDaysTool(tool) || tool === MOMENT_CHART_TOOL || isTarotTool(tool) || isPersonalTool(tool)) && !offeredTools(dependencies).includes(tool)) return failure(tool, 'unavailable', 'This tool is not offered here.');
    // get_year_score takes a public figure only with its people switch (contracts.ts, YEAR_SCORE_PEOPLE_INPUT).
    const switches = { yearScorePeople: yearScorePeopleOn(dependencies) };
    const inputSchema = inputSchemaFor(tool, skyEvents, switches);
    const validationTime = dependencies.now?.() ?? new Date();
    const priority = priorityInputRefusal(tool, input, validationTime, context.hostZone, friendlyRefusal, inputSchema);
    if (priority) return priority;
    if (isCoverageTool(tool) || isPlaceTool(tool) || isSkyEventsTool(tool) || isYearScoreTool(tool) || isSolarReturnTool(tool) || isNumerologyTool(tool) || isGoodDaysTool(tool) || isTarotTool(tool) || isPersonalTool(tool)) { const refusal = coverageInputRefusal(tool, input, inputSchema); if (refusal) return refusal; }
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
      // An occasion day outside 1800 to 2199, or not on the calendar, is named as such, the same way in every field.
      const range = tool === 'get_occasion_sky' ? occasionDateRefusal(input) : null;
      // check_sky_fact's refinement (contracts.ts) names the field a kind needs or does not take, in the words the compute
      // API's refusal used before it ("sign is required."), so a call that fails only that check is told which field.
      const fields = tool === 'check_sky_fact' && parsed.error.issues.every((issue) => issue.code === 'custom')
        ? [...new Set(parsed.error.issues.map((issue) => issue.message))].join(' ') : null;
      return failure(tool, 'invalid-request', range ?? fields ?? 'Zodiacs could not use those details. Check the sign, date or time zone and try again.');
    }
    // A schema can rewrite a birth date. Check that reading on the same clock as the input.
    const child = childBirthDateRefusal(tool, parsed.data, validationTime, context.hostZone);
    if (child) return AGE_FIRST_TOOLS.has(tool) ? failure(tool, 'invalid-request', AGE_FIRST_UNDER_13) : child;
    let data: unknown;
    let links: { title: string; url: string }[] = [methodLink];
    if (isPersonalTool(tool)) {
      // A personal tool: computed by its own module from the engine and pre-written wording, for this call only.
      const now = validationTime;
      // Personal tools also guard both representations immediately before running their calculation.
      const child = childBirthDateRefusal(tool, input, now, context.hostZone) ?? childBirthDateRefusal(tool, parsed.data, now, context.hostZone);
      if (child) return AGE_FIRST_TOOLS.has(tool) ? failure(tool, 'invalid-request', AGE_FIRST_UNDER_13) : child;
      const definition = personalTool(tool);
      const result = await feature(() => definition.run(definition.input.parse(input) as never, {
        now, localTime: localTime(), resolveZone: (name, pointer) => zoneAt(name, pointer, resolveZone), hostZone: context.hostZone, origin: dependencies.siteOrigin ?? ORIGIN,
        pageOn: definition.pageFlag === undefined || dependencies.sitePageOn?.(definition.pageFlag) === true,
        ...(dependencies.allowEvents ? { allowEvents: dependencies.allowEvents } : {}),
        ...(dependencies.placeTable ? { placeTable: dependencies.placeTable } : {}),
      }));
      if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
      if ('refused' in result) return failure(tool, result.refused, 'Zodiacs is busy. Try again in a minute.', result.refused === 'rate-limited' ? 60 : 300);
      ({ data, links } = result);
    } else switch (tool) {
      case 'open_chart_studio': {
        data = { title: 'Chart Studio', calculation: 'browser-local', initialChart: 'birth-details', sharing: 'user-reviewed-selection-only' };
        links = [{ title: 'Birth chart page on Zodiacs', url: `${ORIGIN}/birth-chart/` }];
        break;
      }
      case 'get_capabilities': {
        const statements = engineStatements();
        // The capabilities' tool list keeps the thirteen names its published schema allows; tools/list names the 0.6.0 tools.
        const offered = offeredTools(dependencies);
        const eclipseLine = skyEvents
          ? 'Eclipses are listed by search_sky_events, get_sky_calendar, get_horoscope_period and get_personal_transits (year-ahead). Exact aspects to a birth chart are listed by get_personal_transits. get_upcoming_events lists ingresses, stations and lunations over the next days or weeks; search_sky_events finds eclipses, stations, sign changes, new and full Moons and void-of-course Moon periods months or years ahead. No birth-time rectification, reminders or account access.'
          : dependencies.coverage
            ? 'Eclipses are listed by get_sky_calendar, get_horoscope_period and get_personal_transits (year-ahead). Exact aspects to a birth chart are listed by get_personal_transits. get_upcoming_events lists ingresses, stations and lunations. No birth-time rectification, reminders or account access.'
            : 'Eclipses are listed by get_sky_calendar. get_upcoming_events lists ingresses, stations and lunations, not eclipses or aspects. No birth-time rectification, reminders or account access.';
        // search_sky_events adds what it covers to the coverage statements, after the keys every other answer has.
        const skyEventsCoverage = skyEvents ? { skyEvents: 'search_sky_events gives eclipses from the eclipse table (2026 to 2030), sign changes of the Sun through Pluto from the ingress table, stations and new and full Moons from the engine for windows of up to two years, and void-of-course Moon periods under the rule of the void-of-course calendar (the last major aspect to the Sun or a planet through Pluto), with its times, up to 31 days at a time. Chiron\'s stations and sign changes, and Chiron in get_natal_chart, come from NASA JPL Horizons positions for 1800 to 2199; outside those years Chiron is left out.' } : {};
        // The welcome and three easy things to ask come first in coverage, for someone who opens with "hi" or "help".
        data = { name: 'Zodiacs', version: AI_VERSION, engine: BACKEND, tools: offered.filter((name) => (ALL_AI_TOOL_NAMES as readonly string[]).includes(name)), limits: LIMITS, conventions: statements.conventions, coverage: withWelcome({ ...statements.coverage, tools: offered.join(', '), eclipses: skyEvents ? 'search_sky_events lists the eclipses from 2026 to 2030; get_sky_calendar, get_horoscope_period and get_personal_transits year-ahead include eclipses. get_upcoming_events lists ingresses, stations and lunations.' : dependencies.coverage ? 'get_sky_calendar, get_horoscope_period and get_personal_transits year-ahead include eclipses. get_upcoming_events lists ingresses, stations and lunations.' : 'get_sky_calendar includes eclipses. get_upcoming_events lists ingresses, stations and lunations.', aspects: dependencies.coverage ? 'get_personal_transits lists exact aspects to a birth chart. get_upcoming_events does not search aspects.' : 'get_upcoming_events does not search aspects.', ...skyEventsCoverage }, delight().offers), privacy: dependencies.occasions ? privacyWithBirthTools(!!dependencies.accounts) : PRIVACY, limitations: ['Tropical geocentric positions; supported reference span is stated in each receipt.', 'Event completeness is tested, not proven. Budget exhaustion refuses the whole search.', eclipseLine, dependencies.occasions ? 'Horoscopes are dated Sun-sign readings for the day before, the day of and the day after the current edition; with a birth date, get_horoscope also gives a personal forecast for the week from the person’s own chart.' : 'Horoscopes are dated Sun-sign readings for the day before, the day of and the day after the current edition; they are not personal birth-chart forecasts.', 'Current means the server instant; daily sky files are separate noon-UTC snapshots.'] };
        if (dependencies.occasions) {
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ' The occasion, compatibility, chart-twin and birthday tools take dates, and birth dates with an optional time, time zone, place and first names, for one or two people; they calculate from them for that call and save none of it. The result goes to the assistant. Share links and card links leave out names and raw birth details, and coordinates in a link are rounded to two decimals. A birthday gets no card link and no share link, because that date can be a birth date. The famous-chart and sky-calendar tools need no personal details. Zodiacs is not directed at children under 13: its tools make no card, chart or reading from a birth date less than 13 years ago, or a birthday card for a day in those years.';
          capabilities.limitations.push('The occasion tools give the sky on a date, rate it from 0 to 100 by astrology\'s traditional reading, can rate every day in a window of up to 92 days and name the three best, and give the dates of astrology\'s life milestones; they do not guarantee how a day will go.');
          capabilities.limitations.push('Compatibility scores two charts by astrology\'s reading of their contacts; it does not guarantee how a relationship will go. Compatibility readings are for two adults: when either birth date is under 18 it gives no reading, and from 13 to 17 it points to a friendship reading of the two Sun signs instead. Famous charts, alone or compared with someone\'s own, cover only the people Zodiacs publishes, cast for local noon because their birth times are not on record.');
          if (!dependencies.coverage) capabilities.limitations.push('Which tool: what changes in the sky over a window, get_upcoming_events; subscribing in a calendar app, get_sky_calendar; one birthday, get_birthday; lifetime returns, get_life_milestones.');
        }
        if (dependencies.occasions && dependencies.coverage) {
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ' The natal chart, personal transit and Chinese zodiac tools take a birth date, with an optional time, time zone and coordinates for the first two, for that call only and save none of it; the period horoscope and explainer tools take no personal details.';
          if (skyEvents) capabilities.privacy += ' The sky events search takes no personal details.';
          if (numerologyOn(dependencies)) capabilities.privacy += ' The numerology tool takes a birth date and, if given, a name, for that call only: it returns neither, puts neither in a link and saves neither.';
          if (tarotOn(dependencies)) capabilities.privacy += ' The tarot draw takes no personal details and no question.';
          // The tools field's enum is the thirteen published names, so the 0.6.0 tools are named here, by their tools/list names.
          const added = [
            ...offeredTools(dependencies).filter(isCoverageTool).map((name) => `${name} (${COVERAGE_TOOL_SUMMARY[name]})`),
            ...offeredTools(dependencies).filter(isPlaceTool).map((name) => `${name} (a town or city name, with coordinates and a time zone for the chart tools)`),
          ];
          const listed = (data as { tools: string[] }).tools.length;
          // With the sky events switch, search_sky_events follows them in tools/list; it gives calculated dates, not readings.
          const skyTools = offeredTools(dependencies).filter(isSkyEventsTool).map((name) => `${name} (${SKY_EVENTS_TOOL_SUMMARY[name]})`);
          const skyLine = skyTools.length ? ` ${skyTools.join(', ')} ${skyTools.length > 1 ? 'are' : 'is'} also listed there: calculated dates with no reading and no confidence label.` : '';
          // The total counts every tool this connection offers (offeredTools), so it stays right as tools are added.
          capabilities.limitations.push(`Beyond the ${listed} in the tools field, tools/list offers ${added.slice(0, -1).join(', ')}${added.length > 1 ? ' and ' : ''}${added.at(-1)}. They give astrology's reading plainly, with a reading-confidence label on each forecast (how specific the details were, not the odds that an event happens), never a guarantee, and no health, financial or medical advice.${skyLine} Zodiacs offers ${offered.length} tools here in all, and coverage.tools names each one.`);
          capabilities.limitations.push(`Which tool: today, tomorrow or this week's general Sun-sign horoscope, get_horoscope; a month or a year, or the week's love or career readings together, get_horoscope_period; transits to a person's own chart or their year ahead, get_personal_transits; one birthday, get_birthday; lifetime returns, get_life_milestones; a chart read in the chat once a birth date is given, get_natal_chart, or open_chart_studio for the person to fill in;${offered.includes('find_birthplace') ? ' a town or city named instead of coordinates, find_birthplace;' : ''} what changes in the sky over a window, get_upcoming_events; subscribing in a calendar app, get_sky_calendar; a yes or no sky check, check_sky_fact; what a term means, whether two Sun signs are compatible, or two Sun signs as friends, explain_astrology.`);
          if (skyEvents) capabilities.limitations.push('Which tool for sky events: what changes in the sky over the next days or weeks (up to 92 days), get_upcoming_events; one kind of event months or years ahead, such as the next eclipses, a planet\'s next retrograde, when a planet changes sign, every full Moon next year or this week\'s void-of-course Moon periods, search_sky_events; eclipses, retrograde periods and Moons in a calendar app, get_sky_calendar; a yes or no check on one moment or day, check_sky_fact. In a birth chart, get_natal_chart gives the lunar nodes and Chiron, and takes houseSystem placidus for Placidus houses.');
          // Numerology is a separate tradition from astrology, and the line says so.
          if (dependencies.momentChart) capabilities.limitations.push(MOMENT_ROUTING);
          if (numerologyOn(dependencies)) capabilities.limitations.push(
            'get_numerology is listed in tools/list too: Pythagorean numerology (Life Path, Expression, Soul Urge, Personality and Personal Year) from a birth date and, if given, a name. Numerology is a separate tradition from astrology, with no planets or signs in it; its meanings are the tradition\'s reading of each number, with no reading-confidence label, and no price or investment calls, diagnoses, death predictions or legal verdicts.',
            'For a numerology reading, use get_numerology, not explain_astrology.',
          );
          // Tarot is a separate practice from astrology, and the line says so.
          if (tarotOn(dependencies)) capabilities.limitations.push('draw_tarot is listed in tools/list too: a fair, random tarot draw (one card, three cards or the Celtic Cross, upright or reversed) with Zodiacs\' own meanings. Tarot is a separate practice from astrology, with no planets or signs in it; each card is read as the tradition reads it, work, practical foundations, wellbeing and agreements included, with no reading-confidence label, no money, earnings or promotion forecasts, and no price or investment calls, diagnoses, death predictions or legal verdicts.');
        }
        if (goodDaysOn(dependencies)) {
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ' The good day finder takes a goal and dates, and, only if the person asks for their own chart to count, a birth date with an optional time and birthplace time zone, for that call only; it saves none of it and returns only the natal Sun sign.';
          capabilities.limitations.push('find_good_days (also listed in tools/list) ranks the days in a window of up to twelve months for a launch, a contract, a move, a relationship, travel, a new job or a wedding, by traditional electional astrology, and names the days to avoid. It gives no medical timing, no price calls and no legal outcomes, and it schedules nothing.');
        }
        if (personalOn(dependencies) && PERSONAL_TOOL_NAMES.length) {
          // The personal tools: what each does, and that none of them keeps the details it is given.
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ` The personal tools (${PERSONAL_TOOL_NAMES.join(', ')}) take a birth date, with an optional time, time zone and coordinates, and sometimes town or city names, for that call only; they save, log and count none of it, and no link they return carries a birth detail or a place.`;
          capabilities.limitations.push(`Personal tools, also listed in tools/list: ${PERSONAL_TOOL_NAMES.map((name) => `${name} (${personalTool(name).summary})`).join(', ')}. Each is calculated by Zodiacs' own code with pre-written wording, with a reading-confidence label on each reading. They read money, career, wellbeing and legal matters as astrology traditionally does, never as a guarantee: no calls on prices or what to buy or sell, no diagnoses or medical timing, no predictions of death, and no promise of how a legal matter ends.`);
        }
        if (dependencies.accounts && dependencies.occasions) {
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ' Only the save tool needs an account: when the person signs in to their own Zodiacs account and asks to keep a chart, comparison, occasion card or personal week, Zodiacs works it out again from the same details and saves that result, including the birth dates and names in it, to their account until they delete it. It saves no conversation text.';
          capabilities.limitations[2] = skyEvents
            ? 'Eclipses are listed by search_sky_events, get_sky_calendar, get_horoscope_period and get_personal_transits (year-ahead). Exact aspects are listed by get_personal_transits. No birth-time rectification or reminders. Saving to a Zodiacs account needs the person to sign in; every other tool works without one.'
            : dependencies.coverage
              ? 'Eclipses are listed by get_sky_calendar, get_horoscope_period and get_personal_transits (year-ahead). Exact aspects are listed by get_personal_transits. No birth-time rectification or reminders. Saving to a Zodiacs account needs the person to sign in; every other tool works without one.'
              : 'Eclipses are listed by get_sky_calendar. get_upcoming_events does not search aspects. No birth-time rectification or reminders. Saving to a Zodiacs account needs the person to sign in; every other tool works without one.';
        }
        if (dependencies.skyWatch) {
          const capabilities = data as { privacy: string; limitations: string[] };
          capabilities.privacy += ' Sky Watch preview saves public-sky filters, owner, expiration and encrypted callback credentials. Stopping or expiring a watch clears its credentials; subscription metadata is retained for up to 30 days afterward. Public event records and delivery status are retained for up to 30 days. No birth details are accepted.';
          capabilities.limitations[2] = 'Sky Watch delivers selected public-sky events through verified callbacks. Delivery can be delayed or repeated. Eclipses are listed by get_sky_calendar. No personal predictions or birth-time rectification.';
        }
        break;
      }
      case MOMENT_CHART_TOOL: {
        data = castMomentChart(INPUT_SCHEMAS.get_moment_chart.parse(input), dependencies.now?.() ?? new Date());
        links = [{ title: 'The sky today', url: `${ORIGIN}/today/` }];
        break;
      }
      case 'get_sky': {
        const args = INPUT_SCHEMAS.get_sky.parse(input);
        const zone = await zoneAt(args.zone ?? 'UTC', '/zone', resolveZone);
        const instant = args.instant ?? (dependencies.now?.() ?? new Date()).toISOString();
        const calculation = computePositions(parsePositionsRequest({ instants: [instant], ...(args.bodies ? { bodies: args.bodies } : {}) }));
        const utc = calculation.result.instants[0].instant;
        const phase = moonPhase(new Date(utc));
        data = { mode: args.instant ? 'requested-instant' : 'current-instant', time: { utc, zone, display: displayTime(utc, zone) }, calculation, moonPhase: { name: moonPhaseLabel(phase.angle), angle: phase.angle, illumination: phase.illumination }, interpretation: 'Astronomical calculations; no personal prediction is supplied.' };
        links = [moonLink, methodLink, calendarLink];
        break;
      }
      case 'get_upcoming_events': {
        const args = INPUT_SCHEMAS.get_upcoming_events.parse(input);
        const { zone: requestedZone, ...explicitRequest } = args;
        const now = args.from ? undefined : (dependencies.now?.() ?? new Date());
        const request = now ? { from: now.toISOString(), to: new Date(now.getTime() + 7 * 86_400_000).toISOString() } : explicitRequest;
        const zone = await zoneAt(requestedZone ?? 'UTC', '/zone', resolveZone);
        // A window longer than the tool takes is a request to correct, not a search that ran out of room: the compute
        // API's validator refuses it as over budget, and the tool says it as a plain request error.
        const tooLong = () => failure(tool, 'invalid-request', `An event window is at most ${MAX_EVENT_DAYS} days long.`);
        let parsedRequest: ReturnType<typeof parseEventsRequest>;
        try { parsedRequest = parseEventsRequest(request); } catch (error) {
          if (error instanceof ComputeApiError && error.detail.code === 'budget-exhausted' && (error.detail as { limit?: string }).limit === 'events.windowDays') return tooLong();
          throw error;
        }
        if (parsedRequest.to.getTime() - parsedRequest.from.getTime() > MAX_EVENT_DAYS * 86_400_000) return tooLong();
        if (dependencies.allowEvents) {
          const verdict = await dependencies.allowEvents();
          if (verdict !== 'allowed') return failure(tool, verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable', 'Zodiacs is busy. Try again in a minute.', verdict === 'limited' ? 60 : 300);
        }
        const calculation = computeEvents(parsedRequest);
        data = { from: calculation.result.from, to: calculation.result.to, zone, // Each time to the minute, inside the window, on the UTC clock and on the zone's; the solved instants stay in calculation, under its receipt.
          events: calculation.result.events.map(event => ({ ...event, ...eventTimes(event.at, zone, calculation.result) })), calculation, completeness: calculation.receipt.search!.completeness };
        links = [{ title: 'Subscribe to these in your calendar', url: `${ORIGIN}/sky-calendar/` },
          // With the sky events switch, link to the site's longer-horizon sky events page.
          ...(skyEvents ? [{ title: 'Eclipses, stations, sign changes and Moons on Zodiacs', url: `${ORIGIN}/events/` }] : []),
          { title: 'Explore the lunar calendar', url: `${ORIGIN}/full-moon-calendar/` }, { title: 'Explore retrogrades', url: `${ORIGIN}/retrogrades/` }, methodLink];
        break;
      }
      case 'check_sky_fact': {
        const parsedArgs = INPUT_SCHEMAS.check_sky_fact.parse(input);
        // An instant already fixes the moment, so a time zone sent with it ("right now, I'm in Bangkok")
        // changes nothing; drop it rather than refuse a request an assistant naturally makes.
        const { zone: _zone, ...withoutZone } = parsedArgs;
        // Ingress and phase are calendar-day questions. Sign and retrograde also accept an instant.
        const nowInstant = parsedArgs.instant === undefined && parsedArgs.date === undefined
          && (parsedArgs.kind === 'sign' || parsedArgs.kind === 'retrograde')
          ? dependencies.now?.() ?? new Date()
          : undefined;
        const args = nowInstant ? { ...withoutZone, instant: nowInstant.toISOString() }
          : parsedArgs.instant ? withoutZone : parsedArgs;
        // A check of right now is stamped here, so a zone sent with it is the clock its lines are stated on, ahead of
        // the assistant's; a name the zone list does not know is refused, as on a dated check.
        const nowZone = nowInstant && parsedArgs.zone !== undefined ? await zoneAt(parsedArgs.zone, '/zone', resolveZone) : undefined;
        const request = await parseSkyFactRequest(args, resolveZone);
        // Date-based facts also run bounded searches; count them as events at the hosted boundary.
        if (args.date && dependencies.allowEvents) {
          const verdict = await dependencies.allowEvents();
          if (verdict !== 'allowed') return failure(tool, verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable', 'Zodiacs is busy. Try again in a minute.', verdict === 'limited' ? 60 : 300);
        }
        await refuseSplitDay(request, { localTime: localTime() });
        const rawCalculation = await computeSkyFact(request, { localTime: localTime() });
        const zoneName = rawCalculation.result.fact.zone;
        const fixedZone = zoneName !== null && isFixedOffsetZone(zoneName);
        const zoneFlags = rawCalculation.result.zone
          ? [...rawCalculation.result.zone.start.flags, ...rawCalculation.result.zone.end.flags]
          : [];
        if (!fixedZone && zoneFlags.includes('calendar-unknown')) {
          return failure(tool, 'calendar-unknown', 'That date was skipped by a calendar change in that time zone, so the local date is ambiguous. Try checking without a time zone to inspect the full UTC day.');
        }
        if (zoneFlags.includes('host-zone-data-differs')) {
          return failure(tool, 'host-zone-data-differs', 'This server\'s time zone data and Zodiacs\' own zone history disagree near that date, so the local day is uncertain. Try checking without a time zone to inspect the full UTC day.');
        }
        const publishedLocalFlags = (flags: readonly string[]) => flags.filter((flag) => flag === 'dst-gap' || flag === 'dst-fold' || flag === 'lmt');
        const calculation = rawCalculation.result.zone
          ? {
            ...rawCalculation,
            result: {
              ...rawCalculation.result,
              zone: {
                start: { ...rawCalculation.result.zone.start, flags: publishedLocalFlags(rawCalculation.result.zone.start.flags) },
                end: { ...rawCalculation.result.zone.end, flags: publishedLocalFlags(rawCalculation.result.zone.end.flags) },
              },
            },
          }
          : rawCalculation;
        data = { answer: calculation.result.answer, calculation, interpretation: 'The verdict checks an astronomical proposition, not an astrological prediction.' };
        const checked = calculation.result as unknown as SkyFactResult;
        // The next turn is a station search of up to 820 days (./features/sky-fact-station.ts), so it is counted as an
        // event search too: a date check was counted above, once, and an instant check is counted here, only when the
        // search would run (the Sun and the Moon never turn). A busy or unavailable count leaves out the next turn, never the verdict.
        let searchNextTurn = true;
        if (!args.date && dependencies.allowEvents && searchesNextTurn(checked.fact)) {
          try { searchNextTurn = (await dependencies.allowEvents()) === 'allowed'; } catch { searchNextTurn = false; }
        }
        // A check read with no zone of its own states its times on the clock the assistant shares, with UTC beside them:
        // for these lines only, never stored, and the calculation keeps its UTC instants. An unknown name leaves UTC.
        let displayZone: string | undefined = nowZone;
        if (!displayZone && checked.fact.zone === null && context.hostZone) {
          try { displayZone = await zoneAt(context.hostZone, '/zone', resolveZone); } catch { /* UTC stays */ }
        }
        // 0.7.3: the fact in one line, a retrograde check's next turn and one next step, each in its own optional field
        // (./features/sky-fact.ts); the lines never stand in the way of the verdict.
        try {
          Object.assign(data as Record<string, unknown>, skyFactExtras(checked, { offers: delight().offers, ...(searchNextTurn ? { nextStation } : {}), ...(displayZone ? { displayZone } : {}) }));
        } catch { /* the verdict stands as calculated */ }
        // 0.7.4: the one major sky event of the 48 hours after the moment checked, for a check of now or later; never for
        // a past moment. Public-sky events, searched once per UTC day (./sky-alerts.ts), so it is not counted as an event search.
        // An instant from now on is searched from itself, so nothing before the moment checked is named; a day checked
        // is searched from its start when it is still to come, and from now when it is today on the alert's clock. An
        // instant already past, or a day already over, gets none. live only lets the sentence say today, tomorrow and the hours to go.
        // A check of right now arrives as an instant the caller stamped, milliseconds to minutes behind this clock, so an
        // instant up to LIVE_CLOCK_GRACE_MS before now is read as now and searched from now; anything earlier is past.
        try {
          const alertZone = displayZone ?? checked.fact.zone ?? 'UTC';
          const alertNow = nowInstant ?? dependencies.now?.() ?? new Date();
          const today = dateInZone(alertNow, alertZone);
          let alertFrom: Date | null = null;
          let live = false;
          if (checked.instant) {
            const instant = new Date(checked.instant);
            if (instant.getTime() >= alertNow.getTime() - LIVE_CLOCK_GRACE_MS) {
              alertFrom = instant.getTime() < alertNow.getTime() ? alertNow : instant;
              live = dateInZone(alertFrom, alertZone) === today;
            }
          } else if (checked.window && checked.fact.date) {
            // The date asked about, not the window's start: a day with no zone starts 14 hours before its UTC midnight.
            if (checked.fact.date > today) alertFrom = new Date(checked.window.from);
            else if (checked.fact.date === today) { alertFrom = alertNow; live = true; }
          }
          if (alertFrom) {
            const alert = skyAlert({ from: alertFrom, now: alertNow, zone: alertZone, live });
            const said = data as { headline?: string; nextChange?: string };
            // A station of the planet checked is left out by skyFactAlertLine as nextChange's; with no nextChange (a sign
            // check, or a turn search that did not run) the answer has not said it, so it is named unless the headline does.
            const unsaidTurn = alert?.kind === 'station' && alert.body === checked.fact.body && !said.nextChange;
            const line = unsaidTurn ? alertLine(alert, said.headline ? [said.headline] : []) : skyFactAlertLine(checked, alert, [said.headline, said.nextChange]);
            if (line) (data as Record<string, unknown>).skyAlert = line;
          }
        } catch { /* the answer stands without it */ }
        links = skyFactLinks(request.kind as 'sign' | 'retrograde' | 'ingress' | 'phase', ORIGIN, calendarLink, methodLink);
        break;
      }
      case 'get_horoscope': {
        if (!dependencies.horoscopeWindow) return failure(tool, 'unavailable', 'Horoscopes are not offered here.');
        const args = INPUT_SCHEMAS.get_horoscope.parse(input);
        // A day the calendar lacks (2026-02-30, or "February 30, 2026" read as it) is refused, never rolled on to March.
        if (args.date !== undefined && !parseCivilDate(args.date)) {
          return failure(tool, 'invalid-request', 'date must be a real date, such as 2026-12-01.');
        }
        let zone = 'UTC';
        let zoneSource: ZoneSource = 'default';
        if (args.zone) {
          try { zone = await zoneAt(args.zone, '/zone', resolveZone); zoneSource = 'request'; }
          catch { return failure(tool, 'invalid-timezone', "Zodiacs doesn't recognise that time zone. Use a name such as Europe/London or America/Mexico_City."); }
        } else if (context.hostZone) {
          // A hint the assistant shares; an unknown name falls back to UTC rather than failing.
          try { zone = await zoneAt(context.hostZone, '/zone', resolveZone); zoneSource = 'assistant'; } catch { /* keep UTC */ }
        }
        const window = await dependencies.horoscopeWindow();
        const now = dependencies.now?.() ?? new Date();
        const localDate = dateInZone(now, zone);
        const ageToday = earliestToday(now);
        // Under 18 (using UTC-12 earliestToday so nobody passes early in any time zone), Zodiacs gives no love or
        // romance reading: the general one stands in, with a note that says so, and no line reads as romance.
        // isUnderAge keeps 29 February as 29 February, so someone born on 1 March is still under 18 that day.
        const minor = args.birthDate !== undefined && isUnderAge(args.birthDate, ageToday, 18);
        const loveWithheld = minor && args.focus === 'love';
        const request = { period: args.period ?? 'day', focus: loveWithheld ? 'general' : args.focus ?? 'general', ...(args.sign ? { sign: args.sign } : {}), ...(args.date ? { date: args.date } : {}) } as const;
        const published = resolveHoroscope(window, request, zone, zoneSource, localDate, ORIGIN);
        // A day's love or career reading is made distinct from the day before's (./horoscope-variety.ts).
        const answer = published.status === 'available' && published.reading && request.period === 'day' && published.sign
          ? { ...published, reading: { ...published.reading, paragraphs: distinctDailyReading(window, published.sign, request.focus, published.date, published.reading.paragraphs) } }
          : published;
        data = minor ? softenMinorAnswer(answer) : answer;
        // The answer's message, in order: the published answer's own, the under-18 love note (with no sign chosen there
        // is no reading yet, so the welcome says it instead), then what to open next: the signs' readings when none is
        // chosen, the dates that can be opened when this one cannot, and for a day's reading a look at the next day's
        // Moon from the window's own receipts (./horoscope-variety.ts).
        const choosing = answer.status === 'choose-sign';
        const messages = [answer.message, loveWithheld && !choosing ? SERVER_MINOR_LOVE_NOTE : undefined];
        // The next day's Moon, which the panel also shows on the day it was asked about (0.7.2).
        let previewLine: string | undefined;
        if (choosing) {
          messages.push(chooseSignMessage({ period: request.period, today: answer.date === localDate, dated: args.date !== undefined, dateLabel: answer.dateLabel, love: !minor, loveWithheld, personal: !dependencies.occasions ? 'none' : args.birthDate ? 'given' : 'offer' }));
        } else if (answer.status === 'unavailable' && answer.sign) {
          messages.push(openableReadings(window, answer.sign, request.period, request.focus) ?? undefined);
        } else if (answer.status === 'available' && request.period === 'day' && answer.sign) {
          const preview = nextDayPreview(window, answer.sign, request.focus, answer.date, localDate);
          if (preview) messages.push(previewLine = minor ? softenMinorServer(softenHealth(preview)) : preview);
        }
        // Then, for a published reading, the 48-hour sky alert and one next step (./answer-delight.ts), softened under 18,
        // each in its own field (0.7.2) so the message never says them twice.
        let extras: { skyAlert?: string; nextStep?: string } = {};
        try {
          extras = await horoscopeExtras({ window, answer, said: messages.filter((line): line is string => !!line), minor, birthDateGiven: args.birthDate !== undefined }, delight());
        } catch { /* the extras never stand in the way of the reading */ }
        const message = messages.filter((line): line is string => !!line).join(' ');
        if (message) (data as { message?: string }).message = message;
        if (extras.skyAlert) (data as { skyAlert?: string }).skyAlert = extras.skyAlert;
        if (extras.nextStep) (data as { nextStep?: string }).nextStep = extras.nextStep;
        const horoscope = data as { status: string; disclosure: string; reading?: { paragraphs: { text: string; heading?: string }[] }; personal?: { note: string } };
        const signLabel = readingConfidenceLabel('sign');
        // The Sun-sign reading's confidence, with what the number means; a personal week below states its own.
        if (horoscope.status !== 'choose-sign') {
          horoscope.disclosure = `${horoscope.disclosure} ${signLabel}: this reading uses the Sun sign alone, and the number says ${CONFIDENCE_MEANING}.`;
        }
        // A personal forecast takes a birth date, so it follows the same switch as the other birth-date tools.
        if (args.birthDate && dependencies.occasions) {
          let birthZone: string | undefined;
          if (args.birthZone) {
            try { birthZone = await zoneAt(args.birthZone, '/zone', resolveZone); }
            catch { return failure(tool, 'invalid-timezone', "Zodiacs doesn't recognise that birthplace time zone. Use a name such as Europe/London."); }
          }
          try {
            // Under 18 on UTC-12 earliestToday, no line reads as romance.
            const personal = guardPersonalWeek(await personalWeek({ birthDate: args.birthDate, ...(args.birthTime ? { birthTime: args.birthTime } : {}), ...(birthZone ? { birthZone } : {}) }, now, localTime(), zone), args.birthDate, ageToday);
            const personalLabel = readingConfidenceLabel(readingDetail({ hasDate: true, hasTime: args.birthTime !== undefined, hasPlace: false }));
            const timingHint = personal.timeKnown
              ? 'With the birth time, the Moon\'s contacts are included.'
              : 'Without a birth time the Moon\'s contacts are left out; a birth time adds them.';
            // Its own number, read from the birth date, so it is higher than the Sun-sign reading's and says why.
            personal.note = `${personal.note} ${timingHint} ${personalLabel} for this personal week, read from the birth date${personal.timeKnown ? ' and time' : ''}.`;
            (data as { personal?: unknown }).personal = personal;
          } catch (error) {
            if (error instanceof RangeError) return failure(tool, 'invalid-request', error.message);
            throw error;
          }
        }
        const panelDate = request.period === 'week' ? answer.date : args.date;
        const requested = { period: request.period, focus: request.focus, ...(panelDate ? { date: panelDate } : {}), ...(zoneSource === 'default' ? {} : { zone }) };
        if (args.sign) {
          const panel = horoscopePanel(window, args.sign, requested, { origin: ORIGIN, ref: context.ref ?? null });
          const lines = { ...(extras.skyAlert ? { skyAlert: extras.skyAlert } : {}), ...(previewLine ? { preview: previewLine } : {}) };
          if (answer.status === 'available' && request.period === 'day' && Object.keys(lines).length) panel.extras = { date: answer.date, ...lines };
          context.horoscopePanel = minor ? softenMinorPanel(panel) : panel;
        } else context.horoscopePicker = { minor, requested };
        links = [...(args.sign ? [{ title: `${args.sign[0].toUpperCase()}${args.sign.slice(1)} on Zodiacs`, url: `${ORIGIN}/horoscopes/${args.sign}/` }] : []), methodLink, dailyEmailLink(ORIGIN, args.sign)];
        break;
      }
      case 'get_occasion_sky': {
        const args = INPUT_SCHEMAS.get_occasion_sky.parse(input);
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : null;
        const hasPlace = args.latitude !== undefined && args.longitude !== undefined;
        let card;
        let best: BestDays | null = null;
        let date: string;
        try {
          // With a window, every day in it is rated at the same clock time and the three best come back.
          const latitude = hasPlace ? roundCoordinate(args.latitude!) : null;
          const longitude = hasPlace ? roundCoordinate(args.longitude!) : null;
          if (args.searchFrom !== undefined && args.searchTo !== undefined) {
            best = await bestDays({
              occasion: args.occasion, from: args.searchFrom, to: args.searchTo, time: args.time ?? null, timeZone: zone,
              longitude,
            }, localTime());
          }
          // The card is for the day asked about, else for the best day found.
          date = args.date ?? best!.best[0].date;
          card = await occasionCard({
            occasion: args.occasion, date, time: args.time ?? null, timeZone: zone,
            place: hasPlace ? { name: args.place ?? '', lat: latitude!, lon: longitude! } : null,
          }, localTime());
        } catch (error) {
          if (error instanceof RangeError) return failure(tool, 'invalid-request', OCCASION_RANGE_REFUSAL.test(error.message) ? OCCASION_DATE_RANGE : error.message);
          throw error;
        }
        const evening = card.evening;
        const cardUrl = occasionCardUrl({ ...args, latitude: hasPlace ? roundCoordinate(args.latitude!) : undefined, longitude: hasPlace ? roundCoordinate(args.longitude!) : undefined, date, ...(zone ? { zone } : {}) });
        const detail = readingDetail({ hasDate: true, hasTime: args.time !== undefined, hasPlace });
        const label = readingConfidenceLabel(detail);
        const withLabel = <T extends { verdict: string; reasons: string[] }>(rating: T): T => ({ ...rating, verdict: `${rating.verdict}. ${label}.`, reasons: rating.reasons.map((reason) => moonMoodReason(moonPhaseReason(reason))) });
        const rating = withLabel(rateOccasionDate(args.occasion, card.sky));
        if (best) best = { ...best, best: best.best.map((day) => withLabel(day)) };
        const signOf = (body: string) => card.sky.bodies.find((row) => row.body === body)?.sign ?? null;
        // The share link carries the day, the Sun and Moon signs and the rating. Names stay out of the link.
        // A birthday, a baby's arrival, or a coming of age gets none: that date can be a birth date.
        const shareUrl = BIRTH_OCCASIONS.has(args.occasion) ? null : occasionShareUrl(ORIGIN, { occasion: args.occasion, date, names: null, place: null, sun: signOf('Sun'), moon: signOf('Moon'), score: rating.score, confidence: readingConfidence(detail) });
        const printable = cardUrl !== null;
        data = {
          occasion: args.occasion, date, time: args.time ?? null, zone, place: args.place ?? null, names: args.names ?? null,
          card: polarCardWords(card.words, evening?.flags),
          instant: clockTime(card.instant, zone), instantIs: args.time ? 'given-time' : zone ? 'local-noon' : 'utc-noon',
          // A degree of 29.95 or more rounds to 30.0, which is the next sign's 0; it is shown as 29.9 of its own sign.
          sky: { bodies: card.sky.bodies.map((row) => (row.degree >= 30 ? { ...row, degree: 29.9 } : row)), moon: card.sky.moon, retrograde: card.sky.retrograde },
          moonSignChange: card.moonSignChange,
          rating,
          bestDays: best,
          evening: evening ? {
            sunrise: optionalClock(evening.sunrise, zone), sunset: optionalClock(evening.sunset, zone),
            goldenHour: evening.goldenHour ? { start: clockTime(evening.goldenHour.start, zone), end: clockTime(evening.goldenHour.end, zone) } : null,
            civilDusk: optionalClock(evening.civilDusk, zone),
            moonrise: optionalClock(evening.moon.rise, zone), moonset: optionalClock(evening.moon.set, zone),
            moonHighest: evening.moon.highest ? { at: clockTime(evening.moon.highest.at, zone), altitude: evening.moon.highest.altitude } : null,
            planetsAfterDusk: evening.planetsAfterDusk, flags: evening.flags,
          } : null,
          cardUrl,
          shareUrl,
          note: OCCASION_NOTE,
        };
        links = [
          ...(printable ? [{ title: 'Open the printable card', url: cardUrl }] : [occasionsLink]),
          { title: 'The sky today', url: `${ORIGIN}/today/` },
          ...(printable ? [occasionsLink] : []),
          methodLink,
        ];
        break;
      }
      case 'get_life_milestones': {
        const args = INPUT_SCHEMAS.get_life_milestones.parse(input);
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : null;
        let card;
        try {
          card = await milestoneCard({
            birthDate: args.birthDate, time: args.time ?? null, timeZone: zone,
            birthplace: args.longitude !== undefined ? { lon: roundCoordinate(args.longitude) } : null,
          }, dependencies.now?.() ?? new Date(), localTime());
        } catch (error) {
          if (error instanceof RangeError) return failure(tool, 'invalid-request', error.message);
          throw error;
        }
        data = {
          birthDate: args.birthDate, timeKnown: card.timeKnown, asOf: card.asOf,
          milestones: milestoneRows(card.milestones, zone), next: card.next ? milestoneRow(card.next, zone) : null,
          numbers: card.numbers,
          // The page's link carries the birth date only, so it reproduces an untimed answer and no other.
          cardUrl: args.time === undefined && args.zone === undefined && args.longitude === undefined
            ? `${ORIGIN}/occasions/milestones/`
            : null,
          note: 'Dates of computed crossings and their traditional astrological names. Without a birth time, a pass can move by about a day.',
          // The milestone the card leads with: its kind, ordinal, age and days, never the birth date.
          shareUrl: (() => { const shown = card.next ?? card.milestones[0]; return shown ? milestoneShareUrl(ORIGIN, shown) : null; })(),
        };
        links = [{ title: 'Life milestones on Zodiacs', url: `${ORIGIN}/occasions/milestones/` }, { title: 'What a Saturn return means', url: `${ORIGIN}/saturn-return/` }, methodLink];
        break;
      }
      case 'get_compatibility': {
        const args = INPUT_SCHEMAS.get_compatibility.parse(input);
        // Each zone is spelt as tzdb spells it first, as the other tools do.
        const person = async (who: typeof args.a, path: string) => (who.zone ? { ...who, zone: await zoneAt(who.zone, path, resolveZone) } : who);
        // 0.7.4: how the two know each other goes in only when the call names it, so every earlier call keeps its bytes.
        const pair = { a: await person(args.a, '/a/zone'), b: await person(args.b, '/b/zone'), ...(args.relationship ? { relationship: args.relationship } : {}) };
        // A famous name the directory does not have is answered as get_famous_chart answers it: plainly, with no chart.
        const missing = compatibilityMissing(pair);
        if (missing) {
          data = missing;
          links = [{ title: 'Famous birth charts on Zodiacs', url: missing.directoryUrl }];
          break;
        }
        const result = await feature(() => computeCompatibility(pair, localTime(), ORIGIN, dependencies.now?.() ?? new Date()));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'find_chart_twins': {
        const result = await feature(() => findChartTwins(INPUT_SCHEMAS.find_chart_twins.parse(input), localTime()));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_famous_chart': {
        ({ data, links } = getFamousChart(INPUT_SCHEMAS.get_famous_chart.parse(input)));
        break;
      }
      case 'get_birthday': {
        const result = await feature(() => getBirthday(INPUT_SCHEMAS.get_birthday.parse(input), localTime(), dependencies.now?.() ?? new Date()));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_sky_calendar': {
        ({ data, links } = getSkyCalendar(INPUT_SCHEMAS.get_sky_calendar.parse(input), dependencies.now?.() ?? new Date()));
        // With the sky events switch, link to the site's sky events list.
        if (skyEvents) links = [...links, { title: 'Sky events on Zodiacs', url: `${ORIGIN}/events/` }];
        break;
      }
      case 'get_natal_chart': {
        const args = (skyEvents ? natalChartInputWithHouses : INPUT_SCHEMAS.get_natal_chart).parse(input);
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : undefined;
        const today = earliestToday(dependencies.now?.() ?? new Date());
        const result = await feature(() => getNatalChart({ ...args, ...(zone ? { zone } : {}) }, localTime(), ORIGIN, today, { skyEvents }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_horoscope_period': {
        const args = INPUT_SCHEMAS.get_horoscope_period.parse(input);
        let zone = 'UTC';
        let zoneSource: 'request' | 'assistant' | 'default' = 'default';
        if (args.zone) {
          try { zone = await zoneAt(args.zone, '/zone', resolveZone); zoneSource = 'request'; }
          catch { return failure(tool, 'invalid-timezone', "zone: Zodiacs doesn't recognise that time zone. Use a name such as Europe/London or America/Mexico_City."); }
        } else if (context.hostZone) {
          try { zone = await zoneAt(context.hostZone, '/zone', resolveZone); zoneSource = 'assistant'; } catch { /* keep UTC and say so */ }
        }
        const result = await feature(() => getHoroscopePeriod(args, dateInZone(dependencies.now?.() ?? new Date(), zone), zone, zoneSource, localTime(), {
          window: dependencies.horoscopeWindow!, months: dependencies.horoscopeMonths!, program: dependencies.horoscopeProgram!,
          ...(dependencies.allowEvents ? { allowEvents: dependencies.allowEvents } : {}),
        }, ORIGIN, { skyEvents }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        if ('refused' in result) return failure(tool, result.refused, 'Zodiacs is busy. Try again in a minute.', result.refused === 'rate-limited' ? 60 : 300);
        ({ data, links } = result);
        break;
      }
      case 'get_chinese_zodiac': {
        const args = INPUT_SCHEMAS.get_chinese_zodiac.parse(input);
        let zone = 'UTC';
        let zoneAssumed = true;
        if (args.zone) { zone = await zoneAt(args.zone, '/zone', resolveZone); zoneAssumed = false; }
        else if (context.hostZone) { try { zone = await zoneAt(context.hostZone, '/zone', resolveZone); zoneAssumed = false; } catch { /* keep UTC and say so */ } }
        const result = await feature(async () => getChineseZodiac(args, dateInZone(dependencies.now?.() ?? new Date(), zone), zone, ORIGIN, zoneAssumed, { skyEvents }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_personal_transits': {
        const args = INPUT_SCHEMAS.get_personal_transits.parse(input);
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : undefined;
        let currentZone = args.currentZone ? await zoneAt(args.currentZone, '/currentZone', resolveZone) : undefined;
        // A zone the assistant shares is where the person is now, so it sets the clock even when a birthplace zone was given.
        if (!currentZone && context.hostZone) { try { currentZone = await zoneAt(context.hostZone, '/currentZone', resolveZone); } catch { /* the answer says which clock it used */ } }
        // A scan of the sky over a window is an event search; count it as one at the hosted boundary.
        if (dependencies.allowEvents) {
          const verdict = await dependencies.allowEvents();
          if (verdict !== 'allowed') return failure(tool, verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable', 'Zodiacs is busy. Try again in a minute.', verdict === 'limited' ? 60 : 300);
        }
        const result = await feature(() => getPersonalTransits({ ...args, ...(zone ? { zone } : {}), ...(currentZone ? { currentZone } : {}) }, dependencies.now?.() ?? new Date(), localTime(), ORIGIN));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'explain_astrology': {
        ({ data, links } = explainAstrology(INPUT_SCHEMAS.explain_astrology.parse(input), ORIGIN, { skyEvents, ...(personalOn(dependencies) ? { vedic: true } : {}), ...(numerologyOn(dependencies) ? { numerology: true } : {}), ...(tarotOn(dependencies) ? { tarot: true, ...(dependencies.tarotPage ? { tarotPage: true, tarotOrigin: dependencies.siteOrigin ?? ORIGIN } : {}) } : {}) }));
        break;
      }
      case 'search_sky_events': {
        const args = INPUT_SCHEMAS.search_sky_events.parse(input);
        let zone = 'UTC';
        let zoneSource: 'request' | 'assistant' | 'default' = 'default';
        if (args.zone) {
          try { zone = await zoneAt(args.zone, '/zone', resolveZone); zoneSource = 'request'; }
          catch { return failure(tool, 'invalid-timezone', "zone: Zodiacs doesn't recognise that time zone. Use a name such as Europe/London or America/Mexico_City."); }
        } else if (context.hostZone) {
          try { zone = await zoneAt(context.hostZone, '/zone', resolveZone); zoneSource = 'assistant'; } catch { /* keep UTC and say so */ }
        }
        const result = await feature(() => searchSkyEvents(args, localTime(), {
          zone, zoneSource, today: dateInZone(dependencies.now?.() ?? new Date(), zone), origin: ORIGIN,
          ...(dependencies.allowEvents ? { allowEvents: dependencies.allowEvents } : {}),
        }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        if ('refused' in result) return failure(tool, result.refused, 'Zodiacs is busy. Try again in a minute.', result.refused === 'rate-limited' ? 60 : 300);
        ({ data, links } = result);
        break;
      }
      case 'get_year_score': {
        const args = inputSchemaFor(tool, skyEvents, switches).parse(input) as Parameters<typeof getYearScore>[0];
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : undefined;
        // Twelve months of the slow planets is an event search; count it as one at the hosted boundary.
        if (dependencies.allowEvents) {
          const verdict = await dependencies.allowEvents();
          if (verdict !== 'allowed') return failure(tool, verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable', 'Zodiacs is busy. Try again in a minute.', verdict === 'limited' ? 60 : 300);
        }
        const yearPageOn = dependencies.sitePageOn?.('PUBLIC_YEAR_SCORE_ENABLED') === true;
        const yearPeoplePageOn = yearPageOn && dependencies.sitePageOn?.('PUBLIC_YEAR_PEOPLE_ENABLED') === true;
        const result = await feature(() => getYearScore({ ...args, ...(zone ? { zone } : {}) }, dependencies.now?.() ?? new Date(), localTime(), dependencies.siteOrigin ?? ORIGIN, { pageOn: yearPageOn, peoplePageOn: yearPeoplePageOn }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_solar_return': {
        const args = INPUT_SCHEMAS.get_solar_return.parse(input);
        const zone = args.zone ? await zoneAt(args.zone, '/zone', resolveZone) : undefined;
        let currentZone = args.currentZone ? await zoneAt(args.currentZone, '/currentZone', resolveZone) : undefined;
        // A zone the assistant shares is where the person is now, so it sets the clock the return is told on.
        if (!currentZone && context.hostZone) { try { currentZone = await zoneAt(context.hostZone, '/currentZone', resolveZone); } catch { /* the answer says which clock it used */ } }
        const sharePageOn = dependencies.sitePageOn?.('PUBLIC_SOLAR_RETURN_SHARE_ENABLED') === true;
        const result = await feature(() => getSolarReturn({ ...args, ...(zone ? { zone } : {}), ...(currentZone ? { currentZone } : {}) }, dependencies.now?.() ?? new Date(), localTime(), dependencies.siteOrigin ?? ORIGIN, { birthdayReportPage: !!dependencies.birthdayReportPage, sharePage: sharePageOn }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'get_numerology': {
        const args = INPUT_SCHEMAS.get_numerology.parse(input);
        // The current year where the person is: their zone, else the assistant's, else UTC. A named year wins.
        const now = dependencies.now?.() ?? new Date();
        let currentYearFrom: 'zone' | 'assistant' | 'utc' = 'utc';
        let currentYear = now.getUTCFullYear();
        if (args.zone) {
          try { currentYear = Number(dateInZone(now, await zoneAt(args.zone, '/zone', resolveZone)).slice(0, 4)); currentYearFrom = 'zone'; }
          catch { return failure(tool, 'invalid-timezone', "zone: Zodiacs doesn't recognise that time zone. Use a name such as Europe/London or America/Mexico_City."); }
        } else if (context.hostZone) {
          try { currentYear = Number(dateInZone(now, await zoneAt(context.hostZone, '/zone', resolveZone)).slice(0, 4)); currentYearFrom = 'assistant'; } catch { /* keep UTC and say so */ }
        }
        const result = await feature(async () => getNumerology(args, { currentYear, currentYearFrom, origin: ORIGIN }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
      case 'find_good_days': {
        const args = INPUT_SCHEMAS.find_good_days.parse(input);
        let zone = 'UTC';
        let zoneSource: 'request' | 'assistant' | 'default' = 'default';
        if (args.zone) {
          try { zone = await zoneAt(args.zone, '/zone', resolveZone); zoneSource = 'request'; }
          catch { return failure(tool, 'invalid-timezone', "zone: Zodiacs doesn't recognise that time zone. Use a name such as Europe/London or Asia/Bangkok."); }
        } else if (context.hostZone) {
          try { zone = await zoneAt(context.hostZone, '/zone', resolveZone); zoneSource = 'assistant'; } catch { /* keep UTC and say so */ }
        }
        let birthZone: string | undefined;
        if (args.birthZone) {
          try { birthZone = await zoneAt(args.birthZone, '/birthZone', resolveZone); }
          catch { return failure(tool, 'invalid-timezone', "birthZone: Zodiacs doesn't recognise that birthplace time zone. Use a name such as America/New_York."); }
        }
        const now = dependencies.now?.() ?? new Date();
        const goodDaysPageOn = dependencies.sitePageOn?.('PUBLIC_GOOD_DAYS_ENABLED') === true;
        const result = await feature(() => getGoodDays({ ...args, ...(birthZone ? { birthZone } : {}) }, localTime(), {
          zone, zoneSource, today: dateInZone(now, zone), ageToday: earliestToday(now), origin: dependencies.siteOrigin ?? ORIGIN, pageOn: goodDaysPageOn,
          ...(dependencies.allowEvents ? { allowEvents: dependencies.allowEvents } : {}),
        }));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        if ('refused' in result) return failure(tool, result.refused, 'Zodiacs is busy. Try again in a minute.', result.refused === 'rate-limited' ? 60 : 300);
        ({ data, links } = result);
        break;
      }
      case 'draw_tarot': {
        ({ data, links } = drawTarotReading(INPUT_SCHEMAS.draw_tarot.parse(input), dependencies.siteOrigin ?? ORIGIN, dependencies.tarotPage === true));
        break;
      }
      case 'find_birthplace': {
        if (!dependencies.placeTable) return failure(tool, 'unavailable', 'Place lookup is not offered here.');
        const table = await dependencies.placeTable();
        const result = await feature(() => findBirthplace(INPUT_SCHEMAS.find_birthplace.parse(input), dependencies.now?.() ?? new Date(), localTime(), table));
        if ('failure' in result) return failure(tool, 'invalid-request', result.failure);
        ({ data, links } = result);
        break;
      }
    }
    // A first line, the 48-hour sky alert, a next step or the welcome, where the tool's answer has room for it (./answer-delight.ts).
    try { ({ data, links } = await delightAnswer(tool, data, links, delight())); } catch { /* the answer stands as calculated */ }
    if (context.ref) {
      data = withRef(data, context.ref, dependencies.siteOrigin);
      links = links.map((link) => ({ ...link, url: refUrl(link.url, context.ref!, dependencies.siteOrigin) }));
    }
    const result = { schema: AI_RESULT_SCHEMA, ok: true as const, tool, data, links };
    // Validate our own output so callers never receive a success outside its contract, then clear dashes from the text.
    // With the sky events switch a tool's wider result is checked against its wider schema (contracts.ts).
    const schema = OUTPUT_SCHEMAS[tool];
    const wider = skyEvents ? SKY_EVENTS_OUTPUT_SCHEMAS[tool] : undefined;
    return stripConsumerDashes((wider ? wider.parse(result) : schema.parse(result)) as ReturnType<typeof schema.parse>);
  } catch (error) {
    if (error instanceof ComputeApiError) return failure(tool, error.detail.code, namedRefusal(error.detail.message, error.detail.pointer), error.detail.retryAfterSeconds);
    return failure(tool, 'calculation-failed', 'Zodiacs could not complete this. Nothing partial is returned; try again.');
  } finally { ownedLocalTime?.dispose(); }
}

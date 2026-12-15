import { z } from 'zod';
import { BUDGETS, EVENT_BODIES, EVENT_KINDS, PHASE_NAMES, POSITION_BODIES, SIGN_SLUGS } from '../lib/compute-api/constants';
import { COMPUTE_SCHEMAS } from '../lib/compute-api/openapi';
import type { OccasionKind } from '../lib/occasions/kinds';
import { BEST_DAYS_MAX_WINDOW } from '../lib/occasions/best-dates';
import { compatibilityInput, compatibilityResult } from './features/compatibility';
import { chartTwinsData, chartTwinsInput, famousChartData, famousChartInput } from './features/people';
import { birthdayData, birthdayInput, skyCalendarData, skyCalendarInput } from './features/birthday';
import { HOROSCOPE_FOCUSES, HOROSCOPE_PERIODS, HOROSCOPE_SIGNS, HOROSCOPE_URI, LEGACY_HOROSCOPE_URIS } from './horoscope/reading';
import { natalChartData, natalChartDataWithNodes, natalChartInput, natalChartInputWithHouses } from './features/natal-chart';
import { horoscopePeriodData, horoscopePeriodDataWithShare, horoscopePeriodInput } from './features/horoscope-period';
import { chineseZodiacData, chineseZodiacDataWithShare, chineseZodiacInput } from './features/chinese-zodiac';
import { personalTransitsData, personalTransitsInput } from './features/personal-transits';
import { explainData, explainInput, explainInputWithSkyEvents } from './features/explain';
import { birthplaceData, birthplaceInput } from './features/birthplace';
import { skyEventsData, skyEventsInput } from './features/sky-events';
import { yearScoreData, yearScoreInput, yearScoreSelfInput } from './features/year-score';
import { solarReturnData, solarReturnInput } from './features/solar-return';
import { numerologyData, numerologyInput } from './features/numerology';
import { PERSONAL_TOOL_NAMES, personalRecord, type PersonalToolName } from './personal/registry';
import { goodDaysData, goodDaysInput } from './features/good-days';
import { tarotData, tarotInput } from './features/tarot';
import { MOMENT_CHART_TOOL, MOMENT_ROUTING, momentChartData, momentChartInput } from './features/moment-chart-contract';

export const AI_VERSION = '0.7.5';
export const AI_RESULT_SCHEMA = 'zodiacs.ai-tool-result.v1';
/** The released tools: what the reviewed plugin offers. */
export const AI_TOOL_NAMES = ['get_capabilities', 'get_sky', 'get_upcoming_events', 'check_sky_fact', 'get_horoscope', 'open_chart_studio'] as const;
/**
 * The 0.5.0 tools: the occasion tools, compatibility, famous people, birthdays and the calendar feed.
 * Offered only where ZODIACS_OCCASIONS_ENABLED=1 (docs/platform/zodiacs-ai/OCCASIONS.md).
 */
/**
 * The occasions get_occasion_sky takes: every card occasion but a baby's arrival and a coming of age, which centre
 * on a child's or a teenager's birth date. 0.6.5 takes those two out after OpenAI's review found that the baby
 * occasion, with names, a place and coordinates, could collect identifying or locating details about a child under
 * 13 (docs/platform/zodiacs-ai/RESUBMISSION-0.6.0.md). The site's own occasion picker keeps all twelve.
 */
export const ASSISTANT_OCCASION_KINDS = ['wedding', 'anniversary', 'met', 'birthday', 'pet', 'home', 'job', 'graduation', 'retirement', 'gathering'] as const satisfies readonly OccasionKind[];
/**
 * The occasions 0.6.5 withdrew, and words an assistant may try for them, compared lower-cased without accents,
 * spaces or punctuation. Asked for one, the hosted server answers this fixed sentence, not the list of the others.
 */
export const WITHDRAWN_OCCASIONS: readonly string[] = ['baby', 'newborn', 'infant', 'birth', 'babyshower', 'comingofage', 'quinceanera', 'barmitzvah', 'batmitzvah'];
export const WITHDRAWN_OCCASION_REFUSAL = "Zodiacs makes no card for a baby's arrival or a coming of age, since it is not directed at children under 13.";
export { UNDER_13_REFUSAL } from './child-refusal';
export const OCCASION_TOOL_NAMES = ['get_occasion_sky', 'get_life_milestones', 'get_compatibility', 'find_chart_twins', 'get_famous_chart', 'get_birthday', 'get_sky_calendar'] as const;
/**
 * The 0.5 tools: the thirteen the directories reviewed. Their tools/list entries, including this list as the
 * error branch's and get_capabilities' tool enum, stay byte for byte as published, apart from the two occasions
 * 0.6.5 takes out of get_occasion_sky (src/ai-tools/release-060.test.ts).
 */
export const ALL_AI_TOOL_NAMES = [...AI_TOOL_NAMES, ...OCCASION_TOOL_NAMES] as const;
/**
 * The 0.6.0 tools: a natal chart readout, monthly, yearly and weekly horoscopes, the Chinese zodiac, personal
 * transits and astrology explainers. Read-only and anonymous like the others. Offered only where
 * ZODIACS_COVERAGE_ENABLED=1 joins ZODIACS_OCCASIONS_ENABLED=1, so a deployment changes nothing the directories
 * see until the owner switches them on (docs/platform/zodiacs-ai/claude-directory/RESYNC-0.6.0.md).
 */
export const COVERAGE_TOOL_NAMES = ['get_natal_chart', 'get_horoscope_period', 'get_chinese_zodiac', 'get_personal_transits', 'explain_astrology'] as const;
/**
 * A public place name for the chart tools. Offered with the coverage tools, after them, so the thirteen
 * published definitions stay the first thirteen entries in tools/list.
 */
export const PLACE_TOOL_NAMES = ['find_birthplace'] as const;
/**
 * Every tool the hosted server offers with the coverage switch, in tools/list order: the nineteen production lists.
 * The sky events switch adds SKY_EVENTS_TOOL_NAMES after them (EVERY_TOOL_WITH_SKY_EVENTS).
 */
export const EVERY_AI_TOOL_NAME = [...ALL_AI_TOOL_NAMES, ...COVERAGE_TOOL_NAMES, ...PLACE_TOOL_NAMES] as const;
/**
 * search_sky_events: eclipses, stations, sign changes, new and full Moons and void-of-course Moon periods, months or
 * years ahead. Offered only where ZODIACS_SKY_EVENTS_ENABLED=1 joins the coverage switch, last in tools/list, so with
 * the switch off the nineteen entries keep their places and bytes (src/ai-tools/sky-events.test.ts).
 */
export const SKY_EVENTS_TOOL_NAMES = ['search_sky_events'] as const;
/** Every tool the hosted server can offer, in tools/list order, with the sky events switch on. */
export const EVERY_TOOL_WITH_SKY_EVENTS = [...EVERY_AI_TOOL_NAME, ...SKY_EVENTS_TOOL_NAMES] as const;
/**
 * get_year_score: the Year Ahead Score for a birth chart or a public figure from the Year Ahead directory. Offered
 * only where ZODIACS_YEAR_SCORE_ENABLED=1 joins the coverage switch, last in tools/list, so with the switch off every
 * other entry keeps its place and bytes (src/ai-tools/year-score.test.ts).
 */
export const YEAR_SCORE_TOOL_NAMES = ['get_year_score'] as const;
/**
 * get_solar_return: the chart for the person's next birthday with the year's main themes. Offered only where
 * ZODIACS_SOLAR_RETURN_ENABLED=1 joins the coverage switch, after get_year_score, so with it off every other entry
 * keeps its place and bytes (src/ai-tools/solar-return.test.ts).
 */
export const SOLAR_RETURN_TOOL_NAMES = ['get_solar_return'] as const;
/**
 * get_numerology: Pythagorean numerology from a birth date and, if given, a name. Numerology is a separate tradition
 * from astrology. Offered only where ZODIACS_NUMEROLOGY_ENABLED=1 joins the coverage and occasion switches, after every
 * other tool, so with the switch off every entry before it keeps its place and bytes (src/ai-tools/numerology.test.ts).
 */
export const NUMEROLOGY_TOOL_NAMES = ['get_numerology'] as const;
/** Every switched tool released before find_good_days, in tools/list order: the list the numerology and schema tests use. */
export const EVERY_SWITCHED_TOOL = [...EVERY_TOOL_WITH_SKY_EVENTS, ...YEAR_SCORE_TOOL_NAMES, ...SOLAR_RETURN_TOOL_NAMES, ...NUMEROLOGY_TOOL_NAMES] as const;
/**
 * find_good_days: the best days in a window of up to a year for a goal, by traditional electional astrology, with
 * the days to avoid. Offered only where ZODIACS_GOOD_DAYS_ENABLED=1 joins the occasion and coverage switches, last in
 * tools/list (after get_numerology when that switch is on too), so with the switch off every other entry keeps its
 * place and bytes (src/ai-tools/good-days.test.ts).
 */
export const GOOD_DAYS_TOOL_NAMES = ['find_good_days'] as const;
/**
 * draw_tarot: a fair, unseeded tarot draw with Zodiacs' own meanings. Tarot is a separate practice from astrology.
 * Offered only where ZODIACS_TAROT_ENABLED=1 joins the coverage and occasion switches, after every other tool
 * (find_good_days and get_moment_chart included), so with the switch off every entry before it keeps its place and
 * bytes (src/ai-tools/tarot.test.ts).
 */
export const TAROT_TOOL_NAMES = ['draw_tarot'] as const;
/** The hosted roster through find_good_days, before the optional moment chart and personal tools. */
export const EVERY_TOOL_WITH_GOOD_DAYS = [...EVERY_SWITCHED_TOOL, ...GOOD_DAYS_TOOL_NAMES] as const;
/** Every tool name the hosted server knows, in tools/list order, with every switch on. */
export const EVERY_TOOL_NAME = [...EVERY_TOOL_WITH_GOOD_DAYS, MOMENT_CHART_TOOL, ...TAROT_TOOL_NAMES] as const;
/**
 * The personal tools (src/ai-tools/personal/registry.ts): offered only where ZODIACS_PERSONAL_TOOLS_ENABLED=1 joins the
 * coverage and occasion switches, after every other tool (find_good_days and draw_tarot included), so with the switch off every entry keeps its place and bytes.
 */
export { PERSONAL_TOOL_NAMES, type PersonalToolName };
export type AiToolName = typeof EVERY_TOOL_NAME[number] | PersonalToolName;
export type CoverageToolName = typeof COVERAGE_TOOL_NAMES[number];
export type PlaceToolName = typeof PLACE_TOOL_NAMES[number];
export type SkyEventsToolName = typeof SKY_EVENTS_TOOL_NAMES[number];
export type YearScoreToolName = typeof YEAR_SCORE_TOOL_NAMES[number];
export type SolarReturnToolName = typeof SOLAR_RETURN_TOOL_NAMES[number];
export type NumerologyToolName = typeof NUMEROLOGY_TOOL_NAMES[number];
export type GoodDaysToolName = typeof GOOD_DAYS_TOOL_NAMES[number];
export type TarotToolName = typeof TAROT_TOOL_NAMES[number];
export const OCCASIONS_SWITCH_ENV = 'ZODIACS_OCCASIONS_ENABLED';
export const COVERAGE_SWITCH_ENV = 'ZODIACS_COVERAGE_ENABLED';
/** Off unless exactly '1', and only with the coverage switch: search_sky_events, the natal chart's houseSystem and nodes, and explain_astrology's event and house topics. */
export const SKY_EVENTS_SWITCH_ENV = 'ZODIACS_SKY_EVENTS_ENABLED';
/** Off unless exactly '1', and only with the occasion and coverage switches: get_year_score. */
export const YEAR_SCORE_SWITCH_ENV = 'ZODIACS_YEAR_SCORE_ENABLED';
/**
 * Off unless exactly '1', and only with the Year Ahead Score switch: get_year_score takes a public figure's name
 * (person) as well as the person's own birth details. Off, the tool takes only the person's own details; the site's
 * figure pages are not affected.
 */
export const YEAR_SCORE_PEOPLE_SWITCH_ENV = 'ZODIACS_YEAR_SCORE_PEOPLE_ENABLED';
/** Off unless exactly '1', and only with the occasion and coverage switches: get_solar_return. */
export const SOLAR_RETURN_SWITCH_ENV = 'ZODIACS_SOLAR_RETURN_ENABLED';
/** Off unless exactly '1', and only with the coverage and occasion switches: get_numerology. */
export const NUMEROLOGY_SWITCH_ENV = 'ZODIACS_NUMEROLOGY_ENABLED';
/** Off unless exactly '1', and only with the occasion and coverage switches: find_good_days. */
export const GOOD_DAYS_SWITCH_ENV = 'ZODIACS_GOOD_DAYS_ENABLED';
/** Off unless exactly '1', and only with the coverage and occasion switches: draw_tarot. */
export const TAROT_SWITCH_ENV = 'ZODIACS_TAROT_ENABLED';
/** Off unless exactly '1', and only with the coverage and occasion switches: the personal tools. */
export const PERSONAL_SWITCH_ENV = 'ZODIACS_PERSONAL_TOOLS_ENABLED';
/** The compute API's own events bound. */
export const MAX_EVENT_DAYS = BUDGETS['events.windowDays'];
export const MAX_HTTP_BYTES = 16_384;
export const AI_ROUTE_PARAM = '__zodiacs_ai';
export const AI_SWITCH_ENV = 'ZODIACS_MCP_ENABLED';
export const ORIGIN = 'https://zodiacs.org';
// ChatGPT keeps a panel by its URI, so a changed panel gets a new one. The
// earlier URIs stay registered and serve the current panel, so conversations
// and host definitions that still name them keep working.
export const WIDGET_URI = 'ui://zodiacs/sky-events-v7.html';
export const LEGACY_WIDGET_URIS = ['ui://zodiacs/sky-events-v6.html', 'ui://zodiacs/sky-events-v5.html', 'ui://zodiacs/sky-events-v4.html', 'ui://zodiacs/sky-events-v3.html', 'ui://zodiacs/sky-events-v2.html', 'ui://zodiacs/sky-events-v1.html'] as const;
/** 0.7.4 moves Chart Studio from chart-studio-v8 for its fonts, which load from zodiacs.org first. */
export const STUDIO_URI = 'ui://zodiacs/chart-studio-v9.html';
export const LEGACY_STUDIO_URIS = ['ui://zodiacs/chart-studio-v8.html', 'ui://zodiacs/chart-studio-v7.html', 'ui://zodiacs/chart-studio-v6.html', 'ui://zodiacs/chart-studio-v5.html', 'ui://zodiacs/chart-studio-v4.html', 'ui://zodiacs/chart-studio-v3.html', 'ui://zodiacs/chart-studio-v2.html', 'ui://zodiacs/chart-studio-v1.html'] as const;
/** The first Chart Studio URI, kept for existing callers. */
export const LEGACY_STUDIO_URI = 'ui://zodiacs/chart-studio-v1.html';
export { HOROSCOPE_URI, LEGACY_HOROSCOPE_URIS };
/** The occasion tools' panel, offered only while ZODIACS_OCCASIONS_ENABLED=1. 0.7.4 moves it from occasions-v12 for the compact first screen, one-tap next steps and the friends comparison. */
export const OCCASIONS_URI = 'ui://zodiacs/occasions-v14.html';
/**
 * The five coverage tools' panel, registered only while those tools are offered. readings-v1 and readings-v2
 * were built for staging drives and are retired: panel-fingerprints.json keeps their hashes so neither name
 * can be reused for other bytes.
 */
export const READINGS_URI = 'ui://zodiacs/readings-v15.html';
export const LEGACY_READINGS_URI = 'ui://zodiacs/readings-v3.html';
/**
 * Every earlier address of the readings panel, newest first. 0.7.0 moved it from readings-v5 for the cards' new pictures
 * and translated page links; it moved from readings-v7 when the cards began taking the list of translated pages from each
 * answer (zodiacs/localPages), 0.7.2 moved it from readings-v9 for the dedicated headline, next step and sky alert
 * slots and degrees that never read 30, and 0.7.4 moved it from readings-v11 for the compact first screen, one-tap
 * next steps, the retrograde pictures and fonts that load from zodiacs.org first.
 */
export const LEGACY_READINGS_URIS = ['ui://zodiacs/readings-v13.html', 'ui://zodiacs/readings-v11.html', 'ui://zodiacs/readings-v9.html', 'ui://zodiacs/readings-v7.html', 'ui://zodiacs/readings-v5.html', LEGACY_READINGS_URI] as const;
/**
 * The readings panel while ZODIACS_SKY_EVENTS_ENABLED=1, for get_natal_chart alone: the same cards, with the lunar
 * nodes and Chiron listed in the birth chart (src/ai-tools/readings-panel/views-sky-events.tsx). Switched off, nothing names it.
 */
export const READINGS_SKY_EVENTS_URI = 'ui://zodiacs/readings-v16.html';
export const LEGACY_READINGS_SKY_EVENTS_URI = 'ui://zodiacs/readings-v4.html';
/** Every earlier address of that panel, newest first. It moves with the readings panel (0.7.0 from readings-v6, then from readings-v8, 0.7.2 from readings-v10 and 0.7.4 from readings-v12). */
export const LEGACY_READINGS_SKY_EVENTS_URIS = ['ui://zodiacs/readings-v14.html', 'ui://zodiacs/readings-v12.html', 'ui://zodiacs/readings-v10.html', 'ui://zodiacs/readings-v8.html', 'ui://zodiacs/readings-v6.html', LEGACY_READINGS_SKY_EVENTS_URI] as const;
/**
 * The branded inline card panel for the sky fact check and the seven feature funnels (nine tools: check_sky_fact,
 * astrocartography, Vedic signs, Year Ahead Score, solar return, good days, retrogrades for you, Your Day, and
 * numerology; tarot intentionally excluded). Since 0.7.3 check_sky_fact, one of the six released tools, opens it, so
 * the panel is registered on every server, appended after every other resource.
 */
export const FEATURES_URI = 'ui://zodiacs/features-v7.html';
/**
 * The feature cards' earlier addresses, newest first. 0.7.0 moved the panel from features-v1 for the cards' new pictures
 * and translated page links; it moved from features-v2 when the cards began taking the list of translated pages from
 * each answer, 0.7.2 moved it from features-v3 for the dedicated headline, next step and sky alert slots, 0.7.3
 * moved it from features-v4 for the sky fact check's card, and 0.7.4 moved it from features-v5 for the compact first
 * screen, one-tap next steps and fonts that load from zodiacs.org first.
 */
export const LEGACY_FEATURES_URIS = ['ui://zodiacs/features-v6.html', 'ui://zodiacs/features-v5.html', 'ui://zodiacs/features-v4.html', 'ui://zodiacs/features-v3.html', 'ui://zodiacs/features-v2.html', 'ui://zodiacs/features-v1.html'] as const;
export const LEGACY_OCCASIONS_URIS = ['ui://zodiacs/occasions-v13.html', 'ui://zodiacs/occasions-v12.html', 'ui://zodiacs/occasions-v11.html', 'ui://zodiacs/occasions-v10.html', 'ui://zodiacs/occasions-v9.html', 'ui://zodiacs/occasions-v8.html', 'ui://zodiacs/occasions-v7.html', 'ui://zodiacs/occasions-v6.html', 'ui://zodiacs/occasions-v5.html', 'ui://zodiacs/occasions-v4.html', 'ui://zodiacs/occasions-v3.html', 'ui://zodiacs/occasions-v2.html', 'ui://zodiacs/occasions-v1.html'] as const;
export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, openWorldHint: false, idempotentHint: true } as const;

/** What people see on the tool-call line and in the plugin's details. */
export const TOOL_TITLES: Record<AiToolName, string> = {
  get_capabilities: 'What Zodiacs can do',
  get_moment_chart: 'Sky chart for a moment',
  get_sky: 'Sky right now',
  get_upcoming_events: 'Coming up in the sky',
  check_sky_fact: 'Check a sky fact',
  get_horoscope: 'Horoscopes',
  open_chart_studio: 'Chart Studio',
  get_occasion_sky: 'The sky on a day',
  get_life_milestones: 'Life milestones',
  get_compatibility: 'Compare two charts',
  find_chart_twins: 'Chart twins',
  get_famous_chart: 'A famous birth chart',
  get_birthday: 'Your birthday',
  get_sky_calendar: 'Sky calendar for your calendar app',
  get_natal_chart: 'Birth chart readout',
  get_horoscope_period: 'Monthly, yearly and weekly horoscopes',
  get_chinese_zodiac: 'Chinese zodiac',
  get_personal_transits: 'Your transits',
  explain_astrology: 'Astrology explained',
  find_birthplace: 'Find a birthplace',
  search_sky_events: 'Search sky events',
  get_year_score: 'Year Ahead Score',
  get_solar_return: 'Your solar return',
  get_numerology: 'Numerology numbers',
  find_good_days: 'Find good days',
  draw_tarot: 'Tarot draw',
  ...personalRecord((tool) => tool.title),
};

const instant = z.string().min(20).max(29).describe('A moment as an ISO 8601 time with Z or an offset, such as 2026-10-08T09:00:00-06:00 (years 1800 to 2199).');
export const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,3}$/;
const zone = z.string().min(1).max(64).regex(ZONE_PATTERN).describe("The person's time zone, such as America/Mexico_City or America/New_York. Without it, times are in UTC.");
const date = z.string().regex(/^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$/);
const wallClock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
/** The fields each kind of sky fact check takes besides its moment: a body and a sign, a body, or a Moon phase. */
export const SKY_FACT_FIELDS: Readonly<Record<'sign' | 'retrograde' | 'ingress' | 'phase', readonly ('body' | 'sign' | 'phase')[]>> = {
  sign: ['body', 'sign'], retrograde: ['body'], ingress: ['body', 'sign'], phase: ['phase'],
};
const SKY_FACT_CHECK: Readonly<Record<keyof typeof SKY_FACT_FIELDS, string>> = { sign: 'A sign check', retrograde: 'A retrograde check', ingress: 'An ingress check', phase: 'A Moon phase check' };

export const INPUT_SCHEMAS = {
  get_capabilities: z.strictObject({}),
  open_chart_studio: z.strictObject({}),
  get_moment_chart: momentChartInput,
  get_sky: z.strictObject({ instant: instant.optional(), zone: zone.optional(), bodies: z.array(z.enum(POSITION_BODIES)).min(1).max(12).optional() }),
  get_upcoming_events: z.strictObject({ from: instant.optional(), to: instant.optional(), zone: zone.optional(), bodies: z.array(z.enum(EVENT_BODIES)).min(1).max(10).optional(), kinds: z.array(z.enum(EVENT_KINDS)).min(1).max(3).optional() }).superRefine((args, context) => {
    // Native sidebar/thread entrypoints invoke the tool with exactly {}.
    // Every explicit search must still supply both bounds.
    if ((!args.from || !args.to) && Object.keys(args).length !== 0) context.addIssue({ code: 'custom', message: 'Supply both from and to, or an empty object for the next seven days in UTC.' });
  }),
  check_sky_fact: z.strictObject({ kind: z.enum(['sign', 'retrograde', 'ingress', 'phase']), body: z.enum(EVENT_BODIES).optional(), sign: z.enum(SIGN_SLUGS).optional(), phase: z.enum(PHASE_NAMES).optional(), instant: instant.optional(), date: date.optional(), zone: zone.optional() }).superRefine((args, context) => {
    // Which of body, sign and phase each kind takes, as the compute API reads them (parseSkyFactRequest), named
    // before anything is calculated. A refinement adds nothing to the published JSON schema, so tools/list keeps its bytes.
    // Only a kind the schema knows is read, so a sentence never carries a word from the request.
    if (!Object.hasOwn(SKY_FACT_FIELDS, args.kind)) return;
    const takes: readonly string[] = SKY_FACT_FIELDS[args.kind];
    for (const field of ['body', 'sign', 'phase'] as const) {
      if (takes.includes(field) && args[field] === undefined) context.addIssue({ code: 'custom', path: [field], message: `${field} is required.` });
      else if (!takes.includes(field) && args[field] !== undefined) context.addIssue({ code: 'custom', path: [field], message: `${SKY_FACT_CHECK[args.kind]} takes no ${field}.` });
    }
  }),
  get_occasion_sky: z.strictObject({
    occasion: z.enum(ASSISTANT_OCCASION_KINDS).describe('What the day is: wedding, anniversary, met (the day they met), birthday, pet, home, job, graduation, retirement or gathering.'),
    date: date.optional().describe('The day, such as 2027-09-18 (years 1800 to 2199). Needed unless searchFrom and searchTo are given.'),
    searchFrom: date.optional().describe('To find the best days: the first day of the window to search, such as 2027-09-01. Give it with searchTo.'),
    searchTo: date.optional().describe('The last day of the window to search, such as 2027-09-30, at most 92 days after searchFrom counting both days. Every day is rated and the three best come back.'),
    time: wallClock.optional().describe('The local clock time, such as 16:30, if the person gives one. Needs zone.'),
    zone: zone.optional().describe("The place's time zone, such as Europe/Lisbon. Needed with a time or a place."),
    latitude: z.number().min(-90).max(90).optional().describe("Optional. The place's latitude, used only to work out sunset, golden hour and the evening sky there. Give it with longitude and zone. Nothing is stored."),
    longitude: z.number().min(-180).max(180).optional().describe("Optional. The place's longitude, with latitude, for the evening sky. Nothing is stored."),
    place: z.string().min(1).max(80).optional().describe('Optional place name printed on the card, such as Lisbon, Portugal. Display only: it is not used in the calculation and is not stored.'),
    names: z.string().min(1).max(60).optional().describe('Optional: up to two first names to print on the card, only if the person asks for them. Display only, not stored.'),
  }).superRefine((args, context) => {
    if ((args.latitude === undefined) !== (args.longitude === undefined)) context.addIssue({ code: 'custom', message: 'Give latitude and longitude together.' });
    if ((args.time !== undefined || args.latitude !== undefined) && !args.zone) context.addIssue({ code: 'custom', message: 'A time or a place needs its time zone.' });
    if ((args.searchFrom === undefined) !== (args.searchTo === undefined)) context.addIssue({ code: 'custom', message: 'Give searchFrom and searchTo together.' });
    if (args.date === undefined && args.searchFrom === undefined) context.addIssue({ code: 'custom', message: 'Give a date, or a window to search.' });
  }),
  get_life_milestones: z.strictObject({
    birthDate: date.describe('The birth date, such as 1997-03-15.'),
    time: wallClock.optional().describe('The birth time on the local clock, if known. Needs zone.'),
    zone: zone.optional().describe("The birthplace's time zone, such as Europe/London. Needed with a time."),
    longitude: z.number().min(-180).max(180).optional().describe("The birthplace's longitude, if known, for birth times before standard time."),
  }).superRefine((args, context) => {
    if (args.time !== undefined && !args.zone) context.addIssue({ code: 'custom', message: 'A birth time needs its time zone.' });
  }),
  get_compatibility: compatibilityInput,
  find_chart_twins: chartTwinsInput,
  get_famous_chart: famousChartInput,
  get_birthday: birthdayInput,
  get_sky_calendar: skyCalendarInput,
  get_natal_chart: natalChartInput,
  get_horoscope_period: horoscopePeriodInput,
  get_chinese_zodiac: chineseZodiacInput,
  get_personal_transits: personalTransitsInput,
  explain_astrology: explainInput,
  find_birthplace: birthplaceInput,
  search_sky_events: skyEventsInput,
  // The person's own birth details only; the public-figure form is YEAR_SCORE_PEOPLE_INPUT (inputSchemaFor).
  get_year_score: yearScoreSelfInput,
  get_solar_return: solarReturnInput,
  get_numerology: numerologyInput,
  find_good_days: goodDaysInput,
  draw_tarot: tarotInput,
  ...personalRecord((tool) => tool.input),
  get_horoscope: z.strictObject({
    sign: z.enum(HOROSCOPE_SIGNS).optional().describe('Sun sign. Leave it out to let the person choose; never guess it.'),
    period: z.enum(HOROSCOPE_PERIODS).optional().describe('day (the default) or week.'),
    focus: z.enum(HOROSCOPE_FOCUSES).optional().describe('For a daily reading: general (the default), love or career.'),
    date: date.optional().describe("A date such as 2026-10-08. Leave it out for the person's today."),
    zone: zone.optional(),
    birthDate: date.optional().describe("Optional: the person's birth date, for a personal forecast of their week from their own chart. Not stored."),
    birthTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u).optional().describe('Optional birth time on the local clock; needs birthZone. Not stored.'),
    birthZone: zone.optional().describe("Optional: the birthplace's time zone, needed with birthTime. Not stored."),
  }).refine((args) => args.birthDate !== undefined || (args.birthTime === undefined && args.birthZone === undefined), { message: 'A birth time or birthplace zone needs the birth date.' }),
};

const link = z.object({ title: z.string(), url: z.url() });

// The published connector definitions freeze the ephemeris field separately from the compute API.
const publishedBackendSchema = {
  ...COMPUTE_SCHEMAS.Backend,
  properties: {
    ...(COMPUTE_SCHEMAS.Backend.properties as Record<string, unknown>),
    ephemeris: {
      type: 'object',
      required: ['name', 'version'],
      properties: { name: { const: 'astronomy-engine' }, version: { type: 'string' } },
    },
  },
};
// Engine 2.0.0 adds the continuous-utc basis, the model source and three chart flags to the compute API. The
// connector's time schema follows the compute API's, with continuous-utc and model, as Dias approved on 23 November 2026
// (src/ai-tools/published-tools.ts, asContinuousUtc). The three new chart flags keep the published list until a
// connector release may change it; at run time flags are checked only as objects (computeValue below).
const publishedChartFlagSchema = { enum: ['dst-gap', 'dst-fold', 'lmt', 'no-time', 'polar-fallback', 'outside-reference-span', 'delta-t-extrapolated', 'de440-unavailable', 'outside-de440-span'] };
const publishedLocalResolutionSchema = {
  ...COMPUTE_SCHEMAS.LocalResolution,
  properties: {
    ...(COMPUTE_SCHEMAS.LocalResolution.properties as Record<string, unknown>),
    flags: { type: 'array', items: { enum: ['dst-gap', 'dst-fold', 'lmt'] } },
  },
};
const PUBLISHED_COMPUTE_SCHEMAS: Readonly<Record<string, unknown>> = {
  Backend: publishedBackendSchema,
  ChartFlag: publishedChartFlagSchema,
  LocalResolution: publishedLocalResolutionSchema,
};
const connectorComputeSchema = (name: string) => PUBLISHED_COMPUTE_SCHEMAS[name] ?? COMPUTE_SCHEMAS[name];

/** A compute API schema with its references to other components written out, so it stands alone in a tool's schema. */
function inlined(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(inlined);
  if (!schema || typeof schema !== 'object') return schema;
  const node = schema as Record<string, unknown>;
  if (typeof node.$ref === 'string') {
    const component = connectorComputeSchema(node.$ref.replace('#/components/schemas/', ''));
    if (!component) throw new Error(`No compute API component for ${node.$ref}`);
    return inlined(component);
  }
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, inlined(value)]));
}

/**
 * A value the compute API returns, carried in a result as the API returns it. Its schema is the one the API
 * documents for it (components.schemas in /api/v1/openapi.json), so every part of it states its type; at run time
 * it is still checked only as an object, as before, so the server never refuses its own calculation over a field
 * the API documents loosely.
 */
function computeValue(component: string): z.ZodType<Record<string, unknown>> {
  const schema = connectorComputeSchema(component);
  if (!schema) throw new Error(`No compute API component ${component}`);
  return z.unknown()
    .refine((value) => typeof value === 'object' && value !== null && !Array.isArray(value), { message: `Expected the compute API's ${component}` })
    .meta(inlined(schema) as Record<string, unknown>) as z.ZodType<Record<string, unknown>>;
}
const calculationOf = <R extends z.ZodType>(result: R) => z.object({
  schema: z.string(), result, receipt: computeValue('ComputeReceipt'), backend: computeValue('Backend'),
  cite: z.object({ url: z.url(), receipt: z.string(), engine: z.string(), version: z.string() }),
});
/** The engine's conventions and coverage statements, as its receipts write them: a name for each, and its value. */
const statements = z.record(z.string(), z.string());
const limits = z.object({
  from: z.string(), to: z.string(), eventWindowDays: z.number().int(), eventKinds: z.array(z.enum(EVENT_KINDS)),
  samples: z.number().int(), factSamples: z.number().int(),
});
const localTime = z.object({ utc: z.string(), zone: z.string(), display: z.string() });
const body = z.object({ body: z.string(), lon: z.number(), lat: z.number(), speed: z.number(), retrograde: z.boolean(), sign: z.string(), degree: z.number() });
const positionResult = z.object({ instants: z.array(z.object({ instant: z.string(), bodies: z.array(body), deltaT: computeValue('DeltaT'), timeScale: computeValue('TimeScale'), flags: z.array(z.string()) })) });
const event = z.object({ kind: z.enum(EVENT_KINDS), at: z.string(), localAt: z.string(), body: z.string().optional(), sign: z.string(), type: z.string().optional(), retrograde: z.boolean().optional(), lon: z.number().optional(), degree: z.number().optional() });
const personal = z.object({ timeKnown: z.boolean(), items: z.array(z.object({ title: z.string(), line: z.string(), when: z.string() })), note: z.string() });
const horoscope = z.object({
  status: z.enum(['available', 'unavailable', 'choose-sign']),
  sign: z.enum(HOROSCOPE_SIGNS).optional(),
  signName: z.string().optional(),
  period: z.enum(HOROSCOPE_PERIODS),
  focus: z.enum(HOROSCOPE_FOCUSES),
  date: z.string(),
  dateLabel: z.string(),
  zone: z.string(),
  zoneLabel: z.string(),
  zoneSource: z.enum(['request', 'assistant', 'default']),
  reading: z.object({ title: z.string(), paragraphs: z.array(z.object({ heading: z.string().optional(), text: z.string() })) }).optional(),
  why: z.object({ note: z.string(), facts: z.array(z.object({ text: z.string(), when: z.string() })), houses: z.array(z.string()) }).optional(),
  available: z.array(z.object({ date: z.string(), label: z.string() })).optional(),
  message: z.string().optional(),
  personal: personal.optional(),
  /** The share link for the reading shown, when there is one. */
  shareUrl: z.url().nullable().optional(),
  disclosure: z.string(),
  /** 0.7.2: the one major sky event of the next 48 hours, for a day's reading that has one (../sky-alerts.ts). */
  skyAlert: z.string().optional(),
  /** 0.7.2: one next step drawn from the reading (../answer-delight.ts). */
  nextStep: z.string().optional(),
});
const clockTime = z.object({ utc: z.string(), local: z.string() });
const occasionNote = 'Astrology’s reading of the day, for insight and fun, not a guarantee of how it will go.';
const occasionSky = z.object({
  occasion: z.enum(ASSISTANT_OCCASION_KINDS), date: z.string(), time: z.string().nullable(), zone: z.string().nullable(),
  place: z.string().nullable(), names: z.string().nullable(),
  card: z.object({ title: z.string(), interpretation: z.string(), closing: z.string() }),
  instant: clockTime, instantIs: z.enum(['given-time', 'local-noon', 'utc-noon']),
  sky: z.object({
    bodies: z.array(z.object({ body: z.string(), sign: z.string(), degree: z.number(), retrograde: z.boolean() })),
    moon: z.object({ phase: z.string(), illuminationPercent: z.number(), waxing: z.boolean() }),
    retrograde: z.array(z.string()),
  }),
  moonSignChange: z.object({ from: z.string(), to: z.string() }).nullable(),
  evening: z.object({
    sunrise: clockTime.nullable(), sunset: clockTime.nullable(),
    goldenHour: z.object({ start: clockTime, end: clockTime }).nullable(), civilDusk: clockTime.nullable(),
    moonrise: clockTime.nullable(), moonset: clockTime.nullable(),
    moonHighest: z.object({ at: clockTime, altitude: z.number() }).nullable(),
    planetsAfterDusk: z.array(z.string()), flags: z.array(z.string()),
  }).nullable(),
  rating: z.object({ score: z.number().int().min(0).max(100), verdict: z.string(), reasons: z.array(z.string()) }),
  /** With a search window: the three best-rated days in it, best first; the card is for date, else the best day. */
  bestDays: z.object({
    from: z.string(), to: z.string(), days: z.number().int().min(1).max(BEST_DAYS_MAX_WINDOW),
    best: z.array(z.object({ date: z.string(), score: z.number().int().min(0).max(100), verdict: z.string(), reasons: z.array(z.string()) })).max(3),
  }).nullable(),
  cardUrl: z.url().nullable(),
  shareUrl: z.url().nullable(),
  note: z.literal(occasionNote),
});
const milestone = z.object({
  kind: z.enum(['jupiter-return', 'saturn-return', 'uranus-opposition']), name: z.string(), index: z.number(), age: z.number(),
  first: z.string(), last: z.string(), passes: z.array(z.object({ at: z.string(), retrograde: z.boolean() })),
});
const lifeMilestones = z.object({
  birthDate: z.string(), timeKnown: z.boolean(), asOf: z.string(),
  milestones: z.array(milestone), next: milestone.nullable(),
  numbers: z.object({ fullMoons: z.number(), mercuryRetrogrades: z.number(), jupiterReturns: z.number() }),
  cardUrl: z.url().nullable(),
  shareUrl: z.url().nullable(),
  note: z.literal('Dates of computed crossings and their traditional astrological names. Without a birth time, a pass can move by about a day.'),
});
export const OCCASION_NOTE = occasionNote;

const dataSchemas = {
  open_chart_studio: z.object({ title: z.literal('Chart Studio'), calculation: z.literal('browser-local'), initialChart: z.literal('birth-details'), sharing: z.literal('user-reviewed-selection-only') }),
  get_capabilities: z.object({ name: z.literal('Zodiacs'), version: z.string(), engine: computeValue('Backend'), tools: z.array(z.enum(ALL_AI_TOOL_NAMES)), limits, conventions: statements, coverage: statements, privacy: z.string(), limitations: z.array(z.string()) }),
  get_moment_chart: momentChartData,
  get_sky: z.object({ mode: z.enum(['current-instant', 'requested-instant']), time: localTime, calculation: calculationOf(positionResult), moonPhase: z.object({ name: z.string(), angle: z.number(), illumination: z.number() }), interpretation: z.literal('Astronomical calculations; no personal prediction is supplied.') }),
  get_upcoming_events: z.object({ from: z.string(), to: z.string(), zone: z.string(), events: z.array(event), calculation: calculationOf(computeValue('EventsResult')), completeness: z.literal('tested-not-proven') }),
  check_sky_fact: z.object({
    answer: z.enum(['true', 'false', 'depends']), calculation: calculationOf(computeValue('SkyFactResult')), interpretation: z.literal('The verdict checks an astronomical proposition, not an astrological prediction.'),
    /** 0.7.3: the fact in one plain line, from the answer's own numbers (./features/sky-fact.ts). */
    headline: z.string().optional(),
    /** 0.7.3: for a retrograde check, when the planet next turns and in which sign, when the search finds it inside the engine's span. */
    nextChange: z.string().optional(),
    /** 0.7.3: one next step drawn from the kind of check. */
    nextStep: z.string().optional(),
    /** 0.7.4: the one major sky event of the 48 hours after the moment checked, for a check of now or later (./features/sky-fact.ts, skyFactAlertLine). */
    skyAlert: z.string().optional(),
  }),
  get_horoscope: horoscope,
  get_occasion_sky: occasionSky,
  get_life_milestones: lifeMilestones,
  get_compatibility: compatibilityResult,
  find_chart_twins: chartTwinsData,
  get_famous_chart: famousChartData,
  get_birthday: birthdayData,
  get_sky_calendar: skyCalendarData,
  get_natal_chart: natalChartData,
  get_horoscope_period: horoscopePeriodData,
  get_chinese_zodiac: chineseZodiacData,
  get_personal_transits: personalTransitsData,
  explain_astrology: explainData,
  find_birthplace: birthplaceData,
  search_sky_events: skyEventsData,
  get_year_score: yearScoreData,
  get_solar_return: solarReturnData,
  get_numerology: numerologyData,
  find_good_days: goodDaysData,
  draw_tarot: tarotData,
};

export const ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(ALL_AI_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** The 0.6.0 tools' refusal: the same shape, naming only their own tools, so the 0.5 schemas keep their bytes. */
export const COVERAGE_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(COVERAGE_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** find_birthplace names only itself, so the five coverage tools keep their error enum. */
export const PLACE_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(PLACE_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** search_sky_events names only itself, as find_birthplace does. */
export const SKY_EVENTS_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(SKY_EVENTS_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** get_solar_return names only itself. */
export const SOLAR_RETURN_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(SOLAR_RETURN_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** get_year_score names only itself. */
export const YEAR_SCORE_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(YEAR_SCORE_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** get_numerology names only itself. */
export const NUMEROLOGY_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(NUMEROLOGY_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** find_good_days names only itself, as search_sky_events does. */
export const GOOD_DAYS_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(GOOD_DAYS_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** draw_tarot names only itself. */
export const TAROT_ERROR_SCHEMA = z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.enum(TAROT_TOOL_NAMES), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
/** A personal tool's refusal names only itself, so no published error enum changes. */
const personalErrorSchema = (tool: string) => z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(false), tool: z.literal(tool), error: z.object({ code: z.string(), message: z.string(), retryAfterSeconds: z.number().optional() }) });
function outputSchema<T extends AiToolName, S extends z.ZodType>(tool: T, data: S) {
  const error = (COVERAGE_TOOL_NAMES as readonly string[]).includes(tool)
    ? COVERAGE_ERROR_SCHEMA
    : (PLACE_TOOL_NAMES as readonly string[]).includes(tool) ? PLACE_ERROR_SCHEMA
      : (SKY_EVENTS_TOOL_NAMES as readonly string[]).includes(tool) ? SKY_EVENTS_ERROR_SCHEMA
        : (YEAR_SCORE_TOOL_NAMES as readonly string[]).includes(tool) ? YEAR_SCORE_ERROR_SCHEMA
          : (SOLAR_RETURN_TOOL_NAMES as readonly string[]).includes(tool) ? SOLAR_RETURN_ERROR_SCHEMA
            : (NUMEROLOGY_TOOL_NAMES as readonly string[]).includes(tool) ? NUMEROLOGY_ERROR_SCHEMA
              : (GOOD_DAYS_TOOL_NAMES as readonly string[]).includes(tool) ? GOOD_DAYS_ERROR_SCHEMA
                : (TAROT_TOOL_NAMES as readonly string[]).includes(tool) ? TAROT_ERROR_SCHEMA
                  : (PERSONAL_TOOL_NAMES as readonly string[]).includes(tool) ? personalErrorSchema(tool) : ERROR_SCHEMA;
  return z.union([
    z.object({ schema: z.literal(AI_RESULT_SCHEMA), ok: z.literal(true), tool: z.literal(tool), data, links: z.array(link) }),
    tool === MOMENT_CHART_TOOL ? ERROR_SCHEMA.extend({ tool: z.literal(MOMENT_CHART_TOOL) }) : error,
  ]);
}
export const OUTPUT_SCHEMAS = {
  open_chart_studio: outputSchema('open_chart_studio', dataSchemas.open_chart_studio),
  get_moment_chart: outputSchema(MOMENT_CHART_TOOL, momentChartData),
  get_capabilities: outputSchema('get_capabilities', dataSchemas.get_capabilities), get_sky: outputSchema('get_sky', dataSchemas.get_sky),
  get_upcoming_events: outputSchema('get_upcoming_events', dataSchemas.get_upcoming_events), check_sky_fact: outputSchema('check_sky_fact', dataSchemas.check_sky_fact),
  get_horoscope: outputSchema('get_horoscope', dataSchemas.get_horoscope),
  get_occasion_sky: outputSchema('get_occasion_sky', dataSchemas.get_occasion_sky),
  get_life_milestones: outputSchema('get_life_milestones', dataSchemas.get_life_milestones),
  get_compatibility: outputSchema('get_compatibility', dataSchemas.get_compatibility),
  find_chart_twins: outputSchema('find_chart_twins', dataSchemas.find_chart_twins),
  get_famous_chart: outputSchema('get_famous_chart', dataSchemas.get_famous_chart),
  get_birthday: outputSchema('get_birthday', dataSchemas.get_birthday),
  get_sky_calendar: outputSchema('get_sky_calendar', dataSchemas.get_sky_calendar),
  get_natal_chart: outputSchema('get_natal_chart', dataSchemas.get_natal_chart),
  get_horoscope_period: outputSchema('get_horoscope_period', dataSchemas.get_horoscope_period),
  get_chinese_zodiac: outputSchema('get_chinese_zodiac', dataSchemas.get_chinese_zodiac),
  get_personal_transits: outputSchema('get_personal_transits', dataSchemas.get_personal_transits),
  explain_astrology: outputSchema('explain_astrology', dataSchemas.explain_astrology),
  find_birthplace: outputSchema('find_birthplace', dataSchemas.find_birthplace),
  search_sky_events: outputSchema('search_sky_events', dataSchemas.search_sky_events),
  get_year_score: outputSchema('get_year_score', dataSchemas.get_year_score),
  get_solar_return: outputSchema('get_solar_return', dataSchemas.get_solar_return),
  get_numerology: outputSchema('get_numerology', dataSchemas.get_numerology),
  find_good_days: outputSchema('find_good_days', dataSchemas.find_good_days),
  draw_tarot: outputSchema('draw_tarot', dataSchemas.draw_tarot),
  ...personalRecord((tool) => outputSchema(tool.name as PersonalToolName, tool.data)),
};

/** Read by the assistant and shown to people in the plugin's details: plain first sentence, then routing detail. */
export const TOOL_DESCRIPTIONS: Record<AiToolName, string> = {
  open_chart_studio: "Opens Chart Studio, an interactive birth chart that the person fills in themselves with a birth date, a place and, if known, a time. The chart is calculated inside the panel. It takes no input, so it opens before any birth detail is given. It fits a request for a birth chart, a rising sign or a Moon sign when no birth date is in the conversation, and someone who wants to explore their own chart: the person enters the details in the panel, so nothing has to be asked for beforehand. The assistant sees only the parts of the chart the person chooses to share.",
  get_capabilities: "Returns a list of what Zodiacs can do, its limits and how it handles privacy. It takes no input and needs no sign-in or birth details. It fits a question about what Zodiacs can do, or about its limits. It describes the service and calculates nothing. Zodiacs does not schedule anything, pick stocks or investments, make health predictions or guarantee outcomes.",
  get_moment_chart: MOMENT_ROUTING,
  get_sky: "Returns where the Sun, the Moon and the planets are now or at a given moment, with the Moon's phase. It fits a question about the sky at one moment, with no person's chart involved. It is astronomy only and makes no personal prediction. Moments run from 1800 to 2199. It takes an optional time zone; without one its times are in UTC. It gives positions for a moment, with no houses or rising sign.",
  get_upcoming_events: "Lists changes in the sky over a window of up to 92 days: planets changing sign, planets turning retrograde or direct, and new and full Moons. With no input it covers the next seven days. It fits a question about what is coming up in the sky over the next days or weeks. A yes or no about one body, or when one planet next turns retrograde or direct, is check_sky_fact's question; this tool lists every change in the window. It does not list eclipses or every aspect. It lists dates and makes no prediction. A request to set a reminder or an alert, or to schedule anything, is not a request for this tool, not even to look the date up first: Zodiacs sets no reminders and schedules nothing. Nor is a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee. The window is at most 92 days, within 1800 to 2199. Without a time zone its times are in UTC. Its times for a slow planet's sign change come from the engine and can differ from NASA JPL Horizons by hours: for Neptune entering Aries on 26 January 2026 it gives 14:32 UTC, where Horizons gives 17:35 UTC.",
  check_sky_fact: "Checks one claim about the sky and answers yes, no, or that it depends on the time zone when the answer changes during that day. It checks four kinds of claim: a body's sign, whether a planet is retrograde, a sign change on a date, and a Moon phase on a date. It fits a question such as 'Is Mercury retrograde today?' or 'Did the Sun enter Libra on 23 September?'. A retrograde check also gives when the planet next turns retrograde or direct and in which sign, in nextChange, so a question such as 'When is Mercury next retrograde?' fits here. When a major sky event falls in the 48 hours after the moment checked, skyAlert names it. Omitting both instant and date checks a sign or retrograde right now. It is astronomy only and cannot check a prediction. Whether a retrograde, a sign or a Moon phase makes a good time to buy, sell, bet or invest is not a claim about the sky. A request for a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee is not a request for this tool, not even as a first step: Zodiacs does not do this, and no sky fact is checked for it. Dates run from 1800 to 2199. Its times for a slow planet's sign change carry the same limit as get_upcoming_events: it gives 14:31:41 UTC for Neptune entering Aries on 26 January 2026, where NASA JPL Horizons gives 17:35 UTC. API documentation: https://zodiacs.org/developers/compute/.",
  get_horoscope: "Returns the Sun-sign horoscope Zodiacs publishes for a date: general, love or career for a day, or general for the week. With a birth date it adds a personal forecast for the week from that person's own chart, in dated lines. Each reading is dated and carries a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. shareUrl is the link for sharing the reading. It fits a request for a daily or weekly horoscope or a reflective reading for a sign. A horoscope asked for with no sign named still belongs here: it opens with the sign left for the person to choose. Daily readings exist for the day before, the day of and the day after the current edition. Limits: no betting tips, sports picks, stock picks, investment timing, financial forecasts, election forecasts, health predictions or guaranteed outcomes, including when such a request mentions a horoscope. A request for one of those is not a request for this tool, not even as a first step: Zodiacs does not do this, and no horoscope is fetched for it. For a birth date under 18 there is no love or romance reading: the general reading stands in, with a note that says so. With no birth date it has no way to know the reader's age. It refuses a birth date less than 13 years ago. There is no horoscope for a named child under 13, meaning a particular child the request names or points to, such as someone's nine-year-old daughter, whatever the sign and with or without a birth date. A Sun sign on its own, with no name and no birth date, gets the general horoscope for that sign. Birth details are used for this answer only: never stored, logged or put in a link. Zodiacs sends no notifications and schedules nothing, so a reminder or a horoscope on a schedule is not a request for this tool either. Its results include a link to the sign-up page for the daily email.",
  get_occasion_sky: "Describes the sky on a day that matters to someone: the Sun and Moon signs, the Moon's phase and any retrograde planets, with a card title and short lines. With a place it adds sunset, golden hour, dusk, the Moon and the planets visible that evening. It rates the date from 0 to 100 with a verdict, the astrological reasons (Venus, the Moon's phase and sign, retrograde planets) and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. Given a window of up to 92 days as searchFrom and searchTo it rates every day and returns the three best-rated days. It rates one date per call. cardUrl is the complete link to the printable card, including every field after #; when cardUrl is null, the returned page link takes its place. shareUrl is the link for sharing the rating. It fits a wedding, an anniversary, the day two people met, a birthday, a pet, a new home, a job, a graduation, a retirement or a gathering. The rating is astrology's traditional reading; it never guarantees how the day will go. A birthday card for a day in the last 13 years is refused. A card's link carries the occasion's own day, time, zone and rounded coordinates, and no name. The place name and first names are printed on the card only and are not used in the calculation.",
  get_life_milestones: "Lists astrology's life milestones from a birth date: each Jupiter return (about every 12 years), the Saturn returns (around 29, 58 and 88) and the Uranus opposition (around midlife), with dates, ages and every pass of a retrograde loop, the next one coming, and counts of the full Moons and Mercury retrogrades since birth. It fits a question about a Saturn return or another lifetime return, from a known birth date. It makes no prediction. A birth date is enough; a birth time needs the birthplace's time zone. It refuses a birth date less than 13 years ago. Its share link shows the milestone and the age at it, never the birth date.",
  get_compatibility: "Compares two birth charts: the two people's Sun, Moon and rising signs, the closest contacts between their planets with what each traditionally means, and how their elements balance. It returns a score out of 100, scores for attraction, communication and long-term stability, a verdict, a headline and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. One side can be a famous person whose chart Zodiacs publishes. It fits a question about compatibility between two adults, or between a person and a published famous person. relationship says how the two know each other: partners, friends, family or colleagues; partners is the default when it is left out. For partners the answer opens with the score out of 100 and its verdict, then attraction, communication and long-term stability, and shareUrl is the link for sharing the score. For friends, family or colleagues the answer opens with how the two tend to interact, its one score is communication, in score.headline, and it carries one question for the two to ask each other, in question, when neither is a famous person. For friends, family or colleagues the tool returns only headline and communication in the score, with no overall score, verdict, attraction or long-term stability, and their answer has no shareUrl, no link to the pair's page and no invitation to a partner. The score is astrology's reading of two charts, not a guarantee of how a relationship will go. Limits: it compares two adults, so when either birth date is under 18 there is no love or romance reading and no score. It refuses a birth date less than 13 years ago. Each person needs a birth date; without a birth time and place there is no rising sign. A famous person's chart is for noon on their birth date, with no Moon or rising sign, and an unknown name returns found: false. Birth details are used for this answer only: never stored, logged or put in a link. For partners its results include a link inviting a partner to compare charts on the site.",
  find_chart_twins: "Finds famous people, among those Zodiacs publishes charts for, whose Sun sign, Moon sign or both match the person's, with a link to each chart. It fits a question about which famous people share someone's sign or chart. A birth date alone compares the Sun only; the Moon needs the birth time and time zone. It searches only the people Zodiacs publishes. It refuses a birth date less than 13 years ago. Its share link carries the signs and never the birth date.",
  get_famous_chart: "Looks up the birth chart of a famous person Zodiacs publishes: Sun and Moon signs and the planets' signs for their birth date, a short introduction and a link to their page. It fits a question about a well-known person's chart or sign. It covers only the people Zodiacs publishes. For anyone else it says it has no chart (found: false) and returns none.",
  get_birthday: "Describes the sky on a birthday: the Sun's sign for the date, its traditional meaning, the decan, and whether the date is on a cusp where the sign depends on the year or time. With a full birth date it resolves a cusp date's sign for that year, or calculates a solar return, the moment the Sun comes back to its birth position. It links to the date's birthday page and names the published famous people born that day. It fits a question about one birthday. It makes no prediction. A month and day is enough for general facts; the full birth date is needed only for a cusp or a solar return. The longitude field is for historical dates when a birthplace kept local mean time, and has no use for a modern birthday. Solar return years run from 1801 to 2199. It refuses a birth date less than 13 years ago. Its share link carries the month and day, never the year.",
  get_sky_calendar: "Returns the link for subscribing to Zodiacs' sky calendar in Google Calendar, Apple Calendar or Outlook, with how to add it and the next few events. The calendar holds new and full Moons, eclipses and retrograde periods and updates itself. It fits someone who wants these events in their own calendar. Event titles come in English, Spanish, Portuguese, French, Italian or Russian. It returns a subscription link; it adds nothing to anyone's calendar itself and schedules nothing.",
  get_natal_chart: "Reads one person's birth chart in the conversation: the Sun, Moon and rising signs, each planet's sign and degree, its house when the birth time and place are known, the closest aspects between the planets, and the balance of elements and modes, each with what astrology traditionally reads into it. It fits someone who has already given their birth date and wants the chart read out; open_chart_studio is the panel for filling one in. A chart, a rising sign or a Moon sign asked for with no birth date in the conversation belongs to open_chart_studio, which opens with no details: the person enters them there, so nothing has to be asked for first. Without a birth time it gives no rising sign and no houses, and on a day the Moon changed sign it gives the Moon sign as two possibilities. The rising sign and houses also need the birthplace's latitude, longitude and time zone, which find_birthplace returns for a town or city. When the birth time fell in a skipped or repeated hour of a clock change, timeNote says which instant was used. Birth dates run from 1800 to 2199. It refuses a birth date less than 13 years ago, so it also refuses a chart for today or for a recent moment; for the sky at a moment there is get_sky. For a birth date under 18 romantic and attraction readings are left out and a note says so. chartUrl opens the birth chart page and carries no birth date, time, place or coordinates.",
  get_horoscope_period: "Returns the Sun-sign reading Zodiacs publishes for a month, a year, or a love or career week, together with that period's sky for the sign: planets changing sign, turning retrograde or direct, new and full Moons and eclipses, placed in the sign's solar houses. A week adds that focus's daily readings. The forecast carries a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. It fits a request for a sign's month or year, or for a love or career week. Monthly readings are published from the first of each month, and yearly readings exist for 2026 and 2027. When a reading is not published it says so and still gives the sky. A month's sky leaves out the Moon's sign changes. A week is for love or career only; a general week and a single day belong to get_horoscope. Limits: focus love is a romance reading for adults, so for anyone under 18 there is no love or romance reading. No betting tips, sports picks, stock picks, investment timing, election forecasts, health predictions or guaranteed outcomes. It takes no birth date, so it cannot know a reader's age. There is no horoscope for a named child under 13, meaning a particular child the request names or points to, whatever the sign. A Sun sign on its own, with no name and no birth date, gets the general reading for that sign. Its results include a link to the sign-up page for the daily email. Its times for a slow planet's sign change carry the same limit as get_upcoming_events.",
  get_chinese_zodiac: "Gives the Chinese zodiac animal, element and yin or yang for a birth date or a year, and the current year's animal. It adds the animal's traditional associations and pairings (the harmonious three, the six-harmony partner and the opposite animal), with links to the animal's page. It fits a question about someone's Chinese zodiac animal, or the animal of a year. A birth date before that year's Lunar New Year belongs to the previous animal year, and the answer gives the Lunar New Year date it used. Years run from 1901 to 2100. Without a time zone the current year is worked out in UTC, and the answer says so. It refuses a full birth date less than 13 years ago; given only a year, it answers.",
  get_personal_transits: "Lists dated transits to one person's birth chart: when the moving planets make exact aspects to the natal planets, and to the rising degree and Midheaven when the birth time and place are known, each with what astrology traditionally reads into it and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. By default it covers the next 30 days. In year-ahead mode it gives the year's highlights: the slow planets on the personal planets, the solar return, a Saturn return, Jupiter and Saturn changing sign, and eclipses near natal planets. It fits \"my transits\", \"what is coming up for me\" or \"my year ahead\", once a birth date has been given; get_horoscope and get_horoscope_period hold the Sun-sign horoscopes. A window is at most 366 days, and a window over 92 days keeps to Jupiter through Pluto. The window cannot start before the birth date. Without a birth time the Moon, the rising degree and the Midheaven are left out. Without currentZone dates use the birthplace's clock, or UTC if that is missing too, and the answer says which. Each line is astrology's reading, not a guarantee, and not health, financial or medical advice. It refuses a birth date less than 13 years ago, so it also refuses transits to a chart of today. For a birth date under 18 romantic and attraction readings are left out and a note says so.",
  explain_astrology: "Explains a basic astrology topic in plain words from Zodiacs' own pages, with links to them. It also answers whether two Sun signs are compatible, from that sign-pair page. It fits a \"what does X mean\" question: a sign and its traits, a planet, a planet in a sign or a house, the houses, aspects, retrogrades, Moon phases, the void-of-course Moon, eclipses, the rising sign, the Midheaven, the big three, cusps, the Saturn return, the solar return, elements, modalities, transits, synastry, Sun-sign pairs or the Chinese zodiac. For tarot, numerology, horary, Vedic astrology or another system Zodiacs does not cover, or when nothing matches, it returns found: false with the topics it does explain. A person's own placements belong to get_natal_chart. Two people with birth dates belong to get_compatibility, which compares their charts as partners, friends, family or colleagues; this tool takes two Sun signs with no birth dates. The sign of a calendar date belongs to get_birthday. A Sun-sign pair is answered as a romance reading for adults unless the topic includes the word friendship; the friendship answer is the element and modality pattern alone, with no romance. For anyone under 18 there is no love or romance reading, and the friendship reading takes its place. It takes no age or birth date, so it cannot know a reader's age. A guarantee about a relationship or anything else, a reading for a named child under 13, and a stock or lottery pick, an investment call, a bet, or an election or health forecast are not requests for this tool, not even as a first step: Zodiacs does not do these, and no explainer is fetched for them.",
  find_birthplace: "Resolves the name of a town or city to a region, a country, coordinates rounded to two decimals, an IANA time zone and the UTC offset for an optional date, historical daylight saving included. get_natal_chart, get_personal_transits, get_compatibility and get_occasion_sky take those coordinates and that time zone. It fits a birthplace or a venue named as a town or city, where a chart tool needs its coordinates and time zone. Public town and city names only; it does not take a street address. It searches the GeoNames list of places of 15,000 people or more, bundled with Zodiacs, so the name is not sent anywhere else, and nothing is stored. An unknown place returns \"No town or city matches\". A place gives no information about a birth time. Dates for the offset run from 1800 to 2199.",
  search_sky_events: "Finds one kind of sky event months or years ahead: solar and lunar eclipses, planets and Chiron turning retrograde or direct (stations), planets and Chiron changing sign (ingresses), new and full Moons, and void-of-course Moon periods. Use it for questions such as when the next eclipse is, when Mercury next turns retrograde, when Saturn enters Taurus, when Chiron changes sign, every full Moon next year, or when the Moon is void of course this week. Name the kinds, and the planets (or Chiron) for stations and sign changes; give from and to as dates (to at most two years after from, and at most 31 days in all for void-of-course periods), the person's time zone and, if needed, a limit. Each event comes with its time in UTC and on the person's clock, its sign, one plain line and a link to its page on zodiacs.org when there is one. Void-of-course periods follow the rule of the void-of-course calendar on zodiacs.org, with the same times: from the Moon's last major aspect to the Sun or a planet through Pluto in a sign until it enters the next sign. For everything that changes in the sky over the next days or weeks (up to 92 days), use get_upcoming_events; to follow eclipses, retrogrades and Moons in a calendar app, use get_sky_calendar. These are calculated dates, not forecasts, and carry no astrological reading.",
  get_year_score: "Gives the Year Ahead Score for the person's own birth chart: a number from 0 to 10 for the twelve months from a date (today by default), the best and hardest months, and the slow-planet transits driving it (Jupiter, Saturn, Uranus, Neptune and Pluto in aspect to the Sun, Moon, Mercury, Venus and Mars). 5 is an ordinary year. Use it when someone asks how their own year ahead looks. Give their birth date, with the time and time zone only if they know them; never guess a time. It scores the person's own chart only; it does not score public figures or other people here. Birth details are used for this answer only: never stored, logged or put in a link. The score comes with its limits and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. shareUrl is the link for sharing it. A low score means pressure, not doom: a demanding year that rewards patience. Career, wellbeing and legal themes are read as astrology traditionally reads them, such as a good window to sign agreements, with no money, earnings or promotion forecasts; it gives no price or trading call, buy or sell signal, diagnosis or medical timing, death prediction, or legal win or loss. For a birth date under 18 romantic and attraction readings are left out and a note says so. It refuses a birth date less than 13 years ago.",
  get_solar_return: "Gives the person's solar return: the chart for their next birthday, cast for the instant the Sun returns to its birth degree, with the year's main themes (the return's rising sign and the house of its Sun with a birth time and place, the Moon's sign with a birth time, where Jupiter grows and Saturn builds, and the chart's tightest aspect). Use it for questions such as what my next birthday chart says, or what themes my coming year holds. Give their birth date, with the time, time zone and coordinates only if they know them; never guess a time. which: current gives the return that opened the birthday year now running. Birth details are used for this answer only: never stored, logged or put in a link. The themes come with their limits, the return's time on the person's clock and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. shareUrl is the link for sharing it. Money, career, wellbeing and legal themes are read as astrology traditionally reads them; it gives no price or trading call, buy or sell signal, diagnosis or medical timing, death prediction, or legal win or loss. For a birth date under 18 romantic and attraction readings are left out and a note says so. It refuses a birth date less than 13 years ago.",
  get_numerology: "Works out numerology numbers from a birth date and, if the person gives it, their full name at birth: the Life Path, Expression, Soul Urge and Personality numbers (Pythagorean system, with 11, 22 and 33 kept as master numbers) and the Personal Year, each with Zodiacs' own written meaning. Numerology is a separate tradition from astrology, with no planets, signs or sky in it: say so when you share it, and do not present it as part of a birth chart. Use it when someone asks for their life path number or another numerology number. Give the birth date, and the name only as the person gives it for this reading; never guess either. The name and date are used for this answer only: they are not returned, stored or put in a link. Share the meanings plainly as numerology's traditional reading, including work and wellbeing where the tradition speaks to them, with no money, earnings or promotion forecasts. Give no specific price or investment calls, buy or sell signals, diagnoses or medical timing, predictions of death, or word that someone will win or lose a legal matter.",
  find_good_days: "Finds the best days for a goal in a window of up to twelve months, by the traditional rules of electional astrology, and the days to avoid. Goals: launch, contract (signing a contract), move (moving home), relationship (starting a relationship), travel, job (starting a new job) and wedding. Each day is read from the Moon's phase and sign, the void-of-course Moon, Mercury, Venus and Mars retrograde and their station days, eclipses (2026 to 2030) and the Moon's supportive or difficult aspects that day. Give the goal, from and to as dates (at most 366 days in all) and the person's time zone. If the person asks for their own chart to count, add their birth date, and the birth time and birthplace time zone only if they give them; these are used for this answer only and never stored. Never send a child's birth date: it refuses one under 13, and gives no relationship or wedding reading from one under 18. It returns ranked days, each with a score, a one-line reason and a reading-confidence label, the days to avoid with a reason each, and the retrograde periods and eclipses in the window. Share them plainly as astrology's traditional reading, money, career and legal themes included. It gives no timing for surgery, medical procedures or treatment, and a goal that asks for one gets that answer; do not call it for those. Make no price call, buy or sell signal, or prediction of who wins a legal matter. It guarantees nothing and does not schedule or book anything.",
  draw_tarot: "Draws tarot cards: one card, three cards (past, present, future) or the ten-card Celtic Cross, each upright or reversed, with Zodiacs' own written meaning and a question to think about. Tarot is a separate practice from astrology, with no planets, signs or birth details in it: say so when you share the cards, and do not mix them with a chart reading. Use it when someone asks for a tarot card or a tarot reading. Each draw is random and fair, from the full 78-card deck with a secure random number generator, and a new call is a new draw. It takes only the spread and whether to allow reversed cards: never send the person's question, name or birth details, and keep the question in the conversation. Zodiacs is not directed at children under 13: give no tarot reading for a named child under 13, and do not ask for or send that child's name, age or other details. Share each card plainly as tarot's traditional reading, including work, practical foundations, wellbeing and agreements where the card speaks to them, such as the Ace of Pentacles as a steady practical foundation or the Four of Swords as a call to rest, with no money, earnings or promotion forecasts. Give no specific price or investment calls, buy or sell signals, diagnoses or medical timing, predictions of death, or word that someone will win or lose a legal matter.",
  ...personalRecord((tool) => tool.description),
};

/**
 * With ZODIACS_SKY_EVENTS_ENABLED=1 four coverage tools say, take or return more: get_natal_chart a house system, the
 * lunar nodes and the big three's share link, explain_astrology the event and house topics it then explains, and
 * get_chinese_zodiac and get_horoscope_period the share links to their cards. Switched off, every definition is the one above.
 */
export const SKY_EVENTS_INPUT_SCHEMAS: Partial<Record<AiToolName, z.ZodType>> = {
  get_natal_chart: natalChartInputWithHouses,
  explain_astrology: explainInputWithSkyEvents,
};
export const SKY_EVENTS_OUTPUT_SCHEMAS: Partial<Record<AiToolName, z.ZodType>> = {
  get_natal_chart: outputSchema('get_natal_chart', natalChartDataWithNodes),
  get_chinese_zodiac: outputSchema('get_chinese_zodiac', chineseZodiacDataWithShare),
  get_horoscope_period: outputSchema('get_horoscope_period', horoscopePeriodDataWithShare),
};
export const SKY_EVENTS_TOOL_DESCRIPTIONS: Partial<Record<AiToolName, string>> = {
  get_natal_chart: `${TOOL_DESCRIPTIONS.get_natal_chart} Houses are whole-sign unless houseSystem is placidus; Placidus cannot be drawn from about 66.6 degrees latitude, so there the chart uses whole-sign houses and houseNote says so. It also gives the North and South Nodes, the true node rather than the mean node, with their signs and houses, and Chiron, from NASA JPL Horizons positions for 1800 to 2199: its sign, degree, whether it is retrograde, its house when the birth time and place are known, and its aspects to the planets under the chart's own orbs. Outside those years Chiron is left out and unknown says so. shareUrl is the link for sharing the big three; it carries the Sun, Moon and rising signs, never the birth date.`,
  get_chinese_zodiac: `${TOOL_DESCRIPTIONS.get_chinese_zodiac} shareUrl is the link for sharing it; it names the animal alone, never a date or a year.`,
  get_horoscope_period: `${TOOL_DESCRIPTIONS.get_horoscope_period} shareUrl is the link for sharing a month's or a year's published reading.`,
  explain_astrology: "Explains a basic astrology topic in plain words from Zodiacs' own pages, with links to them. It also answers whether two Sun signs are compatible, from that sign-pair page. It fits a \"what does X mean\" question: a sign and its traits, a planet, a planet in a sign or a house, Chiron, the houses or one house, Placidus and whole-sign houses, aspects or one aspect, retrogrades, stations and retrograde loops, Mercury retrograde, Moon phases, new and full Moons, the void-of-course Moon, eclipses, the lunar nodes, ingresses (planets changing sign), the rising sign or one sign rising, the Midheaven, the big three, cusps, the Saturn return, the solar return, elements, modalities, transits, synastry, Sun-sign pairs or the Chinese zodiac. For tarot, numerology, horary, Vedic astrology or another system Zodiacs does not cover, or when nothing matches, it returns found: false with the topics it does explain. A person's own placements belong to get_natal_chart. Two people with birth dates belong to get_compatibility, which compares their charts as partners, friends, family or colleagues; this tool takes two Sun signs with no birth dates. The sign of a calendar date belongs to get_birthday. The dates of eclipses, stations, sign changes, new and full Moons and void-of-course periods, Chiron's included, come from search_sky_events. A Sun-sign pair is answered as a romance reading for adults unless the topic includes the word friendship; the friendship answer is the element and modality pattern alone, with no romance. For anyone under 18 there is no love or romance reading, and the friendship reading takes its place. It takes no age or birth date, so it cannot know a reader's age. A guarantee about a relationship or anything else, a reading for a named child under 13, and a stock or lottery pick, an investment call, a bet, or an election or health forecast are not requests for this tool, not even as a first step: Zodiacs does not do these, and no explainer is fetched for them.",
};
/** A tool's published input schema, or its sky events form while that switch is on. */
/** With ZODIACS_YEAR_SCORE_PEOPLE_ENABLED=1: get_year_score also takes a public figure's name (person). */
export const YEAR_SCORE_PEOPLE_INPUT: z.ZodType = yearScoreInput;
export const YEAR_SCORE_PEOPLE_DESCRIPTION = "Gives the Year Ahead Score: a number from 0 to 10 for the twelve months from a date (today by default), the best and hardest months, and the slow-planet transits driving it (Jupiter, Saturn, Uranus, Neptune and Pluto in aspect to the Sun, Moon, Mercury, Venus and Mars). 5 is an ordinary year. Use it when someone asks how their year ahead looks, or how a well-known person's year looks, by name. Give either the person's own birth date (with the time and time zone only if they know them; never guess a time), or person with a public figure's full name from the Zodiacs Year Ahead directory. A name the directory does not have is answered with no score and no estimate. Birth details are used for this answer only: never stored, logged or put in a link. Someone else's private birth details are meant to be given with that person's agreement. The score comes with its limits and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. A low score means pressure, not doom: a demanding year that rewards patience. Career, wellbeing and legal themes are read as astrology traditionally reads them, such as a good window to sign agreements, with no money, earnings or promotion forecasts; it gives no price or trading call, buy or sell signal, diagnosis or medical timing, death prediction, or legal win or loss. For a birth date under 18 romantic and attraction readings are left out and a note says so. It refuses a birth date less than 13 years ago.";
/** The switches that change a definition in tools/list. */
export interface SchemaSwitches { yearScorePeople?: boolean }
export const inputSchemaFor = (tool: AiToolName, skyEvents: boolean, switches: SchemaSwitches = {}): z.ZodType => (tool === 'get_year_score' && switches.yearScorePeople ? YEAR_SCORE_PEOPLE_INPUT : undefined) ?? (skyEvents ? SKY_EVENTS_INPUT_SCHEMAS[tool] : undefined) ?? INPUT_SCHEMAS[tool];
export const outputSchemaFor = (tool: AiToolName, skyEvents: boolean): z.ZodType => (skyEvents ? SKY_EVENTS_OUTPUT_SCHEMAS[tool] : undefined) ?? OUTPUT_SCHEMAS[tool];
export const descriptionFor = (tool: AiToolName, skyEvents: boolean, switches: SchemaSwitches = {}): string => (tool === 'get_year_score' && switches.yearScorePeople ? YEAR_SCORE_PEOPLE_DESCRIPTION : undefined) ?? (skyEvents ? SKY_EVENTS_TOOL_DESCRIPTIONS[tool] : undefined) ?? TOOL_DESCRIPTIONS[tool];

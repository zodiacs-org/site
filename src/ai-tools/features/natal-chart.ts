/**
 * get_natal_chart: one person's birth chart as a readout the assistant can
 * read and reason over. The chart is the engine's (src/lib/engine/full.ts,
 * whole-sign houses, as get_compatibility casts it); every sentence is the
 * site's own wording: the big three (src/lib/interpretations.ts), each
 * placement's sign and house (src/lib/natal-context.ts, src/lib/natal.ts),
 * the closest aspects (natalAspectLine) and the element and mode balance
 * (chartWeather).
 *
 * Without a birth time it says what is unknown rather than guessing: no
 * rising sign, no houses, and a sign only where the whole birth day keeps
 * the body in it; otherwise it lists the
 * signs the body was in that day. Pure: no network, storage or logging.
 *
 * With ZODIACS_SKY_EVENTS_ENABLED=1 (options.skyEvents) it also takes a house
 * system, whole-sign (the default) or Placidus, which falls back to whole sign
 * where the engine cannot draw it (from about 66.6 degrees latitude, the
 * polar-fallback flag), and gives the North and South Nodes: the engine's true
 * node, which it states, with the site's node wording (natal-context.ts). It
 * gives Chiron too, which the engine does not have: its position from NASA JPL
 * Horizons through chiron.ts, with its sign, degree, retrograde flag, house and
 * aspects to the planets, under the chart's own orbs. From 1800 to 2199 only;
 * outside those years Chiron is left out with a plain note. It gives a share
 * link to the big three's card too (src/ai-tools/share-links.ts): the Sun
 * sign, the Moon sign when the day settles it and the rising sign when it is
 * known, never the birth date, time or place.
 */
import { z } from 'zod';
import type { LocalTimeModule } from '../../lib/compute-api/local-time';
import { matchAspect } from '../../lib/engine/aspects';
import { computeChart } from '../../lib/engine/full.js';
import { houseOf } from '../../lib/engine/houses';
import type { AspectType, BodyName, Chart } from '../../lib/engine/types';
import { bigThree } from '../../lib/interpretations';
import { chartWeather, natalAspectLine, planetInHouseLine } from '../../lib/natal';
import { NATAL_BODY_THEME, placementContext } from '../../lib/natal-context';
import { roundCoordinate } from '../plain-text';
import { isGeographicPole } from '../../lib/geo/coordinates';
import { skippedTimeNote } from '../clock-notes';
import { SIGNS, formatLongitude, signIndexForLongitude, type Element, type Modality } from '../../lib/signs';
import { parseCivilDate, parseCivilTime } from '../../lib/time/civil-date';
import { MINOR_NOTE, isUnderAge, softenHealth } from './reading-guards';
import { softenMinorServer } from '../server-tone';
import { CHIRON_ABOUT, CHIRON_MEANING, CHIRON_OUTSIDE, chironAspectLine, chironAt, chironHouseLine, chironSignLine, chironSignsBetween } from './chiron';
import { bigThreeShareUrl } from '../share-links';

const DEFAULT_ORIGIN = 'https://zodiacs.org';
const ZONE_PATTERN = /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,3}$/;
const PLAIN_TEXT = /^[^\u0000-\u001f\u007f<>{}[\]\\`]+$/u;
const HOUR = 3_600_000;
export const NATAL_MIN_YEAR = 1800;
export const NATAL_MAX_YEAR = 2199;
/** How many aspects the readout lists, closest first by orb. */
export const NATAL_TOP_ASPECTS = 8;
export const NATAL_NOTE = 'Astrology’s reading of a birth chart: tendencies to reflect on, not a prediction or a fixed destiny.';
const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const;
type Planet = typeof PLANETS[number];

const natalChartFields = {
  birthDate: z.string().regex(/^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$/).describe('The birth date, such as 1994-05-14 (years 1800 to 2199).'),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional().describe('The birth time on the local clock, such as 09:15, only if the person knows it. Never guess it. Needs zone.'),
  zone: z.string().min(1).max(64).regex(ZONE_PATTERN).optional().describe("The birthplace's time zone, such as Europe/Madrid. Needed with a time or a place."),
  latitude: z.number().min(-90).max(90).optional().describe("Optional. The birthplace's latitude; with a birth time it adds the rising sign and the houses. Give it with longitude and zone. Nothing is stored."),
  longitude: z.number().min(-180).max(180).optional().describe("Optional. The birthplace's longitude, with latitude. Nothing is stored."),
  place: z.string().trim().min(1).max(80).regex(PLAIN_TEXT).optional().describe('Optional birthplace name, such as Seville, Spain. Display only: it is not used in the calculation and is not stored.'),
};
function natalChartRules(args: { time?: string; zone?: string; latitude?: number; longitude?: number }, context: z.RefinementCtx) {
  if ((args.latitude === undefined) !== (args.longitude === undefined)) context.addIssue({ code: 'custom', message: 'Give latitude and longitude together.' });
  if ((args.time !== undefined || args.latitude !== undefined) && !args.zone) context.addIssue({ code: 'custom', message: 'A birth time or a place needs its time zone.' });
}
export const natalChartInput = z.strictObject(natalChartFields).superRefine(natalChartRules);
export type NatalChartInput = z.infer<typeof natalChartInput>;
/** The house systems get_natal_chart draws with ZODIACS_SKY_EVENTS_ENABLED=1: whole-sign by default, or Placidus. */
export const NATAL_HOUSE_SYSTEMS = ['whole-sign', 'placidus'] as const;
export type NatalHouseSystem = typeof NATAL_HOUSE_SYSTEMS[number];
/** With ZODIACS_SKY_EVENTS_ENABLED=1: the same fields, and the house system to draw. */
export const natalChartInputWithHouses = z.strictObject({
  ...natalChartFields,
  houseSystem: z.enum(NATAL_HOUSE_SYSTEMS).optional().describe('Optional: whole-sign (the default) or placidus. Houses need the birth time and place. Placidus cannot be drawn from about 66.6 degrees latitude north or south; there the chart uses whole-sign houses and houseNote says so.'),
}).superRefine(natalChartRules);
export type NatalChartInputWithHouses = z.infer<typeof natalChartInputWithHouses>;

const signSlug = z.enum(SIGNS.map((sign) => sign.slug) as [string, ...string[]]);
const tally = <T extends string>(keys: readonly [T, ...T[]]) => z.object(Object.fromEntries(keys.map((key) => [key, z.number().int().min(0)])) as Record<T, z.ZodNumber>);
const bigThreeEntry = z.object({
  /** The sign when the chart settles it; null when it is unknown. */
  sign: signSlug.nullable(),
  /** Without a birth time, the signs the body could be in that day; with one, just its sign. Empty for an unknown rising sign. */
  possibleSigns: z.array(signSlug),
  meaning: z.string().nullable(),
  pageUrl: z.url().nullable(),
});

export const natalChartData = z.object({
  birthDate: z.string(),
  time: z.string().nullable(),
  zone: z.string().nullable(),
  place: z.string().nullable(),
  timeKnown: z.boolean(),
  placed: z.boolean(),
  /** The instant the chart is cast for: the birth time, else local noon (or noon UTC without a zone). */
  castFor: z.object({ utc: z.string(), basis: z.enum(['birth-time', 'local-noon', 'utc-noon']) }),
  houseSystem: z.enum(['whole-sign']).nullable(),
  sun: bigThreeEntry,
  moon: bigThreeEntry,
  rising: bigThreeEntry,
  planets: z.array(z.object({
    body: z.enum(PLANETS),
    sign: signSlug.nullable(),
    possibleSigns: z.array(signSlug),
    /** Degree and minute in the sign, such as 12°37′ Taurus; null when the sign is unknown. */
    position: z.string().nullable(),
    retrograde: z.boolean(),
    house: z.number().int().min(1).max(12).nullable(),
    signLine: z.string().nullable(),
    houseLine: z.string().nullable(),
    pageUrl: z.url().nullable(),
  })).length(PLANETS.length),
  angles: z.object({ ascendant: z.string(), midheaven: z.string() }).nullable(),
  aspects: z.array(z.object({
    a: z.enum(PLANETS), b: z.enum(PLANETS),
    type: z.enum(['conjunction', 'sextile', 'square', 'trine', 'opposition']),
    orb: z.number().min(0),
    line: z.string(),
  })).max(NATAL_TOP_ASPECTS),
  balance: z.object({ elements: tally(['fire', 'earth', 'air', 'water']), modalities: tally(['cardinal', 'fixed', 'mutable']), lines: z.array(z.string()) }),
  /** What the chart cannot say from the details given, in plain sentences. */
  unknown: z.array(z.string()),
  /**
   * Present only when the birth time fell in a daylight saving change: a gap (the clock skipped it, so the chart
   * is cast that many minutes later) or a fold (the clock showed it twice; the chart uses the first).
   */
  timeNote: z.object({
    kind: z.enum(['dst-gap', 'dst-fold']),
    /** For a gap, how far forward the time was moved; 0 for a fold. */
    shiftMinutes: z.number().min(0),
    /** The UTC offset the chart used, such as -04:00. */
    offsetUsed: z.string(),
    text: z.string(),
  }).optional(),
  /** The birth chart page. It carries no birth date, time, place or coordinates. */
  chartUrl: z.url(),
  /** True when the birth date is under 18 on the day of the call. Romantic and attraction readings are left out. */
  under18: z.boolean(),
  note: z.literal(NATAL_NOTE),
  /** 0.7.2: the chart in one line, from the signs it settles (../answer-delight.ts, natalHeadline). */
  headline: z.string().optional(),
  /** 0.7.2: what the chart cannot say yet, as one next step (../answer-delight.ts, natalNextStep). */
  nextStep: z.string().optional(),
});
export type NatalChartData = z.infer<typeof natalChartData>;

/** Which lunar node the chart gives: the engine's true (osculating) node, moonNodes:instantaneous-geocentric-moon-orbit-plane in the conventions registry. */
export const NATAL_NODE = 'true' as const;
export const NATAL_NODE_ABOUT = 'These are the true nodes: where the Moon\'s orbit crossed the ecliptic at the moment of birth. Some astrologers use the mean node, an averaged position that can differ from it by up to about two degrees, so a node near the edge of a sign can fall in the next sign under the other convention. The South Node is always exactly opposite the North Node.' as const;
const nodeEntry = z.object({
  sign: signSlug.nullable(),
  /** Without a birth time, the signs the node could be in that day; with one, just its sign. */
  possibleSigns: z.array(signSlug),
  /** Degree and minute in the sign, such as 8°07′ Aquarius; null when the sign is unknown. */
  position: z.string().nullable(),
  house: z.number().int().min(1).max(12).nullable(),
  /** What astrology reads into the node, in the site's words. */
  meaning: z.string(),
  signLine: z.string().nullable(),
  houseLine: z.string().nullable(),
});
const ASPECT_TYPES = ['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const satisfies readonly AspectType[];
/** Chiron, from NASA JPL Horizons positions (chiron.ts); null outside 1800 to 2199, and unknown says why. */
const chironEntry = z.object({
  /** Where its position comes from and the years it covers. */
  about: z.literal(CHIRON_ABOUT),
  sign: signSlug.nullable(),
  /** Without a birth time, the signs Chiron could be in that day; with one, just its sign. */
  possibleSigns: z.array(signSlug),
  /** Degree and minute in the sign, such as 23°31′ Aries; null when the sign is unknown. */
  position: z.string().nullable(),
  retrograde: z.boolean(),
  /** With the birth time and place, the house it falls in, in the chart's house system; null otherwise. */
  house: z.number().int().min(1).max(12).nullable(),
  /** What astrology reads into Chiron, in plain words. */
  meaning: z.string(),
  signLine: z.string().nullable(),
  houseLine: z.string().nullable(),
  /** Its aspects to the planets under the chart's own orbs, closest first; none to the Moon without a birth time. */
  aspects: z.array(z.object({ body: z.enum(PLANETS), type: z.enum(ASPECT_TYPES), orb: z.number().min(0), line: z.string() })).max(PLANETS.length),
});
/** With ZODIACS_SKY_EVENTS_ENABLED=1: the readout with the house system used, a note when Placidus could not be, the lunar nodes, Chiron and the big three's share link. */
export const natalChartDataWithNodes = natalChartData.extend({
  houseSystem: z.enum(NATAL_HOUSE_SYSTEMS).nullable(),
  /** Why the chart has no Placidus houses when they were asked for, in a plain sentence; null otherwise. */
  houseNote: z.string().nullable(),
  nodes: z.object({ node: z.literal(NATAL_NODE), about: z.literal(NATAL_NODE_ABOUT), north: nodeEntry, south: nodeEntry }),
  chiron: chironEntry.nullable(),
  /** The big three's card: the Sun sign, the Moon sign when settled, the rising sign when known; never the birth date. Null when the Sun changed sign that day. */
  shareUrl: z.url().nullable(),
});
export type NatalChartDataWithNodes = z.infer<typeof natalChartDataWithNodes>;

export interface NatalChartOptions {
  /** ZODIACS_SKY_EVENTS_ENABLED=1: take houseSystem, and add houseNote, the nodes and Chiron. */
  skyEvents?: boolean;
}

/** The resolver methods this module calls; api/_compute/local-time.mjs supplies them. */
export type NatalClock = Pick<LocalTimeModule, 'prepareLocalTime' | 'resolveLocalToUtc'>;

async function resolveLocal(date: string, time: string, zone: string, longitude: number | undefined, clock: NatalClock) {
  await clock.prepareLocalTime(date, zone);
  return longitude !== undefined ? clock.resolveLocalToUtc(date, time, zone, { longitude }) : clock.resolveLocalToUtc(date, time, zone);
}
async function localInstant(date: string, time: string, zone: string, longitude: number | undefined, clock: NatalClock): Promise<Date> {
  return (await resolveLocal(date, time, zone, longitude, clock)).utc;
}

/** Minutes east of UTC as +HH:MM, rounded to the minute (a local mean time offset runs to seconds). */
function offsetText(minutes: number): string {
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** What a birth time in a daylight saving gap or fold did to the chart, in a plain sentence; undefined otherwise. */
export function birthTimeNote(date: string, time: string, zone: string, resolved: { utc: Date; offsetMinutes: number; flags: readonly string[] }): NatalChartData['timeNote'] {
  const offsetUsed = offsetText(resolved.offsetMinutes);
  if (resolved.flags.includes('dst-gap')) {
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const local = new Date(resolved.utc.getTime() + resolved.offsetMinutes * 60_000);
    const shiftMinutes = Math.round((local.getTime() - Date.UTC(year, month - 1, day, hour, minute)) / 60_000);
    // The sentence every hosted tool gives for a skipped time (../clock-notes.ts); shiftMinutes and offsetUsed carry the numbers.
    return { kind: 'dst-gap', shiftMinutes, offsetUsed, text: skippedTimeNote(date, time, resolved) };
  }
  if (resolved.flags.includes('dst-fold')) {
    return {
      kind: 'dst-fold', shiftMinutes: 0, offsetUsed,
      text: `${time} happened twice on ${date} in ${zone}, because the clocks went back. The chart uses the first time (UTC${offsetUsed}); a birth in the repeated hour would move the Moon, the rising sign and the houses, so check which it was if it matters.`,
    };
  }
  return undefined;
}

const slugAt = (index: number | null) => (index === null ? null : SIGNS[index].slug);
const listAnd = (items: readonly string[]) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
/** chartWeather's retrograde line ("4 planets were retrograde when you were born, ..."). */
const RETROGRADE_LINE = /^\d+ planets were retrograde when you were born, /u;
/** chartWeather's line for an element no planet is in ("There is no planet in earth. ..."), with the element. */
const ABSENCE_LINE = /^There is no planet in (fire|earth|air|water)\. /u;
const signName = (slug: string) => SIGNS.find((sign) => sign.slug === slug)!.name;
const elementOf = (slug: string) => SIGNS.find((sign) => sign.slug === slug)!.element;
const placementUrl = (origin: string, body: string, slug: string) => `${origin}/learn/placements/${body.toLowerCase()}-in-${slug}/`;

/** What each sign traditionally makes of the Moon (feelings) and of the Sun (the self), for a day the birth time settles. */
const MOON_WAY: Readonly<Record<string, string>> = {
  aries: 'turn feelings straight into action', taurus: 'settle feelings through comfort and routine', gemini: 'work feelings out by talking them through',
  cancer: 'feel deeply and look after home and its people', leo: 'want warmth and appreciation given back', virgo: 'calm feelings by putting things in order',
  libra: 'feel best when things are fair and calm', scorpio: 'feel everything deeply and show little of it', sagittarius: 'need room and a bigger picture when feelings close in',
  capricorn: 'handle feelings privately and steadily', aquarius: 'watch feelings from a little distance before joining them', pisces: 'pick up the mood of a room before anyone speaks',
};
const SUN_WAY: Readonly<Record<string, string>> = {
  aries: 'start things and lead from the front', taurus: 'build slowly and steadily on what lasts', gemini: 'run on curiosity and conversation',
  cancer: 'lead with care for your people', leo: 'shine warmly when you are seen', virgo: 'notice what others miss and quietly fix it',
  libra: 'balance every room and look for what is fair', scorpio: 'go deep, with all-or-nothing focus', sagittarius: 'aim for the horizon and the honest answer',
  capricorn: 'play the long game with quiet ambition', aquarius: 'think independently and stay loyal to the future', pisces: 'imagine your way into other lives',
};

/** A sign's name with the article it takes: "an Aries", "an Aquarius", "a Pisces". */
const withArticle = (slug: string) => `${/^[AEIOU]/u.test(signName(slug)) ? 'an' : 'a'} ${signName(slug)}`;

/**
 * On an untimed birth day the Sun or the Moon changed sign, a sentence on what each of the two signs would bring, so the
 * reader learns something before adding the birth time: "A Pisces Moon would pick up the mood of a room before anyone
 * speaks, while an Aries Moon would turn feelings straight into action." Null unless there are exactly two signs.
 */
export function cuspContrast(body: 'Sun' | 'Moon', possible: readonly string[]): string | null {
  if (possible.length !== 2) return null;
  const [first, second] = possible;
  const ways = body === 'Moon' ? MOON_WAY : SUN_WAY;
  if (!ways[first] || !ways[second]) return null;
  const lead = withArticle(first);
  return body === 'Moon'
    ? `${lead.charAt(0).toUpperCase()}${lead.slice(1)} Moon would ${ways[first]}, while ${withArticle(second)} Moon would ${ways[second]}.`
    : `With the Sun in ${signName(first)} you would ${ways[first]}; with the Sun in ${signName(second)} you would ${ways[second]}.`;
}

/** `today` is the caller's date (YYYY-MM-DD), for the under-18 rule. */
export async function getNatalChart(args: NatalChartInput | NatalChartInputWithHouses, clock: NatalClock, origin = DEFAULT_ORIGIN, today = new Date().toISOString().slice(0, 10), options: NatalChartOptions = {}): Promise<{ data: NatalChartData | NatalChartDataWithNodes; links: { title: string; url: string }[] }> {
  const date = parseCivilDate(args.birthDate);
  if (!date || date.year < NATAL_MIN_YEAR || date.year > NATAL_MAX_YEAR) throw new RangeError(`birthDate must be a real date from ${NATAL_MIN_YEAR} to ${NATAL_MAX_YEAR}.`);
  if (args.time !== undefined && !parseCivilTime(args.time)) throw new RangeError('time must be HH:MM, such as 09:15.');
  const timeKnown = args.time !== undefined;
  const latitude = args.latitude === undefined ? undefined : roundCoordinate(args.latitude);
  const longitude = args.longitude === undefined ? undefined : roundCoordinate(args.longitude);
  const placed = latitude !== undefined && longitude !== undefined;
  const resolved = args.zone ? await resolveLocal(args.birthDate, args.time ?? '12:00', args.zone, longitude, clock) : null;
  const utc = resolved ? resolved.utc : new Date(`${args.birthDate}T12:00:00Z`);
  const timeNote = resolved && args.time !== undefined ? birthTimeNote(args.birthDate, args.time, args.zone!, resolved) : undefined;
  // Placidus only with the sky events switch, and only when asked for; the engine falls back to whole sign near the poles.
  const placidus = !!options.skyEvents && 'houseSystem' in args && args.houseSystem === 'placidus';
  const chart = computeChart({ utc, ...(placed ? { latitude, longitude } : {}), houseSystem: placidus ? 'placidus' : 'whole', timeKnown });
  // At a geographic pole the horizon gives no rising degree: the engine's angle there is an artifact, so it is left out.
  const atPole = placed && isGeographicPole(latitude!);
  const angles = timeKnown && placed && !atPole ? chart.angles : null;

  // Without a birth time, the signs each body passed through on the birth day: the local day with a zone,
  // else every zone's version of that date (UTC-12 to UTC+14).
  let possible: (body: Planet | NodeBody) => string[] = (body) => [slugAt(signIndexForLongitude(lonOf(chart, body)))!];
  // The first and last moments the birth day could be, without a birth time; Chiron reads them too.
  let dayEnds: Date[] = [];
  if (!timeKnown) {
    const [first, last] = args.zone
      ? [await localInstant(args.birthDate, '00:00', args.zone, longitude, clock), await localInstant(args.birthDate, '23:59', args.zone, longitude, clock)]
      : [new Date(Date.parse(`${args.birthDate}T00:00:00Z`) - 14 * HOUR), new Date(Date.parse(`${args.birthDate}T23:59:00Z`) + 12 * HOUR)];
    dayEnds = [first, last];
    const ends = [first, last].map((at) => computeChart({ utc: at, houseSystem: 'whole', timeKnown: false }));
    possible = (body) => {
      const indices = new Set(ends.map((end) => signIndexForLongitude(lonOf(end, body))));
      // A body that changes sign during the day was in each sign from the first to the last.
      // Walk in the direction the body moved, so a retrograde crossing lists only the signs it passed.
      const [from, to] = [lonOf(ends[0], body), lonOf(ends[1], body)];
      const [a, b] = [signIndexForLongitude(from), signIndexForLongitude(to)];
      const step = ((to - from + 540) % 360) - 180 < 0 ? 11 : 1;
      if (a !== b) for (let index = a; index !== b; index = (index + step) % 12) indices.add(index);
      return [...indices].map((index) => SIGNS[index].slug);
    };
  }
  // A sign is stated only when the whole birth day keeps the body in it: with a birth time, always.
  const settled = (body: Planet | NodeBody) => (timeKnown || possible(body).length === 1 ? possible(body)[0] : null);
  const houseFor = (lon: number) => (angles && chart.houses ? houseOf(lon, chart.houses.cusps) : null);

  const planets = PLANETS.map((body) => {
    const row = chart.bodies.find((entry) => entry.body === body)!;
    const sign = settled(body);
    const house = sign ? houseFor(row.lon) : null;
    const context = sign ? placementContext(body as BodyName, sign, house, row.speed) : null;
    return {
      body,
      sign,
      possibleSigns: possible(body),
      position: sign ? formatLongitude(row.lon) : null,
      retrograde: row.retrograde,
      house,
      signLine: context ? context.how : null,
      houseLine: house ? planetInHouseLine(body, house) : null,
      pageUrl: sign ? placementUrl(origin, body, sign) : null,
    };
  });
  const sun = planets[0];
  const moon = planets[1];
  const risingSlug = angles ? SIGNS[signIndexForLongitude(angles.asc)].slug : null;

  // Untimed, the Moon can move about thirteen degrees through the day, so its aspects are left out.
  const aspectBodies = new Set<string>(timeKnown ? PLANETS : PLANETS.filter((body) => body !== 'Moon'));
  const aspects = chart.aspects
    .filter((aspect) => aspectBodies.has(aspect.a) && aspectBodies.has(aspect.b))
    .sort((a, b) => a.orb - b.orb || a.a.localeCompare(b.a) || a.b.localeCompare(b.b))
    .slice(0, NATAL_TOP_ASPECTS)
    .map((aspect) => ({ a: aspect.a as Planet, b: aspect.b as Planet, type: aspect.type, orb: Math.round(aspect.orb * 10) / 10, line: natalAspectLine(aspect.a, aspect.type, aspect.b) }));

  const weatherBodies = PLANETS.map((body) => {
    const row = chart.bodies.find((entry) => entry.body === body)!;
    return { body, lon: row.lon, retrograde: row.retrograde, sign: settled(body) ?? undefined };
  });
  // A planet that changed sign on an untimed birth day has no settled sign, so it is left out of the element and
  // modality counts rather than counted at its midday sign; the lines then count the planets that are in. No line
  // says an element is empty when a planet left out could have been in it that day. Its sign does not change
  // whether it was retrograde, so the retrograde line still counts every planet the list marks retrograde, from the
  // same chart, in the place chartWeather gives it: before any stellium.
  const unsettled = PLANETS.filter((body) => !settled(body));
  const leftOutElements = new Set<string>(unsettled.flatMap((body) => possible(body).map(elementOf)));
  const settledWeather = weatherBodies.filter((row) => row.sign !== undefined);
  const counted = settledWeather.length;
  const rawWeather = chartWeather(settledWeather, angles ? (body) => houseFor(chart.bodies.find((entry) => entry.body === body)!.lon) : undefined);
  const settledLines = rawWeather.lines
    .filter((line) => !RETROGRADE_LINE.test(line) && !leftOutElements.has(ABSENCE_LINE.exec(line)?.[1] ?? ''))
    .map((line) => line
      .replace(' of the ten planets.', ` of the ${counted} planets whose signs the birth day settles.`)
      .replace(/ count (\d+) of ten: /u, ` count $1 of ${counted}: `));
  const retrogradeLines = chartWeather(weatherBodies).lines.filter((line) => RETROGRADE_LINE.test(line));
  const stellium = settledLines.findIndex((line) => line.includes(', a stellium; '));
  const at = stellium === -1 ? settledLines.length : stellium;
  const weather = counted === PLANETS.length ? rawWeather : {
    ...rawWeather,
    lines: [...settledLines.slice(0, at), ...retrogradeLines, ...settledLines.slice(at)],
  };

  const unknown: string[] = [];
  if (!timeKnown) {
    unknown.push('No birth time was given, so the rising sign and the houses are unknown, and the chart is cast for midday.');
    unknown.push(moon.possibleSigns.length > 1
      ? `The Moon changed sign that day: it was in ${moon.possibleSigns.map(signName).join(' or ')}, depending on the birth time.`
      : `The Moon stayed in ${signName(moon.possibleSigns[0])} all that day, but its exact degree and aspects need the birth time.`);
    const moonContrast = cuspContrast('Moon', moon.possibleSigns);
    if (moonContrast) unknown.push(moonContrast);
    for (const row of planets.slice(2)) {
      if (!row.sign) unknown.push(`${row.body} changed sign that day, from ${row.possibleSigns.map(signName).join(' to ')}; the birth time settles it.`);
    }
    if (!sun.sign) unknown.push(`The Sun changed sign that day, from ${sun.possibleSigns.map(signName).join(' to ')}; the birth time settles the Sun sign.`);
    const sunContrast = sun.sign ? null : cuspContrast('Sun', sun.possibleSigns);
    if (sunContrast) unknown.push(sunContrast);
  } else if (!placed) {
    unknown.push('No birthplace coordinates were given, so the rising sign and the houses are unknown.');
  } else if (atPole) {
    unknown.push('The rising sign and the houses are undefined at a geographic pole, where the horizon gives no rising degree, so they are left out.');
  }
  if (unsettled.length) unknown.push(`The element and modality counts leave out ${listAnd(unsettled.map((body) => (body === 'Sun' || body === 'Moon' ? `the ${body}` : body)))}, which changed sign that day.`);
  if (!args.zone) unknown.push('No time zone was given, so the chart is cast for noon UTC on the birth date.');

  const big = (kind: 'sun' | 'moon' | 'rising', slug: string | null, options: string[], url: string | null) => ({
    sign: slug, possibleSigns: options, meaning: slug ? bigThree(kind, slug) || null : null, pageUrl: url,
  });
  // The page link carries no birth date, time, name or coordinates. The readout stays in the answer.
  const chartUrl = `${origin}/birth-chart/`;
  // Under 18, romantic and attraction wording is left out of every line; the sixth house never reads as health.
  const under18 = isUnderAge(args.birthDate, today, 18);
  const guard = (text: string) => (under18 ? softenMinorServer(softenHealth(text)) : softenHealth(text));
  const guardedBig = (kind: 'sun' | 'moon' | 'rising', slug: string | null, options: string[], url: string | null) => {
    const entry = big(kind, slug, options, url);
    return { ...entry, meaning: entry.meaning ? guard(entry.meaning) : null };
  };
  // The nodes, with the sky events switch: their signs and houses as the planets', in the site's node wording.
  const node = (body: NodeBody) => {
    const row = chart.bodies.find((entry) => entry.body === body)!;
    const sign = settled(body);
    const house = sign ? houseFor(row.lon) : null;
    const context = sign ? placementContext(body, sign, house, row.speed) : null;
    return {
      sign, possibleSigns: possible(body), position: sign ? formatLongitude(row.lon) : null, house,
      meaning: guard(NATAL_BODY_THEME[body].what),
      signLine: context ? guard(context.how) : null,
      houseLine: context && house ? guard(context.where) : null,
    };
  };
  const nodes = options.skyEvents ? { node: NATAL_NODE, about: NATAL_NODE_ABOUT, north: node('North Node'), south: node('South Node') } : null;
  if (nodes && !nodes.north.sign) unknown.push(`The lunar nodes changed sign that day, the North Node from ${nodes.north.possibleSigns.map(signName).join(' to ')}; the birth time settles it.`);
  // Chiron, with the sky events switch: from the Horizons table at the chart's instant, and at the day's ends
  // without a birth time. Any of them outside 1800 to 2199 leaves Chiron out.
  const chironReading = () => {
    const here = chironAt(utc);
    const ends = dayEnds.map(chironAt);
    if (!here || ends.some((end) => !end)) {
      unknown.push(CHIRON_OUTSIDE);
      return null;
    }
    const possibleSigns = ends.length ? chironSignsBetween(ends[0]!.lon, ends[1]!.lon) : [SIGNS[signIndexForLongitude(here.lon)].slug];
    const sign = timeKnown || possibleSigns.length === 1 ? possibleSigns[0] : null;
    if (!sign) unknown.push(`Chiron changed sign that day, from ${possibleSigns.map(signName).join(' to ')}; the birth time settles it.`);
    const house = sign ? houseFor(here.lon) : null;
    const aspects = PLANETS.filter((body) => aspectBodies.has(body)).flatMap((body) => {
      const match = matchAspect('Chiron', here.lon, body, lonOf(chart, body));
      return match ? [{ body, type: match.def.type, orb: match.orb }] : [];
    }).sort((a, b) => a.orb - b.orb || PLANETS.indexOf(a.body) - PLANETS.indexOf(b.body))
      .map((aspect) => ({ body: aspect.body, type: aspect.type, orb: Math.round(aspect.orb * 10) / 10, line: guard(chironAspectLine(aspect.type, aspect.body)) }));
    return {
      about: CHIRON_ABOUT,
      sign, possibleSigns, position: sign ? formatLongitude(here.lon) : null, retrograde: here.retrograde, house,
      meaning: guard(CHIRON_MEANING),
      signLine: sign ? guard(chironSignLine(sign)) : null,
      houseLine: house ? guard(chironHouseLine(house)) : null,
      aspects,
    };
  };
  const chiron = options.skyEvents ? chironReading() : null;
  const houseNote = !placidus ? null
    : atPole && timeKnown ? 'Houses are undefined at a geographic pole, so the chart has none.'
    : !angles ? 'Placidus houses need the birth time and place, so the chart has no houses.'
      : chart.flags.includes('polar-fallback') ? `Placidus houses cannot be drawn at ${Math.abs(latitude!).toFixed(2)} degrees ${latitude! >= 0 ? 'north' : 'south'}: from about 66.6 degrees latitude some degrees of the zodiac never rise or set, so the chart uses whole-sign houses instead.`
        : null;
  if (under18) unknown.push(MINOR_NOTE);
  const data: NatalChartData = {
    birthDate: args.birthDate,
    time: args.time ?? null,
    zone: args.zone ?? null,
    place: args.place ?? null,
    timeKnown,
    placed,
    castFor: { utc: utc.toISOString(), basis: timeKnown ? 'birth-time' : args.zone ? 'local-noon' : 'utc-noon' },
    houseSystem: angles ? 'whole-sign' : null,
    sun: guardedBig('sun', sun.sign, sun.possibleSigns, sun.sign ? `${origin}/${sun.sign}/` : null),
    moon: guardedBig('moon', moon.sign, moon.possibleSigns, moon.sign ? placementUrl(origin, 'Moon', moon.sign) : null),
    rising: guardedBig('rising', risingSlug, risingSlug ? [risingSlug] : [], risingSlug ? `${origin}/rising-sign/${risingSlug}/` : null),
    planets: planets.map((row) => ({ ...row, signLine: row.signLine ? guard(row.signLine) : null, houseLine: row.houseLine ? guard(row.houseLine) : null })),
    angles: angles ? { ascendant: formatLongitude(angles.asc), midheaven: formatLongitude(angles.mc) } : null,
    aspects: aspects.map((aspect) => ({ ...aspect, line: guard(aspect.line) })),
    balance: { elements: weather.elements as Record<Element, number>, modalities: weather.modalities as Record<Modality, number>, lines: weather.lines.map(guard) },
    unknown,
    ...(timeNote ? { timeNote } : {}),
    chartUrl,
    under18,
    note: NATAL_NOTE,
  };
  const withNodes: NatalChartDataWithNodes | null = nodes ? {
    ...data,
    houseSystem: angles ? (chart.houses?.system === 'placidus' ? 'placidus' : 'whole-sign') : null,
    houseNote,
    nodes,
    chiron,
    shareUrl: bigThreeShareUrl(origin, { sun: sun.sign, moon: moon.sign, rising: risingSlug }),
  } : null;
  const links = [
    { title: 'Open the birth chart page on Zodiacs', url: chartUrl },
    ...(sun.sign ? [{ title: `${signName(sun.sign)} on Zodiacs`, url: `${origin}/${sun.sign}/` }] : []),
    { title: 'How to read a birth chart', url: `${origin}/learn/how-to-read-a-birth-chart/` },
  ];
  return { data: withNodes ?? data, links };
}

type NodeBody = 'North Node' | 'South Node';

function lonOf(chart: Chart, body: string): number {
  return chart.bodies.find((row) => row.body === body)!.lon;
}

/**
 * get_retrograde_for_me: whether Mercury, Venus and Mars are retrograde now on
 * the person's clock, and if not, when each next turns; the stations' signs and
 * degrees, the shadow on either side, the natal house the loop falls in and
 * the natal points it passes over.
 *
 * Where the committed sky data (src/data/sky.json) reaches, the loops are its
 * windows, the ones the /retrogrades/ and /retrogrades/for-you/ pages read, so
 * the tool and the pages give the same status to the second at a station or a
 * shadow's edge. Past the data, every instant is the engine's, by the code the
 * compute API and search_sky_events already use: stationCrossings (src/lib/compute-api/endpoints.ts)
 * finds where the engine's longitude speed crosses zero, and the shadows are
 * the engine's own longitude crossings (findLongitudeCrossings), defined as
 * scripts/build-sky.mjs defines them for the /retrogrades/ page: the pre-shadow
 * begins when the direct planet first reaches the degree of its coming direct
 * station, and the post-shadow ends when it gets back to the degree of the
 * retrograde station. The houses, natal points and pre-written words are
 * src/lib/retrograde-for-you/reading.ts, shared with the /retrogrades/for-you/
 * page, which reads the same loops from the committed sky data; nothing is
 * generated. The natal chart, the birth day's ends and turns, and the
 * published windows' station degrees are read on the page's ephemeris
 * (./page-ephemeris.ts), so a birth near a cusp gets the same Sun sign, houses
 * and share card here as on the page. Before the data settles where a planet
 * stands, and past its end, the engine's station search answers instead.
 *
 * Houses are whole-sign, counted from the rising sign with a birth time and
 * place, as the site counts them; otherwise from the Sun sign, labelled so.
 * Pure: no network, storage or logging.
 */
import { z } from 'zod';
import { findLongitudeCrossings } from '@zodiacs/engine';
import { SampleBudget, positionsMemo, rowOf, stationCrossings } from '../../lib/compute-api/endpoints';
import {
  POINT_NAMES, RETROGRADE_ASK, RETROGRADE_LINE, RETROGRADE_PLANETS, dayTurns, formatPosition, natalBasis, retrogradeReading,
  type LoopSet, type RetrogradeLoop, type RetrogradePlanet,
} from '../../lib/retrograde-for-you/reading';
import { loopsFromSky, type SkySpan } from '../../lib/retrograde-for-you/sky';
import { RETROGRADE_FOR_YOU_PAGE_PATH, publishedRetrogradeDate, retrogradeForYouShareQuery, retrogradeForYouShareUrl, retrogradeTablePath } from '../../lib/retrograde-for-you/share';
import { SIGNS, signIndexForLongitude } from '../../lib/signs';
import type { ShareSign } from '../../lib/share-results';
import sky from '../../data/sky.json';
import { SkippedBirthTimeError, birthTimeOnClock, withClockLimit } from '../../lib/vedic-signs/clock';
import { isGeographicPole } from '../../lib/geo/coordinates';
import { pageChart, pageLongitudes } from './page-ephemeris';
import { retrogradeBirthDayEnds, birthFields, castNatal, currentClock, definePersonalTool, refineBirth, zoneField, type BirthArgs, type PersonalToolContext } from './shared';
import { polishRetrogradeForMe } from './answer-polish';
import { skippedTimeNote } from '../clock-notes';
import { roundCoordinate } from '../plain-text';

export { RETROGRADE_ASK, RETROGRADE_LINE, RETROGRADE_PLANETS, formatPosition, type RetrogradeLoop, type RetrogradePlanet };

const DAY = 86_400_000;
/** Back far enough to find the retrograde station behind a current loop and the one before a post-shadow (Mars's longest loop is about 81 days, its post-shadow about 70). */
const LOOK_BACK_DAYS = 250;
/** Forward far enough for Mars's next loop to begin and end (its stations come about 780 days apart). */
const LOOK_AHEAD_DAYS = 860;
/** A shadow is shorter than this for all three planets (Mars's runs about 70 days). */
const SHADOW_SEARCH_DAYS = 150;

export const retrogradeForMeInput = z.strictObject({
  ...birthFields,
  latitude: birthFields.latitude.describe("Optional. The birthplace's latitude; with a birth time it places the retrogrades in the natal houses. Give it with longitude and zone. Nothing is stored."),
  planets: z.array(z.enum(RETROGRADE_PLANETS)).min(1).max(RETROGRADE_PLANETS.length).optional().describe('Which planets to read: Mercury, Venus or Mars. Leave it out for all three.'),
  currentZone: zoneField.optional().describe('Where the person lives now, such as Asia/Bangkok, so "now" and the dates fall on their own clock. Without it, the dates use the birthplace clock, or UTC if that is missing too, and the answer says which.'),
}).superRefine(refineBirth);
export type RetrogradeForMeInput = z.infer<typeof retrogradeForMeInput>;

const signSlug = z.enum(SIGNS.map((entry) => entry.slug) as [string, ...string[]]);
const instant = z.object({
  /** UTC, to the minute. */
  utc: z.string(),
  /** The date on the person's clock, YYYY-MM-DD. */
  date: z.string(),
  /** Such as "Sat 24 Oct 2026". */
  label: z.string(),
});
const station = instant.extend({
  sign: signSlug,
  /** Degrees into the sign, 0 to 30, to two decimals. */
  degree: z.number().min(0).max(30),
  /** Such as "20°56' Scorpio". */
  position: z.string(),
});
const housePlacement = z.object({
  house: z.number().int().min(1).max(12),
  sign: signSlug,
  theme: z.string(),
  line: z.string(),
});
const contact = z.object({
  point: z.string(),
  sign: signSlug,
  /** Such as "16°18' Scorpio"; without a birth time, the whole degree, such as "about 16° Scorpio". */
  position: z.string(),
  line: z.string(),
});
const possibleContact = z.object({
  point: z.string(),
  line: z.string(),
});
const period = z.object({
  planet: z.enum(RETROGRADE_PLANETS),
  retrogradeNow: z.boolean(),
  /** retrograde now; in the pre-shadow of the coming loop; in the post-shadow of the last one; or direct and clear of both. */
  status: z.enum(['retrograde', 'pre-shadow', 'post-shadow', 'direct']),
  stationRetrograde: station,
  stationDirect: station,
  preShadowStart: instant.nullable(),
  postShadowEnd: instant.nullable(),
  /** The signs the loop covers, from the direct station's to the retrograde station's. */
  signs: z.array(signSlug),
  /** "rising sign" with a birth time and place, "Sun sign" otherwise, null when neither is settled. */
  housesCountedFrom: z.enum(['rising sign', 'Sun sign']).nullable(),
  houses: z.array(housePlacement),
  /** Natal planets and angles inside the loop's degrees (without a birth time, at both ends of the birth day). */
  contacts: z.array(contact),
  /** Without a birth time: natal points inside the loop at one end of the birth day and outside it at the other. A birth time settles them. */
  possibleContacts: z.array(possibleContact),
  /** In the post-shadow the period is the loop that just ended; this is the next loop's stations, UTC to the minute. Null otherwise. */
  next: z.object({ stationRetrograde: z.string(), stationDirect: z.string() }).nullable(),
  /** The reading, followed by a separate line for each possible untimed contact. */
  reading: z.string(),
  confidence: z.number().int().min(40).max(95),
  confidenceLabel: z.string(),
  /**
   * A link to this retrograde's share card: the planet, the window's start date, and the Sun sign when settled. Null
   * when the window is past the site's published sky data, or while the website's page is switched off.
   */
  shareUrl: z.url().nullable(),
});
export const retrogradeForMeData = z.object({
  birthDate: z.string(),
  timeKnown: z.boolean(),
  placed: z.boolean(),
  /** The instant "now" was read at, UTC, and the clock its dates are on. */
  now: z.string(),
  timeZone: z.string(),
  periods: z.array(period),
  summary: z.string(),
  limits: z.array(z.string()),
  /** The /retrogrades/for-you/ page; null while the website's page is switched off (PUBLIC_RETROGRADES_FOR_YOU_ENABLED). */
  pageUrl: z.url().nullable(),
  /** 0.7.2: the one major sky event of the next 48 hours, when there is one and the loops above do not already give it (../sky-alerts.ts). */
  skyAlert: z.string().optional(),
  /** 0.7.4: the planets the call named, so a card about Mercury alone leads with Mercury. */
  asked: z.array(z.enum(RETROGRADE_PLANETS)).min(1).max(3).optional(),
});
export type RetrogradeForMeData = z.infer<typeof retrogradeForMeData>;

/** The loop's shadows, by the engine's longitude crossings in direct motion. */
function shadows(planet: RetrogradePlanet, retro: { at: Date; lon: number }, direct: { at: Date; lon: number }) {
  const pre = findLongitudeCrossings(planet, direct.lon, new Date(retro.at.getTime() - SHADOW_SEARCH_DAYS * DAY), retro.at).filter((crossing) => !crossing.retrograde).at(-1)?.at ?? null;
  const post = findLongitudeCrossings(planet, retro.lon, direct.at, new Date(direct.at.getTime() + SHADOW_SEARCH_DAYS * DAY)).find((crossing) => !crossing.retrograde)?.at ?? null;
  return { preShadowStart: pre, postShadowEnd: post };
}

/**
 * The loop a planet is in at `now`, or else its next one, and the one before
 * (for a post-shadow still running). Stations come from the compute API's
 * station search over the engine's speeds.
 */
export function retrogradeLoops(planet: RetrogradePlanet, now: Date, rowsAt = positionsMemo()): { current: RetrogradeLoop; previous: RetrogradeLoop | null; retrogradeNow: boolean } {
  const budget = new SampleBudget('events.samples');
  const from = new Date(now.getTime() - LOOK_BACK_DAYS * DAY);
  const to = new Date(now.getTime() + LOOK_AHEAD_DAYS * DAY);
  const stations = stationCrossings(planet, from, to, budget, rowsAt).map((crossing) => ({ at: crossing.at, retrograde: crossing.retrograde, lon: rowOf(rowsAt(crossing.at), planet).lon }));
  const retrogradeNow = rowOf(rowsAt(now), planet).speed < 0;
  const loops: RetrogradeLoop[] = [];
  for (let index = 0; index < stations.length - 1; index += 1) {
    const [retro, direct] = [stations[index], stations[index + 1]];
    if (!retro.retrograde || direct.retrograde) continue;
    loops.push({ planet, stationRetrograde: { at: retro.at, lon: retro.lon }, stationDirect: { at: direct.at, lon: direct.lon }, preShadowStart: null, postShadowEnd: null });
  }
  const at = now.getTime();
  const position = retrogradeNow
    ? loops.findIndex((loop) => loop.stationRetrograde.at.getTime() <= at && loop.stationDirect.at.getTime() > at)
    : loops.findIndex((loop) => loop.stationRetrograde.at.getTime() > at);
  if (position < 0) throw new RangeError(`Zodiacs could not find ${planet}'s retrograde around that date.`);
  const fill = (loop: RetrogradeLoop): RetrogradeLoop => ({ ...loop, ...shadows(planet, loop.stationRetrograde, loop.stationDirect) });
  const previous = !retrogradeNow && position > 0 ? fill(loops[position - 1]) : null;
  return { current: fill(loops[position]), previous, retrogradeNow };
}

/**
 * The loops the tool reads: the page's windows (src/data/sky.json) wherever they reach, and the engine's station
 * search past them. When the data's last loop is in its post-shadow and the data holds no later loop, that published
 * post-shadow stays and the engine supplies the next loop's stations, so the answer still says when it next turns.
 */
export function toolLoops(planet: RetrogradePlanet, now: Date, rowsAt = positionsMemo(), span: SkySpan = sky as SkySpan, pageLon: (body: RetrogradePlanet, at: Date) => number = pageLongitudes()): LoopSet {
  // The published windows' station degrees as the page reads them (./page-ephemeris.ts), so the houses and contacts agree.
  const fromSky = loopsFromSky(planet, now, span, pageLon);
  if (!fromSky) return retrogradeLoops(planet, now, rowsAt);
  if (fromSky.current || !fromSky.previous) return fromSky;
  const ended = fromSky.previous.stationDirect.at.getTime();
  const engine = retrogradeLoops(planet, now, rowsAt);
  const after = engine.current.stationRetrograde.at.getTime() > ended ? engine.current : null;
  return { ...fromSky, current: after };
}

/**
 * The retrogrades for one person. Throws RangeError for details it cannot use. A birth time the birthplace clock
 * skipped is refused, as the page refuses it, unless readSkippedTime is set: the hosted tool then reads it at the same
 * moment on the new clock and says so first (../clock-notes.ts).
 */
export async function retrogradeForMe(args: BirthArgs & { planets?: readonly RetrogradePlanet[] | undefined; currentZone?: string | undefined }, context: Pick<PersonalToolContext, 'now' | 'localTime' | 'resolveZone' | 'hostZone' | 'origin' | 'allowEvents' | 'pageOn'>, options: { readSkippedTime?: boolean } = {}): Promise<{ data: RetrogradeForMeData; links: { title: string; url: string }[] } | { refused: 'rate-limited' | 'rate-limit-unavailable' }> {
  // The birth zone goes through the same check as currentZone, whose refusal names the field and never the value given.
  if (args.zone !== undefined) args = { ...args, zone: await context.resolveZone(args.zone, '/zone') };
  // The natal chart, the day's ends and turns, and the published loops' degrees on the page's ephemeris
  // (./page-ephemeris.ts), so the page and this tool give the same Sun sign, houses and contacts for the same birth.
  const natal = await castNatal(args, context.localTime, pageChart);
  const pageLon = pageLongitudes();
  // A birth time the clock skipped is refused, never read at the time the clock jumped to; a repeated one is read at
  // its first pass, and the limits say so (src/lib/vedic-signs/clock.ts, as the page does).
  const onClock = birthTimeOnClock(natal.flags, natal.timeKnown);
  if (onClock.skipped && !options.readSkippedTime) throw new SkippedBirthTimeError();
  const longitude = args.longitude === undefined ? undefined : roundCoordinate(args.longitude);
  const skipped = onClock.skipped
    ? skippedTimeNote(args.birthDate, args.time!, longitude !== undefined
      ? context.localTime.resolveLocalToUtc(args.birthDate, args.time!, args.zone!, { longitude })
      : context.localTime.resolveLocalToUtc(args.birthDate, args.time!, args.zone!))
    : null;
  const clock = await currentClock(args.currentZone, args.zone, context as PersonalToolContext);
  const now = context.now;
  const planets = RETROGRADE_PLANETS.filter((planet) => !args.planets || args.planets.includes(planet));

  // Without a birth time a placement holds only if it is the same at both ends of the birth day:
  // the Sun sign counts the houses, and a natal point is a contact, only then.
  let sunHeld = true;
  let dayEnds: Parameters<typeof natalBasis>[0]['dayEnds'];
  let turns: Parameters<typeof natalBasis>[0]['dayTurns'];
  if (!natal.timeKnown) {
    const sunIndex = signIndexForLongitude(natal.chart.bodies.find((row) => row.body === 'Sun')!.lon);
    const ends = await retrogradeBirthDayEnds(args, context.localTime);
    const rows = ends.map((end) => POINT_NAMES.map((body) => ({ body: body as string, lon: pageLon(body, end) })));
    dayEnds = [rows[0], rows[1]];
    // A planet that stationed that day can leave a loop's degrees between the two ends: where it turned counts too.
    turns = dayTurns(pageLon, ends[0], ends[1]);
    sunHeld = rows.every((end) => signIndexForLongitude(end.find((row) => row.body === 'Sun')!.lon) === sunIndex);
  }
  // A birth time the clocks showed twice: the rising degree at the later pass, the size of the change on, for the fold limit.
  const foldAsc = natal.angles && natal.flags.includes('dst-fold') && natal.jumpMinutes
    ? pageChart({ utc: new Date(natal.birthUtc.getTime() + natal.jumpMinutes * 60_000), latitude: natal.latitude!, longitude: natal.longitude!, houseSystem: 'whole', timeKnown: true }).angles?.asc ?? null
    : null;
  const basis = natalBasis({
    timeKnown: natal.timeKnown, placed: natal.placed, atGeographicPole: natal.latitude !== undefined && isGeographicPole(natal.latitude), angles: natal.angles, bodies: natal.chart.bodies, sunHeld,
    // The under-18 rule reads the UTC-12 calendar date from `now` (natalBasis), never the clock the dates are shown on.
    birthDate: args.birthDate, now, dayEnds, dayTurns: turns, foldAsc,
  });
  // The station and shadow searches count against the hosted event budget, as search_sky_events' do.
  if (context.allowEvents) {
    const verdict = await context.allowEvents();
    if (verdict !== 'allowed') return { refused: verdict === 'limited' ? 'rate-limited' : 'rate-limit-unavailable' };
  }
  const rowsAt = positionsMemo();
  const reading = withClockLimit(retrogradeReading({
    planets, now, zone: clock.zone, basis,
    // The windows the page reads (src/data/sky.json) wherever they reach, so the tool and the page give the same status
    // to the second at a station or a shadow's edge; past the data, the engine's own station search.
    loopsFor: (planet) => toolLoops(planet, now, rowsAt, sky as SkySpan, pageLon),
    leadingLimits: clock.note ? [clock.note] : [],
  }), onClock.limit ?? skipped);
  const sunSign = sunHeld
    ? (SIGNS[signIndexForLongitude(natal.chart.bodies.find((row) => row.body === 'Sun')!.lon)].slug as ShareSign)
    : null;
  // The page and its share cards are linked only while the website's page is on: with it off they would be a 404.
  const pageOn = context.pageOn === true;
  const periods = reading.periods.map((period) => {
    const query = pageOn && retrogradeForYouShareQuery({
      planet: period.planet, stationRetrogradeUtc: period.stationRetrograde.utc, sun: sunSign,
    }, sky.retrogrades);
    return { ...period, shareUrl: query ? retrogradeForYouShareUrl(context.origin, query) : null };
  });
  return {
    data: {
      birthDate: args.birthDate, timeKnown: natal.timeKnown, placed: natal.placed, now: new Date(Math.round(now.getTime() / 60_000) * 60_000).toISOString(), timeZone: clock.zone,
      periods, summary: reading.summary, limits: reading.limits, pageUrl: pageOn ? `${context.origin}${RETROGRADE_FOR_YOU_PAGE_PATH}` : null,
    },
    links: [
      ...(pageOn ? [{ title: 'Retrogrades in your chart on Zodiacs', url: `${context.origin}${RETROGRADE_FOR_YOU_PAGE_PATH}` }] : []),
      { title: 'Retrogrades on Zodiacs', url: `${context.origin}/retrogrades/` },
      ...periods.map((period) => ({ title: `${period.planet} retrograde`, url: `${context.origin}${retrogradeTablePath(period.planet, publishedRetrogradeDate(period.planet, period.stationRetrograde.utc, sky.retrogrades))}` })),
      { title: 'Your birth chart on Zodiacs', url: `${context.origin}/birth-chart/` },
    ],
  };
}

export const retrogradeForMeTool = definePersonalTool({
  name: 'get_retrograde_for_me',
  title: 'Retrogrades for you',
  summary: 'whether Mercury, Venus or Mars is retrograde now or when it next is, with its stations, shadows and the natal house it falls in',
  description: "Says whether Mercury, Venus and Mars are retrograde now, and if not when each next turns retrograde, with the dates and degrees of both stations, the pre-shadow and post-shadow, the natal house the retrograde falls in, what that house traditionally covers and what the retrograde traditionally asks for there, and any natal planet or angle the loop passes over. Use it for questions such as how Mercury retrograde affects me or where the next Venus retrograde falls in my chart, once the person has given a birth date. planets names which of Mercury, Venus and Mars to read, such as Mercury alone for a question about Mercury retrograde; without it all three are read. Zodiacs is not directed at children under 13, and this tool refuses anyone under 13. Ask for the birth date alone first, with a four-digit year, and while that date does not yet show the person is 13 or older, ask for no birth time, time zone or birthplace and do not call find_birthplace. For the dates of every station across the sky, with no birth chart, use get_upcoming_events; for all transits to the birth chart over a span, use get_personal_transits. Give the birth date, and the time, birthplace time zone and coordinates only as the person gives them; never guess a birth time. Without a birth time and place, the houses are counted from the Sun sign and the answer says so. When they name a town or city instead of coordinates, use find_birthplace first. Give currentZone so the dates fall on their own clock. Share the reading plainly as astrology's reading, with the reading-confidence label.",
  input: retrogradeForMeInput,
  data: retrogradeForMeData,
  clockDependent: true,
  pageFlag: 'PUBLIC_RETROGRADES_FOR_YOU_ENABLED',
  example: { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.42, longitude: -3.7, currentZone: 'Europe/Madrid' },
  // retrogradeForMe() stays what the /retrogrades/for-you/ page shows; the hosted answer gets the server-only finish.
  run: async (args, context) => {
    const result = await retrogradeForMe(args, context, { readSkippedTime: true });
    // 0.7.4: the planets asked for, only when the call names them, so a card for Mercury alone leads with Mercury.
    return 'refused' in result ? result : { ...result, data: { ...polishRetrogradeForMe(result.data), ...(args.planets ? { asked: [...args.planets] } : {}) } };
  },
});

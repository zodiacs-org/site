/**
 * The sky every 2027 yearly horoscope shares, read from the committed data at
 * build time: Mars's retrograde loop through Virgo and Leo, the five eclipses,
 * Jupiter's station and its move into Virgo, and the slow planets' signs. Each
 * planet event is printed at NASA's instant (./nasa-instants), as the reading
 * pages print theirs.
 *
 * Build time only: page frontmatter, the sitemap and tests import it, never an
 * island or a client script.
 */
import ingressData from '../data/ingresses.json';
import skyData from '../data/sky.json';
import eclipseData from '../data/eclipses.json';
import { solarHouse } from './daily';
import { signBySlug } from './signs';
import { exactInstant } from './nasa-instants';
import { isInvisiblePenumbral } from './nasa-lunar-eclipses';
import { nasaEclipseAt } from './nasa-event-times-2027';
import { publishedEventById } from './events/site-publication';
import { YEAR_HOUSE_AREA, YEAR_HOUSE_SHORT } from './horoscope-year-areas';
import type { HoroscopeSkyPlanet } from './horoscope-page-data';

export const YEAR_2027_HUB_PATH = '/horoscopes/2027/';
export const RISING_SIGN_PATH = '/rising-sign/';
/** The day the 2027 hub was published and the twelve English 2027 pages last changed. */
export const YEAR_2027_PAGES_UPDATED = '2026-12-17';
export const YEAR_2027_Q1_LABEL = 'January to March';
/** The signs that hold 2027's Mars stations, Jupiter's ingress and the eclipses: Virgo, Leo and Aquarius. */
export const YEAR_2027_FOCUS_SIGNS = ['virgo', 'leo', 'aquarius'] as const;

interface SignWindow {
  planet: string;
  sign: string;
  from: string;
  to: string | null;
}

interface RetrogradeSpan {
  planet: string;
  from: string;
  to: string | null;
}

interface EclipseRecord {
  type: 'solar' | 'lunar';
  kind: string;
  peak: string;
  sign: string;
}

const WINDOWS = (ingressData as unknown as { windows: SignWindow[] }).windows;
const RETROGRADES = (skyData as unknown as { retrogrades: RetrogradeSpan[] }).retrogrades;
const ECLIPSES = (eclipseData as unknown as { eclipses: EclipseRecord[] }).eclipses;

/** An instant and the sign the planet is in at it. */
export interface DatedSign {
  at: string;
  sign: string;
}

export interface MarsLoop2027 {
  retrograde: DatedSign;
  intoLeo: DatedSign;
  direct: DatedSign;
  backToVirgo: DatedSign;
  intoLibra: DatedSign;
}

export interface Eclipse2027 {
  at: string;
  type: 'solar' | 'lunar';
  kind: string;
  sign: string;
  label: string;
  /** A penumbral lunar eclipse too slight for any eye or camera to see. */
  faint: boolean;
  path: string | null;
}

export interface Jupiter2027 {
  direct: DatedSign;
  intoVirgo: DatedSign & { path: string | null };
}

/** One dated line in the hub's "The 2027 sky" lists. */
export interface HubSkyRow {
  at: string;
  day: string;
  text: string;
  path?: string | null;
}

const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const signName = (slug: string) => signBySlug(slug).name;

const LONG_DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const SHORT_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });

/** "February 21", the UTC day. */
export const longDay = (at: string) => LONG_DAY.format(new Date(at));
/** "Feb 21", the UTC day. */
export const shortDay = (at: string) => SHORT_DAY.format(new Date(at));
/** "14:13", UTC, as the reading pages print a time. */
const clock = (at: string) => CLOCK.format(new Date(at));

function planetWindows(planet: string): SignWindow[] {
  return WINDOWS.filter((window) => window.planet === planet).sort((left, right) => left.from.localeCompare(right.from));
}

function signAt(windows: readonly SignWindow[], at: string): string {
  const window = windows.find((entry) => entry.from <= at && (entry.to === null || at < entry.to));
  if (!window) throw new Error(`ingresses.json has no ${windows[0]?.planet ?? 'planet'} sign window at ${at}`);
  return window.sign;
}

const MARS_LOOP_SIGNS = ['virgo', 'leo', 'leo', 'virgo', 'libra'];
let marsLoop: MarsLoop2027 | undefined;

/**
 * Mars's 2027 retrograde loop: it stations retrograde, backs out of the sign
 * it stationed in, turns direct in the sign before, comes back, and then
 * leaves for the next sign. The stations come from sky.json and the sign
 * changes from ingresses.json; throws when the data stops running Virgo, Leo,
 * Leo, Virgo, Libra, because the words written around it say so.
 */
export function marsLoop2027(): MarsLoop2027 {
  if (marsLoop) return marsLoop;
  const spans = RETROGRADES.filter((span) => span.planet === 'Mars' && span.from.startsWith('2027-'));
  const span = spans[0];
  if (spans.length !== 1 || !span.to) {
    throw new Error(`sky.json should hold exactly one finished Mars retrograde starting in 2027, found ${spans.length}`);
  }
  const { from, to } = span as { from: string; to: string };
  const windows = planetWindows('Mars');
  const between = windows.filter((window) => window.from > from && window.from < to);
  const backToVirgo = windows.find((window) => window.from > to);
  const intoLibra = backToVirgo && windows.find((window) => window.from === backToVirgo.to);
  if (between.length !== 1 || !backToVirgo || !intoLibra) {
    throw new Error('ingresses.json no longer has one Mars sign change inside the 2027 retrograde, a return after it and the next sign after that');
  }
  const loop: MarsLoop2027 = {
    retrograde: { at: from, sign: signAt(windows, from) },
    intoLeo: { at: between[0].from, sign: between[0].sign },
    direct: { at: to, sign: signAt(windows, to) },
    backToVirgo: { at: backToVirgo.from, sign: backToVirgo.sign },
    intoLibra: { at: intoLibra.from, sign: intoLibra.sign },
  };
  const order = [loop.retrograde, loop.intoLeo, loop.direct, loop.backToVirgo, loop.intoLibra].map((event) => event.sign);
  if (order.join() !== MARS_LOOP_SIGNS.join()) {
    throw new Error(`Mars's 2027 loop runs ${order.join(', ')} in the data, not ${MARS_LOOP_SIGNS.join(', ')}: the 2027 pages' Mars note needs new words`);
  }
  const station = (event: DatedSign): DatedSign => ({ ...event, at: exactInstant({ kind: 'station', body: 'Mars', at: event.at }) });
  const ingress = (event: DatedSign): DatedSign => ({ ...event, at: exactInstant({ kind: 'ingress', body: 'Mars', at: event.at }) });
  marsLoop = {
    retrograde: station(loop.retrograde),
    intoLeo: ingress(loop.intoLeo),
    direct: station(loop.direct),
    backToVirgo: ingress(loop.backToVirgo),
    intoLibra: ingress(loop.intoLibra),
  };
  return marsLoop;
}

/**
 * The note under a 2027 reading's January to March passage: the reading names
 * Mars's two stations, and this names the sign changes between them, with the
 * two areas of life the loop moves between for this sign.
 */
export function marsBridge2027(signSlug: string): string {
  const sign = signBySlug(signSlug);
  const loop = marsLoop2027();
  const virgoArea = YEAR_HOUSE_AREA[solarHouse(loop.retrograde.sign, sign.slug)];
  const leoArea = YEAR_HOUSE_AREA[solarHouse(loop.intoLeo.sign, sign.slug)];
  return `Mars does not spend the whole retrograde in Virgo. It backs into Leo on ${longDay(loop.intoLeo.at)} while still retrograde, `
    + `turns direct there on ${longDay(loop.direct.at)}, and returns to Virgo on ${longDay(loop.backToVirgo.at)}. `
    + `For ${sign.name}, the Mars story moves between ${virgoArea} (Virgo) and ${leoArea} (Leo) until Mars leaves Virgo for Libra on ${longDay(loop.intoLibra.at)}.`;
}

/** A row of a 2027 page's "The sky behind this reading". */
export interface YearSkyRow2027 extends HoroscopeSkyPlanet {
  /** A sentence printed after the row's house clause: the sign change that follows its station. */
  then?: string;
}

/**
 * A 2027 page's sky rows with Mars's two sign changes inside the loop folded
 * into its two station rows, so the list keeps one row per station: the
 * retrograde station in Virgo goes on to the move back into Leo, and the
 * direct station in Leo to the return to Virgo. A station row keeps its sign,
 * house, date and instant, and the sign change follows its house clause, so
 * the house still reads as the station sign's. Each sign change ends in its
 * UTC time, as the station rows do. A sky without those station rows comes
 * back unchanged.
 */
export function marsBridgeSkyRows2027(sky: readonly HoroscopeSkyPlanet[]): YearSkyRow2027[] {
  const loop = marsLoop2027();
  const exact = (at: string) => `${shortDay(at)}, ${clock(at)} UTC`;
  const after = new Map([
    [loop.retrograde.at, `Then backs into ${signName(loop.intoLeo.sign)}, still retrograde, ${exact(loop.intoLeo.at)}`],
    [loop.direct.at, `Then returns to ${signName(loop.backToVirgo.sign)} ${exact(loop.backToVirgo.at)}`],
  ]);
  return sky.map((row) => {
    const then = row.body === 'Mars' ? after.get(row.at) : undefined;
    return then ? { ...row, then } : row;
  });
}

let eclipses: Eclipse2027[] | undefined;

/** The five eclipses of 2027 at NASA's peak, as /eclipses/2027/ prints them, with each one's event page. */
export function eclipses2027(): Eclipse2027[] {
  if (eclipses) return eclipses;
  const found = ECLIPSES.filter((eclipse) => eclipse.peak.startsWith('2027-')).map((eclipse) => ({
    at: new Date(nasaEclipseAt(eclipse.type, eclipse.peak) ?? eclipse.peak).toISOString(),
    type: eclipse.type,
    kind: eclipse.kind,
    sign: eclipse.sign,
    label: `${cap(eclipse.kind)} ${eclipse.type} eclipse in ${signName(eclipse.sign)}`,
    faint: isInvisiblePenumbral(eclipse.peak, eclipse.kind),
    path: publishedEventById.get(`eclipse-${eclipse.peak.slice(0, 10)}`)?.path ?? null,
  }));
  if (found.length !== 5) throw new Error(`eclipses.json holds ${found.length} eclipses in 2027; the 2027 hub says five`);
  eclipses = found.sort((left, right) => left.at.localeCompare(right.at));
  return eclipses;
}

/** Jupiter's 2027: it turns direct in Leo, then enters Virgo, with that ingress's event page when one is published. */
export function jupiter2027(): Jupiter2027 {
  const windows = planetWindows('Jupiter');
  const spans = RETROGRADES.filter((span) => span.planet === 'Jupiter' && span.to?.startsWith('2027-'));
  const ingresses = windows.filter((window) => window.from.startsWith('2027-') && window.sign === 'virgo');
  if (spans.length !== 1 || ingresses.length !== 1) {
    throw new Error('sky.json and ingresses.json should hold one Jupiter station direct and one Jupiter ingress into Virgo in 2027');
  }
  const stationAt = spans[0].to as string;
  const ingress = ingresses[0];
  return {
    direct: {
      at: exactInstant({ kind: 'station', body: 'Jupiter', at: stationAt }),
      sign: signAt(windows, stationAt),
    },
    intoVirgo: {
      at: exactInstant({ kind: 'ingress', body: 'Jupiter', at: ingress.from }),
      sign: ingress.sign,
      path: publishedEventById.get(`jupiter-enters-virgo-${ingress.from.slice(0, 10)}`)?.path ?? null,
    },
  };
}

const SLOW_PLANETS = ['Saturn', 'Uranus', 'Neptune', 'Pluto'] as const;

/** Whether Venus turns retrograde in 2027, and the sign each slow planet holds all year. */
export function slowPlanets2027(): { venusRetrograde: boolean; stays: Array<{ planet: string; sign: string }> } {
  const venusRetrograde = RETROGRADES.some((span) => (
    span.planet === 'Venus' && span.from < '2028-01-01' && (span.to === null || span.to >= '2027-01-01')
  ));
  const stays = SLOW_PLANETS.map((planet) => {
    const windows = planetWindows(planet);
    if (windows.some((window) => window.from.startsWith('2027-'))) {
      throw new Error(`${planet} changes sign in 2027 in ingresses.json; the 2027 hub says it stays all year`);
    }
    return { planet, sign: signAt(windows, '2027-01-01T00:00:00.000Z') };
  });
  return { venusRetrograde, stays };
}

/**
 * The three parts of life a sign's 2027 leans on when that sign is rising:
 * its houses of Virgo, Leo and Aquarius, in that order.
 */
export function yearEmphasis2027(signSlug: string): { houses: number[]; line: string } {
  const sign = signBySlug(signSlug);
  const houses = YEAR_2027_FOCUS_SIGNS.map((focus) => solarHouse(focus, sign.slug));
  return { houses, line: `${cap(houses.map((house) => YEAR_HOUSE_SHORT[house]).join(', '))}.` };
}

/** The dated lines of the hub's "The 2027 sky", in three groups. */
export function hubSkyRows2027(): { mars: HubSkyRow[]; eclipses: HubSkyRow[]; jupiter: HubSkyRow[] } {
  const loop = marsLoop2027();
  const jupiter = jupiter2027();
  const dated = (at: string, text: string, path?: string | null): HubSkyRow => ({ at, day: longDay(at), text, ...(path === undefined ? {} : { path }) });
  return {
    mars: [
      dated(loop.retrograde.at, `Mars stations retrograde in ${signName(loop.retrograde.sign)}`),
      dated(loop.intoLeo.at, `Mars backs into ${signName(loop.intoLeo.sign)}, still retrograde`),
      dated(loop.direct.at, `Mars stations direct in ${signName(loop.direct.sign)}`),
      dated(loop.backToVirgo.at, `Mars returns to ${signName(loop.backToVirgo.sign)}`),
      dated(loop.intoLibra.at, `Mars leaves ${signName(loop.backToVirgo.sign)} for ${signName(loop.intoLibra.sign)}`),
    ],
    eclipses: eclipses2027().map((eclipse) => dated(
      eclipse.at,
      eclipse.faint ? `${eclipse.label}, so slight that no eye or camera will see it` : eclipse.label,
      eclipse.path,
    )),
    jupiter: [
      dated(jupiter.direct.at, `Jupiter stations direct in ${signName(jupiter.direct.sign)}`),
      dated(jupiter.intoVirgo.at, `Jupiter enters ${signName(jupiter.intoVirgo.sign)}`, jupiter.intoVirgo.path),
    ],
  };
}

/** The rising sign guidance on a 2027 reading page, for the sign it is written for. */
export function risingFirstCopy(signName: string) {
  return {
    lead: `If ${signName} is your rising sign, start here. This reading counts the twelve houses from ${signName}, the way whole sign houses count from a rising sign, so it lines the year up with your own chart. If ${signName} is your Sun sign, read it as a second view, after the page for your rising sign.`,
    faqCover: 'A year-ahead horoscope is a broad map of the year’s major cycles, read through the houses counted from one sign. Read it for your rising sign first, then for your Sun sign. A birth chart with a birth time adds the exact degrees and the rest of your planets.',
    faqAnswer: 'No. If you know your rising sign, start with that sign’s page: this reading counts the houses from the sign it is written for, so your rising sign lines the year up with your own chart. Then read your Sun sign as a second view. Not sure of your rising sign? The free rising sign tool finds it from your birth date, time and place.',
    faqLinkLabel: 'Find your rising sign',
    foot: `Written for ${signName} rising first and for ${signName} as a Sun sign second, with the houses counted from ${signName}.`,
    ctaKicker: 'Beyond one sign',
    ctaLede: `This reading counts the wheel from ${signName}. With ${signName} rising, those are the whole sign houses of your own chart. Your birth chart adds the exact degrees, your Moon and every other planet.`,
    hubLinkLabel: 'All twelve 2027 horoscopes',
  };
}

/**
 * The note after the 40% reading confidence label on the 2027 hub and the twelve
 * English 2027 readings. It keeps the site's scale (READING_CONFIDENCE_NOTE in
 * ./reading-confidence-note) and says what 40% means here: one sign alone, read
 * for the reader's rising sign or their Sun sign, with no personal birth details.
 */
export const YEAR_2027_READING_CONFIDENCE_NOTE = 'Reading confidence says how much birth detail the reading used: 40% for one sign alone (whether you read it for your rising sign or your Sun sign, with no personal birth details), 55% for a date alone, 70% for a date, time and place. It is not the chance that anything happens.';

const FOCUS_NAMES = YEAR_2027_FOCUS_SIGNS.map(signName);

/** The 2027 hub's words; its meta description is a literal in the page, where the site guide reads it. */
export const HUB_2027_COPY = {
  h1: '2027 horoscopes for all twelve signs',
  intro: 'One reading for each sign, all written from the same 2027 sky: where Mars turns, where the five eclipses fall, and when Jupiter changes sign. Each one is a dated calendar read through one sign’s houses. It says what to look at and when, and leaves the decisions to you.',
  risingHeading: 'Read your rising sign first',
  risingHouses: 'Each reading counts the twelve houses from the sign it is written for. That is how whole sign houses work: your rising sign is the first house, the next sign is the second, and so on around the wheel. So the page for your rising sign puts the year’s events in the parts of life where they fall for you.',
  risingSun: 'Then read the page for your Sun sign as a second view. If your Sun sign is all you know, start there: the dates are the same on every page.',
  risingFindLead: 'Not sure of your rising sign?',
  risingFindLink: 'Find your rising sign',
  risingFindMiddle: 'from your birth date, time and place, or open your whole',
  risingChartLink: 'birth chart',
  risingFindTail: '. Both are free and calculated in your browser, with no account needed.',
  skyHeading: 'The 2027 sky',
  skyLede: 'These dates sit behind all twelve readings. Every date is in UTC.',
  marsHeading: 'Mars retrograde in Virgo and Leo',
  marsLink: 'How a retrograde loop works',
  eclipsesHeading: 'Five eclipses',
  eclipsesLink: 'All 2027 eclipses, with local times',
  jupiterHeading: 'Jupiter and the slow planets',
  slowPlanets: 'Venus does not turn retrograde in 2027. Saturn and Neptune stay in Aries all year, Uranus stays in Gemini, and Pluto stays in Aquarius.',
  signsHeading: 'The twelve 2027 horoscopes',
  signsLede: `Under each sign are the three parts of life its year leans on when that sign is rising: the houses of ${FOCUS_NAMES.slice(0, -1).join(', ')} and ${FOCUS_NAMES.at(-1)}, counted from the sign.`,
  closingDailyLead: 'For today’s reading,',
  closingDailyLink: 'open the daily horoscopes',
  closingSkyLead: '. For the 2027 dates that touch your own chart, see',
  closingSkyLink: 'your 2027 sky',
  closingSkyTail: '.',
} as const;

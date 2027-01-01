/**
 * Today opens with the Moon, and a finger or a pointer turns it through the
 * days of its month (src/components/TodayMoon.astro). This writes those days:
 * how the Moon looks, and the one thing in the sky worth knowing, in words
 * that ask for no astrology. The list of what is coming up, further down the
 * page, says it in the same words.
 *
 * Dated facts from the committed tables and the site's own ephemeris, every
 * day in UTC as the rest of the page has it. A line that says what something
 * means says "In astrology", keeps to what it has traditionally stood for,
 * and never says what will happen. Nothing here says "today", so a page that
 * is read a day late stays right.
 */
import { bodyLongitude } from '../engine/full';
import { SIGNS, signBySlug } from '../signs';
import type { EclipseRecord, SkyMoon, SkyRetrograde, TransitCatalog } from '../today-sky';
import { longDate, utcClock } from '../today-sky';
import { addDays, daysBetween } from './cards.mjs';
import { litFraction } from './what-changed';

export interface MoonDay {
  /** YYYY-MM-DD, in UTC. */
  date: string;
  /** How far the Moon is ahead of the Sun at noon: 0 at new Moon, 180 at full. */
  angle: number;
  /** What the Moon looks like, in two or three words, and by numbers. */
  name: string;
  fact: string;
  /** The day's event, or the sign the Moon is in when there is none. */
  title: string;
  line: string;
  /** The sign the title names, for its disc. */
  sign?: string;
  /** Something happens besides the Moon's own way through the signs. */
  marked: boolean;
  /** What everyone calls it, for the few days everyone knows. */
  big?: string;
  /** On a new or full Moon's day, the moment it is exact: its sign is named for that moment, not for noon. */
  at?: string;
}

/** A date to look forward to, for the list on the page. */
export interface ComingDay extends Pick<MoonDay, 'date' | 'angle' | 'title' | 'line' | 'sign'> {
  /** Its picture: the Moon of that day, the sign's disc, or the planet that turns. */
  shows: 'moon' | 'sign' | 'planet';
  planet?: string;
}

export interface MoonDaysInput {
  /** The edition's date. */
  date: string;
  moons: readonly SkyMoon[];
  catalogs: readonly TransitCatalog[];
  eclipses: readonly EclipseRecord[];
  retrogrades: readonly SkyRetrograde[];
}

const DAY_MS = 86_400_000;
const instant = (day: string, hour: number) => new Date(Date.parse(`${day}T00:00:00.000Z`) + hour * 3_600_000);
const moonAngle = (at: Date) => (bodyLongitude('Moon', at) - bodyLongitude('Sun', at) + 720) % 360;
const moonSign = (at: Date) => SIGNS[Math.floor(((bodyLongitude('Moon', at) % 360) + 360) % 360 / 30)];
const monthDay = (iso: string) => longDate(iso.slice(0, 10)).split(', ')[1];

/** The mood of the Moon in each sign: the sign guides' own summaries, shortened. */
const MOOD: Record<string, string> = {
  aries: 'direct, fast, unafraid to start',
  taurus: 'steady, unhurried, fond of comfort',
  gemini: 'quick, curious, wired for conversation',
  cancer: 'tender, nostalgic, protective',
  leo: 'warm-hearted, expressive, a little dramatic',
  virgo: 'precise, useful, quietly busy',
  libra: 'charming, fair, looking for balance',
  scorpio: 'intense, private, all or nothing',
  sagittarius: 'restless, honest, aimed at the horizon',
  capricorn: 'patient, ambitious, in it for the long run',
  aquarius: 'independent, inventive, a little offbeat',
  pisces: 'dreamy, imaginative, tuned to what goes unspoken',
};

/** What a planet that moves into a sign takes on there. */
const TURNS: Record<string, string> = {
  aries: 'bold', taurus: 'steady', gemini: 'curious', cancer: 'tender', leo: 'warm', virgo: 'careful',
  libra: 'balanced', scorpio: 'intense', sagittarius: 'adventurous', capricorn: 'practical', aquarius: 'original', pisces: 'dreamy',
};

/** What each planet stands for, in one thing; `many` when it takes a plural verb. */
const STANDS_FOR: Record<string, { thing: string; many?: true }> = {
  Sun: { thing: 'confidence' },
  Mercury: { thing: 'talk' },
  Venus: { thing: 'love' },
  Mars: { thing: 'drive' },
  Jupiter: { thing: 'luck' },
  Saturn: { thing: 'hard work' },
  Uranus: { thing: 'surprises', many: true },
  Neptune: { thing: 'dreams', many: true },
  Pluto: { thing: 'deep change' },
};

/** Two planets at an exact angle: what they do, and what that has stood for. */
const BETWEEN: Record<string, [does: string, meaning: string]> = {
  conjunction: ['meet', 'act as one'],
  sextile: ['team up', 'give each other a push'],
  square: ['clash', 'get in each other’s way'],
  trine: ['get along', 'go hand in hand'],
  opposition: ['pull apart', 'want opposite things'],
};

/** The Sun's four turning points, as seen from both halves of the Earth. */
const TURNING_POINT: Record<string, string> = {
  aries: 'It is also the equinox: day and night are almost equal everywhere.',
  cancer: 'It is also the solstice: the longest day in the north, the shortest in the south.',
  libra: 'It is also the equinox: day and night are almost equal everywhere.',
  capricorn: 'It is also the solstice: the shortest day in the north, the longest in the south.',
};

const ECLIPSE: Record<string, string> = {
  'solar total': 'Seen from part of the Earth, the Moon covers the whole Sun.',
  'solar annular': 'Seen from part of the Earth, the Moon covers all of the Sun but a ring.',
  'solar partial': 'Seen from part of the Earth, the Moon covers a part of the Sun.',
  'lunar total': 'The whole Moon passes through the Earth’s shadow and turns a dim red.',
  'lunar partial': 'A part of the Moon passes through the Earth’s shadow.',
  'lunar penumbral': 'The Moon passes through the pale edge of the Earth’s shadow.',
};

const SLOW = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const named = (body: string) => (body === 'Sun' ? 'The Sun' : body);

interface DayEvent { rank: number; title: string; line: string; sign?: string; big?: string; aspect?: true; planet?: string }

/**
 * The day's events worth a place at the top of the page, the weightiest
 * first. Mercury's angles to the other planets come every few days and count
 * for little, so they are left to the lists further down.
 */
function eventsOn(day: string, { catalogs, eclipses, retrogrades }: MoonDaysInput): DayEvent[] {
  const on = ({ at }: { at: string }) => at.slice(0, 10) === day;
  const all = <K extends 'ingresses' | 'lunations' | 'stations' | 'aspects'>(kind: K) => (
    catalogs.flatMap((catalog) => catalog[kind] as TransitCatalog[K][number][]).filter(on)
  );
  return [
    ...all('lunations').map(({ type, at, sign }): DayEvent => {
      const eclipse = eclipses.find((entry) => Math.abs(Date.parse(entry.peak) - Date.parse(at)) < DAY_MS);
      return eclipse
        ? { rank: 0, big: 'Eclipse', title: `Eclipse of the ${eclipse.type === 'solar' ? 'Sun' : 'Moon'}`, line: ECLIPSE[`${eclipse.type} ${eclipse.kind}`] }
        : {
          rank: 1,
          big: type === 'new' ? 'New Moon' : 'Full Moon',
          title: `Moon in ${signBySlug(sign).name}`,
          line: type === 'new' ? 'In astrology, a new Moon is for fresh starts.' : 'In astrology, a full Moon shows how things turned out.',
          sign,
        };
    }),
    ...all('ingresses').map(({ planet, sign }): DayEvent => {
      const { name } = signBySlug(sign);
      const { thing, many } = STANDS_FOR[planet];
      return planet === 'Sun'
        ? { rank: 2, big: 'New season', title: `${name} season begins`, line: TURNING_POINT[sign] ?? `The Sun spends the next month in ${name}.`, sign }
        : { rank: SLOW.has(planet) ? 3 : 6, title: `${planet} moves into ${name}`, line: `In astrology, ${thing} ${many ? 'turn' : 'turns'} ${TURNS[sign]}.`, sign };
    }),
    ...all('stations').map(({ planet, type, at }): DayEvent => {
      const { thing, many } = STANDS_FOR[planet];
      const until = retrogrades.find((entry) => entry.planet === planet && Math.abs(Date.parse(entry.from) - Date.parse(at)) < DAY_MS)?.to;
      return {
        rank: 4,
        planet,
        title: `${planet} turns ${type}`,
        line: type === 'retrograde'
          ? `It seems to move backward${until ? ` until ${monthDay(until)}` : ''}. In astrology, a time to rethink ${thing}.`
          : `It seems to move forward again. In astrology, ${thing} ${many ? 'get' : 'gets'} going.`,
      };
    }),
    ...all('aspects').filter(({ a, b }) => a !== 'Mercury' && b !== 'Mercury').map(({ a, b, type }): DayEvent => ({
      rank: a === 'Sun' || (SLOW.has(a) && SLOW.has(b)) ? 5 : 7,
      aspect: true,
      title: `${named(a)} and ${named(b)} ${BETWEEN[type][0]}`,
      line: `In astrology, ${STANDS_FOR[a].thing} and ${STANDS_FOR[b].thing} ${BETWEEN[type][1]}.`,
    })),
  ].sort((one, other) => one.rank - other.rank);
}

/** One day: how the Moon looks, and what the day has. */
export function moonDay(date: string, input: MoonDaysInput): MoonDay {
  const noon = instant(date, 12);
  const angle = moonAngle(noon);
  // Rounded as an edition rounds it, so the page never gives two numbers for one Moon.
  const lit = Math.round(litFraction(0, angle) * 100);
  const moons = [...input.moons].sort((a, b) => a.at.localeCompare(b.at));
  const phase = moons.find((moon) => moon.at.slice(0, 10) === date);
  const ahead = moons.find((moon) => moon.at.slice(0, 10) > date);
  const days = ahead ? daysBetween(date, ahead.at.slice(0, 10)) : 0;
  const coming = (what: string) => (days === 0 ? '' : ` ${what} ${days === 1 ? 'next day' : `in ${days} days`}.`);

  // The half Moon falls on the day its angle passes 90 or 270.
  const [from, to] = [0, 24].map((hour) => moonAngle(instant(date, hour)));
  const passes = (degrees: number) => from < degrees && to >= degrees;
  const growing = ahead ? ahead.type === 'full' : angle < 180;
  const share = `${lit < 1 ? 'Under 1%' : lit > 99 ? 'Over 99%' : `${lit}%`} lit.`;

  const look = phase?.type === 'new'
    ? { name: 'New Moon', fact: `Dark.${coming('Full')}` }
    : phase
      ? { name: 'Full Moon', fact: `Fully lit. Exactly full at ${utcClock(phase.at)} UTC.` }
      : growing
        ? {
          name: passes(90) ? 'Half Moon, growing' : angle < 90 ? 'Growing crescent' : lit >= 93 ? 'Almost full' : 'Growing Moon',
          fact: `${share}${coming('Full')}`,
        }
        : {
          name: passes(270) ? 'Half Moon, fading' : angle > 270 ? 'Fading crescent' : lit >= 93 ? 'Just past full' : 'Fading Moon',
          fact: `${share}${coming('New Moon')}`,
        };

  const [event] = eventsOn(date, input);
  const sign = moonSign(noon);
  return {
    date,
    angle: Math.round(angle * 10) / 10,
    ...look,
    ...(event
      ? { title: event.title, line: event.line, ...(event.sign && { sign: event.sign }) }
      : { title: `Moon in ${sign.name}`, line: `In astrology, the mood is ${MOOD[sign.slug]}.`, sign: sign.slug }),
    marked: Boolean(event),
    ...(event?.big && { big: event.big }),
    ...(phase && { at: phase.at }),
  };
}

/**
 * The next dates worth knowing after the edition's own: Moons, eclipses, new
 * seasons, planets that change sign or turn round. Two planets at an angle
 * come every few days and are left to the list for people who read charts.
 */
export function comingDays(input: MoonDaysInput, count: number): ComingDay[] {
  const found: ComingDay[] = [];
  for (let step = 1; found.length < count && step <= 62; step += 1) {
    const date = addDays(input.date, step);
    const event = eventsOn(date, input).find(({ aspect }) => !aspect);
    if (!event) continue;
    const { rank, title, line, sign, big, planet } = event;
    found.push({
      date,
      angle: Math.round(moonAngle(instant(date, 12)) * 10) / 10,
      title: rank === 1 ? title.replace('Moon', big!) : title,
      line,
      shows: rank < 2 ? 'moon' : planet ? 'planet' : 'sign',
      ...(sign && { sign }),
      ...(planet && { planet }),
    });
  }
  return found;
}

/**
 * The days a finger or a pointer can reach: the Moon's month from its new Moon
 * to the next one. Near either end the month moves along with the edition,
 * which always has four days before it and ten after, and it is never longer
 * than 31 days: on a wide screen they stand in one row.
 */
export function moonDays(input: MoonDaysInput): { days: MoonDay[]; today: number } {
  const { date } = input;
  const news = input.moons.filter((moon) => moon.type === 'new').map((moon) => moon.at.slice(0, 10)).sort();
  const within = (from: string, day: string, to: string) => (day < from ? from : day > to ? to : day);
  const began = news.filter((day) => day <= date).at(-1) ?? date;
  const ends = news.find((day) => day > date) ?? date;
  const first = within(addDays(date, -20), began, addDays(date, -4));
  const last = within(addDays(date, 10), ends, addDays(first, 30));
  const days = Array.from({ length: daysBetween(first, last) + 1 }, (_, index) => moonDay(addDays(first, index), input));
  return { days, today: daysBetween(first, date) };
}

/**
 * The 48-hour sky alert: the one major sky event, if any, in the 48 hours after a reading's own moment, said in one
 * plain sentence ("Coming up in the sky: the full Moon in Cancer peaks in about 14 hours, tomorrow at 01:28 UTC."). It
 * is a line in the answer, not a notification or a reminder, which these tools do not offer. A day's horoscope says an
 * event in its own sign is in "your sign"; an answer that already mentions the new or full Moon gets that Moon's sign
 * and time, with the hours to go when it is under a day away.
 *
 * New and full Moons, stations and sign changes use the same crossing solver, sample times and DE440 ephemeris as
 * the compute API's event search (src/lib/compute-api/endpoints.ts, computeEvents). Eclipses come from the site's table
 * (src/data/eclipses.json), as the sky calendar and the sky events search read them. The major events, by rank:
 * eclipses, then new and full Moons, then Mercury, Venus, Mars, Jupiter and Saturn turning retrograde or direct,
 * then Jupiter, Saturn, Uranus, Neptune and Pluto changing sign, then the Sun, Venus and Mars changing sign. The
 * highest rank wins, and the sooner of two the same rank. With none in the 48 hours there is no alert at all.
 *
 * The events around a day are searched once per UTC date and kept for later calls (a few dozen days at most): they
 * are public-sky facts, the same for every reader, and hold nothing about anyone. Pure otherwise: nothing is stored
 * or logged.
 */
import { searchLongitudeCrossingsWith, signForLongitude } from '@zodiacs/engine';
import eclipseTable from '../data/eclipses.json';
import { PHASES, SEARCH_STEP_DAYS, SIGN_SLUGS, type EventBody } from '../lib/compute-api/constants.js';
import { phaseCrossings, SampleBudget } from '../lib/compute-api/endpoints.js';
import { parseEventsRequest } from '../lib/compute-api/validate.js';
import { bodyLongitude, longitudeSpeed } from '../lib/engine/full.js';
import { SIGNS } from '../lib/signs.js';
import { zoneLabel } from './horoscope/reading.js';
import { roundToMinute } from './minute.js';

const HOUR = 3_600_000;
/** How far ahead of a reading's moment an alert looks. */
export const SKY_ALERT_HOURS = 48;

export type SkyAlertKind = 'solar-eclipse' | 'lunar-eclipse' | 'full-moon' | 'new-moon' | 'station' | 'ingress';

export interface SkyAlertEvent {
  kind: SkyAlertKind;
  /** The instant, ISO 8601 in UTC, as the search or the eclipse table gives it. */
  at: string;
  /** The sign it happens in: the sign entered, the sign of the station, the Moon's or the eclipse's sign. */
  sign: string;
  /** The planet that stations or changes sign, or the Sun entering a sign; null for an eclipse or a new or full Moon. */
  body: string | null;
  /** An eclipse's type (total, annular, partial or penumbral), or a station's direction (retrograde or direct). */
  type: string | null;
  /** A sign change made while the planet is retrograde: it moves back into the sign. */
  backward: boolean;
  /** 0 for an eclipse, 1 for a new or full Moon, 2 for a station, 3 for an outer planet's sign change, 4 for an inner one's. */
  rank: number;
}

export interface SkyAlert extends SkyAlertEvent {
  /** The event in a few words, such as Full Moon in Cancer or Mars turns retrograde in Virgo. */
  title: string;
  /** The one sentence an answer carries. */
  sentence: string;
  /**
   * A new or full Moon's sign and time, for an answer that already mentions that Moon, so neither is lost ("The new Moon
   * in Sagittarius this reading mentions arrives in about 18 hours, tomorrow at 07:52 Bangkok time (00:52 UTC)."; in the
   * reading's own sign, "The new Moon in your sign arrives ..."); null for any other event.
   */
  timing: string | null;
}

/** The planets whose stations make an alert. */
const STATION_PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const;
/** The planets whose sign changes make an alert, with their rank: the slow planets first. */
const INGRESS_RANK: Readonly<Partial<Record<EventBody, number>>> = { Jupiter: 3, Saturn: 3, Uranus: 3, Neptune: 3, Pluto: 3, Sun: 4, Venus: 4, Mars: 4 };

type EclipseRow = { type: 'solar' | 'lunar'; kind: string; peak: string; sign: string };

/** The major events from the start of a UTC date to 72 hours later: every 48-hour window that starts that day. */
function searchDay(day: string): readonly SkyAlertEvent[] {
  const midnight = `${day}T00:00:00.000Z`;
  const end = new Date(Date.parse(midnight) + (24 + SKY_ALERT_HOURS) * HOUR);
  const { from, to, bodies } = parseEventsRequest({ from: midnight, to: end.toISOString() });
  const found: SkyAlertEvent[] = [];
  const budget = new SampleBudget('events.samples');
  for (const body of bodies) {
    const rank = INGRESS_RANK[body];
    if (rank === undefined) continue;
    // All twelve boundaries share endpoints and edge probes. Keep the solver's original
    // brackets (including turns within one sign) and read each sampled millisecond once.
    const samples = new Map<number, number>();
    const longitudeAt = (planet: EventBody, date: Date) => {
      const ms = date.getTime();
      let lon = samples.get(ms);
      if (lon === undefined) {
        lon = bodyLongitude(planet, date);
        samples.set(ms, lon);
      }
      return lon;
    };
    for (const [index, sign] of SIGN_SLUGS.entries()) {
      const crossings = budget.settle(searchLongitudeCrossingsWith(
        longitudeAt, body, index * 30, from, to, budget.options(SEARCH_STEP_DAYS.default),
      ));
      for (const { at, retrograde } of crossings) {
        const entered = retrograde ? SIGN_SLUGS[(index + 11) % 12] : sign;
        found.push({ kind: 'ingress', at: at.toISOString(), sign: entered, body, type: null, backward: retrograde, rank });
      }
    }
  }
  for (const body of STATION_PLANETS) {
    // positions() uses this same single-body speed, including the DE440 disc correction.
    const crossings = budget.settle(searchLongitudeCrossingsWith(
      longitudeSpeed, body, 0, from, to, budget.options(SEARCH_STEP_DAYS.default),
    ));
    for (const { at, retrograde } of crossings) {
      const sign = signForLongitude(bodyLongitude(body, at)).slug;
      found.push({ kind: 'station', at: at.toISOString(), sign, body, type: retrograde ? 'retrograde' : 'direct', backward: false, rank: 2 });
    }
  }
  for (const type of ['new', 'full'] as const) {
    for (const { at } of phaseCrossings(PHASES[type], from, to, budget)) {
      const sign = signForLongitude(bodyLongitude('Moon', at)).slug;
      found.push({ kind: type === 'full' ? 'full-moon' : 'new-moon', at: at.toISOString(), sign, body: null, type: null, backward: false, rank: 1 });
    }
  }
  for (const eclipse of eclipseTable.eclipses as EclipseRow[]) {
    const at = Date.parse(eclipse.peak);
    if (at >= from.getTime() && at < to.getTime()) {
      found.push({ kind: eclipse.type === 'solar' ? 'solar-eclipse' : 'lunar-eclipse', at: new Date(at).toISOString(), sign: eclipse.sign, body: null, type: eclipse.kind, backward: false, rank: 0 });
    }
  }
  return found;
}

/** Each UTC date's search, kept for later calls: public-sky events only, and a few dozen days at most. */
const SEARCHED_DAYS = new Map<string, readonly SkyAlertEvent[]>();
const SEARCHED_DAYS_KEPT = 40;

function eventsFrom(day: string): readonly SkyAlertEvent[] {
  const kept = SEARCHED_DAYS.get(day);
  if (kept) return kept;
  const events = searchDay(day);
  SEARCHED_DAYS.set(day, events);
  if (SEARCHED_DAYS.size > SEARCHED_DAYS_KEPT) SEARCHED_DAYS.delete(SEARCHED_DAYS.keys().next().value!);
  return events;
}

/**
 * The major events from `from` to 48 hours later, never one already past at `now`, highest rank first and, within a
 * rank, soonest first. Empty when the search cannot run (a date outside the engine's years): no alert is ever guessed.
 */
export function skyAlertEvents(from: Date, now: Date): SkyAlertEvent[] {
  const start = Math.max(from.getTime(), now.getTime());
  const end = from.getTime() + SKY_ALERT_HOURS * HOUR;
  let events: readonly SkyAlertEvent[];
  try { events = eventsFrom(from.toISOString().slice(0, 10)); } catch { return []; }
  return events
    .filter((event) => { const at = Date.parse(event.at); return at >= start && at < end; })
    .sort((a, b) => a.rank - b.rank || Date.parse(a.at) - Date.parse(b.at));
}

const signName = (slug: string) => SIGNS.find((sign) => sign.slug === slug)?.name ?? slug;
const article = (word: string) => (/^[aeiou]/iu.test(word) ? 'an' : 'a');

/** The event in a few words, as the sky events search titles it. */
export function skyAlertTitle(event: SkyAlertEvent): string {
  const sign = signName(event.sign);
  switch (event.kind) {
    case 'solar-eclipse': return `${event.type!.charAt(0).toUpperCase()}${event.type!.slice(1)} solar eclipse in ${sign}`;
    case 'lunar-eclipse': return `${event.type!.charAt(0).toUpperCase()}${event.type!.slice(1)} lunar eclipse in ${sign}`;
    case 'full-moon': return `Full Moon in ${sign}`;
    case 'new-moon': return `New Moon in ${sign}`;
    case 'station': return `${event.body} turns ${event.type} in ${sign}`;
    case 'ingress': return `${event.body === 'Sun' ? 'The Sun' : event.body} ${event.backward ? 'moves back into' : 'enters'} ${sign}`;
  }
}

/** What happens, as the alert's sentence says it before its time; in the reader's own sign, "your sign". */
function happening(event: SkyAlertEvent, own: boolean): string {
  const sign = own ? 'your sign' : signName(event.sign);
  switch (event.kind) {
    case 'solar-eclipse':
    case 'lunar-eclipse': return `${article(event.type!)} ${event.type} ${event.kind === 'solar-eclipse' ? 'solar' : 'lunar'} eclipse in ${sign} peaks`;
    case 'full-moon': return `the full Moon in ${sign} peaks`;
    case 'new-moon': return `the new Moon in ${sign} arrives`;
    case 'station': return `${event.body} turns ${event.type} in ${sign}`;
    case 'ingress': return `${event.body === 'Sun' ? 'the Sun' : event.body} ${event.backward ? 'moves back into' : 'enters'} ${sign}`;
  }
}

/** A date and time on a clock, built from parts: the date as YYYY-MM-DD, the time, and the day in words. */
function clockParts(at: Date, zone: string) {
  const part = (options: Intl.DateTimeFormatOptions) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).formatToParts(at).map((entry) => [entry.type, entry.value]));
  const date = part({ year: 'numeric', month: '2-digit', day: '2-digit' });
  const words = part({ weekday: 'long', day: 'numeric', month: 'long' });
  const time = part({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { date: `${date.year}-${date.month}-${date.day}`, year: date.year, weekday: words.weekday, day: words.day, month: words.month, time: `${time.hour}:${time.minute}` };
}

const UTC_NAMES = new Set(['UTC', 'Etc/UTC', 'Etc/UCT', 'Etc/GMT', 'Etc/Zulu', 'GMT', 'UCT', 'Zulu', 'Universal', 'Etc/Universal', 'Etc/Greenwich', 'Greenwich']);
/** How a clock is named after a time: Bangkok time, or local time for a zone with no place in its name. */
function clockName(zone: string): string {
  return /^[A-Za-z]+\/[A-Za-z]/u.test(zone) && !zone.startsWith('Etc/') ? `${zoneLabel(zone)} time` : 'local time';
}

const dayAfter = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10);

/**
 * When it happens, on the reader's clock with UTC beside it. A live reading (the reader's today) names today or
 * tomorrow and, under a day away and with `countdown`, the hours to go; any other reading names the day.
 */
function whenSaid(event: SkyAlertEvent, zone: string, now: Date, live: boolean, countdown = true): string {
  // Shown to the nearest minute, as every tool shows a sky event (./minute.ts).
  const at = roundToMinute(event.at);
  const utc = clockParts(at, 'UTC');
  const local = UTC_NAMES.has(zone) ? utc : clockParts(at, zone);
  const today = clockParts(now, UTC_NAMES.has(zone) ? 'UTC' : zone);
  const named = `on ${local.weekday} ${local.day} ${local.month}${local.year === today.year ? '' : ` ${local.year}`}`;
  const day = live && local.date === today.date ? 'today' : live && local.date === dayAfter(today.date) ? 'tomorrow' : named;
  const time = UTC_NAMES.has(zone)
    ? `${local.time} UTC`
    : `${local.time} ${clockName(zone)} (${utc.time} UTC${utc.date === local.date ? '' : ` on ${utc.day} ${utc.month}`})`;
  const hours = (at.getTime() - now.getTime()) / HOUR;
  const soon = !countdown || !live || hours >= 24 ? '' : hours < 1 ? 'in under an hour, ' : hours < 1.5 ? 'in about an hour, ' : `in about ${Math.round(hours)} hours, `;
  return `${soon}${day} at ${time}`;
}

export interface SkyAlertOptions {
  /** The reading's own moment: the call's moment for a reading of today, else the start of the reading's day on its clock. */
  from: Date;
  /** The moment of the call: an alert is never about an event already past. */
  now: Date;
  /** The reader's clock, an IANA name as tzdb spells it. */
  zone: string;
  /** Whether the reading is for today on that clock, so the sentence may say today, tomorrow and the hours to go. */
  live: boolean;
  /** A Sun-sign reading's own sign (a day's horoscope): an event in it is said to be in "your sign". */
  sign?: string;
}

/** The alert for a reading: its one major event in the 48 hours after `from`, in a sentence, or null when there is none. */
export function skyAlert(options: SkyAlertOptions): SkyAlert | null {
  const [event] = skyAlertEvents(options.from, options.now);
  if (!event) return null;
  const own = options.sign === event.sign;
  // The season keeps its name, so a Sun entering the reader's own sign still says which sign it is.
  const tail = event.kind === 'ingress' && event.body === 'Sun' && !event.backward ? `, and ${signName(event.sign)} season begins` : '';
  const moon = event.kind === 'full-moon' ? 'full Moon' : event.kind === 'new-moon' ? 'new Moon' : null;
  return {
    ...event,
    title: skyAlertTitle(event),
    sentence: `Coming up in the sky: ${happening(event, own)} ${whenSaid(event, options.zone, options.now, options.live)}${tail}.`,
    timing: moon ? `The ${moon} in ${own ? 'your sign' : `${signName(event.sign)} this reading mentions`} ${event.kind === 'full-moon' ? 'peaks' : 'arrives'} ${whenSaid(event, options.zone, options.now, options.live)}.` : null,
  };
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/**
 * Whether any of these texts already names the alert's event, so an answer never says it twice: the same eclipse,
 * the same new or full Moon, a station of the same planet, or the same planet entering the same sign.
 */
export function namesEvent(texts: readonly string[], event: SkyAlertEvent): boolean {
  const sign = escape(signName(event.sign));
  const body = event.body ? escape(event.body) : '';
  const sentence = '[^.]*';
  const pattern = event.kind === 'solar-eclipse' || event.kind === 'lunar-eclipse'
    ? /\beclipse/iu
    : event.kind === 'full-moon' || event.kind === 'new-moon'
      ? new RegExp(`\\b${event.kind === 'full-moon' ? 'full' : 'new'} moon\\b${sentence}\\b${sign}\\b|\\b${sign}\\b${sentence}\\b${event.kind === 'full-moon' ? 'full' : 'new'} moon\\b`, 'iu')
      : event.kind === 'station'
        // The planet and its turn in one sentence, or in the next one when that sentence opens on "It".
        ? new RegExp(`\\b${body}\\b${sentence}(?:\\.\\s+Its?\\b${sentence})?\\b(?:turns|turned|turning|stations?|stationing|goes|went) (?:retrograde|direct)\\b`, 'iu')
        : new RegExp(`\\b${body}\\b${sentence}\\b(?:enters|entered|entering|moves (?:back )?into|moved (?:back )?into|arrives in)\\b${sentence}\\b${sign}\\b`, 'iu');
  return texts.some((text) => pattern.test(text));
}

const ANY_SIGN = new RegExp(`\\b(?:${SIGNS.map((sign) => sign.name).join('|')})\\b`, 'iu');

/**
 * Whether any of these texts mentions a new or full Moon of the alert's own kind, in a sentence that names its sign or
 * no sign at all ("The new moon puts ..."): one that names only another sign is about another Moon.
 */
export function mentionsMoon(texts: readonly string[], event: SkyAlertEvent): boolean {
  if (event.kind !== 'full-moon' && event.kind !== 'new-moon') return false;
  const phase = event.kind === 'full-moon' ? /\bfull moon\b/iu : /\bnew moon\b/iu;
  const own = new RegExp(`\\b${escape(signName(event.sign))}\\b`, 'iu');
  return texts.some((text) => text.split(/[.!?]/u).some((sentence) => phase.test(sentence) && (own.test(sentence) || !ANY_SIGN.test(sentence))));
}

/**
 * The line an answer carries for its alert, given what the answer already says: a new or full Moon it already mentions
 * ("The new moon puts ...") gets that Moon's time alone; any other event it already names gets nothing; anything else
 * gets the whole alert.
 */
export function alertLine(alert: SkyAlert | null, texts: readonly string[]): string | null {
  if (!alert) return null;
  if (alert.timing && mentionsMoon(texts, alert)) return alert.timing;
  return namesEvent(texts, alert) ? null : alert.sentence;
}

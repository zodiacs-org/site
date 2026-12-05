/**
 * Five days of saved-chart contacts for /today/, and the calendar file for
 * one of them. /today/ loads this with the saved-chart comparison only, never
 * on a first visit or a Sun-sign reading. It compares the public positions
 * sampled at build time with the saved chart in the browser.
 */
import { ASPECTS } from '../engine/aspects';
import { rankTodayContacts, type TodayContact, type TodayNatalPoint, type TodaySkyBody } from './contacts';
import { contactReceipt, TRANSIT_ORB, transitLine } from '../transits';

export interface SkyWeatherDayInput {
  /** The UTC calendar date of a noon-UTC snapshot, YYYY-MM-DD. */
  date: string;
  bodies: TodaySkyBody[];
}

export type SkyWeatherLevel = 'quiet' | 'active' | 'peak';

export interface SkyWeatherDay {
  date: string;
  /** The first day of the window: the edition's own date. */
  isEditionDay: boolean;
  weekday: string;
  weekdayLong: string;
  dayOfMonth: number;
  shortDate: string;
  longDate: string;
  level: SkyWeatherLevel;
  label: string;
  /** The orb, in degrees, a contact had to fall within. */
  orbLimit: number;
  /** The day's exact contact on a peak, otherwise its closest planet's, else the Moon's. */
  lead: TodayContact | null;
  headline: string;
  receipt: string;
}

export interface PersonalSkyWeather {
  days: SkyWeatherDay[];
  /** The window's strongest peak, or null when no day peaks. */
  peakDay: SkyWeatherDay | null;
}

export interface SkyWeatherSamples {
  /** UTC midnight samples keyed by date and planet, including the end of the last day. */
  midnights: Record<string, Record<string, number>>;
  /** Interior extrema keyed by UTC date and planet, with the instant in epoch milliseconds. */
  stations: Record<string, Record<string, { at: number; lon: number }>>;
}

export interface SkyWeatherOptions extends Partial<SkyWeatherSamples> {
  /** The orb, in degrees, a contact must fall within (the reading's TRANSIT_ORB). */
  maxOrb?: number;
  /** Whether the birth time settles the chart's Moon and angles. */
  timeKnown?: boolean;
}

// A whole chart has fifteen or more contacts within 3° on most days, so a day
// is active whenever any contact is in orb (as the reading counts them), and a
// peak only when a planet becomes exact that UTC day on the chart's Sun or,
// with a known birth time, its Moon or an angle. The Moon never makes a peak.
// A slower planet's exact contact is rarer and leads both the day and the window.
const SLOWEST_FIRST = ['Pluto', 'Neptune', 'Uranus', 'Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury'];
const DAY_MS = 86_400_000;
const LABEL: Record<SkyWeatherLevel, string> = { quiet: 'Quiet', active: 'Active', peak: 'Peak' };
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const TODAY_URL = 'https://zodiacs.org/today/';

// Explicit UTC: the labels belong to the snapshot's calendar date, whatever
// the reader's zone or its daylight saving.
const formatter = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
const WEEKDAY = formatter({ weekday: 'short' });
const WEEKDAY_LONG = formatter({ weekday: 'long' });
const SHORT_DATE = formatter({ month: 'short', day: 'numeric' });
const LONG_DATE = formatter({ weekday: 'long', month: 'long', day: 'numeric' });

/** Noon UTC on a real calendar date, or null ("2027-02-29" is not one). */
function utcNoon(date: unknown): Date | null {
  if (typeof date !== 'string' || !ISO_DATE.test(date)) return null;
  const noon = new Date(`${date}T12:00:00.000Z`);
  return Number.isNaN(noon.getTime()) || noon.toISOString().slice(0, 10) !== date ? null : noon;
}

/** The opening clause of transitLine: "Saturn pushes against your drive". */
function contactPhrase(contact: TodayContact): string {
  return transitLine(contact.transiting, contact.type, contact.natal).split(':')[0].replace(/\.$/u, '');
}

/** Signed travel along the short arc, including through 0° Aries. */
function arc(from: number, to: number): number {
  const delta = (to - from) % 360;
  return delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta;
}

/** The near branch of the aspect (e.g. either square), measured from noon. */
function distanceToAspect(contact: TodayContact): number {
  const angle = ASPECTS.find(aspect => aspect.type === contact.type)!.angle;
  const side = arc(contact.natalLon, contact.transitingLon) < 0 ? -1 : 1;
  return arc(contact.transitingLon, contact.natalLon + side * angle);
}

const slowness = (contact: TodayContact) => {
  const rank = SLOWEST_FIRST.indexOf(contact.transiting);
  return rank < 0 ? SLOWEST_FIRST.length : rank;
};

/**
 * Reads a window of noon-UTC snapshots, the edition's date first, against a
 * saved chart's points. Malformed and repeated dates, and dates before the
 * edition's, are left out; the rest are read in calendar order.
 */
export function buildPersonalSkyWeather(
  natal: TodayNatalPoint[],
  daysInput: readonly SkyWeatherDayInput[],
  { maxOrb = TRANSIT_ORB, timeKnown = true, midnights, stations }: SkyWeatherOptions = {},
): PersonalSkyWeather {
  const pillars = new Set(timeKnown ? ['Sun', 'Moon', 'Ascendant', 'Midheaven'] : ['Sun']);
  const valid = daysInput.filter((input) => utcNoon(input?.date) !== null && Array.isArray(input.bodies));
  const editionDate = valid[0]?.date ?? '';
  const byDate = new Map<string, SkyWeatherDayInput>();
  for (const input of valid) {
    if (input.date >= editionDate && !byDate.has(input.date)) byDate.set(input.date, input);
  }

  const inputs = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const days = inputs.map((input): SkyWeatherDay => {
    const noon = utcNoon(input.date)!;
    const ranked = rankTodayContacts(natal, input.bodies, maxOrb);
    const adjacentDate = (offset: number) => new Date(noon.getTime() + offset * DAY_MS).toISOString().slice(0, 10);
    const previous = byDate.get(adjacentDate(-1));
    const tomorrow = adjacentDate(1);
    const next = byDate.get(tomorrow);
    const exact = ranked.filter(contact => {
      if (contact.transiting === 'Moon' || !pillars.has(contact.natal)) return false;
      const target = distanceToAspect(contact);
      // Older noon-only inputs interpolate halfway to adjacent noons.
      const body = contact.transiting;
      const before = midnights ? midnights[input.date]?.[body] : previous?.bodies.find(b => b?.body === body)?.lon;
      const after = midnights ? midnights[tomorrow]?.[body] : next?.bodies.find(b => b?.body === body)?.lon;
      const limit = midnights ? 1 : 0.5;
      const fromNoon = (lon: number | undefined) => typeof lon === 'number' ? arc(contact.transitingLon, lon) : NaN;
      const offsets = [fromNoon(before) * limit, 0, fromNoon(after) * limit];
      const station = stations?.[input.date]?.[body];
      if (station) offsets.splice(station.at < noon.getTime() ? 1 : 2, 0, fromNoon(station.lon));

      // Each leg is monotonic. Include its start so a touch at the station
      // counts, while a first touch at the closing midnight belongs to tomorrow.
      for (let i = 1; i < offsets.length; i++) {
        const start = offsets[i - 1];
        const end = offsets[i];
        if (start === target || (start < target && target < end) || (end < target && target < start)) return true;
      }
      return false;
    }).sort((a, b) => slowness(a) - slowness(b));
    const level: SkyWeatherLevel = exact.length ? 'peak' : ranked.length ? 'active' : 'quiet';
    const lead = exact[0] ?? ranked.find((contact) => contact.transiting !== 'Moon') ?? ranked[0] ?? null;
    return {
      date: input.date,
      isEditionDay: input.date === editionDate,
      weekday: WEEKDAY.format(noon),
      weekdayLong: WEEKDAY_LONG.format(noon),
      dayOfMonth: noon.getUTCDate(),
      shortDate: SHORT_DATE.format(noon),
      longDate: LONG_DATE.format(noon),
      level,
      label: LABEL[level],
      orbLimit: maxOrb,
      lead,
      headline: lead ? contactPhrase(lead) : 'A quiet day for your chart',
      receipt: lead ? contactReceipt(lead) : `No major contact within ${maxOrb}° of exact`,
    };
  });

  let peakDay: SkyWeatherDay | null = null;
  for (const day of days) {
    // Strictly slower, so a tie keeps the earlier day.
    if (day.level === 'peak' && (!peakDay || slowness(day.lead!) < slowness(peakDay.lead!))) peakDay = day;
  }
  return { days, peakDay };
}

/** RFC 5545 TEXT: backslash, semicolon and comma escaped, any line break written as \n. */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/gu, '\\\\')
    .replace(/;/gu, '\\;')
    .replace(/,/gu, '\\,')
    .replace(/\r\n|\r|\n/gu, '\\n');
}

const utf8Length = (codePoint: number) => (codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4);

/**
 * RFC 5545 3.1: a content line longer than 75 octets continues on the next
 * line after CRLF and one space, never inside a UTF-8 sequence.
 */
export function foldIcsLine(line: string): string {
  let folded = '';
  let octets = 0;
  for (const char of line) {
    const size = utf8Length(char.codePointAt(0)!);
    if (octets + size > 75) {
      folded += '\r\n ';
      octets = 1;
    }
    folded += char;
    octets += size;
  }
  return folded;
}

/** The download's name: the sky's date, nothing else. */
export function skyWeatherIcsFilename(day: Pick<SkyWeatherDay, 'date'>): string {
  return `zodiacs-sky-${day.date}.ics`;
}

/**
 * An all-day calendar event for one day of the window, with a 9:00 reminder.
 * Privacy: it is built only from the sky's date, the day's level and the
 * names in its lead contact. No birth date, time or place, no chart name, no
 * longitude or orb, and nothing that identifies the reader goes into the file.
 */
export function buildSkyWeatherIcs(
  day: Pick<SkyWeatherDay, 'date' | 'level' | 'lead' | 'headline' | 'orbLimit'>,
  now: Date = new Date(),
): string {
  const noon = utcNoon(day.date);
  if (!noon) throw new Error(`Not a calendar date: ${day.date}`);
  const start = day.date.replaceAll('-', '');
  const end = new Date(noon.getTime() + 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
  const stamp = now.toISOString().replace(/\.\d{3}Z$/u, 'Z').replace(/[-:]/gu, '');
  const lead = day.lead;
  const summary = lead ? `${day.level === 'peak' ? 'Sky peak' : 'Sky note'}: ${day.headline}` : 'Quiet sky day';
  const fact = lead
    ? `${lead.transiting} ${lead.type} natal ${lead.natal}, within ${day.orbLimit}° at noon UTC.`
    : `No major contact within ${day.orbLimit}° of your chart at noon UTC.`;
  const description = `${fact} This file holds no birth details. Your daily brief: ${TODAY_URL}`;
  const slug = lead ? `${lead.transiting}-${lead.type}-${lead.natal}`.toLowerCase().replace(/[^a-z0-9-]+/gu, '') : 'quiet';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zodiacs//Five-day sky//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:sky-${start}-${slug}@zodiacs.org`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${TODAY_URL}`,
    // A sky note never makes the reader look busy.
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].map(foldIcsLine).join('\r\n').concat('\r\n');
}

/** RFC 5545 serialization for exact transit contacts. Engine-free. */
import type { TransitContact } from './engine/transit-scan';

const CRLF = '\r\n';
const MAX_CONTENT_LINE_OCTETS = 75;
const encoder = new TextEncoder();

export interface TransitCalendarOptions {
  /** Receipt time used for VEVENT DTSTAMP values. */
  generatedAt: Date | string;
  calendarName?: string;
  /**
   * 'whole-degree' when ASC and MC were taken to the whole degree, as in the
   * subscribed feed: contacts to them are then not called exact and are
   * given to the minute. Contacts to planets are unchanged.
   */
  natalAngles?: 'exact' | 'whole-degree';
  /**
   * When true, the chart has no birth time (cast for local noon), so events
   * omit "(exact)" and carry a noon-reference qualification.
   */
  untimed?: boolean;
  /**
   * When true, the chart used a device time-zone offset that disagrees with our
   * historical table near the birth date; events omit "(exact)" and carry a note.
   */
  hostZoneDiffers?: boolean;
  /** Optional plain-text caveats appended to each event description. */
  notes?: readonly string[];
}

const HOST_ZONE_DIFFERS_NOTE = 'Calculated using a device whose time-zone data differed from our historical table near the birth date; its offset was used, and contact times depend on it.';

/** Escape an RFC 5545 TEXT value. */
export function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Fold one logical content line without splitting a UTF-8 code point. */
export function foldIcalLine(line: string): string {
  if (/\r|\n/.test(line)) throw new Error('iCalendar logical lines cannot contain raw newlines.');
  if (encoder.encode(line).byteLength <= MAX_CONTENT_LINE_OCTETS) return line;

  const physical: string[] = [];
  let current = '';
  for (const character of line) {
    if (encoder.encode(current + character).byteLength > MAX_CONTENT_LINE_OCTETS) {
      if (!current) throw new Error('Unable to fold iCalendar content line.');
      physical.push(current);
      current = ` ${character}`;
    } else {
      current += character;
    }
  }
  physical.push(current);
  return physical.join(CRLF);
}

export function formatIcalUtc(value: Date | string): string {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new RangeError(`Invalid UTC date-time: ${String(value)}`);
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** FNV-1a over the UTF-8 bytes, 32 bits, from the given offset basis. */
function fnv1a32(bytes: Uint8Array, basis: number): number {
  let hash = basis >>> 0;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash;
}

/**
 * A contact's UID: a hash of what its event already shows, its start as
 * DTSTART gives it (to the second) and its title, so the UID carries nothing
 * the event does not, and the same contact keeps its UID from one file or
 * refresh to the next. The UID once held the exact instant to the
 * millisecond, finer than DTSTART: in a file made from the exact chart, a
 * contact to the ascendant or midheaven then gave that angle to a millionth
 * of a degree.
 */
export function transitContactUid(contact: TransitContact): string {
  const hash = icalHash([
    formatIcalUtc(contact.exactUtc),
    contact.transitBody,
    contact.aspect,
    contact.natalPoint,
  ]);
  return `transit-${hash}@zodiacs.org`;
}

function contactDescription(
  contact: TransitContact,
  wholeDegreeAngle: boolean,
  untimed: boolean,
  hostZoneDiffers: boolean,
  notes: readonly string[],
): string {
  const iso = new Date(contact.exactUtc).toISOString();
  const utcMinute = `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
  const hasCaveats = untimed || hostZoneDiffers || notes.length > 0;
  const parts: string[] = [
    wholeDegreeAngle
      ? `Tropical transit contact. Natal angle to the whole degree. Time: ${utcMinute}.`
      : hasCaveats
        ? `Tropical transit contact. Time: ${utcMinute}.`
        : `Exact tropical transit contact. Time: ${utcMinute}.`,
  ];
  // Multi-hit groups get their window-scoped pass number. The cause is
  // deliberately not asserted: dual-target aspects can produce a second
  // pass for a fast body with no retrograde loop involved.
  if (contact.passCount > 1) parts.push(`Pass ${contact.pass} of ${contact.passCount}.`);
  if (untimed && !notes.some((note) => /birth time/iu.test(note))) {
    parts.push('No birth time was given; this chart uses local noon as a reference, so contact timing can shift.');
  }
  if (hostZoneDiffers) parts.push(HOST_ZONE_DIFFERS_NOTE);
  for (const note of notes) parts.push(note);
  return parts.join(' ');
}

function eventLines(
  contact: TransitContact,
  dtstamp: string,
  wholeDegreeAngle: boolean,
  untimed: boolean,
  hostZoneDiffers: boolean,
  notes: readonly string[],
): string[] {
  // Calling formatIcalUtc first keeps invalid input from reaching description.
  const dtstart = formatIcalUtc(contact.exactUtc);
  const summary = `Transiting ${contact.transitBody} ${contact.aspect} natal ${contact.natalPoint}`;
  const exact = !wholeDegreeAngle && !untimed && !hostZoneDiffers && notes.length === 0;
  return [
    'BEGIN:VEVENT',
    `UID:${transitContactUid(contact)}`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${dtstart}`,
    'DURATION:PT1M',
    'TRANSP:TRANSPARENT',
    `SUMMARY:${escapeIcalText(exact ? `${summary} (exact)` : summary)}`,
    `DESCRIPTION:${escapeIcalText(contactDescription(contact, wholeDegreeAngle, untimed, hostZoneDiffers, notes))}`,
    'END:VEVENT',
  ];
}

/** Truncate an instant to its UTC minute, for a contact that is not exact. */
function truncateToMinute(value: string): string {
  formatIcalUtc(value);
  const time = new Date(value).getTime();
  return new Date(time - (((time % 60_000) + 60_000) % 60_000)).toISOString();
}

/**
 * Serialize one transit calendar. Input order does not affect event order or
 * UIDs; separate retrograde passes remain separate because their instants do.
 * Two contacts that would show the same start and title are one event.
 */
export function serializeTransitContacts(
  contacts: readonly TransitContact[],
  options: TransitCalendarOptions,
): string {
  if (contacts.length === 0) throw new RangeError('A transit calendar requires at least one contact.');
  const dtstamp = formatIcalUtc(options.generatedAt);
  const untimed = options.untimed === true;
  const hostZoneDiffers = options.hostZoneDiffers === true;
  const notes = (options.notes ?? []).map((note) => note.trim()).filter(Boolean);
  const seen = new Set<string>();
  const prepared = contacts.map((contact) => {
    const wholeDegreeAngle = options.natalAngles === 'whole-degree'
      && (contact.natalPoint === 'ASC' || contact.natalPoint === 'MC');
    const shown = wholeDegreeAngle ? { ...contact, exactUtc: truncateToMinute(contact.exactUtc) } : contact;
    return { contact: shown, wholeDegreeAngle, dtstart: formatIcalUtc(shown.exactUtc), uid: transitContactUid(shown) };
  }).sort((a, b) =>
    a.dtstart.localeCompare(b.dtstart)
    || a.contact.transitBody.localeCompare(b.contact.transitBody)
    || a.contact.natalPoint.localeCompare(b.contact.natalPoint)
    || a.contact.aspect.localeCompare(b.contact.aspect)
    || a.contact.exactUtc.localeCompare(b.contact.exactUtc)
    || a.contact.pass - b.contact.pass)
    .filter(({ uid }) => {
      if (seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zodiacs.org//Transit Contacts 1.0//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcalText(options.calendarName ?? 'Zodiacs.org transit contacts')}`,
    ...prepared.flatMap(({ contact, wholeDegreeAngle }) => eventLines(contact, dtstamp, wholeDegreeAngle, untimed, hostZoneDiffers, notes)),
    'END:VCALENDAR',
  ];

  return lines.map(foldIcalLine).join(CRLF) + CRLF;
}

/**
 * A public sky event for a calendar: a lunation, an eclipse peak, or a
 * retrograde window. Everything here is the same for every reader; no
 * personal data can enter by construction.
 */
export interface SkyCalendarEvent {
  /** Stable identifier fragment, e.g. `full-moon-2027-01-22`. */
  id: string;
  start: Date | string;
  /** Omit for an instant (one minute); provide for a window such as a retrograde. */
  end?: Date | string;
  summary: string;
  description: string;
  /** Canonical page for the event. */
  url?: string;
}

function skyEventLines(event: SkyCalendarEvent, dtstamp: string): string[] {
  const dtstart = formatIcalUtc(event.start);
  return [
    'BEGIN:VEVENT',
    `UID:sky-${slug(event.id)}@zodiacs.org`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${dtstart}`,
    event.end ? `DTEND:${formatIcalUtc(event.end)}` : 'DURATION:PT1M',
    'TRANSP:TRANSPARENT',
    `SUMMARY:${escapeIcalText(event.summary)}`,
    `DESCRIPTION:${escapeIcalText(event.description)}`,
    ...(event.url ? [`URL:${event.url}`] : []),
    'END:VEVENT',
  ];
}

/** Serialize a public sky-event calendar. Input order does not affect output order or UIDs. */
export function serializeSkyEvents(
  events: readonly SkyCalendarEvent[],
  options: TransitCalendarOptions,
): string {
  if (events.length === 0) throw new RangeError('A sky calendar requires at least one event.');
  const dtstamp = formatIcalUtc(options.generatedAt);
  const prepared = events
    .map((event) => ({ event, dtstart: formatIcalUtc(event.start) }))
    .sort((a, b) => a.dtstart.localeCompare(b.dtstart) || a.event.id.localeCompare(b.event.id));

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zodiacs.org//Sky Events 1.0//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcalText(options.calendarName ?? 'Zodiacs.org sky events')}`,
    ...prepared.flatMap(({ event }) => skyEventLines(event, dtstamp)),
    'END:VCALENDAR',
  ];

  return lines.map(foldIcalLine).join(CRLF) + CRLF;
}

/**
 * A display alarm (RFC 5545 §3.6.6). `trigger` is a dur-value relative to
 * the event's start, e.g. `-P1D` or `-PT15H`; for an all-day event that is
 * counted from the local midnight that begins its date.
 */
export interface IcalAlarm {
  trigger: string;
  description: string;
}

const DURATION = /^[+-]?P(?:\d+W|(?=\d|T\d)(?:\d+D)?(?:T(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+S)?)?)$/;

/** The VALARM component lines for one display alarm. */
export function alarmLines(alarm: IcalAlarm): string[] {
  if (!DURATION.test(alarm.trigger)) throw new RangeError(`Invalid alarm trigger: ${alarm.trigger}`);
  if (!alarm.description.trim()) throw new RangeError('A display alarm needs a description.');
  return [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `TRIGGER:${alarm.trigger}`,
    `DESCRIPTION:${escapeIcalText(alarm.description)}`,
    'END:VALARM',
  ];
}

/**
 * Two FNV-1a hashes over the parts joined with '|', as 16 hex digits: the
 * same parts always give the same digits, and they say nothing the parts do
 * not.
 */
export function icalHash(parts: readonly string[]): string {
  const shown = encoder.encode(parts.join('|'));
  return [0x811c9dc5, 0x050c5d1f]
    .map((basis) => fnv1a32(shown, basis).toString(16).padStart(8, '0'))
    .join('');
}

/**
 * A stable UID from the fields an event shows: two FNV-1a hashes over the
 * joined parts, so the same event keeps its UID from one file to the next
 * and a calendar that imports the file again updates it instead of adding
 * a copy.
 */
export function stableIcalUid(prefix: string, parts: readonly string[]): string {
  return `${slug(prefix)}-${icalHash(parts)}@zodiacs.org`;
}

/**
 * A personal calendar event: a timed instant (one minute long), or an
 * all-day event on a local calendar date, with optional display alarms.
 */
export type PersonalCalendarEvent = {
  uid: string;
  summary: string;
  description: string;
  url?: string;
  alarms?: readonly IcalAlarm[];
} & ({ start: Date | string; date?: never } | { date: string; start?: never });

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function icalDate(date: string): { value: string; next: string } {
  const match = CALENDAR_DATE.exec(date);
  const time = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
  if (!match || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Invalid calendar date: ${date}`);
  }
  const next = new Date(time + 86_400_000).toISOString().slice(0, 10);
  return { value: date.replace(/-/g, ''), next: next.replace(/-/g, '') };
}

function personalEventLines(event: PersonalCalendarEvent, dtstamp: string): string[] {
  if (!/^[A-Za-z0-9._-]+@zodiacs\.org$/.test(event.uid)) throw new RangeError(`Invalid event UID: ${event.uid}`);
  const when = event.date !== undefined
    ? (() => { const day = icalDate(event.date); return [`DTSTART;VALUE=DATE:${day.value}`, `DTEND;VALUE=DATE:${day.next}`]; })()
    : [`DTSTART:${formatIcalUtc(event.start)}`, 'DURATION:PT1M'];
  return [
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${dtstamp}`,
    ...when,
    'TRANSP:TRANSPARENT',
    `SUMMARY:${escapeIcalText(event.summary)}`,
    `DESCRIPTION:${escapeIcalText(event.description)}`,
    ...(event.url ? [`URL:${event.url}`] : []),
    ...(event.alarms ?? []).flatMap(alarmLines),
    'END:VEVENT',
  ];
}

function personalSortKey(event: PersonalCalendarEvent): string {
  return event.date !== undefined ? `${event.date.replace(/-/g, '')}T000000` : formatIcalUtc(event.start);
}

/**
 * Serialize a personal calendar. Input order does not affect output order;
 * two events with the same UID are one event.
 */
export function serializePersonalEvents(
  events: readonly PersonalCalendarEvent[],
  options: Pick<TransitCalendarOptions, 'generatedAt' | 'calendarName'> & {
    /** RFC 5546 scheduling method; pass null for a static snapshot without ORGANIZER. */
    method?: 'PUBLISH' | null;
    prodId?: string;
  },
): string {
  if (events.length === 0) throw new RangeError('A personal calendar requires at least one event.');
  const dtstamp = formatIcalUtc(options.generatedAt);
  const seen = new Set<string>();
  const prepared = events
    .map((event) => ({ event, key: personalSortKey(event) }))
    .sort((a, b) => a.key.localeCompare(b.key) || a.event.uid.localeCompare(b.event.uid))
    .filter(({ event }) => {
      if (seen.has(event.uid)) return false;
      seen.add(event.uid);
      return true;
    });

  const method = options.method === undefined ? 'PUBLISH' : options.method;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${options.prodId ?? '-//Zodiacs.org//Personal Sky 1.0//EN'}`,
    'CALSCALE:GREGORIAN',
    ...(method ? [`METHOD:${method}`] : []),
    `X-WR-CALNAME:${escapeIcalText(options.calendarName ?? 'Zodiacs.org personal sky')}`,
    ...prepared.flatMap(({ event }) => personalEventLines(event, dtstamp)),
    'END:VCALENDAR',
  ];

  return lines.map(foldIcalLine).join(CRLF) + CRLF;
}

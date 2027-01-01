/**
 * Your Day in everyday words. The reading itself (day.ts) keeps its contract
 * for the hosted tools; this only says a contact the way a person would, and
 * leaves the aspect, the orb and the reading confidence to a quiet details
 * row beside it.
 */
import type { DayContact, PersonalDayReading } from './day';

/** What a moving planet brings to the day. */
const MOVER: Record<string, string> = {
  Sun: 'The day’s spotlight',
  Moon: 'The day’s mood',
  Mercury: 'The day’s talk',
  Venus: 'The day’s warmth',
  Mars: 'The day’s energy',
  Jupiter: 'A sense of room to grow',
  Saturn: 'A sense of duty',
  Uranus: 'Sudden change',
  Neptune: 'A dreamy haze',
  Pluto: 'Deep pressure',
};

/** The part of you a contact touches. */
const POINT: Record<string, string> = {
  Sun: 'your core self',
  Moon: 'your feelings',
  Mercury: 'how you think and talk',
  Venus: 'what you love',
  Mars: 'your drive',
  Jupiter: 'your optimism',
  Saturn: 'your sense of duty',
  Uranus: 'your need for freedom',
  Neptune: 'your imagination',
  Pluto: 'your deepest wants',
  ASC: 'how you come across',
  MC: 'your work and public path',
};

/** How the two meet, as a verb phrase. */
const MEETS: Record<string, string> = {
  conjunction: 'meets',
  sextile: 'opens a door for',
  trine: 'works easily with',
  square: 'pushes against',
  opposition: 'pulls against',
};

/** "The day’s energy pushes against your feelings". */
export function plainContact(contact: Pick<DayContact, 'planet' | 'aspect' | 'point'>): string {
  const mover = MOVER[contact.planet] ?? contact.planet;
  const point = POINT[contact.point] ?? `your ${contact.point}`;
  return `${mover} ${MEETS[contact.aspect] ?? 'touches'} ${point}`;
}

/** When a contact is strongest, in everyday words; the aspect terms stay in the details beside it. */
export function contactTiming(contact: Pick<DayContact, 'exactLocal' | 'applying'>): string {
  if (contact.exactLocal) return `Peaks around ${contact.exactLocal}`;
  return contact.applying ? 'Building up' : 'Easing off';
}

/**
 * The day's headline in plain words and the quiet line under it naming the
 * contact it rests on. The reading confidence is never beside the headline:
 * it sits on each card, beside the orb it comes from.
 */
export function dayHeadline(
  reading: Pick<PersonalDayReading, 'theme' | 'contacts'>,
  isToday: boolean,
): { headline: string; subline: string | null } {
  const top = reading.contacts.find(({ group }) => group === 'today') ?? reading.contacts[0];
  if (!top) return { headline: reading.theme.replace(/\s*\(Reading confidence \d+%\)/u, ''), subline: null };
  const when = top.group === 'background' ? 'in the background' : isToday ? 'today' : 'that day';
  return {
    headline: `${plainContact(top)} ${when}.`,
    subline: `${top.title} · ${contactTiming(top).toLowerCase()}`,
  };
}

/** A contact's reading line without the confidence label day.ts ends it with. */
export function contactLine(contact: Pick<DayContact, 'line' | 'confidenceLabel'>): string {
  const tail = ` ${contact.confidenceLabel}.`;
  return contact.line.endsWith(tail) ? contact.line.slice(0, -tail.length).trim() : contact.line;
}

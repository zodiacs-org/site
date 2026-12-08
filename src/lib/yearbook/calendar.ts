/**
 * The almanac's calendar file: one RFC 5545 file built in the browser from the
 * months the almanac opens (January in the preview, the whole year once
 * unlocked) and handed to the browser as a download. There is no subscription
 * URL, because a URL would have to carry the birth details.
 *
 * What the file holds, for each open month: an all-day note on the 1st with
 * the month's pace and takeaway, with no reminder; each focus day and reset
 * day, all-day on the reader's own date, with a reminder the day before; and
 * the month's turning points exactly as Your 2027 sky's calendar writes them
 * (src/lib/year-sky/calendar.ts), each with its reminder the day before, so
 * importing both files updates events rather than doubling them. The page's
 * note says the same (ALMANAC_WORDS.calendarNote). No name, birth date, birth
 * time, birthplace or coordinates enter it;
 * each UID is a hash of what its event shows; the file name is the same for
 * everyone.
 */
import { serializePersonalEvents, stableIcalUid, type PersonalCalendarEvent } from '../ical';
import { ALL_DAY_ALARM } from '../personal-calendar/events';
import { yearCalendarEvents } from '../year-sky/calendar';
import { ALMANAC_CALENDAR_FILENAME, ALMANAC_PREVIEW_CALENDAR_FILENAME } from './edition';
import { ALMANAC_WORDS as W } from './copy';
import type { AlmanacEdition } from './compose';

export interface AlmanacCalendarOptions {
  generatedAt: Date | string;
  /** Absolute link back to the page. */
  pageUrl: string;
}

const paragraphs = (...parts: (string | false | null | undefined)[]) => parts.filter((part): part is string => Boolean(part)).join('\n\n');

/** The file name: the same for everyone, January's own in the preview. */
export function almanacCalendarFilename(edition: Pick<AlmanacEdition, 'unlocked'>): string {
  return edition.unlocked ? ALMANAC_CALENDAR_FILENAME : ALMANAC_PREVIEW_CALENDAR_FILENAME;
}

export function almanacCalendarEvents(edition: AlmanacEdition, options: AlmanacCalendarOptions): PersonalCalendarEvent[] {
  const confidence = `Reading confidence ${edition.confidence}%`;
  const more = W.calendarMore(options.pageUrl);
  const events: PersonalCalendarEvent[] = [];
  for (const month of edition.months) {
    const spread = month.spread;
    if (!month.open || !spread) continue;
    const summary = W.monthEvent(month.name, spread.score.toFixed(1));
    events.push({
      uid: stableIcalUid('almanac-month', [month.key, summary]),
      date: `${month.key}-01`,
      summary,
      description: paragraphs(spread.takeaway, `${W.reflectionTitle}: ${spread.reflection}`, `${confidence}. ${W.calendarForecast}`, more),
      url: options.pageUrl,
    });
    if (typeof spread.days !== 'object') continue;
    for (const [days, title] of [[spread.days.focus, W.focusEvent], [spread.days.reset, W.resetEvent]] as const) {
      for (const day of days) {
        events.push({
          uid: stableIcalUid(title === W.focusEvent ? 'almanac-focus' : 'almanac-reset', [day.date, day.reason]),
          date: day.date,
          summary: title,
          description: paragraphs(day.verdict ? `${day.verdict}.` : null, day.reason, `${confidence}. ${W.calendarForecast}`, more),
          url: options.pageUrl,
          alarms: [{ trigger: ALL_DAY_ALARM, description: title }],
        });
      }
    }
  }
  events.push(...yearCalendarEvents(edition.calendar, { locale: 'en', timeZone: edition.zone, generatedAt: options.generatedAt, pageUrl: options.pageUrl }));
  return events;
}

/** The whole file, or null when there is nothing to put in it. */
export function almanacCalendar(edition: AlmanacEdition, options: AlmanacCalendarOptions): string | null {
  const events = almanacCalendarEvents(edition, options);
  if (!events.length) return null;
  return serializePersonalEvents(events, {
    generatedAt: options.generatedAt,
    calendarName: W.calendarName,
    prodId: '-//Zodiacs.org//2027 Almanac 1.0//EN',
  });
}

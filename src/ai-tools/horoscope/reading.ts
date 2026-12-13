/**
 * The get_horoscope answer: the reading written for the person's own date,
 * chosen from the assistant window (window.ts) in their time zone. Pure apart
 * from the window passed in; dates and times are formatted for people.
 */
import type { HoroscopeEvidenceReceipt, HoroscopeSign } from '../../lib/horoscope-program-types';
import type { ShareRef } from '../../lib/share-results';
import { softenHealth } from '../features/reading-guards.js';
import { softenMinorServer } from '../minor-wording.js';
import { horoscopeShareUrl } from '../share-links.js';
import { roundToMinute } from '../minute.js';
import type { HoroscopeWindow, WindowReading } from './window';

/** 0.7.4 moves the horoscope panel from horoscopes-v9 for the compact card, one-tap next steps under the reading, the picker's grace period and fonts that load from zodiacs.org first. */
export const HOROSCOPE_URI = 'ui://zodiacs/horoscopes-v10.html';
export const HOROSCOPE_PICKER_MINOR = 'zodiacs/horoscopePickerMinor';
export const HOROSCOPE_PICKER_REQUEST = 'zodiacs/horoscopePickerRequest';
export const LEGACY_HOROSCOPE_URIS = ['ui://zodiacs/horoscopes-v9.html', 'ui://zodiacs/horoscopes-v8.html', 'ui://zodiacs/horoscopes-v7.html', 'ui://zodiacs/horoscopes-v6.html', 'ui://zodiacs/horoscopes-v5.html', 'ui://zodiacs/horoscopes-v4.html', 'ui://zodiacs/horoscopes-v3.html', 'ui://zodiacs/horoscopes-v2.html', 'ui://zodiacs/horoscopes-v1.html'] as const;
export const HOROSCOPE_SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const satisfies readonly HoroscopeSign[];
export const HOROSCOPE_FOCUSES = ['general', 'love', 'career'] as const;
export const HOROSCOPE_PERIODS = ['day', 'week'] as const;
export type HoroscopeFocus = typeof HOROSCOPE_FOCUSES[number];
export type HoroscopePeriod = typeof HOROSCOPE_PERIODS[number];
/** Where the time zone came from: the request, the assistant's location hint, or neither (UTC). */
export type ZoneSource = 'request' | 'assistant' | 'default';

export const HOROSCOPE_DISCLOSURE = 'For reflection. Astrology does not establish what will happen in your life.';
const WHY_NOTE = 'These are sky positions we calculate. What they mean is astrological interpretation. Solar houses count signs from your Sun sign; they are not the houses of a personal birth chart.';

export interface HoroscopeRequest {
  sign?: HoroscopeSign;
  period: HoroscopePeriod;
  focus: HoroscopeFocus;
  date?: string;
}

export interface HoroscopeAnswer {
  status: 'available' | 'unavailable' | 'choose-sign';
  sign?: HoroscopeSign;
  signName?: string;
  period: HoroscopePeriod;
  focus: HoroscopeFocus;
  date: string;
  dateLabel: string;
  zone: string;
  zoneLabel: string;
  zoneSource: ZoneSource;
  reading?: { title: string; paragraphs: { heading?: string; text: string }[] };
  why?: { note: string; facts: { text: string; when: string }[]; houses: string[] };
  available?: { date: string; label: string }[];
  message?: string;
  /** The reading's share link (share-links.ts), when one is shown and an origin was given. */
  shareUrl?: string | null;
  disclosure: string;
}

/** A reading as the panel needs it: fact times stay as instants so the panel shows them on the reader's clock. */
export interface PanelReading {
  status: 'available' | 'unavailable';
  paragraphs: { heading?: string; text: string }[];
  facts: { text: string; at: string }[];
  houses: string[];
  from: string;
  through: string;
  /** Its share link, with the assistant's ?ref=, so the panel shares whatever it shows. */
  shareUrl: string | null;
}

/** Every reading for one sign in the window, sent only to the panel so it can switch day, week or focus itself. */
export interface HoroscopePanelData {
  sign: HoroscopeSign;
  signName: string;
  requested: { period: HoroscopePeriod; focus: HoroscopeFocus; date?: string; zone?: string };
  days: { date: string; focuses: Record<HoroscopeFocus, PanelReading> }[];
  weeks: PanelReading[];
  note: string;
  disclosure: string;
  /** Set on a panel for a birth date under 18, so a sign picked inside it stays softened and gets no love reading. */
  minor?: true;
  /**
   * 0.7.2: what the answer adds for the day it was asked about, shown with that day's reading and nowhere else: the one
   * major sky event of the next 48 hours (skyAlert) and the next day's Moon (preview).
   */
  extras?: { date: string; skyAlert?: string; preview?: string };
}

export const cap = (value: string) => value[0].toUpperCase() + value.slice(1);

export function zoneLabel(zone: string): string {
  if (zone === 'UTC' || zone === 'Etc/UTC') return 'UTC';
  return (zone.split('/').pop() ?? zone).replaceAll('_', ' ');
}

export function dateInZone(now: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)!.value).join('-');
}

const noon = (date: string) => new Date(`${date}T12:00:00.000Z`);
const format = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(noon(date));

export function dayLabel(date: string): string {
  return format(date, { weekday: 'long', day: 'numeric', month: 'long' });
}

export function weekLabel(from: string, through: string): string {
  const fromMonth = format(from, { month: 'long' });
  const throughMonth = format(through, { month: 'long' });
  const day = (date: string) => format(date, { day: 'numeric' });
  return fromMonth === throughMonth
    ? `Week of ${day(from)}–${day(through)} ${throughMonth}`
    : `Week of ${day(from)} ${fromMonth} – ${day(through)} ${throughMonth}`;
}

/** A sky fact's time on the reader's clock, to the nearest minute as every tool shows a sky event (../minute.ts). */
export function localWhen(at: string, zone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(roundToMinute(at));
}

function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'}`;
}

/** One plain line per calculated fact, without the UTC-stamped label. */
export function factText(receipt: HoroscopeEvidenceReceipt): string {
  const sign = receipt.sign ? cap(receipt.sign) : '';
  if (receipt.kind === 'body-position') {
    return receipt.degree === undefined ? `${receipt.body} in ${sign}` : `${receipt.body} at ${Math.floor(receipt.degree)}° ${sign}`;
  }
  switch (receipt.eventKind) {
    case 'aspect': return `${receipt.a} ${receipt.eventType} ${receipt.b}`;
    case 'station': return `${receipt.body} turns ${receipt.eventType} in ${sign}`;
    case 'ingress': return `${receipt.body} enters ${sign}`;
    case 'eclipse': return `${cap(receipt.eventType ?? 'solar')} eclipse in ${sign}`;
    default: return receipt.label.replace(/ (?:on [A-Z][a-z]+ \d{1,2}, \d{4} )?at \d{2}:\d{2} UTC$/u, '');
  }
}

function houseText(receipt: HoroscopeEvidenceReceipt): string {
  const placed = receipt.label.split(' maps to ')[0];
  return `${placed}: your ${ordinal(receipt.house ?? 0)} solar house`;
}

function why(window: HoroscopeWindow, reading: WindowReading, zone: string): HoroscopeAnswer['why'] {
  const ids = new Set(reading.passages.flatMap((passage) => passage.evidenceRefs));
  for (const id of [...ids]) {
    const fact = window.evidence[id]?.sourceFactId;
    if (fact) ids.add(fact);
  }
  const receipts = [...ids].map((id) => window.evidence[id]).filter((receipt): receipt is HoroscopeEvidenceReceipt => !!receipt);
  const facts: { text: string; when: string }[] = [];
  for (const receipt of receipts.filter((item) => item.kind !== 'solar-house').sort((left, right) => left.at.localeCompare(right.at))) {
    const fact = { text: factText(receipt), when: localWhen(receipt.at, zone) };
    if (!facts.some((known) => known.text === fact.text && known.when === fact.when)) facts.push(fact);
  }
  const houses = [...new Set(receipts.filter((item) => item.kind === 'solar-house').map(houseText))];
  return { note: WHY_NOTE, facts, houses };
}

function weekForDate(window: HoroscopeWindow, sign: HoroscopeSign, date: string) {
  const matching = window.editions.filter(item => {
    const { from, through } = item.signs[sign].weekly.period;
    return from <= date && date <= through;
  });
  const edition = matching.find(item => item.anchorDate === date) ?? matching[0];
  return edition?.signs[sign].weekly;
}

/**
 * Resolve a request against the window. `zone` must already be a valid IANA
 * name and `localDate` today's date there.
 */
export function resolveHoroscope(
  window: HoroscopeWindow,
  request: HoroscopeRequest,
  zone: string,
  zoneSource: ZoneSource,
  localDate: string,
  origin?: string,
): HoroscopeAnswer {
  const date = request.date ?? localDate;
  const focus: HoroscopeFocus = request.period === 'week' ? 'general' : request.focus;
  const base = { period: request.period, focus, date, dateLabel: dayLabel(date), zone, zoneLabel: zoneLabel(zone), zoneSource, disclosure: HOROSCOPE_DISCLOSURE };
  if (!request.sign) return { ...base, status: 'choose-sign' };
  const sign = request.sign;
  const named = { ...base, sign, signName: cap(sign) };
  const dates = window.editions.map((edition) => edition.anchorDate);
  const available = dates.map((value) => ({ date: value, label: dayLabel(value) }));
  let reading: WindowReading | undefined;
  if (request.period === 'week') {
    reading = weekForDate(window, sign, date);
  } else {
    reading = window.editions.find((candidate) => candidate.anchorDate === date)?.signs[sign][focus === 'general' ? 'today' : focus];
  }
  const noShare = origin === undefined ? {} : { shareUrl: null };
  if (!reading) {
    const message = date > dates[dates.length - 1]
      ? `The reading for ${dayLabel(date)} isn't published yet. Each day's reading appears the day before.`
      : `The reading for ${dayLabel(date)} is no longer kept here. Recent readings are on zodiacs.org.`;
    return { ...named, status: 'unavailable', available, message, ...noShare };
  }
  if (reading.status !== 'publishable') {
    const kind = focus === 'general' ? '' : `${focus} `;
    return { ...named, status: 'unavailable', available, message: `There's no ${kind}reading for ${cap(sign)} on ${dayLabel(date)}.`, ...noShare };
  }
  const label = request.period === 'week' ? weekLabel(reading.period.from, reading.period.through) : dayLabel(date);
  const suffix = request.period === 'day' && focus !== 'general' ? ` · ${cap(focus)}` : '';
  return {
    ...named,
    status: 'available',
    dateLabel: label,
    reading: {
      title: `${cap(sign)} · ${label}${suffix}`,
      paragraphs: reading.passages.map((passage) => (passage.heading ? { heading: passage.heading, text: passage.text } : { text: passage.text })),
    },
    why: why(window, reading, zone),
    ...(origin === undefined ? {} : {
      shareUrl: horoscopeShareUrl(origin, { sign, date: request.period === 'week' ? reading.period.from : date, week: request.period === 'week', focus }),
    }),
  };
}

function panelReading(window: HoroscopeWindow, reading: WindowReading, shareUrl: string | null): PanelReading {
  const ids = new Set(reading.passages.flatMap((passage) => passage.evidenceRefs));
  for (const id of [...ids]) {
    const fact = window.evidence[id]?.sourceFactId;
    if (fact) ids.add(fact);
  }
  const receipts = [...ids].map((id) => window.evidence[id]).filter((receipt): receipt is HoroscopeEvidenceReceipt => !!receipt);
  const facts: { text: string; at: string }[] = [];
  for (const receipt of receipts.filter((item) => item.kind !== 'solar-house').sort((left, right) => left.at.localeCompare(right.at))) {
    const fact = { text: factText(receipt), at: receipt.at };
    if (!facts.some((known) => known.text === fact.text && known.at === fact.at)) facts.push(fact);
  }
  return {
    status: reading.status === 'publishable' ? 'available' : 'unavailable',
    paragraphs: reading.status === 'publishable' ? reading.passages.map((passage) => (passage.heading ? { heading: passage.heading, text: passage.text } : { text: passage.text })) : [],
    facts: reading.status === 'publishable' ? facts : [],
    houses: reading.status === 'publishable' ? [...new Set(receipts.filter((item) => item.kind === 'solar-house').map(houseText))] : [],
    from: reading.period.from,
    through: reading.period.through,
    shareUrl: reading.status === 'publishable' ? shareUrl : null,
  };
}

/** With `share`, each reading carries its share link, the assistant's ?ref= included. */
export function horoscopePanel(
  window: HoroscopeWindow, sign: HoroscopeSign, requested: HoroscopePanelData['requested'],
  share?: { origin: string; ref: ShareRef | null },
): HoroscopePanelData {
  const link = (date: string, week: boolean, focus: HoroscopeFocus) => (share ? horoscopeShareUrl(share.origin, { sign, date, week, focus }, share.ref) : null);
  const weeks: PanelReading[] = [];
  const candidates = requested.period === 'week' && requested.date
    ? [weekForDate(window, sign, requested.date)]
    : window.editions.map(edition => edition.signs[sign].weekly);
  for (const weekly of candidates) {
    if (!weekly) continue;
    const week = panelReading(window, weekly, link(weekly.period.from, true, 'general'));
    if (!weeks.some((known) => known.from === week.from)) weeks.push(week);
  }
  return {
    sign,
    signName: cap(sign),
    requested,
    days: window.editions.map((edition) => ({
      date: edition.anchorDate,
      focuses: {
        general: panelReading(window, edition.signs[sign].today, link(edition.anchorDate, false, 'general')),
        love: panelReading(window, edition.signs[sign].love, link(edition.anchorDate, false, 'love')),
        career: panelReading(window, edition.signs[sign].career, link(edition.anchorDate, false, 'career')),
      },
    })),
    weeks,
    note: WHY_NOTE,
    disclosure: HOROSCOPE_DISCLOSURE,
  };
}

const softenParagraphs = (paragraphs: { heading?: string; text: string }[]) =>
  paragraphs.map((paragraph) => (paragraph.heading ? { heading: softenMinorServer(paragraph.heading), text: softenMinorServer(paragraph.text) } : { text: softenMinorServer(paragraph.text) }));

/**
 * An answer for a birth date under 18: the reading's wording goes through softenMinor, so no line reads as
 * romance. The caller asks for the general reading in place of love (../tools.ts) before this.
 */
export function softenMinorAnswer(answer: HoroscopeAnswer): HoroscopeAnswer {
  if (!answer.reading) return answer;
  return { ...answer, reading: { title: answer.reading.title, paragraphs: softenParagraphs(answer.reading.paragraphs) } };
}

/**
 * The panel for a birth date under 18: it holds no love reading to switch to, and the other readings go through
 * softenMinor. An emptied love reading shows as the panel's own "no love reading here" line.
 */
export function softenMinorPanel(panel: HoroscopePanelData): HoroscopePanelData {
  const soften = (reading: PanelReading): PanelReading => ({ ...reading, paragraphs: softenParagraphs(reading.paragraphs) });
  return {
    ...panel,
    days: panel.days.map((day) => ({
      date: day.date,
      focuses: {
        general: soften(day.focuses.general),
        love: { status: 'unavailable', paragraphs: [], facts: [], houses: [], from: day.focuses.love.from, through: day.focuses.love.through, shareUrl: null },
        career: soften(day.focuses.career),
      },
    })),
    weeks: panel.weeks.map(soften),
    ...(panel.extras ? { extras: {
      date: panel.extras.date,
      ...(panel.extras.skyAlert ? { skyAlert: softenMinorServer(softenHealth(panel.extras.skyAlert)) } : {}),
      ...(panel.extras.preview ? { preview: softenMinorServer(softenHealth(panel.extras.preview)) } : {}),
    } } : {}),
    minor: true,
  };
}

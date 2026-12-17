import type {
  HoroscopeEvidenceReceipt,
  HoroscopeProgram,
  HoroscopeReading,
  HoroscopeSign,
  HoroscopeSurface,
} from './horoscope-program';
import { signBySlug } from './signs';
import { eventsOnUtcDay, exactInstant } from './nasa-instants';
import { YEAR_HOUSE_AREA } from './horoscope-year-areas';

export type HoroscopePageSurface = 'today' | 'tomorrow' | 'weekly' | 'monthly' | 'love' | 'career' | 'year' | 'year2026';

export interface HoroscopeSkyMarker {
  label: string;
  value: string;
  datetime?: string;
}

/**
 * One planet (or one exact event) behind a part of the reading, already in
 * reader wording. Built from the same evidence receipts as the sky strip;
 * the reading's own sentences are never touched.
 */
export interface HoroscopeSkyPlanet {
  /** The evidence receipt this row stands for. */
  id: string;
  body: string;
  /** Sign slug the body occupies, when the receipt or its solar-house mapping names one. */
  sign?: string;
  /** "Moon in Sagittarius", "Sun sextile Jupiter". */
  title: string;
  /** One dry line: the Moon's phase, the motion, or the exact event time. */
  detail: string;
  /** The page sign's solar house for this body, when the reading maps one. */
  house?: number;
  /** Degree in sign ("29°31′"), or the date when no degree is recorded. */
  value: string;
  /** Short UTC date of the receipt ("Oct 16"). */
  date: string;
  at: string;
}

export interface HoroscopeProgramPageReading {
  label: string;
  title: string;
  description: string;
  intro: string;
  sections: Array<{
    heading: string;
    body: string;
    receipt?: string;
    /** The planet the section starts from, for the section's subhead. */
    planet?: HoroscopeSkyPlanet;
  }>;
  skyStrip: {
    label: string;
    markers: HoroscopeSkyMarker[];
  };
  /** The distinct planets behind the reading, in reading order (at most four). */
  sky?: HoroscopeSkyPlanet[];
  /** Words in the reading itself, for the reading-time note. */
  wordCount?: number;
  sourceNote: string;
  datePublished: string;
  dateModified: string;
}

const SURFACE_KEY: Record<Exclude<HoroscopePageSurface, 'monthly'>, HoroscopeSurface> = {
  today: 'today',
  tomorrow: 'tomorrow',
  weekly: 'weekly',
  love: 'love',
  career: 'career',
  year: 'yearly-2027',
  year2026: 'yearly-2026',
};

/** The yearly pages, each with the year its reading covers and the day it was first published. */
const YEAR_PAGES: Partial<Record<HoroscopePageSurface, { year: string; published: string }>> = {
  year: { year: '2027', published: '2026-07-19T00:00:00.000Z' },
  year2026: { year: '2026', published: '2026-11-02T00:00:00.000Z' },
};

/** The year a yearly page covers, or undefined for every other surface. */
export function horoscopePageYear(surface: HoroscopePageSurface): string | undefined {
  return YEAR_PAGES[surface]?.year;
}

const TITLE: Record<Exclude<HoroscopePageSurface, 'monthly'>, string> = {
  today: 'daily horoscope',
  tomorrow: 'tomorrow horoscope',
  weekly: 'weekly horoscope',
  love: 'love horoscope',
  career: 'career horoscope',
  year: '2027 horoscope',
  year2026: '2026 horoscope',
};

const SECTION_HEADS: Record<Exclude<HoroscopePageSurface, 'monthly' | 'year' | 'year2026'>, string[]> = {
  today: ['What matters now', 'Where to focus', 'Something to notice'],
  tomorrow: ['What matters tomorrow', 'Where to focus', 'Something to notice'],
  weekly: ['The week begins', 'Early week', 'Midweek', 'A turning point', 'The week closes'],
  love: ['How to connect', 'What you need emotionally'],
  career: ['Where to focus', 'What supports progress'],
};

const SKY_STRIP_LABEL: Record<Exclude<HoroscopePageSurface, 'monthly'>, string> = {
  today: 'Today’s sky',
  tomorrow: 'Tomorrow’s sky',
  weekly: 'This week’s sky',
  love: 'Relationship sky',
  career: 'Work sky',
  year: '2027 sky markers',
  year2026: '2026 sky markers',
};

const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Reader-card excerpt used by the hub and its distinctness gate. */
export function horoscopeHubTeaser(text: string, maxLength = 176): string {
  if (text.length <= maxLength) return text;
  const shortened = text.slice(0, maxLength).replace(/\s+\S*$/u, '');
  return `${shortened}…`;
}

function dateLabel(date: string, short = false): string {
  return new Intl.DateTimeFormat('en-US', {
    month: short ? 'short' : 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`));
}

function periodLabel(reading: HoroscopeReading, surface: Exclude<HoroscopePageSurface, 'monthly'>): string {
  const year = horoscopePageYear(surface);
  if (year) return year;
  if (surface === 'weekly') {
    return `${dateLabel(reading.period.from, true)} to ${dateLabel(reading.period.through, true)}`;
  }
  return dateLabel(reading.period.from);
}

const RECEIPT_WHEN = / on [A-Z][a-z]+ \d{1,2}, \d{4} at \d{2}:\d{2} UTC$/u;

/**
 * A dated planet event with NASA's instant (src/lib/nasa-instants.ts) in
 * place of the engine's, in its `at` and in the time its label prints. The
 * receipt keeps its id, which names the committed instant.
 */
function withNasaInstant(receipt: HoroscopeEvidenceReceipt): HoroscopeEvidenceReceipt {
  if (receipt.kind !== 'sky-event') return receipt;
  let at = receipt.at;
  if ((receipt.eventKind === 'ingress' || receipt.eventKind === 'station') && receipt.body) {
    at = exactInstant({ kind: receipt.eventKind, body: receipt.body, at: receipt.at });
  } else if (receipt.eventKind === 'aspect' && receipt.a && receipt.b && receipt.eventType) {
    at = exactInstant({ kind: 'aspect', a: receipt.a, b: receipt.b, type: receipt.eventType, at: receipt.at });
  }
  if (at === receipt.at) return receipt;
  if (!RECEIPT_WHEN.test(receipt.label)) {
    throw new Error(`Horoscope receipt ${receipt.id} does not end with its UTC date and time: ${receipt.label}`);
  }
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(at));
  return { ...receipt, at, label: receipt.label.replace(RECEIPT_WHEN, ` on ${date} at ${utcClock(at)} UTC`) };
}

/**
 * The program's receipts as the pages cite them: dated planet events at
 * NASA's instant (withNasaInstant). Each id still names the committed
 * engine instant.
 */
export function evidenceMap(program: HoroscopeProgram): Map<string, HoroscopeEvidenceReceipt> {
  return new Map(program.evidence.map((receipt) => [receipt.id, withNasaInstant(receipt)]));
}

function receiptLine(
  refs: readonly string[],
  receipts: ReadonlyMap<string, HoroscopeEvidenceReceipt>,
): string | undefined {
  const labels = refs
    .map((ref) => receipts.get(ref))
    .filter((receipt): receipt is HoroscopeEvidenceReceipt => Boolean(receipt))
    .filter((receipt) => receipt.kind !== 'solar-house')
    .map((receipt) => receipt.label);
  return [...new Set(labels)].slice(0, 2).join(' · ') || undefined;
}

function skyStripFor(
  reading: HoroscopeReading,
  surface: Exclude<HoroscopePageSurface, 'monthly'>,
  receipts: ReadonlyMap<string, HoroscopeEvidenceReceipt>,
): HoroscopeProgramPageReading['skyStrip'] {
  const direct = [...new Map(
    reading.passages
      .flatMap((passage) => passage.evidenceRefs)
      .map((ref) => receipts.get(ref))
      .filter((receipt): receipt is HoroscopeEvidenceReceipt => (
        Boolean(receipt) && receipt?.kind !== 'solar-house'
      ))
      .map((receipt) => [receipt.id, receipt] as const),
  ).values()];
  const moon = direct.find((receipt) => receipt.kind === 'body-position' && receipt.body === 'Moon');
  const event = direct.find((receipt) => receipt.kind === 'sky-event');
  const first = moon ?? direct[0];
  const second = event && event.id !== first?.id
    ? event
    : direct.find((receipt) => receipt.id !== first?.id);
  const selected = [first, second].filter((receipt): receipt is HoroscopeEvidenceReceipt => Boolean(receipt));

  return {
    label: SKY_STRIP_LABEL[surface],
    markers: selected.map((receipt) => {
      const markerLabel = receipt.kind === 'sky-event'
        ? (surface === 'today' || surface === 'tomorrow' ? 'Exact' : 'Dated marker')
        : receipt.body ?? 'Position';
      const positionValue = receipt.kind === 'body-position'
        && receipt.body
        && receipt.label.startsWith(`${receipt.body} `)
        ? receipt.label.slice(receipt.body.length + 1)
        : receipt.label;
      const value = receipt.body === 'Moon'
        && (surface === 'today' || surface === 'tomorrow')
        && receipt.moonPhase
        ? `${receipt.moonPhase} · ${positionValue}`
        : positionValue;
      return {
        label: markerLabel,
        value,
        datetime: receipt.at,
      };
    }),
  };
}

const SKY_ROWS_MAX = 4;

function utcShortDate(at: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(at));
}

/**
 * The event part of the today page's "Also in this sky" line: every event
 * of the edition's UTC day (YYYY-MM-DD), at the instant the page prints
 * (eventsOnUtcDay, so an event NASA moves across midnight is on its NASA
 * day), less those the sky rows already show. `shownAt` holds the rows'
 * instants, which are NASA's for planet events too.
 */
export function alsoInSkyEvents(
  catalogs: Parameters<typeof eventsOnUtcDay>[0],
  date: string,
  shownAt: readonly string[],
): string[] {
  return eventsOnUtcDay(catalogs, date)
    .filter((event) => !shownAt.includes(event.at))
    .map((event) => {
      const at = `${utcClock(event.at)} UTC`;
      if (event.kind === 'aspect') return `${event.a} ${event.type} ${event.b}, exact at ${at}`;
      if (event.kind === 'station') return `${event.planet} stations ${event.type} at ${at}`;
      if (event.kind === 'ingress') return `${event.planet} enters ${cap(event.sign ?? '')} at ${at}`;
      return `${cap(event.type ?? '')} moon in ${cap(event.sign ?? '')} at ${at}`;
    });
}

function utcClock(at: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
  }).format(new Date(at));
}

/** 29.53 → "29°31′", truncated like formatLongitude in signs.ts. */
export function degreeLabel(degree: number): string {
  const d = Math.floor(degree);
  const m = Math.floor((degree - d) * 60);
  return `${d}°${String(m).padStart(2, '0')}′`;
}

function signWord(slug: string | undefined): string {
  return slug ? signBySlug(slug).name : '';
}

/**
 * The planet a passage starts from: its first cited position or exact
 * event, with the page sign's solar house for that body when the passage
 * maps one.
 */
function passagePlanet(
  refs: readonly string[],
  receipts: ReadonlyMap<string, HoroscopeEvidenceReceipt>,
): HoroscopeSkyPlanet | undefined {
  const cited = refs
    .map((ref) => receipts.get(ref))
    .filter((receipt): receipt is HoroscopeEvidenceReceipt => Boolean(receipt));
  const primary = cited.find((receipt) => receipt.kind !== 'solar-house');
  if (!primary) return undefined;
  const mapped = cited.find((receipt) => (
    receipt.kind === 'solar-house'
    && receipt.body === primary.body
    && (receipt.sourceFactId === undefined || receipt.sourceFactId === primary.id)
  ));
  const sign = primary.sign ?? mapped?.sign;
  const body = primary.body ?? 'Sky';
  const date = utcShortDate(primary.at);
  const exact = `${date}, ${utcClock(primary.at)} UTC`;
  let title = `${body} in ${signWord(sign)}`;
  let detail = primary.label;
  if (primary.kind === 'body-position') {
    detail = primary.moonPhase ?? (primary.retrograde ? 'Retrograde' : 'Moving direct');
  } else if (primary.eventKind === 'station') {
    detail = `Stations ${primary.eventType ?? ''} ${exact}`.replace(/\s+/gu, ' ');
  } else if (primary.eventKind === 'ingress') {
    detail = `Enters ${signWord(sign)} ${exact}`;
  } else if (primary.eventKind === 'eclipse') {
    title = `${cap(primary.eventType ?? 'an')} eclipse in ${signWord(sign)}`;
    detail = `Exact ${exact}`;
  } else if (primary.eventKind === 'aspect' && primary.a && primary.b) {
    title = `${primary.a} ${primary.eventType ?? 'aspect'} ${primary.b}`;
    detail = `Exact ${exact}`;
  } else if (!sign) {
    title = primary.label;
  }
  return {
    id: primary.id,
    body,
    sign,
    title,
    detail,
    house: mapped?.house,
    value: typeof primary.degree === 'number' ? degreeLabel(primary.degree) : date,
    date,
    at: primary.at,
  };
}

function yearHeading(
  refs: readonly string[],
  receipts: ReadonlyMap<string, HoroscopeEvidenceReceipt>,
  index: number,
  total: number,
): string {
  if (index === 0) return 'The year in view';
  if (index >= total - 4) {
    return ['Relationships', 'Work and resources', 'The private counterweight', 'Read the year in sequence'][index - (total - 4)];
  }
  const event = refs.map((ref) => receipts.get(ref)).find((receipt) => receipt?.kind === 'sky-event');
  if (!event) return `Major marker ${String(index).padStart(2, '0')}`;
  const date = new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', timeZone: 'UTC',
  }).format(new Date(event.at));
  return `${date} · ${cap(event.eventKind ?? 'sky event')}`;
}

const YEAR_QUARTER_HEADING = /^(January to March|April to June|July to September|October to December) · (.+)$/u;
// Mars and Venus are the only planets that do not turn retrograde every year,
// so a quarter that holds one of their stations is named for that station's house.
const RARE_STATION_BODIES = new Set(['Mars', 'Venus']);

/**
 * A yearly reading's quarter heading, "January to March · Rest and closure".
 * The renderer names a quarter for the house its dated events fall in most
 * often and, when houses tie, for the lower house number, which says nothing
 * about the sky. Here a tie goes to the house where Mars or Venus stations in
 * that quarter, when exactly one of the tied houses holds one. With no tie,
 * or no such station among the tied houses, the stored heading stands.
 */
export function yearQuarterHeading(
  heading: string,
  refs: readonly string[],
  receipts: ReadonlyMap<string, HoroscopeEvidenceReceipt>,
): string {
  const match = YEAR_QUARTER_HEADING.exec(heading);
  if (!match) return heading;
  const houses = new Map<number, { count: number; rareStation: boolean }>();
  // One count per event and house, as the renderer counts an event's houses.
  const counted = new Set<string>();
  for (const ref of new Set(refs)) {
    const receipt = receipts.get(ref);
    if (receipt?.kind !== 'solar-house' || typeof receipt.house !== 'number') continue;
    const entry = houses.get(receipt.house) ?? { count: 0, rareStation: false };
    const key = `${receipt.sourceId}|${receipt.house}`;
    if (!counted.has(key)) {
      counted.add(key);
      entry.count += 1;
    }
    if (receipt.eventKind === 'station' && RARE_STATION_BODIES.has(receipt.body ?? '')) entry.rareStation = true;
    houses.set(receipt.house, entry);
  }
  const most = Math.max(0, ...[...houses.values()].map((entry) => entry.count));
  const leaders = [...houses.entries()].filter(([, entry]) => entry.count === most);
  if (leaders.length < 2) return heading;
  // Only replace a heading the renderer's own tie-break produced.
  if (!leaders.some(([house]) => cap(YEAR_HOUSE_AREA[house]) === match[2])) return heading;
  const stationed = leaders.filter(([, entry]) => entry.rareStation);
  if (stationed.length !== 1) return heading;
  return `${match[1]} · ${cap(YEAR_HOUSE_AREA[stationed[0][0]])}`;
}

function descriptionFor(
  signName: string,
  surface: Exclude<HoroscopePageSurface, 'monthly'>,
  label: string,
): string {
  if (surface === 'today') {
    return `${signName} daily horoscope for ${label}: what needs your attention, what to watch, and one useful move.`;
  }
  if (surface === 'tomorrow') {
    return `${signName} horoscope for tomorrow, ${label}: what is gathering momentum and how to prepare.`;
  }
  if (surface === 'weekly') {
    return `${signName} weekly horoscope for ${label}: key themes, turning points, and one priority for the week.`;
  }
  if (surface === 'love') {
    return `${signName} love horoscope for ${label}: what connection needs, where to soften, and what to say clearly.`;
  }
  if (surface === 'career') {
    return `${signName} career horoscope for ${label}: where to focus your effort and what can move work forward.`;
  }
  return `${signName} ${horoscopePageYear(surface)} horoscope: the year’s turning points in love, work, home, and personal growth.`;
}

function introFor(
  signName: string,
  surface: Exclude<HoroscopePageSurface, 'monthly'>,
): string {
  if (surface === 'today') return `What matters most for ${signName} today.`;
  if (surface === 'tomorrow') return `What ${signName} can prepare for tomorrow.`;
  if (surface === 'weekly') return `The choices and turning points shaping ${signName}’s week.`;
  if (surface === 'love') return `What connection is asking of ${signName} now.`;
  if (surface === 'career') return `Where ${signName}’s effort can make the most difference.`;
  return `The turning points shaping ${signName}’s ${horoscopePageYear(surface)}.`;
}

export function pageReadingFromProgram(
  program: HoroscopeProgram,
  sign: HoroscopeSign,
  surface: Exclude<HoroscopePageSurface, 'monthly'>,
): HoroscopeProgramPageReading {
  const signProgram = program.signs.find((entry) => entry.sign === sign);
  if (!signProgram) throw new Error(`Horoscope program is missing ${sign}`);
  const reading = signProgram.readings[SURFACE_KEY[surface]];
  if (reading.status !== 'publishable') {
    throw new Error(`${sign} ${surface} reading is not publishable: ${reading.fallbackReason ?? 'unknown reason'}`);
  }
  const signData = signBySlug(sign);
  const receipts = evidenceMap(program);
  const label = periodLabel(reading, surface);
  const yearPage = YEAR_PAGES[surface];
  const heads = surface === 'year' || surface === 'year2026' ? null : SECTION_HEADS[surface];
  const sections = reading.passages.map((passage, index) => ({
    heading: (passage.heading && yearPage
      ? yearQuarterHeading(passage.heading, passage.evidenceRefs, receipts)
      : passage.heading)
      ?? heads?.[index]
      ?? yearHeading(passage.evidenceRefs, receipts, index, reading.passages.length),
    body: passage.text,
    receipt: receiptLine(passage.evidenceRefs, receipts),
    planet: passagePlanet(passage.evidenceRefs, receipts),
  }));
  const sky = [...new Map(
    sections
      .map((section) => section.planet)
      .filter((planet): planet is HoroscopeSkyPlanet => Boolean(planet))
      .map((planet) => [planet.id, planet] as const),
  ).values()].slice(0, SKY_ROWS_MAX);
  const wordCount = reading.passages
    .map((passage) => passage.text.trim().split(/\s+/u).filter(Boolean).length)
    .reduce((sum, count) => sum + count, 0);
  const skyStrip = skyStripFor(reading, surface, receipts);
  const datePublished = yearPage
    ? yearPage.published
    : surface === 'weekly'
      ? `${reading.period.from}T00:00:00.000Z`
      : `${program.anchorDate}T00:00:00.000Z`;
  const dateModified = yearPage
    ? datePublished
    : surface === 'weekly'
      ? datePublished
    : `${program.anchorDate}T00:00:00.000Z`;
  const sourceNote = yearPage
    ? `The dates and positions here come from the ${yearPage.year} eclipse, ingress, and retrograde calendar. Each event is read through ${signData.name} solar houses; all times use UTC.`
    : surface === 'weekly'
      ? `The astrology here follows seven noon-UTC sky snapshots from ${reading.period.from} through ${reading.period.through}. Each section connects to the recorded position or exact event shown below.`
      : `The astrology here follows the ${reading.period.from} noon-UTC sky. Each section connects to the recorded position or exact event shown below.`;
  return {
    label,
    title: TITLE[surface],
    description: descriptionFor(signData.name, surface, label),
    intro: introFor(signData.name, surface),
    sections,
    skyStrip,
    sky,
    wordCount,
    sourceNote,
    datePublished,
    dateModified,
  };
}

/**
 * What the occasion pages put in a link, and what they read back from one.
 *
 * The card's link (src/islands/OccasionSky.tsx, "Copy the card's link")
 * follows the rule the saved page and the assistant's card link already
 * follow (./saved-path.ts, occasionCardUrl in src/ai-tools/tools.ts): the
 * occasion and the day after the #, with the time, the time zone and the
 * coordinates rounded to two decimals when a place is given. Never the names
 * on the card, never the place's name, and no link at all for a birthday, a
 * baby's arrival or a coming of age, whose day can be a birth date.
 *
 * A link copied before that rule could hold the names (n), the place's name
 * (place), coordinates to four decimals and a birthday's full date. The page
 * still makes its card from the day, time, zone and coordinates (rounded to
 * two decimals), never reads the names or the place's name, and turns the
 * address bar into the link the rule writes, or into the page alone for a
 * birth occasion, before anything is worked out. A baby shower link's due
 * date and names (src/islands/BabyShowerSky.tsx) leave the address bar too.
 *
 * Zodiacs is not directed at children under 13. A birthday card's day that
 * has come is read as a birth date, as get_occasion_sky reads it
 * (birthDatesIn in src/ai-tools/tools.ts): on the place's clock, or with no
 * place on the latest date anywhere. A day less than 13 years before the
 * earliest date anywhere gets the site's under-13 refusal
 * (../birth-date-policy.ts) and no card; a birthday still to come is a day
 * being planned. A due date that has come is read the same way, since the
 * baby may have been born.
 *
 * Pure: no storage, network or logging.
 */
import { birthDateRefusal, latestToday, type BirthDateRefusal } from '../birth-date-policy';
import { coordinateText } from '../geo/place-label';
import type { City } from '../geo/search';
import type { OccasionKind } from './kinds';
import { PICKER_OCCASION_KINDS, isHiddenOccasion } from './picker';
import { BIRTH_OCCASIONS, savedOccasionPath } from './saved-path';

const OCCASION_MIN_YEAR = 1800;
const OCCASION_MAX_YEAR = 2199;

/** Local engine-free date check matching card.ts without importing the astrology engine into island entry graphs. */
function validLinkDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return year >= OCCASION_MIN_YEAR && year <= OCCASION_MAX_YEAR
    && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/** Where a page was opened, as `window.location` gives it. */
export interface PageAddress {
  pathname: string;
  search: string;
  hash: string;
}

/** A card a link asks for, as the occasion form takes it. */
export interface LinkedOccasion {
  occasion: OccasionKind;
  date: string;
  time: string;
  city: City | null;
}

export interface OccasionLinkRead {
  /** The card to make, or null. */
  card: LinkedOccasion | null;
  /** The link named an occasion the picker no longer offers (./picker.ts). */
  hidden: boolean;
  /** The link carried occasion parameters but lacked a valid date or unambiguous occasion. */
  invalid?: boolean;
  /** The link carried a plausible IANA or fixed-offset time zone that this page cannot open. */
  unsupportedZone?: boolean;
  /** The link carried a non-empty time that is not valid HH:MM. */
  invalidTime?: boolean;
  /** The link carried a valid clock time without a usable place and time zone. */
  needsPlace?: boolean;
  /** The link named a birthday less than 13 years ago (refused before recovery or calculation). */
  refusal?: BirthDateRefusal;
  /** The link named a birthday whose time or place was incomplete or unsupported. */
  birthdayIncomplete?: boolean;
  /** Validated non-birth event fields preserved for recovery when a time, place or time zone needs fixing. */
  partial?: { occasion: OccasionKind; date: string; time: string; city: City | null };
  /** The address to show instead, or null to leave the address bar as it is. */
  replaceWith: string | null;
}

/** Every key an occasion card link has carried, now or before the rule above. */
const OCCASION_LINK_KEYS = ['o', 'd', 't', 'tz', 'lat', 'lon', 'n', 'place'] as const;

/** Every key a baby shower link has carried. */
const DUE_LINK_KEYS = ['due', 'n'] as const;

/** Two decimals, as the saved page and the assistant's card link round a coordinate. */
const round2 = (value: number): number => Math.round(value * 100) / 100;

const fragmentParams = (hash: string) => new URLSearchParams(hash.replace(/^#/u, ''));

/** A coordinate from a link, or null when it is missing, blank, not a number or past `limit`. */
function linkCoordinate(value: string | null, limit: number): number | null {
  if (value === null || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? round2(number) : null;
}

/**
 * The card's link: `/occasions/#o=…&d=…`, with `t`, `tz`, `lat` and `lon` when given, or null for a birthday, a
 * baby or a coming of age. The names and the place's name are never read.
 */
export function occasionCardHref(shown: {
  occasion: string;
  date: string;
  time: string;
  city: { tz: string; lat: number; lon: number } | null;
}): string | null {
  return savedOccasionPath(
    shown.city ? { latitude: shown.city.lat, longitude: shown.city.lon } : {},
    { occasion: shown.occasion, date: shown.date, time: shown.time || null, zone: shown.city?.tz ?? null },
  );
}

/** A valid HH:MM clock time from a link, or empty string when missing or malformed. */
function linkTime(value: string | null): string {
  return value !== null && /^([01]\d|2[0-3]):[0-5]\d$/u.test(value) ? value : '';
}

/** Whether a raw `tz` parameter matches the IANA zone token shape accepted by saved occasion links (./saved-path.ts). */
function hasZoneTokenShape(value: string | null): value is string {
  return value !== null && /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,2}$/u.test(value);
}

/** Whether a raw `tz` parameter looks like an Area/Location IANA zone or a fixed UTC offset (e.g. +05 or +05:30). */
function isPlausibleTimeZone(value: string | null): value is string {
  return value !== null && (
    /^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+$/u.test(value)
    || /^[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?$/u.test(value)
  );
}

/** Whether `Intl` on this runtime supports a time zone identifier or alias. */
function supportsTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * The card an occasion page's address asks for, and the address to show instead. A place from a link has no name,
 * so it is labelled with its coordinates ("43.77° N, 11.26° E"). Invalid date, time or time zone fields are dropped
 * before writing any replacement fragment so arbitrary text or birth details are never carried forward; a plausible
 * IANA zone that this runtime does not know, or a fixed-offset zone that saved occasion links do not accept, is
 * reported as unsupported rather than silently calculated at noon UTC.
 */
export function readOccasionLink(where: PageAddress, now: Date = new Date()): OccasionLinkRead {
  const params = fragmentParams(where.hash);
  const page = `${where.pathname}${where.search}`;
  if (!OCCASION_LINK_KEYS.some((key) => params.has(key))) return { card: null, hidden: false, replaceWith: null };
  const rawOccasions = params.getAll('o');
  if (rawOccasions.some((value) => isHiddenOccasion(value))) return { card: null, hidden: true, replaceWith: page };
  const uniqueOccasions = [...new Set(rawOccasions)];
  if (uniqueOccasions.length > 1) return { card: null, hidden: false, invalid: true, replaceWith: page };
  const requested = uniqueOccasions[0] ?? '';
  if (!requested || !(PICKER_OCCASION_KINDS as readonly string[]).includes(requested)) {
    return { card: null, hidden: false, invalid: true, replaceWith: page };
  }
  const date = params.get('d');
  if (!date || !validLinkDate(date)) return { card: null, hidden: false, invalid: true, replaceWith: page };
  const occasion = requested as OccasionKind;
  const rawTz = params.get('tz');
  const lat = linkCoordinate(params.get('lat'), 90);
  const lon = linkCoordinate(params.get('lon'), 180);
  const rawTime = params.get('t');
  const time = linkTime(rawTime);
  const supportedTz = hasZoneTokenShape(rawTz) && supportsTimeZone(rawTz) ? rawTz : null;
  const city: City | null = supportedTz && lat !== null && lon !== null
    ? { name: coordinateText(lat, lon), admin1: '', country: '', lat, lon, tz: supportedTz, pop: 0 }
    : null;
  const isBirth = BIRTH_OCCASIONS.has(occasion);
  if (isBirth) {
    const refusal = occasionCardRefusal({ occasion, date, city }, now);
    if (refusal) return { card: null, hidden: false, refusal, replaceWith: page };
  }
  if (rawTime !== null && rawTime.trim() !== '' && !time) {
    if (isBirth) return { card: null, hidden: false, birthdayIncomplete: true, replaceWith: page };
    return { card: null, hidden: false, invalidTime: true, partial: { occasion, date, time: '', city }, replaceWith: page };
  }
  if (!supportedTz && (isPlausibleTimeZone(rawTz) || (hasZoneTokenShape(rawTz) && lat !== null && lon !== null))) {
    if (isBirth) return { card: null, hidden: false, birthdayIncomplete: true, replaceWith: page };
    return { card: null, hidden: false, unsupportedZone: true, partial: { occasion, date, time, city: null }, replaceWith: page };
  }
  if (time && !city) {
    if (isBirth) return { card: null, hidden: false, birthdayIncomplete: true, replaceWith: page };
    return { card: null, hidden: false, needsPlace: true, partial: { occasion, date, time, city: null }, replaceWith: page };
  }
  const card: LinkedOccasion = { occasion, date, time, city };
  const href = occasionCardHref(card);
  const fragment = href === null ? '' : href.slice(href.indexOf('#'));
  return { card, hidden: false, replaceWith: where.hash === fragment ? null : `${page}${fragment}` };
}

/** The date a clock in `timeZone` shows at `now` (YYYY-MM-DD). */
function dateInZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)!.value).join('-');
}

/** Today on a card's clock: in the place's zone, else (or for a zone the browser does not know) the latest date anywhere. */
function cardToday(now: Date, timeZone: string | null): string {
  if (timeZone) {
    try {
      return dateInZone(now, timeZone);
    } catch {
      // The latest date anywhere, below.
    }
  }
  return latestToday(now);
}

/**
 * Why an occasion card is refused, or null: a birthday (or a baby's arrival or a coming of age, which the picker no
 * longer offers) on a day that has come on the card's clock and is less than 13 years before the earliest date
 * anywhere. Every other occasion, and a birthday still to come, is made.
 */
export function occasionCardRefusal(
  card: { occasion: string; date: string; city: { tz: string } | null },
  now: Date = new Date(),
): BirthDateRefusal | null {
  if (!BIRTH_OCCASIONS.has(card.occasion)) return null;
  if (card.date > cardToday(now, card.city?.tz ?? null)) return null;
  return birthDateRefusal(card.date, now) === 'under_13' ? 'under_13' : null;
}

/**
 * The due date a baby shower page's address asks for, and the address to show instead: the page alone, because a
 * due date can be a child's birth date. The names a link carried are never read.
 */
export function readDueLink(where: PageAddress): { due: string | null; invalid?: boolean; replaceWith: string | null } {
  const params = fragmentParams(where.hash);
  if (!DUE_LINK_KEYS.some((key) => params.has(key))) return { due: null, replaceWith: null };
  const raw = params.get('due');
  const due = raw && validLinkDate(raw) ? raw : null;
  return { due, ...(due === null ? { invalid: true } : {}), replaceWith: `${where.pathname}${where.search}` };
}

/** Why a baby shower card is refused, or null: a due date that has come anywhere and is less than 13 years ago. */
export function dueDateRefusal(due: string, now: Date = new Date()): BirthDateRefusal | null {
  if (due > latestToday(now)) return null;
  return birthDateRefusal(due, now) === 'under_13' ? 'under_13' : null;
}
